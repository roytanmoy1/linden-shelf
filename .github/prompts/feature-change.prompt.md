---
description: "Implement one Linden Shelf feature criterion with a failing check and local verification."
argument-hint: "Feature, criterion ID and desired behavior (for example CAT-3: retain the previous import on photo failure)"
agent: agent
tools: [read, search, edit, execute]
---

# Implement a feature criterion

Use the [project workflow](../copilot-instructions.md). Locate the requested
criterion and its sibling context file. If the behavior is new, propose the
criterion and non-goals before implementation; ask before expanding scope.

Reproduce the gap, implement at the owning boundary and run the same check.
Report the criterion ID, changed files, actual test results and any environment
not verified. Leave the diff local for review. Do not stage, publish, provision
or deploy as part of this prompt.
