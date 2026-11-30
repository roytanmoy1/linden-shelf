# Enquiry context

- [Request order](../../../services/catalogue-api/src/app.ts): set security and allowlisted CORS response headers, count POST attempts, enforce the origin decision, then parse bounded uncompressed JSON and validate it before lookup or SMTP. This lets allowed origins read Retry-After even on a quota rejection. OPTIONS does not spend quota; CORS is not authentication.
- [Shared schema](../../../packages/contracts/src/enquiry.ts): the browser API client validates a draft once for inline feedback; [server middleware](../../../services/catalogue-api/src/http/validation.ts) independently validates untrusted HTTP input. Neither side echoes submitted values in errors.
- [Mailer](../../../services/catalogue-api/src/enquiries/smtp-mailer.ts): fixed recipient; customer email is Reply-To. An ambiguous send is not a confirmed delivery.
- [Postgres rate store](../../../services/catalogue-api/src/enquiries/postgres-rate-store.ts): one atomic quota per keyed hash across warm instances. Local supplier-only mode uses the original in-memory store.
- [Form](../../../services/catalogue-web/src/product/enquiry.tsx): draft and pending state live on the product page.
- Verify [HTTP failures](../../../services/catalogue-api/src/app.integration.test.ts) and the [browser-to-Mailpit journey](../../../tests/reviewer-journey.mjs). Never test with a real customer address.

See the [spec](SPEC.md) before changing persistence or retry behavior.
