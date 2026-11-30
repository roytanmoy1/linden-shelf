import { catalogueSchema, MAX_PRODUCTS } from '@linden-shelf/contracts';
import { ApiError } from '../http/errors.js';
import type { SqlClient } from '../postgres.js';
import type { ProductSource } from './product-source.js';
import { validatedPhoto } from './raster-photo.js';

const MAX_IMPORT_BYTES = 64 * 1024 * 1024;

export class PostgresProductSource implements ProductSource {
  constructor(private readonly db: SqlClient) {}

  private async rows(text: string, values: unknown[]) {
    try { return (await this.db.query(text, values)).rows; }
    catch { throw new ApiError('UPSTREAM_ERROR'); }
  }

  async getProducts() {
    const records = await this.rows('SELECT document FROM linden_catalogue.products ORDER BY id LIMIT $1', [MAX_PRODUCTS + 1]);
    const parsed = catalogueSchema.safeParse(records.map((record) => record['document']));
    if (!parsed.success) throw new ApiError('UPSTREAM_INVALID_DATA');
    return parsed.data;
  }

  private async storedPhoto(text: string, value: string | number) {
    const [photo] = await this.rows(text, [value]);
    if (!photo) throw new ApiError('NOT_FOUND');
    return validatedPhoto(photo['media_type'], photo['bytes']);
  }

  getPhoto(url: string) { return this.storedPhoto('SELECT bytes, media_type FROM linden_catalogue.photos WHERE source_url = $1', url); }

  getPhotoById(id: number) {
    return this.storedPhoto(`SELECT bytes, media_type FROM linden_catalogue.products AS product
      JOIN linden_catalogue.photos AS photo ON photo.source_url = product.photo_url WHERE product.id = $1`, id);
  }
}

export async function importCatalogue(client: SqlClient, source: ProductSource, picks: readonly number[]) {
  const parsed = catalogueSchema.safeParse(await source.getProducts('fresh'));
  if (!parsed.success || !picks.every((id) => parsed.data.some((item) => item.id === id))) throw new ApiError('UPSTREAM_INVALID_DATA');
  const products = parsed.data;
  const photos = new Map<string, ReturnType<typeof validatedPhoto>>();
  let totalBytes = 0;
  for (const url of new Set(products.map((item) => item.image))) {
    const downloaded = await source.getPhoto(url);
    const photo = validatedPhoto(downloaded.contentType, downloaded.bytes);
    totalBytes += photo.bytes.length;
    if (totalBytes > MAX_IMPORT_BYTES) throw new Error('Catalogue import exceeds the photo budget');
    photos.set(url, photo);
  }
  await client.query('BEGIN');
  try {
    await client.query('LOCK TABLE linden_catalogue.products, linden_catalogue.photos IN SHARE ROW EXCLUSIVE MODE');
    for (const [url, photo] of photos) await client.query(`INSERT INTO linden_catalogue.photos (source_url, media_type, bytes) VALUES ($1, $2, $3)
      ON CONFLICT (source_url) DO UPDATE SET media_type = EXCLUDED.media_type, bytes = EXCLUDED.bytes`, [url, photo.contentType, photo.bytes]);
    await client.query(`INSERT INTO linden_catalogue.products (id, document)
      SELECT (document->>'id')::bigint, document FROM jsonb_array_elements($1::jsonb) AS items(document)
      ON CONFLICT (id) DO UPDATE SET document = EXCLUDED.document`, [JSON.stringify(products)]);
    await client.query('DELETE FROM linden_catalogue.products WHERE NOT (id = ANY($1::bigint[]))', [products.map((item) => item.id)]);
    await client.query('DELETE FROM linden_catalogue.photos AS photo WHERE NOT EXISTS (SELECT 1 FROM linden_catalogue.products WHERE photo_url = photo.source_url)');
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
  return { products: products.length, photos: photos.size };
}