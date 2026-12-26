---
name: add-a-course
description: Add or change a course in the starter pack. Use for any work in web/content/courses, or when someone asks for a new built-in course.
---

# Add a course to the starter pack

Courses that a company writes for itself belong in the Content studio, not in code. Use this only for the built-in pack.

1. Read `specs/content-model.md` and one finished course, such as `web/content/courses/threads.js`.
2. Write the outline first: 4 to 8 chapters, each with one decision that people get wrong. Let the `learning-designer` role check it before you write text.
3. Write `web/content/courses/<id>.js`. Use the helpers from `KIT`: `code`, `table`, `coach`, `ex`, `recap`, `fig`.
4. Run all code that you print. If you can't, say so in the text ("Not run here.").
5. Open every source that you list.
6. Give the lab a listing with real defects, plus correct lines that look wrong (`decoys`).
7. Add the id to the **end** of `ORDER` in `tools/build-catalog.mjs`. Saved answers use positions, so nothing may move.
8. Add its short name and icon to `SHORT` and `CIC` in `web/js/features/app.js`. The icon must exist in `web/index.html`.
9. Run `node tools/build-catalog.mjs`, then `pytest tests/ui/test_learner.py`.
10. Read it once on a phone-size screen.
