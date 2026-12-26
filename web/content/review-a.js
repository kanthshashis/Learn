/* AI-assisted code review, the full course. Part 1 and 2: chapters 1 to 6. */
const ex = (id, title, task, answer) =>
  `<section class="ex"><h3>Exercise: ${title}</h3>${task}<label class="f" for="x-${id}">Your answer<textarea id="x-${id}" data-in="ex" data-k="${id}" rows="4"></textarea></label><details><summary>Compare with a worked answer</summary><div>${answer}</div></details></section>`;
const recap = items => `<section class="recap"><h2>What to take away</h2><ul>${items.map(i => `<li>${i}</li>`).join('')}</ul></section>`;
let figN = 0;
const fig = (w, h, label, cap, body) => {
  const id = 'ar' + ++figN;
  return `<figure class="fig"><div class="scroll"><svg viewBox="0 0 ${w} ${h}" style="min-width:${Math.min(w, 620)}px" role="img" aria-label="${label}"><defs><marker id="${id}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0L8 4L0 8z" fill="var(--ink)"/></marker></defs>${body.replaceAll('ARROW', `marker-end="url(#${id})"`)}</svg></div><figcaption>${cap}</figcaption></figure>`;
};
const T = (x, y, t, o = '') => `<text x="${x}" y="${y}" ${o}>${t}</text>`;
const BX = (x, y, w, h, t, c = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" class="bx ${c}"/>` +
  t
    .split('|')
    .map((s, i, a) => T(x + w / 2, y + h / 2 + 5 + (i - (a.length - 1) / 2) * 19, s, `text-anchor="middle" class="${c ? 'on-' + c : ''}"`))
    .join('');
const AR = (d, o = '') => `<path d="${d}" class="ln" ${o} ARROW/>`;

const DEEP_A = [
  /* ================= PART 1 ================= */
  {
    part: 'Foundations',
    t: 'What review is for',
    min: 20,
    goal: 'Agree what a review must achieve, before you ask a machine to do part of it.',
    body: `
<p>Ask five senior engineers what code review is for and you will hear five answers: finding bugs, sharing knowledge, keeping standards, training juniors, satisfying audit. All of them are partly right. The trouble starts when a squad automates "code review" without saying which of these jobs it is handing over.</p>
<p>So we begin with the jobs, not the tool.</p>

<h2>Five jobs that share one name</h2>
${table(
  ['Job', 'What good looks like', 'Can an AI reviewer do it?'],
  [
    [
      'Find defects',
      'Someone notices the change is wrong before a customer does',
      '<b>Partly.</b> Good on defects visible in the code. Weak on defects that depend on how the system runs',
    ],
    [
      'Check intent',
      'The change solves the problem that was asked',
      '<b>Rarely.</b> It sees the ticket text at best, not the conversation behind it',
    ],
    ['Protect the design', 'The codebase stays coherent as many people change it', '<b>Partly,</b> if you write the rules down'],
    [
      'Spread knowledge',
      'At least two people can support this code at 2 am',
      '<b>No.</b> A machine reading the code teaches nobody on your team',
    ],
    ['Share accountability', 'A named person agreed that this was safe to ship', "<b>No.</b> You can't page a model"],
  ],
)}
<p>Look at the last two rows. If an AI review replaces a human one, defects may still be found, but knowledge and accountability quietly disappear. You won't see it this month. You'll see it when the author leaves.</p>
${coach('When someone proposes "let the AI approve small PRs", ask one question: which of the five jobs did the human approval do for those PRs? Sometimes the honest answer is none, and then the proposal is fine.')}

<h2>What reviewers actually spend time on</h2>
<p>Think about your own last review. Your time probably went into four activities:</p>
<ol><li><b>Loading context.</b> What is this, why now, and what does it touch?</li><li><b>Mechanical checks.</b> Null handling, resource leaks, naming, missing tests.</li><li><b>Reasoning.</b> What happens if this runs twice? Who else depends on this?</li><li><b>Conversation.</b> Writing comments, waiting, reading replies.</li></ol>
<p>AI review is strong at the second and can help with the first. It frees time for the third. That is the whole value proposition of this course: <b>spend less human attention on mechanical checks, and more on reasoning.</b> If the time saved goes into approving faster and not into reasoning better, you have made your process quicker and worse.</p>

<h2>What the evidence says</h2>
<p>You will meet confident claims in both directions. Here are two studies worth knowing in detail, because they show why teams get different results.</p>
<h3>One company, three projects</h3>
<p>Researchers studied an AI review bot at Beko, a large manufacturer with 238 people in its software division. They analysed 4,335 pull requests, of which 1,568 had an automated review.</p>
${table(
  ['Measure', 'Result'],
  [
    ['Bot comments marked resolved', '73.8%'],
    ['Average time to close a PR', 'Rose from 5 h 52 min to 8 h 20 min'],
    ['Project 1', '2 h 48 min to 4 h 38 min, slower'],
    ['Project 2', '6 h 06 min to 3 h 07 min, <b>faster</b>'],
    ['Project 3', '20 h 22 min to 30 h 51 min, slower'],
    ['Human comments per PR, overall', '0.31 to 0.28, not a significant change'],
    ['Human comments, project 1 (slower)', '0.14 to 0.29'],
    ['Human comments, project 2 (faster)', '<b>0.37 to 0.08.</b> People almost stopped commenting'],
  ],
)}
<p>Three projects, one tool, one company, opposite results. Most comments were acted on, and yet two projects slowed down. Useful comments still cost time to read, judge and answer. And look at the project that got faster: human comments nearly disappeared. Was that efficiency, or did people stop reviewing?</p>
<h3>A million pull requests</h3>
<p>A second study looked at 1.02 million reviewed PRs from 207 open-source projects. It grouped projects by <b>how</b> they adopted AI review:</p>
<ul><li><b>Gradual adopters</b> became faster, by about 2.5 days per thousand changed lines.</li><li><b>Rapid adopters of agent reviewers</b> became faster still, by about 4.5 days.</li><li><b>Rapid adopters of earlier LLM reviewers</b> showed no significant gain in speed, and had more signs of an unhealthy process.</li></ul>
<p>In no group did those process warning signs improve. The study also found that human-only review had plenty of them, so this isn't a story about a golden past.</p>
<p>Two cautions. Both studies show association, not proof of cause. And both measure time and process signs, not customer-facing defects. That is why this course asks you to measure your own squad.</p>

${ex(
  'r1',
  'name the jobs',
  '<p>Open your last five merged PRs. For each one, write down which of the five jobs the human review actually did. Be strict: "looks good to me" does none of them, except perhaps accountability.</p>',
  `<p>A typical result from a squad of seven looks like this:</p>${table(
    ['PR', 'Defects', 'Intent', 'Design', 'Knowledge', 'Accountability'],
    [
      ['Dependency bump', '', '', '', '', 'Yes'],
      ['New report endpoint', 'Yes', '', 'Yes', 'Yes', 'Yes'],
      ['Copy change', '', '', '', '', 'Yes'],
      ['Retry logic', '', '', '', '', 'Yes'],
      ['Refactor', '', '', 'Yes', 'Yes', 'Yes'],
    ],
  )}<p>The row to worry about is the retry logic. It is the riskiest change on the list, and the review did nothing except sign it off. That happens because review effort tends to follow the size of a change, not its risk. Chapter 11 fixes this with review routes.</p>`,
)}
${recap(['Review does five jobs. AI helps with defects and design rules, and does nothing for shared knowledge or accountability.', 'The goal is to move human attention from mechanical checks to reasoning, not to approve faster.', 'The same tool made one project faster and two slower at the same company. How you adopt it matters more than which one you buy.'])}`,
    q: {
      s: 'Six months after adopting AI review, approvals are twice as fast. Defects are steady. But when one engineer is on leave, nobody can fix the billing service. Which job was lost?',
      o: [
        ['Finding defects', 'Defects are steady, so that job is still being done.'],
        ['Spreading knowledge', "Right. People stopped reading each other's code closely, and this only shows when someone is away."],
        ['Protecting the design', 'Possible, but the symptom points to who understands the code, not how it is built.'],
      ],
      a: 1,
    },
    src: [
      ['Automated code review in practice (Beko case study)', 'https://www.arxiv.org/pdf/2412.18531v2'],
      ['From human-centric to agentic code review (207 projects)', 'https://arxiv.org/pdf/2607.13196'],
      [
        'Google engineering practices: what to look for in a code review',
        'https://google.github.io/eng-practices/review/reviewer/looking-for.html',
      ],
    ],
  },

  {
    part: 'Foundations',
    t: 'Measure where your PRs wait',
    min: 30,
    goal: 'Produce a baseline you can defend in front of a sceptic.',
    body: `
<p>Before you change anything, find out where the time goes. This takes under an hour and it decides whether this course is worth your squad's time at all.</p>
<h2>Three waits, three different problems</h2>
${fig(
  760,
  170,
  'A pull request timeline with three waits: opened to first review, first to last review, last review to merge',
  'A pull request on a timeline. Each wait has a different cause, so each needs a different fix.',
  `
<path d="M40 70H720" class="ln"/><rect x="40" y="56" width="380" height="28" class="bx hot"/><rect x="420" y="56" width="190" height="28" class="bx field"/><rect x="610" y="56" width="110" height="28" class="bx"/>
${T(40, 40, 'Opened')}${T(420, 40, 'First review', 'text-anchor="middle"')}${T(610, 40, 'Last review', 'text-anchor="middle"')}${T(720, 40, 'Merged', 'text-anchor="end"')}
${T(230, 112, 'Nobody has looked yet', 'text-anchor="middle" font-weight="600"')}${T(515, 112, 'Rework', 'text-anchor="middle" font-weight="600"')}${T(665, 112, 'Release', 'text-anchor="middle" font-weight="600"')}
${T(230, 136, 'Size, rota, priorities', 'text-anchor="middle"')}${T(515, 136, 'Clarity, late design', 'text-anchor="middle"')}${T(665, 136, 'Builds, rules', 'text-anchor="middle"')}`,
)}
<p>An AI reviewer answers within minutes, so it is tempting to claim that the first wait has gone. It hasn't. <b>Count only human reviews</b> when you measure the first wait. Otherwise your chart improves on the day you install the tool, although nobody has reviewed anything sooner.</p>
${coach('This mistake turns up in many "AI made us faster" slides. The first review is now a bot, the median drops from 14 hours to 2 minutes, and everyone claps. Ask how long the author waited for a person.')}

<h2>Get the data</h2>
<p>The GitHub command line tool can export what you need. Run this inside your repository:</p>
${code(
  'Terminal',
  `
gh pr list --state merged --limit 100 \\
  --json number,createdAt,mergedAt,author,additions,deletions,reviews \\
  > prs.json
`,
)}
<p>This script then works out the three waits. It leaves out bots and the author's own comments. You'll find it in the practice lab too, with sample data.</p>
${code(
  'tools/review_stats.py (the core of it)',
  `
BOTS = ("copilot", "codex", "[bot]")

def stages(pr):
    author = pr["author"]["login"]
    people = sorted(
        when(r["submittedAt"]) for r in pr["reviews"]
        if r.get("submittedAt") and r["author"]["login"] != author
        and not any(b in r["author"]["login"].lower() for b in BOTS))
    if not people:
        return None                       # merged with no human review
    start, end = when(pr["createdAt"]), when(pr["mergedAt"])
    return (hours(start, people[0]),              # opened to first review
            hours(people[0], people[-1]),         # first to last review
            max(0, hours(people[-1], end)))       # last review to merge
`,
)}
<p>On the lab's sample data it prints this:</p>
${code(
  'Output',
  `
40 merged PRs, 4 merged with no human review
Stage                        median  90th pct
opened to first review       12.8 h    30.1 h
first to last review          4.0 h     9.1 h
last review to merge          2.2 h     4.3 h
Median size: 534 changed lines
`,
)}
<h2>Read it like an investigator</h2>
<p>Four things stand out, and only one of them is about speed.</p>
<ol><li><b>The first wait dominates.</b> 12.8 of roughly 19 hours pass before anyone looks. A faster pipeline would change little here.</li>
<li><b>The 90th percentile is more than double the median.</b> One PR in ten waits over 30 hours. Those are the ones people remember and complain about.</li>
<li><b>The median PR is 534 lines.</b> That may well be the cause of the first point. People put off large reviews. An AI reviewer won't fix that, but splitting PRs will.</li>
<li><b>Four PRs had no human review.</b> Find out which. If one of them touched payments, you have a more urgent problem than speed.</li></ol>

<h2>Limits you should state openly</h2>
<ul><li><b>Clock hours, not working hours.</b> A PR opened on Friday evening looks slow. That is fine for before and after comparisons, as long as you use the same method both times.</li>
<li><b>Drafts.</b> The script starts the clock when the PR was opened. If your squad opens drafts early, the first wait looks longer than it was. GitHub's usage metrics API measures from "ready for review" and avoids this.</li>
<li><b>Medians don't add up.</b> The median of the total is not the sum of the medians. Say "roughly" when you add them.</li>
<li><b>Survivors only.</b> Merged PRs exclude the ones people gave up on.</li></ul>
<p>If you say these before someone else does, people trust the rest of your numbers.</p>

<h2>Choose a guardrail now</h2>
<p>A guardrail is the number that must not get worse. For review it is usually <b>escaped defects</b>: bugs found after merge that a review could reasonably have caught. Define it today, because after the pilot you will be tempted to define it generously.</p>
${code(
  'Baseline note to keep in your repository',
  `
# Review baseline, Payments squad
Period:            8 weeks to 2 January 2027
PRs:               40 merged, 4 without human review
First human review: 12.8 h median, 30.1 h at the 90th percentile
Guardrail:         3 escaped defects a month
  Counted when:    found after merge, and visible in the diff
  Counted by:      the person who closes the bug, using a label
Comparison squad:  Orders (same method, same period)
`,
)}
${ex('r2', 'your own baseline', '<p>Run the script on your repository. Write down the three medians, then answer this: <b>if AI review worked perfectly, which of these numbers could change, and by how much at most?</b></p>', `<p>Work it out from the sample data. AI review can shorten the first wait only indirectly: cleaner PRs get picked up sooner. It can shorten the second wait directly, since the author fixes the obvious findings before a person looks.</p><p>A careful estimate for the sample squad: the first wait drops from 12.8 to perhaps 9 hours, <b>if</b> the squad also agrees a response time. The second drops from 4.0 to about 3. The third doesn't move. That is about 5 hours out of 19, or a quarter.</p><p>Notice how much of that depends on the agreement and not on the tool. If someone promises you 60%, ask which of the three waits it comes from.</p>`)}
${recap(['Split the time into three waits. Each has a different cause.', 'Count human reviews only, or the numbers will flatter you.', 'State the limits of your method before someone else finds them.', 'Pick the guardrail and the comparison squad before you start.'])}`,
    q: {
      s: 'After installing AI review, your dashboard shows time to first review falling from 13 hours to 3 minutes. What should you conclude?',
      o: [
        ['The rollout is a success', "The dashboard is counting the bot's review. The author may still wait 13 hours for a person."],
        [
          'The metric is counting the bot, so filter it out and measure again',
          'Right. The tool changed what "first review" means, so the before and after are not comparable.',
        ],
        ['The data must be corrupt', 'The data is accurate. The definition is wrong for the question you are asking.'],
      ],
      a: 1,
    },
    src: [
      [
        'GitHub: pull request review stages in the usage metrics API',
        'https://github.blog/changelog/2026-09-25-usage-metrics-api-adds-pull-request-review-stages',
      ],
      ['GitHub CLI manual: gh pr list', 'https://cli.github.com/manual/gh_pr_list'],
    ],
  },

  {
    part: 'Foundations',
    t: 'How AI reviewers see your code, and how they fail',
    min: 25,
    goal: 'Predict what the reviewer will catch, miss and invent.',
    body: `
<p>You review better alongside a colleague once you know their habits. The same is true here. You don't need to know how a language model works inside, but you do need a working picture of what it can see and where it goes wrong.</p>
<h2>What it can see</h2>
${table(
  ['Source', 'Copilot code review', 'What this means for you'],
  [
    ['The diff', 'Yes', 'Its strongest ground'],
    [
      'The rest of the repository',
      'Yes, when its agentic features are available',
      'It can follow a call into another class. If GitHub-hosted runners are turned off, it falls back to a more limited review',
    ],
    ['Your written rules', 'Yes, from instruction files', "If a rule isn't written down, it doesn't exist"],
    ['Dependency files, logs and SVGs', 'No, these are excluded', 'A risky version bump in a lock file gets no review at all'],
    ['Replies to its comments', 'No', 'Explaining yourself in the thread teaches it nothing. Change the rule instead'],
    ['Other repositories, dashboards, incidents', 'Not unless you connect a tool for it', "It doesn't know another team reads your event"],
    ['How many copies are running', 'No', "It can't tell that three instances run the same job"],
  ],
)}
<p>That last row matters more than it seems. In chapter 8, most of the expensive defects come from facts that appear nowhere in the code.</p>

<h2>Six ways it fails</h2>
<p>Learn to recognise these. Naming the failure helps you decide in seconds what to do with a comment.</p>
<h3>1. The confident false alarm</h3>
<p>The comment is fluent, plausible and wrong. For example: "Comparing enums with != may fail, use equals()". In Java, each enum constant is a single instance, so != is correct.</p>
<h3>2. Right rule, wrong place</h3>
<p>"Add a null check here" on a value that was validated three lines earlier, or that the framework guarantees. The principle is sound. The application isn't.</p>
<h3>3. The missing fact</h3>
<p>It approves a change because everything visible is fine. The problem is in something it can't see: a second consumer, a business rule, a scheduled job on three machines. <b>This is the dangerous one, because it looks exactly like success.</b></p>
<h3>4. The fix that breaks something</h3>
<p>The finding is right but the suggested code isn't. Watch for a suggestion that swallows an exception, widens a transaction or changes a public method signature.</p>
<h3>5. Inconsistency</h3>
<p>Run it twice and you may get different comments. GitHub's documentation says plainly that Copilot may not follow every instruction every time. So never treat it as a gate that proves something is absent.</p>
<h3>6. Noise</h3>
<p>Twelve comments, two of which matter. The cost isn't only the reading time. After a few weeks people stop opening the comments, and then the two that matter are lost as well.</p>

<h2>Precision, recall and what each one costs</h2>
<p>Two words make these conversations much shorter.</p>
<ul><li><b>Precision:</b> of the comments it made, how many were worth making? Low precision costs you attention and trust.</li><li><b>Recall:</b> of the real defects, how many did it find? Low recall costs you incidents, <b>if</b> people assume it finds everything.</li></ul>
<p>A worked example. A PR has 5 real defects. The AI leaves 8 comments, and 3 of them point at real defects.</p>
${code(
  'Working',
  `
Precision = 3 useful / 8 comments = 38%
Recall    = 3 found  / 5 defects  = 60%
`,
)}
<p>Is that good? It depends on what happens next. If your squad reads all eight comments with care and still reviews the diff, you gained three defects for a few minutes of reading. If the squad reads the comments <b>instead of</b> the diff, two defects just went to production with a clean conscience.</p>
<p>You can measure precision easily: count which comments led to a change. Recall is harder, because you only learn about missed defects later. The best way to estimate it is to plant known defects, which you will do in chapter 6.</p>
${coach('People argue about whether AI review is "good". Swap the word for two numbers and the argument usually ends. The squad to worry about has high precision and never checks recall, because everything it says is right and nobody asks what it did not say.')}

<h2>What it costs to run</h2>
<p>Reviews use paid AI credits, and the effort level makes a large difference. GitHub's guide gives these rough averages per review, checked in December 2026:</p>
${table(
  ['Level', 'Rough average per review', 'Sensible use'],
  [
    ['Lite', '$0.25', 'Small, low-risk changes'],
    ['Balanced (default)', '$1.50', 'Normal feature work'],
    ['Max', '$10', 'Rare, high-risk changes'],
  ],
)}
<p>Large PRs cost more, and prices change, so check before you budget. For a squad merging 100 PRs a month at Balanced, that is about $150. If you also review every push, and an average PR gets four pushes, it becomes about $600. The setting matters more than the price.</p>

${ex('r3', 'classify the failure', '<p>For each comment, name the failure type, or say that it is a useful finding.</p><ol><li>"This endpoint returns an Order without checking that it belongs to the caller\'s company."</li><li>"Consider extracting this into a strategy pattern for future extensibility." (The method has two branches.)</li><li>No comments, on a PR that renames a field in an event another team consumes.</li><li>"Wrap this in try/catch and log the error so the job continues." (The job moves money.)</li></ol>', `<ol><li><b>A useful finding.</b> It is specific, serious and easy to confirm. Fix it.</li><li><b>Noise.</b> It may be tasteful advice, but nothing breaks without it.</li><li><b>The missing fact.</b> The reviewer can't see the other team's repository. Silence here means "I don't know", not "this is safe".</li><li><b>The fix that breaks something.</b> The concern about one failure stopping the batch may be fair. But swallowing an exception around a payment can hide the fact that you don't know whether money moved. You'll see precisely this in chapter 8.</li></ol>`)}
${recap(["It knows the code and the rules you wrote down. It doesn't know how the system runs or who depends on it.", 'Silence means "nothing I can see", never "safe".', 'Precision protects attention. Recall protects customers. Measure the first and test the second.', 'How often you trigger reviews affects cost more than the price of each one.'])}`,
    q: {
      s: 'An AI review leaves no comments on a PR that changes how often a scheduled job runs. What does that tell you?',
      o: [
        ['The change is probably safe', 'The risk depends on how many instances run and how long the job takes. Neither is in the diff.'],
        ['Nothing about how it behaves in production', 'Right. The reviewer had no access to the facts that decide whether this is safe.'],
        ['The reviewer is misconfigured', 'It may be working perfectly. This is a limit of what it can see.'],
      ],
      a: 1,
    },
    src: [
      ['GitHub: about Copilot code review', 'https://docs.github.com/en/copilot/concepts/agents/code-review'],
      ['GitHub: using Copilot code review', 'https://docs.github.com/en/copilot/how-tos/use-copilot-agents/use-code-review'],
      ['GitHub: customise code review', 'https://docs.github.com/en/copilot/tutorials/customize-code-review'],
    ],
  },

  /* ================= PART 2 ================= */
  {
    part: 'Setting up the reviewers',
    t: 'Set up Copilot code review properly',
    min: 35,
    goal: 'Go from switched on to configured, controlled and safe.',
    body: `
<p>Switching it on takes a minute. Setting it up so that it helps, stays affordable and can't be quietly bypassed takes an afternoon. This chapter is that afternoon.</p>
<h2>Step 1. Try it by hand first</h2>
<p>Don't start with automatic reviews. Ask for a review on five recent PRs and read every comment yourself.</p>
${code(
  'Terminal',
  `
# Ask for a review on an existing pull request
gh pr edit 482 --add-reviewer @copilot

# Or when you create one
gh pr create --reviewer @copilot
`,
)}
<p>On the website, use the Reviewers panel on the right of the pull request. Each comment comes with a severity of High, Medium or Low.</p>
<h2>Step 2. Write your instruction files</h2>
<p>There are two kinds, and most teams put too much in the first.</p>
${table(
  ['File', 'Applies to', 'Put here'],
  [
    ['<code>.github/copilot-instructions.md</code>', 'Every file', 'A handful of rules that are true everywhere'],
    [
      '<code>.github/instructions/NAME.instructions.md</code>',
      'Files matching <code>applyTo</code>',
      'Rules for one language, layer or business area',
    ],
  ],
)}
<p>It also reads AGENTS.md from the root of the repository, which is useful if you run Codex as well.</p>
${code(
  '.github/copilot-instructions.md',
  `
# Review priorities for this repository

This is a payments platform. Correctness of money movement and
isolation between tenants matter more than style.

## Always check
- Every query on tenant data filters by tenant_id.
- No secrets, tokens, account numbers or personal data in logs.
- New endpoints check authorisation, not only authentication.

## Do not comment on
- Formatting, import order or naming. Spotless and Checkstyle
  already fail the build for these.
- Generated code under build/ or src/generated/.
`,
)}
<p>Notice the last section. Telling a reviewer what to leave alone often improves precision more than adding rules does. It isn't a guarantee, though. Instructions guide the reviewer and don't control it.</p>
${code(
  '.github/instructions/persistence.instructions.md',
  `
---
applyTo: "**/repository/**/*.java"
---
# Persistence rules

## N+1 queries
A query inside a loop, or a lazy collection read inside a loop,
becomes one database call per row.

Avoid:
    for (Order o : orders) { total += o.getLines().size(); }

Prefer:
    @Query("select o from Order o join fetch o.lines where o.id in :ids")

## Paging
Any query that can return an unlimited number of rows needs a limit.
Reason: the refunds table passed 40 million rows in 2025.
`,
)}
<h2>Step 3. Know the limits</h2>
<ul><li>Keep each file well under about 1,000 lines. GitHub suggests starting with 10 to 20 specific instructions.</li>
<li>It won't follow a link to your wiki. Paste the rule.</li>
<li>It can't change the format of its comments, block a merge or write your changelog. Asking for these only adds noise.</li>
<li>Results vary from run to run.</li></ul>
<h2>Step 4. Close the gap nobody mentions</h2>
<p>Copilot reads its instructions from the <b>pull request's own branch</b>. That is handy, because you can improve a rule and test it in the same PR. It also means that <b>the author of a PR can edit the rules that review it.</b></p>
<p>Usually that is an honest mistake, such as deleting a rule that "keeps complaining". The remedy is ordinary: make a person approve changes to the rules.</p>
${code(
  '.github/CODEOWNERS',
  `
# Review rules are policy. Changes need a named owner.
/.github/copilot-instructions.md   @your-org/tech-leads
/.github/instructions/             @your-org/tech-leads
/.github/CODEOWNERS                @your-org/tech-leads
AGENTS.md                          @your-org/tech-leads
`,
)}
<p>GitHub takes CODEOWNERS from the <b>base</b> branch, so an author can't remove the protection in the same PR. For this to have any effect, your branch rules must require review from code owners.</p>
${coach('Whenever a control lives in the same place as the thing it controls, ask who can change both at once. That question is worth more than any individual rule in this chapter.')}
<h2>Step 5. Decide about automatic reviews</h2>
${table(
  ['Option', 'Benefit', 'Watch out for'],
  [
    ['On request only', 'Cheap and deliberate', 'People forget, most often when they are in a hurry'],
    [
      'Automatic, once per PR',
      '<b>A good default.</b> Everyone gets a first pass',
      "Later pushes aren't reviewed. The author asks again when needed",
    ],
    ['Automatic, on every push', 'Always current', 'Cost multiplies, and it may repeat comments you already resolved'],
    ['Drafts too', 'Early feedback', 'Comments on half-finished work'],
  ],
)}
<h2>Step 6. Leave approvals off</h2>
<p>By default, a Copilot review is a comment. It doesn't count towards required approvals. An admin can change that, so that Copilot's approval satisfies the rule like a colleague's would.</p>
<p>Leave it off for the pilot. Remember the five jobs from chapter 1: an automated approval removes shared knowledge and accountability in one step. If you turn it on later, limit it to paths where you have decided that you don't need those jobs, such as documentation.</p>
${ex(
  'r4',
  'review the configuration',
  '<p>A colleague proposes this setup. Find at least four problems.</p>' +
    code(
      '.github/copilot-instructions.md',
      `
Review this code very carefully and do not miss any bugs.
Follow our standards: https://wiki.example.com/java-standards
Use bold for critical issues and add a summary table.
Block the merge if there are security issues.
In Java, prefer Optional over null. In TypeScript, avoid any.
`,
    ),
  `<ol><li><b>"Do not miss any bugs"</b> is a wish. It gives the reviewer nothing to check.</li><li><b>The wiki link</b> won't be opened. Copy in the three standards that matter.</li><li><b>Bold text and a summary table</b> aren't supported. The format is fixed.</li><li><b>Blocking the merge</b> isn't something it can do. Use branch rules for that.</li><li><b>Java and TypeScript rules are mixed</b> in the file that applies to everything. Give each its own file with <code>applyTo</code>.</li><li><b>No context.</b> Nothing says what the system does or what matters most. "This is a payments platform" would help more than the other five lines together.</li></ol>`,
)}
${recap(['Try it by hand on five PRs before you automate.', 'Say what to ignore as well as what to check.', 'The PR author can edit the rules, so protect them with code owners.', 'Start with one automatic review per PR, and leave AI approvals off.'])}`,
    q: {
      s: 'A PR changes payment code and also deletes one line from .github/instructions/payments.instructions.md. Copilot leaves no comments. What happened?',
      o: [
        ['The code is clean', "You can't know that. The rule may have been removed before the review ran."],
        [
          "The review may have run without that rule, because it reads the PR's own branch",
          "Right. Look at the deleted line, then require an owner's approval for changes to the rules.",
        ],
        ['Copilot always uses the rules on main', 'It uses the head branch, which is the one containing the change.'],
      ],
      a: 1,
    },
    src: [
      ['GitHub: customise code review', 'https://docs.github.com/en/copilot/tutorials/customize-code-review'],
      ['GitHub: using Copilot code review', 'https://docs.github.com/en/copilot/how-tos/use-copilot-agents/use-code-review'],
      [
        'GitHub: about code owners',
        'https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners',
      ],
    ],
  },

  {
    part: 'Setting up the reviewers',
    t: 'Set up Codex, and choose between them',
    min: 30,
    goal: 'Run a fair trial and decide with evidence.',
    body: `
<p>Codex takes a different approach from Copilot. On GitHub it reports only P0 and P1 issues, the two most serious levels. You get fewer comments, each meant to be worth stopping for.</p>
<h2>Set it up</h2>
<ol><li>Connect the repository to Codex. You need push or admin permission.</li><li>Open the Codex code review settings and turn on review for that repository.</li><li>Ask for a review on one PR by hand before you turn on automatic reviews.</li></ol>
${code(
  'Pull request comment',
  `
@codex review
`,
)}
<p>You can give it a focus for one review, which is useful on a risky change:</p>
${code(
  'Pull request comment',
  `
@codex review for what happens if this job runs twice at the same time
`,
)}
<p>There is also a separate, deeper security pass. At the time of writing it is a research preview, so treat it as an extra and not as your security process.</p>
<h2>Put rules next to the code they govern</h2>
<p>Codex reads AGENTS.md files. For each changed file it combines the rules at the root with those in the closest folder. So a rule about settlements belongs in the settlements folder.</p>
${code(
  'services/settlement/AGENTS.md',
  `
## Code Review Rules

### Money movement
- A call that moves money must carry an idempotency key that stays
  the same across retries. Without it, a retry after a timeout can
  pay twice. Read-only calls to the bank do not need one.

### Event compatibility
- Do not rename or remove fields in classes under events/.
  The finance team's nightly batch reads them and we do not deploy
  it. Add a new optional field instead.
`,
)}
<p>Each rule has three parts: <b>what</b> to check, <b>why</b> it matters, and <b>the safe path</b> or the exception. The exception matters as much as the rule. "Read-only calls do not need one" prevents a false alarm on every balance check.</p>
<h2>Side by side</h2>
${table(
  ['', 'Copilot code review', 'Codex code review'],
  [
    ['Style', 'Broad, with High, Medium and Low severity', 'Narrow, P0 and P1 only'],
    ['Rules', '<code>.github</code> instruction files, plus root AGENTS.md', 'AGENTS.md at any level'],
    ['Trigger', 'Reviewer panel, CLI or automatic', 'Comment or automatic'],
    ['Suggested code', 'Often, and you can apply it in one click', 'Mostly explains the issue'],
    ['Better when', 'You want help with everyday quality', 'You want few interruptions'],
    ['Main risk', 'Noise', 'Quiet reviews that people read as approval'],
  ],
)}
<p>Products change quickly, so check both sets of documentation before you rely on this table.</p>
<h2>Run a fair trial</h2>
<p>Don't choose from a demo, or from this table. Give both tools the same ten PRs and score what they say. Choose the ten on purpose:</p>
<ul><li>Four ordinary feature PRs.</li><li>Three that later turned out to have a defect. You know the right answer for these.</li><li>Two that touch money, permissions or a schema.</li><li>One trivial PR, to see how much noise it attracts.</li></ul>
<p>Re-open old changes on a branch so that the reviewers see the code as it was. Then score every comment:</p>
${table(
  ['Score', 'Meaning'],
  [
    ['Changed the code', 'We would have wanted this fixed'],
    ['Useful to know', 'True, but no change needed'],
    ['Noise', 'Wrong, irrelevant or already covered by a linter'],
  ],
)}
<p>And count the known defects that each one found. A made-up result shows how to read the outcome:</p>
${table(
  ['', 'Reviewer A', 'Reviewer B'],
  [
    ['Comments', '62', '14'],
    ['Changed the code', '19', '9'],
    ['Noise', '31', '2'],
    ['Precision (changed / all)', '31%', '64%'],
    ['Known defects found, of 3', '2', '2'],
    ['Reading time for ten PRs', '55 min', '15 min'],
  ],
)}
<p>Reviewer A found more in total: 19 useful changes against 9. Reviewer B found the same number of the defects that mattered, for a quarter of the reading time. <b>Neither is simply better.</b> A squad with weak tests might take A. A squad already short of attention should take B.</p>
${coach('Decide the rule before you see the scores. For example: "We take the one that finds more known defects, and reading time breaks a tie." Otherwise people find reasons to pick the one they already liked.')}
<h2>Should you run both?</h2>
<p>Only if each one finds real defects that the other misses, and your squad still reads both. Two reviewers that overlap give you twice the comments and half the attention. If you do run both, give them different jobs: Copilot for everyday quality, and Codex on request for risky changes.</p>
${ex(
  'r5',
  'design your trial',
  '<p>List the ten PRs you would use. For the three with known defects, write down the defect and whether you think an AI could have seen it in the code.</p>',
  `<p>A good list has a mix like this for its three known defects:</p>${table(
    ['Known defect', 'Visible in the code?', 'What a miss would tell you'],
    [
      ['Missing tenant filter in a query', 'Yes', "The rule isn't written down, or the tool ignored it"],
      ['Double refund after a gateway timeout', 'Partly', 'It needs a rule on idempotency to have a fair chance'],
      ['Job overran and overlapped with itself', 'No', 'Nothing. No reviewer that sees only code could know the run time'],
    ],
  )}<p>Include one from the last row. It gives your squad a concrete example of what the tool can't do, and that is worth more than a slide about limitations.</p>`,
)}
${recap(['Codex reports only the two most serious levels. Copilot comments more broadly.', 'Good rules say what, why and what the exception is.', 'Score both on the same ten PRs, including three with known defects.', 'Set the decision rule before you see the results.'])}`,
    q: {
      s: 'In your trial, one reviewer finds all three known defects but leaves 90 comments. The other finds two and leaves 12. Your squad already ignores linter warnings. Which do you choose?',
      o: [
        [
          'The first, because it found all three',
          'On paper, yes. But a squad that ignores warnings will ignore 90 comments, and the third defect with them.',
        ],
        [
          'The second, then write a rule for the defect it missed',
          'Right. Choose what your squad will really read, and close the known gap with a rule.',
        ],
        ['Both', 'That makes 102 comments for a squad that already tunes out.'],
      ],
      a: 1,
    },
    src: [
      ['OpenAI: Codex code review in GitHub', 'https://learn.chatgpt.com/docs/third-party/github.md'],
      ['GitHub: using Copilot code review', 'https://docs.github.com/en/copilot/how-tos/use-copilot-agents/use-code-review'],
    ],
  },

  {
    part: 'Setting up the reviewers',
    t: 'Write rules that change behaviour',
    min: 35,
    goal: 'Turn what your seniors know into rules, and prove that each one works.',
    body: `
<p>Your most experienced people carry hundreds of unwritten rules. "We never call the bank inside a transaction." "Don't touch that field, finance reads it." Writing them down pays off twice: the AI can apply them, and so can your next hire.</p>
<h2>Find them in your own history</h2>
<p>Don't hold a workshop to invent rules. The rules already exist in your review comments. This command pulls recent ones:</p>
${code(
  'Terminal',
  `
gh api --paginate \\
  "repos/{owner}/{repo}/pulls/comments?sort=created&direction=desc&per_page=100" \\
  --jq '.[] | select(.user.type != "Bot") | [.user.login, .path, .body] | @tsv' \\
  | head -300 > comments.tsv
`,
)}
<p>Read through them for half an hour with one other senior engineer. Mark each comment with one of four letters:</p>
<ul><li><b>L</b> for a linter's job. Configure the linter and never write this comment again.</li><li><b>R</b> for a rule. It would apply to other PRs too.</li><li><b>O</b> for a one-off. Specific to that change.</li><li><b>T</b> for taste. Two good engineers would disagree. Leave it out.</li></ul>
<p>Three or more R comments on one theme make a rule. Aim for five to fifteen rules. That is enough.</p>

<h2>Anatomy of a good rule</h2>
${table(
  ['Part', 'Example'],
  [
    ['<b>Trigger.</b> When does it apply?', 'A call to PaymentGateway that moves money'],
    ['<b>Requirement.</b> What must be true?', 'It passes an idempotency key that is the same on every retry'],
    ['<b>Reason.</b> What goes wrong otherwise?', "A timeout doesn't mean failure, so a retry can pay twice"],
    ['<b>Safe path.</b> What should they do?', 'Use send(account, amount, "payout-" + id)'],
    ['<b>Exception.</b> When is it fine?', 'find() only reads, so it needs no key'],
  ],
)}
<h2>Five rewrites</h2>
<p>These are typical first attempts. Read the weak version and try to improve it before you read on.</p>
${table(
  ['Weak', 'Strong'],
  [
    [
      'Handle errors properly.',
      'A catch block must rethrow, return a failure or record a state someone will act on. Logging alone hides a failed payment.',
    ],
    ['Write good tests.', 'A PR that changes a status transition needs a test for the failure path, not only the success path.'],
    [
      'Be careful with concurrency.',
      '@Scheduled methods run on every instance. If the work must happen once, it needs a lock or a claimed row.',
    ],
    [
      'Follow REST best practice.',
      'Never remove or rename a field in a class under api/v1. Mobile app versions up to a year old still read it.',
    ],
    [
      'Avoid performance problems.',
      'No repository call inside a loop over results. Load the rows in one query with an IN clause or a join fetch.',
    ],
  ],
)}
<p>The pattern is always the same. A weak rule names a virtue. A strong rule names <b>a situation you could point at in a diff</b>.</p>

<h2>Test a rule before you trust it</h2>
<p>You wouldn't ship code because it looked right. Treat rules the same way: plant the defect on purpose and see if the reviewer catches it.</p>
<ol><li>Create a branch with the new rule.</li><li>Add a small change that <b>breaks</b> the rule.</li><li>Add another that looks similar but is <b>allowed</b>, to test for false alarms.</li><li>Open a draft PR, request a review and record the result.</li><li>Do it three times, because results vary.</li><li>Close the PR without merging.</li></ol>
${code(
  'A planted pair for the scheduling rule',
  `
// Should be flagged: runs on every instance, sends money, claims nothing
@Scheduled(fixedDelay = 60_000)
void retryPayouts() { payouts.findFailed().forEach(gateway::send); }

// Should NOT be flagged: running it three times does no harm
@Scheduled(fixedDelay = 60_000)
void refreshExchangeRateCache() { cache.reload(); }
`,
)}
${table(
  ['Run', 'Caught the bad one?', 'Left the good one alone?'],
  [
    ['1', 'Yes', 'Yes'],
    ['2', 'Yes', 'No'],
    ['3', 'Yes', 'Yes'],
  ],
)}
<p>In this made-up result, the rule catches the defect every time but raises one false alarm in three. So add the exception: "Jobs that are safe to repeat, such as cache refreshes, are fine." Then run it again.</p>
${coach('Keep the planted PRs in a private test repository. When the vendor changes the model behind the reviewer, you can run them again and know within an hour whether your rules still work.')}

<h2>Keep the list short</h2>
<p>Rules age. A list that only grows ends up ignored by the tool and by people. Give each rule an owner, and look at the list for 15 minutes every two weeks:</p>
<ul><li>It caught something real this month: <b>keep it</b>.</li><li>It produced only noise: <b>sharpen it</b>, or add an exception.</li><li>Nothing for three months: <b>test it</b> with a planted defect. If it still works, keep it as insurance. If not, delete it.</li><li>A linter or a test could check it: <b>move it</b>. A certain check beats a likely one.</li></ul>
<p>The last point is the most valuable. The best thing an AI rule can become is an automated test. For example, ArchUnit can fail your build if a class in the payments package calls the gateway method that takes no key.</p>
${ex(
  'r6',
  'write three rules',
  '<p>Take the three review comments your seniors repeat most. Write each as a rule with a trigger, requirement, reason, safe path and exception. Then decide which of the three could be a linter rule or a test instead.</p>',
  `<p>Here is one done in full, starting from the comment "please don\'t return entities from controllers":</p>${code(
    '.github/instructions/api.instructions.md',
    `
---
applyTo: "**/api/**/*Controller.java"
---
- A controller must not return a class from the domain or entity
  packages. (requirement)
  Reason: adding a column would publish it to clients, which is how
  an internal credit score reached the mobile app. (reason)
  Safe path: map to a record in the api.response package.
  Exception: internal admin controllers under api/internal.
`,
  )}<p><b>Could this be a test?</b> Yes, completely. It depends only on package names, so an ArchUnit test can check it with certainty on every build. Keep the AI rule for a week, move the check to a test, then delete the rule. The "reason" line should survive as a comment in the test, because that is the part people forget.</p>`,
)}
${recap(["Your rules already exist in old review comments. Mine them, don't invent them.", 'A strong rule describes something you could point at in a diff.', 'Test every rule with a planted defect and an innocent lookalike, three times.', 'Promote rules into linters and tests whenever you can.'])}`,
    q: {
      s: 'Your rule "Avoid N+1 queries" is rarely applied. Which change is most likely to help?',
      o: [
        ['Write it in capital letters', "Emphasis doesn't tell the reviewer what to look for."],
        [
          'Describe the pattern, a repository call or lazy collection inside a loop, and show the fix',
          'Right. Now it can match something concrete in the diff.',
        ],
        ['Repeat it in every instruction file', 'Repetition makes the files longer, which makes any single rule easier to miss.'],
      ],
      a: 1,
    },
    src: [
      ['OpenAI: Codex code review in GitHub', 'https://learn.chatgpt.com/docs/third-party/github.md'],
      ['GitHub: customise code review', 'https://docs.github.com/en/copilot/tutorials/customize-code-review'],
      ['ArchUnit user guide', 'https://www.archunit.org/userguide/html/000_Index.html'],
    ],
  },
];
