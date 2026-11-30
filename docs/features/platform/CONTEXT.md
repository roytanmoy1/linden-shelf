# Platform context

- [Root scripts](../../../package.json) own startup and release commands. [Vite](../../../services/catalogue-web/vite.config.ts) proxies `/api` locally; [Compose](../../../compose.yaml) uses nginx.
- [API configuration](../../../services/catalogue-api/src/config.ts) validates server settings. Never expose a database URL or SMTP credential in a frontend build variable.
- [Local launcher](../../../scripts/dev.mjs), [shared runtime](../../../services/catalogue-api/src/runtime.ts), [Vercel packager](../../../scripts/build-vercel.mjs) and [artifact smoke check](../../../tests/platform-smoke.mjs) implement PLT-1 through PLT-3. The four-viewport Playwright suite tests the UI separately.
- [CI](../../../.github/workflows/ci.yml) and [container checks](../../../tests/container-config.integration.test.ts) protect the original reviewer path.
- [Catalogue](../catalogue/SPEC.md) and [enquiries](../enquiries/SPEC.md) own business behavior. Platform changes should not change their responses.

Start with the [spec](SPEC.md), make a failing check, implement at the owning boundary and verify with the real local services. Cloud provisioning and promotion require separate review.

## Vercel and Neon

1. After review, create a **dedicated** Neon database and a separate preview branch for testing. Use a migration/owner role for imports and a restricted login for the app. Do not reuse another project's database.
2. On a trusted machine, set `DATABASE_URL_UNPOOLED` to the owner's direct connection string (or set `DATABASE_URL` for these commands only). Run `npm ci`, `npm run db:migrate`, then `npm run db:sync`. Use the same `FEATURED_PRODUCT_IDS` as the app. The sync fetches the complete supplier catalogue and images before an atomic replacement. It removes missing items **only inside the managed catalogue schema**. An error preserves the old snapshot. Re-run the command intentionally to refresh data.
3. Give the runtime role `CONNECT` on the database, `USAGE` on `linden_catalogue`, `SELECT` on `products` and `photos`, and `SELECT, INSERT, UPDATE, DELETE` on `enquiry_limits`. Do not grant the runtime role DDL or catalogue write privileges. Do not put an owner or unpooled admin URL on Vercel.
4. Import the repository **root** into Vercel with the Other preset and Node **24.x**. The checked-in build command creates [Build Output v3](https://vercel.com/docs/build-output-api): `static/` and one Node function for `/api`. No database or SMTP access is needed to build. Alternatively host the static directory elsewhere and reverse-proxy `/api` to the API host; the browser contract stays unchanged.
5. In Vercel's server environment set `DATABASE_URL` to the Neon **pooled** TLS URL (`sslmode=require` or `verify-full`), `ALLOWED_ORIGINS` to the exact HTTPS storefront origin(s), and `RATE_LIMIT_SECRET` to a password-manager-generated random key of at least 32 characters. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM`, `SALES_EMAIL`, and `SMTP_SECURE=true` for implicit TLS (normally port 465) or `false` for STARTTLS (normally 587). Scope preview and production settings separately; use only a test inbox for preview.
6. Deploy a **preview** after approval. Verify `/api/health`, `/api/products/featured`, one photo, a direct `/products/:id` load, and one confirmed delivery. A health response alone does not prove a database or inbox works. Promote only after those checks. Roll back the deployment using Vercel; catalogue rollback is separate (restore the Neon branch or reimport a known-good snapshot).

There is no public migration route or on-deploy seed. Runtime instances reuse a two-connection pool. Vercel's managed ingress overwrites the forwarded IP; direct native mode does not trust forwarding headers. PostgreSQL stores hashed, expiring rate counters, not customer messages or raw IPs.

For a CLI preview **after approval**, from the repository root, use your own Vercel login:

```sh
vercel login
vercel link
vercel pull --environment=preview
vercel build
vercel deploy --prebuilt
```

Select the intended project when linking. `.vercel/` is private local build/configuration output; never commit it. The commands above do not promote to production.
