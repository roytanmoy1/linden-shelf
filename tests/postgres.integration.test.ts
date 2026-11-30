import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { catalogueFixture, fixturePhotoBase64, product } from './fixtures.js';
import { CatalogueService } from '../services/catalogue-api/src/catalogue/catalogue-service.js';
import { importCatalogue, PostgresProductSource } from '../services/catalogue-api/src/catalogue/postgres-source.js';
import { createCataloguePool, type SqlClient } from '../services/catalogue-api/src/postgres.js';
import { readConfig } from '../services/catalogue-api/src/config.js';
import { PostgresRateStore } from '../services/catalogue-api/src/enquiries/postgres-rate-store.js';

const database = new PGlite();
const sql: SqlClient = { query: (text, values) => database.query<Record<string, unknown>>(text, values) };
const picks = readConfig({}).featuredProductIds;
const bytes = Buffer.from(fixturePhotoBase64, 'base64');
const supplier = () => ({ getProducts: vi.fn(async () => catalogueFixture()), getPhoto: vi.fn(async () => ({ bytes, contentType: 'image/png' })) });
const migration = () => database.exec(readFileSync(new URL('../db/001_catalogue.sql', import.meta.url), 'utf8'));

beforeAll(async () => { await migration(); await migration(); }, 30000);
beforeEach(async () => { await database.exec('TRUNCATE linden_catalogue.products, linden_catalogue.photos, linden_catalogue.enquiry_limits'); });
afterAll(() => database.close());

describe('CAT-2/CAT-3 PostgreSQL catalogue', () => {
  it('imports repeatably, deduplicates photos and serves the original headless contract', async () => {
    const source = supplier();
    expect(await importCatalogue(sql, source, picks)).toEqual({ products: 7, photos: 1 });
    expect(source.getPhoto).toHaveBeenCalledTimes(1);
    await importCatalogue(sql, source, picks);
    const repository = new PostgresProductSource(sql);
    const catalogue = new CatalogueService(repository, picks);
    expect((await catalogue.getFeatured()).map((item) => item.id)).toEqual(picks);
    expect((await catalogue.list({ q: 'cotton', page: '1' })).products.map((item) => item.id)).toEqual([1, 3, 20]);
    expect(await catalogue.getPhoto(3)).toEqual({ bytes, contentType: 'image/png' });
    expect(source.getProducts).toHaveBeenCalledTimes(2);
    expect(source.getPhoto).toHaveBeenCalledTimes(2);
    const smaller = catalogueFixture().filter((item) => picks.includes(item.id));
    source.getProducts.mockResolvedValue(smaller);
    await importCatalogue(sql, source, picks);
    expect(await repository.getProducts()).toHaveLength(5);
  });

  it('preserves the prior snapshot on supplier, validation and transaction failures', async () => {
    const source = supplier();
    await importCatalogue(sql, source, picks);
    const repository = new PostgresProductSource(sql);
    const original = await repository.getProducts();
    source.getProducts.mockResolvedValueOnce([product()]);
    await expect(importCatalogue(sql, source, picks)).rejects.toThrow();
    source.getPhoto.mockRejectedValueOnce(new Error('unavailable'));
    await expect(importCatalogue(sql, source, picks)).rejects.toThrow();
    source.getPhoto.mockResolvedValueOnce({ bytes: Buffer.from('not a photo'), contentType: 'image/png' });
    await expect(importCatalogue(sql, source, picks)).rejects.toThrow();
    const interrupted: SqlClient = { query: (text, values) => text.includes('INSERT INTO linden_catalogue.products')
      ? Promise.reject(new Error('interrupted write')) : sql.query(text, values) };
    await expect(importCatalogue(interrupted, source, picks)).rejects.toThrow();
    expect(await repository.getProducts()).toEqual(original);
    expect(await repository.getPhoto(original[0]!.image)).toEqual({ bytes, contentType: 'image/png' });
  });

  it('fails closed on empty, missing or unavailable data without exposing a driver error', async () => {
    const repository = new PostgresProductSource(sql);
    await expect(repository.getProducts()).rejects.toMatchObject({ code: 'UPSTREAM_INVALID_DATA' });
    await expect(repository.getPhoto(product().image)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    const broken = new PostgresProductSource({ query: async () => { throw new Error('private database detail'); } });
    await expect(broken.getProducts()).rejects.toMatchObject({ code: 'UPSTREAM_ERROR' });
    await expect(broken.getPhoto(product().image)).rejects.not.toThrow('private database detail');
  });

  it('resolves a stored product photo in one indexed statement, even while the catalogue can be refreshed', async () => {
    await importCatalogue(sql, supplier(), picks);
    const query = vi.fn(sql.query);
    const catalogue = new CatalogueService(new PostgresProductSource({ query }), picks);
    expect(await catalogue.getPhoto(3)).toEqual({ bytes, contentType: 'image/png' });
    expect(query).toHaveBeenCalledTimes(1);
    expect(query.mock.calls[0]?.[1]).toEqual([3]);
    await expect(catalogue.getPhoto(999)).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('uses a bounded pool and verifies certificates outside loopback', async () => {
    const local = createCataloguePool('postgres://localhost/catalogue');
    const remote = createCataloguePool('postgresql://db.example.test/catalogue?sslmode=require&channel_binding=require');
    expect(local.options.ssl).toBe(false);
    expect(remote.options.ssl).toEqual({ rejectUnauthorized: true });
    expect(remote.options.connectionString).not.toContain('sslmode');
    expect(remote.options.max).toBeLessThanOrEqual(3);
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    remote.emit('error', new Error('private driver details'));
    expect(log).toHaveBeenCalledWith(JSON.stringify({ event: 'catalogue_connection_error' }));
    expect(() => createCataloguePool('postgres://db.example.test/catalogue?sslmode=disable')).toThrow('DATABASE_URL');
    await Promise.all([local.end(), remote.end()]);
  });

  it('rejects a snapshot above the total photo budget before starting a transaction', async () => {
    const large = Buffer.alloc(4 * 1024 * 1024);
    bytes.copy(large);
    const items = Array.from({ length: 17 }, (_, index) => product({ id: index + 1, image: `https://fakestoreapi.com/img/${index}.png` }));
    const query = vi.fn();
    await expect(importCatalogue({ query }, { getProducts: async () => items, getPhoto: async () => ({ bytes: large, contentType: 'image/png' }) }, [1, 2, 3, 4, 5]))
      .rejects.toThrow('budget');
    expect(query).not.toHaveBeenCalled();
  });
});

it('ENQ-3 shares counters across instances, expires old rows and stores no raw IP', async () => {
  const first = new PostgresRateStore(sql, 'same-test-key');
  const second = new PostgresRateStore(sql, 'same-test-key');
  for (const store of [first, second]) store.init({ windowMs: 600000 });
  const key = '192.0.2.10';
  expect((await first.increment(key)).totalHits).toBe(1);
  const next = await second.increment(key);
  expect(next.totalHits).toBe(2); expect(next.resetTime).toBeInstanceOf(Date);
  await first.decrement(key); expect((await second.increment(key)).totalHits).toBe(2);
  const { rows } = await sql.query('SELECT key_hash FROM linden_catalogue.enquiry_limits');
  expect(rows[0]?.['key_hash']).toMatch(/^[a-f0-9]{64}$/);
  await second.increment('192.0.2.11');
  await database.exec("UPDATE linden_catalogue.enquiry_limits SET expires_at = now() - interval '1 minute'");
  expect((await second.increment(key)).totalHits).toBe(1);
  await first.resetKey(key);
  expect((await sql.query('SELECT * FROM linden_catalogue.enquiry_limits')).rows).toEqual([]);
});