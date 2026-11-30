import { Pool } from 'pg';
import { databaseUrlSchema, isLoopback } from './config.js';

export interface SqlClient {
  query(text: string, values?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
}

export function createCataloguePool(connectionString: string) {
  if (!databaseUrlSchema.safeParse(connectionString).success) throw new Error('Invalid configuration: DATABASE_URL');
  const url = new URL(connectionString);
  const mode = url.searchParams.get('sslmode');
  const localPlaintext = isLoopback(url.hostname) && (mode === null || mode === 'disable');
  url.searchParams.delete('sslmode');
  url.searchParams.delete('channel_binding');
  const pool = new Pool({ connectionString: url.href, ssl: localPlaintext ? false : { rejectUnauthorized: true },
    enableChannelBinding: true, max: 2, connectionTimeoutMillis: 5000, idleTimeoutMillis: 10000, statement_timeout: 10000, allowExitOnIdle: true });
  pool.on('error', () => console.error(JSON.stringify({ event: 'catalogue_connection_error' })));
  return pool;
}