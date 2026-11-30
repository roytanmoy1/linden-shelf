# Decisions

## Gaps in the Acceptance Criteria

| What the brief leaves open | Decision and reason |
| --- | --- |
| Who chooses the five, and in what order? | The operator sets `FEATURED_PRODUCT_IDS`: exactly five distinct product IDs, in display order. Defaults `3,5,11,18,20` cover all four current categories. An environment setting avoids an admin UI or code edit. Invalid lists fail startup; a selected product absent from the supplier fails explicitly. |
| What counts as top rated within a category? | With Recommended sorting, show that category's editorial picks first and each remaining item once. Explicit price, rating or alphabetical sorting ranks the entire filtered set. An unknown category is 404. |
| Which text matches? What about whitespace or no term? | Submit by button or Enter, not on every keystroke. Trim the term and match case-insensitive substrings in title, description or category. Empty means browse all; no match is a successful empty list. No fuzzy ranking or ID/price matching. |
| What is a detail page? | A shareable `/products/:id` with photo, title, description, category, USD price and rating. Refresh works. A malformed ID is 400; a valid but absent ID is 404. USD is an assumption because the supplier has no currency field. |
| What contact details and what kind of delivery? | Require name and email; message is optional. No phone, account or stored contact history. Use the customer's email only as Reply-To and a fixed sales inbox as recipient. Confirm only after SMTP accepts that recipient. Local Mailpit is a genuine SMTP inbox for an account-free review, not evidence of external delivery. |
| Which external requests can the browser make? | None are needed. Product data and photo bytes come from our backend; a product ID identifies its photo. Only the server contacts the supplier. This satisfies the constraint even when photos count as product data. |

No required journey was cut. Cart, checkout, accounts and an admin editor are
outside the catalogue scope. See the [feature specs](README.md#verify-and-change).

## Implementation Trade-offs

- **Two sources, one contract.** Without a database, the local demo needs only the public supplier. With `DATABASE_URL`, all catalogue reads, including photos, come from PostgreSQL. Hosted mode never silently substitutes supplier or fixture data.
- **Operator-owned imports.** Validate the full catalogue, five picks and raster bytes before a transaction. Atomic replacement costs more than incremental updates, but a failed sync cannot expose half a catalogue. At the current size it is reasonable to keep deduplicated photos in Postgres (4 MiB per photo, 64 MiB total import budget).
- **Separate privileges.** A migration/import role writes the catalogue. Runtime needs catalogue reads and writes only to the quota table. Remote database connections verify TLS certificates; neither the storefront nor the logs need the URL.
- **Enquiries and privacy.** Contact fields exist in the form and outgoing email, not the database. A network failure can occur after SMTP accepts a message: retain the draft, report uncertainty and never retry automatically. Database mode shares rate limits between instances using keyed hashes and expiring counters.
- **Deployment.** The same Express composition backs a standalone Node server and one warm Vercel function. The React build is static; an ingress forwards `/api` separately from SPA deep links. Production policy allows no external browser data or image requests.
- **Review.** Specs and context are feature-owned. Test doubles verify failure paths; a real browser and local inbox verify delivery. A local package or PostgreSQL test is not a hosted deployment.

## Growth Beyond the Proof of Concept

Keep storage behind `ProductSource`, delivery behind `EnquiryMailer` and visual
design in the frontend. A larger inventory can move filtering/paging into SQL
and photos into object storage without changing the product-ID HTTP routes.

## With Another Day

- Verify a Vercel preview against a dedicated Neon branch and a test mailbox before promotion.
- Measure real database latency and image egress before introducing a CDN or SQL indexes for search.
- Do a human accessibility pass and agree on delivery guarantees before adding a durable email outbox.
