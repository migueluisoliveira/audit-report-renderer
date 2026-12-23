# 003. Text is measured before it's placed

**Status:** accepted

## Context
The original showed 4 of 7 violations and 3 of 5 steps, and didn't say so. It put 1,200 characters into a box an inch high. Letters its PDF font didn't have came out as other letters.

## Decision
Every line is measured with Liberation Sans, which has the widths of Arial. The PDF carries the font, and the PPTX names Arial. What doesn't fit goes to a next page with "continued" in its heading, and nothing gets smaller. A character the font doesn't have stops the program and is named, together with the finding it's in.

## Consequences
A long audit makes a long report. **One emoji in a page's title is enough to stop the program.** That's strict, but the other choices are to leave something out or to print something else. Hebrew is refused as well: the font has it, but it would be drawn in the wrong order.
