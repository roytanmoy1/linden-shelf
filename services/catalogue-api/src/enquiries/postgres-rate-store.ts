import { createHmac } from 'node:crypto';
import type { Options, Store } from 'express-rate-limit';
import type { SqlClient } from '../postgres.js';

export class PostgresRateStore implements Store {
  private windowMs = 0;
  constructor(private readonly db: SqlClient, private readonly secret: string | Buffer) {}

  init({ windowMs }: Pick<Options, 'windowMs'>) { this.windowMs = windowMs; }
  private digest(key: string) { return createHmac('sha256', this.secret).update(key).digest('hex'); }

  async increment(key: string) {
    const { rows } = await this.db.query(`WITH expired AS (
      DELETE FROM linden_catalogue.enquiry_limits WHERE expires_at <= now() AND key_hash <> $1
    ) INSERT INTO linden_catalogue.enquiry_limits AS quota (key_hash, hits, expires_at)
      VALUES ($1, 1, now() + $2::integer * interval '1 millisecond')
      ON CONFLICT (key_hash) DO UPDATE SET
        hits = CASE WHEN quota.expires_at <= now() THEN 1 ELSE quota.hits + 1 END,
        expires_at = CASE WHEN quota.expires_at <= now() THEN EXCLUDED.expires_at ELSE quota.expires_at END
      RETURNING hits, expires_at`, [this.digest(key), this.windowMs]);
    const counter = rows[0];
    if (!counter || typeof counter['hits'] !== 'number' || !(counter['expires_at'] instanceof Date)) throw new Error('Invalid quota response');
    return { totalHits: counter['hits'], resetTime: counter['expires_at'] };
  }

  async decrement(key: string) {
    await this.db.query('UPDATE linden_catalogue.enquiry_limits SET hits = greatest(hits - 1, 0) WHERE key_hash = $1', [this.digest(key)]);
  }

  async resetKey(key: string) {
    await this.db.query('DELETE FROM linden_catalogue.enquiry_limits WHERE key_hash = $1', [this.digest(key)]);
  }
}