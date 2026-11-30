# Linden Shelf

Browse products, compare prices and send a sales enquiry. The React/Vite storefront
is a static client of a headless Express API. TypeScript contracts keep both in sync;
the API, not the browser, owns products, photos, storage and email.

The [shared constants](packages/contracts/src/constants.ts) define API paths and input limits.
[API middleware](services/catalogue-api/src/http/middleware.ts) enforces request policy;
[route validators](services/catalogue-api/src/http/validation.ts) pass parsed inputs to handlers.

## Try the app

From the solution checkout, with Docker running:

```sh
docker compose up --build
```

Open the [storefront](http://localhost:3000) and the [local sales inbox](http://localhost:8025).
No Node installation, account, database credentials or `.env` file is needed.
This demo reads products from Fake Store, so it needs internet. Stop with `docker compose down`.

## Develop without Docker

With **Node 24 and npm 11**, run these from the repository root:

```sh
npm ci
npm run dev
```

This starts **both** servers and prints their URLs, normally [web](http://127.0.0.1:5173)
and [API health](http://127.0.0.1:3001/api/health). Stop with Ctrl+C. Frontend edits reload;
restart the command for backend changes. To receive native test enquiries, also run
`mailpit --listen 127.0.0.1:8025 --smtp 127.0.0.1:1025`, or use Docker above.

**No Node yet?** On Windows, install a version manager with `winget install --id Schniz.fnm -e`.
Open a new PowerShell window in this checkout and run:

```powershell
fnm env --shell powershell | Out-String | Invoke-Expression
fnm install 24
fnm use 24
node --version
```

On macOS, use `brew install node@24` and `export PATH="$(brew --prefix node@24)/bin:$PATH"`.
On Linux with nvm, use `nvm install 24` and `nvm use 24`, or get the
[official Node 24 installer or binary](https://nodejs.org/en/download). Use npm 11 (`npm install -g npm@11` if needed).

## Storage and deployment

Locally, leaving `DATABASE_URL` unset uses the account-free supplier. With a
database configured, Express reads **both records and images from PostgreSQL**.
Run `npm run db:migrate` and `npm run db:sync` explicitly against your chosen database.
On Vercel, a database is required. [Vercel + Neon setup, roles and rollback](docs/features/platform/CONTEXT.md#vercel-and-neon).
See [.env.example](.env.example) for settings. Keep real connection strings and SMTP credentials out of Git and the frontend.

## Verify and change

```sh
npm run test:coverage
npm run typecheck
npm run lint
npm run build:vercel
npm run test:platform
```

For browser tests, run `npx playwright install chromium` once and `npm run test:browser`.
With Compose and Mailpit running, `npm run test:acceptance` also verifies one actual local email.
[CI](.github/workflows/ci.yml) checks the build; it does not deploy the app.

| Feature | Behavior | Implementation context |
| --- | --- | --- |
| Catalogue and HTTP API | [Spec](docs/features/catalogue/SPEC.md) | [Context](docs/features/catalogue/CONTEXT.md) |
| Sales enquiries | [Spec](docs/features/enquiries/SPEC.md) | [Context](docs/features/enquiries/CONTEXT.md) |
| Local and hosted runtime | [Spec](docs/features/platform/SPEC.md) | [Context](docs/features/platform/CONTEXT.md) |

[Development workflow](.github/copilot-instructions.md) · [Decisions](DECISIONS.md) · [AI usage](AI_USAGE.md) · [Assessment evidence](docs/acceptance.md) · [Time log](docs/time-log.md)
