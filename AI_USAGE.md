# AI Usage

GitHub Copilot in VS Code helped plan, implement and test the original catalogue
and sales enquiry journeys. The 30 November 2026 follow-up added the PostgreSQL
source, local launcher and Vercel build. The [project instructions](.github/copilot-instructions.md)
describe the spec-driven implementation and review workflow.

first iteration: Haiku 4.5; 30 November 2026: Haiku 5.5.

## Plan

Start with the five customer journeys. Test the data contracts and catalogue
rules, connect React to the HTTP API, then test the complete enquiry against
a local SMTP inbox. Keep provider code separate so it can be replaced.

## Decisions That Changed the Build

1. Treat the five featured products as the owner's ordered picks, not the five highest ratings.
2. Verify delivery, not just a thank-you screen: refuse SMTP, retain the form, retry, and check the actual inbox.
3. Share overlapping catalogue reads, but resolve the product afresh before quoting its price in a sales enquiry.
4. Route photos as well as metadata through the backend. A browser test checks that no supplier request escapes that boundary.

## A Mistake We Caught

An early browser test intercepted the frontend API-client module as well as
HTTP requests. Inspecting the failed request showed that the backend was fine.
The [test](tests/browser/catalogue.spec.ts) now intercepts `/api/` paths only.

[Verification](docs/acceptance.md) | [Time breakdown](docs/time-log.md)
