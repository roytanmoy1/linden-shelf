# Platform specification

| ID | Acceptance criterion |
| --- | --- |
| PLT-1 | After `npm ci`, `npm run dev` starts the API and web app, prints their loopback URLs, and releases its listeners on exit. Docker Compose remains the one-command option including Mailpit. |
| PLT-2 | The UI builds to static assets and uses the public `/api` contract. The same Express app runs as a standalone Node server or a Vercel function; functions do not open a listening port. |
| PLT-3 | A Vercel runtime requires explicit database, origin and mail configuration. The connection string is server-only; migrations and imports never run during build or request handling. |
| PLT-4 | Changes remain local until a person approves publishing. A follow-up to PR #1 targets its feature branch, not `main`, while that PR is open. |

Verify local startup, a deep link, a JSON API error, a decoded photo, and a real local enquiry. A local or emulator pass does not establish a Vercel deployment or Neon connectivity. See [context](CONTEXT.md).
