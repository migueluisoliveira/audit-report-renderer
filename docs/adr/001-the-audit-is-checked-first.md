# 001. The audit is checked first, and nothing is filled in

**Status:** accepted

## Context
In the original, every missing field had a silent default. No data about cookies became "missing, violates the GDPR", no violations became a green tick, no score became 0, and no plan became a ready-made one. The same empty audit was at once a disaster and spotless.

## Decision
The input is what site-audit-cli prints with `--json`, format 1, with exactly its fields. A missing, empty or unknown field stops the program and is named, and so is an audit that contradicts itself: a check that is ok and a problem, or an "ok" on a page that wasn't read. Nothing is written then.

## Consequences
An unknown field is refused, not ignored, because otherwise it would be missing from the report without a word. If site-audit-cli gets a new field, it needs a new format number and a change here.
