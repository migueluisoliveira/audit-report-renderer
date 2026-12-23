# 005. Four answers to "what changed?"

**Status:** accepted

## Context
The original said "no change" when last month's score was 0 or missing. The opposite mistake is as easy: a problem that nobody checked this time looks like one that's gone.

## Decision
New, fixed, still there, can't compare. If a thing wasn't checked in one of the two audits, it can't be compared, and the report says what it was then and what it is now. Checks are matched by their id. Accessibility findings all have the same id, so they're matched by the rule in brackets at the end of their text. axe-core names only rules that were broken or unsure, so a rule it doesn't name counts as fine only if it ran on a page that was read to the end.

## Consequences
"Fixed" is rarer than it could be. An audit of another page, or one that isn't older, is refused. If site-audit-cli changed how it writes the rule's name, those findings would no longer be told apart.
