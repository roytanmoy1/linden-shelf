# Catalogue context

- [Contract](../../../packages/contracts/src/catalogue.ts): validation, query types and response shapes. [Wire constants](../../../packages/contracts/src/constants.ts) are shared by Express and the frontend; [HTTP policy](../../../services/catalogue-api/src/http/constants.ts) is server-only.
- [Service](../../../services/catalogue-api/src/catalogue/catalogue-service.ts): editorial order, search, filters and paging. Do not duplicate these rules in React or SQL adapters.
- [Source interface](../../../services/catalogue-api/src/catalogue/product-source.ts): metadata and photo bytes. Source selection belongs in the backend composition root.
- [Postgres adapter and import](../../../services/catalogue-api/src/catalogue/postgres-source.ts) use the [versioned migration](../../../db/001_catalogue.sql). [SQL integration checks](../../../tests/postgres.integration.test.ts) exercise rollback and shared quotas in an isolated database.
- [Browser client](../../../services/catalogue-web/src/api/client.ts): same-origin HTTP only. The UI can be replaced without changing the database.
- Evidence: [service tests](../../../services/catalogue-api/src/catalogue/catalogue-service.test.ts), [HTTP tests](../../../services/catalogue-api/src/app.integration.test.ts), and [browser journeys](../../../tests/browser/catalogue.spec.ts).

Use the [spec](SPEC.md) when changing either provider. Preserve existing HTTP clients and the five-pick rule.
