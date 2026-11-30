BEGIN;

CREATE SCHEMA IF NOT EXISTS linden_catalogue;

CREATE TABLE IF NOT EXISTS linden_catalogue.photos (
  source_url text PRIMARY KEY,
  media_type text NOT NULL CHECK (media_type IN ('image/png', 'image/jpeg', 'image/webp')),
  bytes bytea NOT NULL CHECK (octet_length(bytes) BETWEEN 1 AND 4194304)
);

CREATE TABLE IF NOT EXISTS linden_catalogue.products (
  id bigint PRIMARY KEY CHECK (id BETWEEN 1 AND 9007199254740991),
  document jsonb NOT NULL CHECK (jsonb_typeof(document) = 'object' AND document ? 'id' AND (document->>'id')::bigint = id),
  photo_url text GENERATED ALWAYS AS (document->>'image') STORED NOT NULL REFERENCES linden_catalogue.photos(source_url)
);

CREATE TABLE IF NOT EXISTS linden_catalogue.enquiry_limits (
  key_hash char(64) PRIMARY KEY,
  hits integer NOT NULL CHECK (hits >= 0),
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS enquiry_limits_expiry ON linden_catalogue.enquiry_limits (expires_at);

COMMIT;