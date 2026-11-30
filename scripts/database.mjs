import { readFile } from 'node:fs/promises';
import { FakeStoreProductSource } from '../services/catalogue-api/dist/catalogue/fake-store-source.js';
import { importCatalogue } from '../services/catalogue-api/dist/catalogue/postgres-source.js';
import { readConfig } from '../services/catalogue-api/dist/config.js';
import { createCataloguePool } from '../services/catalogue-api/dist/postgres.js';

const command = process.argv[2];
let pool;
let client;
try {
  if (!['migrate', 'sync'].includes(command)) throw new Error('Unsupported database operation');
  const connection = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!connection) throw new Error('Missing database connection');
  pool = createCataloguePool(connection);
  client = await pool.connect();
  if (command === 'migrate') {
    await client.query(await readFile(new URL('../db/001_catalogue.sql', import.meta.url), 'utf8'));
    console.log('Catalogue migration 001 applied.');
  } else {
    const config = readConfig({ FEATURED_PRODUCT_IDS: process.env.FEATURED_PRODUCT_IDS });
    const result = await importCatalogue(client, new FakeStoreProductSource(config), config.featuredProductIds);
    console.log(`Imported ${result.products} products and ${result.photos} photos.`);
  }
} catch {
  console.error('Database operation failed. Check the server-only database URL, migration, permissions and supplier availability.');
  process.exitCode = 1;
} finally {
  client?.release();
  await pool?.end();
}