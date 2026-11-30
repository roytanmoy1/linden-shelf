# Catalogue specification

**Goal:** any HTTP client can browse the same catalogue without knowing its storage provider.

| ID | Acceptance criterion |
| --- | --- |
| CAT-1 | Home returns exactly the five configured IDs, in order. Filters, search, stable sorting and pagination produce the same responses with either source. |
| CAT-2 | With `DATABASE_URL`, metadata and raster photo bytes are read from PostgreSQL. A database failure is reported; it never falls back to the supplier. |
| CAT-3 | An explicit import validates the complete snapshot and editorial IDs before replacing data. A failed import leaves the previous catalogue readable. Repeating an import does not duplicate products. |
| CAT-4 | Browsers fetch images by product ID from `/api`, not from a database or supplier. Unknown products return 404. |
| CAT-5 | Validate and normalize catalogue queries and product IDs at the HTTP boundary before lookup. Invalid query shapes or IDs return 400; invalid filter values return 422. Rejected requests do not read catalogue data. |

The import is an operator command, not a public HTTP route. Product editing, checkout and accounts are out of scope. See [context](CONTEXT.md).

## HTTP contract

| GET | Successful response |
| --- | --- |
| `/api/health` | Process liveness, not a database or mail probe |
| `/api/categories` | `{categories: string[]}` |
| `/api/products/featured` | `{products: Product[5]}` |
| `/api/products` | `{products, featuredIds}`; add `page` for `{pagination: {page, pageCount, pageSize, total}}` |
| `/api/products/:id` | `{product}` or 404 |
| `/api/products/:id/photo` | PNG, JPEG or WebP bytes for a known ID, at most 4 MiB |

Example: `GET /api/products?q=SSD&maxPrice=150&minRating=4&sort=price-asc&page=1`.
Selectors: `q`, `category`, `minPrice`, `maxPrice`, `minRating`, `featured=1`, `sort`, `page`.
Text matches title, description or category, case-insensitively. Pages contain eight products.
Set `FEATURED_PRODUCT_IDS` to five distinct IDs to change the editorial selection.
