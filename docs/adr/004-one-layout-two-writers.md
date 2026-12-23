# 004. One layout, two writers

**Status:** accepted

## Context
In the original, the slides and the PDF were separate programs, and said different things about the same audit.

## Decision
The layout decides every page, line and place. The PDF and the PPTX only draw them. A test reads both files back and compares them with the layout, page by page.

## Consequences
In the PPTX every line is a paragraph of its own, so somebody who edits a long sentence in PowerPoint has to move the line ends. Soft line breaks would be nicer, but pptxgenjs 4.0.1 writes them in a way the format doesn't allow. Nothing from the audited page becomes a link in either file.
