(() => {
  const { esc, code, table, coach, ex, recap, fig, T, BX, AR, course } = KIT;
  course({
    id: 'threads',
    name: 'Java concurrency without surprises',
    path: 'Java',
    level: 'Senior',
    line: 'Find the concurrency defects your tests pass over, prove them with a small program, and choose a fix whose cost you can explain.',
    time: '7 chapters: about 1 h of reading, 3 h of exercises, 4 h project',
    full: true,
    metric: 'Concurrency defects found in production per quarter',
    unit: '',
    guard: 'p95 response time under normal load',
    outcomes: [
      'Turn a race that fails once in 20,000 runs into one that fails every time',
      'Choose pool size, queue size and rejection from arrival rate and an agreed wait',
      'Decide whether virtual threads help a service, on JDK 21 and on JDK 24 or later',
      'Read a thread dump and tell a deadlock from a starved pool or a pinned carrier',
    ],
    lessons: [
      {
        part: 'Shared state',
        t: 'The race your tests pass over',
        min: 9,
        goal: 'Spot the three race shapes in a diff and widen the gap until the failure is certain.',
        body: `
<p>A coupon can be used once. A developer writes a test: 8 threads, one coupon, all released together. It passes. They run it 1,000 times. It still passes. The code is wrong, and the festival sale will find out.</p>
<p>Here is that code, and what happened when we ran it.</p>
${code(
  'Window.java, the part that matters',
  `
if (left[0] > 0) {                    // check
    if (gapMicros > 0) TimeUnit.MICROSECONDS.sleep(gapMicros);
    left[0]--;                        // act
    return true;
}
return false;`,
)}
${code(
  'Output: JDK 21.0.13, 2 cores, x86',
  `
gap    0 us: 0 of 20000 rounds gave the coupon out twice or more, worst 1
gap    0 us: 0 of 20000 rounds gave the coupon out twice or more, worst 1
gap    0 us: 1 of 20000 rounds gave the coupon out twice or more, worst 2
gap 2000 us: 500 of 500 rounds gave the coupon out twice or more, worst 8`,
)}
<p>With no gap, one round in 60,000 failed. With a 2 ms gap between the check and the act, all 500 failed, and 8 people got the same coupon. The logic did not change. Only the gap did.</p>
<p>In your service the gap is not a sleep. It is a database read, a log line, a call to a pricing service, or a pause for garbage collection. So a fast unit test measures your laptop, not your risk.</p>
${fig(
  620,
  236,
  'Timeline: thread A checks and sees one coupon, thread B checks and also sees one, then both act',
  'Both threads check before either one acts. The longer the gap, the more threads fit into it.',
  T(20, 62, 'Thread A') +
    T(20, 142, 'Thread B') +
    BX(110, 36, 130, 44, 'left is 1, go on') +
    BX(420, 36, 130, 44, 'left becomes 0', 'hot') +
    BX(250, 116, 130, 44, 'left is 1, go on') +
    BX(470, 116, 130, 44, 'left becomes -1', 'hot') +
    AR('M240 58H416') +
    AR('M380 138H466') +
    AR('M110 200H600') +
    T(110, 224, 'time') +
    T(262, 30, 'the gap'),
)}
<h2>Three shapes to look for</h2>
<h3>Check, then act</h3>
<p>The code reads something, decides, then changes it. <code>if (!map.containsKey(k)) map.put(k, v)</code> is one. So is "find by email, then insert". Between the two steps the answer can go out of date.</p>
<h3>Read, modify, write</h3>
<p><code>count++</code> is three steps. We ran two threads, each adding 1,000,000 times, to a plain field, a volatile field and an AtomicInteger.</p>
${code(
  'Lost.java, 5 runs in one JVM. The right answer is 2,000,000',
  `
run 1  plain=1,851,833  volatile=1,995,593  atomic=2,000,000
run 2  plain=1,968,843  volatile=1,969,959  atomic=2,000,000
run 3  plain=1,997,636  volatile=1,997,841  atomic=2,000,000
run 4  plain=1,997,488  volatile=1,997,703  atomic=2,000,000
run 5  plain=1,999,751  volatile=1,814,982  atomic=2,000,000`,
)}
<p>Look at run 5. The volatile field did worse than the plain one. Volatile makes each read and each write visible. It does not join them into one step.</p>
<h3>Sharing an object that was not made for it</h3>
<p>A static <code>SimpleDateFormat</code> looks like a constant. It keeps working state inside. We parsed 100,000 dates on 4 threads and compared each result with <code>LocalDate</code>.</p>
${code(
  'Sdf.java, 3 runs',
  `
100000 parses, 4 threads: wrong date silently=1543 exceptions={NumberFormatException=95}
100000 parses, 4 threads: wrong date silently=2420 exceptions={NumberFormatException=124}
100000 parses, 4 threads: wrong date silently=2560 exceptions={NumberFormatException=276, ArrayIndexOutOfBoundsException=4}`,
)}
<p>For each exception there were at least nine wrong dates with no error at all. If you see an odd <code>NumberFormatException</code> in the logs, don't add a retry. Ask how many wrong values were saved that day. <code>DateTimeFormatter</code> can't be changed after it is built, so you can share it.</p>
<h2>Make the failure certain first</h2>
<p>Before you fix a race, widen it. Put a short sleep or a latch between the check and the act, in a test copy of the class or through a fake dependency. A fake repository that waits 2 ms is often enough. Now the test fails every time, and it can prove your fix.</p>
<p>The fix is to make the check and the act one step. Where depends on who shares the state.</p>
${table(
  ['State lives in', 'One-step tool', 'What it costs'],
  [
    ['One field in one JVM', '<code>AtomicInteger</code>, compare and set', 'Works for one variable only'],
    ['Several fields in one JVM', 'One lock around all of them', 'Callers wait. Every access must use the same lock'],
    ['Many instances', 'Conditional update or a unique constraint', 'A round trip, and you must handle "0 rows changed"'],
  ],
)}
<p>The last row matters most. If you run three instances, an AtomicInteger gives you three separate counters. No Java lock fixes that. We did not test the database route here.</p>
<p>We also ran a compare and set version of the coupon: 0 bad rounds in 60,000. That number alone proves little, because the broken version also showed 0 in two of its three batches. You trust the fix because <code>compareAndSet</code> has no gap, not because a test was green.</p>
${coach('In review, put your finger on the line that decides and the line that changes. Then ask: "What can happen between these two?" If the answer includes the word "nothing", ask who guarantees it.')}
${ex(
  'threads1',
  'The invoice number',
  `<p>This runs on one instance. <code>last</code> is an <code>AtomicLong</code>. A teammate says it is safe because the class is atomic. Find the race, say how you would make it fail every time, and give the fix. Then say what changes when you add a second instance.</p>${code(
    'InvoiceNumbers.java',
    `
long next() {
    if (last.get() >= yearEnd) throw new RangeExhausted();
    last.set(last.get() + 1);
    return last.get();
}`,
  )}`,
  `<p><b>The race.</b> Each call is atomic, but there are four of them. Two threads can both read 41, both set 42 and both return 42. Even with one good increment, the final <code>last.get()</code> could return another thread's number.</p><p><b>Make it fail.</b> Start 8 threads on a barrier and collect the results in a concurrent set. Its size must be 8. In a test copy, split the line that calls <code>set</code>: read the value, wait 2 ms, then set it. The place matters. When we waited there, all 300 rounds gave duplicates. When we waited after the first <code>get()</code>, the range check, none of 300 did, because that wait does not sit between the read and the write that belong together.</p><p><b>Fix.</b> Use the value that the one atomic call returns:</p>${code(
    'One step',
    `
long next() {
    long n = last.incrementAndGet();
    if (n > yearEnd) throw new RangeExhausted();
    return n;
}`,
  )}<p>The remaining weakness: after the range ends, the counter keeps climbing on each failed call. That is harmless here, but it is a choice, so write it down.</p><p><b>Second instance.</b> Both start from their own number and issue duplicates. Move the number to a database sequence or an updated row, and ask the finance team whether gaps are allowed. A sequence can leave gaps.</p>`,
)}
${recap(['A green concurrency test is weak evidence. Our broken coupon passed 59,999 of 60,000 rounds.', 'Widen the gap on purpose, then fix. The same test proves the repair.', 'Volatile does not make <code>count++</code> safe.', 'Shared mutable helpers can return wrong values with no exception.', 'With several instances, the one-step operation must live in the shared store.'])}`,
        q: {
          s: 'A race test with a barrier passes 1,000 times. What do you know?',
          o: [
            [
              'The race is too rare to matter under your real traffic',
              'Real traffic has longer gaps between check and act, so it can fail far more often than the test.',
            ],
            [
              'The barrier has shown that the two steps run as one',
              'A barrier only starts threads together. It says nothing about the steps being joined.',
            ],
            [
              'Very little about its safety, until you have made the gap longer',
              'Right. Our broken code passed almost every round until the gap was 2 ms.',
            ],
          ],
          a: 2,
        },
        src: [
          [
            'Java Language Specification SE 21, chapter 17: Threads and Locks',
            'https://docs.oracle.com/javase/specs/jls/se21/html/jls-17.html',
          ],
          [
            'Oracle core libraries guide, JDK 21: virtual threads (sharing DateTimeFormatter)',
            'https://docs.oracle.com/en/java/javase/21/core/virtual-threads.html',
          ],
        ],
      },
      {
        part: 'Shared state',
        t: 'Who is allowed to see your write?',
        min: 9,
        goal: 'Name the happens-before edge that makes a shared read safe, or show that there is none.',
        body: `
<p>A worker loops until a flag is set. In development it stops at once. In production it never stops, and the deployment tool kills the process after 30 seconds. Someone adds a log line inside the loop to find out why. The bug goes away.</p>
<p>That is not magic. It is a missing rule about who sees what.</p>
${code(
  'Stop.java',
  `
static boolean stop;                       // not volatile

var worker = new Thread(() -> {
    long n = 0;
    while (!stop) n++;
    System.out.println("worker stopped");
});
worker.setDaemon(true);
worker.start();
Thread.sleep(1000);
stop = true;
worker.join(3000);
System.out.println(worker.isAlive() ? "still running 3 s later" : "clean stop");`,
)}
${table(
  ['Version', 'Runs', 'Result'],
  [
    ['Plain field', '10', '10 still running after 3 s'],
    ['Plain field, <code>-Xint</code> (no JIT compiler)', '1', 'Clean stop'],
    ['Plain field, a print call now and then in the loop', '1', 'Clean stop'],
    ['Plain field, <code>Thread.sleep(1)</code> in the loop', '10', '10 clean stops'],
    ['<code>volatile</code> field', '10', '10 clean stops'],
  ],
)}
<p>The JIT compiler saw a loop that never writes <code>stop</code>. It is allowed to read the field once and keep the answer. The three middle rows stopped by luck, not by any rule. The language specification says plainly that <code>sleep</code> gives no visibility, and uses a loop with a sleep as its example of code that might never end. Ours ended 10 times out of 10. "It works here" is not a promise.</p>
<h2>The practical rule</h2>
<p>A write in one thread is sure to be seen by a read in another only if a happens-before edge connects them. You need to know very few edges by heart.</p>
${table(
  ['The writer does', 'The reader does', 'Then the reader sees'],
  [
    ['Writes a volatile field', 'Reads the same field and gets that value', 'That write, and everything the writer did before it'],
    ['Leaves a <code>synchronized</code> block', 'Later enters a block on the same lock', 'Everything done before the release'],
    ['Calls <code>thread.start()</code>', 'Runs in that thread', 'Everything done before start'],
    ['Finishes a thread', 'Returns from <code>join()</code>', 'Everything that thread did'],
    ['Puts a value in a <code>ConcurrentHashMap</code>', 'Gets that value for the key', 'Everything done before the put'],
    [
      'Sets <code>final</code> fields in a constructor',
      'Reads the object, if <code>this</code> did not escape',
      'The right values of the final fields, and of what they pointed to when the constructor ended. Not of other fields',
    ],
  ],
)}
<p>When you review shared state, name the edge out loud. "The put to the get." "The lock on this object." If you can't name one, there is none, however long the code has worked.</p>
<h2>Publishing a whole object</h2>
<p>Unsafe publication means that another thread gets a reference before it is sure to see the fields. We tried to catch it. One thread published 583 million new objects through a plain static field. Another checked them for fields still at zero.</p>
${code(
  'Pub.java, 3 runs of 8 s on x86 (last run with C2 only)',
  `
published=582,940,000 reads=474,734,397,776 half-built=0
published=577,050,000 reads=431,758,119,192 half-built=0
published=398,980,000 reads=331,608,220,000 half-built=0`,
)}
<p>We could not make it fail. Our machine is x86, which keeps stores in order as other cores see them. ARM processors promise less, and we had none to test on. So treat a move from x86 to ARM servers as a change that can expose old mistakes. The language specification does not promise the good result on either one.</p>
<p>This is why you can't settle a visibility question by experiment alone. A failure proves a bug. No failure proves nothing.</p>
<h2>The pattern that removes most of the problem</h2>
<p>Build an object that never changes. Publish it through one volatile field. Read that field once per operation.</p>
${code(
  'Rates.java, the shape to use',
  `
private volatile Map<String, Integer> rates = Map.of();

void refresh() {                        // one writer thread
    rates = Map.copyOf(loadAll());      // build first, publish last
}

int spread() {
    var r = rates;                      // read the field ONCE
    return r.get("sell") - r.get("buy");
}`,
)}
<p>"Once" matters. We ran a writer that always published equal buy and sell rates. The reader compared them. When the reader used the field twice, it mixed two versions in 818,931 of 13,348,450 rounds, and in 934,122 of 15,091,483 rounds in a second run. With one read into a local variable, it never mixed them. Each value was fresh and visible. The pair was still wrong.</p>
<p>One gap in the class above: until the first refresh the map is empty, so <code>spread()</code> throws a <code>NullPointerException</code>. Load the rates once before you accept requests.</p>
<h3>What it costs, and when not to use it</h3>
<p>You copy the whole map for each change. For rates that change every minute, that is nothing. For a map with 5,00,000 entries and 200 updates a second, use a <code>ConcurrentHashMap</code> and accept that readers see entries from different moments. And if two threads can refresh, the slower one can overwrite newer data with older data. Keep one writer, or compare versions under a lock.</p>
${coach('When a teammate says "but I made it volatile", ask one more question: "How many reads and writes belong together?" If the answer is more than one, volatile is not enough.')}
${ex(
  'threads2',
  'Name the edge',
  `<p>For each case, name the happens-before edge, or say that there is none. (1) A thread fills an <code>ArrayList</code>, then does <code>map.put("today", list)</code> on a <code>ConcurrentHashMap</code>. Another thread gets it and reads the list. (2) The same, but the first thread adds one more item after the put. (3) A method sets a plain field <code>total</code>, then sets a volatile <code>ready = true</code>. The reader prints <code>total</code> if <code>ready</code> is true. (4) The reader in case 3 reads <code>total</code> first, then checks <code>ready</code>.</p>`,
  `<ol><li><b>Safe.</b> The edge is the put to the get that returns that value. All adds came before the put.</li><li><b>Not safe.</b> The late add has no edge to the reader. The reader may miss it, or see a list in the middle of growing. Publish <code>List.copyOf(list)</code>, and put a new list for each change.</li><li><b>Safe</b>, if nobody writes <code>total</code> again. The edge is the volatile write to the volatile read, and the write to <code>total</code> came first in program order.</li><li><b>Not safe.</b> The read of <code>total</code> happens before the volatile read, so the edge does not cover it. Order inside each thread is part of the rule. The writer writes the flag last. The reader reads the flag first.</li></ol><p>If you got case 4 wrong, look at your own code for flags that are checked after the data.</p>`,
)}
${recap(['Without a happens-before edge, a write may never be seen. Our plain flag failed 10 times out of 10.', 'A log line, a sleep or a debugger can hide the bug.', 'Failure proves a visibility bug. Success on x86 proves nothing.', 'Prefer an unchangeable object behind one volatile field, and read that field once.', 'Volatile covers each read and write, not a group of them.'])}`,
        q: {
          s: 'A plain boolean stop flag works in all tests because the loop sleeps 1 second. What do you do?',
          o: [
            [
              'Make it volatile, because the sleep promises nothing',
              'Right. The specification gives sleep no visibility effect. The change is one word.',
            ],
            [
              'Leave it, because the sleep makes the thread reload its fields',
              'It often looks that way. Our 10 runs with a sleep all stopped, but no rule says they must.',
            ],
            [
              'Leave the field and add a log line in the loop as a safety net',
              'A log call can hide the problem, as our print call did. It is a side effect, not a rule.',
            ],
          ],
          a: 0,
        },
        src: [
          [
            'Java Language Specification SE 21: 17.3 sleep and yield, 17.4.5 happens-before order, 17.5 final fields',
            'https://docs.oracle.com/javase/specs/jls/se21/html/jls-17.html',
          ],
          [
            'ConcurrentHashMap, JDK 21 API',
            'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/ConcurrentHashMap.html',
          ],
        ],
      },
      {
        part: 'Shared state',
        t: 'What ConcurrentHashMap does not promise',
        min: 9,
        goal: 'Choose the right map operation, and know which other keys it blocks while it runs.',
        body: `
<p>"We use ConcurrentHashMap, so it is thread-safe." The map is. Your code around it may not be. The map protects its own structure and single calls. It knows nothing about the two calls you wrote one after the other.</p>
<p>We counted orders per city from two threads, 500,000 times each. The right answer is 1,000,000.</p>
${code(
  'MapRace.java',
  `
get.put("BLR", get.get("BLR") + 1);                              // two calls
merge.merge("BLR", 1, Integer::sum);                             // one call
lists.computeIfAbsent("BLR", k -> new ArrayList<>()).add(i);     // safe map, unsafe value`,
)}
${code(
  'Output, 3 runs in one JVM',
  `
run 1  get+put=635,088  merge=1,000,000  ArrayList value: size=693,879, exceptions=0
run 2  get+put=500,000  merge=1,000,000  ArrayList value: size=782,078, exceptions=368
run 3  get+put=570,961  merge=1,000,000  ArrayList value: size=578,124, exceptions=0`,
)}
<p>The third line is the one that gets through reviews. <code>computeIfAbsent</code> gives both threads the same list, correctly. Then both call <code>add</code> on a plain <code>ArrayList</code>. In two runs of three, 300,000 items or more disappeared and nothing was thrown.</p>
<h2>What you can rely on</h2>
${table(
  ['You need', 'Use', 'Watch out for'],
  [
    ['Add to a counter', '<code>merge</code>, or a <code>LongAdder</code> value', 'A read of the total is a moment, not a fact'],
    ['Claim a key once', '<code>putIfAbsent</code> and test for null', 'If the work then fails, release the claim'],
    ['Remove only what you saw', '<code>remove(key, value)</code>', 'It uses <code>equals</code>, so the value needs a sound one'],
    ['Change a value by its old value', '<code>compute</code>', 'The function runs while others wait. Keep it short'],
    ['Keep two keys in step', 'A lock, or one value that holds both', 'No map call covers two keys'],
  ],
)}
<p>The API documentation adds two limits. <code>size()</code> and <code>isEmpty()</code> are fine for a dashboard but not for a decision, because the answer may be old when you use it. And an iterator never throws <code>ConcurrentModificationException</code>, but it may or may not show changes made after it started. So "loop and sum" is not a snapshot.</p>
<h2>The trap inside computeIfAbsent</h2>
<p>You want each rate loaded once, so you load it inside <code>computeIfAbsent</code>. It works. Then the partner slows down, and calls for other keys hang too.</p>
<p>The function runs while the map holds a lock on one part of the table, called a bin. Other keys can fall into the same bin. We made key 1 take 2 seconds to load, then put two other keys.</p>
${code(
  'MapBlock.java, a new map with 16 bins',
  `
key 2 (another bin)                put waited 0 ms
key 17 (same bin as key 1)         put waited 1,800 ms
nested computeIfAbsent: java.lang.IllegalStateException: Recursive update
get during compute: null after 0 ms`,
)}
<p>Key 17 has nothing to do with key 1. It waited for 1.8 seconds because 17 and 1 share a bin. In production this looks like random slow requests for random keys.</p>
<p>The third line is a function that updates the same map again. When the map can detect it, you get this exception. The documentation forbids it whether it is detected or not. The usual cause is hidden: the loader calls a service, which uses the same cache.</p>
<p>There is one more cost on JDK 21. The bin lock is a <code>synchronized</code> block. A virtual thread that waits inside the function is pinned to its carrier. We confirmed that with a trace. Chapter 5 shows why it hurts.</p>
<h2>Load slowly outside the map</h2>
<p>Put a promise in the map instead of the value. The map call takes no time, and the slow work runs elsewhere.</p>
${code(
  'RateCache.java',
  `
CompletableFuture<Integer> rate(String key) {
    var mine = new CompletableFuture<Integer>();
    var first = map.putIfAbsent(key, mine);     // atomic, and no loading happens inside the map
    if (first != null) return first.copy();     // a copy, so one caller cannot end it for all
    try {
        pool.execute(() -> {
            try { mine.complete(loader.apply(key)); }
            catch (Throwable t) { map.remove(key, mine); mine.completeExceptionally(t); }
        });
    } catch (RejectedExecutionException e) { map.remove(key, mine); mine.completeExceptionally(e); }
    return mine.copy();
}`,
)}
${code(
  'Output',
  `
containsKey+put: 50 callers, loads = 50
50 callers, loads = 1
first try: partner 500
second try: 3
pool closed: RejectedExecutionException, key left in map: false`,
)}
<p>The first line is the simple version, for comparison: 50 callers caused 50 loads. The two <code>remove</code> calls are there because we tried to break the class. Without the first, one failure would be cached for ever. Without the second, a full pool would leave a promise that nobody completes, and each later caller would wait on it.</p>
<p>The two <code>copy()</code> calls close a less obvious hole. Without them, all callers share one future. We let one caller add <code>orTimeout(100 ms)</code> to it while the load took 500 ms. That ended the shared future, and it stayed in the map: a caller 1.5 s later still got the old <code>TimeoutException</code>. With <code>copy()</code>, the later caller got the rate.</p>
<h3>What is still weak</h3>
<p>Entries never expire. The map never shrinks. If the loader returns null, that null is kept too. A loader that hangs makes all callers of that key hang, so callers need a time limit. If you need expiry and a size limit, a cache library is the better answer. Write this by hand only when you can say why.</p>
${coach('Search your code for <code>computeIfAbsent</code> and read only the function argument. If it does I/O, calls another service or touches the same map, you have found your next ticket.')}
${ex(
  'threads3',
  'The webhook that arrives twice',
  `<p>A payment provider may send the same event twice, a few milliseconds apart. You run one instance. This passed review. Find two ways it fails, and fix both. Then say what a restart does.</p>${code(
    'WebhookHandler.java',
    `
void on(Event e) {
    if (seen.putIfAbsent(e.id(), Instant.now()) != null) return;   // already handled
    ledger.credit(e.account(), e.paise());
}`,
  )}`,
  `<p>The claim itself is right: <code>putIfAbsent</code> is one step, so two threads can't both win.</p><p><b>Failure 1: the work fails after the claim.</b> <code>credit</code> throws, the provider sends the event again, and the second one is ignored. The money is never credited. Remove the claim when the credit surely did not happen.</p><p><b>Failure 2: a duplicate is confirmed too early.</b> The second event returns at once, while the first is still working. The provider gets a success for both. If the first then fails, no more retries come, or only the retry of the first saves you. Return "try again later" while the first is in progress.</p><p>Both point to the same thing: "claimed" and "done" are different states. The map also grows for ever.</p><p><b>Restart.</b> The map is empty, so a repeat after a deployment is credited again. The lasting fix is a table of event ids with a unique key, written in the <i>same transaction</i> as the ledger entry. Then claim and credit succeed or fail together, on any number of instances. Not run here: it needs your database.</p>`,
)}
${recap(['Two safe calls in a row are not one safe operation.', 'A safe map does not make its values safe.', '<code>compute</code> functions can block unrelated keys. Keep I/O out of them.', 'Decide what happens to a claim or a cached promise when the work fails.', '<code>size()</code> and iteration are for estimates, not for decisions.'])}`,
        q: {
          s: 'Which line is safe when many threads run it?',
          o: [
            [
              '<code>if (map.size() &lt; 100) map.put(id, session);</code>',
              'The size can change before the put, so the limit of 100 can be passed.',
            ],
            ['<code>map.merge(city, 1L, Long::sum);</code>', 'Right. It is one atomic call, and the value type cannot be changed.'],
            [
              '<code>map.computeIfAbsent(id, k -> new ArrayList&lt;&gt;()).add(x);</code>',
              'The list is created once, but add runs outside the map with no lock.',
            ],
          ],
          a: 1,
        },
        src: [
          [
            'ConcurrentHashMap, JDK 21 API',
            'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/ConcurrentHashMap.html',
          ],
        ],
      },
      {
        part: 'Running work',
        t: 'The queue is where your outage waits',
        min: 10,
        goal: 'Set threads, queue and rejection from numbers, and find tasks that fail without a sound.',
        body: `
<p>An executor has 4 core threads and a maximum of 20. Load rises. The team expects 20 threads. The graph shows 4, and response time climbs. Nobody changed anything.</p>
<p>The order of decisions is the surprise. <code>ThreadPoolExecutor</code> fills the core threads, then the <b>queue</b>, and only then adds threads up to the maximum. If the queue has no limit, step three never comes.</p>
${fig(
  620,
  210,
  'A new task goes to a core thread if one is free to be created, else to the queue if there is room, else to an extra thread up to the maximum, else it is rejected',
  'The maximum is used only after the queue is full. With an unlimited queue, the last two boxes can never happen.',
  BX(10, 60, 130, 56, 'Fewer than|core threads?') +
    BX(170, 60, 120, 56, 'Room in|the queue?', 'field') +
    BX(320, 60, 130, 56, 'Fewer than|max threads?') +
    BX(480, 60, 120, 56, 'Reject', 'hot') +
    AR('M140 88H166') +
    AR('M290 88H316') +
    AR('M450 88H476') +
    T(142, 48, 'no') +
    T(294, 48, 'no') +
    T(456, 48, 'no') +
    AR('M75 116V160') +
    AR('M230 116V160') +
    AR('M385 116V160') +
    T(75, 184, 'new thread', 'text-anchor="middle"') +
    T(230, 184, 'task waits', 'text-anchor="middle"') +
    T(385, 184, 'extra thread', 'text-anchor="middle"') +
    T(84, 142, 'yes') +
    T(239, 142, 'yes') +
    T(394, 142, 'yes'),
)}
<h2>Same load, different queue</h2>
<p>We sent 100 tasks a second for 5 seconds. Each task waits 50 ms. The first two pools have 4 core threads and a maximum of 20. The last two have exactly 4 threads.</p>
${table(
  ['Pool', 'Most threads', 'Longest queue', 'Longest wait', 'Rejected'],
  [
    ['4 to 20, no queue limit', '4', '102', '1,270 ms', '0'],
    ['4 to 20, queue of 10', '6', '10', '111 ms', '0'],
    ['4 fixed, queue of 10, AbortPolicy', '4', '10 or fewer', '133 ms', '93 of 500'],
    ['4 fixed, queue of 10, CallerRunsPolicy', '4', '10 or fewer', '125 ms', '0'],
  ],
)}
<p>The unlimited queue is the only setting that hid the problem. No error, no rejection, just a wait that grows for as long as the load lasts. The threads were not the limit. The setting was.</p>
<h3>You can predict this without a test</h3>
<ul>
<li>Threads needed = arrivals per second × seconds per task. Here 100 × 0.05 = 5.</li>
<li>Four threads finish 4 ÷ 0.05 = 80 a second. So the queue grows by 20 each second.</li>
<li>After 5 seconds it holds about 100. The last one waits 100 ÷ 80 = 1.25 s. We measured 1.27 s.</li>
</ul>
<p>Now turn it round to choose a queue size. Ask how long a task may wait and still be worth doing. If the answer is 200 ms and the pool finishes 80 a second, the queue should hold about 16. A queue of 10,000 on that pool is a promise to answer two minutes late.</p>
${code(
  'A pool you can explain',
  `
var pool = new ThreadPoolExecutor(
    8, 8, 0, TimeUnit.SECONDS,
    new ArrayBlockingQueue<>(32),            // 32 / 160 per second = 200 ms of waiting
    Thread.ofPlatform().name("pdf-", 1).factory(),
    new ThreadPoolExecutor.AbortPolicy());`,
)}
<p>This snippet is a pattern with example numbers: 8 threads at 50 ms each finish 160 a second.</p>
<h2>What to do when it is full</h2>
<ul>
<li><b>AbortPolicy</b> throws. Good for user requests, if you turn it into a clear "busy, try again" and count it.</li>
<li><b>CallerRunsPolicy</b> makes the caller do the task. The caller slows down, so less new work arrives. In our run one submit took 52 ms. Good for a batch reader. Bad if the caller is an event loop or a thread that must stay quick. If the pool has been shut down, this policy drops the task.</li>
<li><b>DiscardPolicy</b> drops the task and tells nobody. Use it only for work you would be happy to lose, such as a cache refresh that will come again.</li>
</ul>
<p>A queue in memory is also lost on restart. If losing the task costs money, write it to a table or a broker first. No policy can help you there.</p>
<h2>Tasks that fail in silence</h2>
${code(
  'Swallow.java',
  `
pool.submit(() -> { throw new IllegalStateException("submit: refund failed"); });
pool.execute(() -> { throw new IllegalStateException("execute: refund failed"); });
timer.scheduleAtFixedRate(() -> {
    if (runs.incrementAndGet() == 3) throw new IllegalStateException("one bad row");
}, 0, 100, TimeUnit.MILLISECONDS);`,
)}
${code(
  'Output, stack trace shortened',
  `
Exception in thread "pool-1-thread-1" java.lang.IllegalStateException: execute: refund failed
scheduled job ran 3 times in 1.5 s, expected about 15`,
)}
<p>The <code>submit</code> failure is missing. It sits inside a <code>Future</code> that nobody opened. The scheduled job is worse: one bad row on the third run cancelled all later runs, and said nothing. Catch and log inside each scheduled task, and alert when a job has not finished for longer than expected.</p>
<h3>In Spring Boot</h3>
<p>The current reference (4.2) describes an auto-configured executor with 8 core threads, and shows how to set a maximum and a queue limit. If your service uses <code>@Async</code> and you never set <code>spring.task.execution.pool.queue-capacity</code>, find out what limit you really have. Not run here: Spring needs your own project.</p>
${coach('Put three numbers on a dashboard for each pool: queue length, oldest wait, rejections. CPU will look healthy while a queue grows, because waiting costs no CPU.')}
${ex(
  'threads4',
  'Size the PDF pool',
  `<p>Example numbers. At peak you get 30 PDF requests a second. Each takes 400 ms, and most of it is waiting for storage. Users give up after 3 seconds. The pool is 10 fixed threads with an unlimited queue. (1) What happens in a 2 minute peak? (2) Choose threads, queue and policy. (3) Which fact would you check before you raise the thread count?</p>`,
  `<p><b>(1)</b> You need 30 × 0.4 = 12 threads. Ten threads finish 25 a second. The queue grows by 5 a second, so after 2 minutes it holds 600. A new task waits 600 ÷ 25 = 24 s. But users left after 3 seconds, which the queue reached in about 15 seconds (75 ÷ 25 = 3 s). From then on the pool works mostly for people who have gone.</p><p><b>(2)</b> 12 threads leaves no spare room. Take 16, which finishes 40 a second. A user can wait 3 s in total, and the work needs 0.4 s. Allow about 1 s in the queue: 40 places. AbortPolicy, shown to the user as "busy", and counted.</p><p><b>(3)</b> Check that storage can take 16 calls at once. If it slows down, 400 ms becomes 800 ms and your new threads only move the queue. Also check memory per PDF: 16 at once, each perhaps 50 MB, is 800 MB.</p><p>The numbers assume an even flow. Real arrivals come in groups, so load test with your own pattern before you trust the 40.</p>`,
)}
${recap(['Threads above the core size appear only when the queue is full.', 'An unlimited queue turns overload into a slow, silent failure.', 'Threads needed = arrivals per second × seconds per task.', 'Set the queue from the wait you can accept.', '<code>submit</code> hides exceptions, and one exception ends a scheduled job.'])}`,
        q: {
          s: 'A pool has core 5, max 50 and an unlimited queue. Each task takes 100 ms. Load rises from 40 to 80 tasks a second and stays there. What happens?',
          o: [
            [
              'It grows towards 50 threads, then tasks begin to wait',
              'That is the order most people expect. The real order puts the queue before the extra threads.',
            ],
            [
              'It stays at 5 threads, and each new task waits longer than before',
              'Right. Five threads finish 50 a second. The queue is never full, so the maximum is never used.',
            ],
            ['It stays at 5 threads and starts to reject tasks', 'Nothing is rejected, because a queue without a limit always has room.'],
          ],
          a: 1,
        },
        src: [
          [
            'ThreadPoolExecutor, JDK 21 API',
            'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/ThreadPoolExecutor.html',
          ],
          [
            'Spring Boot reference: task execution and scheduling',
            'https://docs.spring.io/spring-boot/reference/features/task-execution-and-scheduling.html',
          ],
        ],
      },
      {
        part: 'Running work',
        t: 'Virtual threads: what they fix and what they expose',
        min: 11,
        goal: 'Decide if a service gains from virtual threads, and put back the limits that the old pool gave you.',
        body: `
<p>A team sets one property, and each request now runs on a virtual thread. The load test is faster. In production the service stops answering. CPU is idle, the process is alive, and the usual thread dump shows nothing odd.</p>
<p>In 2024 Netflix engineers described a failure of this kind on Java 21 with Spring Boot 3 and Tomcat. We know it from a report on InfoQ, which links to their post. We did not read the post itself. The 20 lines below are our own small program that gets stuck in a similar way, not their code. But first, the good part.</p>
<h2>What they fix: cheap waiting</h2>
${code(
  'Vt.java, 2 cores',
  `
5,000 tasks waiting 100 ms   pool of 200: 2,655 ms   virtual: 356 ms
5,000 tasks waiting 100 ms   pool of 200: 2,543 ms   virtual: 161 ms`,
)}
<p>Those are two separate runs. When a virtual thread waits, it leaves its carrier, a normal thread. The carrier picks up another virtual thread. By default there are about as many carriers as cores. So thousands can wait at once.</p>
<p>They don't make any single task faster. They don't add CPU. We also timed pure calculation on both, but other work on the machine made the times swing by five times, so we don't show them. The reasoning is enough: two cores are busy with two calculations, whatever kind of thread asks.</p>
<h2>Pinning on JDK 21</h2>
<p>On JDK 21 a virtual thread can't leave its carrier while it is inside a <code>synchronized</code> block. If it waits there, the carrier waits too. In this test each task has <b>its own</b> lock, so nobody competes for one.</p>
${code(
  '40 tasks, each waits 100 ms while it holds its own lock',
  `
40 tasks, 100 ms inside synchronized (40 different locks): 2,008 ms
40 tasks, 100 ms inside ReentrantLock (40 different locks): 102 ms`,
)}
<p>Two carriers, 40 waits: 20 rounds of 100 ms. That is 2 seconds. The code is correct. It is just 20 times slower than it looks.</p>
<h3>From slow to stuck</h3>
${fig(
  620,
  250,
  'Two carrier threads are each held by a pinned virtual thread waiting for a lock. The lock is free, but the thread that should take it has no carrier',
  'The lock is free. The thread next in line needs a carrier to take it. Both carriers are held by threads that wait for the same lock.',
  BX(20, 40, 150, 46, 'Carrier 1') +
    BX(20, 130, 150, 46, 'Carrier 2') +
    BX(210, 40, 160, 46, 'pinned-1, waits', 'hot') +
    BX(210, 130, 160, 46, 'pinned-2, waits', 'hot') +
    BX(460, 85, 140, 46, 'Lock: free', 'ok') +
    AR('M370 63L456 98') +
    AR('M370 153L456 118') +
    AR('M170 63H206') +
    AR('M170 153H206') +
    BX(210, 196, 230, 40, 'first in line, no carrier', 'field') +
    AR('M440 216L526 135'),
)}
${code(
  'Stuck.java, JDK 21, 2 carriers. LOCK is a fair ReentrantLock',
  `
LOCK.lock();                                          // main holds it
start("first in line", () -> { LOCK.lock(); LOCK.unlock(); });
start("pinned-1", () -> { synchronized (new Object()) { LOCK.lock(); LOCK.unlock(); } });
start("pinned-2", () -> { synchronized (new Object()) { LOCK.lock(); LOCK.unlock(); } });
LOCK.unlock();                                        // main lets go`,
)}
${code(
  'Two seconds later',
  `
first in line  stuck, RUNNABLE
pinned-1       stuck, WAITING
pinned-2       stuck, WAITING
lock held: false, waiting: 3`,
)}
<p>The code above is shortened: the real one starts the threads 200 ms apart, so that the order is known. Nobody holds the lock, and nobody can take it. We ran it again with <code>-Djdk.virtualThreadScheduler.parallelism=3</code>, and all three finished. One spare carrier was enough here. That is why a bigger test machine can hide this.</p>
<h2>What changed in JDK 24</h2>
${table(
  ['', 'JDK 21 to 23', 'JDK 24 and later'],
  [
    ['Waiting inside <code>synchronized</code>', 'Pins the carrier', 'Leaves the carrier (JEP 491)'],
    ['<code>Object.wait()</code>', 'Pins the carrier, but the JDK can add a spare carrier for that time', 'Leaves the carrier'],
    ['Waiting below native code that called back into Java', 'Pins', 'Still pins'],
    [
      'Waiting in a class initializer, or for one',
      'Pins',
      'Still pins in 24 and 25. JDK 26 changed some cases, so check its release notes',
    ],
    ['<code>-Djdk.tracePinnedThreads</code>', 'Prints the stack', 'Removed, and has no effect'],
    ['JFR event <code>jdk.VirtualThreadPinned</code>', 'Yes, above 20 ms by default', 'Yes, for the cases that remain'],
  ],
)}
<p>The right column comes from the JEP and one published article. The JDK 26 remark comes from the title of an OpenJDK change (JDK-8369238), and we did not test it. Not run here: only JDK 21 was installed. On 21 we did test the second row: 40 calls to <code>wait(100)</code> on 2 carriers took 157 ms, but 40 sleeps inside <code>synchronized</code> took 2,013 ms. The practical result: on 21, replace <code>synchronized</code> with <code>ReentrantLock</code> only where the block waits for I/O, and check your libraries. On 24 or later, don't start that rewrite for the sake of pinning. In both cases, a lock held during a slow call still makes others wait.</p>
<h3>Find it on JDK 21</h3>
${code(
  'java -Djdk.tracePinnedThreads=short Pin',
  `
VirtualThread[#18]/runnable@ForkJoinPool-1-worker-1 reason:MONITOR
    Pin.refreshToken(Pin.java:3) <== monitors:1`,
)}
<p>For a running service, record with JFR, then print the events: <code>jfr print --events jdk.VirtualThreadPinned file.jfr</code>. Our recording showed the same line with a duration of 91.5 ms. A very short pin does no harm.</p>
<h2>The limit you removed by accident</h2>
<p>A pool of 20 threads did two jobs. It ran tasks, and it kept you from sending more than 20 queries at once. With virtual threads the second job is gone.</p>
${code(
  'Sem.java',
  `
if (!permits.tryAcquire(500, TimeUnit.MILLISECONDS)) { busy.incrementAndGet(); return null; }
try { query(); ok.incrementAndGet(); }
finally { permits.release(); }`,
)}
${code(
  '2,000 tasks, each query takes 50 ms',
  `
no limit:  peak concurrent queries = 2000
20 permits: peak concurrent queries = 20, served = 220, told busy after 500 ms = 1780`,
)}
<p>1,780 refusals look bad. They are the truth: 20 permits at 50 ms serve 400 a second. Without the limit, your partner or database decides who fails. Choose the wait time on purpose. Use a plain <code>acquire()</code> and you have built the unlimited queue of chapter 4 again.</p>
<p>A connection pool already is such a limit, so don't add a second one in front of the same database. Don't put virtual threads in a pool either. And look for <code>ThreadLocal</code> caches of costly objects: with one new thread per task, the cache is built each time.</p>
${coach('Before you switch, list all things your service calls and write the limit next to each one. If the answer is "the thread pool", you need a semaphore, a connection pool or a client limit before you merge.')}
${ex(
  'threads5',
  'Switch or not?',
  `<p>Three services on JDK 21. A: calls five partner APIs per request, 200 Tomcat threads, threads all busy at peak, CPU 15%. B: resizes images, CPU 95%. C: like A, but uses an old partner SDK whose <code>send</code> method is <code>synchronized</code> on a shared client. For each: switch or not, and what must happen first?</p>`,
  `<p><b>A: a good candidate.</b> Threads are the limit and they mostly wait. First, put a limit on calls to each partner. Until now 200 threads was the hidden limit. Then record pinning under load and compare p95 before and after.</p><p><b>B: no.</b> CPU is the limit. More threads just share the same cores. Keep a pool of about the number of cores, and add cores or do less work.</p><p><b>C: not yet.</b> Two problems. On JDK 21 each waiting caller inside <code>synchronized</code> pins a carrier, so a few slow calls can stop <i>all</i> requests, including those that never use this partner. And since the client is shared, calls run one at a time on any JDK. JDK 24 or later removes the first problem but not the second. Options: ask for a newer SDK, use several clients, or keep these calls on a small pool of normal threads. The last one is easy to do now and easy to remove later.</p>`,
)}
${recap(['Virtual threads help when threads are your limit and mostly wait.', 'On JDK 21 to 23, waiting inside <code>synchronized</code> holds a carrier. From JDK 24 it does not.', 'Enough pinned threads can stop a service while the lock they want is free.', 'After JDK 24, native code that calls back into Java still pins. Class initializers can too.', 'Replace the limit your pool gave you, with a wait that ends.'])}`,
        q: {
          s: 'You are on JDK 25. A review tool says to replace every synchronized with ReentrantLock "for virtual threads". What do you do?',
          o: [
            [
              'Decline it, unless a block has another problem',
              'Right. Since JDK 24 waiting in synchronized no longer holds the carrier. A lock held during slow I/O may still deserve its own ticket.',
            ],
            [
              'Accept it, since synchronized pins the carrier thread',
              'This was good advice for JDK 21 to 23. On 25 it is a large change with little gain.',
            ],
            ['Accept it only for blocks that make remote calls', 'That is the right filter on JDK 21. On 25 the reason for it has gone.'],
          ],
          a: 0,
        },
        src: [
          ['JEP 491: Synchronize Virtual Threads without Pinning', 'https://openjdk.org/jeps/491'],
          ['Oracle core libraries guide, JDK 21: virtual threads', 'https://docs.oracle.com/en/java/javase/21/core/virtual-threads.html'],
          ['InfoQ: virtual threads after JDK 24', 'https://infoq.com/articles/virtual-threads-after-jdk24'],
          ['InfoQ report on the Netflix virtual thread incident', 'https://www.infoq.com/news/2024/08/netflix-performance-case-study'],
        ],
      },
      {
        part: 'Running work',
        t: 'CompletableFuture: the timeout that stops nothing',
        min: 9,
        goal: 'Choose the executor, keep the exception, and know what still runs after a timeout.',
        body: `
<p>You move a service from 2 CPUs to 3 to make it faster. One endpoint becomes eight times slower. We did this with 24 calls of 200 ms each, started with <code>supplyAsync(() -> ...)</code> and no executor.</p>
${code(
  'Common.java, JDK 21, with -XX:ActiveProcessorCount=1, 2, 3, 4, 8',
  `
CPUs=1  common pool parallelism=1  threads used=24  24 calls of 200 ms took 346 ms
CPUs=2  common pool parallelism=1  threads used=24  24 calls of 200 ms took 300 ms
CPUs=3  common pool parallelism=2  threads used=2  24 calls of 200 ms took 2,504 ms
CPUs=4  common pool parallelism=3  threads used=3  24 calls of 200 ms took 1,656 ms
CPUs=8  common pool parallelism=7  threads used=7  24 calls of 200 ms took 938 ms`,
)}
<p>With no executor, async methods use the common pool. By default its size is one less than the number of CPUs. On JDK 21, if that gives less than two, each task gets a new thread instead. So containers with 1 or 2 CPUs had no limit at all, and one with 3 CPUs got two threads for the whole JVM.</p>
<p>This depends on the version. The JDK 25 release notes say that async methods now use the common pool in all cases, and no longer create a thread per task on small machines. So an upgrade from 21 to 25 can change your timing on a 2 CPU container with no change in your code. Not run here on 25: measure your own service.</p>
<p>The rule is simple: <b>pass an executor</b> to each <code>...Async</code> method that waits for anything. The common pool is shared with parallel streams and with libraries, so its queue is not yours to control.</p>
<h2>The exception nobody opened</h2>
<p>We ran one program with three traps in it. Read the times on the left.</p>
${code(
  'Cf.java, shortened',
  `
CompletableFuture.runAsync(() -> { throw new IllegalStateException("audit row not written"); }, pool);

var slow = CompletableFuture.supplyAsync(() -> charge(), pool)      // takes 1,000 ms
    .orTimeout(300, TimeUnit.MILLISECONDS);

var c = CompletableFuture.supplyAsync(() -> secondCharge(), pool);  // takes 500 ms
c.cancel(true);

Future<String> f = pool.submit(() -> thirdCharge());                // takes 1,000 ms
f.get(300, TimeUnit.MILLISECONDS);   // on timeout: f.cancel(true)`,
)}
${code(
  'Output, one of 4 similar runs',
  `
  232 ms  runAsync threw. Nothing was logged.
  300 ms  worker: charge starts
  609 ms  caller: java.util.concurrent.TimeoutException
 1300 ms  worker: charge DONE
 1613 ms  worker: second charge starts
 1735 ms  caller: cancel(true) returned true
 2113 ms  worker: second charge DONE
 2440 ms  worker: third charge starts
   worker: interrupted
 2779 ms  caller: java.util.concurrent.TimeoutException, cancel(true) returned true`,
)}
<p>First, the audit row was not written and no log says so. A future that fails keeps its exception until someone asks. If you start work and don't wait for it, end the chain with <code>whenComplete</code> and log the error there.</p>
<h2>A timeout is about the caller</h2>
<p>At 609 ms the caller got a timeout. At 1,300 ms the charge finished anyway. <code>orTimeout</code> marks the <i>future</i> as failed. The worker is not told.</p>
<p>The same goes for <code>cancel(true)</code>. It returned true, and the second charge still ran to the end. The API documentation says that the interrupt flag has no effect in this class. The third charge used a plain <code>Future</code> from <code>ExecutorService.submit</code>. There <code>cancel(true)</code> does interrupt the thread.</p>
<p>This has two results in production.</p>
<ul>
<li><b>Wrong decisions.</b> "Timed out" does not mean "did not happen". If the fallback charges through a second provider, some customers pay twice.</li>
<li><b>Hidden load.</b> When a partner slows from 200 ms to 10 s, your callers leave after 300 ms, but each worker stays busy for 10 s. The pool fills while your latency graph looks fine.</li>
</ul>
<h2>What to do</h2>
<p>Set the time limit in the layer that does the waiting: connect and read timeouts in the HTTP client, a query timeout in JDBC. Then the worker is freed too. Keep <code>orTimeout</code> as the outer limit for the caller, a little longer than the inner one.</p>
<p>If the work reacts to interrupts, this small helper works on JDK 21:</p>
${code(
  'Deadline.java',
  `
static <T> T within(long ms, Callable<T> work) throws Exception {
    Future<T> f = POOL.submit(work);
    try { return f.get(ms, TimeUnit.MILLISECONDS); }
    catch (TimeoutException e) { f.cancel(true); throw e; }     // interrupts the worker
}`,
)}
${code(
  'We tried to break it with a loop that ignores interrupts',
  `
sleep: timed out
active workers: 0
busy loop: timed out
active workers: 1`,
)}
<p>It frees a sleeping worker. It can't free a loop that never checks for interrupts, and it can't undo a request that has left your machine. It also does not cancel the work if the <i>caller</i> is interrupted. Interruption is a request, not a stop button.</p>
<p>For anything that moves money, add a stable request id that the other side uses to ignore repeats, and treat a timeout as "unknown". Check the real state before you try again.</p>
<h3>Smaller traps</h3>
<ul>
<li><code>join()</code> wraps failures in <code>CompletionException</code>, and <code>get()</code> uses <code>ExecutionException</code>. Look at the cause before you decide to retry.</li>
<li><code>thenApply</code> runs on whichever thread is at hand. In our run it was the pool thread in one case and <code>main</code> in the other, because the future was already finished. Don't put slow work there.</li>
<li>Structured concurrency aims to link the life of subtasks to their parent. It is a preview in JDK 21 to 27, so the API could still change. InfoQ reports that it becomes final in JDK 28, planned for March 2027. On JDK 21 or 25, don't build a release on it yet.</li>
</ul>
${coach('For each timeout in a diff, ask two questions. "Who stops waiting?" and "Who stops working?" If only the first has an answer, the timeout protects your graph and not your system.')}
${ex(
  'threads6',
  'The helpful fallback',
  `<p>Example service on JDK 21 with 4 CPUs. SMS provider A usually answers in 300 ms. Name three problems in this code, and rewrite the policy in plain words.</p>${code(
    'OtpSender.java',
    `
CompletableFuture<Void> send(String phone, String otp) {
    return CompletableFuture.runAsync(() -> providerA.send(phone, otp))
        .orTimeout(1, TimeUnit.SECONDS)
        .exceptionally(t -> { providerB.send(phone, otp); return null; });
}`,
  )}`,
  `<ol><li><b>No executor.</b> With 4 CPUs, 3 common pool threads serve all sends in the JVM. At 300 ms each that is 10 messages a second. Anything above that waits, and the 1 second timer runs during the wait. So a busy moment looks like "provider A is slow".</li><li><b>A may still send.</b> After the timeout the call to A goes on. Users can get two messages. For an OTP with the same code that is a small cost. For a payment it would be serious. Decide it, don't discover it.</li><li><b>The fallback runs in a bad place, for all errors.</b> The action may run on the JDK's shared timeout thread, and a slow B then delays other timeouts in the JVM. A bad phone number also goes to B, and fails twice.</li></ol><p><b>Policy.</b> Send through a bounded pool of our own, sized from the peak rate. A's client has a read timeout of 900 ms. If A times out or returns a server error, send the same OTP through B on our pool (<code>exceptionallyAsync</code> with our executor). If A says the number is invalid, stop. Count timeouts, fallbacks and double sends. We accept that a user may sometimes get the same code twice.</p><p>We did not run this exercise code. The first two points follow from the runs in this chapter. The third follows from the documented rule on which thread runs a non-async step.</p>`,
)}
${recap(['Always pass an executor for async work that waits.', 'On JDK 21 the default changes with the CPU count. In JDK 25 the rule changed again.', '<code>orTimeout</code> and <code>cancel(true)</code> on a CompletableFuture leave the work running.', 'Put real timeouts in the HTTP and JDBC clients.', 'After a timeout the result is unknown. Check before you repeat it.'])}`,
        q: {
          s: 'A payment call has orTimeout(2 s). It times out. What is true?',
          o: [
            [
              'The worker was interrupted, so the payment was stopped',
              'That needs a Future from an ExecutorService, and code that reacts to the interrupt.',
            ],
            ['The payment did not happen, so a retry is safe', 'In our run the charge finished 0.7 s after the caller saw the timeout.'],
            ['The payment may still finish, on the same worker', 'Right. Only the future was completed. The worker does not know.'],
          ],
          a: 2,
        },
        src: [
          [
            'CompletableFuture, JDK 21 API',
            'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/CompletableFuture.html',
          ],
          ['Oracle JDK 25 release notes', 'https://www.oracle.com/ae/java/technologies/javase/25-relnote-issues.html'],
          ['InfoQ: structured concurrency becomes final in JDK 28', 'https://www.infoq.com/news/2026/10/jep-543-jdk-28/'],
        ],
      },
      {
        part: 'When it stops',
        t: 'Reading a thread dump when nothing moves',
        min: 10,
        goal: 'Tell a lock deadlock, a starved pool and a pinned carrier apart, and fix the cause.',
        body: `
<p>It is 11 at night. The service answers no requests. CPU is 2%. Someone says "restart it". Fine, but take three thread dumps first, ten seconds apart. It costs 30 seconds, and after the restart the evidence is gone.</p>
<h2>Case 1: a real deadlock</h2>
${code(
  'Dead.java',
  `
static void transfer(Account from, Account to, long paise) {
    synchronized (from) {
        pause();
        synchronized (to) { from.paise -= paise; to.paise += paise; }
    }
}
// pay-1: transfer(x, y, 10_00)      pay-2: transfer(y, x, 20_00)`,
)}
<p>Each method call is correct alone. Together they lock the same two objects in opposite order. This is from <code>jstack</code>, with addresses shortened:</p>
${code(
  'jstack PID, the end of the file',
  `
Found one Java-level deadlock:
=============================
"pay-1":
  waiting to lock monitor ... (object 0xa5f180e8, a Dead$Account),
  which is held by "pay-2"

"pay-2":
  waiting to lock monitor ... (object 0xa5f180c8, a Dead$Account),
  which is held by "pay-1"

"pay-1":
	at Dead.transfer(Dead.java:6)
	- waiting to lock <0xa5f180e8> (a Dead$Account)
	- locked <0xa5f180c8> (a Dead$Account)`,
)}
<p>Start at the end of the dump, since a deadlock is reported there. Then match "waiting to lock" in one thread with "locked" in another. The object numbers tell you which pairs belong together.</p>
<p>How rare is it without the pause? We removed it and let two threads make transfers in opposite directions, up to a million each. All 40 of 40 runs deadlocked. In the first ten, it took between 28 and about 300,000 transfers. "It ran all week in test" fits both ends of that range.</p>
${fig(
  620,
  190,
  'pay-1 holds account 1 and waits for account 2, while pay-2 holds account 2 and waits for account 1',
  'Follow the arrows. If you come back to where you started, no thread in the circle can move.',
  BX(20, 70, 120, 50, 'pay-1', 'field') +
    BX(480, 70, 120, 50, 'pay-2', 'field') +
    BX(240, 16, 140, 44, 'account 2', 'hot') +
    BX(240, 130, 140, 44, 'account 1', 'hot') +
    AR('M100 70L236 42') +
    AR('M380 38L510 66') +
    AR('M520 120L384 150') +
    AR('M240 154L104 124') +
    T(82, 36, 'waits for') +
    T(456, 36, 'held by') +
    T(470, 158, 'waits for') +
    T(82, 158, 'held by'),
)}
<h3>The fix: one order for everybody</h3>
${code(
  'Transfer.java',
  `
if (paise <= 0) throw new IllegalArgumentException("amount must be positive");
if (from.id == to.id) throw new IllegalArgumentException("same account");
Account first = from.id < to.id ? from : to;
Account second = first == from ? to : from;
synchronized (first) {
    synchronized (second) {
        if (from.paise < paise) throw new IllegalStateException("low balance");
        from.paise -= paise;
        to.paise += paise;
    }
}`,
)}
<p>We ran 20,000,000 transfers in both directions. All finished, and the total did not change. Weak points: it needs a unique id that never changes, and <b>every</b> piece of code that takes two accounts must follow the order. One forgotten report method brings the deadlock back. It also needs one shared object per account in the JVM. If you load accounts from a database, two requests hold two different objects, and these locks protect nothing. There, order the row locks in the database.</p>
<p>If you can't set an order, use <code>ReentrantLock.tryLock</code> with a time limit, release what you hold, and try again after a random wait. That turns a freeze into a retry, but it is more code to get wrong.</p>
<h2>Case 2: a pool that waits for itself</h2>
<p>No lock, no deadlock message, and still nothing moves. Each task submits a subtask to the <b>same</b> pool and waits for it.</p>
${code(
  'Starve.java, pool of 2',
  `
Callable<String> parent = () -> { ready.countDown(); ready.await();
    Future<String> price = pool.submit(() -> "price");   // same pool
    return price.get(); };`,
)}
${code(
  'Output, then part of the dump',
  `
no result after 2 s: ...[Running, pool size = 2, active threads = 2, queued tasks = 2, completed tasks = 0]
findDeadlockedThreads = null

"pool-1-thread-1" #18 ... waiting on condition
   java.lang.Thread.State: WAITING (parking)
	- parking to wait for  <0x00000000a5fa17f0> (a java.util.concurrent.FutureTask)
	at java.util.concurrent.FutureTask.get
	at Starve.lambda$main$1(Starve.java:8)
	at java.util.concurrent.ThreadPoolExecutor.runWorker`,
)}
<p>The JVM's own deadlock check returned null. It follows locks, and a <code>Future</code> has no owner. You must see the pattern yourself: <b>all</b> threads of one pool sit in <code>FutureTask.get</code>, and <code>runWorker</code> is below them. Use a separate pool for subtasks, or run the subtask in the same thread. A bigger pool only moves the limit.</p>
<h2>Case 3: the threads that are not in the dump</h2>
<p>We took a <code>jstack</code> of the stuck virtual threads from chapter 5. Their names appeared 0 times. The only hint was two carriers with the line "Carrying virtual thread #20" and "#21". For virtual threads use this command:</p>
${code(
  'Shows virtual threads. We ran the text form on JDK 21',
  `
jcmd PID Thread.dump_to_file -format=text /tmp/threads.txt

#18 "first in line" virtual
      java.base/java.lang.VirtualThread.park
      ...
      java.base/java.util.concurrent.locks.ReentrantLock.lock
      Stuck.lambda$main$0(Stuck.java:8)
#20 "pinned-1" virtual
      java.base/jdk.internal.misc.Unsafe.park(Native Method)
      java.base/java.lang.VirtualThread.parkOnCarrierThread`,
)}
<p><code>parkOnCarrierThread</code> is the sign of a pinned thread on JDK 21. This dump does not say who holds a lock on JDK 21. The JDK 25 release notes say that lock information was added, but that this kind of dump still does not report deadlocks. So take both dumps.</p>
<h2>A reading order that works</h2>
${table(
  ['What you see', 'Likely cause', 'Next step'],
  [
    ['"Found one Java-level deadlock"', 'Opposite lock order', 'Find both lines, set one order'],
    ['Many BLOCKED on one object', 'One slow holder', 'Find the thread that shows "locked" with that number, and see what it waits for'],
    ['A whole pool in <code>FutureTask.get</code>', 'The pool waits for itself', 'Separate the pools'],
    ['Many threads in a socket read', 'A slow partner, no time limit', 'Set a read timeout'],
    ['Many waiting for a connection', 'Connections held too long', 'Look for the few that hold one and do something else'],
    [
      'Idle pool, stuck requests, JDK 21',
      'Virtual threads',
      'Use <code>Thread.dump_to_file</code> and look for <code>parkOnCarrierThread</code>',
    ],
  ],
)}
<p>Compare the dumps with each other. A thread in the same place in all three is stuck or very slow. A thread that moved is just busy. Idle pool threads that wait in <code>getTask</code> are normal.</p>
<p>A database deadlock will not appear as one here. You will see a thread in a socket read inside the JDBC driver, and the story is in the database log.</p>
${coach('Name your threads. "pool-7-thread-3" tells you nothing at 11 at night. "pdf-3" tells you which code to open. It is one line in the thread factory.')}
${ex(
  'threads7',
  'Read this dump',
  `<p>A service on JDK 21 with normal threads. All three dumps look the same. 200 request threads. What is going on, which thread matters most, and what do you change?</p>${code(
    'Summary of the dump (an invented example)',
    `
196 x "http-*"   BLOCKED     at TokenCache.get(TokenCache.java:31)
                 - waiting to lock <0x7001> (a TokenCache)
  1 x "http-57"  RUNNABLE    at sun.nio.ch.Net.poll
                 at AuthClient.fetchToken(AuthClient.java:88)
                 at TokenCache.get(TokenCache.java:38)
                 - locked <0x7001> (a TokenCache)
  3 x "http-*"   WAITING     at ThreadPoolExecutor.getTask`,
  )}`,
  `<p><b>It is not a deadlock.</b> The arrows end at http-57, and that thread waits for the network, not for a lock. When the auth server answers, all will move. It is one slow call made while holding a lock that all requests need.</p><p><b>http-57 matters most.</b> The 196 are victims. RUNNABLE is misleading: a thread in a socket read often shows as RUNNABLE while it only waits.</p><p><b>Now:</b> check the auth server, and set connect and read timeouts on AuthClient. With no limit, one lost connection can stop the service for a very long time.</p><p><b>This week:</b> move the network call out of the lock. Return the current token from a volatile field while it is valid. Refresh it before it expires, with one thread. If it has expired, let callers wait for one shared future with a time limit, like the cache in chapter 3.</p><p><b>What more threads would do:</b> 400 threads give you 396 victims.</p>`,
)}
${recap(['Take three dumps before the restart.', 'Match "waiting to lock" with "locked" by object number, and find the thread at the end of the chain.', 'Lock in one fixed order. Two threads in opposite order froze 40 of our 40 runs.', 'A pool that waits for itself is not reported as a deadlock.', 'For virtual threads you need <code>jcmd PID Thread.dump_to_file</code>.'])}`,
        q: {
          s: 'All 8 threads of pool "report" are WAITING in FutureTask.get. No deadlock is reported. What do you check first?',
          o: [
            [
              'Whether the subtasks were sent to the same pool of 8',
              'Right. If they were, they wait in its queue behind the threads that need them.',
            ],
            [
              'Whether two report threads lock rows in opposite order',
              'Threads that wait for the database show a socket read in the driver, not FutureTask.get.',
            ],
            [
              'Whether 8 threads are too few for the report load',
              'More threads can hide it for a while. The pattern returns with more parents.',
            ],
          ],
          a: 0,
        },
        src: [
          [
            'Oracle core libraries guide, JDK 21: virtual threads and jcmd thread dumps',
            'https://docs.oracle.com/en/java/javase/21/core/virtual-threads.html',
          ],
          [
            'Oracle JDK 25 release notes: lock information in thread dumps',
            'https://www.oracle.com/ae/java/technologies/javase/25-relnote-issues.html',
          ],
        ],
      },
    ],
    lab: {
      kind: 'review',
      t: 'Review a pull request: seat holds for a concert sale',
      min: 25,
      lang: 'Java',
      need: 3,
      intro:
        'This service holds a seat for 5 minutes while the user pays. It runs on JDK 21 with 4 CPUs. Each show is handled by exactly one instance. Other code, not shown, saves holds and payments and fills the maps from the database at start, so keeping them in memory is accepted. The caller has already checked the user, the price and the number of seats per user. A hold may end a few seconds late. Requests run on virtual threads. A popular sale brings 300 hold requests a second and up to 200 payments at the same moment. The payment partner accepts 500 calls at once, usually answers in 200 ms and sometimes takes 10 s. A gateway in front of this service makes sure that never more than 200 charges run at once, and it counts those that go on after a timeout. About 1 lakh different users pay each day. The mail server takes 400 ms for each mail, and sometimes throws. The names left, holds and userLocks are private to this class. Select every line you would block or question, then submit.',
      code: [
        'import java.time.*;',
        'import java.util.*;',
        'import java.util.concurrent.*;',
        '',
        'public class SeatService {',
        '  record Hold(String id, String show, String user, Instant until) {}',
        '',
        '  private final Map<String, Integer> left = new ConcurrentHashMap<>();',
        '  private final Map<String, Hold> holds = new ConcurrentHashMap<>();',
        '  private final Map<String, Object> userLocks = new ConcurrentHashMap<>();',
        '  private final ExecutorService charges = Executors.newVirtualThreadPerTaskExecutor();',
        '  private final ExecutorService mails = Executors.newFixedThreadPool(4);',
        '  private final ScheduledExecutorService timer = Executors.newScheduledThreadPool(1);',
        '  private final PaymentClient payments;',
        '  private final MailClient mailer;',
        '  private volatile boolean salesOpen = true;',
        '',
        '  public SeatService(PaymentClient payments, MailClient mailer) {',
        '    this.payments = payments;',
        '    this.mailer = mailer;',
        '  }',
        '',
        '  public void start() {',
        '    timer.scheduleAtFixedRate(this::expireHolds, 5, 5, TimeUnit.SECONDS);',
        '  }',
        '',
        '  public Optional<Hold> hold(String show, String user) {',
        '    if (!salesOpen) return Optional.empty();',
        '    Integer n = left.get(show);',
        '    if (n == null || n == 0) return Optional.empty();',
        '    left.put(show, n - 1);',
        '    var h = new Hold(UUID.randomUUID().toString(), show, user, Instant.now().plusSeconds(300));',
        '    holds.put(h.id(), h);',
        '    return Optional.of(h);',
        '  }',
        '',
        '  public String pay(String holdId, long paise) {',
        '    Hold h = holds.remove(holdId);',
        '    if (h == null) return "EXPIRED";',
        '    synchronized (userLocks.computeIfAbsent(h.user(), u -> new Object())) {',
        '      try {',
        '        String ref = CompletableFuture.supplyAsync(() -> payments.charge(h.user(), paise), charges)',
        '            .orTimeout(3, TimeUnit.SECONDS).join();',
        '        mails.execute(() -> mailer.sendTicket(h.user(), h.show(), ref));',
        '        return ref;',
        '      } catch (CompletionException e) {',
        '        left.merge(h.show(), 1, Integer::sum);',
        '        return "FAILED, you were not charged";',
        '      }',
        '    }',
        '  }',
        '',
        '  void expireHolds() {',
        '    for (Hold h : holds.values()) {',
        '      if (h.until().isAfter(Instant.now())) continue;',
        '      if (!holds.remove(h.id(), h)) continue;',
        '      left.merge(h.show(), 1, Integer::sum);',
        '      mailer.sendExpiry(h.user(), h.show());',
        '    }',
        '  }',
        '',
        '  public void openSales(boolean open) { salesOpen = open; }',
        '}',
      ],
      defects: [
        {
          l: [29, 30, 31],
          sev: 'Critical',
          n: 'More seats are held than exist',
          d: 'The get and the put are two calls. Two requests read the same number and both take the same seat. The put can also overwrite a seat that was given back a moment before. We ran this class with 50,000 seats and 8 threads, 6 times. It gave out between 52,243 and 90,810 holds.',
          fix: 'Do the check and the change in one compute call, for example left.computeIfPresent, and record in it whether a seat was taken. With that change we got exactly 50,000 holds in 3 runs.',
          ai: true,
        },
        {
          l: [43, 46, 47, 48],
          sev: 'Critical',
          n: 'A timeout is treated as "not charged"',
          d: 'orTimeout ends the wait, not the charge. When we made the partner take 3.5 s, the user was told "not charged", the seat went back on sale, and the charge then succeeded.',
          fix: 'Treat a timeout as unknown. Keep the seat, send a stable payment id, and check the status with the partner before you release the seat. Release at once only for a clear refusal.',
          ai: false,
        },
        {
          l: [40],
          sev: 'High',
          n: 'On JDK 21, waiting here pins a carrier',
          d: 'Each payment waits up to 3 s inside synchronized, so it holds one of 4 carriers. The charge itself runs on a virtual thread and needs a carrier too. With 40 users paying at once, all 40 calls timed out on our machine.',
          fix: 'Use a ReentrantLock for each user. The same 40 payments then took 209 ms. JDK 24 or later also removes the pinning.',
          ai: false,
        },
        {
          l: [24, 58],
          sev: 'High',
          n: 'The expiry job stops after one failed mail, and slow mails delay it',
          d: 'sendExpiry can throw. An exception that leaves a scheduleAtFixedRate task cancels all its future runs, with no log. Held seats are then never released. Even without an error, each mail holds the loop for 400 ms. With 1,000 expired holds, we saw only 25 seats released in 10 s.',
          fix: 'Catch and log inside the loop for each hold, send the mail through the mail pool, and alert if the job has not finished for 30 seconds.',
          ai: true,
        },
        {
          l: [12, 44],
          sev: 'Medium',
          n: 'Ticket mails can wait too long or be lost',
          d: 'Four threads at 400 ms send 10 mails a second. In a sale, 200 payments at one moment already mean a 20 s wait, and it keeps growing. After a restart the waiting tickets are lost. If one send fails, nobody tries again: the user has paid and gets no ticket.',
          fix: 'Save the ticket mail in a table with the payment, and send from there. If you keep a pool, give it a queue limit, a retry and a plan for a full queue.',
          ai: true,
        },
        {
          l: [10],
          sev: 'Medium',
          n: 'The map of user locks never shrinks',
          d: 'Each user who pays adds one lock object, and no line removes it. At 1 lakh users a day, the map grows by about 1 lakh entries a day until the next restart.',
          fix: 'Do not just remove the entry after use. Another thread may still wait for that lock, and a third would create a new one. Use a fixed array of locks and pick one by the hash of the user. Two users will then sometimes share a lock.',
          ai: true,
        },
      ],
      decoys: {
        16: 'This is fine. One flag, set by a simple write, and no decision depends on its old value. Volatile is the right tool. A hold that started just before closing may still pass, which is normal.',
        11: 'This is fine here. One virtual thread per charge is the intended use. The gateway keeps the number of running charges at 200 or less, and the partner accepts 500. Without that gateway you would need a semaphore: at 100 payments a second and 10 s each, 1,000 charges would run at once.',
        38: 'This is fine. remove returns the hold to one caller only, so two payment clicks cannot both go on.',
        54: 'This is fine. A ConcurrentHashMap can be changed while you loop over it. A hold added during the loop may be missed, and the next run finds it 5 seconds later.',
        56: 'This is fine. If a payment has just taken the hold, this remove returns false and the seat is not given back twice.',
        57: 'This line is fine. merge is one atomic step. The danger is the separate get and put in hold(), which can overwrite this change.',
      },
    },
    exam: [
      [
        'A broken check-then-act passes a barrier test 20,000 times. What is the best next step?',
        [
          'Run the same test 2,000,000 times over the weekend',
          'Raise the number of test threads from 8 to 200',
          'Add a short wait between the check and the act in a test copy',
        ],
        2,
        'A longer gap makes the failure certain. In our test, 2 ms took it from 1 in 60,000 to 500 in 500. More runs or threads leave the gap as small as before.',
      ],
      [
        'Two threads each run volatileCount++ a million times. Which result is possible?',
        [
          'Always 2,000,000, because each write is seen at once',
          'A total below 2,000,000, such as 1,814,982',
          'A total above 2,000,000, if a write is repeated',
        ],
        1,
        'The read and the write are separate steps, so updates get lost. Volatile gives visibility, not one atomic step.',
      ],
      [
        'A loader inside computeIfAbsent takes 2 s for key "USD". What can happen to a put for key "INR"?',
        [
          'It can wait, if both keys fall into the same bin',
          'It never waits, because the keys are different',
          'It always waits, since the whole map is locked',
        ],
        0,
        'The lock covers one bin. In our test an unrelated key in the same bin waited 1.8 s and a key in another bin waited 0 ms.',
      ],
      [
        '60 tasks a second arrive and each takes 200 ms. The pool has 10 threads and an unlimited queue. After 30 s, about how many tasks wait?',
        [
          'None, because 10 threads can finish 60 a second',
          'About 300, because the pool falls 10 behind each second',
          'About 1,800, because the queue takes all new tasks first',
        ],
        1,
        'Ten threads finish 10 / 0.2 = 50 a second. The queue grows by 10 a second, so 300 after 30 s.',
      ],
      [
        'A service on JDK 21 uses virtual threads. A synchronized method makes a 2 s HTTP call. CPU is idle and all endpoints hang. What fits best?',
        [
          'Too many virtual threads used up the heap memory',
          'The common pool is full of blocked parallel streams',
          'All carriers are held by virtual threads pinned in that method',
        ],
        2,
        'On JDK 21 waiting inside synchronized holds the carrier. A few such calls can use all carriers, so requests that never touch that method also stop.',
      ],
      [
        'You replace a pool of 20 threads by one virtual thread per task. The tasks call a partner that allows 20 calls at once. What must you add?',
        ['A semaphore of 20 with a limited wait', 'A queue limit of 20 on the new executor', 'A lower carrier count, set to 20'],
        0,
        'The old pool was also your limit. A semaphore puts it back. An executor with one virtual thread per task has no queue to limit, and carriers do not limit how many calls are waiting.',
      ],
      [
        'A nightly job uses scheduleAtFixedRate in plain Java. It threw once on Monday. What do you expect on Tuesday?',
        [
          "It runs again, and Monday's error is in the log",
          'It runs twice, to make up for the failed run',
          'It does not run, and nothing was logged',
        ],
        2,
        'An exception that leaves the task cancels all later runs. It is kept in the ScheduledFuture that nobody reads. Our test job ran 3 times where 15 were expected.',
      ],
      [
        'A thread dump shows 150 threads BLOCKED on object 0x51. What do you look for next?',
        [
          'The thread that has the line "locked" with 0x51',
          'The oldest of the 150 threads that are blocked',
          'The pool setting that allows 150 threads at once',
        ],
        0,
        'The blocked threads are victims. The one that holds the lock, and what it waits for, is the cause.',
      ],
    ],
    project: {
      t: 'Audit one service for concurrency risk and fix one real defect',
      time: 'About 4 hours, across one sprint',
      why: 'You learn the patterns here, but the risk is in your own code. One proven fix and one honest list are worth more to your team than a talk.',
      steps: [
        'List shared state, thread pools, locks, async calls and timeouts in one service, with the JDK version and number of instances',
        'For each item, name the rule that makes it safe: one atomic step, a happens-before edge, a queue limit or a lock order',
        'Choose the item with the highest cost of failure and write a test that fails every time, by widening the gap',
        'Fix it, show the same test passing, and write down the weaknesses that remain',
        'Take a thread dump of the running service in a test environment and explain every group of threads to a teammate',
      ],
      done: [
        'The inventory is reviewed by one other senior developer',
        'One test failed on every run before the fix and passes after it',
        'Each pool has a queue limit, a rejection plan and a name, or a ticket for it',
        'The team can find the dump commands in the runbook',
      ],
      tplName: 'concurrency-audit.md',
      tpl: `# Concurrency audit: SERVICE

JDK version:          Instances:          CPUs per instance:
Virtual threads on?   Peak requests per second:

## Shared state
| Where (class, field) | Who writes | Who reads | What makes it safe | Other instances? | Risk |
|----------------------|------------|-----------|--------------------|------------------|------|
|                      |            |           |                    |                  |      |

## Pools and queues
| Name | Threads | Queue limit | Arrivals/s x seconds = threads needed | Longest wait we accept | When full |
|------|---------|-------------|----------------------------------------|------------------------|-----------|
|      |         |             |                                        |                        |           |

## Timeouts
| Call | Who stops waiting | Who stops working | If the result is unknown, we... |
|------|-------------------|-------------------|---------------------------------|
|      |                   |                   |                                 |

## The defect we fixed
Gap (between which two lines):
How we widened it in the test:
Failures before:     of     runs. After:     of     runs.
Weaknesses that remain:

## Runbook
Three dumps, 10 seconds apart:  jstack PID > dump1.txt
Virtual threads:                jcmd PID Thread.dump_to_file -format=json /tmp/vthreads.json
`,
    },
    cases: [
      {
        t: 'Faster partner checks',
        ch: 5,
        ctx: 'A credit check service runs as one instance on JDK 25 and handles 150 checks a second at peak. The contract with the credit bureau allows 20 calls at the same time and blocks the API key for an hour when you pass it. A call takes about 100 ms, and 2 s on bad days. The PR title is "Move to virtual threads".',
        code: `
- private final ExecutorService calls = Executors.newFixedThreadPool(20);
+ private final ExecutorService calls = Executors.newVirtualThreadPerTaskExecutor();

  Future<Score> check(String pan) {
      return calls.submit(() -> bureau.score(pan));
  }`,
        o: [
          'Approve. Calls that wait are what virtual threads are for',
          'Block. The HTTP client will pin the carrier threads',
          'Block. Virtual threads must be reused from a pool',
          'Block. The limit of 20 calls to the bureau at once is gone',
        ],
        a: 3,
        ai: 0,
        why: 'The pool of 20 was also the limit for the partner. On a normal day you need about 150 × 0.1 = 15 calls at once, so the change looks fine in a test. On a bad day it is 150 × 2 = 300, and the key is blocked for an hour. Pinning is not the issue on JDK 25, and virtual threads are not meant to be pooled.',
        fix: `
private final Semaphore bureauLimit = new Semaphore(20);

Future<Score> check(String pan) {
    return calls.submit(() -> {
        if (!bureauLimit.tryAcquire(1, TimeUnit.SECONDS)) throw new BureauBusy();
        try { return bureau.score(pan); }
        finally { bureauLimit.release(); }
    });
}   // the limit is for one instance: with 4 instances use 5 permits each`,
        rule: 'Before you replace a thread pool, find out what it was limiting. Put that limit back in a form you can see.',
        ask: 'Which of our partners is protected today only by a thread pool size?',
      },
      {
        t: 'The import that runs on its own reader',
        ch: 4,
        ctx: 'A nightly job on one instance, JDK 21. It reads a file of 20,00,000 lines with one thread. Nothing else uses this pool. Rows do not depend on each other. importRow catches its own errors and writes them to a table. It skips a row that is already imported, so the job can run again after a crash. Memory is 1 GB, and the job has two hours, of which it needs one.',
        code: `
var pool = new ThreadPoolExecutor(8, 8, 0, TimeUnit.SECONDS,
    new ArrayBlockingQueue<>(100),
    new ThreadPoolExecutor.CallerRunsPolicy());

try (pool; var lines = Files.lines(file)) {
    lines.forEach(line -> pool.execute(() -> importRow(line)));
}`,
        o: [
          'Block. A queue of 100 will reject most of the 20 lakh rows',
          'Approve. A full queue slows the reader, which is the goal',
          'Block. The reader must never do the work of the pool',
          'Block. The job can end while rows are still in the queue',
        ],
        a: 1,
        ai: 0,
        why: 'When the queue is full, the reader imports a row itself, so it stops reading for a moment. Memory stays small and no row is lost. Closing the pool waits for the tasks (ExecutorService can be closed since JDK 19). We ran this shape with 5,000 rows: all were imported and the queue never passed 100.',
        fix: '',
        rule: 'CallerRunsPolicy is a good brake when the caller is a batch reader. It is a bad one when the caller must stay quick.',
        ask: 'Where do we load a whole file into a queue without a limit?',
      },
      {
        t: 'Exchange rates without a lock',
        ch: 2,
        ctx: 'A price service with 6 instances. Rates are refreshed once a minute by one scheduled thread. If a refresh fails, the scheduler logs it and runs again a minute later, and an alert fires after 5 minutes. The business accepts small differences between instances. If the alert fires, old rates stay in use until the on-call person decides, and the business has agreed to that.',
        code: `
private volatile Map<String, BigDecimal> rates = Map.of();

@Scheduled(fixedDelay = 60_000)
void refresh() { rates = Map.copyOf(bank.fetchAll()); }

BigDecimal convert(BigDecimal amount, String from, String to) {
    var r = rates;
    if (!r.containsKey(from) || !r.containsKey(to)) throw new RateMissing(from, to);
    return amount.multiply(r.get(from)).divide(r.get(to), 2, RoundingMode.HALF_EVEN);
}`,
        o: [
          'Block. The map must be a ConcurrentHashMap to be read safely',
          'Block. containsKey followed by get is a check-then-act race',
          'Approve. Each call works on one map that never changes',
          'Block. refresh and convert need the same lock',
        ],
        a: 2,
        ai: 1,
        why: 'The map is built first, cannot be changed, and is published by one volatile write. convert reads the field once, so both rates come from the same refresh. containsKey and get look like a race, but nobody can change this map between the two calls. During start-up the map is empty and callers get a clear error, which is better than a wrong price.',
        fix: '',
        rule: 'An unchangeable object behind one volatile field, with one writer and one read per operation, needs no lock.',
        ask: 'Do we have a method that reads the same volatile field twice?',
      },
      {
        t: 'Reports in parallel',
        ch: 7,
        ctx: 'A finance service on JDK 21, one instance. Each report has 5 sections. The AI-written PR loads the sections in parallel. The author tested one report: 6 s became 1.5 s. On the first of the month a reminder goes out at 9:00, and about 30 managers open a report within the same 5 seconds. All submits use the pool shown.',
        code: `
private final ExecutorService pool = Executors.newFixedThreadPool(8);

Future<Report> build(long id) {
    return pool.submit(() -> {
        List<Future<Section>> parts = new ArrayList<>();
        for (Part p : Part.values()) parts.add(pool.submit(() -> load(id, p)));
        List<Section> done = new ArrayList<>();
        for (Future<Section> f : parts) done.add(f.get());
        return new Report(done);
    });
}`,
        o: [
          'Block. Eight reports at once can wait for ever for sections',
          'Approve. A pool of 8 has enough room for 5 sections',
          'Block. ArrayList is not safe when sections load in parallel',
          'Block. f.get() hides an exception from a failed section',
        ],
        a: 0,
        ai: 2,
        why: 'If 8 reports start together, all 8 threads wait in f.get(), and their sections sit in the queue behind them. Nothing can run. We tried this shape: 1 report finished, and 0 of 8 did when they started together. The list is used by one thread only, so it is safe. get() throws when a section fails, so nothing is hidden.',
        fix: `
private final ExecutorService reports = Executors.newFixedThreadPool(8);
private final ExecutorService sections = Executors.newFixedThreadPool(16);
// build() runs on reports and submits its parts to sections, which never waits for either pool.
// Also give both queues a limit and get() a timeout.`,
        rule: 'A task must not wait for another task in the same limited pool.',
        ask: 'Which of our pools submit work to themselves?',
      },
    ],
  });
})();
