/* Builds web/content/catalog.js from the course files.
   The catalog holds titles and cases only, so that the first page is quick. A course file is the source: never edit the catalog.

   node tools/build-catalog.mjs          write the catalog
   node tools/build-catalog.mjs --check  fail when the catalog is out of date or a course is incomplete

   To add a course to the starter pack: write web/content/courses/<id>.js, then add its id to the END of ORDER.
   Saved answers use the position of a case, so a new course in the middle would move them. */
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ORDER = ['agents', 'threads', 'postgres', 'events', 'resilience', 'incident', 'security'];
const web = path.join(path.dirname(fileURLToPath(import.meta.url)), '../web');
const read = f => fs.readFileSync(path.join(web, f), 'utf8');
const run = (files, result) => vm.runInNewContext(files.map(read).join('\n') + `\n;(${result})`);

const problems = [];
const need = (ok, words) => ok || problems.push(words);
const courses = [];
const cases = [];

for (const id of ORDER) {
  const c = run(['js/ui/kit.js', `content/courses/${id}.js`], `KIT.LOADED[${JSON.stringify(id)}]`);
  if (!c) {
    problems.push(`${id}: the file does not call course({ id: '${id}' })`);
    continue;
  }
  const { lessons, lab, exam, cases: own, ...rest } = c;
  const lines = Array.isArray(lab.code) ? lab.code.length : lab.code.trim().split('\n').length;
  need(lessons.length >= 4, `${id}: fewer than four chapters`);
  need(exam.length === 8, `${id}: the final check needs 8 questions`);
  lessons.forEach((l, i) =>
    need(
      l.src?.length && l.q?.o.length >= 3 && l.q.o[l.q.a],
      `${id}, chapter ${i + 1}: needs sources and a question with three answers and one marked as right`,
    ),
  );
  lab.defects.forEach(d =>
    need(
      d.l.every(n => n >= 1 && n <= lines),
      `${id}: the lab defect "${d.n}" points at a line that does not exist`,
    ),
  );
  own.forEach(k => {
    need(
      k.o.length === 4 && k.o.every(o => /^(Approve|Block)\b/.test(o)),
      `${id}, case "${k.t}": four options, each starting with Approve or Block`,
    );
    need(k.why && k.rule && k.ctx, `${id}, case "${k.t}": needs facts, an explanation and a rule`);
  });
  courses.push({
    ...rest,
    full: true,
    lessons: lessons.map(l => ({ t: l.t, min: l.min, part: l.part })),
    lab: { t: lab.t, min: lab.min },
    qs: exam.length,
    src: [`content/courses/${id}.js`],
  });
  for (const k of own) {
    /* "Not run here" is a note for authors. The site shows it as a mark (nr) and not inside the facts. */
    const ctx = k.ctx.replace(/\s*(Not run here|Not run|This code was not|The code was not)[^.]*\./g, '');
    cases.push({ ...k, ctx, nr: ctx !== k.ctx, co: id });
  }
}

const review = run(
  ['content/content.js', 'content/lab-files.js', 'content/review-a.js', 'content/review-b.js'],
  '[...DEEP_A, ...DEEP_B].map(l => ({ t: l.t, min: l.min, part: l.part }))',
);
const made = `/* Made by tools/build-catalog.mjs. Do not edit: change the course files and run the tool again. */
const REVIEW_CHAPTERS = ${JSON.stringify(review, null, 2)};
const NEW_COURSES = ${JSON.stringify(courses, null, 2)};
const MORE_CASES = ${JSON.stringify(cases, null, 2)};
`;

if (process.argv.includes('--check'))
  need(read('content/catalog.js') === made, 'content/catalog.js is out of date: run node tools/build-catalog.mjs');
else if (!problems.length) fs.writeFileSync(path.join(web, 'content/catalog.js'), made);
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`${courses.length + 3} courses, ${cases.length + 8} cases`);
