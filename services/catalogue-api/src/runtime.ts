import { randomBytes } from 'node:crypto';
import { createApp } from './app.js';
import { CatalogueService } from './catalogue/catalogue-service.js';
import { FakeStoreProductSource } from './catalogue/fake-store-source.js';
import { PostgresProductSource } from './catalogue/postgres-source.js';
import type { Config } from './config.js';
import { PostgresRateStore } from './enquiries/postgres-rate-store.js';
import { createSmtpTransport, SmtpEnquiryMailer } from './enquiries/smtp-mailer.js';
import { createCataloguePool } from './postgres.js';

export function createRuntime(config: Config) {
  const pool = config.databaseUrl ? createCataloguePool(config.databaseUrl) : undefined;
  const source = pool ? new PostgresProductSource(pool) : new FakeStoreProductSource(config);
  const transport = createSmtpTransport(config);
  const app = createApp({ catalogue: new CatalogueService(source, config.featuredProductIds),
    mailer: new SmtpEnquiryMailer(transport, config), allowedOrigins: config.allowedOrigins,
    trustIngressProxy: config.hosted || config.trustIngressProxy,
    ...(pool ? { rateLimitStore: new PostgresRateStore(pool, config.rateLimitSecret ?? randomBytes(32)) } : {}),
  });
  return { app, async close() { transport.close(); await pool?.end(); } };
}