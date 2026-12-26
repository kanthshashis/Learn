# Content: shapes, rules and workflow

## Two sources
1. **Starter pack**, in `web/content/`. Written as code, checked by `tools/build-catalog.mjs`.
2. **Own content**, written in the Content studio and saved through `DB` in the table `content`.

Published own content joins the starter pack in memory (`sync` in `studio.js`), so every screen treats both the same. Own cases have keys from `u1000`. Lower `u` keys are a person's private drafts.

## An item in the studio
```
{ id, kind: course | case | path, st: draft | review | published | archived,
  d: working copy, live: published copy, ver, owner, note, due, upd, hist: [] }
```

### Course
```
name, line, path (subject), level, hours, metric, guard, outcomes[],
chapters[]: { t, goal, min, body, q: { s, o: [[answer, why] x4], a }, src: "Title | https://address" per line }
lab:     { t, intro, code, defects[]: { n, l: "4, 5", d, fix } }      the most serious defect first
project: { t, why, steps[], done[] }
```
`metric` is the number at work that should change. `guard` is the number that must not get worse.
`body` accepts only: `## heading`, `- list`, `**bold**`, `` `code` ``, `> advice`, code blocks and https links. Everything else is shown as text.

### Case
```
t, ctx (facts), code, o[4] (each starts with Approve or Block), a (best answer, 0 to 3), why, fix, rule, topic
```

### Path
```
name, who, line, steps[]: "c:<course id>" or "k:<case key>"
```

## Starter pack course file
`web/content/courses/<id>.js` calls `course({...})` once, with: `id, name, path, level, line, time, full, metric, unit, guard, outcomes[], lessons[], lab, exam[], project, cases[]`.
- `lessons[]`: `{ part, t, min, goal, body (HTML from the KIT helpers), q: { s, o: [[answer, why]...], a }, src: [[title, url]...] }`
- `lab`: `{ kind: 'review', t, min, lang, need, intro, code[] (lines), defects[]: { n, l[] (lines), d, fix }, decoys }`
- `exam[]`: eight of `[question, [answers], right, why]`
- `cases[]`: as above, plus `ch` (chapter) and `ask` (a question for the squad)

The review course is older and is split over `content.js`, `lab-files.js`, `review-a.js` and `review-b.js`.

## Automatic checks in the studio
**These stop publishing:** no title; a case without facts, change, explanation or rule; options that don't start with Approve or Block, are all of one kind, or repeat; a course with fewer than two chapters, a chapter under 40 words, or an unfinished question; a path with fewer than two steps or a step that no longer exists; anything that looks like a key, password, email address or card number.
**These warn:** the best answer is clearly the longest; more than 20 lines; no source; a short chapter; no lab, project or measure.

## Workflow
```
draft -> in review -> published -> archived
            |            |
            +-> draft    +-> new draft of the next version (the published one stays live)
```
- The reviewer ticks four points: the facts are right, the example works, one best answer, nothing confidential.
- The author can't approve. When something is returned, the reviewer writes what to change.
- Published content gets a date for the next check (6 months, set under Settings).
- Import and export use JSON. Imported items always arrive as drafts.

## Quality
- One decision for each chapter. Start with a concrete situation.
- Wrong options are mistakes that good people make. Options have about the same length.
- About one case in three is safe to approve.
- Every fact has a source that the author opened. Code was run, or the text says that it was not.
- Company incidents: remove customers, people and internal addresses first.
