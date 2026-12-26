/* Made by tools/build-catalog.mjs. Do not edit: change the course files and run the tool again. */
const REVIEW_CHAPTERS = [
  {
    "t": "What review is for",
    "min": 20,
    "part": "Foundations"
  },
  {
    "t": "Measure where your PRs wait",
    "min": 30,
    "part": "Foundations"
  },
  {
    "t": "How AI reviewers see your code, and how they fail",
    "min": 25,
    "part": "Foundations"
  },
  {
    "t": "Set up Copilot code review properly",
    "min": 35,
    "part": "Setting up the reviewers"
  },
  {
    "t": "Set up Codex, and choose between them",
    "min": 30,
    "part": "Setting up the reviewers"
  },
  {
    "t": "Write rules that change behaviour",
    "min": 35,
    "part": "Setting up the reviewers"
  },
  {
    "t": "Triage: decide quickly and well",
    "min": 35,
    "part": "Judgement"
  },
  {
    "t": "Case study: read the payout PR",
    "min": 45,
    "part": "Judgement"
  },
  {
    "t": "Case study: fix it and prove it",
    "min": 50,
    "part": "Judgement"
  },
  {
    "t": "The senior reviewer's catalogue",
    "min": 50,
    "part": "Judgement"
  },
  {
    "t": "Route reviews by risk",
    "min": 30,
    "part": "Making it stick"
  },
  {
    "t": "Review code that an AI wrote",
    "min": 30,
    "part": "Making it stick"
  },
  {
    "t": "Run the pilot and report the result",
    "min": 40,
    "part": "Making it stick"
  }
];
const NEW_COURSES = [
  {
    "id": "agents",
    "name": "AI agents that survive production",
    "path": "AI engineering",
    "level": "Senior",
    "line": "Build a tool-calling agent in Java that stops on time, does not act twice, limits what hostile text can do, and leaves evidence you can check.",
    "time": "7 chapters: about 1 h of reading, 3 h of exercises, 4 h project",
    "full": true,
    "metric": "Agent runs that needed a manual correction, per 1,000 runs",
    "unit": "",
    "guard": "Share of customer requests the agent finishes correctly without a person",
    "outcomes": [
      "Reproduce agent failures offline with a scripted fake model, and turn each one into a test",
      "Put limits on steps, time and money, and report honestly why a run stopped",
      "Design tools so that a retry or restart does not pay twice, and hostile text can do only limited damage",
      "Say how much an evaluation result proves, and refuse a release decision based on five runs"
    ],
    "project": {
      "t": "Make one agent safe to run twice",
      "time": "4 h, spread over a week",
      "why": "You will take one real or planned agent action that changes something, such as a refund, a ticket update or a deployment step, and prove how it behaves when things go wrong. Work in a test environment with invented data. Get agreement from the owner of the system before you connect anything.",
      "steps": [
        "Choose one action that writes. List the three ways it can act twice in your system, and write the intent key.",
        "Copy the loop and the fake model. Write six scripts: false claim, unknown tool, no progress, lost reply, restart after the write, and hostile text.",
        "Run the scripts against your current design and save the output. Then add limits, strict checks, the claim table and the gate until each script ends as it should.",
        "Choose 8 to 20 cases from real requests, with personal data removed. Write the pass rule first. Run each case at least 5 times with a real model, starting clean, and report results per case.",
        "Fill in the page below, and let a colleague try to break the action for 30 minutes. Add what they find as a new script."
      ],
      "done": [
        "Six scripts run in your build with no network, and each checks the state and not the text",
        "The restart script leaves exactly one effect in the target system",
        "The evaluation page shows runs, passes and the lowest rate that still fits, for each case",
        "The weaknesses that remain are listed, each with an owner"
      ],
      "tplName": "agent-safety-page.md",
      "tpl": "# Agent safety page: [agent name]\nOwner: [name]   Date: [date]   Versions: model [ ], prompt [ ], tools [ ]\n\n## The action\nWhat it changes:\nCan it be undone? By whom, and how fast?\nIntent key: [ticket] / [action] / [object]\nWho chooses each argument: server / session / model\n\n## Limits\nSteps: [ ]  Time: [ ]  Money per run: Rs [ ]  Money per day: Rs [ ]\nWhat the user is told when a limit stops the run:\n\n## Failure scripts (fake model)\n| Script | Expected state | Result |\n| --- | --- | --- |\n| False claim | | |\n| Unknown tool | | |\n| No progress | | |\n| Lost reply | | |\n| Restart after the write | | |\n| Hostile text | | |\n\n## Evaluation (real model)\nPass rule, written before the run:\n| Case | Must always pass? | Runs | Passes | Lowest rate that still fits |\n| --- | --- | --- | --- | --- |\nWith n of n passes, the lowest rate is 0.05 ^ (1/n).\n\n## Permissions\nPrivate data it can read:\nOutside text it can read:\nWays it can send data out:\nActions that need a person, and what that person sees:\n\n## Weaknesses that remain\n| Weakness | Worst result | Owner | Review date |\n| --- | --- | --- | --- |"
    },
    "lessons": [
      {
        "t": "The loop is ten lines, and that is the problem",
        "min": 9,
        "part": "See the failure"
      },
      {
        "t": "A valid argument can still be the wrong one",
        "min": 9,
        "part": "Shape the tools"
      },
      {
        "t": "Limits that hold when the model does not stop",
        "min": 9,
        "part": "Shape the tools"
      },
      {
        "t": "When a tool acts twice",
        "min": 9,
        "part": "Act safely"
      },
      {
        "t": "Assume the text controls the model",
        "min": 10,
        "part": "Act safely"
      },
      {
        "t": "Five green runs prove very little",
        "min": 10,
        "part": "Prove it"
      },
      {
        "t": "Traces and approvals that mean something",
        "min": 9,
        "part": "Prove it"
      }
    ],
    "lab": {
      "t": "Review: a refund agent before launch",
      "min": 25
    },
    "qs": 8,
    "src": [
      "content/courses/agents.js"
    ]
  },
  {
    "id": "threads",
    "name": "Java concurrency without surprises",
    "path": "Java",
    "level": "Senior",
    "line": "Find the concurrency defects your tests pass over, prove them with a small program, and choose a fix whose cost you can explain.",
    "time": "7 chapters: about 1 h of reading, 3 h of exercises, 4 h project",
    "full": true,
    "metric": "Concurrency defects found in production per quarter",
    "unit": "",
    "guard": "p95 response time under normal load",
    "outcomes": [
      "Turn a race that fails once in 20,000 runs into one that fails every time",
      "Choose pool size, queue size and rejection from arrival rate and an agreed wait",
      "Decide whether virtual threads help a service, on JDK 21 and on JDK 24 or later",
      "Read a thread dump and tell a deadlock from a starved pool or a pinned carrier"
    ],
    "project": {
      "t": "Audit one service for concurrency risk and fix one real defect",
      "time": "About 4 hours, across one sprint",
      "why": "You learn the patterns here, but the risk is in your own code. One proven fix and one honest list are worth more to your team than a talk.",
      "steps": [
        "List shared state, thread pools, locks, async calls and timeouts in one service, with the JDK version and number of instances",
        "For each item, name the rule that makes it safe: one atomic step, a happens-before edge, a queue limit or a lock order",
        "Choose the item with the highest cost of failure and write a test that fails every time, by widening the gap",
        "Fix it, show the same test passing, and write down the weaknesses that remain",
        "Take a thread dump of the running service in a test environment and explain every group of threads to a teammate"
      ],
      "done": [
        "The inventory is reviewed by one other senior developer",
        "One test failed on every run before the fix and passes after it",
        "Each pool has a queue limit, a rejection plan and a name, or a ticket for it",
        "The team can find the dump commands in the runbook"
      ],
      "tplName": "concurrency-audit.md",
      "tpl": "# Concurrency audit: SERVICE\n\nJDK version:          Instances:          CPUs per instance:\nVirtual threads on?   Peak requests per second:\n\n## Shared state\n| Where (class, field) | Who writes | Who reads | What makes it safe | Other instances? | Risk |\n|----------------------|------------|-----------|--------------------|------------------|------|\n|                      |            |           |                    |                  |      |\n\n## Pools and queues\n| Name | Threads | Queue limit | Arrivals/s x seconds = threads needed | Longest wait we accept | When full |\n|------|---------|-------------|----------------------------------------|------------------------|-----------|\n|      |         |             |                                        |                        |           |\n\n## Timeouts\n| Call | Who stops waiting | Who stops working | If the result is unknown, we... |\n|------|-------------------|-------------------|---------------------------------|\n|      |                   |                   |                                 |\n\n## The defect we fixed\nGap (between which two lines):\nHow we widened it in the test:\nFailures before:     of     runs. After:     of     runs.\nWeaknesses that remain:\n\n## Runbook\nThree dumps, 10 seconds apart:  jstack PID > dump1.txt\nVirtual threads:                jcmd PID Thread.dump_to_file -format=json /tmp/vthreads.json\n"
    },
    "lessons": [
      {
        "t": "The race your tests pass over",
        "min": 9,
        "part": "Shared state"
      },
      {
        "t": "Who is allowed to see your write?",
        "min": 9,
        "part": "Shared state"
      },
      {
        "t": "What ConcurrentHashMap does not promise",
        "min": 9,
        "part": "Shared state"
      },
      {
        "t": "The queue is where your outage waits",
        "min": 10,
        "part": "Running work"
      },
      {
        "t": "Virtual threads: what they fix and what they expose",
        "min": 11,
        "part": "Running work"
      },
      {
        "t": "CompletableFuture: the timeout that stops nothing",
        "min": 9,
        "part": "Running work"
      },
      {
        "t": "Reading a thread dump when nothing moves",
        "min": 10,
        "part": "When it stops"
      }
    ],
    "lab": {
      "t": "Review a pull request: seat holds for a concert sale",
      "min": 25
    },
    "qs": 8,
    "src": [
      "content/courses/threads.js"
    ]
  },
  {
    "id": "postgres",
    "name": "PostgreSQL under real load",
    "path": "Data",
    "level": "Senior",
    "full": true,
    "line": "Read a query plan, choose the right index, ship a migration without a lock queue, and prove each change with numbers.",
    "time": "7 chapters: about 1 h of reading, 3 h of exercises, 4 h project",
    "metric": "Queries slower than 500 ms per day",
    "unit": "",
    "guard": "Write latency, failed requests and wrong balances must not go up.",
    "outcomes": [
      "Find the first wrong row estimate in a plan and say whether fixing it will help",
      "Design an index from a query, and explain why an existing index is ignored",
      "Run schema changes that give up quickly instead of blocking every request",
      "Stop lost updates, table bloat and pool exhaustion with evidence, not guesses"
    ],
    "project": {
      "t": "Make one endpoint and one migration safe",
      "time": "4 h",
      "why": "You will remove real database work from one endpoint, and you will change one risky migration before it runs. Your team keeps the evidence and can repeat the method.",
      "steps": [
        "Choose one endpoint. Record its p95, the number of SQL statements per request, and the time it holds a connection.",
        "Take the most important query. Save EXPLAIN (ANALYZE, BUFFERS) from a copy with production-like size. Write one sentence about the wasted work.",
        "Make one change: an index, a range, a batch fetch or keyset paging. Compare the pages touched and the time over at least 5 runs.",
        "Take one planned migration. Write down the lock, the work done under it, and the split version with lock_timeout. Test it with a second session that keeps a transaction open.",
        "Release the change. After one week compare the metric and the guard. Record what did not improve."
      ],
      "done": [
        "Before and after plans are saved, with the data size and version",
        "You name one cost of the change, such as slower writes or more disk",
        "The migration was tested against a real blocking session and gave up in time",
        "A colleague can repeat your measurement from your notes"
      ],
      "tplName": "database-change-record.md",
      "tpl": "# Database change record\n\nEndpoint or job:\nPostgreSQL version, rows in the main tables:\n\n## Before\np95:            statements per request:            connection held (ms):\nSlowest step in the plan:\n\"This step does ____ units of work to return ____ rows.\"\nFirst wrong row estimate (expected / actual):\n\n## Change\nOne sentence:\nWhy this plan or lock will be different:\nWhat gets worse (writes, disk, complexity):\n\n## Proof\n| Run | Pages (hit + read) | Time before | Time after |\n|-----|--------------------|-------------|------------|\n\n## Migration steps\n| Step | Lock mode | Reads or rewrites the table? | Own transaction? | Undo |\n|------|-----------|------------------------------|------------------|------|\n\nlock_timeout:            longest open transaction before the start:\nTest with a blocking session, result:\n\n## After one week\nMetric before / after:\nGuard (write latency, errors) before / after:\nWhat did not improve:"
    },
    "lessons": [
      {
        "t": "Read the plan, not the cost",
        "min": 9,
        "part": "Reading evidence"
      },
      {
        "t": "Indexes: order, shape and silence",
        "min": 9,
        "part": "Reading evidence"
      },
      {
        "t": "Pagination and N+1 from the server side",
        "min": 9,
        "part": "Application patterns"
      },
      {
        "t": "Lock queues and safe migrations",
        "min": 10,
        "part": "Changing a live system"
      },
      {
        "t": "Isolation and lost updates",
        "min": 9,
        "part": "Application patterns"
      },
      {
        "t": "Bloat, long transactions and vacuum",
        "min": 9,
        "part": "Running it for years"
      },
      {
        "t": "Size the pool from evidence",
        "min": 9,
        "part": "Running it for years"
      }
    ],
    "lab": {
      "t": "Review the settlement migration",
      "min": 25
    },
    "qs": 8,
    "src": [
      "content/courses/postgres.js"
    ]
  },
  {
    "id": "events",
    "name": "Events you can trust",
    "path": "Architecture",
    "level": "Senior",
    "line": "Design and review event flows so that a crash, a duplicate, a late reply or a new partition does not corrupt business data.",
    "time": "7 chapters: about 1 h 10 min of reading, 3 h of exercises, 5 h project",
    "full": true,
    "metric": "Events lost, duplicated or applied out of order per month",
    "unit": "",
    "guard": "The 95th percentile delay from commit to consumed event must not get worse",
    "outcomes": [
      "Find the crash point in any save-and-publish flow, and close it with an outbox that keeps order",
      "Write a consumer that stays correct when the same event arrives twice, or arrives late",
      "Choose keys, partition counts, batch sizes and retry rules from numbers instead of habit",
      "Say exactly where a Kafka transaction stops, and design the saga that covers the rest"
    ],
    "project": {
      "t": "Prove one event flow",
      "time": "5 h",
      "why": "Take one real flow in your system, from database change to final effect, and show by test what happens at each crash point. You get a one-page record that a reviewer can check, and usually at least one repair to plan.",
      "steps": [
        "Pick a flow where a lost or repeated event costs money or trust. List each write: database, topic, offset, outside call. Mark which ones commit together.",
        "Between each pair of writes, write what happens if the process dies there: lost, repeated, late or correct. Then test two of them for real, in a test environment, by killing the process at a breakpoint.",
        "Send two copies of one event at the same time, with a delay inside the handler. Then send versions 1, 3, 2. Save the final state of the data as evidence.",
        "Measure time per record at the 99th percentile, and calculate the slowest batch, spare capacity and recovery time after a one-hour stop. Compare the batch with your poll limit.",
        "Choose the one weakness with the highest cost. Write the repair, what it does not solve, and the number you will watch. Review it with a team that consumes your events."
      ],
      "done": [
        "Every pair of writes has a stated crash result, and two were tested by killing the process",
        "The overlapping duplicate test and the late event test have saved output",
        "Recovery time after a one-hour stop is written in minutes, with the calculation",
        "One repair is agreed, with an owner, a date and its remaining weaknesses"
      ],
      "tplName": "event-flow-record.md",
      "tpl": "# Event flow record: <name>\nOwner:            Date:            Reviewed by (consumer team):\n\n## Flow\nEntity and key:                     Rule the key protects:\nTopic, partitions, retention:       Who consumes it:\n\n| # | Write (database, topic, offset, call) | Commits together with | If we die just after it | Tested? |\n|---|---------------------------------------|-----------------------|-------------------------|---------|\n| 1 |                                       |                       | lost / repeated / late / correct | |\n\n## Duplicates and late events\nEvent id is created where:\nGuard: inbox / version / idempotency key\nIds kept for ___ days. Longest possible replay: ___ days.\nResult of two copies at once (paste output):\nResult of versions 1, 3, 2 (paste output):\n\n## Speed\np99 time per record ___ ms x max.poll.records ___ = ___ s     Poll limit ___ s\nCapacity ___ /s - arrival ___ /s = spare ___ /s\nBacklog after 1 h stop ___ / spare = ___ minutes\n\n## Failure rules\nTemporary failure:                  Permanent failure:\nWho owns the dead letters:          Command to replay one record:\n\n## Decision\nWeakness to repair:                 Owner and date:\nWhat the repair does not solve:\nNumber we will watch:\n"
    },
    "lessons": [
      {
        "t": "The outbox that still loses events",
        "min": 11,
        "part": "Publishing"
      },
      {
        "t": "The same event, twice, at the same time",
        "min": 10,
        "part": "Consuming"
      },
      {
        "t": "What adding partitions does to order",
        "min": 9,
        "part": "Consuming"
      },
      {
        "t": "Busy consumers that make no progress",
        "min": 9,
        "part": "Consuming"
      },
      {
        "t": "Your dead letter topic breaks order",
        "min": 11,
        "part": "Failure"
      },
      {
        "t": "The schema check passed and the invoices were wrong",
        "min": 9,
        "part": "Change"
      },
      {
        "t": "Where exactly once ends and sagas begin",
        "min": 10,
        "part": "Across services"
      }
    ],
    "lab": {
      "t": "Review the refund consumer",
      "min": 25
    },
    "qs": 8,
    "src": [
      "content/courses/events.js"
    ]
  },
  {
    "id": "resilience",
    "name": "Services that fail well",
    "path": "Reliability",
    "level": "Senior",
    "line": "You will be able to predict how a service behaves when a dependency slows down, limit the damage, and prove it with a test.",
    "time": "7 chapters: about 1 h 15 min of reading, 3 h of exercises, 4 h project",
    "full": true,
    "metric": "Hours of customer-facing failure per month",
    "unit": "h",
    "guard": "Release frequency and p99 latency on normal days",
    "outcomes": [
      "Set timeouts for a whole call chain from one user deadline",
      "Calculate when retries and queues will keep an outage alive",
      "Choose limits, breakers and fallbacks, and name what each one breaks",
      "Roll out behind a tested kill switch and inject failure on purpose"
    ],
    "project": {
      "t": "Prove that one service recovers",
      "time": "4 hours",
      "why": "You will leave with one number that your team does not have today: how many seconds your service needs to recover after a slowdown, with no restart.",
      "steps": [
        "Choose one endpoint with one important dependency. Draw the call chain and write every timeout, pool size, pool wait and number of attempts on it, with the file where each is set.",
        "Do the arithmetic: capacity, busy connections, longest wait in each queue, and requests per second when every call fails.",
        "Put a fake dependency with a switch in a test environment: 503, slow, no answer, slow body, closed connection. Count requests at the fake.",
        "Run an open-loop load: 5 minutes normal, 10 seconds slow, 5 minutes normal. Record useful answers per second and the time to recover.",
        "Make one change, such as a queue limit or a retry budget. Run the same test again and compare. Then run it once with the change removed."
      ],
      "done": [
        "The map shows every limit, and each number has a file or a setting name next to it",
        "Two runs under the same load show useful answers per second before, during and after the slowdown",
        "The test fails when your change is removed",
        "The report lists what the test could not show, and one open risk with an owner"
      ],
      "tplName": "recovery-report.md",
      "tpl": "# Recovery report: SERVICE / ENDPOINT\n\n## Map\n| Hop | Timeout | Pool size | Longest wait | Attempts | Set in |\n|-----|---------|-----------|--------------|----------|--------|\n|     |         |           |              |          |        |\n\nUser deadline:            ms\nSum of the worst case:    ms\n\n## Arithmetic\n- Capacity (pool size / time per call):\n- Busy on average (rate x time):\n- Requests/s if every call fails (rate x attempts, all layers):\n- Can it be trapped? (is the line above higher than capacity?)\n\n## Belief\nAfter 10 s of a SLOWER dependency at LOAD, useful answers are back above    % within    s, with no restart.\n\n## Runs (same load, same machine)\n| Run | Before | During | After 30 s | After 5 min | Requests/s at the dependency |\n|-----|--------|--------|------------|-------------|------------------------------|\n| Today          | | | | | |\n| With change    | | | | | |\n| Change removed | | | | | |\n\n## Decision\nWhat we changed, and what it costs on a normal day:\n\n## Not shown by this test\n\n## Open risk\nRisk:            Owner:            Date:\n"
    },
    "lessons": [
      {
        "t": "One deadline for the whole chain",
        "min": 11,
        "part": "The call"
      },
      {
        "t": "Retries that keep an outage alive",
        "min": 13,
        "part": "The call"
      },
      {
        "t": "Queues, overload and saying no early",
        "min": 12,
        "part": "The load"
      },
      {
        "t": "Bulkheads, breakers and the harm they do",
        "min": 11,
        "part": "The load"
      },
      {
        "t": "Fallbacks that hide the failure",
        "min": 11,
        "part": "The answer"
      },
      {
        "t": "Flags, canaries and a switch that works",
        "min": 12,
        "part": "The change"
      },
      {
        "t": "Breaking it on purpose",
        "min": 11,
        "part": "The proof"
      }
    ],
    "lab": {
      "t": "Review: the coupon client",
      "min": 25
    },
    "qs": 8,
    "src": [
      "content/courses/resilience.js"
    ]
  },
  {
    "id": "incident",
    "name": "Find the cause at 3 am",
    "path": "Reliability",
    "level": "Senior",
    "line": "You will be able to stop the harm in a production incident, prove the cause with evidence, and leave behind a change that prevents the next one.",
    "time": "7 chapters: about 1 h of reading, 3 h of exercises, 4 h project",
    "full": true,
    "metric": "Hours from alert to service restored",
    "unit": "h",
    "guard": "Pages that wake someone and need no action must not rise.",
    "outcomes": [
      "Run the first ten minutes: one decision maker, harm stopped, evidence saved",
      "Write hypotheses that can fail, and kill them with the cheapest check",
      "Choose between a thread dump, a histogram, a GC log and a flight recording, and say what each one hides",
      "Write a page worth waking for, and a review that changes the system"
    ],
    "project": {
      "t": "Break your own service, and let a colleague find out why",
      "time": "4 h",
      "why": "You learn whether your evidence is good enough only when somebody who does not know the fault tries to use it. Do this in a test environment with artificial data, never in production.",
      "steps": [
        "Choose one service that you own. In a test environment, turn on a continuous flight recording and a GC log. Install a capture script and time it. Run it as the user and in the container image that you use in production.",
        "Prepare one fault behind a switch: a connection that is not returned on an error, a cache without a limit, or a slow method for one large customer. Write the expected chain, seal it, and do not tell your colleague which fault you chose.",
        "Send steady traffic and switch the fault on. Your colleague commands, writes down hypotheses with predictions, and must reduce the harm before looking for the cause. You only observe and write the timeline.",
        "Write the one-page review together. Compare the chain that was found with the sealed one. List each question that the logs, metrics or dumps could not answer.",
        "Finish one action from the two strongest types, then replay the same fault. Attach the numbers from before and after."
      ],
      "done": [
        "The timeline shows when harm was reduced and when the cause was proved, as two separate times",
        "At least three hypotheses have a prediction and a result, and at least two of them are dead",
        "Each link of the chain has a measurement from your own run",
        "A replay of the same fault shows less harm than the first run"
      ],
      "tplName": "INCIDENT.md",
      "tpl": "# Incident: <service>, <date>, times in IST\n\nCommander:            Changes production:            Updates:\n\n## Harm\nWho was hurt, how many, from when until when:\nSLO budget used:\n\n## Actions during the incident (one at a time)\n| Time | Action | Expected result by | Real result | Undone? |\n|---|---|---|---|---|\n\n## Hypotheses\n| Mechanism | If true, we must see | Cheapest check | Result: dead / weak / alive |\n|---|---|---|---|\n\n## Evidence saved\nThread dumps (3) / top -H / JFR / GC log / request log query:\n\n## Chain (a number on each link)\nTrigger -> defect -> condition -> shared limit -> harm\n\n## What slowed us down\nInclude the wrong turns and what we could see at that moment.\n\n## Actions (three at most)\n| Action | Type: limits harm / fails before production / shortens | Owner | Date | Proof |\n|---|---|---|---|---|\n\nReplay result, before and after:"
    },
    "lessons": [
      {
        "t": "The first ten minutes",
        "min": 18,
        "part": "Respond"
      },
      {
        "t": "Hypotheses that can die",
        "min": 17,
        "part": "Think"
      },
      {
        "t": "Signals that answer questions",
        "min": 18,
        "part": "Think"
      },
      {
        "t": "What the JVM can show, and what it hides",
        "min": 25,
        "part": "Look inside"
      },
      {
        "t": "One investigation, from alert to cause",
        "min": 25,
        "part": "Look inside"
      },
      {
        "t": "Alerts worth waking for",
        "min": 18,
        "part": "Improve"
      },
      {
        "t": "A review that changes something",
        "min": 17,
        "part": "Improve"
      }
    ],
    "lab": {
      "t": "Review the endpoint that will page you",
      "min": 25
    },
    "qs": 8,
    "src": [
      "content/courses/incident.js"
    ]
  },
  {
    "id": "security",
    "name": "Secure APIs for Java teams",
    "path": "Security",
    "level": "Everyone",
    "line": "Spot an access, input or token weakness in a pull request, fix it, and add the test that keeps it fixed.",
    "time": "7 chapters: about 1 h 15 min of reading, 3 h of exercises, 4 h project",
    "full": true,
    "metric": "Endpoints without a cross-user test",
    "unit": "",
    "guard": "Median time from opening a pull request to merging it",
    "outcomes": [
      "Find the endpoint that checks who you are but not what you may touch",
      "Replace unsafe binding, query and URL code with a version you can defend",
      "Decide what a token must prove, and how long a stolen one stays useful",
      "Write regression tests that fail on the old code and pass on the fix"
    ],
    "project": {
      "t": "Close the cross-user gap in one real service",
      "time": "About 4 hours",
      "why": "One service with a caller matrix gives your team a pattern to copy, and a number to report.",
      "steps": [
        "With the owner's agreement, choose one service. List every endpoint that takes an id, and mark those with no cross-user test",
        "Pick the three endpoints with the most sensitive data. Write the caller matrix for each, using test data only",
        "Run the tests against the current code. Report any real gap privately to the service owner before you discuss it widely",
        "Fix the rule in the lookup, and compare the exact response fields in the same test",
        "Ask a colleague to remove one check on a branch and confirm that a test fails. Then count the endpoints again"
      ],
      "done": [
        "Three endpoints have tests for allowed and refused callers",
        "Each refusal test was seen to fail when the check was removed",
        "The remaining endpoints are listed with an owner",
        "The number of endpoints without a cross-user test is recorded before and after"
      ],
      "tplName": "access-review.md",
      "tpl": "# Access review\n\nService:                         Owner:\nDate:                            Reviewer:\n\nEndpoints that take an id:            Without a cross-user test (before):\n\n## Endpoint\nMethod and route:\nData it returns or changes:\nRule in one sentence (who may do what to which record):\nLine that enforces it:\n\n| Caller                         | Expected | Old code | New code |\n|--------------------------------|----------|----------|----------|\n| Owner                          | 200      |          |          |\n| Other user, same tenant        | 404      |          |          |\n| Support, same tenant           |          |          |          |\n| Support, other tenant          | 404      |          |          |\n| Unknown id                     | 404      |          |          |\n\nResponse fields (exact list):\nFields a client may change:\nTest fails when the check is removed (yes or no, checked by):\n\n## After\nWithout a cross-user test (after):\nStill open, with owner and date:\nKnown weaknesses that remain:\n"
    },
    "lessons": [
      {
        "t": "Logged in is not the same as allowed",
        "min": 13,
        "part": "Access"
      },
      {
        "t": "The field nobody meant to accept",
        "min": 10,
        "part": "Access"
      },
      {
        "t": "Injection where bind variables stop",
        "min": 11,
        "part": "Input"
      },
      {
        "t": "When your server fetches their URL",
        "min": 11,
        "part": "Input"
      },
      {
        "t": "A valid signature is only the first question",
        "min": 11,
        "part": "Identity"
      },
      {
        "t": "What your logs give away",
        "min": 10,
        "part": "Operations"
      },
      {
        "t": "The code you ship but did not write",
        "min": 10,
        "part": "Operations"
      }
    ],
    "lab": {
      "t": "Review the invoice controller",
      "min": 25
    },
    "qs": 8,
    "src": [
      "content/courses/security.js"
    ]
  }
];
const MORE_CASES = [
  {
    "t": "A tool that fetches pages from your own shop",
    "ctx": "The agent answers product questions. It reads customer messages and can see the phone number and address of the customer. This tool lets it read product pages. The team says that it is safe, because only shop.example is allowed.",
    "ch": 5,
    "ai": true,
    "code": "String fetchPage(String url) throws Exception {\n    if (!url.startsWith(\"https://shop.example\")) {\n        throw new BadArgs(\"only pages on shop.example are allowed\");\n    }\n    HttpRequest req = HttpRequest.newBuilder(URI.create(url))\n        .timeout(Duration.ofSeconds(3)).GET().build();\n    return http.send(req, BodyHandlers.ofString()).body();\n}",
    "o": [
      "Approve. The address is limited to the shop, and GET changes nothing",
      "Approve, but add a size limit so that long pages cost less",
      "Block. The prefix check accepts hosts of an attacker",
      "Block. The timeout is too short for product pages at busy times"
    ],
    "a": 2,
    "why": "We ran the check. \"https://shop.example.evil.test/a?d=1\" passes startsWith, and so does \"https://shop.example@evil.test/a\". The real hosts are shop.example.evil.test and evil.test. A fooled model can put the phone number in the address, and a GET is enough to send it out. A size limit is a good idea, but it does not close this hole.",
    "fix": "String readProduct(String productId) throws Exception {\n    if (productId == null || !productId.matches(\"[0-9]{1,9}\")) {\n        throw new BadArgs(\"product_id must be 1 to 9 digits\");\n    }\n    URI uri = URI.create(\"https://shop.example/products/\" + productId);\n    HttpRequest req = HttpRequest.newBuilder(uri)\n        .timeout(Duration.ofSeconds(3)).GET().build();\n    return http.send(req, BodyHandlers.ofString()).body();\n}\n// Build http with Redirect.NEVER. Limit the response size as well.",
    "rule": "Let the model choose an id, not an address.",
    "ask": "If the model were controlled by an attacker, which hosts could this tool reach?",
    "nr": false,
    "co": "agents"
  },
  {
    "t": "Three tries inside a tool",
    "ctx": "The tool reads an order from an internal service with GET /orders/{id}. The session comes from the login. The service answers in 80 ms on a normal day. The HTTP client does no retries of its own. The deadline is the end of the whole agent run, and each run has its own virtual thread on JDK 21.",
    "ch": 4,
    "ai": false,
    "code": "String getOrder(Session s, String orderId, Instant deadline) throws InterruptedException {\n    for (int attempt = 1; attempt <= 3; attempt++) {\n        Duration left = Duration.between(Instant.now(), deadline);\n        if (left.toMillis() < 300) break;\n        try {\n            Duration t = left.compareTo(Duration.ofSeconds(2)) < 0 ? left : Duration.ofSeconds(2);\n            Order o = orders.findFor(s.customerId(), orderId, t);\n            return \"status \" + o.status() + \", paid \" + o.paidPaise() + \", placed \" + o.placedOn();\n        } catch (ApiTimeout e) {\n            Thread.sleep(100L * attempt);\n        }\n    }\n    return \"ERROR order service did not answer. The order was not read.\";\n}",
    "o": [
      "Block. A retry without an idempotency key can act twice",
      "Block. Thread.sleep holds an operating system thread for each run",
      "Block. The error text should be an exception that ends the run",
      "Approve. It only reads, and the deadline limits the tries"
    ],
    "a": 3,
    "why": "Reading twice changes nothing, so no key is needed. There are at most three tries in one layer, each one is cut to the time that is left, and a sleeping virtual thread does not hold an operating system thread. The model gets a clear and true message, and it can tell the customer. We ran this method with a stub: two timeouts and then a reply gave the order, and three timeouts gave the error text.",
    "fix": "",
    "rule": "Judge a retry by its effect. A read that is limited by the deadline is fine.",
    "ask": "What changes in the world if this call runs three times?",
    "nr": false,
    "co": "agents"
  },
  {
    "t": "Approval for large refunds",
    "ctx": "Refunds above Rs 5,000 need a manager. The run stops while it waits. After the approval, the agent continues with the full conversation, and the model asks for the refund again. The code below then runs.",
    "ch": 7,
    "ai": true,
    "code": "String refundOrder(Session s, String ticketId, ToolCall call) {\n    long paise = whole(call.args(), \"amount_paise\", 1, 10_000_000);\n    Order order = orders.findFor(s.customerId(), id(call.args(), \"order_id\"));\n    if (paise > 500_000 && !approvals.isApproved(ticketId)) {\n        approvals.request(ticketId, call.args());\n        return \"WAITING for a manager\";\n    }\n    String key = ticketId + \"/refund/\" + order.id();\n    return refunds.refund(key, order.id(), paise);\n}",
    "o": [
      "Block. The approval covers the ticket, not this order and amount",
      "Block. The key must contain the amount, or refunds will collide",
      "Approve. Large refunds wait, and the stable key prevents a repeat",
      "Approve. The order is checked against the customer of the session"
    ],
    "a": 0,
    "why": "After one approval, isApproved(ticketId) is true for every order and every amount in this ticket. The manager may have seen Rs 5,200, and the model may now ask for Rs 52,000. The stable key does not help, because no refund was sent before the approval. The owner check is right, but it answers a different question.",
    "fix": "if (paise > 500_000) {\n    // the fingerprint covers run, tool and all arguments\n    if (!approvals.useOnce(fingerprint(runId, call), clock.instant())) {\n        approvals.request(runId, call);\n        return \"WAITING for a manager\";\n    }\n}\n// After approval, run the saved call. Don't ask the model again.\n// Check again that the amount can still be refunded.",
    "rule": "An approval names one exact action, once.",
    "ask": "If the model changes the amount after the approval, which line stops it?",
    "nr": true,
    "co": "agents"
  },
  {
    "t": "A key without the amount",
    "ctx": "The team builds the idempotency key from ticket, action and order line. A reviewer objects: \"The amount is missing, so a second refund with another amount will be lost.\" The rule of the business is one refund per line per ticket. A different amount needs a new ticket. The refund service compares the request with the first one for the same key, returns an error if they differ, and never deletes keys. It also refuses a refund if the total for the line, over all tickets, would pass the amount paid. A timeout ends the run and opens a task for a person.",
    "ch": 4,
    "ai": false,
    "code": "String refundLine(Ticket ticket, String lineId, long paise) {\n    OrderLine line = orders.lineFor(ticket.customerId(), lineId);\n    if (paise < 1 || paise > line.paidPaise()) {\n        throw new BadArgs(\"amount must be from 1 to \" + line.paidPaise() + \" paise\");\n    }\n    String key = ticket.id() + \"/refund_line/\" + line.id();\n    try {\n        return refunds.refund(key, line.id(), paise);\n    } catch (KeyUsedForOtherRequest e) {\n        throw new BadArgs(\"this line already has a refund in this ticket\");\n    }\n}",
    "o": [
      "Block. Add the amount, so that each different refund gets its own key",
      "Approve. A changed amount is refused, as the business rule asks",
      "Block. Use a random UUID, because readable keys can be guessed",
      "Block. Keep the key in memory, so that a restart does not lose it"
    ],
    "a": 1,
    "why": "If the amount were in the key, a model that asks for Rs 499 and later for Rs 200 would cause two refunds. Without it, the second request meets the old key and is refused, and the model gets a clear reason. A random UUID would break the protection after a restart. The key is built again from saved values, so there is nothing to keep in memory. If the rule allowed several refunds per line, the answer would be different.",
    "fix": "",
    "rule": "The key says what the action is for. The request says how it is done.",
    "ask": "Which value in this key could be different when the same work starts again?",
    "nr": true,
    "co": "agents"
  },
  {
    "t": "Faster partner checks",
    "ch": 5,
    "ctx": "A credit check service runs as one instance on JDK 25 and handles 150 checks a second at peak. The contract with the credit bureau allows 20 calls at the same time and blocks the API key for an hour when you pass it. A call takes about 100 ms, and 2 s on bad days. The PR title is \"Move to virtual threads\".",
    "code": "\n- private final ExecutorService calls = Executors.newFixedThreadPool(20);\n+ private final ExecutorService calls = Executors.newVirtualThreadPerTaskExecutor();\n\n  Future<Score> check(String pan) {\n      return calls.submit(() -> bureau.score(pan));\n  }",
    "o": [
      "Approve. Calls that wait are what virtual threads are for",
      "Block. The HTTP client will pin the carrier threads",
      "Block. Virtual threads must be reused from a pool",
      "Block. The limit of 20 calls to the bureau at once is gone"
    ],
    "a": 3,
    "ai": 0,
    "why": "The pool of 20 was also the limit for the partner. On a normal day you need about 150 × 0.1 = 15 calls at once, so the change looks fine in a test. On a bad day it is 150 × 2 = 300, and the key is blocked for an hour. Pinning is not the issue on JDK 25, and virtual threads are not meant to be pooled.",
    "fix": "\nprivate final Semaphore bureauLimit = new Semaphore(20);\n\nFuture<Score> check(String pan) {\n    return calls.submit(() -> {\n        if (!bureauLimit.tryAcquire(1, TimeUnit.SECONDS)) throw new BureauBusy();\n        try { return bureau.score(pan); }\n        finally { bureauLimit.release(); }\n    });\n}   // the limit is for one instance: with 4 instances use 5 permits each",
    "rule": "Before you replace a thread pool, find out what it was limiting. Put that limit back in a form you can see.",
    "ask": "Which of our partners is protected today only by a thread pool size?",
    "nr": false,
    "co": "threads"
  },
  {
    "t": "The import that runs on its own reader",
    "ch": 4,
    "ctx": "A nightly job on one instance, JDK 21. It reads a file of 20,00,000 lines with one thread. Nothing else uses this pool. Rows do not depend on each other. importRow catches its own errors and writes them to a table. It skips a row that is already imported, so the job can run again after a crash. Memory is 1 GB, and the job has two hours, of which it needs one.",
    "code": "\nvar pool = new ThreadPoolExecutor(8, 8, 0, TimeUnit.SECONDS,\n    new ArrayBlockingQueue<>(100),\n    new ThreadPoolExecutor.CallerRunsPolicy());\n\ntry (pool; var lines = Files.lines(file)) {\n    lines.forEach(line -> pool.execute(() -> importRow(line)));\n}",
    "o": [
      "Block. A queue of 100 will reject most of the 20 lakh rows",
      "Approve. A full queue slows the reader, which is the goal",
      "Block. The reader must never do the work of the pool",
      "Block. The job can end while rows are still in the queue"
    ],
    "a": 1,
    "ai": 0,
    "why": "When the queue is full, the reader imports a row itself, so it stops reading for a moment. Memory stays small and no row is lost. Closing the pool waits for the tasks (ExecutorService can be closed since JDK 19). We ran this shape with 5,000 rows: all were imported and the queue never passed 100.",
    "fix": "",
    "rule": "CallerRunsPolicy is a good brake when the caller is a batch reader. It is a bad one when the caller must stay quick.",
    "ask": "Where do we load a whole file into a queue without a limit?",
    "nr": false,
    "co": "threads"
  },
  {
    "t": "Exchange rates without a lock",
    "ch": 2,
    "ctx": "A price service with 6 instances. Rates are refreshed once a minute by one scheduled thread. If a refresh fails, the scheduler logs it and runs again a minute later, and an alert fires after 5 minutes. The business accepts small differences between instances. If the alert fires, old rates stay in use until the on-call person decides, and the business has agreed to that.",
    "code": "\nprivate volatile Map<String, BigDecimal> rates = Map.of();\n\n@Scheduled(fixedDelay = 60_000)\nvoid refresh() { rates = Map.copyOf(bank.fetchAll()); }\n\nBigDecimal convert(BigDecimal amount, String from, String to) {\n    var r = rates;\n    if (!r.containsKey(from) || !r.containsKey(to)) throw new RateMissing(from, to);\n    return amount.multiply(r.get(from)).divide(r.get(to), 2, RoundingMode.HALF_EVEN);\n}",
    "o": [
      "Block. The map must be a ConcurrentHashMap to be read safely",
      "Block. containsKey followed by get is a check-then-act race",
      "Approve. Each call works on one map that never changes",
      "Block. refresh and convert need the same lock"
    ],
    "a": 2,
    "ai": 1,
    "why": "The map is built first, cannot be changed, and is published by one volatile write. convert reads the field once, so both rates come from the same refresh. containsKey and get look like a race, but nobody can change this map between the two calls. During start-up the map is empty and callers get a clear error, which is better than a wrong price.",
    "fix": "",
    "rule": "An unchangeable object behind one volatile field, with one writer and one read per operation, needs no lock.",
    "ask": "Do we have a method that reads the same volatile field twice?",
    "nr": false,
    "co": "threads"
  },
  {
    "t": "Reports in parallel",
    "ch": 7,
    "ctx": "A finance service on JDK 21, one instance. Each report has 5 sections. The AI-written PR loads the sections in parallel. The author tested one report: 6 s became 1.5 s. On the first of the month a reminder goes out at 9:00, and about 30 managers open a report within the same 5 seconds. All submits use the pool shown.",
    "code": "\nprivate final ExecutorService pool = Executors.newFixedThreadPool(8);\n\nFuture<Report> build(long id) {\n    return pool.submit(() -> {\n        List<Future<Section>> parts = new ArrayList<>();\n        for (Part p : Part.values()) parts.add(pool.submit(() -> load(id, p)));\n        List<Section> done = new ArrayList<>();\n        for (Future<Section> f : parts) done.add(f.get());\n        return new Report(done);\n    });\n}",
    "o": [
      "Block. Eight reports at once can wait for ever for sections",
      "Approve. A pool of 8 has enough room for 5 sections",
      "Block. ArrayList is not safe when sections load in parallel",
      "Block. f.get() hides an exception from a failed section"
    ],
    "a": 0,
    "ai": 2,
    "why": "If 8 reports start together, all 8 threads wait in f.get(), and their sections sit in the queue behind them. Nothing can run. We tried this shape: 1 report finished, and 0 of 8 did when they started together. The list is used by one thread only, so it is safe. get() throws when a section fails, so nothing is hidden.",
    "fix": "\nprivate final ExecutorService reports = Executors.newFixedThreadPool(8);\nprivate final ExecutorService sections = Executors.newFixedThreadPool(16);\n// build() runs on reports and submits its parts to sections, which never waits for either pool.\n// Also give both queues a limit and get() a timeout.",
    "rule": "A task must not wait for another task in the same limited pool.",
    "ask": "Which of our pools submit work to themselves?",
    "nr": false,
    "co": "threads"
  },
  {
    "t": "Add a column at noon",
    "ch": 4,
    "ctx": "PostgreSQL 16. orders has 90 million rows and serves all checkouts. The file runs as one transaction at 12:00. If it fails, the pipeline runs it again after 30 seconds, up to 5 times. The new code that uses the column goes live after the migration. Old code uses explicit column lists.",
    "code": "SET LOCAL lock_timeout = '2s';\nALTER TABLE orders\n  ADD COLUMN channel text NOT NULL DEFAULT 'WEB';",
    "o": [
      "Block. NOT NULL makes PostgreSQL scan all 90 million rows under an exclusive lock.",
      "Block. The default is written to 90 million rows, so do it in batches at night.",
      "Approve. The change is metadata only, and a blocked attempt gives up after 2 s.",
      "Approve. ADD COLUMN takes a weak lock, so reads never have to wait for this."
    ],
    "a": 2,
    "ai": "Assistant review: \"Risky. Adding a NOT NULL column with a default rewrites the full table. Use a nullable column and a backfill.\"",
    "why": "The default is a constant, so PostgreSQL stores it once in the catalog. On 1.5 million rows this took 3 ms. The lock is the strongest one, so lock_timeout and the retry are needed, and both are here. The last option has the right decision for a wrong reason.",
    "fix": "",
    "rule": "A constant default is cheap. A volatile default rewrites the table.",
    "ask": "What would change your answer if the default was gen_random_uuid()?",
    "nr": false,
    "co": "postgres"
  },
  {
    "t": "Loyalty points",
    "ch": 5,
    "ctx": "Spring service with 6 pods on PostgreSQL 16, default isolation. A customer can earn points from an order and from a partner event at the same time. The entity has no version field. Support reports that points are sometimes missing.",
    "code": "@Transactional\npublic void addPoints(long customerId, int points) {\n    Account a = accounts.findById(customerId).orElseThrow();\n    a.setPoints(a.getPoints() + points);\n    accounts.save(a);\n}",
    "o": [
      "Approve. @Transactional makes the read and the write one atomic unit of work.",
      "Block. Two calls can read the same value, and the second write removes the first.",
      "Approve. The row lock from the UPDATE makes the second transaction wait for it.",
      "Block. The method must be synchronized so that only one thread adds the points."
    ],
    "a": 1,
    "ai": "Assistant review: \"Looks good. The method is transactional and handles a missing account.\"",
    "why": "Both transactions can read 100 before either writes. The second UPDATE does wait for the row lock, but then it writes its old calculated value. In our test, 8,000 such transactions kept only 1,199 changes. A synchronized method works in one JVM, and there are 6 pods.",
    "fix": "@Modifying\n@Query(\"update Account a set a.points = a.points + :p where a.id = :id\")\nint addPoints(@Param(\"id\") long id, @Param(\"p\") int p);\n// Check that the result is 1. Not run here: it needs your own Spring project.",
    "rule": "Never write a value that you calculated from an unprotected read.",
    "ask": "How would you find the customers who already lost points?",
    "nr": false,
    "co": "postgres"
  },
  {
    "t": "AI rewrites the daily report",
    "ch": 2,
    "ctx": "PostgreSQL 16. payments has 60 million rows and an index on (created_at). All sessions use the time zone Asia/Kolkata. The report counts the payments of one business day in India. The old filter was: date(created_at) = date '2025-11-10'. India has no daylight saving time.",
    "code": "SELECT count(*), sum(amount_paise)\nFROM payments\nWHERE created_at >= timestamptz '2025-11-10 00:00+05:30'\n  AND created_at <  timestamptz '2025-11-11 00:00+05:30';",
    "o": [
      "Block. The upper limit must be <= so that midnight of the next day is included.",
      "Block. The offset +05:30 in the text changes the result, because the column is UTC.",
      "Block. Keep the old filter and add an expression index on date(created_at) for it.",
      "Approve. Same rows as before, and now the index on created_at gives a range."
    ],
    "a": 3,
    "ai": "Assistant review: \"I replaced the function on the column with a half-open range. The result is the same and the index can be used.\"",
    "why": "The range covers exactly one day in the session time zone, so the rows are the same. In our test both forms counted 4,320 rows, with 16 pages instead of 4,103. An index on date(created_at) is not even possible for timestamptz, because the result depends on the session time zone.",
    "fix": "",
    "rule": "Keep the column free of functions. Put the calculation on the constant side.",
    "ask": "Which day would you get if a session used UTC with the old filter?",
    "nr": false,
    "co": "postgres"
  },
  {
    "t": "Raise the pool",
    "ch": 7,
    "ctx": "The service has 15 pods. The database has 8 cores, 22% CPU, and max_connections = 300. At peak, requests wait for a connection. A trace shows that a request holds its connection for 900 ms. In this time SQL takes 12 ms, and a call to an external KYC service takes about 850 ms, inside the same @Transactional method.",
    "code": "spring:\n  datasource:\n    hikari:\n      maximum-pool-size: 40   # was 10\n      connection-timeout: 5000",
    "o": [
      "Block. Move the KYC call out of the transaction. 15 × 40 is also above the limit.",
      "Approve. CPU is at 22%, so the database can easily do the work of 600 connections.",
      "Block. Set the pool to 20 and not 40, because 15 × 20 is exactly the server limit.",
      "Approve. Requests wait for a connection, and this change gives them four times more."
    ],
    "a": 0,
    "ai": "Assistant review: \"The database has spare CPU, so a larger pool is a safe way to remove the waiting time.\"",
    "why": "The connection is idle for most of the 900 ms. When KYC becomes slower, any pool fills again. 600 possible connections also break the limit of 300 for all users of this database. Without the call in the transaction, the hold time falls to tens of milliseconds.",
    "fix": "KycResult kyc = kycClient.check(request);   // no transaction, no connection\ntransactions.executeWithoutResult(tx -> saveResult(request.id(), kyc));\n// Sketch, not run. Decide what happens if the save fails after a KYC success.",
    "rule": "Do not hold a connection while you wait for another service.",
    "ask": "What must be true for the KYC call to be safe if it runs twice?",
    "nr": false,
    "co": "postgres"
  },
  {
    "t": "The outbox gap repair",
    "ch": 1,
    "ai": true,
    "ctx": "The relay lost an event last week, because a lower id committed late. This change is the repair. The relay keeps only the last id. PostgreSQL 16, many writers at the same time, and some transactions run for 30 seconds. The author tested it with two transactions.",
    "code": "-- outbox(id identity, tx xid8 default pg_current_xact_id(), msg_key, payload)\nSELECT id, msg_key, payload\n  FROM outbox\n WHERE id > :last_id\n   AND tx < pg_snapshot_xmin(pg_current_snapshot())\n ORDER BY id\n LIMIT 100;\n-- then: UPDATE relay_state SET last_id = <highest id in the batch>;",
    "o": [
      "Approve. Rows from open transactions are hidden, so the cursor can't pass them.",
      "Approve. It is correct, but add an index on tx before the table becomes large.",
      "Block. A lower id with a higher tx can still be hidden, and is then skipped.",
      "Block. The snapshot functions return 32-bit values that will wrap around."
    ],
    "a": 2,
    "why": "Ids and transaction ids are given at different moments, so they can be in opposite order. In our PostgreSQL test, id 2 (tx 821) was sent while id 1 (tx 824) was held back by an unrelated open transaction. The cursor moved to 2 and id 1 was never read. The author's test had two transactions, and the failure needs three. The xid8 type is 64-bit and does not wrap.",
    "fix": "-- mark rows, so a late row is late and not lost. Run one relay.\n-- before the switch, set sent_at on rows that were already sent\nSELECT id, msg_key, payload FROM outbox\n WHERE sent_at IS NULL ORDER BY id LIMIT 100;\n-- after every acknowledgement:\nUPDATE outbox SET sent_at = now() WHERE id = ANY(:ids);",
    "rule": "A cursor is safe only if no row can appear behind it later.",
    "ask": "Can a row with a lower id be hidden while a higher one is visible?",
    "nr": false,
    "co": "events"
  },
  {
    "t": "More partitions for page views",
    "ch": 3,
    "ai": false,
    "ctx": "Lag is growing on page-views. Producers send no key. The only consumer group inserts raw rows with a unique event id and ON CONFLICT DO NOTHING, and a nightly job counts them by the time in the event. The group uses auto.offset.reset=earliest. Consumers will go from 6 to 12 pods in the same change, and the database has been load tested at double the rate.",
    "code": "kafka-topics.sh --bootstrap-server $KAFKA --alter \\\n  --topic page-views --partitions 12\n\n# deployment.yaml\nreplicas: 12        # was 6\n# consumer.properties (no change)\nauto.offset.reset=earliest",
    "o": [
      "Approve. No key and no order rule, so nothing depends on the partition.",
      "Block. Half of the keys will move, and events will be read out of order.",
      "Block. Drain the lag to zero first, then add the partitions.",
      "Block. Existing records must be spread over the new partitions first."
    ],
    "a": 0,
    "why": "Adding partitions is risky when order for a key matters. Here there is no key, each row is independent, and the count uses the event time. Duplicates are handled by the unique id. With earliest, records written to a new partition before the group finds it are still read. The old backlog stays in 6 partitions, so it drains more slowly than the pod count suggests, but that is not a reason to block.",
    "fix": "",
    "rule": "Block a partition change for an order rule you can name, not from habit.",
    "ask": "Which two events must never swap?",
    "nr": false,
    "co": "events"
  },
  {
    "t": "A consumer without Kafka transactions",
    "ch": 2,
    "ai": false,
    "ctx": "This consumer adds loyalty points. The method is called from another Spring bean, so the transaction works. The listener commits the offset only after the method returns, and an exception stops the batch and causes a retry. inbox has the primary key (consumer, event_id). Rows are kept for 60 days and topic retention is 14 days. The producer checks that the account exists and that points is never null, and accounts are never deleted. A reviewer asks for \"real exactly once\" with transactional.id.",
    "code": "@Transactional\npublic void on(PointsEarned e) {\n  int fresh = jdbc.update(\"\"\"\n      INSERT INTO inbox(consumer, event_id) VALUES ('points', ?)\n      ON CONFLICT DO NOTHING\"\"\", e.eventId());\n  if (fresh == 0) return;\n  jdbc.update(\"UPDATE account SET points = points + ? WHERE id = ?\",\n      e.points(), e.accountId());\n}",
    "o": [
      "Block. Without a Kafka transaction, a crash can add the points twice.",
      "Approve. The claim and the points commit together, and repeats do nothing.",
      "Block. Two copies at once can both see zero rows and both add points.",
      "Block. The inbox row must be written after the points, not before."
    ],
    "a": 1,
    "why": "The inbox row and the points are in one database transaction, so both happen or neither does. A second copy waits on the primary key and then gets zero rows. If the offset commit is lost, the event returns and is skipped. A Kafka transaction would not include the database, so it adds nothing here. Ids are kept for longer than the topic keeps events.",
    "fix": "",
    "rule": "For a database effect, the guard belongs in the database transaction.",
    "ask": "Do the duplicate check and the effect commit together?",
    "nr": false,
    "co": "events"
  },
  {
    "t": "Exactly once payouts",
    "ch": 7,
    "ai": true,
    "ctx": "A payout service reads payout-requests, calls a payment partner and writes payout-results. The partner supports an idempotency key, but the client below does not send one. 4 instances, about 20,000 payouts a day. Deployments happen during the day and restart pods. The description says: \"Exactly once is on, so payouts can't be repeated.\"",
    "code": "producer.beginTransaction();\nfor (ConsumerRecord<String, Payout> r : records) {\n  Result res = partner.pay(r.value().account(), r.value().amountPaise());\n  producer.send(new ProducerRecord<>(\"payout-results\", r.key(), res));\n}\nproducer.sendOffsetsToTransaction(nextOffsets(records), consumer.groupMetadata());\nproducer.commitTransaction();",
    "o": [
      "Approve. Offsets and results commit together, so a payout is never repeated.",
      "Block. The result must be sent before the partner is called.",
      "Block. Offsets must be committed with commitSync() after the transaction.",
      "Block. A restart after pay() aborts the transaction, and the partner is then called again."
    ],
    "a": 3,
    "why": "The transaction covers payout-results and the offsets. It does not cover the partner. If a pod stops after some calls to pay() and before the commit, Kafka discards the results and the offsets, and the next instance reads the same records and pays them again. A separate commitSync() would break the part that is correct now.",
    "fix": "// the same event always sends the same key\nResult res = partner.pay(r.value().account(), r.value().amountPaise(),\n    r.value().eventId());",
    "rule": "Exactly once ends at the last thing Kafka writes.",
    "ask": "What happens outside Kafka if this transaction is aborted?",
    "nr": false,
    "co": "events"
  },
  {
    "t": "One more retry, just in case",
    "ch": 2,
    "ctx": "Stock is a read-only service with capacity for 2,000 requests per second. At peak, 500 user requests per second need it. The API gateway already makes up to 3 attempts, and so does the order service that contains this code. The pull request adds the loop below.",
    "code": "\nStock stock(String sku) throws IOException, InterruptedException {\n    for (int i = 1; ; i++) {\n        try {\n            return stockClient.get(sku);           // 200 ms timeout for each attempt\n        } catch (IOException e) {\n            if (i == 3) throw e;\n            Thread.sleep(ThreadLocalRandom.current().nextLong(100L << i));\n        }\n    }\n}",
    "o": [
      "Approve. Reads are safe to repeat, and full jitter spreads the load",
      "Block. The random pause can be zero, so it needs a minimum value",
      "Block. With the retries above it, one user can cause 27 stock calls",
      "Block. Thread.sleep in a request thread must become a scheduled task"
    ],
    "a": 2,
    "ai": 0,
    "why": "Three layers with three attempts give 3 x 3 x 3 = 27. If stock is down at peak, up to 13,500 requests per second want to reach a service that can do 2,000. Stock cannot recover. Repeating a read is safe for the data, but not for the load. A pause near zero is normal with full jitter, and sleeping is not the main cost here.",
    "fix": "\nStock stock(String sku) throws IOException, InterruptedException {\n    return stockClient.get(sku);     // one attempt here; only the gateway repeats, with a 10% budget\n}",
    "rule": "Before you add a retry, multiply the attempts of every layer. Only one layer should repeat a call.",
    "ask": "Which of our calls has the most retry layers, counting the libraries?",
    "nr": false,
    "co": "resilience"
  },
  {
    "t": "The door that returns 503",
    "ch": 3,
    "ctx": "A Java 21 service handles each request in a virtual thread. The pool has 8 database connections, and a query holds one for about 50 ms. Callers give up after 500 ms and retry a 503 only within a 10% budget. The filter runs before the body is read, and requests are handled synchronously. Health checks use another port.",
    "code": "\nprivate final Semaphore admitted = new Semaphore(24);   // 8 working, 16 waiting\n\npublic void doFilter(ServletRequest q, ServletResponse s, FilterChain next)\n        throws IOException, ServletException {\n    if (!admitted.tryAcquire()) {\n        rejected.increment();\n        ((HttpServletResponse) s).setStatus(503);\n        return;\n    }\n    try { next.doFilter(q, s); }\n    finally { admitted.release(); }\n}",
    "o": [
      "Approve. The wait stays near 100 ms, and the rest fail quickly",
      "Block. It should wait for a permit, so that fewer users see errors",
      "Block. Virtual threads are cheap, so a limit only wastes capacity",
      "Block. A semaphore cannot be shared safely by virtual threads"
    ],
    "a": 0,
    "ai": 2,
    "why": "Eight connections at 50 ms serve 160 requests per second. Sixteen waiting requests need about 100 ms, well below the 500 ms limit. Virtual threads are cheap, but connections are not. An open wait would build the long queue that this filter prevents. All requests here are handled synchronously, so finally is the right place to release.",
    "fix": "",
    "rule": "A limit near the front door is good code when its number comes from capacity and accepted wait.",
    "ask": "What limits the number of waiting requests in our services today?",
    "nr": false,
    "co": "resilience"
  },
  {
    "t": "The permission check that never fails",
    "ch": 5,
    "ctx": "A hospital portal asks a policy service whether a user may open a patient file. The policy service had two short outages last month, and support received 300 calls. The team wants fewer calls. The alert fires when more than 5% of checks fail.",
    "code": "\nboolean mayOpen(String userId, String fileId) {\n    try {\n        return policyClient.allowed(userId, fileId);\n    } catch (PolicyTimeoutException e) {\n        metrics.counter(\"policy.timeout\").increment();\n        log.warn(\"policy service timeout, allowing {}\", userId);\n        return true;\n    }\n}",
    "o": [
      "Approve. Outages are short, and every allowed access is logged",
      "Block. It must refuse access when the answer is unknown",
      "Block. The log line should also contain the id of the file",
      "Block. It should retry three times before it allows access"
    ],
    "a": 1,
    "ai": 3,
    "why": "During an outage, every logged-in user can open every patient file. A privacy leak cannot be undone, and an attacker could cause the timeout on purpose. Retries only delay the same wrong answer. The file id in the log would help an investigation, but it would not prevent the leak. If doctors need access in an emergency, build a separate emergency access with a reason, an audit and a review.",
    "fix": "\n    } catch (PolicyTimeoutException e) {\n        metrics.counter(\"policy.unavailable\").increment();\n        throw new AccessCheckUnavailable(e);     // shown as \"try again\", never as \"allowed\"\n    }",
    "rule": "If a check protects data, \"I don't know\" means no. Improve the check, not the exception.",
    "ask": "Which of our security checks answer yes when they fail?",
    "nr": false,
    "co": "resilience"
  },
  {
    "t": "Five percent of the customers",
    "ch": 6,
    "ctx": "A new price calculation goes live behind a flag. Both versions only read data. The flags object reads values from memory. A background job loads them every 5 seconds, keeps the last values on failure, and alerts when they are older than 60 seconds. Before the first load, unknown flags are 0%. The team used the switch in production yesterday.",
    "code": "\nPrice price(Cart cart, String userId) {\n    int percent = flags.percent(\"price-engine-2026-01\");        // in memory, 0 to 100\n    var crc = new CRC32();\n    crc.update((\"price-engine-2026-01:\" + userId).getBytes(StandardCharsets.UTF_8));\n    boolean fresh = crc.getValue() % 100 < percent;\n    Price p = fresh ? newEngine.price(cart) : oldEngine.price(cart);\n    metrics.counter(\"price.served\", \"engine\", fresh ? \"new\" : \"old\").increment();\n    return p;\n}",
    "o": [
      "Block. If the new engine throws, it must fall back to the old one",
      "Block. CRC32 is not a secure hash, so users can choose their group",
      "Block. Reading the flag from memory can delay a stop by five seconds",
      "Approve. Each user stays in one group, and the switch is proven"
    ],
    "a": 3,
    "ai": 1,
    "why": "The hash includes the flag name and the user, so the group is stable on every instance and different for each flag. No secret depends on it, so CRC32 is fine. A delay of about five seconds is a good price for reads that never wait on a network. A silent fallback to the old engine would hide the errors that the canary should show.",
    "fix": "",
    "rule": "A good rollout has a stable group, a safe start value, a visible result per group and a switch that was really used.",
    "ask": "When did we last use a kill switch in production, and how long did it take?",
    "nr": false,
    "co": "resilience"
  },
  {
    "t": "More connections, please",
    "ch": 4,
    "ctx": "It is 03:20. The orders service runs on 12 pods with a pool of 10 each. PostgreSQL allows 300 connections. All pods report \"connection timeout\", and CPU is at 4%. Three thread dumps from one pod show 50 request threads waiting in getConnection and no thread inside a query or a transaction. A colleague opens this pull request.",
    "code": "\n spring:\n   datasource:\n     hikari:\n-      maximum-pool-size: 10\n+      maximum-pool-size: 40",
    "o": [
      "Approve. The dumps prove that the pool is too small",
      "Block. Forty connections need a longer timeout as well",
      "Block. Connections are being lost, and 480 will not fit",
      "Approve. It is a safe way to gain time until morning"
    ],
    "a": 2,
    "ai": 0,
    "why": "Fifty threads are waiting and nobody holds a connection, so connections were borrowed and never returned. A larger pool will be lost in the same way. And 12 pods with 40 each is 480, above the database limit of 300, so other services that use this database could fail too. A restart, one pod at a time and after a capture, gives you more time than this change.",
    "fix": "\n# 1. Save the dumps, then restart the pods one by one. This returns the lost connections.\n# 2. Log a possible leak when a connection is out of the pool too long (off by default):\nspring.datasource.hikari.leak-detection-threshold: 10000   # ms, check your HikariCP version\n# 3. Find the path that skips close(), and use try-with-resources there.",
    "rule": "Before raising a pool limit, count the threads that hold something from it. If there are none, you have a leak, and a larger pool only delays the failure.",
    "ask": "Do we know the total of all our pools compared with what the database allows?",
    "nr": false,
    "co": "incident"
  },
  {
    "t": "Always recording",
    "ch": 4,
    "ctx": "A pull request adds these options to all 20 pods of a Java 21 service with a p99 of 180 ms and an SLO of 500 ms. The heap is 2 GB, the memory limit is 3 GB, and typical memory use is 2.4 GB. The pods have 2 GB of temporary disk, almost empty. The change went through a one-week test on two pods, and latency and CPU stayed the same.",
    "code": "\n JAVA_OPTS=\"-Xmx2g \\\n+  -XX:StartFlightRecording=settings=default,maxage=30m,maxsize=200m \\\n+  -Xlog:gc*:file=/tmp/gc.log:time,uptime,level,tags:filecount=5,filesize=20m\"",
    "o": [
      "Block. Flight recording is a tool for test systems only",
      "Approve. It is limited in size and was measured first",
      "Block. It should start only when an incident begins",
      "Block. Use the profile settings to get more detail"
    ],
    "a": 1,
    "ai": 0,
    "why": "Oracle describes Flight Recorder as suitable for production and recommends the default settings for low overhead. The disk use is limited to a few hundred MB in total, and the team measured the cost on its own service. Starting it during an incident would miss how the incident began, which is the part you need most.",
    "fix": "",
    "rule": "Keep a small, limited flight recording running at all times. Evidence from before the alert cannot be collected after it.",
    "ask": "If a pod became slow right now, what evidence from ten minutes ago would we have?",
    "nr": false,
    "co": "incident"
  },
  {
    "t": "Two windows",
    "ch": 6,
    "ctx": "An alert for the search API: 200 requests per second, day and night, with a 99.9% SLO. Bad requests are counted at the load balancer and include answers slower than 500 ms. A separate alert covers missing traffic, and another rule already opens a ticket for slow damage. This rule replaces \"p99 above 500 ms for 1 minute\", which fired 31 times last month. Three of those pages needed action.",
    "code": "\n- alert: SearchBudgetBurn\n  expr: |\n    ( sum(rate(search_bad_total[1h])) / sum(rate(search_total[1h])) > 14.4 * 0.001 )\n    and\n    ( sum(rate(search_bad_total[5m])) / sum(rate(search_total[5m])) > 14.4 * 0.001 )\n  labels: { severity: page }",
    "o": [
      "Block. Add \"for: 10m\" so that short spikes stay silent",
      "Block. The limit should be 0.1%, the same as the SLO",
      "Block. One hour is too long to notice a full outage",
      "Approve. It pages on user harm that is still going on"
    ],
    "a": 3,
    "ai": 0,
    "why": "The long window already keeps short spikes silent, so an extra delay only makes real pages later. A full outage passes both limits after about one minute, because 100% errors quickly fill 1.44% of an hour. A limit equal to the SLO would page for tiny problems. What this rule does not catch is slow damage, such as 0.5% errors for days. The ticket rule covers that.",
    "fix": "",
    "rule": "Page on how fast the error budget is used, with a long window for size and a short one for \"still happening\". Send slow damage to a ticket.",
    "ask": "Which of last month's pages led to an action, and what happened to the others?",
    "nr": false,
    "co": "incident"
  },
  {
    "t": "A heap dump, just in case",
    "ch": 4,
    "ctx": "A Java 21 service fails with OutOfMemoryError about once a week. The heap is 12 GB and is nearly full when it happens. Kubernetes gives the container a temporary storage limit of 4 GB, and /tmp is on that storage. On this cluster, a pod that goes over the limit is evicted, and its files are deleted. There is no other volume.",
    "code": "\n JAVA_OPTS=\"-Xmx12g \\\n+  -XX:+HeapDumpOnOutOfMemoryError \\\n+  -XX:HeapDumpPath=/tmp/dumps\"",
    "o": [
      "Block. The dump will not fit, and its pod will be evicted",
      "Approve. It costs nothing until the memory runs out",
      "Block. A heap dump cannot be written when memory is full",
      "Approve. The dump will show what filled up the memory"
    ],
    "a": 0,
    "ai": 3,
    "why": "A dump has about the size of the objects in the heap, so close to 12 GB here. It passes the 4 GB limit while it is being written, and the pod is evicted together with the dump. You learn this only after a week of waiting. Also, the JVM does not stop after an OutOfMemoryError by default, so a half-working process may continue to answer. A dump contains customer data, so its storage needs the same access rules as the database.",
    "fix": "\n JAVA_OPTS=\"-Xmx12g \\\n   -XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/dumps \\\n   -XX:+ExitOnOutOfMemoryError\"\n# /dumps: a mounted, access-controlled volume with more than 12 GB free.\n# Tested on a 64 MB heap: the dump is written first, then the process exits with code 3.\n# An existing file is not overwritten. In a container the PID is often the same after a restart,\n# so the file name is too. Move each dump away, or the next one is lost.",
    "rule": "Test your evidence path before you need it: is there space, does the file survive the restart, and who may read it?",
    "ask": "Have we ever opened a heap dump that came from a production pod?",
    "nr": false,
    "co": "incident"
  },
  {
    "t": "Check after cancel",
    "ch": 1,
    "ctx": "Not compiled here. Spring method security is enabled. OrderService.cancel is @Transactional, loads the order by id and sets the status to CANCELLED. OrderView is a class with a getOwnerId method. The status is stored as text. Order ids are sequential.",
    "code": "\n@PostMapping(\"/orders/{id}/cancel\")\n@PostAuthorize(\"returnObject.ownerId == authentication.name\")\npublic OrderView cancel(@PathVariable long id) {\n    return orderService.cancel(id);\n}",
    "o": [
      "Approve. The rule compares the owner, and others get a 403",
      "Block. The order is already cancelled when the check runs",
      "Block. Annotations on controllers are ignored by Spring Security",
      "Block. Sequential ids must be replaced by UUIDs first"
    ],
    "a": 1,
    "ai": 0,
    "why": "The expression is correct, but it runs after the method. The service transaction has committed by then. A stranger gets a 403 and the order is cancelled anyway. A test that checks only the status code would pass. Random ids would only make the order harder to find.",
    "fix": "\n@Modifying\n@Query(\"\"\"\n    update Order o set o.status = 'CANCELLED'\n    where o.id = :id and o.ownerId = :caller and o.status = 'OPEN'\"\"\")\nint cancelOwn(long id, String caller);   // repository method, called inside the service transaction. 0 rows: answer 404",
    "rule": "Check permission before a write. In a refusal test, assert that the row did not change, not only the status code.",
    "ask": "Which of our refusal tests look at the database afterwards?",
    "nr": false,
    "co": "security"
  },
  {
    "t": "A plus sign in the SQL",
    "ch": 3,
    "ctx": "Not compiled here. A list endpoint. SORT is a constant map in the same class with three entries. tenantId comes from the validated token. The table has an index for each of the three orders.",
    "code": "\nString orderBy = SORT.get(sort);   // sort: @RequestParam(defaultValue = \"newest\")\nif (orderBy == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);\nString sql = \"SELECT id, total_inr FROM orders WHERE tenant_id = ? ORDER BY \"\n    + orderBy + \" LIMIT 50\";\nreturn jdbc.query(sql, ROW_MAPPER, tenantId);",
    "o": [
      "Block. SQL must never be joined with a plus sign",
      "Block. The sort column should be a bind variable",
      "Block. The tenant id should also be checked against a list of known tenants",
      "Approve. Only our own constants can reach the statement"
    ],
    "a": 3,
    "ai": 0,
    "why": "The request text is used only as a key. What goes into the SQL is a constant from the map, or nothing. A bind variable cannot name a column, so the second option would not work. The tenant is bound and comes from a validated token.",
    "fix": "",
    "rule": "Do not flag string building by its look. Ask where the string comes from. A constant chosen by a key is safe.",
    "ask": "Do our static checks flag this safe form, and do people ignore the alarms because of it?",
    "nr": false,
    "co": "security"
  },
  {
    "t": "A decoder of our own",
    "ch": 5,
    "ctx": "Not compiled here. The orders API. One identity server signs tokens for 14 internal services with the same keys. The bean below replaces the decoder that Spring Boot would create. The settings file still has issuer-uri and audiences. There is no other code that checks tokens.",
    "code": "\n@Bean\nJwtDecoder jwtDecoder() {\n    return NimbusJwtDecoder\n        .withJwkSetUri(\"https://idp.example.com/keys\")\n        .build();\n}",
    "o": [
      "Approve. The keys come from our server over HTTPS, so the token can be trusted",
      "Block. The keys must be stored in the service, not downloaded",
      "Block. A token made for another service is accepted here",
      "Block. Expired tokens are accepted without a validator"
    ],
    "a": 2,
    "ai": 3,
    "why": "The signature is checked, but the audience is not. Any token for the other 13 services opens this API. The issuer is not compared either. The two settings look right in the file, but Spring Boot uses them only for the decoder that it creates itself. The decoder does check time by default, so the last option is a false alarm. Loading keys from a fixed HTTPS address is normal and makes key changes easier.",
    "fix": "\n# Remove the bean and let Spring Boot build the decoder.\n# issuer-uri needs a discovery page at the identity server.\nspring.security.oauth2.resourceserver.jwt:\n  issuer-uri: https://idp.example.com\n  audiences: orders-api",
    "rule": "Every API checks that the token was made for it. When you replace a framework bean, list the checks it was doing for you.",
    "ask": "Can a token from our reports service call our payments service today?",
    "nr": false,
    "co": "security"
  },
  {
    "t": "Tenant in a database setting",
    "ch": 1,
    "ctx": "Not compiled here. PostgreSQL 16, one data source with a HikariCP pool of 20. RLS is enabled on orders with the policy tenant_id = current_setting('app.tenant', true). The application role does not own the table, is not a superuser and has no BYPASSRLS. tenantId comes from the validated token. All users of a tenant may see its orders. The method is called from another bean.",
    "code": "\n@Transactional\npublic List<OrderRow> recent(String tenantId) {\n    jdbc.queryForObject(\"SELECT set_config('app.tenant', ?, true)\", String.class, tenantId);\n    return jdbc.query(\n        \"SELECT id, total_inr FROM orders ORDER BY id DESC LIMIT 50\", ROW_MAPPER);\n}",
    "o": [
      "Approve. The setting ends with the transaction",
      "Block. The next user of the connection inherits the tenant",
      "Block. The query has no tenant filter, so it returns all companies",
      "Block. The two calls may use different connections"
    ],
    "a": 0,
    "ai": 1,
    "why": "The third argument is true, so PostgreSQL drops the value at the end of the transaction. We ran this: the same connection saw 0 rows after COMMIT. The policy adds the missing filter for this role. Inside one Spring transaction, both calls use the same connection. A visible tenant filter would still be a good second layer.",
    "fix": "",
    "rule": "With pooled connections, tenant settings must be local to the transaction. Check the third argument, and check that the role cannot skip the policy.",
    "ask": "Which role does our service connect with, and can it bypass row security?",
    "nr": false,
    "co": "security"
  }
];
