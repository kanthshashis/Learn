/* Learn: course content. Each course has 4 lessons, a lab, a project and an impact measure. */
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const code = (name, src) =>
  `<figure class="code"><figcaption><span>${name}</span><button data-a="copy">Copy</button></figcaption><pre><code>${esc(src.trim())}</code></pre></figure>`;
const table = (head, rows) =>
  `<div class="scroll"><table><thead><tr>${head.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => (i ? `<td>${c}</td>` : `<th scope="row">${c}</th>`)).join('')}</tr>`).join('')}</tbody></table></div>`;
const coach = t => `<aside class="coach"><b>From the coach</b><p>${t}</p></aside>`;

const COURSES = [
  /* ------------------------------------------------------------------ */
  {
    id: 'review',
    name: 'AI-assisted code review',
    path: 'AI-ready developer',
    time: '13 chapters: about 2 h of reading, 6 h of exercises, 4 h project',
    full: true,
    line: 'Use Copilot and Codex for the first pass, and keep human judgement for what they cannot see.',
    metric: 'Median hours to first review',
    unit: 'h',
    guard: 'Escaped defects per month',
    outcomes: [
      'Configure Copilot and Codex reviews with rules from your own codebase',
      'Decide in about two minutes whether an AI finding is real',
      'Name the five kinds of defect that still need a person',
      'Agree review routes by risk, so small changes stop waiting',
    ],
    lessons: [] /* 13 chapters, in review-a.js and review-b.js */,
    lab: {
      kind: 'review',
      t: 'Review PR 482: retry failed payouts',
      min: 25,
      intro:
        'This job runs in production on three instances. Select every line you would block or question, up to 8, then submit. You are scored on two things: how many real defects you find, and how few false alarms you raise.',
    },
    project: {
      t: 'Run AI-assisted review on five real PRs',
      time: 'About 4 hours, across one sprint',
      why: 'Labs prove you can do it. Your own repository proves it helps.',
      steps: [
        'Record your baseline: median hours to first review over the last 8 weeks',
        'Add three review rules, taken from comments your seniors repeat',
        'Run the AI review on five PRs before asking a person',
        'Answer every finding: fix, follow up, decline or make it a rule',
        'Agree the three review routes with your squad and commit the document',
      ],
      done: [
        'Rules file merged to the main branch',
        'Five PRs with every AI finding answered',
        'Findings log completed, including false alarms',
        'A peer from another squad has checked the log',
      ],
      tplName: 'findings-log.md',
      tpl: `
# AI review findings log

| PR | Finding | Real? | Failing input | Decision | Minutes |
|----|---------|-------|---------------|----------|---------|
|    |         | Y / N |               | Fix / Follow up / Decline / Rule | |

Defects a person found that the AI missed:
-

One rule we will add:
One rule we will delete:
`,
    },
  },
  /* ------------------------------------------------------------------ */
  {
    id: 'flaky',
    name: 'Flaky test clean-up',
    path: 'Quality engineer',
    time: 'Short course: 4 lessons, under 2 h, 4 h project',
    line: 'Make a red build mean something again, by fixing causes and not re-running.',
    metric: 'Builds that needed a re-run',
    unit: '%',
    guard: 'Test coverage of critical paths',
    outcomes: [
      'Prove that a test is flaky and not simply broken',
      'Diagnose the cause from the failure pattern',
      'Fix the four most common causes in Java and Spring',
      'Run a quarantine that empties itself',
    ],
    lessons: [
      {
        t: 'Put a number on the problem',
        min: 10,
        goal: 'Show why small failure rates break large suites.',
        body: `
<p>A flaky test passes and fails on the same code. The first cost is the re-run. The larger cost is that people stop believing red builds, and then a real defect goes through with a shrug.</p>
<h3>Small rates add up quickly</h3>
<p>Suppose 1,000 tests each fail at random once in 1,000 runs. The chance that all of them pass is 0.999 to the power of 1,000, or about 37%. <b>So nearly two builds in three go red with no defect in them.</b></p>
${table(
  ['Random failure rate per test', 'Clean builds, 1,000 tests'],
  [
    ['1 in 1,000', 'about 37%'],
    ['1 in 10,000', 'about 90%'],
    ['1 in 100,000', 'about 99%'],
  ],
)}
<h3>Prove it before you call it flaky</h3>
<p>Re-run on the same commit. If the result changes, the test is flaky. Maven Surefire can do this for you and list the flakes in its summary:</p>
${code(
  'Terminal',
  `
# Re-run failures up to twice and report which ones were flaky
mvn test -Dsurefire.rerunFailingTestsCount=2

# Same, but fail the build once 5 tests are flaky
mvn test -Dsurefire.rerunFailingTestsCount=2 -Dsurefire.failOnFlakeCount=5
`,
)}
<p>Use re-runs as a <b>detector</b>, not a cure. Without a flake limit, the setting turns the build green and hides the evidence.</p>
<h3>Rank by pain, not by age</h3>
<p>List the flakes from the last two weeks, count failures for each, and take the top five. In most suites a handful of tests cause most of the re-runs.</p>
${coach('Turn the re-runs into hours before you ask for time to fix them. Re-runs per week, times build minutes, times the people waiting. A manager can approve a number. Nobody approves "the tests are annoying".')}`,
        q: {
          s: 'A test failed on commit A and passed on commit B, which changed the code it covers. Is it flaky?',
          o: [
            ['Yes, it changed from red to green', 'The code changed too, so the fix may have come from commit B.'],
            ["You can't tell yet. Re-run it on commit A", 'Right. Only the same code with two results shows a flake.'],
            ['No, it was a real defect', 'It might be, but this evidence does not prove that either.'],
          ],
          a: 1,
        },
        src: [
          [
            'Maven Surefire: re-run failing tests',
            'https://maven.apache.org/surefire/maven-surefire-plugin/examples/rerun-failing-tests.html',
          ],
        ],
      },

      {
        t: 'Read the failure pattern',
        min: 15,
        goal: 'Go from symptom to cause without guessing.',
        body: `
<p>A well-known study of fixes in 51 Apache projects found three leading causes: waiting badly for asynchronous work (45%), concurrency (20%) and tests that depend on each other's order (12%). Your suite may differ, but start with those.</p>
${table(
  ['What you see', 'Likely cause', 'How to confirm'],
  [
    ['Fails more on a busy build agent', 'Asynchronous wait', 'Look for Thread.sleep. Halve the delay and see it fail more often'],
    ['Passes alone, fails in the suite', 'Shared state or test order', 'Run in random order and note which tests ran before it'],
    ['Fails near midnight, at month end or on one agent', 'Clock or time zone', 'Set the clock or the zone to the failing moment'],
    ['Fails only with parallel tests', 'Shared port, file or record', 'Run it beside a copy of itself'],
    ['Count is slightly wrong, such as 797 of 800', 'Race condition', 'Repeat it 200 times. It may be a defect in your product code'],
  ],
)}
<h3>Make it fail on demand</h3>
<p>You can't fix what you can't reproduce, so raise the failure rate first.</p>
${code(
  'Reproduce.java',
  `
@RepeatedTest(200)
void countsEveryHit() { /* the suspect test body */ }
`,
)}
${code(
  'src/test/resources/junit-platform.properties',
  `
# Expose order dependence. JUnit logs the seed, so you can replay it.
junit.jupiter.testmethod.order.default=\\
  org.junit.jupiter.api.MethodOrderer$Random
`,
)}
${code(
  'Terminal',
  `
# Shuffle the order of test classes as well
mvn test -Dsurefire.runOrder=random
`,
)}
${coach("Write the suspected cause down before you change any code. If your fix works for a different reason than the one you wrote, you haven't finished.")}`,
        q: {
          s: 'A test passes 500 times alone, but fails about one run in ten in the full suite. Where do you look first?',
          o: [
            ['Network timeouts', 'They would also show up when the test runs alone.'],
            ['State left behind by another test', 'Right. Passing alone and failing in company points to something shared.'],
            ['A slow build agent', 'Possible, but 500 clean runs alone makes shared state the better first guess.'],
          ],
          a: 1,
        },
        src: [
          ['Luo et al.: an empirical analysis of flaky tests', 'https://huang.isis.vanderbilt.edu/cs8395/paper/flakytest.pdf'],
          ['Practitioner study quoting the category shares', 'https://arxiv.org/pdf/1906.00673'],
          ['JUnit user guide', 'https://junit.org/junit5/docs/current/user-guide/'],
        ],
      },

      {
        t: 'Fix the four usual causes',
        min: 20,
        goal: 'Apply fixes that remove the cause.',
        body: `
<h3>1. Waiting for asynchronous work</h3>
<p>A fixed sleep is wrong twice. It is too short on a bad day and too long on every other day. Wait for the condition instead.</p>
${code(
  'Before',
  `
orderService.place(order);
Thread.sleep(500);
assertEquals(1, mailbox.count());
`,
)}
${code(
  'After, with Awaitility',
  `
orderService.place(order);
await().atMost(Duration.ofSeconds(10))
       .untilAsserted(() -> assertEquals(1, mailbox.count()));
`,
)}
<p>The ten seconds is a ceiling, not a cost. The test moves on as soon as the condition holds.</p>
<h3>2. The real clock</h3>
<p>Code that calls LocalDate.now() directly can't be tested at month end. Pass in a Clock.</p>
${code(
  'InvoiceService.java',
  `
public LocalDate dueDate() {
    return LocalDate.now(clock).plusDays(30);   // clock is injected
}

// In the test
Clock clock = Clock.fixed(
    Instant.parse("2026-03-31T23:59:00Z"), ZoneOffset.UTC);
`,
)}
<h3>3. Shared data</h3>
<p>Give each test its own records, and assert on those records only. Don't count the whole table.</p>
${code(
  'CustomerRepositoryTest.java',
  `
// Fragile: assumes nobody else wrote to the table
assertEquals(1, customers.count());

// Robust: looks only at what this test created
String email = UUID.randomUUID() + "@example.com";
customers.save(new Customer(email));
assertTrue(customers.findByEmail(email).isPresent());
`,
)}
<h3>4. Fixed ports and files</h3>
<p>Let the system choose. In Spring Boot, use a random port. For files, use JUnit's temporary directory.</p>
${code(
  'ApiTest.java',
  `
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
class ApiTest {
    @LocalServerPort int port;
    @TempDir Path folder;
}
`,
)}
${coach('Sometimes the test is right and the product is wrong. If a concurrent test loses updates, a longer wait hides a defect your customers will find. Always ask which side is at fault.')}`,
        q: {
          s: 'A test sleeps for 2 seconds and fails about 1% of the time. A colleague raises the sleep to 5 seconds and the failures stop. Is it fixed?',
          o: [
            ['Yes, the failures stopped', 'They became rarer. A slower agent will bring them back.'],
            [
              'No. It is slower, and the race is still there',
              'Right. Wait for the condition, and the test becomes both faster and stable.',
            ],
            ['Yes, as long as someone documents it', 'A comment does not remove the timing assumption.'],
          ],
          a: 1,
        },
        src: [
          ['Awaitility', 'https://github.com/awaitility/awaitility'],
          ['Java SE API: Clock', 'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/time/Clock.html'],
        ],
      },

      {
        t: 'Quarantine without a graveyard',
        min: 10,
        goal: 'Protect the main build and still fix the tests.',
        body: `
<p>Quarantine moves a flaky test out of the blocking build so the squad can trust red again. Without a deadline it becomes a polite way to delete tests.</p>
${code(
  'Mark the test',
  `
@Tag("quarantine")   // FLAKY-214, owner: asha, expires 2027-01-15
@Test
void sendsConfirmationEmail() { ... }
`,
)}
${code(
  'pom.xml, blocking build',
  `
<properties>
  <excluded.tests>quarantine</excluded.tests>
</properties>
...
<configuration>
  <excludedGroups>\${excluded.tests}</excludedGroups>
</configuration>
`,
)}
${code(
  'Terminal, separate job that does not block',
  `
mvn test -Dgroups=quarantine -Dexcluded.tests=
`,
)}
<p>The property matters. If pom.xml sets excludedGroups directly, a command-line value won't override it, and the second job runs nothing.</p>
<h3>Five rules that keep it honest</h3>
<ul><li>Every quarantined test has a ticket, an owner and an expiry date.</li><li>The limit is ten tests. At ten, fixing comes before new work.</li><li>Expiry is ten working days. After that, fix it or delete it and accept the gap openly.</li><li>Tests for payments, login and data loss are never quarantined. Fix them the same day.</li><li>A test returns after enough clean runs in a row: about 3 divided by its old failure rate. A test that failed 1 time in 100 needs about 300. Fifty clean runs would pass 6 times in 10 without any fix.</li></ul>
${coach('Deleting a test can be the right decision. If nobody can say which failure it protects against, it only costs you time. Say so in the ticket and remove it.')}`,
        q: {
          s: 'The payment capture test is flaky and blocks a release. What is the right call?',
          o: [
            ['Quarantine it and ship', 'This removes the check exactly where a defect costs the most.'],
            ['Re-run until it is green and ship', "You'd be choosing the answer you like. The failure may be real."],
            ['Fix it today, before the release', 'Right. Critical paths stay in the blocking build, so the cause comes first.'],
          ],
          a: 2,
        },
        src: [
          ['Maven Surefire: test goal parameters', 'https://maven.apache.org/surefire/maven-surefire-plugin/test-mojo.html'],
          [
            'JUnit user guide: tagging and filtering',
            'https://junit.org/junit5/docs/current/user-guide/#writing-tests-tagging-and-filtering',
          ],
        ],
      },
    ],
    lab: {
      kind: 'diagnose',
      t: 'Diagnose four failing tests',
      min: 25,
      intro: 'For each case, read the evidence, name the cause and choose the fix. One of them is not a test problem at all.',
      cases: [
        {
          n: 'Order confirmation email',
          ev: `
orderService.place(order);
Thread.sleep(500);
assertEquals(1, mailbox.count());

Fails 6% of runs. Agent CPU above 90% in every failure.
expected: <1> but was: <0>`,
          c: ['Asynchronous wait', 'Shared data', 'Race condition in the product', 'Clock or time zone'],
          ca: 0,
          f: [
            'Raise the sleep to 3 seconds',
            'Wait until the mailbox has one message, up to 10 seconds',
            'Retry the test up to 3 times',
            'Mock the mail server',
          ],
          fa: 1,
          why: 'The mail arrives late when the agent is busy. Waiting for the message removes the guess. Mocking the server would drop the behaviour you are testing.',
        },
        {
          n: 'Invoice due date',
          ev: `
assertEquals(LocalDate.of(2026, 4, 30), service.dueDate());

// InvoiceService
return LocalDate.now().plusDays(30);

Passed on 31 March. Fails on every build since 1 April.
expected: <2026-04-30> but was: <2026-05-01>`,
          c: ['Shared data', 'Asynchronous wait', 'Clock or time zone', 'Test order'],
          ca: 2,
          f: [
            'Inject a Clock and fix it in the test',
            'Update the expected date',
            'Allow a one-day difference',
            'Run the test only in March',
          ],
          fa: 0,
          why: 'The expected value only holds on one day of the year. A fixed Clock makes the test true on every day, and lets you test month end on purpose.',
        },
        {
          n: 'Customer count',
          ev: `
customers.save(new Customer("a@example.com"));
assertEquals(1, customers.count());

Passes alone 500 times. Fails in the suite.
expected: <1> but was: <3>`,
          c: ['Race condition in the product', 'Shared data', 'Clock or time zone', 'Asynchronous wait'],
          ca: 1,
          f: [
            'Run this test first',
            'Delete all customers in every other test',
            'Create a unique customer and assert on that one',
            'Change the expected value to 3',
          ],
          fa: 2,
          why: 'Other tests write to the same table. Asserting only on your own record means the order stops mattering.',
        },
        {
          n: 'Concurrent hit counter',
          ev: `
class HitCounter {
    private int hits;
    void hit() { hits++; }
    int total() { return hits; }
}

// 8 threads call hit() 100 times each, and all are joined
expected: <800> but was: <797>`,
          c: ['Asynchronous wait', 'Shared data between tests', 'Test order', 'Race condition in the product'],
          ca: 3,
          f: [
            'Assert that the total is above 790',
            'Use LongAdder or AtomicInteger in HitCounter',
            'Call hit() from one thread in the test',
            'Quarantine the test',
          ],
          fa: 1,
          why: 'The test is correct. hits++ is a read, an add and a write, so two threads can lose an update. The product has the defect, and this test just earned its keep.',
        },
      ],
    },
    project: {
      t: 'Fix your five worst flaky tests',
      time: 'About 4 hours, across one sprint',
      why: 'Five is enough to change how the squad feels about a red build.',
      steps: [
        'Collect two weeks of failures and rank tests by failure count',
        'Record the baseline: share of builds that needed a re-run',
        'For each of the top five, reproduce the failure and write down the cause',
        'Fix the cause, then run it clean about 3 divided by its old failure rate (1 in 20 needs 60 runs)',
        'Agree the quarantine rules and add the non-blocking job',
      ],
      done: [
        'Five tests fixed, or deleted with a reason',
        'A cause recorded for each, not only a fix',
        'Enough clean runs for each fixed test, with the number written down',
        'Quarantine job running, with an owner',
      ],
      tplName: 'flaky-test-record.md',
      tpl: `
# Flaky test record

Test:
Failure rate before:      in      runs
Pattern (when does it fail?):
Suspected cause, written before the fix:
Confirmed cause:
Fault was in:  [ ] the test   [ ] the product
Fix:
Clean runs needed (3 / old failure rate):        Done:
`,
    },
  },
  /* ------------------------------------------------------------------ */
  {
    id: 'cost',
    name: 'Cloud cost engineering',
    path: 'Cloud and DevOps',
    time: 'Short course: 4 lessons, under 2 h, 4 h project',
    line: 'Cut spend with evidence, without putting the service at risk.',
    metric: 'Monthly spend for one service',
    unit: 'k',
    guard: 'Response time and error rate',
    outcomes: [
      'Read a cloud bill as an engineer, using unit cost',
      'Right-size from usage data, including memory',
      'Remove idle cost in the right order',
      'Prove a saving that finance will accept',
    ],
    lessons: [
      {
        t: 'Read the bill like an engineer',
        min: 12,
        goal: 'Turn a total into decisions.',
        body: `
<p>A monthly total tells you almost nothing. If it rose 10% while orders rose 30%, you did well. Start with unit cost.</p>
<h3>Every line has three levers</h3>
<p><b>Cost = rate × amount × time.</b> Commitments lower the rate. Right-sizing lowers the amount. Schedules lower the time. Engineers control the last two.</p>
<h3>Use unit cost to see efficiency</h3>
${table(
  ['Month', 'Spend', 'Orders', 'Cost per 1,000 orders'],
  [
    ['October', '₹8.0 lakh', '4.0 lakh', '₹2,000'],
    ['November', '₹8.8 lakh', '5.2 lakh', '₹1,692'],
  ],
)}
<p>Spend went up 10%, but each order became about 15% cheaper. Without the third column, this looks like a problem.</p>
<h3>Your first hour</h3>
<ul><li>Group last month by service, and take the five largest lines.</li><li>Give each one an owner. If a line has no owner, that is your first finding.</li><li>Choose one unit that the business understands: orders, active users or documents.</li><li>Split production from everything else. Non-production is often the easiest saving.</li></ul>
${code(
  'Minimum tags for every resource',
  `
service      checkout-api
squad        payments
environment  prod | uat | dev
expires      2027-03-31        # required outside prod
`,
)}
${coach('Do not open with "we need to cut costs". Engineers hear a threat. Open with "which of these lines would surprise you?" and let the squad find the waste.')}`,
        q: {
          s: 'Spend rose 12% this quarter and traffic rose 40%. What do you report?',
          o: [
            ['Costs are up 12% and need cutting', 'True, but misleading. The service is cheaper for each request than before.'],
            [
              'Unit cost fell by about 20%, and here is what still looks wasteful',
              'Right. 1.12 / 1.40 = 0.80. It is accurate, and it points to the next step.',
            ],
            ['Nothing, since growth explains it', 'Growth explains the direction. There may still be waste inside the total.'],
          ],
          a: 1,
        },
        src: [
          [
            'AWS Well-Architected: cost optimisation pillar',
            'https://docs.aws.amazon.com/wellarchitected/latest/cost-optimization-pillar/welcome.html',
          ],
          ['FinOps Foundation: framework', 'https://www.finops.org/framework/'],
        ],
      },

      {
        t: 'Right-size with evidence',
        min: 18,
        goal: 'Calculate the size a service needs.',
        body: `
<p>Most oversized services come from one cautious guess at launch that nobody revisited. The fix is arithmetic, provided you use the right numbers.</p>
<h3>Which numbers to use</h3>
<ul><li><b>A high percentile, not the average.</b> Average CPU of 8% can hide a daily peak of 85%.</li><li><b>Memory as well as CPU.</b> On AWS, CloudWatch doesn't collect EC2 memory by default. You need the CloudWatch agent or another monitoring source.</li><li><b>A window that covers your cycle.</b> AWS Compute Optimizer looks back 14 days by default. A 32-day option is free, and 93 days is paid. If you have a month-end peak, 14 days can miss it.</li></ul>
<h3>Worked example</h3>
<p>A service runs on 8 vCPU and 32 GB. Over 32 days, CPU at the 99.5th percentile is 22% and peak memory is 11 GB.</p>
${table(
  ['', 'Needed at peak', 'Target use', 'Size required', 'Choose'],
  [
    ['CPU', '8 × 22% = 1.8 vCPU', '60%', '1.8 / 0.60 = 2.9', '4 vCPU'],
    ['Memory', '11 GB', '75%', '11 / 0.75 = 14.7', '16 GB'],
  ],
)}
<p>Half the size, with headroom on both. The targets are a policy choice. Agree them once for the squad and stop debating each case.</p>
<h3>Extra care with the JVM</h3>
<p>A JVM often reserves the heap you allow, so host memory can look full while the heap is mostly empty. Check heap use after a full garbage collection before you decide. In containers, set the heap as a share of the limit so it follows the new size:</p>
${code(
  'Container start-up',
  `
java -XX:MaxRAMPercentage=70 -jar app.jar
`,
)}
<p>Leave the rest for threads, metaspace and direct buffers.</p>
${coach('Tools recommend, engineers decide. A recommendation engine cannot know that you onboard your largest customer next month. Ask the product owner before you shrink anything.')}`,
        q: {
          s: 'CPU peaks at 12% but memory peaks at 88%. The tool suggests half the size. What do you do?',
          o: [
            ['Accept it, since CPU is almost idle', 'Half the memory would not hold the working set. You would trade cost for an outage.'],
            [
              'Keep the memory, and look at a memory-optimised type with fewer vCPU',
              'Right. Memory is the limit, so change the shape and not only the size.',
            ],
            ['Do nothing', 'Safe, but you are still paying for CPU you do not use.'],
          ],
          a: 1,
        },
        src: [
          [
            'AWS Compute Optimizer: lookback and utilisation preferences',
            'https://docs.aws.amazon.com/compute-optimizer/latest/ug/rightsizing-preferences.html',
          ],
          [
            'AWS: optimise EC2 costs with right-sizing',
            'https://aws.amazon.com/blogs/compute/optimize-ec2-costs-with-aws-compute-optimizer-right-sizing/',
          ],
        ],
      },

      {
        t: 'Remove idle cost in the right order',
        min: 12,
        goal: 'Avoid locking in waste.',
        body: `
<p>Order matters. If you buy a one-year commitment before right-sizing, you have agreed to pay for the waste.</p>
<h3>Remove, schedule, resize, commit</h3>
${table(
  ['Step', 'Look for', 'Risk'],
  [
    [
      '1. Remove',
      'Unattached disks, old snapshots, idle load balancers, forgotten test stacks',
      'Low, if you confirm the owner and keep a snapshot',
    ],
    ['2. Schedule', 'Development and test environments that run all night', 'Low. Offer a way to start them on demand'],
    ['3. Resize', 'Services with low peak use', 'Medium. Change one at a time'],
    ['4. Commit', 'Steady use that remains after steps 1 to 3', 'Financial. You pay even if use drops'],
  ],
)}
<h3>The schedule is usually the quickest win</h3>
<p>A week has 168 hours. An environment that runs 12 hours on five days uses 60. <b>That is 64% fewer hours</b> for something nobody used at night. Storage still costs money while machines are off, so the bill falls by a little less.</p>
<h3>Three costs that engineers create without noticing</h3>
<ul><li><b>Logs.</b> Debug logging in production, kept forever. Set a level and a retention period.</li><li><b>Data transfer.</b> Chatty services in different zones or regions.</li><li><b>Copies.</b> Backups of backups, and test copies of production data. These are also a privacy risk.</li></ul>
${coach('When you schedule a shared environment, publish the hours a week before and give people a self-service start button. One blocked tester on a Sunday can end the whole programme.')}`,
        q: {
          s: 'You have a budget to save 20% this quarter. Finance offers a discount for a one-year commitment today. What first?',
          o: [
            ['Take the discount now', 'You would commit to the current size, including the waste.'],
            [
              'Remove, schedule and resize first, then commit to what remains',
              'Right. The commitment then covers only what you truly need.',
            ],
            ['Refuse commitments altogether', 'They are useful for steady load. They just belong at the end.'],
          ],
          a: 1,
        },
        src: [
          [
            'AWS Well-Architected: cost optimisation pillar',
            'https://docs.aws.amazon.com/wellarchitected/latest/cost-optimization-pillar/welcome.html',
          ],
        ],
      },

      {
        t: 'Change safely and prove the saving',
        min: 12,
        goal: 'Make a claim that survives questions.',
        body: `
<p>A saving that causes an incident isn't a saving. A saving nobody can verify won't earn you time for the next one.</p>
<h3>Change like any other release</h3>
<ul><li>Write the rollback first, and time it.</li><li>Change one instance or one environment, then wait through a normal peak.</li><li>Watch your 95th percentile response time, error rate and garbage collection pauses.</li><li>Agree the abort line before you start, such as response time more than 10% worse for 15 minutes.</li></ul>
<h3>Three kinds of saving</h3>
${table(
  ['Type', 'Meaning', 'Can you report it?'],
  [
    ['Estimated', 'What the tool predicts', 'Only as a forecast'],
    ['Realised', 'The bill went down', 'Yes, with before and after'],
    ['Avoided', 'Growth that cost less than it would have', 'Yes, but keep it separate'],
  ],
)}
<h3>Remove the easy objections</h3>
<p>Compare full months, or the same weekdays. Use unit cost, so a quiet month can't pass as a saving. Exclude one-off credits. Then wait one billing cycle before you announce it.</p>
${code(
  'One-paragraph report',
  `
We moved report-worker from 8 to 4 vCPU on 3 November.
Spend fell from Rs 84,000 to Rs 42,000 a month.
Reports per month were steady at about 12,000.
95th percentile run time went from 41 s to 43 s, within our 10% limit.
Rollback takes 4 minutes and was tested.
`,
)}
${coach('Report the cases that did not work as well. "We tried to shrink search, saw memory pressure and rolled back" makes your other numbers more believable.')}`,
        q: {
          s: 'Spend fell 18% in December. Traffic also fell 20% for the holidays. What did your work save?',
          o: [
            ['18%', 'Traffic fell by more than spend, so the work may have saved nothing.'],
            ['Nothing you can claim yet. Check unit cost in a normal month', 'Right. 0.82 / 0.80 = 1.03, so unit cost rose slightly.'],
            ['20%', 'That is the traffic change, not a saving.'],
          ],
          a: 1,
        },
        src: [['FinOps Foundation: framework', 'https://www.finops.org/framework/']],
      },
    ],
    lab: {
      kind: 'cost',
      t: 'Save ₹1.1 lakh a month without breaking anything',
      min: 20,
      intro: 'Six resources, ₹4.64 lakh a month. Choose one action for each. You pass by saving at least ₹1.1 lakh with no unsafe change.',
      acts: ['Keep as is', 'Resize to half', 'Schedule 12 h, weekdays', 'Snapshot, then remove', 'Collect more data'],
      rows: [
        {
          n: 'checkout-api',
          cost: 92,
          ev: 'Production. CPU peak 71%, memory peak 78%, 32 days',
          a: 0,
          w: 'It is already well sized. Half the capacity cannot carry this peak.',
        },
        {
          n: 'report-worker',
          cost: 84,
          ev: 'Production. CPU peak 18%, memory peak 31%, 32 days',
          a: 1,
          s: 42,
          w: 'Both CPU and memory stay under 65% after halving, over a full month.',
        },
        {
          n: 'uat-cluster',
          cost: 110,
          ev: 'Test. Used 9 am to 7 pm on weekdays only',
          a: 2,
          s: 70,
          w: 'It is idle for 64% of the week, so the hours are the lever.',
        },
        {
          n: 'search-index',
          cost: 96,
          ev: 'Production. CPU peak 14%, memory peak 88%, 32 days',
          a: 0,
          w: 'The CPU looks idle, but memory is the limit. Halving it would push the index out of memory.',
        },
        {
          n: 'vol-legacy-07',
          cost: 18,
          ev: 'Disk, unattached for 140 days. Owner confirms not needed',
          a: 3,
          s: 17,
          w: 'Nobody uses it, the owner agrees, and a snapshot costs little.',
        },
        {
          n: 'payroll-batch',
          cost: 64,
          ev: 'Production. CPU peak 9%, 14 days mid-month',
          a: 4,
          w: 'Payroll peaks at month end, and this window missed it. Get 32 days before you decide.',
        },
      ],
    },
    project: {
      t: 'Right-size one real service',
      time: 'About 4 hours, plus one billing cycle',
      why: 'One verified saving earns the trust to do ten more.',
      steps: [
        'Choose one service from your five largest lines',
        'Collect 32 days of CPU and memory at a high percentile',
        'Calculate the size you need, and have a peer check it',
        'Write and time the rollback, then change one instance',
        'Hold through a normal peak, roll out, and wait one billing cycle',
      ],
      done: [
        'Sizing calculation reviewed by a peer',
        'Rollback tested and timed',
        'Response time and error rate inside the agreed limits',
        'Before and after figures from the actual bill',
      ],
      tplName: 'right-sizing-record.md',
      tpl: `
# Right-sizing record

Service:                      Owner:
Window (32 days or more):
CPU peak (99.5th percentile):       Target use: 60%
Memory peak:                        Target use: 75%
Size now:                     Size required:
Known events ahead (launches, month end):

Abort if:
Rollback steps and tested time:

Spend before:        Spend after:        Units per month:
Response time before / after:
`,
    },
  },
];

/* Planned courses: an outline each, not yet written */
const PLANNED = [
  [
    'AI-ready developer',
    [
      ['Working well with AI assistants', 'Finish one sprint ticket with AI and log every correction', 'Rework after review'],
      ['AI-written tests that matter', 'Cover one risky class and check it with mutation testing', 'Defects found before release'],
      ['Coding agents with guardrails', 'Give an agent one small ticket and review its PR', 'Ticket cycle time'],
      ['Protecting code and data', 'Set the AI rules for your repository', 'Foundation, no ROI claim'],
    ],
  ],
  [
    'Backend engineer',
    [
      ['Java version upgrades', 'Upgrade one service', 'Open vulnerabilities'],
      ['API latency', 'Speed up one slow endpoint', '95th percentile response time'],
      ['SQL at scale', 'Tune your slowest query', 'Database time per request'],
      ['Designing for failure', 'Add timeouts, retries and idempotency to one service', 'Failed requests'],
    ],
  ],
  [
    'Frontend engineer',
    [
      ['Page performance', 'Speed up one busy page', 'Page load time'],
      ['Accessibility in practice', 'Fix one full user journey', 'Open accessibility issues'],
      ['Component testing', 'Test your three most used components', 'UI defects after release'],
    ],
  ],
  ['Quality engineer', [['Choosing what to automate', 'Automate one regression pack', 'Regression hours']]],
  [
    'Cloud and DevOps',
    [
      ['Faster pipelines', 'Shorten your main build', 'Build time'],
      ['Safer deployments', 'Add automatic rollback to one service', 'Failed deployments'],
    ],
  ],
  [
    'Tech lead',
    [
      ['Smaller pull requests', 'Try a size rule for one sprint', 'Median PR size'],
      ['Tickets that need no guessing', "Rewrite next sprint's top five", 'Reopened tickets'],
      ['Learning from incidents', 'Close the actions from one incident', 'Repeat incidents'],
    ],
  ],
];

const PR = [
  '@Slf4j',
  '@Service',
  'public class PayoutRetryService {',
  '',
  '  private final PayoutRepository payouts;',
  '  private final PaymentGateway gateway;',
  '  // constructor omitted',
  '',
  '  @Scheduled(fixedDelay = 60_000)',
  '  @Transactional',
  '  public void retryFailed() {',
  '    List<Payout> failed = payouts.findByStatus(Status.FAILED);',
  '    for (Payout p : failed) {',
  '      try {',
  '        GatewayResult r = gateway.send(p.getAccount(), p.getAmount());',
  '        p.setStatus(r.isAccepted() ? Status.SENT : Status.FAILED);',
  '        p.setAttempts(p.getAttempts() + 1);',
  '        log.info("Retried payout {} to {}", p.getId(), p.getAccount());',
  '      } catch (GatewayTimeoutException e) {',
  '        log.warn("Timeout for payout {}", p.getId());',
  '      }',
  '    }',
  '  }',
  '',
  '  public boolean needsApproval(Payout p) {',
  '    return p.getAmount().doubleValue() > 100_000.0;',
  '  }',
  '}',
];
const DEFECTS = [
  {
    l: [15, 19, 20],
    sev: 'Critical',
    n: 'A timeout can pay someone twice',
    d: 'A timeout means you do not know the result. The payout stays FAILED, so the job sends it again a minute later with no idempotency key.',
    fix: 'Send a stable key for each payout, and move timeouts to an UNKNOWN status that is checked with the gateway.',
    ai: false,
  },
  {
    l: [9],
    sev: 'High',
    n: 'Three instances run the same job',
    d: '@Scheduled fires on every instance. All three can read the same failed payouts and send each one.',
    fix: 'Take a lock for the job, or claim rows with SELECT … FOR UPDATE SKIP LOCKED.',
    ai: false,
  },
  {
    l: [10],
    sev: 'High',
    n: 'Remote calls inside one long transaction',
    d: 'The connection is held for every gateway call. If the last one throws, all statuses roll back, although the money has gone.',
    fix: 'Send outside the transaction, then save each result in its own short transaction.',
    ai: false,
  },
  {
    l: [12, 17],
    sev: 'Medium',
    n: 'Retries never stop',
    d: 'Attempts are counted but never checked. A closed account is retried every minute for ever, and the list has no size limit.',
    fix: 'Stop after a set number of attempts, wait longer each time and read in pages.',
    ai: true,
  },
  {
    l: [18],
    sev: 'Medium',
    n: 'Account number in the logs',
    d: 'Bank account details end up in every log store and backup.',
    fix: 'Log the payout id only.',
    ai: true,
  },
];
const DECOY = {
  26: 'As a style point, this is noise: no realistic amount gives a wrong answer. But if you asked whether retries over ₹100,000 skip approval, that is a good senior question. Nothing in this job calls needsApproval.',
  25: 'If you asked who calls this and whether retries skip approval, that is a good senior question, and you should raise it.',
  16: 'This line is fine. A rejected payout stays FAILED, which is what the job expects.',
};

const TRAIN = {
  plan: [
    [
      '1',
      'Kick-off, 45 min',
      'Show the baseline. Each person says where they think the time goes, then compare with the data.',
      'Chapters 1 to 3',
    ],
    ['2', 'Lab clinic, 60 min', 'Everyone does the lab alone first. Then discuss the defect most people missed.', 'Chapters 4 to 7, lab'],
    [
      '3',
      'Project launch, 30 min',
      'Each person names their real ticket and their peer checker.',
      'Chapters 8 and 9, project steps 1 and 2',
    ],
    [
      '4',
      'Open review, 45 min',
      'Two volunteers show work in progress. Ask what surprised them.',
      'Chapters 10 and 11, project steps 3 and 4',
    ],
    ['5', 'Peer check, 30 min', 'Swap evidence with another squad and challenge the claims.', 'Chapters 12 and 13, exam, project step 5'],
    ['6', 'Decision, 30 min', 'Compare the squad with the comparison squad. Decide: scale, change or stop.', 'Impact page'],
  ],
  ask: {
    review: [
      'Which AI finding did you nearly accept, and what stopped you?',
      'What would have to be true for this PR to pay someone twice?',
      'Which review comment have you typed more than three times this year?',
    ],
    flaky: [
      'When did you last ignore a red build? What did it turn out to be?',
      'Is the fault in the test or the product? How do you know?',
      'Which test would you delete today if nobody asked why?',
    ],
    cost: [
      'Which line on this bill surprises you, and who owns it?',
      'What event next quarter would make this size wrong?',
      'How would you explain this saving to someone who doubts it?',
    ],
  },
  push: [
    [
      '"I have 15 years of experience. I don\'t need a course."',
      'Agree, and offer the lab as a test-out. Anyone who passes skips the lessons and goes straight to the project. Then ask them to coach the week 2 clinic.',
    ],
    [
      '"This is another way to measure us."',
      'Say what is collected, who sees it and what it will never be used for. Personal lab scores stay private. Squads see squad numbers.',
    ],
    [
      '"We have no time this sprint."',
      'Use a ticket that is already planned. If none fits, this is the wrong course for now, so choose another.',
    ],
    [
      '"The AI is wrong half the time."',
      'Good. Ask for the log. If the false alarms are real, you have your next three rules, or a reason to switch it off.',
    ],
  ],
};
