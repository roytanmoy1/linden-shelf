# Linden Shelf

## Spec-driven changes

1. Pick the owning feature: [catalogue](../docs/features/catalogue/SPEC.md), [enquiries](../docs/features/enquiries/SPEC.md), or [platform](../docs/features/platform/SPEC.md). Read its adjacent `CONTEXT.md`. If behavior changes, update the acceptance criterion before code.
2. Plan against a criterion ID. Identify the owner, trust boundary, smallest failing check and any migration/rollback impact.
3. Implement the smallest change that passes that check. Keep infrastructure behind adapters and one HTTP contract for all frontends.
4. Review the diff against the criterion, including failure paths, secrets and accessibility. Run focused tests, then the release gates. Record real evidence and any unverified environment separately.
5. Hand off a local diff and proposed PR target. A human approves commit/push, cloud writes and deployment; approval for one does not authorize the others.

Open this checkout as a VS Code workspace to use the [feature-change prompt](prompts/feature-change.prompt.md) and the manual, read-only [Feature Review agent](agents/feature-review.agent.md). These are engineering roles, not runtime AI services. Use additional agents only when explicitly authorized; the same workflow works with one developer.

## Project boundaries

- Use Node 24, npm 11 and the root lockfile. Keep runtime contracts in `packages/contracts`.
- React owns presentation and URL-backed navigation. Express owns matching, sorting and paging. Keep the five editorial IDs distinct from numeric ratings.
- Inject `ProductSource` and `EnquiryMailer` at startup. No production fixtures, arbitrary upstream URLs or browser-to-supplier metadata requests.
- Cache validated public browse data only. Enquiries resolve fresh products and require acceptance of the configured sales recipient. Never persist or log contact fields.
- Trust forwarding headers only behind the protected single-hop ingress. Keep SMTP, credentials and real env files off the client and out of Git.
- Test behavior first, reuse fixtures, run the focused check, then the release gates in [the README](../README.md). Distinguish real SMTP receipts from UI fixtures and automated accessibility from human review.
- Do not publish, push, create a PR or deploy without separate authorization.
