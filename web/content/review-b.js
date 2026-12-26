/* AI-assisted code review, the full course. Part 3 and 4: chapters 7 to 13, the exam. LAB comes from lab-files.js. */
const LF = n => LAB.find(f => f[0].endsWith(n))[1];
const cut = (s, a, b) => {
  const i = s.indexOf(a),
    j = b ? s.indexOf(b, i) : s.length;
  return s.slice(s.lastIndexOf('\n', i) + 1, j).trimEnd();
};
const dedent = s => {
  const l = s.split('\n'),
    n = Math.min(...l.filter(x => x.trim()).map(x => x.match(/^ */)[0].length));
  return l.map(x => x.slice(n)).join('\n');
};

const DEEP_B = [
  /* ================= PART 3 ================= */
  {
    part: 'Judgement',
    t: 'Triage: decide quickly and well',
    min: 35,
    goal: 'Judge most findings in under two minutes, and explain your decision.',
    body: `
<p>An AI comment sounds equally sure whether it is right or wrong. So ignore the tone. Your job is to test the claim.</p>
<h2>One question does most of the work</h2>
<p style="font-size:21px"><b>What exact input or sequence of events makes this break?</b></p>
<p>If you can write it down, the finding is real. If nobody can, decline it. This works because it replaces "does this sound right?", which fluent text always passes, with something that can be false.</p>
${fig(
  760,
  330,
  'Decision tree for triaging a finding',
  'The triage path. Every finding ends in one of four answers.',
  `
${BX(20, 20, 210, 58, 'Can I write down a|failing case?', 'field')}${AR('M230 49H318')}${T(272, 40, 'No', 'text-anchor="middle"')}${BX(322, 20, 200, 58, 'Could I check in|10 minutes?')}${AR('M522 49H598')}${T(560, 40, 'No', 'text-anchor="middle"')}${BX(602, 20, 140, 58, 'Ask someone|who knows')}
${AR('M422 78V128')}${T(434, 108, 'Yes: check, then decide')}${BX(322, 132, 200, 50, 'Still no failing case')}${AR('M422 182V258')}${BX(332, 262, 180, 48, 'Decline, say why', 'hot')}
${AR('M125 78V128')}${T(137, 108, 'Yes')}${BX(20, 132, 210, 58, 'Did this PR cause it,|or make it worse?', 'field')}${AR('M80 190V258')}${T(92, 230, 'Yes')}${BX(20, 262, 120, 48, 'Fix it here', 'hot')}${AR('M190 190V258')}${T(202, 230, 'No')}${BX(160, 262, 140, 48, 'Follow up', 'hot')}
${BX(562, 262, 180, 48, 'Make it a rule', 'hot')}${AR('M512 286H558')}${T(652, 246, 'Third time you decide the same', 'text-anchor="middle"')}`,
)}
<h2>The four answers</h2>
${table(
  ['Answer', 'When', 'What you write'],
  [
    ['<b>Fix</b>', 'Real, and part of this change', 'Fixed in a1b2c3. Added a test for the empty case'],
    ['<b>Follow up</b>', 'Real, but it was already there', 'True, and older than this PR. PAY-512, owner Ravi'],
    ['<b>Decline</b>', 'No failing case', "Declining. The list comes from an enum, so it can't be empty"],
    ['<b>Rule</b>', 'Third time you make the same decision', 'Declining again. Added an exception to persistence rules'],
  ],
)}
<p>Write the reason even when it feels obvious. The AI won't read your reply, but the next human reviewer will, and so will you in six months.</p>

<h2>Eight findings, worked through</h2>
<p>Cover the right-hand side and decide for yourself first. All eight are about ordinary Java and Spring code.</p>
<h3>1. "order may be null here"</h3>
${code(
  'Java',
  `
Order order = orders.findById(id).orElse(null);
if (order.getStatus() != Status.PAID) { ... }
`,
)}
<p><b>Failing case:</b> any id that doesn't exist. <b>Fix.</b> Prefer <code>orElseThrow(() -&gt; new OrderNotFound(id))</code>, so the caller gets a clear 404 instead of a NullPointerException.</p>
<h3>2. "Use equals() to compare enums"</h3>
<p><b>Failing case:</b> none. There is one instance per constant, and != also copes with null. <b>Decline.</b></p>
<h3>3. "amount.equals(BigDecimal.ZERO) may not work"</h3>
<p><b>Failing case:</b> <code>new BigDecimal("0.00")</code>. BigDecimal's equals also compares scale, so 0.00 and 0 are not equal. <b>Fix</b> with <code>amount.signum() &lt;= 0</code>. That also stops negative amounts, which nobody had mentioned.</p>
<h3>4. "This stream could be parallel for performance"</h3>
<p><b>Failing case:</b> none is offered, and there is no measurement. <b>Decline.</b> On small collections, a parallel stream often costs more than it saves. It also shares a common thread pool with the rest of the application.</p>
<h3>5. "@Transactional has no effect on this method"</h3>
${code(
  'Java',
  `
public void importAll(List<Row> rows) { rows.forEach(this::importOne); }

@Transactional
public void importOne(Row row) { ... }
`,
)}
<p><b>Failing case:</b> any row that fails half-way. The call goes through <code>this</code>, not through Spring's proxy, so no transaction starts and the first half stays in the database. <b>Fix.</b> Move importOne to another bean. This is an excellent catch, and one that people regularly miss.</p>
<h3>6. "Catch Exception to make this more robust"</h3>
<p><b>Failing case:</b> the suggestion itself creates one. A wide catch hides failures that someone needs to see. <b>Decline,</b> unless you can say what the code should do after each kind of failure.</p>
<h3>7. "Possible race condition on this field"</h3>
<p>Check who can reach the object. If Spring creates it as a normal singleton bean, many requests share it, and a mutable field is a real defect: <b>fix</b>. If it is created inside a method and never leaves it, only one thread sees it: <b>decline</b>. Same comment, opposite answers. <b>The lifetime of the object decides.</b></p>
<h3>8. "This method is too long"</h3>
<p><b>Failing case:</b> none, since this isn't about correctness. Ask instead whether the next change here will be harder than it should be. If yes, <b>follow up</b>. If you hear this comment every week and never act on it, tell the reviewer to stop making it.</p>

<h2>Two biases to watch in yourself</h2>
<h3>Accepting because it looks finished</h3>
<p>A suggested change arrives as neat code with a button. Clicking feels like progress. Before you accept, read it as if a new colleague had written it, and run the tests. Finding 6 is one click away from a hidden outage.</p>
<h3>Relaxing because it found nothing</h3>
<p>In the Beko study, practitioners named over-reliance as a risk: reviewers may skip issues that the bot didn't flag. The remedy is a matter of order. <b>Read the diff first, note your own findings, then open the AI's comments.</b> You lose nothing, and you keep your skill.</p>
${coach('Try this for a week. Keep two tallies: what you found and the AI did not, and what the AI found and you did not. If one of the two surprises you, that tells you where to put your attention.')}
${ex('r7', 'triage under time pressure', '<p>Give yourself two minutes for each. Write the failing case, or "none", and your answer.</p><ol><li>"This HTTP client has no timeout."</li><li>"Use a StringBuilder instead of + here." (Three short strings, joined once.)</li><li>"This endpoint trusts the tenantId in the request body."</li><li>"The catch block ignores InterruptedException."</li></ol>', `<ol><li><b>Failing case:</b> the other service accepts the connection and never answers. Threads pile up until your service stops responding too. <b>Fix.</b></li><li><b>None.</b> For a single joined expression, the compiler already does this well. <b>Decline.</b></li><li><b>Failing case:</b> a user of company A sends company B's id and reads B's data. <b>Fix, and stop the PR.</b> Take the tenant from the authenticated session. This is the most serious of the four.</li><li><b>Failing case:</b> the application is asked to shut down, but the thread carries on, because the interrupt was swallowed. <b>Fix</b> with <code>Thread.currentThread().interrupt()</code>, then leave the loop.</li></ol><p>If you spent the same time on number 2 as on number 3, look at how you order your work. Read all the comments quickly first, then start with the one that could hurt a customer.</p>`)}
${recap(['Ask for the exact failing case. It turns a feeling into a test.', 'Every finding gets an answer with a reason: fix, follow up, decline or rule.', 'The same comment can be right in one place and wrong in another. Object lifetime often decides.', "Read the diff before you read the AI's opinion of it."])}`,
    q: {
      s: 'The AI suggests adding synchronized to a method in a Spring @Service that updates a counter in the database. You run four instances. What is the best response?',
      o: [
        [
          'Accept, because the race is real',
          'The race is real, but synchronized only works inside one JVM. The other three instances carry on.',
        ],
        ['Decline, because there is no race', 'There is one. Two instances can read the same value and both write it back.'],
        [
          'Agree with the finding, reject the fix, and update the row atomically in SQL',
          'Right. For example: UPDATE counter SET n = n + 1 WHERE id = ?. A true finding can still come with a wrong fix.',
        ],
      ],
      a: 2,
    },
    src: [
      [
        'Java SE API: BigDecimal.equals',
        'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/math/BigDecimal.html#equals(java.lang.Object)',
      ],
      [
        'Spring Framework: using @Transactional',
        'https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/annotations.html',
      ],
      ['Automated code review in practice (Beko case study)', 'https://www.arxiv.org/pdf/2412.18531v2'],
    ],
  },

  {
    part: 'Judgement',
    t: 'Case study: read the payout PR',
    min: 45,
    goal: 'Find five defects in twenty lines, by asking about state and not style.',
    body: `
<p>This is the centre of the course. You'll review a small, tidy, plausible change that would have paid people twice. The code is real and you can run it.</p>
<h2>The ticket</h2>
<p><i>PAY-482. Some payouts fail because the bank is briefly unavailable. Retry failed payouts automatically every minute, so that support doesn't have to do it by hand.</i></p>
<p>What you know about production: the service runs on <b>three instances</b>, the bank takes about a second to answer, and it sometimes doesn't answer at all.</p>
<h2>The change</h2>
${code('PayoutRetryService.java, PR 482', PR.join('\n'))}
<p>Stop here for ten minutes and review it yourself. Better still, do it in the <a href="#review-lab">lab</a> first, which scores you, and then come back.</p>

<h2>How to read a change like this</h2>
<p>Most people read a diff from top to bottom, looking for something odd. Nothing here is odd. So use a different method, in three passes.</p>
<h3>Pass 1. What does it touch in the outside world?</h3>
<p>Mark every line that has an effect beyond this process:</p>
${table(
  ['Line', 'Effect', 'Can it be undone?'],
  [
    ['12', 'Reads rows from the database', 'Nothing to undo'],
    ['<b>15</b>', '<b>Moves money at the bank</b>', '<b>No</b>'],
    ['16, 17', 'Changes rows, saved at the end', 'Yes, by a rollback'],
    ['18, 20', 'Writes to the log', 'Not in practice'],
  ],
)}
<p>There is one irreversible line. Everything else in the review revolves around it.</p>
<h3>Pass 2. What are the states, and who moves between them?</h3>
<p>A payout is FAILED or SENT. Now ask what the code believes, and what may really be true:</p>
${table(
  ['What happened at the bank', 'What we receive', 'What the row says'],
  [
    ['Money moved', 'ACCEPTED', 'SENT'],
    ['Money did not move', 'REJECTED', 'FAILED'],
    ['<b>Money moved</b>', '<b>Nothing, we timed out</b>', '<b>FAILED. This is a lie</b>'],
    ['Money did not move', 'Nothing, we timed out', 'FAILED'],
  ],
)}
<p>The third row is the whole case. There are three possible results, and the model has room for only two. The missing state is "we don't know".</p>
<h3>Pass 3. What if it runs twice, at once, or stops half-way?</h3>
<p>Those are the three classic questions for any job. Take them one at a time.</p>

<h2>Defect 1. A lost reply pays twice</h2>
${fig(
  760,
  330,
  'Sequence diagram: the job sends a payout, the bank pays, the reply is lost, the job sends it again a minute later and the bank pays again',
  'One lost reply, two payments. Every component did what it was told.',
  `
${BX(60, 14, 170, 40, 'Retry job', 'field')}${BX(530, 14, 170, 40, 'Bank', 'field')}<path d="M145 54V312M615 54V312" class="ln dash"/>
${AR('M145 88H610')}${T(380, 80, '09:00:00  send ₹5,000', 'text-anchor="middle"')}${T(630, 116, 'Pays ₹5,000', 'font-weight="600"')}
<path d="M615 130H330" class="ln"/><path d="M322 122l16 16M338 122l-16 16" class="ln x"/>${T(470, 154, 'reply is lost', 'text-anchor="middle"')}${T(157, 180, 'Row stays FAILED')}
${AR('M145 222H610')}${T(380, 214, '09:01:00  send ₹5,000 again', 'text-anchor="middle"')}${T(630, 250, 'Pays again', 'font-weight="600"')}${AR('M615 272H150')}${T(380, 294, 'ACCEPTED. The row now says SENT', 'text-anchor="middle"')}`,
)}
<p>Look at the catch block again: <code>log.warn("Timeout for payout {}")</code>. It is polite, it is logged and it is a double payment. It never says "we don't know what happened", because the code has no way to say it.</p>
<h2>Defect 2. Three instances, three payments</h2>
<p><code>@Scheduled</code> fires in every running copy of the application. Each instance counts its minute from its own start, so the runs overlap only some of the time. When they do, all three read the same FAILED row and all three call the bank. That makes it harder to spot in testing, not safer. The database update that follows is perfectly safe. It is also too late, because the money has gone.</p>
<h2>Defect 3. A rollback that lies</h2>
<p><code>@Transactional</code> covers the whole loop. Suppose the first two payouts succeed and the third call throws "connection reset", which is not a GatewayTimeoutException. The exception leaves the method and Spring rolls back. Payouts 1 and 2 return to FAILED, although the bank has paid them. A minute later they are paid again.</p>
<p>There is a second cost. The transaction holds a database connection for as long as the bank takes, for every payout in the list. With 200 failed payouts at a second each, that is over three minutes on one connection.</p>
<h2>Defect 4. It never gives up</h2>
<p>Line 17 counts attempts. Nothing ever reads the count. A payout to a closed account will be retried every minute, about 1,440 times a day, for ever. And <code>findByStatus</code> has no limit, so a bad day at the bank produces one enormous batch.</p>
<h2>Defect 5. Account numbers in the log</h2>
<p>Line 18 writes the account number to the log. From there it travels to your log platform, its backups and everyone with read access. This is the easiest one to see and the easiest one to fix.</p>

<h2>What the AI would probably say</h2>
<p>We can't promise what a given tool will report on a given day. But chapter 3 lets you predict it:</p>
${table(
  ['Defect', 'Visible in the code alone?', 'Likely caught without a rule?'],
  [
    ['1. Lost reply', 'Partly. You must know that a timeout is not a failure', 'Sometimes'],
    ['2. Three instances', 'No. Nothing says there are three', 'Unlikely'],
    ['3. Rollback', 'Partly. It combines two facts', 'Sometimes'],
    ['4. Never stops', 'Yes', 'Likely'],
    ['5. Account number', 'Yes', 'Likely'],
  ],
)}
<p>The pattern is uncomfortable: <b>the cheaper the defect, the more likely the tool finds it.</b> That isn't a reason to avoid the tool. It is a reason to spend your own time on 1, 2 and 3. And it shows which rules to write, because each of those three becomes much easier to catch once a rule states the missing fact.</p>
${coach('Notice that every defect has the same root. The author pictured one copy of the code, running once, with a network that always answers. When you review a job, a consumer or a webhook, say those three assumptions out loud and break them one by one.')}

<h2>Don't take my word for it</h2>
<p>The lab contains this job and a fake bank that can lose a reply, reject an account or crash. You need only a JDK, version 17 or later. All the files are on the <a href="#review-files">lab files page</a>.</p>
${code(
  'Terminal',
  `
javac -d out src/lab/*.java src/lab/before/*.java src/lab/after/*.java src/lab/yourturn/*.java
java -cp out lab.Check before
`,
)}
${code(
  'Output from the submitted version',
  `
Checking: before
  FAIL  A lost reply does not pay twice
        transfers: expected 1, got 2
  FAIL  Three instances pay once
        transfers: expected 1, got 3
  FAIL  A crash part-way keeps earlier results
        payouts 1 and 2: expected [SENT, SENT], got [FAILED, FAILED]
  FAIL  A closed account is not retried for ever
        expected 10 calls at most in 50 runs, got 50
  FAIL  Account numbers stay out of the log
        found: Retried payout 1 to IN55-0042-7781
  FAIL  A payout stuck in SENDING is settled
        status and transfers: expected SENT 1, got SENDING 1
  FAIL  A hopeless payout ends with a person
        status: expected NEEDS_ATTENTION, got FAILED
7 of 7 checks failed.
`,
)}
<p>The last two checks describe behaviour that the submitted design doesn't have at all. You'll add it in the next chapter.</p>
${ex(
  'r8',
  'write the review',
  '<p>Write the review you would post on PR 482. You have five defects. Decide which ones block the merge, what order to put them in and how to say it to a colleague who worked hard on this.</p>',
  `<p>One good version:</p>${code(
    'Review comment',
    `
Thanks for this. Support will be glad to stop doing it by hand.
I think we need to change the design before we merge, because this
can pay someone twice. Happy to pair on it this afternoon.

Blocking
1. A timeout doesn't mean the payment failed. We leave the row as
   FAILED and send it again a minute later. We need an idempotency
   key and an UNKNOWN state.
2. We run three instances, so @Scheduled fires three times and each
   one sends. We need to claim rows before we call the bank.
3. The transaction wraps the bank call. If payout 3 throws, 1 and 2
   roll back to FAILED although they were paid.

Before release
4. attempts is counted but never checked, so a closed account is
   retried for ever.
5. Line 18 logs the account number. Please log the payout id only.

I reproduced 1 to 3 in a test, linked here.
`,
  )}<p>What makes it work: it starts from the shared goal, names the consequence in plain words, puts the worst first, separates blocking from non-blocking, and offers help. "I reproduced it in a test" ends any argument before it starts.</p>`,
)}
${recap(['Find the irreversible line first. The review revolves around it.', 'List the real-world outcomes and compare them with the states in the code.', 'For any job, ask: twice, at once, or stopped half-way?', 'The most expensive defects are the least visible in the diff.'])}`,
    q: {
      s: 'The author replies: "I\'ll catch Exception instead of GatewayTimeoutException, so one failure no longer rolls back the others." Is that enough?',
      o: [
        ['Yes, it fixes defect 3', 'The rollback goes away, but every unknown result is still recorded as FAILED and sent again.'],
        ['No. It hides more unknown results, and defects 1 and 2 remain', 'Right. It turns a loud failure into a quiet double payment.'],
        ['Yes, if we also log at error level', "A better log line doesn't bring the money back."],
      ],
      a: 1,
    },
    src: [
      [
        'Spring Framework: rolling back a declarative transaction',
        'https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/rolling-back.html',
      ],
      ['Spring Framework: task execution and scheduling', 'https://docs.spring.io/spring-framework/reference/integration/scheduling.html'],
    ],
  },

  {
    part: 'Judgement',
    t: 'Case study: fix it and prove it',
    min: 50,
    goal: 'Redesign the job, prove it works and name what is still not perfect.',
    body: `
<p>Finding a defect is half of a senior review. The other half is showing a way out that the author can build this week.</p>
<div class="verdict n"><b>Learning code. Do not copy it to production.</b><p>An independent review broke this version in ways the seven checks do not test. The section "What is still not perfect" lists them.</p></div>
<h2>Start from the states, not the code</h2>
<p>The old model had two states and three possible results. Let's give every real situation a name.</p>
${fig(
  760,
  330,
  'State machine: FAILED to SENDING to SENT, UNKNOWN or back to FAILED, and finally NEEDS_ATTENTION',
  'Five states. UNKNOWN is the one that was missing.',
  `
${BX(30, 40, 140, 50, 'FAILED')}${AR('M170 65H296')}${T(233, 55, 'claim', 'text-anchor="middle"')}${BX(300, 40, 140, 50, 'SENDING', 'field')}${AR('M440 65H586')}${T(513, 55, 'accepted', 'text-anchor="middle"')}${BX(590, 40, 140, 50, 'SENT', 'ok')}
${AR('M370 90V176')}${T(382, 140, 'no answer, or stuck for 10 min')}${BX(300, 180, 140, 50, 'UNKNOWN', 'hot')}${AR('M440 205H660V94')}${T(550, 196, 'bank says: paid', 'text-anchor="middle"')}
${AR('M300 205H130V94')}${T(142, 196, 'bank says: not paid')}${AR('M60 90V266')}${T(72, 256, '5 attempts')}${BX(30, 270, 180, 46, 'NEEDS_ATTENTION')}${AR('M300 52C260 22 210 22 174 48')}${T(236, 20, 'rejected, wait', 'text-anchor="middle"')}`,
)}
<p>Before you write any code, check it with the three questions from the last chapter:</p>
<ul><li><b>Twice?</b> A second send uses the same key, so the bank treats it as the same transfer.</li><li><b>At once?</b> Only one instance can claim a row.</li><li><b>Stopped half-way?</b> The row stays in SENDING. After ten minutes we ask the bank instead of guessing.</li></ul>

<h2>Step 1. Claim the work in a short transaction</h2>
${code('after/PayoutRetryJob.java', dedent(cut(LF('after/PayoutRetryJob.java'), 'private List<Payout> claim()', '\n    /** Step 2')))}
<p>The transaction lasts only as long as two database statements. No network call happens inside it. When it commits, the rows are visibly ours, and the other instances find nothing to do.</p>
<p>The lab uses a small in-memory table so that you can run it anywhere. On PostgreSQL, <code>findAndLock</code> would be this:</p>
${code(
  'SQL for PostgreSQL (not part of the runnable lab)',
  `
SELECT id, account, amount, attempts
FROM payout
WHERE status = 'FAILED' AND next_attempt_at <= now()
ORDER BY id
LIMIT 50
FOR UPDATE SKIP LOCKED;
`,
)}
<p><code>FOR UPDATE</code> locks the rows. <code>SKIP LOCKED</code> tells other instances to pass over them and not wait. MySQL 8 and Oracle have it too. Test it on the database that you really use.</p>

<h2>Step 2. Send outside the transaction, with a stable key</h2>
${code('after/PayoutRetryJob.java', dedent(cut(LF('after/PayoutRetryJob.java'), 'private void send(Payout p)', '\n    /** Ask the bank')) + '\n\n' + dedent(cut(LF('after/PayoutRetryJob.java'), '/** The same for every attempt', '\n}')))}
<p>Three details deserve a second look:</p>
<ul><li><b>The key comes from the payout id,</b> and not from a random value or the attempt number. A new key on every attempt would bring the double payment straight back. It is the most common way to get idempotency wrong.</li><li><b>It catches every runtime exception, not only timeouts.</b> A connection reset also leaves you not knowing.</li><li><b>Catching widely is right here</b> because the block records a state that something acts on. Compare that with finding 6 in chapter 7, where the catch only hid the problem.</li></ul>

<h2>Step 3. Settle what you don't know</h2>
${code('after/PayoutRetryJob.java', dedent(cut(LF('after/PayoutRetryJob.java'), 'private void settleUnknown()', '\n    /** Wait 1, 2')) + '\n\n' + dedent(cut(LF('after/PayoutRetryJob.java'), '/** Wait 1, 2', '\n    private void save')))}
<p>The same method handles a lost reply and a crash: two accidents, one recovery path. That is tidy, but it also means that a fault in this one method affects every payout. See the weaknesses below.</p>
<p>What if your bank has no lookup? Then the key does the work alone: send again with the same key and read the answer. If it supports neither, don't retry automatically. Send unknown payouts to a person. <b>Sometimes the right design is not to automate.</b></p>

<h2>Prove it</h2>
${code(
  'Terminal',
  `
java -cp out lab.Check after
`,
)}
${code(
  'Output from the redesigned version',
  `
Checking: after
  ok    A lost reply does not pay twice
  ok    Three instances pay once
  ok    A crash part-way keeps earlier results
  ok    A closed account is not retried for ever
  ok    Account numbers stay out of the log
  ok    A payout stuck in SENDING is settled
  ok    A hopeless payout ends with a person
All 7 checks passed.
`,
)}
<p>Look at how the first check makes a rare event certain. It doesn't wait for a real timeout. It tells the bank to pay and then lose the reply:</p>
${code('Check.java', dedent(cut(LF('lab/Check.java'), 'CHECKS.put("A lost reply', '        CHECKS.put("Three')))}
<p>Ask for a test like this in review: <b>"Can you show me the reply being lost?"</b> It is a much better request than "please add more tests".</p>

<h2>What is still not perfect</h2>
<p>Passing seven checks proved seven things. An independent reviewer then ran new tests and found serious gaps. The first four can stop payouts or pay twice:</p>
<ol><li><b>One bad lookup stops everyone.</b> <code>gateway.find()</code> has no error handling and runs before <code>claim()</code>. If the lookup for one payout keeps failing, no payout is sent. Catch the error for each row, leave it UNKNOWN and carry on.</li>
<li><b>"Not found" may mean "not yet".</b> Just after a timeout, the bank may still be processing. On the fifth attempt this version hands the payout to a person, who may pay it again by hand. Keep it UNKNOWN until a safe age that you agree with the bank, and look it up again before any manual payment.</li>
<li><b>Ten minutes isn't always stuck.</b> All 50 rows get their time when they are claimed, then go out one by one. With a slow bank, another instance can settle rows that the first hasn't sent yet. Set a client timeout, keep batch size times timeout well under ten minutes, and check that you still own the row before you send.</li>
<li><b>Old rows have no key.</b> Payouts that failed before this release may be lost replies. Check them with the bank before you switch the job on.</li>
<li><b>Two instances can settle the same unknown row.</b> settleUnknown reads without a lock. The idempotency key still protects the money, but the row's status could be overwritten by a slower instance. You'll fix that in the exercise.</li>
<li><b>It relies on the bank keeping keys long enough.</b> If the bank forgets a key after 24 hours and you retry on day two, the protection has gone. Read the contract, and give up before that.</li>
<li><b>Nobody is told about NEEDS_ATTENTION.</b> A state that nobody watches is a slower way of losing the payment. It needs an alert or a screen.</li></ol>
${coach('Trust a design more when its author lists what is wrong with it. In reviews, ask "what would you improve with another week?" The answer tells you whether they see the edges of their own work.')}

${ex(
  'r9',
  'fix it yourself, then go one step further',
  '<p><b>Part A.</b> Open <code>src/lab/yourturn/PayoutRetryJob.java</code>, which is a copy of the submitted version. Make all seven checks pass without looking at the solution. Allow about 40 minutes.</p>' +
    code(
      'Terminal',
      `
javac -d out src/lab/*.java src/lab/before/*.java src/lab/after/*.java src/lab/yourturn/*.java
java -cp out lab.Check yourturn
`,
    ) +
    '<p><b>Part B.</b> Describe the exact sequence in which two instances and settleUnknown leave a wrong status. Then suggest a fix.</p>',
  `<p><b>Part A.</b> There is more than one good answer. Compare yours with <code>after/PayoutRetryJob.java</code>. If you changed <code>Check.java</code> to make it pass, start again.</p><p><b>Part B.</b> One sequence that goes wrong:</p><ol><li>Instances A and C both read payout 1 as UNKNOWN, after two attempts.</li><li>A asks the bank, hears "not found" and sets it to FAILED with a one or two minute wait.</li><li>C is slow, held up by a long pause.</li><li>The wait ends. Instance B claims the row, sets it to SENDING, pays, and saves SENT.</li><li>C wakes up with its old answer and writes FAILED over SENT.</li></ol><p>The payout will be sent again. The key stops a second payment, but only while the bank remembers it, and your records are wrong until then.</p><p><b>Fix:</b> only write if nothing has changed since you read the row. In SQL:</p>${code(
    'SQL',
    `
UPDATE payout
SET status = 'FAILED', next_attempt_at = ?, updated_at = now()
WHERE id = ? AND status = ? AND attempts = ?;
-- status is the one you read: UNKNOWN or SENDING
-- 0 rows updated means someone else got there first: do nothing
`,
  )}<p>This is called a conditional or compare-and-set update. In JPA, a <code>@Version</code> column gives you the same protection. If you found this without help, you are reviewing at the level this course aims for.</p>`,
)}
${recap(['Give every real situation its own state, including "we don\'t know".', 'Claim in a short transaction, call the network outside it, record each result separately.', "While the result is unknown, every attempt must reuse the same idempotency key. After a definite rejection, read your provider's rules: some replay the old rejection for that key.", 'Ask for a test that makes the rare failure happen on demand.', 'Name the weaknesses that remain.'])}`,
    q: {
      s: 'A colleague builds the idempotency key as payoutId + "-" + attemptNumber, "so each attempt can be traced". What happens after a lost reply?',
      o: [
        ['Nothing bad, since every call has a key', 'Each attempt has a different key, so the bank sees different transfers.'],
        ['The retry has a new key, so the bank pays again', 'Right. Log the attempt number for tracing, and keep it out of the key.'],
        ['The bank rejects the second call', 'It has no reason to. The key is new to it.'],
      ],
      a: 1,
    },
    src: [
      ['PostgreSQL: SELECT, the locking clause', 'https://www.postgresql.org/docs/current/sql-select.html#SQL-FOR-UPDATE-SHARE'],
      ['Stripe API: idempotent requests, a clear public example', 'https://docs.stripe.com/api/idempotent_requests'],
    ],
  },

  {
    part: 'Judgement',
    t: "The senior reviewer's catalogue",
    min: 50,
    goal: 'Recognise eight families of defect that pass casual review.',
    body: `
<p>The payout job was one example. These eight families cover most of the serious defects that survive a quick look at Java services. For each you get the pattern, the question to ask and what to do.</p>
<p>Read it once now. Then keep it open during reviews for a month.</p>
<h2>1. Check, then act</h2>
${code(
  'Java',
  `
if (!coupons.isUsed(code)) {        // two requests both see "not used"
    coupons.markUsed(code);
    order.applyDiscount();
}
`,
)}
<p><b>Ask:</b> what if another request runs between these two lines?</p>
<p><b>Do:</b> let the database decide. A unique constraint or a conditional update has no gap: <code>UPDATE coupon SET used = true WHERE code = ? AND used = false</code>, then check that one row changed. An AI reviewer may suggest <code>synchronized</code>. That works for one instance only.</p>
<h2>2. Transactions that aren't what they seem</h2>
<ul><li><b>Self-calls.</b> Calling a @Transactional method through <code>this</code> starts no transaction.</li><li><b>Checked exceptions.</b> By default, Spring rolls back for runtime exceptions and errors, not for checked exceptions. An IOException can commit half the work.</li><li><b>Remote calls inside.</b> They hold a connection, and a rollback can't undo them.</li><li><b>Messages sent inside.</b> If you publish an event and then roll back, you have announced something that never happened.</li></ul>
<p><b>Ask:</b> if this throws at each line in turn, what is saved and what has already left the building?</p>
<p><b>Do:</b> for events, write them to an outbox table in the same transaction and publish them afterwards.</p>
<h2>3. One query per row</h2>
${code(
  'Java',
  `
List<Order> orders = repo.findByCustomer(id);     // 1 query
for (Order o : orders) {
    total += o.getLines().size();                 // 1 more for each order
}
`,
)}
<p><b>Ask:</b> how many queries does this run for a customer with 5,000 orders?</p>
<p><b>Do:</b> fetch in one query, and add a test that counts queries. It hides well, because test data has three rows and it feels instant.</p>
<h2>4. Contracts with people you can't see</h2>
<p>Renaming a field in an event or an API response compiles, passes every test and breaks someone else tonight.</p>
${table(
  ['Change', 'Safe?'],
  [
    ['Add an optional field', 'Usually. Some strict consumers reject unknown fields, so check'],
    ['Remove or rename a field', 'No. Add the new one, move every consumer, then remove the old one'],
    ['Change a type, such as number to text', 'No'],
    ['Add a value to an enum', 'Often not. Consumers with an exhaustive switch or strict parsing will fail'],
    ['Make an optional field required', "No, for a request. Existing callers don't send it"],
  ],
)}
<p><b>Ask:</b> who reads this, and can we deploy them? If you can't name the readers, that is the finding.</p>
<h2>5. Schema changes on a live table</h2>
<p>During a rolling deployment, old and new code run <b>at the same time</b> against one schema. So any change that the old code can't live with will cause errors for a few minutes.</p>
${table(
  ['Release', 'Schema', 'Code'],
  [
    ['1. Expand', 'Add the new column, allowing null', 'Writes both, reads the old one'],
    ['Between releases', 'Fill old rows in small batches, then check none are left', 'No change'],
    ['2. Switch', 'No change', 'Reads the new one, still writes both'],
    ['3. Let go', 'No change', 'Reads and writes only the new one'],
    ['4. Contract', 'Drop the old column, once no release 2 instance is running', 'No change'],
  ],
)}
<p><b>Ask:</b> does yesterday's version of the code still work after this migration? And how long will it lock the table?</p>
<p>On PostgreSQL, a plain <code>CREATE INDEX</code> blocks writes to the table until it finishes. <code>CREATE INDEX CONCURRENTLY</code> doesn't, but it can't run inside a transaction, so your migration tool may need a setting for it.</p>
<h2>6. The right user, the wrong data</h2>
${code(
  'Java',
  `
@GetMapping("/invoices/{id}")
Invoice get(@PathVariable long id) {
    return invoices.findById(id).orElseThrow();   // whose invoice?
}
`,
)}
<p>The user is logged in, so it looks secure. But anyone can change the number in the address and read another company's invoice.</p>
<p><b>Ask:</b> where does this code check that the caller may see <b>this particular</b> record?</p>
<p><b>Do:</b> put the owner in the query: <code>findByIdAndTenantId(id, currentTenant())</code>. Return 404 and not 403, so you don't confirm that the record exists.</p>
<h2>7. Time and money</h2>
<ul><li><b>LocalDateTime for an event.</b> It has no zone, so two servers can disagree about the order of things. Store an Instant.</li><li><b>"Today" on the server.</b> At 1 am in Bengaluru, a server on UTC still says yesterday. Pass in the customer's zone.</li><li><b>double for money.</b> 0.1 + 0.2 isn't 0.3. Use BigDecimal or whole paise.</li><li><b>Splitting an amount.</b> ₹100 divided by 3 is 33.33 three times, which leaves one paisa. Decide who gets it.</li></ul>
<p><b>Ask:</b> what happens at midnight, at month end and in another time zone?</p>
<h2>8. Nobody will know, and nobody can undo it</h2>
<p><b>Ask three questions</b> of any risky change:</p>
<ol><li>If this fails at 2 am, what will tell us? Name the alert or the graph.</li><li>How do we turn it off without a deployment?</li><li>If we roll the code back, does the data still make sense?</li></ol>
<p>The third is the one people forget. Rolling back code is easy. Rolling back 40,000 rows written in a new format isn't.</p>

<h2>Which families can an AI reviewer help with?</h2>
${table(
  ['Family', 'Without a rule', 'With a good rule'],
  [
    ['1. Check then act', 'Sometimes', 'Often'],
    ['2. Transactions', 'Sometimes', 'Often'],
    ['3. Query per row', 'Often', 'Often'],
    ['4. Contracts', 'Rarely', 'Sometimes, if the rule names the folder'],
    ['5. Schema changes', 'Sometimes', 'Often'],
    ['6. Wrong data', 'Sometimes', 'Often'],
    ['7. Time and money', 'Often', 'Often'],
    ['8. Operations', 'Rarely', 'Rarely. Ask a person'],
  ],
)}
<p>This table is a judgement, not a measurement. Replace it with your own results, using planted defects from chapter 6.</p>
${ex('r10', 'name the family', '<p>For each change, name the family and write the question you would ask.</p><ol><li>A PR adds <code>status = PARTIALLY_SHIPPED</code> to an enum that is sent in an order event.</li><li>A migration renames the column <code>phone</code> to <code>mobile</code>, in the same release as the code that uses it.</li><li>A signup handler checks whether an email exists, then inserts the user.</li><li>A PR sends a "Welcome" email inside a @Transactional method, before the last save.</li></ol>', `<ol><li><b>Contracts.</b> "Which services consume this event, and what do they do with a status they don't know?"</li><li><b>Schema changes.</b> "For the ten minutes when old and new instances both run, what does the old one read?" It reads a column that no longer exists. Use expand, migrate, contract.</li><li><b>Check then act.</b> "What if the user double-clicks?" Put a unique constraint on the email and handle the violation.</li><li><b>Transactions.</b> "If the save fails after the email has gone, who did we just welcome?" Send it after the commit, or use an outbox.</li></ol><p>Notice that none of the four questions accuses anyone. Each asks the author to picture a specific moment. That is why they work.</p>`)}
${recap(['Eight families cover most serious defects that survive a quick review.', 'Each has one question. Learn the questions, not the answers.', 'During a deployment, old and new code run together. Review schema changes with both in mind.', 'Rules help with most families. Operations stays with people.'])}`,
    q: {
      s: 'A PR adds a NOT NULL column "currency" with no default to a table that already holds two million payments. All tests pass. What is the biggest risk?',
      o: [
        ['The column name', 'Naming is a detail here.'],
        [
          'The migration fails on existing rows, or old instances fail to insert during the rollout',
          "Right. The test database was empty, so it couldn't show either problem. Add the column as nullable, fill it, then add the constraint.",
        ],
        ['Storage cost', 'Two million short values is a small amount of space.'],
      ],
      a: 1,
    },
    src: [
      ['PostgreSQL: CREATE INDEX, building indexes concurrently', 'https://www.postgresql.org/docs/current/sql-createindex.html'],
      [
        'OWASP: broken object level authorisation',
        'https://owasp.org/API-Security/editions/2023/en/0xa1-broken-object-level-authorization/',
      ],
      [
        'Spring Framework: rolling back a declarative transaction',
        'https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/rolling-back.html',
      ],
      ['Martin Fowler: parallel change', 'https://martinfowler.com/bliki/ParallelChange.html'],
    ],
  },

  /* ================= PART 4 ================= */
  {
    part: 'Making it stick',
    t: 'Route reviews by risk',
    min: 30,
    goal: 'Give risky changes more attention and safe ones less, enforced by GitHub.',
    body: `
<p>Most teams apply one process to every change: one approval, whether it is a typo or a payment job. So the typo waits too long and the payment job gets too little.</p>
<h2>Score the risk, not the size</h2>
<p>Ask three questions. Each "yes" moves the change up a route.</p>
<ol><li><b>Is it hard to undo?</b> Money, deleted data, messages to customers, schema changes.</li><li><b>Does it cross a boundary?</b> A public API, an event, permissions, personal data.</li><li><b>Would we notice late?</b> Scheduled jobs, reports, month-end processing.</li></ol>
${table(
  ['Route', 'Risk answers', 'Review', 'Aim for first response'],
  [
    ['<b>Light</b>', 'None', 'AI pass, then any one teammate', 'Same day'],
    ['<b>Standard</b>', 'One', 'AI pass, author answers it, then one reviewer reads the diff first', '4 working hours'],
    [
      '<b>Deep</b>',
      'Two or more',
      'Agree the design before the code. AI pass with a focus, a named owner, and a test that shows the main failure',
      'Booked in advance',
    ],
  ],
)}
<p>PR 482 scores three out of three with only 28 lines. Size would have sent it down the light route.</p>
<h2>Let GitHub enforce the deep route</h2>
${code(
  '.github/CODEOWNERS',
  `
# Deep route: changes here need an owner's approval
/src/main/java/**/payments/       @your-org/payments-owners
/src/main/java/**/security/       @your-org/security-owners
/src/main/resources/db/migration/ @your-org/data-owners
/api/                             @your-org/api-owners

# The rules that review the code
/.github/                         @your-org/tech-leads
AGENTS.md                         @your-org/tech-leads
`,
)}
<p>Then, in the branch rules for main: require a pull request, require review from code owners, dismiss old approvals when new commits arrive, and require the build to pass. Give every group at least two people, or one holiday will block your releases.</p>
<h2>Ask for the right information up front</h2>
<p>Reviewers lose the most time working out what a change is for. A short template fixes that. Keep it short, or people will delete it.</p>
${code(
  '.github/pull_request_template.md',
  `
## Why
<!-- The problem, in one or two sentences. Link the ticket. -->

## What could go wrong
<!-- Runs twice? At once? Stops half-way? Who else reads this data? -->

## How I know it works
<!-- The test that shows the main failure, or steps to see it. -->

Route: light / standard / deep
AI review: [ ] every finding answered
`,
)}
<p>"What could go wrong" is the most valuable line. If the author of PR 482 had written "it might run twice at once", the review would have been over in a minute.</p>
<h2>Write the agreement down</h2>
${code(
  'docs/review-agreement.md',
  `
# How we review (Payments squad, from 5 January 2027)

1. The author runs the AI review and answers every finding before
   asking a person.
2. The reviewer reads the diff first, and the AI comments second.
3. First human response within 4 working hours on the standard route.
   Can't make it? Say so, and name someone else.
4. Aim for under 400 changed lines. Above that, say why in the PR.
5. Decline a finding with a reason. No silent dismissals.
6. "Blocking" means: I would stop a release for this. Mark anything
   else as optional.
7. Every second Friday, 15 minutes on the rules: add, sharpen, delete.

We review this agreement on 16 February.
`,
)}
<p>Rule 1 does the most for speed. When authors clear the obvious findings first, reviewers open cleaner PRs, and people pick up clean PRs sooner. The numbers are starting points. Google's public guide sets one business day as the longest acceptable wait for a first response, so four hours is ambitious. Choose what you can keep, because a target you miss every week teaches people to ignore targets.</p>
${coach("Don't announce this agreement. Bring a draft with two deliberate gaps and let the squad argue it into shape. People keep promises they helped to write.")}
${ex(
  'r11',
  'route your own backlog',
  '<p>Take the last ten merged PRs. Score each with the three risk questions, assign a route, and compare it with the review it actually received. What do you notice?</p>',
  `<p>Look for two mismatches. Several safe PRs waited a day for an approval that added nothing. And one or two risky ones were approved in minutes, because they were short or it was late on a Friday.</p><p>Here is a useful way to present it to the squad:</p>${table(
    ['', 'Reviewed lightly', 'Reviewed deeply'],
    [
      ['Low risk', 'Good', 'Wasted attention: 4 PRs'],
      ['High risk', '<b>Exposure: 2 PRs</b>', 'Good'],
    ],
  )}<p>Start the conversation with the bottom-left box. Those two PRs are your business case. If you free up attention from the top right, you can spend it there without asking anyone to work longer.</p>`,
)}
${recap(['Route by how hard a mistake is to undo, not by how many lines changed.', 'CODEOWNERS plus branch rules make the deep route automatic.', 'One template line, "what could go wrong", saves more time than any tool.', 'Let the squad write its own agreement.'])}`,
    q: {
      s: 'A 900-line PR renames a package. The build passes and there is no change in behaviour. A 6-line PR changes the refund rounding. Which gets the deep route?',
      o: [
        ['The rename, because it is large', 'It is boring but easy to undo, crosses no boundary and would fail loudly.'],
        ['The rounding change', "Right. It affects money, and you might not notice until the accounts don't balance."],
        ['Both', 'Deep review of a mechanical rename uses up the attention that the rounding change needs.'],
      ],
      a: 1,
    },
    src: [
      [
        'GitHub: about code owners',
        'https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners',
      ],
      ['Google engineering practices: speed of code reviews', 'https://google.github.io/eng-practices/review/reviewer/speed.html'],
    ],
  },

  {
    part: 'Making it stick',
    t: 'Review code that an AI wrote',
    min: 30,
    goal: 'Adapt your review when the author used an assistant or an agent.',
    body: `
<p>More of the code you review was drafted by a machine. It compiles, it is neatly formatted and it has tests. Those signals used to mean that a person had thought about it. <b>They don't mean that any more.</b></p>
<h2>What changes</h2>
${table(
  ['Signal', 'Used to suggest', 'What it tells you now'],
  [
    ['Clean formatting and names', 'Care', 'Nothing'],
    ['Many tests', 'The author thought about failures', 'Perhaps only that tests were requested'],
    ['Long, helpful comments', 'Understanding', 'Often a restatement of the code'],
    ['A large PR', 'Weeks of work', 'Possibly ten minutes of work'],
  ],
)}
<p>In the study of 207 projects, review patterns that involved agents were linked with more large change sets. Reviewing 900 lines still takes a person as long as it ever did. The bottleneck has moved from writing to reviewing, so protect your reviewers.</p>
<h2>Four defects that are typical of generated code</h2>
<h3>1. Tests that agree with the bug</h3>
${code(
  'Java',
  `
@Test
void calculatesLateFee() {
    // Policy says 2% a month. The code applies 2% a day.
    assertEquals(new BigDecimal("600.00"), fees.late(invoice, 30));
}
`,
)}
<p>If the assistant wrote the test by reading the code, the test describes what the code does and not what it should do. <b>Check expected values against the requirement,</b> by hand, for at least one case. Here, 2% a month on ₹1,000 for 30 days should be about ₹20, not ₹600.</p>
<h3>2. An almost right API</h3>
<p>A method that exists in another version, a setting that is silently ignored, or a parameter in the wrong order. The compiler catches some of these. It can't catch a misspelt property in a YAML file. <b>Ask the author to show the setting taking effect.</b></p>
<h3>3. A second way of doing the same thing</h3>
<p>The assistant writes a new retry helper because it didn't know you had one. Each copy is fine. Five copies with different timeouts are an incident. <b>Search for existing code before you approve new utilities.</b></p>
<h3>4. Code for situations that can't happen</h3>
<p>Null checks on values that are never null, options nobody asked for, a fallback that hides a real failure. It all looks careful, and someone must maintain it. <b>Ask: "Which caller needs this?"</b></p>
<h2>Keep authorship clear</h2>
<p>Whoever opens the PR is the author, however the code was produced. That means they can explain every line. Two questions test this kindly:</p>
<ul><li>"What did you change from the first version it gave you?"</li><li>"Which part of this are you least sure about?"</li></ul>
<p>Someone who understands the change answers in seconds. If they can't, the PR isn't ready, whoever wrote it.</p>
<h2>Don't let the machine mark its own homework</h2>
<p>If the same kind of model writes the code and reviews it, both may share a blind spot. An AI review of AI code is still useful for mechanical defects. It isn't an independent opinion. For the deep route, have a person decide <b>what should be tested</b> before the code is written.</p>
<h2>Rules for agents that open PRs</h2>
${code(
  'docs/agent-prs.md',
  `
# When an agent opens a pull request

- A named person asked for it and is its author in every sense.
- One purpose per PR. Under 300 changed lines, tests included.
- No changes to: payments/, security/, db/migration/, .github/
- The description says what was asked, in the requester's words.
- No new dependency without a separate conversation.
- If two review rounds don't fix it, close it. Rewrite the task,
  not the code.
`,
)}
<p>The last rule saves the most time. A PR that needs a third round usually had an unclear request. Fix the request and start again. A fresh attempt costs little, while your attention doesn't.</p>
${coach('Resist the urge to treat AI-written code with suspicion as a matter of principle. Plenty of human code has the same four problems. What changed is the volume, and that good looks no longer tell you anything. Review the behaviour.')}
${ex(
  'r12',
  'review a generated change',
  '<p>An assistant was asked to "add retry to the exchange rate client". Review this. There are at least four things to raise.</p>' +
    code(
      'ExchangeRateClient.java',
      `
/** Gets the exchange rate with robust retry handling. */
public BigDecimal getRate(String from, String to) {
    int maxRetries = 3;
    for (int i = 0; i < maxRetries; i++) {
        try {
            return restTemplate.getForObject(url, RateResponse.class, from, to).rate();
        } catch (Exception e) {
            log.warn("Retry {} failed", i);
        }
    }
    return BigDecimal.ONE; // sensible default
}
`,
    ),
  `<ol><li><b>The default is dangerous.</b> If the service is down, 1 USD becomes 1 INR and every converted price is wrong. Fail clearly, or use the last known rate with its age and an alert. This one blocks the merge.</li><li><b>No wait between attempts.</b> Three calls in a few milliseconds rarely help, and they add load to a struggling service. Wait longer each time.</li><li><b>It catches every exception.</b> A 404 for an unknown currency will never succeed, so don't retry it. Retry timeouts and 5xx answers only.</li><li><b>The cause is lost.</b> The log has no exception, so nobody can tell why it failed.</li><li><b>Is there already a retry helper,</b> or a library such as Resilience4j or Spring Retry in the project?</li><li><b>Are there timeouts?</b> Without one, a single call can hang and the retry never happens.</li></ol><p>The comment "sensible default" deserves special attention. It is confident, it is wrong, and it is exactly the sort of line that a tired reviewer reads past.</p>`,
)}
${recap(['Neat formatting, tests and comments no longer show that someone thought about it.', 'Check expected values against the requirement, not against the code.', 'Whoever opens the PR must be able to explain it.', "An AI review of AI code is useful, but it isn't independent.", 'After two failed rounds, fix the request and not the code.'])}`,
    q: {
      s: 'An agent opens a PR with 95% test coverage and every check green. The AI review has no findings. What should you check first?',
      o: [
        ['Raise coverage to 100%', "Coverage shows that lines ran. It doesn't show that the results are right."],
        [
          'Whether the expected values in the tests match the requirement',
          'Right. If the tests were derived from the code, they will pass whatever the code does.',
        ],
        ['The formatting', 'It will be perfect, and that tells you nothing.'],
      ],
      a: 1,
    },
    src: [
      ['From human-centric to agentic code review (207 projects)', 'https://arxiv.org/pdf/2607.13196'],
      ['Google engineering practices: small changes', 'https://google.github.io/eng-practices/review/developer/small-cls.html'],
    ],
  },

  {
    part: 'Making it stick',
    t: 'Run the pilot and report the result',
    min: 40,
    goal: 'Lead a six-week pilot and make a recommendation you can defend.',
    body: `
<p>You now have the skill. This chapter turns it into a result for your squad, and into a decision that your VP can make in five minutes.</p>
<h2>The plan</h2>
${table(
  ['Week', 'What happens', 'You produce'],
  [
    ['0', 'Baseline from chapter 2. Choose a comparison squad. Agree the stop rule', 'Baseline note, signed off by the sponsor'],
    ['1', 'AI review by hand on five PRs. Score the comments', 'Precision score, first three rules'],
    ['2', 'Turn on one automatic review per PR. Adopt the agreement', 'Instruction files, CODEOWNERS'],
    ['3 and 4', 'Normal work. 15 minutes on the rules each Friday', 'Findings log'],
    ['5', 'Plant three known defects in a test repository', 'What it catches, what it misses'],
    ['6', 'Measure again, with the same method', 'One-page decision memo'],
  ],
)}
<h2>Five numbers, and no more</h2>
${table(
  ['Number', 'Tells you', 'Where it comes from'],
  [
    ['Hours to first human review', 'Is it faster?', 'The chapter 2 script'],
    ['Escaped defects a month', 'Is it still safe?', 'Labelled bugs'],
    ['Share of AI comments acted on', 'Is it worth reading?', "Findings log, or GitHub's metrics"],
    ['Planted defects caught', 'What is it blind to?', 'Week 5'],
    ['Cost a month', 'What are we paying?', 'Billing page'],
  ],
)}
<p>GitHub's metrics report gives you the third number for Copilot. It counts a comment as addressed if the developer applied the suggestion, changed the code, asked Copilot to fix it, or replied that a fix would follow in another PR. That last part is generous, so read a sample yourself.</p>
<h2>Work out whether it moved</h2>
<p>Suppose your first human review fell from 12.8 to 8.7 hours, a drop of 32%. In the same weeks, the Orders squad went from 13.6 to 12.9, a drop of 5%, without doing anything.</p>
${code(
  'Working',
  `
Our change          (8.7 - 12.8) / 12.8  = -32%
Comparison change   (12.9 - 13.6) / 13.6 = -5%
Difference          -32 - (-5)           = -27 points
`,
)}
<p>So about 27 points might be due to the pilot. "Might" is the honest word: with two squads and six weeks you can't rule out other causes. The <a href="#review-impact">impact page</a> does this sum for you.</p>
<h2>Work out the money without fooling yourself</h2>
<p>Waiting time isn't working time. A PR that waits four hours less doesn't save four hours of salary, because the author was doing something else. Report the two separately:</p>
<ul><li><b>Speed:</b> changes reach customers sooner. Report it in hours and don't convert it to money.</li><li><b>Effort:</b> minutes of reading and rework saved. You can convert this, but be careful with it.</li></ul>
${code(
  'Effort saved, worked example',
  `
PRs a month                                   100
Reviewer minutes saved per PR (measured)        9
Author minutes spent answering AI comments      5
Net minutes saved per PR                        4
Net hours a month            100 x 4 / 60  =  6.7 h
AI review cost               100 x $1.50   =  $150
`,
)}
<p>6.7 hours for $150 is about $22 an hour. Whether that is a good deal depends on what an hour costs you, and in some places it is nearly break-even. <b>Many teams forget the third line.</b> With it, the saving can shrink by half.</p>
<p>That is fine, because effort was never the main argument. One prevented double payment can be worth more than a year of saved minutes. Name the real defects it caught.</p>
<h2>The decision memo</h2>
${code(
  'One page, no slides',
  `
# AI-assisted code review: result of the Payments pilot

Recommendation: scale to three more squads, with the conditions below.

What we did     Six weeks, 7 engineers, 74 PRs, Copilot on every PR
Speed           First human review 12.8 h to 8.7 h (Orders: 13.6 to 12.9)
Safety          Escaped defects 3 to 2 a month. Too few to call a trend
Usefulness      58% of AI comments led to a change
Blind spots     Caught 1 of 3 planted defects. Missed both that depended
                on running three instances
Cost            $111 for the six weeks, about $80 a month,
                plus 30 hours to set up

What it caught  A missing tenant filter (PR 511) before it shipped
What it missed  A retry without a key (PR 498). A person caught it

Conditions      1. Each squad writes its own rules in week 1
                2. AI approvals stay off
                3. Payments and schema changes keep a named owner
Stop if         Comments acted on fall below 40% for a month

Decision needed by 20 February. Owner: Shalini
`,
)}
<p>The names and numbers are invented. The structure isn't: the recommendation comes first, bad news is included, and there is a condition for stopping. A memo that contains only good news makes an experienced VP look for what is missing.</p>
<h2>When it doesn't work</h2>
${table(
  ['What you see', 'Likely cause', 'Try'],
  [
    ["Comments rise, speed doesn't", 'Noise', 'Delete rules, add "do not comment on", move to a narrower reviewer'],
    ["First review isn't faster", 'PRs are too large, or nobody owns the rota', "Size limit and a response time. The tool can't help here"],
    ['People dismiss findings silently', 'They have lost trust', 'Read 20 dismissed comments together, then fix the worst rule'],
    ['Faster, but more escaped defects', 'People read the AI and not the diff', 'Stop. Go back to reading the diff first'],
    ['Nothing changed at all', "Review wasn't your bottleneck", 'Say so, and choose another course. That is a useful result'],
  ],
)}
${coach('Decide with your sponsor in week 0 what would make you stop. In week 6 you will be proud of the work, and it is hard to stop something you are proud of. A line that you wrote down earlier makes it possible.')}
${ex('r13', 'write the memo first', '<p>Before your pilot starts, write its decision memo with blanks for the numbers. Then fill in the two parts you can already decide: the conditions, and the stop rule.</p>', `<p>Writing the memo first is a test of your plan. If you find that you can't fill in a line because nobody is collecting that number, you have found the gap in week 0 and not in week 6.</p><p>A good stop rule names a number, a period and an action:</p><ul><li><b>Weak:</b> "We'll stop if people don't find it useful."</li><li><b>Strong:</b> "If fewer than 40% of comments lead to a change in weeks 3 to 5, or escaped defects go above 4 in any month, we switch it off and write up why."</li></ul><p>Send the memo with its blanks to your sponsor and ask: "If I filled these in, could you decide?" Their answer tells you what to measure.</p>`)}
${recap(['Six weeks, one squad, one comparison squad and five numbers.', "Subtract the comparison squad's change from your own.", "Waiting time isn't money. Count the time spent answering comments too.", 'Put the recommendation first and include what it missed.', 'Agree the stop rule before you start.'])}`,
    q: {
      s: 'Your pilot shows first review 30% faster, but escaped defects rose from 2 to 5 a month. What do you recommend?',
      o: [
        ['Scale, since the main number improved', 'The guardrail failed. You would spread a faster way to ship defects.'],
        [
          'Pause, read the 5 defects, and check whether reviewers stopped reading the diff',
          'Right. The numbers are small, but the direction is serious, and the cause can be found.',
        ],
        [
          'Ignore it, since 5 is a small number',
          "It is small, so you can't be sure. That is a reason to look and not a reason to ignore it.",
        ],
      ],
      a: 1,
    },
    src: [
      [
        'GitHub: code review details and addressed rate in the metrics API',
        'https://github.blog/changelog/2026-11-05-usage-metrics-api-adds-code-review-details-and-addressed-rate',
      ],
      [
        'GitHub: using Copilot code review, including effort levels',
        'https://docs.github.com/en/copilot/how-tos/use-copilot-agents/use-code-review',
      ],
    ],
  },
];

/* Final exam: scenario questions. a = index of the best answer. */
const EXAM = [
  [
    'Your median PR waits 14 h for a person, then 2 h for rework, then 1 h to merge. The median PR is 700 lines. What do you try first?',
    ['Automatic AI review on every push', 'A size limit and a rota, with one AI pass per PR', 'A faster build'],
    1,
    'The wait comes before anyone looks, and size is the likely reason. AI review helps the 2 hours, not the 14.',
  ],
  [
    'A reviewer has 80% precision and finds 1 of 5 planted defects. How do you describe it to your squad?',
    ['Trustworthy when it speaks, and its silence means little', 'Excellent, 80% accurate', 'Useless'],
    0,
    'High precision with low recall: read what it says, and never relax because it said nothing.',
  ],
  [
    'Which of these belongs in an AI instruction file?',
    ['Indent with four spaces', 'Write clean code', 'Classes under events/ are read by the finance batch, so never remove fields'],
    2,
    "The first belongs to a formatter. The second is a wish. The third is a fact the reviewer can't see and can check for.",
  ],
  [
    'An author deletes a review rule in the same PR that breaks it. What prevents this?',
    ['Asking people not to', 'Code owner approval for the rules files', 'A longer rule'],
    1,
    "The rules are read from the PR's own branch, so a person must approve changes to them.",
  ],
  [
    '"This cache is not thread safe." The object is a field in a Spring @Service. Your answer?',
    ['Decline, since Spring handles threads', 'Fix. A singleton bean is shared by all requests', 'Follow up next quarter'],
    1,
    'Spring creates one instance by default, and every request thread uses it.',
  ],
  [
    'A gateway call throws "connection reset". What state should the payment be in?',
    ['FAILED', 'SENT', 'UNKNOWN, until you ask the gateway'],
    2,
    "You don't know whether the request arrived. Any other state is a guess about money.",
  ],
  [
    'A call for payout 77 times out. Which idempotency key do you send on the retry?',
    ['A random UUID for each call', '"payout-77" for every attempt', '"payout-77-attempt-2"'],
    1,
    'While the result is unknown, the key must stay the same, or the gateway sees a new payment.',
  ],
  [
    'What is wrong with calling a bank inside @Transactional?',
    ['Nothing, if it is fast', "It holds a connection, and a rollback can't recall the money", "Spring doesn't allow it"],
    1,
    'The database can undo its own work only. The bank has already done its part.',
  ],
  [
    'A migration drops a column in the same release as the code that stops using it. What happens during a rolling deployment?',
    ['Nothing', 'Old instances fail, because they still read the column', 'New instances fail'],
    1,
    'Old and new code run side by side. Drop the column one release later.',
  ],
  [
    'GET /invoices/{id} checks that the user is logged in. What is missing?',
    ['Rate limiting', "A check that this invoice belongs to the user's company", 'Caching'],
    1,
    "Being logged in isn't the same as being allowed to see this record.",
  ],
  [
    'An assistant wrote a method and its tests. All of them pass. What have you learned?',
    ['The method is correct', 'The method does what it does', 'Coverage is sufficient'],
    1,
    'Tests derived from the code confirm the code. Compare the expected values with the requirement.',
  ],
  [
    'Your squad improved by 20%. The comparison squad improved by 18%, with no change. What do you report?',
    ['A 20% improvement', 'No clear effect', 'A 38% improvement'],
    1,
    'Only 2 points remain, and that is well within noise. Reporting it honestly protects your next result.',
  ],
];
