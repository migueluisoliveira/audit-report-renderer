# 002. "Not checked" is printed, and there's no score

**Status:** accepted

## Context
The original was built around scores from 0 to 100. A score hides which part nobody looked at, and it could contradict the level printed next to it.

## Decision
The first page has three counts: problems, not checked, ok. Every "not checked" is listed with its reason, with its own word and colour. The word always stands there, so nothing depends on seeing the colour. If the page couldn't be read at all, the report says that, says why, and shows only what the browser did find out, such as a bad certificate.

## Consequences
There's no single number to compare two sites with. site-audit-cli decided the same.
