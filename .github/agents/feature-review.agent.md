---
name: Feature Review
description: "Review a local Linden Shelf change against its feature spec, failure cases and recorded test evidence."
tools: [read, search]
agents: []
user-invocable: true
disable-model-invocation: true
---

# Review a feature change

Review only the supplied change or file list. Start with the owning feature's
`SPEC.md` and `CONTEXT.md` via the [project instructions](../copilot-instructions.md).
Trace each affected criterion into implementation and tests. Check error paths,
cross-feature contracts, secret exposure, migration reversibility and the
difference between simulated, local and hosted evidence where relevant.

Return findings first, ordered by severity, with a file reference and a way to
verify each finding. If none are found, list any unverified criteria or residual
risk. Do not change files, run commands, approve a release or publish anything.
