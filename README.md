# audit-report-renderer

Turns the audit of a website into a report for its owner: slides (PPTX) and a PDF, from one file. With an older audit next to it, it also says what changed. Plain code, no model.

Making slides from data is common. The part that isn't: **the report can't say more than the audit found.** What wasn't checked is printed as "not checked", what doesn't fit goes on another page, and data that contradicts itself is refused.

It started as a small server of mine that made such reports. When I went through it afterwards I found fourteen mistakes. Given an audit in which nothing had been checked, it printed "violates the GDPR" and "no critical violation found" in the same slides. This is a rewrite that closes them. **The bakery, its website and the studio are invented.**

## An example

```
$ audit-report examples/bakery.json --before examples/bakery-before.json --brand examples/brand.json --out report.pdf
report.pdf: 8 pages
```

The second page:

![What changed since 3 November 2026: 2 new, 4 still there, 5 can't compare, 5 fixed, and the list](docs/page.png)

The same command with `--out report.pptx` gives the same eight pages as slides.

## How it works

```mermaid
flowchart LR
    A[audit.json] --> C{complete, and no contradictions?}
    O[older.json] --> C
    B[brand.json] --> C
    C -- no --> R[refused, the field is named, nothing is written]
    C -- yes --> L[layout: every line measured, every page decided]
    L --> P[PDF]
    L --> S[PPTX]
```

| What went wrong in the original | What happens here |
|---|---|
| Nothing known about cookies: "missing, violates the GDPR" | Refused, or "not checked" if the audit says so ([ADR 001](docs/adr/001-the-audit-is-checked-first.md)) |
| Nothing known about violations: "no critical violation found" | Same |
| A missing score was printed as 0 | There are no scores, only counts ([ADR 002](docs/adr/002-not-checked-is-printed.md)) |
| No usable plan: six ready-made actions, as if they were the client's | Nothing is made up. Only the audit's own sentences are printed |
| Any form got a tick for "GDPR forms" | Every line has the answer the audit gave |
| The score gauge showed 60 as more than 75 | There's no gauge |
| Last month 0, this month 40: "no change" | Four answers, one of them "can't compare" ([ADR 005](docs/adr/005-four-answers-to-what-changed.md)) |
| A score of 95 called "critical", and 140 out of 100, were printed | Contradictions and unknown fields are refused |
| One violation with commas in it became three | A list has to be a list |
| A word earlier in the text was taken for a heading, so the wrong part was printed | Nothing is searched for in text, except the rule's name at the end of an accessibility finding |
| 4 of 7 violations were shown, and nothing said so | All of them, on as many pages as they need ([ADR 003](docs/adr/003-text-is-measured.md)) |
| A line of "=" ended a section, and the rest was gone | Text has no special signs |
| 1,200 characters went into a box an inch high | Every line is measured first |
| The PDF printed "Łódź" as other characters | The font is in the file, and a character it doesn't have stops the program |

All fourteen were shown by running the original's own code on invented data; for the tick for forms, part of it was only read in the code. Whether a wrong report ever reached anyone isn't known.

## Use

```
git clone https://github.com/migueluisoliveira/audit-report-renderer && cd audit-report-renderer
npm ci
node src/cli.ts audit.json --out report.pptx
```

- `audit.json` is what [site-audit-cli](https://github.com/migueluisoliveira/site-audit-cli) prints with `--json`.
- `--out` ends in `.pdf` or `.pptx`. A file that's already there is replaced.
- `--before older.json` adds what changed. It has to be an older audit of the same page.
- `--brand brand.json` adds a name, a contact line, two colours and a PNG logo ([example](examples/brand.json)). Colours too weak to read on white are refused.
- The exit code is 0 when the report was written, and 2 when it wasn't.

Node ≥ 22.18 runs the TypeScript directly, so there's no build step.

## Limits

- **One emoji in the audited page's title stops the program**, because the font doesn't have it. Latin, Greek and Cyrillic letters work. Chinese, Arabic and Hebrew don't.
- The report's own words are English, and it's only as right as the audit.
- The slides were looked at in macOS Quick Look, not in PowerPoint.
- They name Arial. On a computer without it, or without a font of the same widths, lines come out longer or shorter.
- The PDF has a title and a language, but no tags for screen readers.
- "Fixed" means that the check that failed is ok now, not that somebody repaired it.
- `npm audit` names `image-size`, which pptxgenjs lists as a dependency. pptxgenjs 4.0.1 never loads it.

## Tests

```
npm test   # 80 tests, no internet, no key
```

- **Every finding and all of its evidence** is looked for in the report, also with 60 pieces of evidence and a sentence of 1,200 characters.
- **Both files are read back** and compared with the layout, page by page.
- **Nothing leaves its page or lies on other text.**
- **All nine pairs of answers**, then and now, have their own test.
- **Saved layouts** compare text and places, not bytes, because both formats have dates inside.

To check that the tests guard real behaviour, I took 85 rules out, one at a time. In the first round 23 went unnoticed. Three of those did nothing useful, and they're gone. The rest have tests now, and the last round, with one rule more, caught all 83.

Looking at every page found what no test had: in the slides, a full page of small text ran into the last line. The line breaks were the cause, and there's a test for it now.

## Non-goals

Scores, prices, legal wording, a server, sending the report, and a model that writes a summary.

## How this was built

I built the original, and this repo is a clean-room rewrite of one part of it: no code, texts or data were copied. I used Claude Code as a pair programmer.

## License

MIT. The font in `fonts/` is Liberation Sans, under the [SIL Open Font License 1.1](fonts/LICENSE).
