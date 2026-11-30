import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { readConfig } from '../services/catalogue-api/src/config.js';
import * as postgres from '../services/catalogue-api/src/postgres.js';
import { createRuntime } from '../services/catalogue-api/src/runtime.js';
import { createVercelHandler } from '../services/catalogue-api/src/vercel-handler.js';

const hosted = { DATABASE_URL: 'postgresql://db.example.test/catalogue?sslmode=require', RATE_LIMIT_SECRET: 't'.repeat(32),
  ALLOWED_ORIGINS: 'https://store.example.test', SMTP_HOST: 'mail.example.test', SMTP_PORT: '587',
  SMTP_USER: 'demo', SMTP_PASSWORD: 'synthetic', MAIL_FROM: 'from@example.test', SALES_EMAIL: 'sales@example.test' };

describe('PLT-2/PLT-3 shared headless runtime', () => {
  it('can serve the standalone API without a database or trusted forwarding headers', async () => {
    const runtime = createRuntime(readConfig({}));
    try { expect((await request(runtime.app).get('/api/health')).status).toBe(200); expect(runtime.app.get('trust proxy')).toBe(false); }
    finally { await runtime.close(); }
  });

  it('initializes the hosted API once, retaining Express status codes and closed DB failure behavior', async () => {
    const pool = postgres.createCataloguePool('postgres://localhost/catalogue');
    const query = vi.spyOn(pool, 'query').mockRejectedValue(new Error('database connection detail'));
    const makePool = vi.spyOn(postgres, 'createCataloguePool').mockReturnValue(pool);
    const runtime = createRuntime(readConfig({ ...hosted, VERCEL: '1' }));
    const boot = vi.fn(() => runtime);
    const handler = createVercelHandler(hosted, boot);
    try {
      expect((await request(handler).get('/api/health')).status).toBe(200);
      const failed = await request(handler).get('/api/products');
      expect(failed.status).toBe(502); expect(failed.body.error.code).toBe('UPSTREAM_ERROR');
      expect(failed.text).not.toContain('database connection detail');
      expect(boot).toHaveBeenCalledTimes(1); expect(makePool).toHaveBeenCalledTimes(1); expect(query).toHaveBeenCalledTimes(1);
      expect(runtime.app.get('trust proxy')).toBe(1);
    } finally { await runtime.close(); }
  });

  it('returns a sanitized unavailable response when a function has no hosted configuration', async () => {
    const response = await request(createVercelHandler({ SMTP_PASSWORD: 'never-echo-this' })).get('/api/health');
    expect(response.status).toBe(503); expect(response.header['cache-control']).toBe('no-store');
    expect(response.header['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(response.header['referrer-policy']).toBe('no-referrer');
    expect(response.body.error.code).toBe('INTERNAL_ERROR'); expect(response.text).not.toContain('never-echo-this');
  });

  it('restores a rewritten API path and preserves duplicate client query fields for validation', async () => {
    const runtime = createRuntime(readConfig({}));
    const handler = createVercelHandler(hosted, () => runtime);
    try {
      expect((await request(handler).get('/api?__linden_path=%2Fapi%2Fhealth')).status).toBe(200);
      expect((await request(handler).get('/api?__linden_path=%2Fapi%2Fproducts&q=one&q=two')).status).toBe(400);
      expect((await request(handler).get('/api/health?__linden_path=%2Fapi%2Fhealth')).status).toBe(200);
      for (const path of ['/api/health?__linden_path=/api/products', '/api?__linden_path=//invalid.test',
        '/api?__linden_path=/api/health&__linden_path=/api/products']) {
        expect((await request(handler).get(path)).status).toBe(400);
      }
    } finally { await runtime.close(); }
  });

  it.each([{ ALLOWED_ORIGINS: 'http://example.test' }, { DATABASE_URL: 'postgres://localhost/catalogue' }, { SMTP_HOST: '127.0.0.1' }])(
    'rejects local-only hosted configuration', (override) => {
      expect(() => readConfig({ ...hosted, ...override, VERCEL: '1' })).toThrow(/Invalid hosted configuration/);
    });
});