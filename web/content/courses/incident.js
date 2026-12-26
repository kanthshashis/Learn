(() => {
  const { esc, code, table, coach, ex, recap, fig, T, BX, AR, course } = KIT;
  course({
    id: 'incident',
    name: 'Find the cause at 3 am',
    path: 'Reliability',
    level: 'Senior',
    line: 'You will be able to stop the harm in a production incident, prove the cause with evidence, and leave behind a change that prevents the next one.',
    time: '7 chapters: about 1 h of reading, 3 h of exercises, 4 h project',
    full: true,
    metric: 'Hours from alert to service restored',
    unit: 'h',
    guard: 'Pages that wake someone and need no action must not rise.',
    outcomes: [
      'Run the first ten minutes: one decision maker, harm stopped, evidence saved',
      'Write hypotheses that can fail, and kill them with the cheapest check',
      'Choose between a thread dump, a histogram, a GC log and a flight recording, and say what each one hides',
      'Write a page worth waking for, and a review that changes the system',
    ],
    lessons: [
      {
        part: 'Respond',
        t: 'The first ten minutes',
        min: 18,
        goal: 'Stop the harm before you look for the cause, and save the evidence that a restart destroys.',
        body: `
<p>It is 03:04 IST. Five people join the call. One reads logs, one restarts a pod, one rolls back, one asks for an update, and one says "I think it is the database". At 03:20 the graph recovers. Nobody knows which action worked, and the restarted pod took the evidence with it. The team was busy, but nobody was in charge.</p>
<h2>Two different jobs</h2>
<p>Stopping the harm and finding the cause are separate jobs with separate clocks. Customers feel only the first one. In the first ten minutes, ask: <b>what can we do now that reduces harm, is easy to undo, and does not need the cause?</b></p>
<p>Cloudflare's outage of 2 July 2019 shows how this works. A firewall rule used up the CPU on its servers worldwide. By 14:00 UTC the team knew which component was at fault. At 14:07 they turned that whole component off, and two minutes later traffic was back to normal. They did not wait to repair the rule. Their report also says that the normal rollback was too slow for this, because it needed a full build, twice. The switch was worth having because it was faster than the pipeline.</p>
${fig(640, 214, 'Timeline of the first ten minutes: declare and name a commander, measure harm, save evidence, reduce harm, then check the result', 'A target for the first ten minutes. The times are a judgement, not a standard. Harm comes first, and the cause can wait.', AR('M20 60H622') + BX(20, 82, 108, 70, 'Declare.|One decider', 'field') + BX(140, 82, 108, 70, 'Who is hurt,|how badly?') + BX(260, 82, 108, 70, 'Save evidence|(20 seconds)', 'hot') + BX(380, 82, 108, 70, 'Reduce harm,|one action', 'ok') + BX(500, 82, 108, 70, 'Did the user|graph move?') + T(20, 44, '0 min') + T(140, 44, '2 min') + T(260, 44, '4 min') + T(380, 44, '5 min') + T(500, 44, '8 min') + T(20, 188, 'If it did not move, undo the action, write that down, and choose the next one.'))}
<h2>One person decides</h2>
<p>Google's SRE book calls this role the incident commander. The commander holds the overall picture and keeps every duty that has not been given to someone else. Only the operations role changes the system. That one rule prevents the story at the top of this page.</p>
<p>The commander does not need to be the most senior person or the best debugger. In fact, if your best debugger is commanding, you have lost your best debugger. Say it in words: "I am commanding. Priya changes production, and nobody else does. Arun posts an update every 15 minutes." When you hand over, name the new commander and wait until they accept.</p>
<h2>Choose the action by risk, not by theory</h2>
${table(
  ['Action', 'Good when', 'What can go wrong'],
  [
    ['Turn off a feature flag', 'The harm is in one feature', 'The off path has not been tested for months'],
    ['Roll back', 'A release is recent and its data changes are compatible', 'New rows or messages that the old version cannot read'],
    [
      'Limit or refuse some traffic',
      'One caller or one route uses up a shared resource',
      'You must choose who is refused. Decide this in daylight',
    ],
    ['Take one pod out of the load balancer', 'Some pods are sick and others are fine', 'The others now carry its load'],
    ['Restart', 'State inside the process is broken', 'It destroys evidence, and a cold start adds load'],
    ['Add pods', 'The bottleneck is inside the pod', 'It adds pressure if the bottleneck is the database'],
  ],
)}
<p>Take one action at a time and give each a time limit. "We refuse traffic from this one customer. If p99 is not under 500 ms in four minutes, we undo it." Two actions together may work, but you will not know which one to keep.</p>
<h2>Save evidence first: it takes 20 seconds</h2>
<p>A restart deletes thread states, heap contents and the recording buffer. So capture them before the restart, with a script that you tested in daylight. This one ran against a broken service on a 2-core machine:</p>
${code(
  'capture.sh',
  `#!/bin/bash
# Usage: capture.sh PID OUTDIR   Run it before you restart the process.
P=$1; D=$2/$(date -u +%Y%m%dT%H%M%SZ); mkdir -p "$D"; D=$(cd "$D" && pwd)   # full path: the JVM writes last.jfr itself
for i in 1 2 3; do jcmd "$P" Thread.print -l > "$D/threads-$i.txt"; sleep 2; done
top -H -b -n1 -p "$P" > "$D/top-threads.txt"
jcmd "$P" GC.heap_info > "$D/heap.txt"
jcmd "$P" JFR.dump filename="$D/last.jfr" maxage=10m > "$D/jfr.txt"
ls -s --block-size=K "$D"`,
)}
${code(
  'Real output: 16.6 s in total, while the service was using all its CPU',
  `total 544K
  4K heap.txt
  4K jfr.txt
436K last.jfr
 32K threads-1.txt
 32K threads-2.txt
 32K threads-3.txt
  4K top-threads.txt

real	0m16.557s`,
)}
<p>The last file exists only if a flight recording was already running. Chapter 4 shows how to start one. Four limits of this script: it does not show virtual threads (chapter 4 has the command), it must run as the same user as the JVM, the container image must include the JDK tools, and the output must be copied out before the pod is deleted.</p>
<p>The script leaves out the heap dump on purpose. A dump stops the application while it is written, and it contains customer data. Better: remove one sick pod from the load balancer, keep it alive, and examine it calmly. In Kubernetes, a failed readiness probe stops traffic to a pod. A failed liveness probe is different: it restarts the container, and your evidence goes with it.</p>
<h2>When this costs too much</h2>
<p>If money or data is being lost right now, skip the capture on all pods but one. If one pod of twelve is sick, you may not need an incident call at all. The SRE book suggests declaring one when customers can see the problem, when a second team is needed, or when an hour of focused work has not solved it. Declaring early is cheap, because you can close it again in five minutes.</p>
${coach('Write down three safe actions for each critical service today, each with its exact command and how long it takes. At 3 am you will choose from that list. You will not invent a good one.')}
${ex('incident1', 'Choose the first action', '<p>Checkout errors rose to 30% at 02:50. Four of ten pods show full heaps, and six are fine. A release went out at 21:00 and included a database column rename. The on-call engineer wants to roll back. What do you do in the next five minutes, in order, and what do you say aloud?</p>', '<p><b>Say:</b> "I am commanding. Only Priya changes production. Harm: 30% of checkouts fail."</p><p><b>Do:</b> run the capture on one sick pod (20 seconds). Take that pod out of the load balancer and leave it running. Restart the other three sick pods, one by one. Watch checkout errors for four minutes.</p><p><b>Why not roll back?</b> The rename means that the old version may not start or may fail on every query. Rolling back could turn 30% into 100%. It becomes an option only when someone has confirmed that the old code works with the new schema.</p><p><b>What remains:</b> the heaps will fill again. The healthy pods started at the same time or later: check that. You have bought time, probably as long as it took to fill the first time, so write down when that ends.</p>')}
${recap(['Stopping the harm and finding the cause are two jobs. Do the first one first.', 'One person decides, one person changes production, and both are named aloud.', 'Take one action at a time, with a time limit and a way back.', 'A 20 second capture before a restart can save days of guessing.'])}`,
        q: {
          s: 'One pod of eight answers slowly. The other seven have spare capacity. What do you do with the slow pod first?',
          o: [
            [
              'Restart it now, because users come before evidence',
              'Users are helped equally by removing it from the load balancer, and a restart deletes the evidence.',
            ],
            [
              'Take it out of the load balancer and keep it alive',
              'Correct. The harm stops at once, and you still have a sick process to examine.',
            ],
            [
              'Leave it in service while you take a full heap dump',
              'Real users wait while the dump stops the process. Remove it from traffic first.',
            ],
          ],
          a: 1,
        },
        src: [
          ['Google SRE Book: Managing Incidents', 'https://sre.google/sre-book/managing-incidents/'],
          [
            'Kubernetes: Liveness, Readiness, and Startup Probes',
            'https://kubernetes.io/docs/concepts/configuration/liveness-readiness-startup-probes/',
          ],
          [
            'Cloudflare: details of the outage on July 2, 2019',
            'https://blog.cloudflare.com/details-of-the-cloudflare-outage-on-july-2-2019',
          ],
        ],
      },

      {
        part: 'Think',
        t: 'Hypotheses that can die',
        min: 17,
        goal: 'Turn "I think it is the deploy" into statements that a two-minute check can kill.',
        body: `
<p>A deploy went out at 02:10. Latency rose at 02:40. Everyone on the call agrees that it is the deploy. How strong is that evidence? It depends on something nobody mentions: how often you deploy.</p>
${code(
  'Real output of a small calculation (deploys spread evenly over 10 hours, Poisson model)',
  ` 2 deploys a day, look back  30 min:  10% chance that at least one is there
 2 deploys a day, look back 120 min:  33% chance that at least one is there
10 deploys a day, look back  30 min:  39% chance that at least one is there
10 deploys a day, look back 120 min:  86% chance that at least one is there
40 deploys a day, look back  30 min:  86% chance that at least one is there
40 deploys a day, look back 120 min: 100% chance that at least one is there`,
)}
<p>With 40 deploys a day, you will find a recent deploy before 86% of all moments, including moments when nothing is wrong. Finding one tells you almost nothing. With two deploys a day, it is a real clue.</p>
<h2>The trap of "what changed"</h2>
<p>"What changed?" is a good first question and a bad last one. It fails in three ways.</p>
<h3>The change that nobody logged</h3>
<p>Deploys are recorded. These usually are not: a customer's data grew, a certificate expired, a table's statistics went stale, a partner changed a timeout, or a leak that began six days ago reached the limit. If your list of changes is only the deploy log, you will always blame a deploy.</p>
<h3>The change that is a trigger, not the cause</h3>
<p>On 25 November 2020, AWS added servers to the front-end fleet of Kinesis in one region, finishing at 03:47 local time. Alarms began at 05:15. The new capacity was a suspect early, but the team saw errors that it did not explain and kept looking. The cause was confirmed at 09:39: each server kept a thread for every other server, so a larger fleet pushed all of them over an operating system limit. The change was the trigger. The condition had been waiting. Knowing only the trigger, you would remove the servers and meet the same limit at the next growth.</p>
<h3>The rollback that proves nothing</h3>
<p>You roll back, and it recovers. Proof? Not yet. A rollback also restarts every process. It empties heaps, connection pools and queues. If the real problem was a leak, a plain restart would have helped just as much. To separate the two, restart one pod <b>on the new version</b> and compare it with the others.</p>
<p>So roll back when it is quick and safe, because it is a cheap way to reduce harm. But write "service restored by rollback" in the notes, not "caused by the release".</p>
<h2>What a useful hypothesis looks like</h2>
<p>"Maybe the database" cannot be wrong, so it cannot help. A useful hypothesis names a mechanism and predicts something that you can check in two minutes. The best check is one where a wrong hypothesis gives a clearly different result.</p>
${table(
  ['Hypothesis', 'If true, we must see', 'Cheapest check', 'Result'],
  [
    ['The database is slow', 'Query time rises together with request time', 'Query time in our own request log', 'Still 8 ms. Dead'],
    ['Long GC pauses', 'Pauses as long as the slow requests', 'grep Pause in the GC log', 'Longest is 9 ms. Dead'],
    ['The 22:15 release', 'Slow since 22:15, on new pods only', 'p99 since 22:00, by version', 'Fine until 02:55. Weak'],
    ['One customer uses up the pool', 'Few customers hold most of the time', 'Sum of time by customer', 'One has nearly all. Alive'],
  ],
)}
<p>These are the real findings of the investigation in chapter 5, except for the release row, which belongs to its story. Notice that no check needed a heap dump or a meeting. Notice also the word "weak". A release from 22:15 can still matter if a later event triggers its new code path. Dead means that an observation contradicts it, not that somebody senior dislikes it.</p>
<h2>Order by cost, not by confidence</h2>
<p>Test the cheap hypotheses first, even if you believe in an expensive one. A check that takes one minute and kills a quarter of the possibilities is worth more than an hour spent on your favourite.</p>
<p>Roblox was down for 73 hours in October 2021. Its report describes several ideas tried in turn. Failing hardware: they replaced a node. Too much traffic: they moved the whole cluster to bigger machines. Neither fixed it, and the report later explains that the bigger machines made one form of contention worse. What moved them forward was a different type of evidence: CPU profiles that showed where the time went, which pointed at a streaming feature. It had been enabled for one more service the day before.</p>
<p>The lesson is not that they were careless. Under pressure, every team tests ideas by changing production, because that feels like progress. Measuring first is slower for ten minutes and faster for the night.</p>
<h2>What this costs</h2>
<p>Writing hypotheses down takes a minute each, and in an obvious case it is a waste. If the flag you turned on at 03:01 broke the page at 03:01, turn it off. Use the table when your first idea has failed, or when more than two people are investigating. Its real value is that nobody tests the same dead idea twice.</p>
${coach('When someone offers a theory, ask one question: "What would we see if you were wrong?" If there is no answer, it is a mood and not a hypothesis. Ask it kindly, and ask it of yourself first.')}
${ex('incident2', 'Make it falsifiable', '<p>Rewrite each of these as a hypothesis with a prediction and a two-minute check. (a) "The network is flaky." (b) "It is the new cache." (c) "We need more pods." Service: 6 pods, a release at 11:00 that added a cache, slow since 11:40.</p>', '<p><b>(a)</b> "Packets are lost between our pods and the payment service. Then calls to payment are slow from all six pods, and calls to the database are normal." Check: latency per dependency, per pod. If the database calls are slow too, this version is dead.</p><p><b>(b)</b> "The cache grows without a limit, so GC takes more time as it fills. Then the heap after each collection has risen since 11:00, and a restarted pod is fast for about 40 minutes." Check: the heap level after GC. This explains the 40 minute delay, which "the release is bad" does not.</p><p><b>(c)</b> This is an action, not a hypothesis. The hypothesis behind it is "CPU inside the pod is the bottleneck". Check: CPU per pod. If CPU is at 20% while requests are slow, they are waiting for something, and more pods will wait for it too.</p>')}
${recap(['The more often you deploy, the less a recent deploy proves.', 'A trigger starts the incident. The condition that made it possible is what you must fix.', 'Recovery after a rollback does not prove the release guilty, because a rollback is also a restart.', 'Write what each hypothesis predicts, then run the cheapest check first.'])}`,
        q: {
          s: 'You roll back a release, and latency returns to normal at once. What have you proved?',
          o: [
            [
              'That the old version plus fresh processes is healthy for now',
              'Correct. The version and the restart changed together, so you cannot yet say which one helped.',
            ],
            [
              'That a code change in the release caused the slow requests',
              'A leak or an exhausted pool would also recover here, because every process restarted.',
            ],
            [
              'Nothing useful, because rollbacks hide the real problem',
              'You proved that service can be restored this way, which is what users needed.',
            ],
          ],
          a: 0,
        },
        src: [
          ['AWS: Summary of the Amazon Kinesis Event, November 2020', 'https://aws.amazon.com/message/11201'],
          [
            'Roblox: Return to Service 10/28 to 10/31 2021',
            'https://about.roblox.com/newsroom/2022/01/roblox-return-to-service-10-28-10-31-2021',
          ],
        ],
      },

      {
        part: 'Think',
        t: 'Signals that answer questions',
        min: 18,
        goal: 'Pick the signal that can answer your question, and notice when a healthy graph is lying.',
        body: `
<p>Support has 40 tickets about a page that hangs. The dashboard says: average 57 ms, p99 49 ms. The team replies that the service is healthy. Both sides are telling the truth. Here is the same traffic, measured several ways:</p>
${code(
  'Real output: 10 simulated pods, 92,000 requests, one sick pod',
  `requests=92000  slower than 1 s=830
mean of all requests            57 ms
true p50.0                       35 ms
true p95.0                       48 ms
true p99.0                       49 ms
true p99.9                     2905 ms
average of ten pod p99s         342 ms
highest pod p99 (pod 10)       2983 ms
share of page loads with a slow call, 20 calls each: 16.0%`,
)}
<p>Read it slowly. 830 requests took more than a second, but that is 0.9% of the traffic, so it hides just behind p99. The mean is <b>higher</b> than p99, which should make you suspicious: a few huge values are pulling it up. And the "average of p99s" is 342 ms, a time that describes no pod and no user.</p>
<h2>Three ways to be fooled</h2>
<h3>Averaging percentiles</h3>
<p>A percentile from one pod describes only that pod. The Prometheus documentation says that averaging such values makes no statistical sense. Export histogram buckets, add the buckets of all pods, and compute the percentile last. The price is precision: the answer is only as exact as the bucket that it falls in. So put a bucket boundary exactly at your target, such as 500 ms.</p>
${code(
  'PromQL (not run here: it needs a Prometheus server)',
  `# Wrong: an average of percentiles
avg(http_request_seconds{quantile="0.99"})

# Right: add the buckets first, then compute
histogram_quantile(0.99, sum by (le) (rate(http_request_seconds_bucket[5m])))

# Now find the sick pod
histogram_quantile(0.99, sum by (le, pod) (rate(http_request_seconds_bucket[5m])))`,
)}
<h3>Counting requests, not users</h3>
<p>If one page makes 20 calls and 0.9% of calls are slow, then about 16% of page loads include a slow one. That assumes that the calls are independent. With a sick pod they roughly are, because the load balancer spreads them. A p99 per call can look fine while one customer in six complains.</p>
<h3>Counting only what finished</h3>
<p>Most timers record a request when it ends. A request that never ends is never recorded. This is from chapter 5, when every worker became stuck soon after t=10s:</p>
${code(
  'Real output: the graph looks best just before it goes blank',
  `t=10s done=505 mean=    8 p50=    8 p99=   12 ms
       (nightly import finished)
t=15s done=486 mean=   11 p50=    9 p99=   33 ms
t=20s done= 11 mean=   49 p50=   50 p99=   53 ms
t=25s done=  0  nothing finished`,
)}
<p>At t=20s, p99 is a lovely 53 ms, and the service is dead. The number that shows it is <code>done</code>. So put two more lines next to every latency graph: how many requests arrive, and how many are in progress now. Measuring at the load balancer helps too, because it sees requests that your process never answered.</p>
<h2>Which signal for which question</h2>
${table(
  ['Question', 'Signal', 'What it cannot tell you'],
  [
    ['Is it bad, since when, for how many?', 'Metrics', 'Which customer, or why. Labels are too few'],
    ['Which requests, and what do they share?', 'One structured log line per request', 'What the process did in the middle'],
    ['Which service or call took the time?', 'A trace', 'Time that nobody instrumented appears only as a gap'],
    ['What was the code doing?', 'JVM evidence (next chapter)', 'Why this request came at all'],
  ],
)}
<h2>Label cardinality</h2>
<p>"Which customer?" is the question you will ask at 3 am, so it is tempting to add a customer label. Do the multiplication first. Each combination of label values is a separate time series. Take 8 pods, 40 routes, 5 status classes and 16 series per histogram: 25,600 series. Add 60,000 customers and the upper limit is 1.5 billion. The Prometheus documentation asks you to keep most metrics below ten combinations, and to look for another solution when a metric may go above 100. A latency histogram by route breaks that guideline knowingly. A customer id breaks the server.</p>
<p>Put the customer id in the log line, where one more value costs a few bytes:</p>
${code(
  'Real lines from the incident in chapter 5',
  `customer=c-79 status=503 queue_ms=5787 pool_wait_ms=3000 db_ms=0 build_ms=0 total_ms=8787 rows=0
customer=c-80 status=503 queue_ms=5787 pool_wait_ms=3001 db_ms=0 build_ms=0 total_ms=8789 rows=0`,
)}
<p>This line separates <b>waiting</b> from <b>working</b>. These requests took 8.8 seconds and did no work at all. They waited 5.8 s for a thread and 3 s for a connection. With only <code>total_ms</code>, you would start to optimise code that never ran. A second useful field is a size, such as <code>rows</code>. Many slow requests are only large ones.</p>
<h2>Traces, and the ones you did not keep</h2>
<p>If you keep 1% of traces, chosen at the start of the request, you keep about 1% of the slow ones too. For a customer with ten slow requests, the chance that none was kept is 0.99 to the power of 10, which is 90%. "No trace shows it" is then not evidence. Ask your platform team whether it can decide after the request ends and always keep slow and failed ones. That costs more memory in the collector.</p>
${coach('Before you open a dashboard, write the question in one sentence. If you cannot, you are browsing. Ten minutes of browsing during an incident feels like work and produces screenshots.')}
${ex('incident3', 'Design one log line', '<p>Your payment endpoint takes a lock per account, reads the database, then calls a bank. Write the fields of one log line per request that would let you answer, at 3 am: who is affected, is it waiting or working, and is it us or the bank? Then name one field you would refuse to log.</p>', '<p>Fields: <code>request_id, trace_id, account_id, bank, status, outcome, attempt, lock_wait_ms, pool_wait_ms, db_ms, bank_ms, total_ms</code>.</p><p><b>Who:</b> group by account_id and bank. <b>Waiting or working:</b> lock_wait and pool_wait against db and bank. <b>Us or them:</b> bank_ms, grouped by bank.</p><p>Check your own line: do the parts add up to the total? If total_ms is much larger than the sum, some waiting is not measured, such as the time in the request queue before your code starts. That gap is a finding.</p><p>Refuse: the card number and the full request body. Logs are copied to more places and read by more people than your database. <b>Remaining weakness:</b> a request that hangs writes no line at all, so you also need a gauge of requests in progress.</p>')}
${recap(['Never average percentiles. Add the buckets, then compute.', 'Timers count finished requests. Show arrivals and requests in progress next to them.', 'Metrics tell you how bad, logs tell you who, traces tell you where.', 'Log waiting and working as separate fields, plus one size field.', 'Multiply the label values before you add a label.'])}`,
        q: {
          s: 'p99 fell from 400 ms to 60 ms during an outage. Which other number do you check first?',
          o: [
            [
              'The number of requests completed per second',
              'Correct. When slow requests stop finishing, they vanish from the timer, and p99 improves while users wait.',
            ],
            [
              'The p99.9, because rare slow requests hide above p99',
              'Often a good idea, but it has the same blind spot: it also includes only finished requests.',
            ],
            [
              'The average latency, because it includes every request',
              'It does not. Like p99, it is computed only from requests that ended.',
            ],
          ],
          a: 0,
        },
        src: [
          ['Prometheus: Histograms and summaries', 'https://prometheus.io/docs/practices/histograms/'],
          ['Prometheus: Instrumentation', 'https://prometheus.io/docs/practices/instrumentation/'],
        ],
      },
      {
        part: 'Look inside',
        t: 'What the JVM can show, and what it hides',
        min: 25,
        goal: 'Choose the right JVM tool for the symptom and know its blind spot before you trust it.',
        body: `
<p>"All threads are stuck. Take a thread dump and see who holds the connections." This is good advice, and sometimes the answer is: nobody. Everything below comes from small broken programs on JDK 21.0.13 with 2 cores.</p>
<h2>Thread dumps: this moment only</h2>
<p>This service has 4 connections and 8 request threads. Can you see the fault?</p>
${code(
  'Leaky.java, the important part',
  `static void handle(int n) throws Exception {
    Conn c = borrow();                // pool.take(), waits for ever
    String body = render(n);          // throws for some input
    pool.put(c);                      // skipped when render throws
    ok.incrementAndGet();
}`,
)}
${code(
  'Real output, then the thread dump: jcmd PID Thread.print (frames shortened)',
  `t=1s ok=203 failed=4 idle connections=0
t=2s ok=203 failed=4 idle connections=0

"http-1" #18 [15281] prio=5 os_prio=0 cpu=3.23ms elapsed=4.38s nid=15281 waiting on condition
   java.lang.Thread.State: WAITING (parking)
	at jdk.internal.misc.Unsafe.park(Native Method)
	- parking to wait for  <0x00000000ffd18f90> (a ...AbstractQueuedSynchronizer$ConditionObject)
	at java.util.concurrent.ArrayBlockingQueue.take(ArrayBlockingQueue.java:420)
	at Leaky.borrow(Leaky.java:9)
	at Leaky.handle(Leaky.java:12)`,
)}
<p>All eight threads are in <code>borrow</code>. No thread is using a connection. That absence is the evidence. Four errors, four lost connections, then silence. Compare the two shapes:</p>
${fig(640, 236, 'Two kinds of pool exhaustion. Leak: all threads wait and no thread holds a connection. Slow holder: some threads wait and the others are busy inside your code while they hold connections.', 'Count two groups in the dump: threads that wait for the pool, and threads that hold something from it.', T(20, 24, 'Leak: 8 waiting, 0 holding') + BX(20, 40, 130, 60, '8 threads|in borrow()', 'hot') + AR('M150 70H196') + BX(200, 40, 100, 60, 'Pool|0 free') + T(20, 128, 'Look for an error path that') + T(20, 148, 'skips the return. More|'.replace('|', '')) + T(20, 168, 'connections only delay it.') + T(340, 24, 'Slow holder: 11 waiting, 5 holding') + BX(340, 40, 110, 60, '11 threads|waiting', 'hot') + AR('M450 70H476') + BX(480, 40, 60, 60, 'Pool|0 free') + AR('M540 70H560') + BX(562, 40, 72, 60, '5 busy', 'field') + T(340, 128, 'Read the stacks of the five.') + T(340, 148, 'They show why connections') + T(340, 168, 'come back late.') + T(20, 214, 'Same alert and same error message. Different fault and different fix.'))}
<p><b>The fix</b> is to return the connection in <code>finally</code>, or with try-with-resources for JDBC. With that change, the same run gave 392 successes, 8 failures and 4 idle connections. The dump cannot tell you <i>which</i> path leaked, because that code finished long ago. HikariCP can help you to notice it earlier. With <code>leakDetectionThreshold</code>, it logs a possible leak when a connection has been out of the pool for longer than the limit. It is off by default (0), and the smallest useful value is 2,000 ms. A slow query can trigger the message too. Try it on your version and check whether the message shows you where the connection was borrowed.</p>
<p>A second blind spot: with 200 virtual threads waiting, <code>Thread.print</code> showed <b>none</b> of them. <code>jcmd PID Thread.dump_to_file -format=plain FILE</code> showed all 200. But on JDK 21 that file has only names and stacks: no thread states, and nobody's locks. So for virtual threads you must work out the holder from the stacks.</p>
<h2>Flight Recorder: what happened over time</h2>
<p>Next, a rate table that reloads inside a <code>synchronized</code> method: 120 ms, every 300 ms. Eight threads call it.</p>
${code(
  'Real output: six thread dumps, then the recording',
  `calls=8471 mean=2.2 ms p50=0.000 ms p99=120.2 ms max=125.3 ms

threads "waiting to lock" in six dumps:   0   7   0   0   0   0

$ jfr view contention-by-site hot.jfr
StackTrace                                                  Count   Avg.   Max.
----------------------------------------------------------- ----- ------ ------
HotLock$RateTable.rate(String)                                133 120 ms 125 ms`,
)}
<p>Five of the six dumps show a healthy service. If you took only one, you would probably clear the guilty code. The recording saw all 133 waits, with the method name. Loading the table in the background and swapping it in brought p99 to 0.006 ms. The price: callers may read rates one refresh old, so a failing refresh needs its own alert.</p>
<p>JFR hides things too. With default settings it records a lock wait only from 20 ms, so a million waits of 5 ms leave no trace. And <code>hot-methods</code> samples running code, so a service that only waits looks idle. Oracle describes JFR as suitable for production with the default template. Start it with the process, because the interesting part is usually already over:</p>
${code(
  'JVM options',
  `-XX:StartFlightRecording=settings=default,maxage=30m,maxsize=200m
-Xlog:gc*:file=/var/log/app/gc.log:time,uptime,level,tags:filecount=5,filesize=20m`,
)}
<h2>GC logs: is memory the problem?</h2>
<p>This program puts the login time in its cache key, so it never finds an old entry again. The heap limit is 96 MB. Ignore the first number and read the one after the arrow: what survived.</p>
${code(
  'Real GC log, selected lines',
  `[1.089s]  GC(16)  Pause Young (Normal) (G1 Evacuation Pause) 60M->9M(96M) 2.127ms
[3.014s]  GC(48)  Pause Young (Normal) (G1 Evacuation Pause) 77M->25M(96M) 4.847ms
[5.056s]  GC(81)  Pause Young (Normal) (G1 Evacuation Pause) 88M->37M(96M) 4.955ms
[7.379s]  GC(143) Pause Young (Concurrent Start) (G1 Evacuation Pause) 89M->56M(96M) 2.495ms
[13.146s] GC(634) Pause Full (G1 Compaction Pause) 94M->90M(96M) 48.087ms
[27.630s] GC(1454) Pause Full (G1 Compaction Pause) 94M->94M(96M) 51.855ms`,
)}
<p>After each collection more remains: 9, 25, 37, 56, 90. The OutOfMemoryError came after 27 seconds. But from second 14, about 90% of the time was already spent in pauses. The service was dead for 13 seconds before the error that everybody alerts on. Alert on the heap level after GC, and on the share of time in GC. What the log cannot show is <i>what</i> survived.</p>
<h2>Histograms: what is growing?</h2>
<p>One histogram shows what is large. Byte arrays and strings are always large. Take two and compare:</p>
${code(
  'jcmd PID GC.class_histogram, twice, 3.4 s apart (real rows, joined into one table)',
  `class                      first      second     change
[B (byte arrays)          38,714      62,015    +23,301
java.util.HashMap$Node    16,283      27,920    +11,637
Leak$SessionKey           15,240      26,877    +11,637`,
)}
<p>There are 500 users and 26,877 session keys. Your own class is the clue, not <code>[B</code>. The histogram does not show who keeps these objects alive. For that you need a heap dump, or a JFR dump made with <code>path-to-gc-roots=true</code>. That option is off by default and can pause the application. And it is not free: the GC log shows <code>Pause Full (Heap Inspection Initiated GC) 60M-&gt;57M 48.785ms</code> at that moment. The pause was 49 ms on this tiny heap. Expect far longer on a large one, so do it on one pod out of traffic.</p>
${table(
  ['Symptom', 'Start with', 'Blind spot'],
  [
    ['Stuck, CPU low', 'Three thread dumps, 2 s apart', 'Leaked resources, short waits, virtual threads'],
    ['Slow sometimes', 'JFR', 'Waits under 20 ms, events before it started'],
    ['CPU high', 'JFR hot-methods and top -H', 'Which request asked for the work'],
    ['Slower every hour', 'GC log, then two histograms', 'Who holds the objects'],
  ],
)}
${coach('Before you trust a tool, ask what it would show if the fault were real but happened one second earlier. For a single thread dump, the answer is usually "nothing".')}
${ex('incident4', 'Read the shape', '<p>A pod with 20 request threads and a pool of 10 stops answering. CPU is 3%. In three dumps, 10 threads wait in <code>getConnection</code>, and the other 10 are in <code>SocketInputStream.read</code> below <code>TaxClient.rateFor</code>, called from a <code>@Transactional</code> method. Leak or slow holder? What is the cause, what is the first action, and what fix would you refuse?</p>', '<p><b>Slow holder.</b> The ten threads inside a transaction hold the ten connections while they wait for another company. The dump shows both groups, 10 and 10, and they add up to all threads.</p><p><b>Cause:</b> a remote call inside a transaction, plus a read timeout that is missing or too long. The tax service being slow is the trigger.</p><p><b>First action:</b> make tax calls fail fast, with a flag or a short timeout, if the business accepts invoices without a live rate.</p><p><b>Refuse:</b> a larger pool. It would let more threads wait for the same slow service and would put more load on the database. <b>Better:</b> call the tax service before the transaction starts, with a timeout below your own.</p><p><b>Weak point of this answer:</b> all three dumps show the same frames, but are they the same requests? Compare thread names and the cpu= values. If they do not change, the threads are truly stuck.</p>')}
${recap(['In a pool problem, count the waiting threads and the holding threads. Zero holders means a leak.', 'One thread dump is a photo. Six photos caught a hot lock once. The recording caught it 133 times.', 'In a GC log, read the number after the arrow.', 'Compare two histograms and look for your own classes.', 'Start the flight recording with the process, not with the incident.'])}`,
        q: {
          s: 'All 50 request threads wait for a connection. In three dumps, no thread is inside a query or a transaction. What do you look for in the code?',
          o: [
            [
              'A slow query that keeps every connection busy for too long',
              'Then you would see threads inside that query, holding connections.',
            ],
            [
              'An error path that never gives its connection back',
              'Correct. The holders are gone, so nobody will ever return those connections.',
            ],
            [
              'A pool that is too small for fifty request threads',
              'A small pool would show some threads holding connections and doing work.',
            ],
          ],
          a: 1,
        },
        src: [
          ['Oracle JDK 21: the jcmd command', 'https://docs.oracle.com/en/java/javase/21/docs/specs/man/jcmd.html'],
          [
            'Oracle JDK 21 Troubleshooting Guide: Diagnostic Tools',
            'https://docs.oracle.com/en/java/javase/21/troubleshoot/diagnostic-tools.html',
          ],
          ['HikariCP: configuration', 'https://github.com/brettwooldridge/HikariCP'],
        ],
      },

      {
        part: 'Look inside',
        t: 'One investigation, from alert to cause',
        min: 25,
        goal: 'Follow every step of a real run, including the obvious fix that makes it worse.',
        body: `
<p>The alert says: "statements: p99 above 500 ms". The service creates account statements. It has 16 request threads, 5 database connections, 2 cores and 100 requests per second. The last release was at 22:15. The nightly import finished two minutes ago.</p>
<p>The story is invented, but the program is real, and so is every number below. The "database" is an 8 ms sleep, so this is a model of a service. Before you read on, decide what you would do first.</p>
${code(
  'What the service printed (real run)',
  `t= 5s done=401 mean=    8 p50=    8 p99=   12 ms  errors=0 pool free=4 waiting=0
t=10s done=502 mean=    8 p50=    8 p99=    9 ms  errors=0 pool free=5 waiting=0
       (nightly import finished)
t=15s done=160 mean=  216 p50=    8 p99= 3006 ms  errors=11 pool free=0 waiting=11
t=20s done=143 mean= 5511 p50= 5497 p99= 6885 ms  errors=2 pool free=0 waiting=11
t=25s done= 55 mean=10509 p50=10613 p99=12697 ms  errors=19 pool free=0 waiting=11
t=30s done=121 mean=11503 p50=11186 p99=14038 ms  errors=11 pool free=0 waiting=11`,
)}
<h2>Step 1: how bad, and for whom?</h2>
<p>Completed requests fell from 100 per second to between 11 and 32. Even the median is several seconds. So everybody is hurt, not only a few. The pool has no free connection, and 11 threads are waiting for one. That is a fact about where requests wait. It is not yet a cause.</p>
<h2>Step 2: the tempting fix</h2>
<p>"The pool is exhausted. Raise it from 5 to 16." It takes one line and sounds reasonable. Here is the same traffic with 16 connections:</p>
${code(
  'Real output with the pool raised to 16',
  `       (nightly import finished)
t=15s done=486 mean=   11 p50=    9 p99=   33 ms  errors=0 pool free=0 waiting=0
t=20s done= 11 mean=   49 p50=   50 p99=   53 ms  errors=0 pool free=0 waiting=0
t=25s done=  0  nothing finished  pool free=0 waiting=0
t=30s done=  0  nothing finished  pool free=0 waiting=0`,
)}
<p>A bad service became a dead one. With 5 connections, the small pool was protecting the other 11 threads: they gave up after 3 seconds. With 16, every thread is caught by the same work. A pool limit is often the last thing that still works in an incident. Know who holds the connections before you raise it.</p>
<h2>Step 3: who holds them?</h2>
<p>Two thread dumps, two seconds apart, gave the same count. The first number is how many threads have that frame:</p>
${code(
  'jcmd PID Thread.print, our own frames, counted (real)',
  `     11 	at Statements.statement(Statements.java:18)          waiting for the pool
      5 	at Statements.statement(Statements.java:26)          past the pool, holding a connection
      5 	at Statements.removeDuplicates(Statements.java:40)   the same five threads`,
)}
<p>So this is a slow holder, not a leak. The five holders are not waiting for the database. They are running Java code. <code>top -H</code> agrees:</p>
${code(
  'top -H, and one matching thread from the dump (real, shortened)',
  `    PID USER  S  %CPU     TIME+ COMMAND
  15989 root  R  50.0   0:00.48 http-16
  15979 root  R  40.0   0:01.32 http-6
  15986 root  R  40.0   0:03.51 http-13

"http-6" #29 [15979] daemon prio=5 cpu=1240.90ms elapsed=18.61s nid=15979 runnable
   java.lang.Thread.State: RUNNABLE
	at java.util.ArrayList.indexOfRange(ArrayList.java:298)
	at java.util.ArrayList.indexOf(ArrayList.java:286)
	at java.util.ArrayList.contains(ArrayList.java:275)
	at Statements.removeDuplicates(Statements.java:40)`,
)}
<p>In this JDK 21 build, <code>nid</code> is decimal and matches the PID column of <code>top</code> directly. Many older releases print it in hexadecimal. The flight recording says the same with more weight: 2,351 samples, or 99.5%, are in <code>ArrayList.indexOfRange</code>.</p>
<h2>Step 4: kill the other ideas</h2>
<ul>
<li><b>GC?</b> The log has three pauses in the whole run. The longest is 9 ms. Dead.</li>
<li><b>Database?</b> <code>db_ms</code> averages 8 ms, before and after. Dead.</li>
<li><b>The release?</b> The service was fast for hours after 22:15. The release may contain the slow code, but something else started it.</li>
</ul>
<h2>Step 5: why now?</h2>
<p>The code explains <i>what</i> is slow. It does not explain why it began tonight. Ask the log which customer uses the time:</p>
${code(
  'Time spent in our code, summed by customer (real)',
  `$ awk ... req-base.log | sort | head -3
c-9001   n=38 db_avg=8 build_avg=1815 build_total_s=69.0 max_rows=40000
c-99     n=6  db_avg=8 build_avg=0    build_total_s=0.0  max_rows=40
c-98     n=7  db_avg=8 build_avg=0    build_total_s=0.0  max_rows=40`,
)}
<p>One customer, about 3% of the requests, used almost all of the build time. Before the import, that customer had 500 rows and took about 10 ms. Now there are 40,000 rows, and each statement needs about 7 seconds. Here is the method:</p>
${code(
  'The slow method, and its time alone (real, best of 3 runs)',
  `for (String r : rows) if (!out.contains(r)) out.add(r);

rows=   500  contains on a list      0.6 ms   LinkedHashSet    0.1 ms
rows=  5000  contains on a list     87.9 ms   LinkedHashSet    0.8 ms
rows= 20000  contains on a list   1169.1 ms   LinkedHashSet    2.8 ms
rows= 40000  contains on a list   2796.8 ms   LinkedHashSet    1.7 ms`,
)}
<p>For each row, <code>contains</code> reads the whole list again. The rows grew 80 times, and the time grew several thousand times. The 7 seconds in the incident are more than the 2.8 measured alone because five such requests shared two cores.</p>
${fig(640, 214, 'Causal chain: import adds 40,000 rows, duplicate check reads the list for every row, connection stays held for 7 seconds, five requests use all connections, every customer waits', 'Trigger on the left, harm on the right. Each arrow is supported by a measurement above. Any box between them is a place to break the chain.', BX(10, 40, 108, 74, 'Import: one|customer has|40,000 rows') + AR('M118 77H134') + BX(138, 40, 108, 74, 'Check reads|whole list for|each row', 'hot') + AR('M246 77H262') + BX(266, 40, 108, 74, 'Connection|held about|7 seconds') + AR('M374 77H390') + BX(394, 40, 108, 74, '5 of 5|connections|in use') + AR('M502 77H518') + BX(522, 40, 108, 74, 'Everybody|waits', 'field') + T(10, 150, 'Trigger') + T(138, 150, 'Defect') + T(266, 150, 'Condition') + T(394, 150, 'Shared limit') + T(522, 150, 'Harm') + T(10, 194, 'A review that names only the first box will not prevent the next incident.'))}
<h2>Step 6: stop the harm, then fix</h2>
<p>You could have stopped the harm at step 3, as soon as you had the customer's name. Allow that customer one statement at a time, and refuse the rest:</p>
${code(
  'Real output: a limit for one customer, and then the real fix',
  `limit  t=15s done=486 p50=    8 p99=   21 ms  refused=13 pool free=4 waiting=0
limit  t=30s done=487 p50=    8 p99=   19 ms  refused=15 pool free=4 waiting=0

fix    t=15s done=500 p50=    8 p99=   13 ms  refused=0  pool free=4 waiting=0
fix    t=30s done=500 p50=    8 p99=   11 ms  refused=0  pool free=4 waiting=0`,
)}
<p>The fix is <code>new ArrayList&lt;&gt;(new LinkedHashSet&lt;&gt;(rows))</code>. It keeps the order and reads each row once.</p>
<p><b>What the fix leaves open:</b> the connection is still held while Java code runs. Nothing limits the number of rows, so a much larger customer can still fill the memory. The queue in front of the 16 threads has no limit, so requests waited there far longer than the 3 second pool timeout. And one customer can still take all shared connections by another route.</p>
${coach('Write the cause as a chain with a number on each link. If you cannot give the number, that link is still a guess, and it is the next thing to measure.')}
${ex('incident5', 'The next link', '<p>After the fix, the same customer grows to 4 million rows. Requests from all customers become slow again, but this time CPU is moderate, and the GC log is full. Write the new chain with one measurement per link. Then say which link you would break.</p>', '<p><b>Chain:</b> 4 million rows (<code>rows</code> in the log) → lists of strings with hundreds of MB per request (allocation in JFR, or two histograms) → the heap after GC is close to the limit (GC log, after the arrow) → long pauses (pause times) → all customers wait, because pauses stop every thread (p99 for all routes at the same moments).</p><p><b>Break it at the first link:</b> read and write the statement in pages or as a stream, and set a maximum number of rows for the interactive route. Move larger statements to a background job with its own pool.</p><p><b>Not enough:</b> a bigger heap. It moves the limit, and the next customer reaches it. Notice that the second incident has a different defect but the same condition: one customer can use up something that everyone shares.</p>')}
${recap(['An exhausted pool tells you where requests wait, not why.', 'Raising the pool turned a slow service into a dead one, because the limit was protecting it.', 'A complete cause explains both what is slow and why it began now.', 'Stop the harm as soon as you know the noisy customer. You do not need the root cause for that.'])}`,
        q: {
          s: 'Why did raising the pool from 5 to 16 stop the service completely?',
          o: [
            [
              'The database could not handle sixteen connections at once',
              'The database part stayed at 8 ms. The time went into Java code.',
            ],
            [
              'Creating the eleven extra connections used up the CPU',
              'The CPU time was in ArrayList.contains, not in creating connections.',
            ],
            [
              'Every request thread could now be caught by the slow work',
              'Correct. The small pool had limited the heavy work to five threads.',
            ],
          ],
          a: 2,
        },
        src: [
          [
            'Oracle JDK 21 Troubleshooting Guide: Diagnostic Tools',
            'https://docs.oracle.com/en/java/javase/21/troubleshoot/diagnostic-tools.html',
          ],
          ['Oracle JDK 21: the jcmd command', 'https://docs.oracle.com/en/java/javase/21/docs/specs/man/jcmd.html'],
        ],
      },

      {
        part: 'Improve',
        t: 'Alerts worth waking for',
        min: 18,
        goal: 'Set a target that users would recognise, and page on how fast you are using up the allowed failures.',
        body: `
<p>"CPU above 80% for five minutes" woke someone at 02:12. A batch job was running, and no user noticed. The same person was woken at 02:40, 03:15 and 04:05. At 04:50 a real alert came, and it was muted with the others. An alert that needs no action does harm twice: once tonight, and again when a real one is ignored.</p>
<h2>Three questions before an alert may wake a person</h2>
<ul>
<li>Is a user hurt now, or will one be hurt within hours?</li>
<li>Can the person who wakes up do something about it?</li>
<li>Can it not wait until morning?</li>
</ul>
<p>Three times yes: page. Otherwise make it a ticket or a line on a dashboard. High CPU usually fails the first question. A disk that will be full in 40 minutes passes all three, although no user is hurt yet, so "only page on symptoms" is a guide and not a law.</p>
<h2>A service level objective in plain words</h2>
<p>A service level objective (SLO) is a promise with a number. For the statements service: "Over 30 days, 99.9% of statement requests get a correct answer within 500 ms, measured at the load balancer." The remaining 0.1% is the error budget. In 30 days it equals 43.2 minutes of total failure, or many hours of partial failure.</p>
<p>The definition of a good request matters more than the number of nines. Three decisions that people skip:</p>
<ul>
<li><b>Count slow answers as bad.</b> The incident in chapter 5 returned only a few errors. Most of the harm was correct answers after 10 seconds.</li>
<li><b>Count refused requests as bad.</b> The per-customer limit in chapter 5 kept p99 low by refusing requests. That was the right decision, but that customer was still hurt.</li>
<li><b>Measure outside your process.</b> A stuck process reports nothing.</li>
</ul>
<h2>Page on speed, not on a threshold</h2>
<p>"Page if errors are above 0.1%" fires on every small bump. Instead, measure how fast the budget is being used. A burn rate of 1 uses it up in exactly 30 days. A burn rate of 14.4 uses 2% of it in one hour. Google's SRE Workbook recommends this starting point for a 99.9% target:</p>
${table(
  ['Action', 'Burn rate', 'Long window', 'Short window', 'Budget used'],
  [
    ['Page', '14.4', '1 hour', '5 minutes', '2%'],
    ['Page', '6', '6 hours', '30 minutes', '5%'],
    ['Ticket', '1', '3 days', '6 hours', '10%'],
  ],
)}
<p>Both windows must be over the limit. The long window shows that the problem is large enough. The short window shows that it is <b>still happening</b>, so the alert stops soon after the recovery. How long would you wait for this page? I calculated it for a constant error rate:</p>
${code(
  'Real output of Burn.java (exact windows, no scrape or notification delay)',
  `error rate   burn       page 14.4x (1h, 5m)    page 6x (6h, 30m)      30-day budget gone in
100.0%       1000x      1 min                  3 min                  0.7 h
10.0%        100x       9 min                  22 min                 7.2 h
2.0%         20x        44 min                 109 min                36.0 h
1.0%         10x        never                  217 min                72.0 h
0.5%         5x         never                  never                  144.0 h
0.2%         2x         never                  never                  360.0 h`,
)}
<p>Read the last rows as a decision, not as a gap. At 0.5% errors nobody is woken, and the ticket rule opens a ticket within a day. If that feels wrong for payments, the honest answer is a stricter SLO, not a secret extra alert.</p>
${fig(640, 226, 'Alert with two windows: errors start, the short window crosses first, the page fires when the long window crosses too, and it stops soon after errors end', 'The long window decides when to wake you. The short window decides when to stop.', BX(170, 30, 250, 34, 'errors 10%', 'hot') + T(20, 52, 'What happens') + BX(182, 82, 262, 34, 'over the limit', '') + T(20, 104, '5 minute window') + BX(228, 134, 396, 34, 'over the limit for much longer', '') + T(20, 156, '1 hour window') + BX(228, 184, 216, 34, 'page is active', 'field') + T(20, 206, 'Both together'))}
${code(
  'Prometheus rule (not run here: the metric names are examples)',
  `- alert: StatementsBudgetBurn
  expr: |
    ( sum(rate(statements_bad_total[1h])) / sum(rate(statements_total[1h])) > 14.4 * 0.001 )
    and
    ( sum(rate(statements_bad_total[5m])) / sum(rate(statements_total[5m])) > 14.4 * 0.001 )
  labels: { severity: page }
  annotations:
    harm: "Statement requests fail or take longer than 500 ms"
    first_action: "Runbook step 1: find the customer with the most build time"

- alert: StatementsNoTraffic          # zero divided by zero never fires the rule above
  expr: sum(rate(statements_total[10m])) == 0 or absent(statements_total)
  labels: { severity: page }`,
)}
<h2>Where this breaks</h2>
<p><b>Low traffic.</b> With 60 requests per hour, one failure is 1.7% of the hour and 20% of five minutes. Both are over 1.44%, so a single failed request wakes you. The workbook suggests artificial traffic, joining several small services into one target, or a longer window. My judgement for small internal tools: alert on three failures in a row from a synthetic check, and stop there.</p>
<p><b>Silence.</b> If nothing arrives, or nothing is reported, the division has no result, and no alert fires. The second rule covers this. Also export the counter of bad requests from the start with the value 0. If it does not exist yet, the first rule has no result. For a service that is quiet at night, "no traffic" would page every night. Send synthetic requests instead, so that zero always means broken.</p>
<p><b>One large customer.</b> A customer with 0.05% of your traffic can be completely down without moving a 99.9% target. If the contract matters, run a check for that customer.</p>
<p><b>Agreement.</b> An SLO that only engineers know changes nothing. Agree in advance what happens when the budget is gone, for example that the next sprint starts with reliability work. If product will not agree to any consequence, you have a graph and not an objective.</p>
${coach('For each page in the last month, write what the person did. If the answer is "looked at it, and it went away", delete the alert or make it a ticket this week. Do not raise its threshold and hope.')}
${ex('incident6', 'Would it wake you?', '<p>A service has a 99.9% SLO and 200 requests per second. (a) A bad pod out of 20 fails every request it gets. Which rule fires, and after how long? (b) The pod is removed after 25 minutes. How much of the 30-day budget is gone? (c) Would "CPU above 80%" have helped?</p>', '<p><b>(a)</b> One of 20 pods is 5% of requests, so the burn rate is 50. The one-hour window must reach 1.44%: 1.44 / 5 × 60 = 17.3 minutes. The five-minute window crosses after 1.4 minutes. So the page comes after about 18 minutes, plus scrape and notification delay. A health check should remove the pod before that.</p><p><b>(b)</b> 25 minutes at 5% equals 1.25 minutes of total failure. 1.25 / 43.2 = 2.9% of the budget.</p><p><b>(c)</b> No. A pod that fails fast usually uses less CPU, not more. Worse, a load balancer that prefers the least busy pod may send it <i>more</i> traffic, and then the 5% becomes larger.</p>')}
${recap(['Wake a person only for user harm that needs action now.', 'Define a good request as correct, fast, and measured outside the process.', 'Use a long window to prove size and a short window to prove that it continues.', 'Zero requests gives no error rate. Alert on silence separately.', 'Small services need another method, because one failure is already a high percentage.'])}`,
        q: {
          s: 'Why does a burn rate page also check a short window, such as 5 minutes?',
          o: [
            [
              'So that the page fires sooner when a large outage begins',
              'It cannot. Both windows must be over the limit, so the long one decides when it fires.',
            ],
            [
              'So that the page stops soon after the errors have ended',
              'Correct. The one-hour window stays high long after recovery, but the short one drops quickly.',
            ],
            [
              'So that a short spike is caught even if the hour looks fine',
              'No. When the hour is under the limit, this rule stays silent on purpose.',
            ],
          ],
          a: 1,
        },
        src: [
          ['Google SRE Workbook: Alerting on SLOs', 'https://sre.google/workbook/alerting-on-slos/'],
          ['Prometheus: Histograms and summaries', 'https://prometheus.io/docs/practices/histograms/'],
        ],
      },

      {
        part: 'Improve',
        t: 'A review that changes something',
        min: 17,
        goal: 'Turn one bad night into one change that makes the same night impossible, and prove it.',
        body: `
<p>Action items from a review: "Be more careful with large customers. Improve monitoring. Add tests." Three months later the same service fails in the same way. Everyone attended the review, everyone agreed, and nothing in the system was different.</p>
<h2>Blameless is a method, not a courtesy</h2>
<p>Blame has a practical cost: people stop telling you what happened. Then you repair the story and not the system. The SRE book puts the focus on contributing causes and assumes that people acted in good faith with the information they had. So ask what that information was.</p>
${table(
  ['Said in the review', 'What it hides', 'Ask this'],
  [
    [
      '"The developer should have used a set"',
      'The code was correct for 500 rows and passed review',
      'What would have shown us that it fails at 40,000?',
    ],
    [
      '"The on-call engineer raised the pool too quickly"',
      'The alert text said "pool exhausted"',
      'Why was that the obvious action at 3 am?',
    ],
    ['"Human error"', 'The place where the system accepted a mistake', 'What would have stopped the same action by another person?'],
    ['"We were lucky that Arun was awake"', 'A dependency on one person', 'What does Arun know that is not written down?'],
  ],
)}
<p>Blameless does not mean that nobody is responsible. It moves responsibility from the past to the future: someone owns each change, by name, with a date.</p>
<h2>Look for conditions, not for one root cause</h2>
<p>Cloudflare's report on its 2019 outage lists eleven contributing problems. The regular expression is only the first. Others are a CPU protection that had been removed by mistake weeks before, a test suite that could not notice high CPU, a process that sent rules to the whole world at once, and staff who could not reach their own tools. Remove any one of several and the outage is smaller or does not happen.</p>
<p>For chapter 5, use three headings:</p>
<ul>
<li><b>Trigger:</b> the import gave one customer 40,000 rows. It will happen again, and it should: that customer is growing.</li>
<li><b>Defect:</b> the duplicate check reads the whole list for every row.</li>
<li><b>Conditions:</b> one customer can take every connection. Connections are held while Java code runs. No test used large data. The alert named the pool, so the first idea was a bigger pool.</li>
</ul>
<h2>Rank actions by what they need from people</h2>
<p>This ranking is my judgement. An action is stronger when it works although everybody has forgotten the incident.</p>
${table(
  ['Strength', 'Type', 'Example from chapter 5'],
  [
    ['Strongest', 'Makes the harm impossible or small', 'At most 2 of 5 connections for one customer'],
    ['Strong', 'Fails automatically before production', 'A test that counts comparisons'],
    ['Medium', 'Shortens the next incident', 'Log pool_wait_ms and rows for each request'],
    ['Weak', 'Needs somebody to remember', 'A wiki page about large customers'],
    ['None', 'Asks people to be different', '"Be more careful"'],
  ],
)}
<p>Choose two or three actions, not fifteen. A list of fifteen is finished by nobody. Take at least one from the first two rows.</p>
<h2>Prove that the action works</h2>
<p>An action is done when you have seen it stop the original failure. For the defect, write a test that fails on the old code. A test that measures time is unreliable on a busy build server, so count the work instead:</p>
${code(
  'UniqueTest.java, the important part',
  `record Row(String id) {
    @Override public boolean equals(Object o) { comparisons++; return o instanceof Row r && r.id.equals(id); }
    @Override public int hashCode() { return id.hashCode(); }
}
static void check(String name, UnaryOperator<List<Row>> unique) {
    List<Row> rows = new ArrayList<>();
    for (int i = 0; i < 4_000; i++) rows.add(new Row("INV-" + i));
    rows.add(new Row("INV-7"));                       // one real duplicate
    comparisons = 0;
    int size = unique.apply(rows).size();
    long limit = 10L * rows.size();
    // PASS when size == 4_000 and comparisons <= limit
}`,
)}
${code(
  'Real output: old code, then new code',
  `before  unique=4000 comparisons=7,998,008 limit=40,010 FAIL
after   unique=4000 comparisons=1 limit=40,010 PASS`,
)}
<p><b>What this test does not cover:</b> it protects one method. Another loop with the same shape can be written tomorrow. That is why the first action is the limit for each customer: it reduces the harm of slow code that you have not found yet. Test that one in staging, by replaying the incident with the old method.</p>
<h2>Keep the document short</h2>
<p>One page is enough: harm with numbers, a timeline with times, the chain, what helped, what slowed us down, and the actions. The timeline must include the wrong turns. "03:12: raised the pool to 16. 03:14: no requests completed. 03:16: put it back." That line will teach the next person more than the cause will.</p>
<p>Include what went well, and be specific. "The capture script gave us the dumps" is a reason to keep the script on every image.</p>
<h2>When not to write a review</h2>
<p>A review costs several people an hour or more. Decide the triggers in advance, such as user harm above a limit, any lost data, a rollback, or a problem that monitoring missed. For small incidents, a five-line note with one action is better than a full review that nobody reads. But if three small notes describe the same condition, that is your next full review.</p>
${coach('Open the review from six months ago and check whether its actions exist in the code today. If most do not, stop writing new actions. Finish one of those first, and ask what made finishing so hard.')}
${ex('incident7', 'Repair these actions', '<p>Rewrite these actions so that each has a type, an owner and a proof: (1) "Improve pool monitoring." (2) "Train the team on thread dumps." (3) "Add a runbook for statements." Which one would you drop?</p>', '<p><b>(1)</b> "Log <code>pool_wait_ms</code> and <code>rows</code> on each request, and add both to the statements dashboard. Owner: Meera. By: 14 January. Proof: in staging, replay the incident and name the customer from the dashboard in under two minutes." Type: shortens the next incident.</p><p><b>(3)</b> "Change the alert text so that its first line links to one command that lists customers by build time, plus the switch that limits one customer. Owner: Arun. By: 10 January. Proof: somebody from another team uses it in a practice incident without help." Better than a separate runbook, because it appears where people look at 3 am.</p><p><b>(2)</b> Drop it as an action. It depends on memory and has no end. Replace it with the practice incident from (3), where people read a real dump. If you keep it, keep it as a habit of the team, not as the answer to this incident.</p><p><b>Still missing:</b> nothing here limits what one customer can use. Without that action, you have made the next incident shorter but not less likely.</p>')}
${recap(['Blame stops information. Ask what the person could see at that moment.', 'Separate the trigger, the defect and the conditions. Fix at least one condition.', 'Prefer actions that work even when everybody has forgotten the incident.', 'An action is done when you have seen it stop the original failure.', 'Two finished actions are worth more than fifteen planned ones.'])}`,
        q: {
          s: 'Which action from the review reduces the harm of a slow method that nobody has found yet?',
          o: [
            ['A test that counts comparisons in the duplicate check', 'It protects this one method. Another slow method would pass.'],
            [
              'A dashboard that shows rows and wait time per customer',
              'It helps you to find the next problem sooner, but the harm still happens.',
            ],
            [
              'A limit on how many connections one customer can hold',
              'Correct. It works whatever the slow code is, because it protects the shared resource.',
            ],
          ],
          a: 2,
        },
        src: [
          ['Google SRE Book: Postmortem Culture', 'https://sre.google/sre-book/postmortem-culture/'],
          [
            'Cloudflare: details of the outage on July 2, 2019',
            'https://blog.cloudflare.com/details-of-the-cloudflare-outage-on-july-2-2019',
          ],
        ],
      },
    ],

    lab: {
      kind: 'review',
      t: 'Review the endpoint that will page you',
      min: 25,
      lang: 'Java',
      intro:
        '<p>This class goes live tomorrow. It runs on Java 21 with Spring Boot 3, on 8 instances with a 2 GB heap each. At month end, 300 requests per second arrive in total, and most of them ask for an invoice that is not in the cache yet. There are 60,000 customers and about 2 million invoices, and a PDF is about 200 KB. An issued invoice never changes. The tax service usually answers in 150 ms, but it has slow days. The liveness probe has a timeout of 1 second, and three failures restart the container.</p><p>Select the lines that will cause an incident, or that will make one harder to understand. The connection pool settings and client timeouts are in the comments. They are facts, not lines to select.</p>',
      code: [
        '@Service',
        'class InvoiceService {',
        '    private static final Logger log = LoggerFactory.getLogger(InvoiceService.class);',
        '    private final DataSource dataSource;   // HikariCP, 10 connections, 30 s connection timeout',
        '    private final TaxClient tax;           // HTTP client: connect 1 s, read 2 s',
        '    private final MeterRegistry metrics;',
        '    private final Map<String, byte[]> pdfCache = new ConcurrentHashMap<>();',
        '',
        '    InvoiceService(DataSource dataSource, TaxClient tax, MeterRegistry metrics) {',
        '        this.dataSource = dataSource;',
        '        this.tax = tax;',
        '        this.metrics = metrics;',
        '    }',
        '',
        '    byte[] pdf(String customerId, String invoiceId) {',
        '        String key = customerId + "/" + invoiceId;',
        '        byte[] cached = pdfCache.get(key);',
        '        if (cached != null) return cached;',
        '        long start = System.nanoTime();',
        '        try {',
        '            Connection c = dataSource.getConnection();',
        '            PreparedStatement ps = c.prepareStatement(',
        '                "select number, amount from invoice where id = ? and customer_id = ?");',
        '            ps.setQueryTimeout(2);',
        '            ps.setString(1, invoiceId);',
        '            ps.setString(2, customerId);',
        '            Invoice invoice = Invoice.from(ps.executeQuery());',
        '            BigDecimal rate = tax.rateFor(customerId);',
        '            byte[] pdf = PdfRenderer.render(invoice, rate);',
        '            c.close();',
        '            pdfCache.put(key, pdf);',
        '            return pdf;',
        '        } catch (Exception e) {',
        '            log.warn("could not create invoice pdf");',
        '            return new byte[0];',
        '        } finally {',
        '            metrics.timer("invoice.pdf", "customer", customerId)',
        '                   .record(System.nanoTime() - start, TimeUnit.NANOSECONDS);',
        '        }',
        '    }',
        '',
        '    /** Called by the Kubernetes liveness probe every 10 s. */',
        '    boolean alive() {',
        '        try (Connection c = dataSource.getConnection()) {',
        '            return c.isValid(1);',
        '        } catch (SQLException e) {',
        '            return false;',
        '        }',
        '    }',
        '}',
      ],
      need: 3,
      defects: [
        {
          l: [21, 30],
          sev: 'Critical',
          n: 'The connection is lost when anything fails',
          d: 'close() runs only on the success path. If the query, the tax call or the PDF code throws, the connection never returns to the pool. A test with a fake data source showed it: 10 failed tax calls left 10 connections open. After that, this instance cannot serve any invoice, and a thread dump shows only waiting threads.',
          fix: 'Open the connection, statement and result set in try-with-resources, so that every path closes them.',
          ai: true,
        },
        {
          l: [28, 29],
          sev: 'High',
          n: 'A remote call while holding a connection',
          d: 'Each instance gets about 37 requests per second. At 150 ms for the tax call, about 6 connections are in use. When the tax service needs 2 seconds, 75 would be needed, and the pool has 10. A slow partner then stops your own database work, even after the leak is fixed. Creating the PDF holds the connection longer as well.',
          fix: 'Read the invoice, close the connection, and only then call the tax service and create the PDF.',
          ai: false,
        },
        {
          l: [31],
          sev: 'Critical',
          n: 'A cache that never removes anything',
          d: 'Two million PDFs of 200 KB are about 400 GB, and the heap is 2 GB. At 37 new PDFs per second, the heap of an instance fills in about 5 minutes. A class histogram would show byte arrays growing, but not why.',
          fix: 'Use a cache with a maximum total size, or store the PDFs in object storage and keep none in memory.',
          ai: true,
        },
        {
          l: [33, 34, 35],
          sev: 'High',
          n: 'A failure that looks like success',
          d: 'The caller receives an empty PDF with status 200. Error-rate alerts stay silent, and customers find the outage for you. The log line has no exception, no invoice id and no customer, so it cannot answer any question later.',
          fix: 'Log the exception with both ids, then throw, so that the endpoint returns a 5xx and the error counts against the SLO.',
          ai: false,
        },
        {
          l: [37],
          sev: 'Medium',
          n: 'Customer id as a metric label',
          d: 'Each customer creates its own set of time series on each instance: 60,000 customers times 8 instances is 480,000 combinations, before counting statistics or buckets. This can overload the monitoring system in the middle of the incident it should explain.',
          fix: 'Label the timer with an outcome such as ok or error. Write the customer id in the request log line.',
          ai: false,
        },
        {
          l: [44, 45],
          sev: 'High',
          n: 'A liveness probe that depends on the database',
          d: 'When the pool is empty, this method waits up to 30 seconds for a connection, and the probe gives up after 1. After three failures the container restarts. A slow database therefore restarts all 8 instances at almost the same time and deletes the evidence. Restarting this process cannot repair a database.',
          fix: 'Let liveness check only the process itself. Check dependencies in readiness, with care, or with a separate alert.',
          ai: false,
        },
      ],
      decoys: {
        16: 'The key contains both the customer and the invoice, so one customer cannot read the cached PDF of another.',
        19: 'nanoTime is right for measuring durations. Starting after the cache check means that the timer covers only cache misses, which is what you want to know here.',
        22: 'The statement is not closed explicitly, but it is released when its connection is closed. The missing close of the connection is the real problem.',
        24: 'A query timeout of 2 seconds is good. It limits how long one query can hold a connection.',
      },
    },

    exam: [
      [
        'Two people suggest different fixes at 03:10, and both look safe. As commander, what do you do?',
        [
          'Apply both now, because the time to recovery matters most',
          'Apply one, watch the user graph for a set time, then decide',
          'Wait until the team agrees on which cause is more likely',
        ],
        1,
        'One action at a time shows you what worked. Waiting for agreement on the cause leaves users hurt while people discuss.',
      ],
      [
        'Your team deploys 40 times a day. A deploy happened 20 minutes before the incident. How strong is that clue?',
        [
          'Weak, because most random moments also have a recent deploy',
          'Strong, because deploys cause most of the incidents in a team',
          'Useless, so do not spend any time on a rollback in this case',
        ],
        0,
        'With that many deploys, a recent one is nearly always there. A quick, safe rollback can still be a good action, but it is not evidence about the cause.',
      ],
      [
        'Each of ten pods reports its own p99. How do you get the p99 of the service?',
        [
          'Take the average of the ten values, weighted by traffic',
          'Take the highest of the ten values, to be on the safe side',
          'Add the histogram buckets of all pods and compute it once',
        ],
        2,
        'Percentiles cannot be averaged, with or without weights. The highest value helps you to find a sick pod, but it is not the p99 of the service.',
      ],
      [
        'A histogram shows 300 MB of byte arrays. What is your next step to find a leak?',
        [
          'Take a second histogram later and compare your own classes',
          'Look for byte arrays in the code, since they use the most',
          'Raise the heap limit and see whether the arrays stop growing',
        ],
        0,
        'Byte arrays are at the top of nearly every histogram. Growth between two histograms, and above all growth of your own classes, tells you what is accumulating.',
      ],
      [
        'Requests are slow for one second in every ten. One thread dump looks normal. What does that prove?',
        [
          'Threads are not the problem, so look at the network next',
          'The dump was taken too late, so the evidence is now gone',
          'Very little, so use a recording that covers a longer time',
        ],
        2,
        'A dump shows one moment. In chapter 4, five of six dumps missed a lock that the recording caught 133 times.',
      ],
      [
        'The pool is exhausted. Five threads hold connections and burn CPU in your code. What happens if you triple the pool?',
        [
          'Waiting ends, because each request can get a connection',
          'More threads burn the same CPU, and fewer requests finish',
          'Nothing changes, because the pool is not the slow part here',
        ],
        1,
        'In chapter 5 this change stopped the service completely. The small pool had limited how many threads could do the heavy work.',
      ],
      [
        'An internal tool gets 60 requests per hour and has a 99.9% SLO. Which alert do you choose?',
        [
          'A 14.4 burn rate over 1 hour and 5 minutes, as recommended',
          'CPU and memory limits, since there is so little traffic',
          'A synthetic check that pages after three failures in a row',
        ],
        2,
        'At this traffic, one failed request is 1.7% of an hour and 20% of five minutes, so the burn rate rule pages for one failure. A synthetic check gives you a steady signal.',
      ],
      [
        'Which of these review actions is most likely to prevent the harm next year?',
        [
          'A limit in code on what one customer can use at a time',
          'A training session on data structures for all developers',
          'A detailed runbook that describes how this incident went',
        ],
        0,
        'The limit works even when everybody has forgotten the incident. Training and runbooks depend on memory. They can help, but they should not be the only action.',
      ],
    ],

    project: {
      t: 'Break your own service, and let a colleague find out why',
      time: '4 h',
      why: 'You learn whether your evidence is good enough only when somebody who does not know the fault tries to use it. Do this in a test environment with artificial data, never in production.',
      steps: [
        'Choose one service that you own. In a test environment, turn on a continuous flight recording and a GC log. Install a capture script and time it. Run it as the user and in the container image that you use in production.',
        'Prepare one fault behind a switch: a connection that is not returned on an error, a cache without a limit, or a slow method for one large customer. Write the expected chain, seal it, and do not tell your colleague which fault you chose.',
        'Send steady traffic and switch the fault on. Your colleague commands, writes down hypotheses with predictions, and must reduce the harm before looking for the cause. You only observe and write the timeline.',
        'Write the one-page review together. Compare the chain that was found with the sealed one. List each question that the logs, metrics or dumps could not answer.',
        'Finish one action from the two strongest types, then replay the same fault. Attach the numbers from before and after.',
      ],
      done: [
        'The timeline shows when harm was reduced and when the cause was proved, as two separate times',
        'At least three hypotheses have a prediction and a result, and at least two of them are dead',
        'Each link of the chain has a measurement from your own run',
        'A replay of the same fault shows less harm than the first run',
      ],
      tplName: 'INCIDENT.md',
      tpl: `# Incident: <service>, <date>, times in IST

Commander:            Changes production:            Updates:

## Harm
Who was hurt, how many, from when until when:
SLO budget used:

## Actions during the incident (one at a time)
| Time | Action | Expected result by | Real result | Undone? |
|---|---|---|---|---|

## Hypotheses
| Mechanism | If true, we must see | Cheapest check | Result: dead / weak / alive |
|---|---|---|---|

## Evidence saved
Thread dumps (3) / top -H / JFR / GC log / request log query:

## Chain (a number on each link)
Trigger -> defect -> condition -> shared limit -> harm

## What slowed us down
Include the wrong turns and what we could see at that moment.

## Actions (three at most)
| Action | Type: limits harm / fails before production / shortens | Owner | Date | Proof |
|---|---|---|---|---|

Replay result, before and after:`,
    },

    cases: [
      {
        t: 'More connections, please',
        ch: 4,
        ctx: 'It is 03:20. The orders service runs on 12 pods with a pool of 10 each. PostgreSQL allows 300 connections. All pods report "connection timeout", and CPU is at 4%. Three thread dumps from one pod show 50 request threads waiting in getConnection and no thread inside a query or a transaction. A colleague opens this pull request.',
        code: `
 spring:
   datasource:
     hikari:
-      maximum-pool-size: 10
+      maximum-pool-size: 40`,
        o: [
          'Approve. The dumps prove that the pool is too small',
          'Block. Forty connections need a longer timeout as well',
          'Block. Connections are being lost, and 480 will not fit',
          'Approve. It is a safe way to gain time until morning',
        ],
        a: 2,
        ai: 0,
        why: 'Fifty threads are waiting and nobody holds a connection, so connections were borrowed and never returned. A larger pool will be lost in the same way. And 12 pods with 40 each is 480, above the database limit of 300, so other services that use this database could fail too. A restart, one pod at a time and after a capture, gives you more time than this change.',
        fix: `
# 1. Save the dumps, then restart the pods one by one. This returns the lost connections.
# 2. Log a possible leak when a connection is out of the pool too long (off by default):
spring.datasource.hikari.leak-detection-threshold: 10000   # ms, check your HikariCP version
# 3. Find the path that skips close(), and use try-with-resources there.`,
        rule: 'Before raising a pool limit, count the threads that hold something from it. If there are none, you have a leak, and a larger pool only delays the failure.',
        ask: 'Do we know the total of all our pools compared with what the database allows?',
      },
      {
        t: 'Always recording',
        ch: 4,
        ctx: 'A pull request adds these options to all 20 pods of a Java 21 service with a p99 of 180 ms and an SLO of 500 ms. The heap is 2 GB, the memory limit is 3 GB, and typical memory use is 2.4 GB. The pods have 2 GB of temporary disk, almost empty. The change went through a one-week test on two pods, and latency and CPU stayed the same.',
        code: `
 JAVA_OPTS="-Xmx2g \\
+  -XX:StartFlightRecording=settings=default,maxage=30m,maxsize=200m \\
+  -Xlog:gc*:file=/tmp/gc.log:time,uptime,level,tags:filecount=5,filesize=20m"`,
        o: [
          'Block. Flight recording is a tool for test systems only',
          'Approve. It is limited in size and was measured first',
          'Block. It should start only when an incident begins',
          'Block. Use the profile settings to get more detail',
        ],
        a: 1,
        ai: 0,
        why: 'Oracle describes Flight Recorder as suitable for production and recommends the default settings for low overhead. The disk use is limited to a few hundred MB in total, and the team measured the cost on its own service. Starting it during an incident would miss how the incident began, which is the part you need most.',
        fix: '',
        rule: 'Keep a small, limited flight recording running at all times. Evidence from before the alert cannot be collected after it.',
        ask: 'If a pod became slow right now, what evidence from ten minutes ago would we have?',
      },
      {
        t: 'Two windows',
        ch: 6,
        ctx: 'An alert for the search API: 200 requests per second, day and night, with a 99.9% SLO. Bad requests are counted at the load balancer and include answers slower than 500 ms. A separate alert covers missing traffic, and another rule already opens a ticket for slow damage. This rule replaces "p99 above 500 ms for 1 minute", which fired 31 times last month. Three of those pages needed action.',
        code: `
- alert: SearchBudgetBurn
  expr: |
    ( sum(rate(search_bad_total[1h])) / sum(rate(search_total[1h])) > 14.4 * 0.001 )
    and
    ( sum(rate(search_bad_total[5m])) / sum(rate(search_total[5m])) > 14.4 * 0.001 )
  labels: { severity: page }`,
        o: [
          'Block. Add "for: 10m" so that short spikes stay silent',
          'Block. The limit should be 0.1%, the same as the SLO',
          'Block. One hour is too long to notice a full outage',
          'Approve. It pages on user harm that is still going on',
        ],
        a: 3,
        ai: 0,
        why: 'The long window already keeps short spikes silent, so an extra delay only makes real pages later. A full outage passes both limits after about one minute, because 100% errors quickly fill 1.44% of an hour. A limit equal to the SLO would page for tiny problems. What this rule does not catch is slow damage, such as 0.5% errors for days. The ticket rule covers that.',
        fix: '',
        rule: 'Page on how fast the error budget is used, with a long window for size and a short one for "still happening". Send slow damage to a ticket.',
        ask: "Which of last month's pages led to an action, and what happened to the others?",
      },
      {
        t: 'A heap dump, just in case',
        ch: 4,
        ctx: 'A Java 21 service fails with OutOfMemoryError about once a week. The heap is 12 GB and is nearly full when it happens. Kubernetes gives the container a temporary storage limit of 4 GB, and /tmp is on that storage. On this cluster, a pod that goes over the limit is evicted, and its files are deleted. There is no other volume.',
        code: `
 JAVA_OPTS="-Xmx12g \\
+  -XX:+HeapDumpOnOutOfMemoryError \\
+  -XX:HeapDumpPath=/tmp/dumps"`,
        o: [
          'Block. The dump will not fit, and its pod will be evicted',
          'Approve. It costs nothing until the memory runs out',
          'Block. A heap dump cannot be written when memory is full',
          'Approve. The dump will show what filled up the memory',
        ],
        a: 0,
        ai: 3,
        why: 'A dump has about the size of the objects in the heap, so close to 12 GB here. It passes the 4 GB limit while it is being written, and the pod is evicted together with the dump. You learn this only after a week of waiting. Also, the JVM does not stop after an OutOfMemoryError by default, so a half-working process may continue to answer. A dump contains customer data, so its storage needs the same access rules as the database.',
        fix: `
 JAVA_OPTS="-Xmx12g \\
   -XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/dumps \\
   -XX:+ExitOnOutOfMemoryError"
# /dumps: a mounted, access-controlled volume with more than 12 GB free.
# Tested on a 64 MB heap: the dump is written first, then the process exits with code 3.
# An existing file is not overwritten. In a container the PID is often the same after a restart,
# so the file name is too. Move each dump away, or the next one is lost.`,
        rule: 'Test your evidence path before you need it: is there space, does the file survive the restart, and who may read it?',
        ask: 'Have we ever opened a heap dump that came from a production pod?',
      },
    ],
  });
})();
