# Sales enquiry specification

| ID | Acceptance criterion |
| --- | --- |
| ENQ-1 | Only a valid product ID, name, email and optional message are accepted. Product details and the sales recipient come from the server. |
| ENQ-2 | Show thanks only after the configured SMTP recipient accepts the message. Failure preserves the draft and does not retry automatically. |
| ENQ-3 | Do not put contact fields in catalogue storage, logs or browser storage. Bound request size and enforce the five-attempt, ten-minute quota across hosted instances. |
| ENQ-4 | Before product lookup or email, enforce origin, uncompressed bounded JSON and the shared body schema. An enquiry preflight may request POST and Content-Type only; unsupported requests return 400 without spending a submission attempt. Only an allowlisted browser origin can read cross-origin responses, including Retry-After on 429. |

No leads database or external email is required for local review. Use Mailpit to verify actual local delivery; a mocked success is not a receipt. See [context](CONTEXT.md).

`POST /api/enquiries` accepts JSON `{productId, name, email, message?}`. A successful
response is `{status: "sent"}`. Invalid fields return 422, disallowed origins
403, an exceeded quota 429 with `Retry-After`, and an unconfirmed SMTP delivery
503. Errors use `{error: {code, message, details}}` without submitted values.
