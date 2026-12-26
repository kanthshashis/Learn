(() => {
  const { esc, code, table, coach, ex, recap, fig, T, BX, AR, course } = KIT;
  /* Services that fail well. Programs and output below were run on OpenJDK 21.0.13.1, 2 cores. */
  course({
    id: 'resilience',
    name: 'Services that fail well',
    path: 'Reliability',
    level: 'Senior',
    line: 'You will be able to predict how a service behaves when a dependency slows down, limit the damage, and prove it with a test.',
    time: '7 chapters: about 1 h 15 min of reading, 3 h of exercises, 4 h project',
    full: true,
    metric: 'Hours of customer-facing failure per month',
    unit: 'h',
    guard: 'Release frequency and p99 latency on normal days',
    outcomes: [
      'Set timeouts for a whole call chain from one user deadline',
      'Calculate when retries and queues will keep an outage alive',
      'Choose limits, breakers and fallbacks, and name what each one breaks',
      'Roll out behind a tested kill switch and inject failure on purpose',
    ],
    lessons: [
      {
        part: 'The call',
        t: 'One deadline for the whole chain',
        min: 11,
        goal: 'Give every hop a time limit that fits inside what the user will wait.',
        body: `
<p>A user taps Pay and waits 500 ms before the app shows an error. Behind the tap, the order service calls the stock service with a timeout of one second. Every service in this chain "has timeouts". Each one looks fine in its own code review. Together they are wrong, because the inner limit is longer than the time the user has left.</p>
<p>We ran that chain on JDK 21 with real HTTP on one machine. Orders does 300 ms of its own work. Stock then needs 400 ms.</p>
${code(
  'Output of Chain.java, both versions',
  `Each hop has its own timeout (orders to stock: 1 s)
   314 ms  stock: start
   502 ms  user: gave up after 499 ms
   716 ms  stock: work finished
   721 ms  orders: stock answered 200
Time left is passed on
   325 ms  stock: 190 ms left, need 400, refused
   334 ms  orders: stock answered 504
   345 ms  user: got 504`,
)}
<p>In the first version the user has gone at 500 ms, but stock works until 716 ms and orders logs a success. Your dashboard shows a 200. The user saw a failure. During an overload this is worse than untidy: the busiest part of your system is spending its capacity on answers that nobody will read.</p>
<h2>Pass on the time left</h2>
<p>In the second version, each call carries the time that remains. Stock sees 190 ms, knows that it needs about 400, and refuses at once. The user gets an answer after 345 ms and stock does no work.</p>
${fig(
  620,
  214,
  'Timeline of a 500 millisecond deadline. Orders uses 300, stock has 190 left but needs 400 and would finish after the user has gone.',
  'Stock needs more time than the user has left. Only a passed-on deadline tells it so.',
  '<path d="M390 10V160" class="ln" stroke-dasharray="5 5"/>' +
    T(10, 34, 'user') +
    BX(90, 14, 300, 30, 'waits 500 ms', 'field') +
    T(10, 84, 'orders') +
    BX(90, 64, 180, 30, 'own work, 300') +
    T(10, 134, 'stock') +
    BX(275, 114, 240, 30, 'would need 400 ms', 'hot') +
    T(390, 184, 'user gone at 500 ms', 'text-anchor="middle"') +
    T(452, 104, 'nobody reads this', 'text-anchor="middle"'),
)}
${code(
  'Deadline.java',
  `import java.time.Duration;
import java.util.OptionalLong;

/** A point on this machine's monotonic clock. Never send it to another machine: send leftMs(). */
public record Deadline(long atNanos) {
  static final String HEADER = "X-Time-Left-Ms";
  static Deadline in(Duration d) { return new Deadline(System.nanoTime() + d.toNanos()); }

  /** Trust the caller only downwards: a missing, broken or huge header gives our own maximum. */
  static Deadline fromHeader(String value, Duration max) {
    long ms = max.toMillis();
    try { if (value != null) ms = Math.min(ms, Math.max(0, Long.parseLong(value.trim()))); }
    catch (NumberFormatException ignored) { }
    return in(Duration.ofMillis(ms));
  }
  long leftMs() { return Math.max(0, (atNanos - System.nanoTime()) / 1_000_000); }
  boolean canFit(long ms) { return leftMs() >= ms; }
}`,
)}
<p>Three decisions here matter:</p>
<ul>
<li><b>Send a duration, not a clock time.</b> Two machines can disagree about the time of day. A duration only loses the network time, so keep some milliseconds in reserve.</li>
<li><b>Use a monotonic clock inside the process.</b> <code>System.nanoTime()</code> does not jump when the system clock is corrected.</li>
<li><b>Never let a caller raise your limit.</b> The header can shorten your maximum. It cannot extend it. A missing or broken header gives your own maximum.</li>
</ul>
<p>gRPC can do this for you, but you must set the first deadline: without one, a client may wait for ever. Java and Go then pass it on by default. In C++ you must switch that on. What travels is the remaining time, so different clocks do no harm. Your server code must still stop its own work when the call is cancelled. With plain HTTP you must agree on a header and write a small filter for the server and the client. The header name here is our own, not a standard.</p>
<h2>What a timeout does not cover</h2>
<p>The JDK documentation says that a request with no timeout can block for ever. It does not say what happens to a slow body. So we tested it. The server sent headers at once and then one byte every 100 ms. With <code>HttpRequest.timeout(500 ms)</code>, the call returned a success after 3,986 ms. On this JDK 21 build, that timeout stopped counting when the headers arrived.</p>
<p>To limit the whole exchange, wait on the future yourself:</p>
${code(
  'Calls.java',
  `import java.io.IOException;
import java.net.http.*;
import java.util.concurrent.*;

/** Covers the whole exchange, body included. */
public final class Calls {
  static final class OutOfTime extends IOException { OutOfTime(String m) { super(m); } }

  static HttpResponse<String> send(HttpClient http, HttpRequest.Builder req, Deadline d)
      throws IOException, InterruptedException {
    long left = d.leftMs();
    if (left < 1) throw new OutOfTime("no time left, call not sent");
    var f = http.sendAsync(req.setHeader(Deadline.HEADER, Long.toString(left)).build(),
                           HttpResponse.BodyHandlers.ofString());
    try { return f.get(left, TimeUnit.MILLISECONDS); }
    catch (TimeoutException e) { throw new OutOfTime("gave up after " + left + " ms"); }
    catch (ExecutionException e) {
      if (e.getCause() instanceof IOException io) throw io;
      throw new IOException(e.getCause());
    } finally { f.cancel(true); }                  // no effect if finished; closes the exchange if not
  }
}`,
)}
<p>Look for the same gap elsewhere. A connection pool has its own waiting time. DNS and the TLS handshake may sit outside the timeout you set. The Amazon article in the sources describes a 20 ms limit that failed after deployments, because new connections also had to complete a handshake.</p>
<h2>Choosing the number</h2>
<p>A round number such as 30 seconds is not a decision. Start from both ends:</p>
<ol>
<li><b>From the user.</b> How long before they leave or tap again? This is the budget for everything.</li>
<li><b>From the dependency.</b> Decide how many good calls you accept to cut off. If one in a thousand is fine, start near its p99.9 and add network time.</li>
</ol>
<p>If the second number does not fit into the first, no timeout setting will save you. Make the work faster, do it in parallel, or answer the user first and finish later.</p>
${coach('Draw one important request with the time budget on every arrow. Teams often find a pool wait or a client default that is longer than the whole budget. Start with the longest number on the page.')}
<h2>What this costs</h2>
<p>Short limits turn slow successes into failures. If p99.9 is 450 ms and you choose 200 ms, you have created an incident of your own. Watch the timeout rate after each change.</p>
<p>Our code also has limits. Cancelling closes the client side, but it does not stop work that the server has already begun. Long work must check the deadline between its steps. And a timeout never tells you whether a write happened. Chapter 2 starts there.</p>
${ex('resilience1', 'a budget that does not add up', `<p>The gateway must answer in 1,900 ms. The order service does 150 ms of its own work, then calls stock (p99.9 is 120 ms), then payment (p99.9 is 700 ms), one after the other. A colleague wants two attempts for both calls, with a 100 ms pause between attempts. Does it fit? What would you allow?</p>`, `<p>Worst case for stock: 120 + 100 + 120 = 340 ms. For payment: 700 + 100 + 700 = 1,500 ms. With the order service's own work: 150 + 340 + 1,500 = 1,990 ms. It does not fit, and network time is not even counted.</p><p>Allow the second attempt for stock: 150 + 340 + 700 = 1,190 ms. That leaves 710 ms. A second payment attempt after a pause has only 610 ms, less than its p99.9. Don't make it here. Return "payment is being checked" and let a background job ask for the result, using the same payment key. If you want a payment retry in the request, first run stock in parallel or make payment faster.</p>`)}
${recap(['The user has one deadline. Every hop gets what is left of it.', 'Send the time left as a duration, and never accept more than your own maximum.', 'On JDK 21, HttpRequest.timeout did not cover a slow body in our test.', 'A timeout means "I don\'t know", not "it did not happen".'])}
`,
        q: {
          s: 'Orders has 190 ms left of a request deadline. Stock usually needs 400 ms and has a client timeout of 1 s. What should happen?',
          o: [
            [
              'Call stock and allow the full second, because it may be quick this time',
              'The answer would usually arrive after the user has gone.',
            ],
            [
              'Refuse now, or skip stock if the page allows it',
              'Right. The work cannot finish in time, so it only takes capacity from others.',
            ],
            ['Lower the client timeout to 190 ms and retry if it fails', 'The limit is right, but there is no time left for a retry.'],
          ],
          a: 1,
        },
        src: [
          [
            "Amazon Builders' Library: Timeouts, retries and backoff with jitter",
            'https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter',
          ],
          ['Google SRE Book: Addressing Cascading Failures', 'https://sre.google/sre-book/addressing-cascading-failures/'],
          [
            'JDK 21: HttpRequest.Builder',
            'https://docs.oracle.com/en/java/javase/21/docs/api/java.net.http/java/net/http/HttpRequest.Builder.html',
          ],
          ['gRPC: Deadlines', 'https://grpc.io/docs/guides/deadlines/'],
        ],
      },

      {
        part: 'The call',
        t: 'Retries that keep an outage alive',
        min: 13,
        goal: 'Reproduce a retry storm, and choose limits that let the service recover.',
        body: `
<p>"We use exponential backoff with jitter, so our retries are safe." Test that belief. Take a service with 20 workers and 100 ms of work per request. It can do about 200 requests a second, and it receives 160. At second 30 the work becomes three times slower. At second 40 it is fast again. When do users recover?</p>
${code(
  'Output of StormSim.java',
  `160 calls/s, capacity 200/s, work is 3x slower from t=30 s to t=40 s
users served, by period          10-30   30-40   40-70 140-170 |    sent/s   wasted    maxQ
1 attempt, no queue limit       100.0%    6.2%   36.7%  100.0% |       163       0%     845
3 attempts, no jitter           100.0%    6.2%    0.0%    0.0% |       477     100%   42465
3 attempts, full jitter         100.0%    5.1%    0.0%    0.0% |       482     100%   41685
3 attempts, 10% retry budget    100.0%    5.6%    0.0%  100.0% |       162       0%     994
3 attempts, queue limit 40      100.0%   34.1%   99.7%  100.0% |       162       0%      40
3 attempts, drop expired        100.0%    6.5%    4.0%    4.5% |       461      96%     547
budget + limit + drop           100.0%   32.6%   99.5%  100.0% |       161       0%      40`,
)}
<p>Read the last user column first. With three attempts, <b>nobody is served 100 seconds after the cause has gone</b>. Full jitter did not help. With one attempt the service recovers alone. Eight other random seeds gave the same pattern.</p>
<h2>Why it does not recover</h2>
${fig(
  620,
  210,
  'Loop: slow service leads to timeouts, timeouts lead to retries, retries lead to a longer queue, which leads to more timeouts.',
  'The first slowdown starts the loop. After that, the loop needs no cause.',
  BX(20, 80, 120, 50, '10 s slowdown') +
    AR('M140 105H190') +
    BX(195, 80, 120, 50, 'queue grows', 'hot') +
    AR('M255 80V45H405') +
    BX(410, 20, 150, 50, 'users time out', 'hot') +
    AR('M485 70V135') +
    BX(410, 140, 150, 50, '3x the requests', 'hot') +
    AR('M410 165H255V135'),
)}
<p>The arithmetic is short. Users make 160 calls a second. If every call times out, three attempts make 480 requests a second against a capacity of 200. The queue grows, so every call times out. The server is 100% busy and 100% of its work is wasted, because each answer is for a client that left.</p>
<p><b>The setup makes this result certain.</b> It is not a measurement of real services. In the simulation the queue has no limit, the oldest request goes first, the server cannot see that a client has left, and new users never slow down. Once every call times out, 480 against 200 can only get worse. We changed one thing at a time, with three attempts and full jitter. With 60 calls a second, it recovered. With a slowdown of 1 second, it recovered, but with 2 seconds it did not. When the newest request went first, it recovered. So ask which of these conditions your own service has.</p>
<p>Researchers call this a <b>metastable failure</b>: a short trigger pushes the system into a bad state, and something else keeps it there. In a study of 21 such failures from public reports, retries were the sustaining effect in more than half. Slack's report on 22 February 2022 is a useful case. The trigger was an upgrade that restarted an agent on the cache servers, which took them out of use in turn. A mostly empty cache then kept the databases overloaded, even after the team paused the restarts. Their clients already used backoff with jitter. The retries still added load.</p>
<p>Backoff moves retries to a later moment. It helps with a short spike. Under constant new traffic, the later moment is just as full.</p>
<h2>Retries multiply across layers</h2>
${code(
  'Output of Layers.java, database down',
  `1 layers x 3 attempts: 3 database calls for 1 click
2 layers x 3 attempts: 9 database calls for 1 click
3 layers x 3 attempts: 27 database calls for 1 click
4 layers x 3 attempts: 81 database calls for 1 click
5 layers x 3 attempts: 243 database calls for 1 click`,
)}
<p>You may also have a layer that you don't know about. We made a server close the connection without an answer. One <code>GET</code> with the JDK 21 <code>HttpClient</code> reached the server twice. <code>PUT</code> and <code>POST</code> arrived once. With the system property <code>jdk.httpclient.enableAllMethodRetry=true</code>, they arrived twice too, so don't set it when writes are not safe to repeat. We found no property that turns off only the repeated <code>GET</code>. <code>jdk.httpclient.redirects.retrylimit=1</code> stopped it in our test, but it also stopped the client from following redirects. Our own three attempts therefore became six requests. Count requests at the server, not in your code.</p>
<h2>Four rules for a retry</h2>
<ol>
<li><b>One layer retries.</b> Usually the one closest to the failure that still knows the deadline. The others pass the error up.</li>
<li><b>Only failures that may pass.</b> A 503 or a lost connection, yes. A 400, never.</li>
<li><b>Only calls that are safe to repeat.</b> A write needs a key that the server stores with the result.</li>
<li><b>A budget.</b> Retries may add 10% to normal traffic, not 200%. Google's SRE book describes the same idea: a 10% client budget keeps growth near 1.1 times, where three attempts alone approach 3 times.</li>
</ol>
${code(
  'Retry.java',
  `import java.io.IOException;
import java.net.http.*;
import java.util.concurrent.ThreadLocalRandom;

/** One per dependency, shared by all threads. */
public final class Retry {
  private final int maxAttempts; private final double perCall, maxTokens;
  private double tokens;
  Retry(int maxAttempts, double perCall, double maxTokens) {
    this.maxAttempts = maxAttempts; this.perCall = perCall; this.maxTokens = maxTokens; this.tokens = maxTokens;
  }
  private synchronized void earn() { tokens = Math.min(maxTokens, tokens + perCall); }
  private synchronized boolean spend() { if (tokens < 1) return false; tokens--; return true; }

  /** Only for calls that are safe to repeat. */
  HttpResponse<String> send(HttpClient http, HttpRequest.Builder req, Deadline total, long perTryMs)
      throws IOException, InterruptedException {
    earn();
    for (int attempt = 1; ; attempt++) {
      HttpResponse<String> res = null; IOException error = null;
      long tryMs = Math.min(perTryMs, total.leftMs());
      try {
        res = Calls.send(http, req, Deadline.in(java.time.Duration.ofMillis(tryMs)));
        if (res.statusCode() != 503) return res;           // 4xx and 500 will not improve by asking again
      } catch (IOException e) { error = e; }
      long pause = ThreadLocalRandom.current().nextLong(1, 101L << (attempt - 1));   // up to 100, 200, 400 ms
      boolean again = attempt < maxAttempts && total.canFit(pause + perTryMs / 2) && spend();
      if (!again) { if (error != null) throw error; return res; }
      Thread.sleep(pause);
    }
  }
}`,
)}
<p>Each call earns a tenth of a token, and each retry spends one. In a quiet hour the budget is full and a single lost call is repeated. In an outage the tokens run out after a moment, and the client stops adding load.</p>
<h2>What the budget does not fix</h2>
<p>Look at the budget row again. From second 40 to 70 it served 0%. The budget stopped the storm, but the old queue still had to be emptied. Only the queue limit brought users back quickly. That is chapter 3.</p>
<p>"Drop expired" alone also failed. The server skipped dead requests, then began work on requests that were almost dead. It finished them too late.</p>
<p>Know the weak points of <code>Retry</code> too. The tokens live in one process. With 40 instances and 10 saved tokens each, 400 extra requests can arrive at once. It retries every <code>IOException</code>, including ones that will not pass, such as a bad host name. It ignores a <code>Retry-After</code> header. The simulation has limits as well: rejecting a request is free there, and every user behaves the same.</p>
${coach('Ask one question about every retry in a review: what is the request rate when all calls fail? If nobody can answer with a number, the retry is not ready.')}
<h2>The simulation</h2>
<p>Save it and run <code>java StormSim.java sweep</code>. It takes a few seconds. Change <code>TIMEOUT</code>, the load or the attempts, and predict the result before you run it.</p>
${code(
  'StormSim.java, complete',
  `import java.util.*;

/** One service, 20 workers, 100 ms mean work: about 200 requests/s of capacity. Virtual time, fixed seed. */
public class StormSim {
  record Policy(String name, int attempts, boolean jitter, double budget, int queueLimit, boolean dropExpired) {}
  record Event(double at, long seq, Runnable run) {}
  static final class Call { final double born; int tries; boolean done; Call(double b) { born = b; } }
  static final class Try { final Call call; final double sent; boolean abandoned; Try(Call c, double s) { call = c; sent = s; } }

  static final int WORKERS = 20;
  static final double WORK = 0.100, TIMEOUT = 1.0;
  final PriorityQueue<Event> events =
      new PriorityQueue<>(Comparator.comparingDouble(Event::at).thenComparingLong(Event::seq));
  final Deque<Try> queue = new ArrayDeque<>();
  final Random rnd = new Random(42);
  final Policy p; final double load, slowFrom, slowTo;
  final int[] calls = new int[200], sent = new int[200], good = new int[200], wasted = new int[200], worked = new int[200];
  double now, tokens = 20; long seq; int busy, maxQueue;

  StormSim(Policy p, double load, double slowFrom, double slowTo) {
    this.p = p; this.load = load; this.slowFrom = slowFrom; this.slowTo = slowTo;
  }
  void at(double t, Runnable r) { events.add(new Event(t, seq++, r)); }
  double exp(double mean) { return -mean * Math.log(1 - rnd.nextDouble()); }

  void run(double until) {
    at(exp(1 / load), this::userArrives);
    while (!events.isEmpty() && events.peek().at() < until) {
      Event e = events.poll(); now = e.at(); e.run().run();
    }
  }
  void userArrives() {
    at(now + exp(1 / load), this::userArrives);          // open loop: users do not wait for us
    calls[(int) now]++;
    tokens = Math.min(20, tokens + p.budget());
    send(new Call(now));
  }
  void send(Call c) {
    c.tries++; sent[(int) now]++;
    Try t = new Try(c, now);
    if (busy == WORKERS && queue.size() >= p.queueLimit()) { failed(t); return; }   // shed: fast 503
    at(now + TIMEOUT, () -> { if (!c.done && !t.abandoned) failed(t); });
    if (busy < WORKERS) work(t); else { queue.add(t); maxQueue = Math.max(maxQueue, queue.size()); }
  }
  void failed(Try t) {
    t.abandoned = true;
    Call c = t.call;
    if (c.tries >= p.attempts()) return;
    if (p.budget() > 0) { if (tokens < 1) return; tokens--; }
    double cap = 0.2 * (1 << (c.tries - 1));             // 200 ms, then 400 ms
    at(now + (p.jitter() ? rnd.nextDouble() * cap : cap), () -> send(c));
  }
  void work(Try t) {
    busy++;
    double slow = now >= slowFrom && now < slowTo ? 3 : 1;
    at(now + exp(WORK * slow), () -> {
      busy--; worked[(int) now]++;
      if (t.abandoned) wasted[(int) now]++;              // the server cannot tell; it did the work anyway
      else { t.call.done = true; good[(int) t.call.born]++; }
      Try next;
      do { next = queue.poll(); } while (next != null && p.dropExpired() && now - next.sent > TIMEOUT);
      if (next != null) work(next);
    });
  }
  static int sum(int[] a, int from, int to) { return Arrays.stream(a, from, to).sum(); }
  double pct(int from, int to) { return 100.0 * sum(good, from, to) / sum(calls, from, to); }

  public static void main(String[] a) {
    int inf = Integer.MAX_VALUE;
    var policies = List.of(
        new Policy("1 attempt, no queue limit",    1, true, 0,   inf, false),
        new Policy("3 attempts, no jitter",        3, false, 0,  inf, false),
        new Policy("3 attempts, full jitter",      3, true, 0,   inf, false),
        new Policy("3 attempts, 10% retry budget", 3, true, 0.1, inf, false),
        new Policy("3 attempts, queue limit 40",   3, true, 0,   40,  false),
        new Policy("3 attempts, drop expired",     3, true, 0,   inf, true),
        new Policy("budget + limit + drop",        3, true, 0.1, 40,  true));
    System.out.println("160 calls/s, capacity 200/s, work is 3x slower from t=30 s to t=40 s");
    System.out.printf("%-30s %7s %7s %7s %7s | %9s %8s %7s%n", "users served, by period",
        "10-30", "30-40", "40-70", "140-170", "sent/s", "wasted", "maxQ");
    for (Policy p : policies) {
      var s = new StormSim(p, 160, 30, 40); s.run(180);
      System.out.printf(Locale.ROOT, "%-30s %6.1f%% %6.1f%% %6.1f%% %6.1f%% | %9.0f %7.0f%% %7d%n", p.name(),
          s.pct(10, 30), s.pct(30, 40), s.pct(40, 70), s.pct(140, 170), sum(s.sent, 140, 170) / 30.0,
          100.0 * sum(s.wasted, 140, 170) / Math.max(1, sum(s.worked, 140, 170)), s.maxQueue);
    }
    if (a.length > 0) sweep(inf);
  }
  static void sweep(int inf) {
    System.out.println("\\nNo slowdown, 1 attempt. Users served per second, t=60 to t=120");
    System.out.printf("%8s %14s %14s %14s%n", "offered", "no limit", "queue 40", "queue 400");
    for (int load : new int[]{100, 160, 190, 210, 240, 300, 400}) {
      System.out.printf("%8d", load);
      for (int q : new int[]{inf, 40, 400}) {
        var s = new StormSim(new Policy("", 1, true, 0, q, false), load, 0, 0); s.run(150);
        System.out.printf(Locale.ROOT, " %14.0f", sum(s.good, 60, 120) / 60.0);
      }
      System.out.println();
    }
  }
}`,
)}
${ex('resilience2', 'when is it safe?', `<p>Use the same service: 200 requests a second of capacity, three attempts, no queue limit. (a) Up to which user load can it always work off a backlog, even if every call fails? (b) What changes with a 10% budget? (c) Your product owner says "then buy three times the servers". Answer in two sentences.</p>`, `<p>(a) The load times three must stay below 200, so about 66 calls a second. That is 33% of capacity. Above it, the service works on a normal day, but a long enough slowdown can trap it.</p><p>(b) The load times 1.1 must stay below 200, so about 181 calls a second. The budget moves the limit from 33% to about 90%. The recovery is still slow near that limit, because little capacity is left to empty the queue.</p><p>(c) Three times the servers would survive this loop, but we would pay for it every day, and one more retry layer would make it nine times. A budget and a queue limit cost a few lines and protect us at the size we have.</p>`)}
${recap(['A retry storm can outlive its cause. Backoff and jitter do not prevent that.', 'Compare load times attempts with capacity. If it is higher, you can get trapped.', 'Retry in one layer, with a budget, only for calls that are safe to repeat.', 'Count requests at the server. Libraries may retry without telling you.'])}
`,
        q: {
          s: 'Capacity is 200 requests/s, users send 160/s, clients make 3 attempts with full jitter, and the queue has no limit. A 10 s slowdown ends. What is most likely?',
          o: [
            [
              'The backlog clears in seconds, since jitter has spread the retries',
              'Jitter spreads them in time. The total stays the same.',
            ],
            [
              'It recovers as soon as the clients reach their third attempt',
              'New users arrive all the time and begin their own three attempts.',
            ],
            ['It can stay overloaded, because 480 requests/s now arrive', 'Right. In our run nobody was served 100 seconds later.'],
          ],
          a: 2,
        },
        src: [
          ['USENIX ;login: Metastable Failures in the Wild', 'https://www.usenix.org/publications/loginonline/metastable-failures-wild'],
          ['Google SRE Book: Handling Overload', 'https://sre.google/sre-book/handling-overload/'],
          ["Slack's Incident on 2-22-22", 'https://slack.engineering/slacks-incident-on-2-22-22/'],
          [
            "Amazon Builders' Library: Timeouts, retries and backoff with jitter",
            'https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter',
          ],
        ],
      },

      {
        part: 'The load',
        t: 'Queues, overload and saying no early',
        min: 12,
        goal: 'Size a queue with arithmetic, and keep serving some users when too many arrive.',
        body: `
<p>Your thread pool has a queue of 10,000 "so that we never lose a request". On a normal day it is empty. On the bad day it fills, and then the oldest request in it has waited for minutes. You did not lose the request. You lost the user, and you still pay for the work.</p>
<h2>The arithmetic</h2>
<p>Little's law connects three averages in a stable system: <b>requests inside = arrival rate x time inside</b>. You will use it in three ways.</p>
${table(
  ['Question', 'Sum', 'Answer'],
  [
    ['How many connections are busy?', '110 calls/s x 0.05 s', '5.5 on average, so 8 leaves little room'],
    ['How many threads does a hanging call need?', '40 calls/s x 2 s timeout', '80 threads, for one small feature'],
    ['How long is the wait behind 400 others?', '400 / 200 per second', '2 s, longer than a 1 s timeout'],
  ],
)}
<p>The last line gives the rule for a queue limit: <b>limit = capacity x the wait you accept</b>. With 200 requests a second and an accepted wait of 200 ms, the limit is 40. Not 10,000.</p>
<h2>What happens at 105%</h2>
<p>We offered the simulated service more than it can do. No slowdown, no retries, a timeout of one second.</p>
${code(
  'Output of StormSim.java sweep',
  `No slowdown, 1 attempt. Users served per second, t=60 to t=120
 offered       no limit       queue 40      queue 400
     100             99             99             99
     160            162            162            162
     190            190            189            190
     210              0            198              0
     240              0            201              0
     300              0            200              0
     400              0            202              0`,
)}
${fig(
  620,
  290,
  'Chart. Without a limit, useful answers fall from 190 to zero when load passes 200 per second. With a queue limit of 40 they stay near 200.',
  'Served in time per second, from the run above. A queue without a limit turns 5% too much load into 100% failure.',
  '<path d="M70 20V240H600" class="ln"/>' +
    T(60, 45, '200', 'text-anchor="end"') +
    T(60, 145, '100', 'text-anchor="end"') +
    T(60, 245, '0', 'text-anchor="end"') +
    T(200, 262, '100', 'text-anchor="middle"') +
    T(330, 262, '200', 'text-anchor="middle"') +
    T(460, 262, '300', 'text-anchor="middle"') +
    T(586, 262, '400', 'text-anchor="middle"') +
    T(335, 283, 'requests offered per second', 'text-anchor="middle"') +
    '<path d="M200 141L278 78L317 50L343 240H586" class="ln" stroke-dasharray="6 5"/><path d="M200 141L278 78L317 51L343 42L382 39L460 40L586 38" class="ln" style="stroke-width:4"/>' +
    T(400, 28, 'queue limit 40', '') +
    T(400, 225, 'no limit', ''),
)}
<p>At 210 a second there are 5% too many requests. Without a limit, not 5% but <b>all</b> of them fail. Every request waits in the same long queue, so every request is late. The limit of 400 does no better, because it allows a wait of two seconds. A limit that is longer than the timeout is not a limit.</p>
<h2>The same thing over real HTTP</h2>
<p>Virtual threads make this easier to get wrong. A pool of 200 platform threads was an accidental limit. With one virtual thread per request, that limit is gone. The queue moves to the next scarce thing, usually the connection pool, where few people look.</p>
<p>This program has 8 "connections" of 50 ms each, so 160 calls a second. We send 110. From second 4 to 7 the database takes 500 ms.</p>
${code(
  'The handler in Overload.java',
  `static final Semaphore db = new Semaphore(8, true);          // stands for a connection pool
static final Semaphore admitted = new Semaphore(8 + 16);     // 8 working, 16 waiting
static volatile boolean shed, stalled;
static final AtomicInteger inside = new AtomicInteger();

static void handle(HttpExchange x) throws IOException {
  try (x) {
    if (shed && !admitted.tryAcquire()) { x.sendResponseHeaders(503, -1); return; }
    inside.incrementAndGet();
    try {
      db.acquire();
      try { Thread.sleep(stalled ? 500 : 50); } finally { db.release(); }
      x.sendResponseHeaders(200, -1);
    } finally { inside.decrementAndGet(); if (shed) admitted.release(); }
  } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
}`,
)}
${code(
  'Output, one run of each mode',
  `No limit, virtual threads, 3 attempts, full jitter
second   served/110   requests sent   inside (peak)
     2          110             110               7
     5            0             308             443
     8            0             328            1107
    11            0             332            1643
    14            0             333            2168
    17            0             321            2688

Shed above 24 inside, 3 attempts, full jitter
second   served/110   requests sent   inside (peak)
     2          110             110               7
     5            0             334              24
     8          110             110               6
    11          110             110               6
    14          110             110               6
    17          110             110               6`,
)}
<p>Without the limit, all six runs stayed dead until the end. In this one, more than 2,600 virtual threads waited for 8 connections. With the limit, service was normal again at second 8. At second 5 both modes served nobody: a stalled database can do 16 calls a second, and a wait behind 16 others takes a full second. Shedding did not save the bad seconds. It saved the ones after them.</p>
<p>Now the part that did not work. We ran the shedding mode ten times, and three runs did not recover. Other programs were using the same two cores heavily. In the one failed run where we measured the processor, it had no idle time. One possible reason is that the limit protects the connections, but accepting and rejecting a request also needs processor time. Another is the test itself: the program that sends the load ran on the same two cores, so its calls can time out even when the service is well. We did not separate the two, so "three of ten" says nothing about how often shedding fails in production. Take the lesson anyway: <b>a limit protects one resource</b>. Know which one runs out first.</p>
<h2>What to refuse first</h2>
<p>Under overload, not all requests are equal. Google's SRE book uses four levels, from most critical to sheddable. Two are often enough to begin: paying users before background jobs. The caller must send the level, because the server cannot guess it.</p>
<p>Refuse with 503 before you parse the body or open a transaction. Tell clients whether a retry makes sense. Keep the health check outside the limit. If the check fails because the server is busy, the platform restarts a server that was only full, and the others get its load.</p>
${coach('Look for every place where work can wait: accept queue, thread pool, connection pool, message topic, client library. Write the limit and the longest wait next to each. An empty field is your next incident.')}
<h2>What it costs</h2>
<p>A limit refuses some requests that would have been served, especially in short bursts. A fixed number is also only right for one speed. When the database became ten times slower, 16 waiting places meant a full second. A limit on waiting <em>time</em>, such as <code>tryAcquire(100, MILLISECONDS)</code>, follows the speed better. Bulk work with no user waiting is different. There a long, durable queue is correct, and the age of the oldest message is what you watch.</p>
${ex('resilience3', 'size the queue', `<p>An invoice service has 12 connections. A query holds one for 80 ms on average. Callers give up after 600 ms. The p99 without waiting is 200 ms. The pool allows a wait of 30 seconds. Normal load is 100 requests a second. Calculate the capacity, the busy connections, a waiting limit, and say what is wrong today.</p>`, `<p>Capacity: 12 / 0.08 = 150 requests a second. Busy on average: 100 x 0.08 = 8 of 12, or 67%.</p><p>Callers wait 600 ms and slow queries take 200 ms, so at most 400 ms may be spent waiting, less for network time. Choose 200 ms. The limit is 150 x 0.2 = 30 waiting requests, and the pool wait should be about 200 ms too.</p><p>Today a request may wait 30 seconds for a connection while its caller leaves after 0.6. In a slowdown the pool fills with dead requests: 30 s of waiting at 150 a second is 4,500 of them. What remains uncertain: the average hides variation, so test the limit of 30 with a load above 150 and look at p99.</p>`)}
${recap(['Requests inside = arrival rate x time inside. Use it before you choose any pool size.', "Queue limit = capacity x accepted wait. It must be shorter than the caller's timeout.", 'Virtual threads remove a limit that you may have depended on. Add one on purpose.', 'Each limit protects one resource. Load test to learn which one runs out first.'])}
`,
        q: {
          s: 'Capacity is 150 requests/s and callers time out after 600 ms. The queue limit is 600. What does it do in an overload?',
          o: [
            ['It holds up to 4 s of work, so nearly every answer is too late', 'Right. 600 / 150 = 4 seconds.'],
            ['It protects memory, and it keeps the wait below the timeout', 'It protects memory, but the wait is far above 600 ms.'],
            [
              'It smooths the peak, and the service catches up a little later',
              'It catches up only if load drops. Until then it serves dead requests.',
            ],
          ],
          a: 0,
        },
        src: [
          ['Google SRE Book: Addressing Cascading Failures', 'https://sre.google/sre-book/addressing-cascading-failures/'],
          ['Google SRE Book: Handling Overload', 'https://sre.google/sre-book/handling-overload/'],
          [
            'Kubernetes: Liveness, Readiness, and Startup Probes',
            'https://kubernetes.io/docs/concepts/configuration/liveness-readiness-startup-probes/',
          ],
        ],
      },

      {
        part: 'The load',
        t: 'Bulkheads, breakers and the harm they do',
        min: 11,
        goal: 'Contain one bad dependency, and know when a circuit breaker makes the outage bigger.',
        body: `
<p>The reviews service hangs. Reviews are a small box at the bottom of the product page. Ten minutes later nobody can see a price. The price service is healthy. What connects them is a pool of 40 threads.</p>
<p>Use the sum from chapter 3. Prices need 200 calls/s x 20 ms = 4 threads. Hanging reviews need 40 calls/s x 2 s = 80 threads. The small feature wants twice the pool.</p>
${code(
  'Output of Bulkhead.java, 6 seconds',
  `one shared pool        price calls under 300 ms: 196 of 1200, busiest 40 threads, reviews skipped 0
8 slots for reviews    price calls under 300 ms: 1200 of 1200, busiest 13 threads, reviews skipped 216`,
)}
<h2>A bulkhead is a small number</h2>
${code(
  'Simplified from Bulkhead.java',
  `static final Semaphore reviewSlots = new Semaphore(8);

if (!reviewSlots.tryAcquire()) { skipped.incrementAndGet(); return; }   // page without reviews
try { Thread.sleep(2_000); }                                          // the call that hangs
finally { reviewSlots.release(); }`,
)}
<p>With 8 slots, all 1,200 price calls were quick. Without them, 196 were. The price was 216 pages without reviews, and those reviews would have failed anyway. Nothing had to detect a failure or change state. That is why a bulkhead is a good first tool.</p>
<p>Choose the number from normal use: reviews need 40 calls/s x 50 ms = 2 slots on a good day. Eight leaves room for bursts and still leaves 32 threads for the rest. Release in <code>finally</code>, or each error loses a slot for ever.</p>
<h2>What a circuit breaker adds</h2>
<p>A bulkhead still sends some calls to a dead service, and those callers wait for the full timeout. A breaker counts results. Above a failure rate it opens and refuses at once. After a pause it lets some trial calls through. Callers save time, and the dependency gets quiet.</p>
<p>It also adds a second mode to your system, one that you rarely see. The Amazon article in the sources gives this as a reason for caution: modes are hard to test, and a breaker can make recovery slower.</p>
<h2>Three ways it makes things worse</h2>
<h3>1. It turns a partial failure into a full one</h3>
<p>A store has four shards. One dies. A quarter of all calls fail.</p>
${code(
  'Output of Breaker.java, 100 calls/s for 120 s',
  `one breaker, opens at 50%    healthy shards served 100.0%   calls sent to the dead shard 3038 of 3038   opened 0 times
one breaker, opens at 20%    healthy shards served   5.2%   calls sent to the dead shard  147 of 3038   opened 12 times
one breaker per shard, 50%   healthy shards served 100.0%   calls sent to the dead shard  210 of 3038   opened 12 times`,
)}
<p>The breaker at 20% cut off three healthy shards and served 5.2% of good traffic. The breaker at 50% never opened, so it did nothing. No threshold is right here, because the breaker watches the wrong thing. One breaker per shard isolated the bad one.</p>
${fig(
  620,
  200,
  'Left: one breaker for four shards blocks all. Right: one breaker per shard blocks only shard 2.',
  'Give each breaker one thing that fails as a unit: a shard, a region, a host or one operation.',
  T(140, 22, 'one breaker for all', 'text-anchor="middle"') +
    BX(80, 40, 120, 40, 'OPEN', 'hot') +
    BX(10, 130, 60, 40, '1') +
    BX(80, 130, 60, 40, '2', 'hot') +
    BX(150, 130, 60, 40, '3') +
    BX(220, 130, 60, 40, '4') +
    T(140, 110, 'all four blocked', 'text-anchor="middle"') +
    T(470, 22, 'one breaker per shard', 'text-anchor="middle"') +
    [
      ['1', 'ok'],
      ['2', 'hot'],
      ['3', 'ok'],
      ['4', 'ok'],
    ]
      .map(
        ([n, c], i) =>
          BX(335 + i * 70, 40, 60, 40, c === 'ok' ? 'closed' : 'OPEN', c) +
          (c === 'ok' ? AR('M' + (365 + i * 70) + ' 80V126') : '') +
          BX(335 + i * 70, 130, 60, 40, n, c === 'ok' ? '' : 'hot'),
      )
      .join(''),
)}
<h3>2. It counts the wrong events</h3>
<p>A customer types an invalid coupon and gets a 404. If that counts as a failure, one bad campaign code opens the breaker for everyone. The opposite also happens: slow calls count as successes. In Resilience4j the default limit for a "slow" call is 60 seconds.</p>
<h3>3. It reacts too late, or at a different time on each instance</h3>
<p>The Resilience4j defaults wait for 100 calls before they judge anything. An instance with 2 calls a second needs 50 seconds to collect them. With 40 instances you have 40 breakers, each with its own view. For minutes, some users succeed and some fail.</p>
<h2>A configuration to argue about</h2>
${code(
  'Resilience4j 2.x. Not run here: it needs your own project',
  `CircuitBreakerConfig.custom()
    .slidingWindowType(SlidingWindowType.TIME_BASED)
    .slidingWindowSize(30)                                  // seconds
    .minimumNumberOfCalls(20)                               // 10 s at 2 calls/s
    .failureRateThreshold(50)
    .slowCallDurationThreshold(Duration.ofMillis(400))      // default: 60 s
    .slowCallRateThreshold(60)
    .waitDurationInOpenState(Duration.ofSeconds(5))         // default: 60 s
    .permittedNumberOfCallsInHalfOpenState(5)
    .ignoreExceptions(CouponNotFoundException.class)        // the service answered correctly
    .build();`,
)}
<p>These numbers are examples. The questions are not. What fails as a unit? Which results are the customer's mistake? How many calls does one instance see in 30 seconds? How long may you stay closed to a service that is healthy again?</p>
<p>A breaker also does not limit parallel calls. While it is closed, 500 threads may enter. Use it with a bulkhead, not in place of one.</p>
${coach('Before you add a breaker, write down what the user sees while it is open. If the honest answer is "the same error, a little sooner", then a short timeout and a bulkhead may be enough.')}
<h2>A sensible order</h2>
<p>This is judgement, not a law. First a deadline. Then a limit on parallel calls. Then a retry budget, if you retry at all. Add a breaker when the first three are in place, calls are frequent enough to measure, and there is something useful to do while it is open. If you cannot say how you will test the open state, leave it out.</p>
${ex('resilience4', 'review a breaker', `<p>A payment client has one breaker for three banks. It opens at 40% failures with the default minimum of 100 calls. Each of 30 instances sees one payment every two seconds. "Card declined" is thrown as an exception. Bank B, with half of all payments, stops answering. Say what happens, and what you would change.</p>`, `<p>Bank B is 50% of traffic, so the failure rate passes 40%. But each instance needs 100 calls, and at 0.5 a second that takes 200 seconds. For over three minutes, every customer of bank B waits for the full timeout. Then the breaker opens and blocks banks A and C too, which are healthy. Each instance does so at its own moment.</p><p>Declined cards also count as failures. On an evening with many declined cards, the breaker is closer to opening with no bank down.</p><p>Changes: one breaker per bank, ignore declined cards, and use a time window with a small minimum. Even with a minimum of 10, an instance needs about 40 seconds for bank B at 0.25 calls a second. So the breaker is the weaker tool here. A slot limit per bank, and a short deadline, protect the other banks from the first second. A manual switch per bank is worth having too.</p>`)}
${recap(['A bulkhead limits what one dependency can take. It works without detecting anything.', 'A breaker must watch one thing that fails as a unit.', "Decide which results count as failures. A customer's mistake does not.", 'At low traffic, a breaker with default settings may react after the incident.'])}
`,
        q: {
          s: 'One of ten hosts behind a client fails every call. One breaker covers all ten and opens at 50% failures. What happens?',
          o: [
            ['It opens after some calls and protects the nine healthy hosts', 'The failure rate is only about 10%.'],
            [
              'It stays closed, and about one call in ten keeps failing',
              'Right. It needs to watch each host, or the host must leave the pool.',
            ],
            [
              'It opens and closes in turn, so users see errors in waves',
              'That needs a failure rate near the threshold. This one is far below.',
            ],
          ],
          a: 1,
        },
        src: [
          ['Resilience4j: CircuitBreaker', 'https://resilience4j.readme.io/docs/circuitbreaker'],
          [
            "Amazon Builders' Library: Timeouts, retries and backoff with jitter",
            'https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter',
          ],
          ['Google SRE Book: Addressing Cascading Failures', 'https://sre.google/sre-book/addressing-cascading-failures/'],
        ],
      },

      {
        part: 'The answer',
        t: 'Fallbacks that hide the failure',
        min: 11,
        goal: "Decide what to answer when you don't know, and make sure somebody notices.",
        body: `
<p>Here is a method that passes many reviews:</p>
${code(
  'A fallback that lies',
  `int stockFor(String sku) {
  try { return stockClient.get(sku); }
  catch (Exception e) { return 0; }        // never break the page
}`,
)}
<p>The stock service fails. The page works. Every product says "Sold out". The error rate is 0%, latency is excellent, and sales stop. The first alert is a phone call from the business. The code did not handle the failure. It changed a failure that you can see into a wrong answer that you can't.</p>
<h2>Say what kind of answer it is</h2>
<p>"Zero in stock" and "I don't know" are different facts. Give them different types, so that the caller must choose:</p>
${code(
  'From Fallback.java',
  `sealed interface Answer<T> {
  record Fresh<T>(T value) implements Answer<T> {}
  record Stale<T>(T value, Duration age) implements Answer<T> {}
  record Unavailable<T>(String reason) implements Answer<T> {}
}
static final class LastKnown<T> {
  private record Saved<T>(T value, long atNanos) {}
  private final Map<String, Saved<T>> saved = new ConcurrentHashMap<>();    // needs a size limit in real use
  private final Duration maxAge;
  final LongAdder fresh = new LongAdder(), stale = new LongAdder(), unavailable = new LongAdder();
  LastKnown(Duration maxAge) { this.maxAge = maxAge; }

  Answer<T> get(String key, Supplier<T> source) {
    try {
      T v = source.get();
      saved.put(key, new Saved<>(v, System.nanoTime()));
      fresh.increment();
      return new Answer.Fresh<>(v);
    } catch (RuntimeException e) {
      Saved<T> s = saved.get(key);
      Duration age = s == null ? null : Duration.ofNanos(System.nanoTime() - s.atNanos());
      if (s != null && age.compareTo(maxAge) <= 0) { stale.increment(); return new Answer.Stale<>(s.value(), age); }
      unavailable.increment();
      return new Answer.Unavailable<>(e.getClass().getSimpleName());
    }
  }
}
static String page(Answer<Integer> a) {
  return switch (a) {
    case Answer.Fresh<Integer>(var n) -> n > 0 ? "In stock" : "Sold out";
    case Answer.Stale<Integer>(var n, var age) -> n > 5 ? "In stock" : "Check at checkout";
    case Answer.Unavailable<Integer>(var why) -> "Check at checkout";
  };
}`,
)}
${code(
  'Output',
  `In stock
In stock  (stale, 12 left)
Check at checkout  (never seen)
Check at checkout  (too old)
fresh=1 stale=1 unavailable=2`,
)}
<p>The compiler now asks about each kind. When the count is old and low, the page says "Check at checkout". Someone from product should choose that text, not the person who writes the <code>catch</code>.</p>
<p>The three counters are the other half. <b>Alert on the share of answers that are not fresh.</b> Without that alert, you may run on the fallback for weeks. Then the last known values become too old, and the failure arrives long after its cause.</p>
<p>Three weak points stay. The map has no size limit, so real code needs one. A source that returns <code>null</code> is counted as fresh, and then <code>page</code> throws. And after a restart it is empty, exactly when a bad deployment and a sick dependency may meet.</p>
<h2>A fallback can move the outage</h2>
<p>Amazon has described an outage from around 2001. The website read shipping data from a cache. If the cache failed, each server asked the database directly. That worked for months. Then the caches failed at about the same time. All web servers went to the database, it locked up, and the fulfilment centres stopped working too.</p>
<p>Do the sum for your own cache. This is an example:</p>
${table(
  ['', 'Cache works', 'Cache is down'],
  [
    ['Requests per second', '2,000', '2,000'],
    ['Hit rate', '95%', '0%'],
    ['Database queries per second', '100', '2,000'],
    ['Change', '', '20 times more'],
  ],
)}
<p>If the database can serve 300 a second, chapter 3 tells you the rest. It will not serve 300 of them. With an open queue it will serve almost none, and other users of that database fail too. So give the fallback path its own limit, below what the database can spare. Some users get "not available". That is better than all of them.</p>
<p>The Amazon article goes further and advises against most fallbacks, because the second path is rarely used and rarely tested. Its better option is to use both paths all the time. If one path fails, the other is known to work.</p>
<h2>Fail open or fail closed</h2>
<p>Some checks protect something. When the check itself cannot run, you must choose: let the request pass (open) or refuse it (closed). There is no safe default. Compare the two mistakes.</p>
${table(
  ['Check', 'Common choice', 'Why'],
  [
    ['May this user see this record?', 'Closed', 'A leak cannot be taken back'],
    ['Rate limit for a public page', 'Open', 'The limit protects capacity. If its store is down, a fixed local limit still helps'],
    ['Rate limit for login', 'Closed, or a strict local limit', 'An attacker may cause the failure on purpose'],
    ['Fraud score for an order', 'Depends on the amount', 'Small orders pass and are checked later. Large ones wait'],
  ],
)}
<p>The third row matters. If a failure makes the check disappear, then causing the failure is an attack. Ask who gains when it happens.</p>
<p>The fourth row is a business decision with a number in it. Write down who decided and the limit in rupees. For example: "Orders under ₹2,000 pass for at most 30 minutes, then we stop." An open door needs a limit in amount and in time.</p>
${coach('Search your code for catch blocks that return 0, false, an empty list or null. For each one ask: can the caller tell this from a real answer? Fix the ones about money and permissions first.')}
<h2>When a simple fallback is fine</h2>
<p>An empty box for recommendations harms nobody. Hide the box, count it, and continue. You don't need three types for that. Use the longer form where a wrong answer costs money, leaks data or misleads a person.</p>
${ex('resilience5', 'open or closed', `<p>Your service asks a consent service before it sends a marketing SMS, and before it sends a one-time password (OTP) by SMS. The consent service is down. For each message: open or closed, what is the limit, and what do you measure?</p>`, `<p><b>Marketing: closed.</b> A late offer costs little. An SMS to a person who refused it may break the law and their trust. Keep the messages in a durable queue with an end date, so that a sale offer is not sent after the sale. Measure the age of the oldest message.</p><p><b>OTP: ask whether the check belongs there at all.</b> The user requested this message a second ago, so marketing consent should not decide it. Remove the dependency and get this confirmed by whoever owns privacy. That is better than a fallback. Until then, fail open for OTP only, with a strict local limit per phone number, because an attacker could use the opening to send many messages at your cost.</p><p>Measure how many OTPs were sent without a check. Alert when it is above zero for some minutes. A common mistake is to choose one answer for both, because both use the same client method.</p>`)}
${recap(['A default value hides an outage. Return "stale" and "unavailable" as their own kinds of answer.', 'Alert on the share of fallback answers, not only on errors.', 'Calculate the load on the second path before you need it, and limit it.', 'Open or closed depends on which mistake is worse, and on who can cause the failure.'])}
`,
        q: {
          s: 'A login rate limiter uses Redis. Redis is down. Which answer is best?',
          o: [
            [
              'Let logins pass without a limit, so customers can still work',
              'Password guessing then has no limit, and an attacker may have caused it.',
            ],
            [
              'Block every login until Redis is back and raise an alert',
              'Safe against guessing, but one store now stops the whole company.',
            ],
            ['Use a strict limit in each instance, and alert', 'Right. It is less exact, but it still limits guessing.'],
          ],
          a: 2,
        },
        src: [
          [
            "Amazon Builders' Library: Avoiding fallback in distributed systems",
            'https://builder.aws.com/content/3EuS9Sakq7L3VLQIF3qzfMfke1Y/avoiding-fallback-in-distributed-systems',
          ],
        ],
      },

      {
        part: 'The change',
        t: 'Flags, canaries and a switch that works',
        min: 12,
        goal: 'Release to a few users first, stop on a clear signal, and be able to turn it off.',
        body: `
<p>On 2 July 2019, Cloudflare released a new firewall rule. Tests had passed. The rule was even in a mode that only simulates. But the regular expression still ran, and it used all processor time on machines around the world. The normal software process had stages. Firewall rules had a faster path that went everywhere at once.</p>
<p>They had a kill switch, a global stop for the firewall. By their report, the outage began at 13:42, the switch was proposed at 14:02 and used at 14:07. Part of the delay was access: the login for the internal control panel ran behind the system that had failed.</p>
<p>Two lessons. <b>Configuration is a change like code</b>, so it needs stages too. And <b>a kill switch must work while the thing it kills is broken</b>.</p>
<h2>Old flags are loaded weapons</h2>
<p>Knight Capital, 1 August 2012, from the SEC order. A new feature reused an old flag. The dead code behind that flag was still in the program. A technician copied the new version to seven of eight servers. On the eighth, the flag started the old code, and it sent orders for about 45 minutes. The loss was over 460 million dollars.</p>
<p>One detail is easy to miss. During the incident the team removed the new code from the seven good servers. The flag was still on, so all eight now ran the old code. <b>A rollback is also a change.</b> Know what the old version does with the current flags and data.</p>
<p>So: never reuse a flag name. Give each flag an owner and an end date. Delete the code behind it. Compare the version on every instance before you turn it on.</p>
<h2>A small flag reader</h2>
${code(
  'From Flags.java',
  `public final class Flags {
  private record Snapshot(Map<String, Integer> percent, long atNanos) {}
  private final Map<String, Integer> safe;                  // percent to use when the flag is not in the loaded values
  private volatile Snapshot snapshot;
  Flags(Map<String, Integer> safe) { this.safe = Map.copyOf(safe); }

  boolean on(String flag, String userId) {
    Snapshot s = snapshot;
    Integer percent = s == null ? null : s.percent().get(flag);
    if (percent == null) percent = safe.getOrDefault(flag, 0);
    return bucket(flag + ":" + userId) < percent * 100;     // 10,000 buckets
  }
  void refresh(Supplier<Map<String, Integer>> remote) {
    try { snapshot = new Snapshot(Map.copyOf(remote.get()), System.nanoTime()); }
    catch (RuntimeException e) { /* keep the last snapshot; alert on ageSeconds() */ }
  }
  long ageSeconds() { Snapshot s = snapshot; return s == null ? -1 : (System.nanoTime() - s.atNanos()) / 1_000_000_000L; }

  static int bucket(String key) {
    var c = new CRC32(); c.update(key.getBytes(java.nio.charset.StandardCharsets.UTF_8));
    return (int) (c.getValue() % 10_000);
  }
}`,
)}
${code(
  'Output',
  `started while the flag service is down: 0 of 100000 users
5%:                                     5023
flag service fails later:               5023
killed:                                 0`,
)}
<p>What to look for in any flag library, yours or bought:</p>
<ul>
<li>A read never waits for the network. If the flag service is down, the last values stay.</li>
<li>If nothing was ever loaded, a safe value applies. Someone chose it on purpose.</li>
<li>The same user gets the same answer on every instance.</li>
<li>The age of the values is visible. An old snapshot means that your kill switch does nothing.</li>
</ul>
<p>Put the flag name into the hash. With the user id alone, the same 5% test every risky feature:</p>
${code(
  'Output of Canary.java, part 1',
  `id only:   49919 users in flag A, 100.0% of them also in flag B
flag + id: 50081 users in flag A, 5.4% of them also in flag B`,
)}
<h2>How long should a canary run?</h2>
<p>People ask for minutes. The real unit is requests. We simulated a good build with 0.2% errors and a bad one with 1%, and applied a simple rule 2,000 times.</p>
${code(
  'Output of Canary.java, part 2',
  `Rule: stop if the canary has 5 or more errors and at least twice the control's rate
 canary requests    bad build stopped   good build stopped
             200                 4.9%                 0.0%
             500                54.1%                 0.3%
            1000                92.2%                 3.8%
            2000                98.1%                15.0%
            5000               100.0%                 9.0%`,
)}
<p>After 200 requests, the rule finds a build with five times the errors in only 5% of cases. A green canary with 200 requests tells you almost nothing. At 1,000 requests it finds 92%.</p>
<p>Now look at the last column. More traffic did not make this rule simply better: at 2,000 requests it stopped 15% of the good builds. At that size a good canary has about 4 errors, so 5 errors next to a lucky control is common. A rule that often stops good releases will be switched off by the team. Test your rule against two equal builds before you trust it.</p>
${fig(
  620,
  150,
  'Stages: own staff, 5 percent, 25 percent, 100 percent, with a check after each.',
  'Move on after enough requests, not after a fixed number of minutes.',
  BX(10, 40, 110, 50, 'own staff') +
    AR('M120 65H160') +
    BX(165, 40, 90, 50, '5%') +
    AR('M255 65H295') +
    BX(300, 40, 90, 50, '25%') +
    AR('M390 65H430') +
    BX(435, 40, 90, 50, '100%', 'ok') +
    T(345, 122, 'compare canary and control at each step', 'text-anchor="middle"'),
)}
<p>Compare the canary with a control group of the same size at the same time. A comparison with yesterday also measures the weekday. Compare business results too, such as orders per visit. A page that shows "Sold out" to everyone has no errors.</p>
<p>The benefit is easy to calculate. A bug that breaks 20% of requests, seen by 5% of traffic, costs 1% of all requests.</p>
<h2>What a flag cannot undo</h2>
<p>A switch stops new damage. It does not repair rows already written, messages already sent or a column already dropped. For those, plan in steps: write in a form that the old version can read, wait, and remove the old form later.</p>
<p>Flags cost something too. Ten flags allow 1,024 combinations, and you will test very few. Keep the number small.</p>
${coach('Use your kill switch on a quiet working day, in production, with the team watching. Measure the time from the decision to the effect. If you have never done it, assume it does not work.')}
${ex('resilience6', 'a canary with little traffic', `<p>A B2B service gets 2 requests a second, and only from 9:00 to 18:00. The team runs a 5% canary for 15 minutes and calls it green. How many requests did it see? Suggest a better plan.</p>`, `<p>5% of 2 a second is 0.1 a second. In 15 minutes that is 90 requests. Our table shows that even 200 requests rarely find a build that fails 1% of the time. 1,000 requests would need 10,000 seconds, almost three hours.</p><p>Better: start with your own staff and test accounts, then go to 50% of traffic for one working day: 1 a second for nine hours gives about 32,000 requests. The damage from a bad build is larger with 50%, so add a fast stop for severe signs, such as five errors in a row, and keep the slow comparison for small differences.</p><p>With few customers, also choose by customer and not by request. One customer with unusual data can matter more than 10,000 equal requests. And use what does not need traffic: replay recorded read requests against the new build and compare the answers.</p>`)}
${recap(['Configuration and rules need stages, just like code.', 'A kill switch must work during the outage. Practise it and measure the time.', 'Plan a canary in requests, and test the stop rule on two equal builds.', "Never reuse a flag. Check what a rollback does with today's flags and data."])}
`,
        q: {
          s: 'A canary got 200 requests and had no errors. The old build fails 0.2% of requests. What do you know?',
          o: [
            [
              'Little. A build that fails 1% often looks clean at this size',
              'Right. In our run, the rule stopped such a build in only 5% of cases.',
            ],
            [
              'The new build is at least not worse than the one before it',
              'You would expect less than one error from the old build too. This proves nothing.',
            ],
            ['It is safe at 5%, so the next step can go to all users', 'The sample is too small to support any step.'],
          ],
          a: 0,
        },
        src: [
          [
            'Cloudflare: Details of the outage on July 2, 2019',
            'https://blog.cloudflare.com/details-of-the-cloudflare-outage-on-july-2-2019/',
          ],
          ['SEC order: Knight Capital Americas LLC (PDF)', 'https://www.sec.gov/litigation/admin/2013/34-70694.pdf'],
          ['Google SRE Workbook: Canarying Releases', 'https://sre.google/workbook/canarying-releases/'],
        ],
      },

      {
        part: 'The proof',
        t: 'Breaking it on purpose',
        min: 11,
        goal: 'Turn each promise about failure into a test that can disprove it.',
        body: `
<p>"We have timeouts, retries and a breaker." Good. Which test fails if someone deletes them? In many projects, none does. The code for failure is the least tested code you own, and it runs for the first time on your worst day.</p>
<h2>Start small: a dependency that misbehaves</h2>
<p>You don't need a chaos platform for the first step. You need a fake dependency with a switch. This one uses only the JDK:</p>
${code(
  'From ChaosTest.java',
  `enum Fault { NONE, ERROR_503, SLOW, HANG, DRIP, CLOSE }
static volatile Fault fault = Fault.NONE;
static final AtomicInteger hits = new AtomicInteger();

static void handle(HttpExchange x) throws IOException {
  hits.incrementAndGet();
  try (x) {
    switch (fault) {
      case NONE -> reply(x, 200);
      case ERROR_503 -> reply(x, 503);
      case SLOW -> { Thread.sleep(700); reply(x, 200); }
      case HANG -> Thread.sleep(5_000);
      case CLOSE -> { }                                   // connection closed, no response
      case DRIP -> {                                      // headers at once, then one byte per 100 ms
        x.sendResponseHeaders(200, 40);
        for (int i = 0; i < 40; i++) { x.getResponseBody().write('x'); x.getResponseBody().flush(); Thread.sleep(100); }
      }
    }
  } catch (InterruptedException | IOException e) { /* the client left */ }
}
static void reply(HttpExchange x, int status) throws IOException {
  x.sendResponseHeaders(status, 2); x.getResponseBody().write("ok".getBytes());
}`,
)}
<p>We ran two clients against it. The first uses <code>HttpRequest.timeout</code>, as most code does. The second uses <code>Calls</code> and <code>Retry</code> from chapters 1 and 2.</p>
${code(
  'Output of ChaosTest.java',
  `Usual client, HttpRequest.timeout(500 ms), limit 500 ms
  NONE       HTTP 200                      23 ms  1 sent  ok
  ERROR_503  HTTP 503                      53 ms  1 sent  ok
  SLOW       HttpTimeoutException         503 ms  1 sent  ok
  HANG       HttpTimeoutException         500 ms  1 sent  ok
  DRIP       HTTP 200                    3986 ms  1 sent  TOO SLOW
  CLOSE      IOException                  104 ms  2 sent  ok
Calls + Retry, 300 ms per try, limit 800 ms
  NONE       HTTP 200                      35 ms  1 sent  ok
  ERROR_503  HTTP 503                     323 ms  3 sent  ok
  SLOW       OutOfTime                    616 ms  2 sent  ok
  HANG       OutOfTime                    627 ms  2 sent  ok
  DRIP       OutOfTime                    692 ms  2 sent  ok
  CLOSE      IOException                  273 ms  6 sent  ok`,
)}
<p>Teams usually test an error and a delay. The first client passes both. It fails on DRIP, the case that few people think of. And CLOSE shows 6 requests where our code sent 3. We found the hidden retry of chapter 2 because this test counts at the server.</p>
<p>So test at least these:</p>
${table(
  ['Fault', 'What it finds'],
  [
    ['Clear error, 503', 'Retries without a limit'],
    ['Slow, longer than your timeout', 'Missing or wrong timeouts'],
    ['No answer at all', 'Pools that fill up'],
    ['Slow body', 'Timeouts that stop at the headers'],
    ['Closed connection', 'Hidden retries in libraries'],
    ['200 with a wrong or empty body', 'Code that trusts the status. Our test does not cover this one'],
  ],
)}
<h2>Then ask the question that matters</h2>
<p>A single call proves little about a storm. The most useful load test has three parts, and most teams stop after the first:</p>
<ol>
<li><b>Go past the limit.</b> Raise the load until useful answers fall. Note the number and which resource ran out.</li>
<li><b>Go back to normal load.</b> Don't restart anything.</li>
<li><b>Wait and look.</b> Does it recover alone? In how many seconds?</li>
</ol>
<p>Chapter 2 showed a service that looks fine in part 1 and never comes back in part 3. Write the third part as an assertion:</p>
${code(
  'A recovery check for StormSim, add it to main. We ran it',
  `for (Policy p : policies) {
  var s = new StormSim(p, 160, 30, 40); s.run(180);
  int back = -1;                                   // first second after which 10 s in a row are 99% served
  for (int t = 40; t < 160 && back < 0; t++) if (s.pct(t, t + 10) >= 99) back = t - 40;
  System.out.println((back >= 0 && back <= 30 ? "PASS " : "FAIL ") + p.name() + ": "
      + (back < 0 ? "never recovered" : "recovered after " + back + " s"));
}`,
)}
${code(
  'Output',
  `PASS 1 attempt, no queue limit: recovered after 20 s
FAIL 3 attempts, no jitter: never recovered
FAIL 3 attempts, full jitter: never recovered
FAIL 3 attempts, 10% retry budget: recovered after 37 s
PASS 3 attempts, queue limit 40: recovered after 1 s
FAIL 3 attempts, drop expired: never recovered
PASS budget + limit + drop: recovered after 1 s`,
)}
<p>Send the load from an <b>open loop</b>: new users arrive at a fixed rate, even when the service is slow. A tool that waits for each answer before it sends the next slows down together with your service. It hides the overload that you want to see.</p>
<h2>Experiments in a running system</h2>
<p>Some facts exist only in production: real data sizes, real configuration, real people on call. The published principles of chaos engineering describe a method that is close to a science experiment. In practice, write one page before you start:</p>
${code(
  'Experiment card, an example',
  `Belief:      If reviews hang, the product page stays under 400 ms at p99.
Measure:     Pages served per second, p99, orders per minute.
Fault:       2 s delay on calls to reviews.
Who:         One of 12 instances, Tuesday 11:00, 10 minutes.
Stop when:   p99 is above 600 ms for 1 minute, or orders fall by 5%.
Stop how:    Flag reviews-delay to 0. Tried at 10:45, took 8 seconds.
Told:        On-call, support lead, owner of reviews.
Result:      ...`,
)}
<p>The belief must be able to fail. "Let's see what happens" is not a belief. The stop must be tested before the fault is. And the experiment is not over until the result has an owner and a date.</p>
${coach('Begin in a test environment, with the dependency that caused your last incident. You already know that it can fail, and nobody will question why you test it.')}
<h2>When not to do it</h2>
<p>Don't inject a fault whose result you already know. If you know that the page dies without reviews, fix that first. Don't start without monitoring, without a stop, or during a sale. Don't use real payments or real messages to customers. And don't surprise the people on call in your first experiments. Trust is harder to repair than a server.</p>
<h2>Weak points of our own code</h2>
<p>We tried to break it, and these remain. The deadline does not stop work on the server. The retry budget is per process. The simulation makes rejection free, but our HTTP test failed in three of ten runs on a busy machine. All of this ran on one computer, without packet loss, TLS or a real database. Use these programs to learn and to ask questions. They are not a library.</p>
${ex('resilience7', 'write one experiment', `<p>Your checkout uses a retry budget and a queue limit. Your manager asks: "Would we survive ten slow seconds in the payment service at peak?" Write an experiment that can give the answer "no". Include the belief, the load, the fault, the measures and the stop.</p>`, `<p><b>Belief:</b> at 120% of last month's peak, after 10 seconds in which payment is three times slower, at least 99% of checkouts succeed again within 30 seconds, with no restart.</p><p><b>Where:</b> a test environment with production pool sizes and limits, and a fake payment service with a switch.</p><p><b>Load:</b> open loop at a fixed rate. Run 5 minutes normal, 10 seconds slow, then 5 minutes normal.</p><p><b>Measures:</b> successful checkouts per second, requests that arrive at payment per second (this shows retries), queue length, double payments per order (must be 0).</p><p><b>Stop:</b> it is a test environment, so run to the end even if it fails. You want to see whether it recovers.</p><p><b>What could prove us wrong:</b> successes stay low after the fault ends, or requests at payment stay above 1.1 times normal. Do one more run with the queue limit removed. If that run also passes, the test is too weak to detect the problem.</p><p><b>What it can't show:</b> how the real payment service behaves when it is slow, and what users do. Say this to your manager.</p>`)}
${recap(['A promise about failure needs a test that can disprove it.', 'Test slow bodies and closed connections, not only errors and delays.', 'After every overload test, return to normal load and check that the service recovers alone.', 'Try the stop before you start the fault.'])}
`,
        q: {
          s: 'A load test reached 130% of peak. Errors rose, then the test ended and the service was restarted. What is missing?',
          o: [
            ['A higher load, to find the point where the process crashes', 'Useful, but the crash point says nothing about recovery.'],
            ['A longer run at 130%, to reach a stable average for errors', 'The average during overload is not the main risk.'],
            ['A return to normal load without a restart, to see recovery', 'Right. The restart removed the evidence.'],
          ],
          a: 2,
        },
        src: [
          ['Principles of Chaos Engineering', 'https://principlesofchaos.org/'],
          ['Google SRE Book: Addressing Cascading Failures', 'https://sre.google/sre-book/addressing-cascading-failures/'],
        ],
      },
    ],

    lab: {
      kind: 'review',
      t: 'Review: the coupon client',
      min: 25,
      lang: 'Java',
      intro:
        'Checkout redeems a coupon through this class. Production: 12 instances on JDK 21, about 25 redemptions per second on each during a sale. Checkout has 1,500 ms for the whole call. A coupon can be redeemed once. The coupon service redeems on POST, stores no request key today, and can add one. It answers 404 for an unknown code, about 30% of calls during a sale. Its p99.9 is 250 ms. Its answers are a few bytes and arrive together with the headers, and a 200 always contains a whole number of paise. Rule from the product owner: if a redemption cannot be confirmed, charge the full price and say so on the page. A Quote with discount 0 makes the page do that. Find what would hurt in production.',
      code: [
        'import java.io.IOException;',
        'import java.net.URI;',
        'import java.net.http.*;',
        'import java.time.Duration;',
        'import java.util.concurrent.Semaphore;',
        'import java.util.concurrent.TimeUnit;',
        'import java.util.concurrent.atomic.AtomicInteger;',
        '',
        '/** One object per JVM, shared by all checkout threads. */',
        'public final class CouponClient {',
        '  record Quote(String code, int discountPaise) {}',
        '',
        '  private static final System.Logger log = System.getLogger("coupon");',
        '  private final HttpClient http = HttpClient.newBuilder()',
        '      .connectTimeout(Duration.ofMillis(200)).build();',
        '  private final Semaphore slots = new Semaphore(20);',
        '  private final AtomicInteger failures = new AtomicInteger();',
        '  private volatile long openUntil = System.nanoTime();',
        '',
        '  Quote redeem(String code, String orderId) throws InterruptedException {',
        '    if (openUntil - System.nanoTime() > 0) return new Quote(code, 0);',
        '    if (!slots.tryAcquire(50, TimeUnit.MILLISECONDS)) return new Quote(code, 0);',
        '    try {',
        '      var req = HttpRequest.newBuilder(URI.create("http://coupons/v1/redemptions"))',
        '          .timeout(Duration.ofMillis(400))',
        '          .POST(HttpRequest.BodyPublishers.ofString(code)).build();',
        '      var res = send(req);',
        '      slots.release();',
        '      if (res.statusCode() != 200) {',
        '        if (failures.incrementAndGet() >= 20) openUntil = System.nanoTime() + 30_000_000_000L;',
        '        return new Quote(code, 0);',
        '      }',
        '      failures.set(0);',
        '      return new Quote(code, Integer.parseInt(res.body().trim()));',
        '    } catch (IOException e) {',
        '      log.log(System.Logger.Level.DEBUG, "coupon service failed", e);',
        '      return new Quote(code, 10_000);',
        '    }',
        '  }',
        '',
        '  private HttpResponse<String> send(HttpRequest req) throws IOException, InterruptedException {',
        '    IOException last = null;',
        '    for (int i = 0; i < 5; i++) {',
        '      try {',
        '        return http.send(req, HttpResponse.BodyHandlers.ofString());',
        '      } catch (IOException e) {',
        '        last = e;',
        '      }',
        '    }',
        '    throw last;',
        '  }',
        '}',
      ],
      need: 3,
      defects: [
        {
          l: [26, 45],
          sev: 'Critical',
          n: 'A redemption is repeated without a key',
          d: 'A timeout does not show whether the coupon service did the work. The POST carries only the code, and orderId is never sent. If the first attempt redeemed the coupon and the answer was late, the second finds it already used. The customer loses the coupon and pays the full price.',
          fix: 'Send orderId as an idempotency key. The service stores it with the result under a unique constraint and returns the same result for the same key. Until it does, do not retry this call.',
          ai: true,
        },
        {
          l: [43, 47],
          sev: 'High',
          n: 'Five attempts, no pause and no budget',
          d: 'Five attempts of 400 ms take 2 seconds, longer than the 1,500 ms that checkout has. When every attempt times out, one redemption holds a slot for 2 seconds, so 20 slots serve only 10 of the 25 redemptions per second. Those slots still send 50 requests per second on each instance, twice the normal load on a service that is already slow.',
          fix: 'At most two attempts, a random pause, a check of the time left, and a retry budget shared by all threads.',
          ai: true,
        },
        {
          l: [35, 36, 37],
          sev: 'High',
          n: 'The fallback gives money away',
          d: 'If the service cannot be reached, every order gets 100 rupees off. Any made-up code works during an outage. The only trace is a DEBUG line, so nobody notices.',
          fix: 'Return discount 0, as the product rule says. Count these answers and alert on their share.',
          ai: false,
        },
        {
          l: [28],
          sev: 'High',
          n: 'The slot is lost when a call fails',
          d: 'release() runs only after a normal return. An IOException or an interrupt skips it. After 20 failures the instance has no slots left and refuses every coupon until it is restarted.',
          fix: 'Release in a finally block that starts directly after a successful tryAcquire.',
          ai: false,
        },
        {
          l: [29, 30],
          sev: 'Medium',
          n: 'The breaker counts the wrong events',
          d: 'A 404 for a mistyped code counts as a failure, so 20 bad codes in a row turn coupons off for 30 seconds. Timeouts go to the catch block and are never counted, so a dead service does not open it.',
          fix: 'Count timeouts, IOException and 5xx. Treat a 404 as a correct answer.',
          ai: false,
        },
      ],
      decoys: {
        15: 'A connect timeout of 200 ms is a sensible limit inside one data centre.',
        18: 'Subtracting two nanoTime values is the correct way to compare them. Volatile makes the write visible to other threads.',
        22: 'Waiting at most 50 ms for a slot is a bulkhead. Discount 0 follows the product rule.',
        25: 'A limit of 400 ms per attempt fits a p99.9 of 250 ms. The problem is the number of attempts.',
      },
    },

    exam: [
      [
        'A service can do 300 requests/s. Users send 150/s. Clients make 3 attempts, and there is no queue limit. Can a short slowdown trap it?',
        [
          'No, because it has twice the capacity that users need',
          'Yes, because 450 requests/s may arrive when all fail',
          'Only if the clients retry without any jitter',
        ],
        1,
        'Compare load times attempts with capacity: 150 x 3 = 450, more than 300. Jitter changes when they arrive, not how many.',
      ],
      [
        'A dependency hangs. It gets 30 calls/s, each with a 3 s timeout. How many threads can it hold?',
        ['About 90', 'About 30', 'About 10'],
        0,
        'Requests inside = rate x time: 30 x 3 = 90.',
      ],
      [
        'You move a service from 200 platform threads to one virtual thread per request. What must you check first?',
        [
          'That the heap is big enough for 200 virtual thread stacks',
          'That CPU-heavy requests are now faster than they were before',
          'That something still limits how many requests wait for the database',
        ],
        2,
        'The old pool was a limit by accident. Without it, the queue moves to the connection pool and can grow without end.',
      ],
      [
        'Pass on "300 ms left" or "expires at 10:15:02.300"?',
        [
          'The clock time, because it also includes the network time',
          'The time left, because server clocks may not agree',
          'Either one, as long as all services use UTC',
        ],
        1,
        'UTC does not make clocks equal. A duration loses only the transfer time, which you can reserve.',
      ],
      [
        'A cache serves 98% of 5,000 requests/s. It fails, and all requests go to the database. How much does database load grow?',
        ['About 2 times', 'About 20 times', 'About 50 times'],
        2,
        'Normally 2% is 100 queries a second. Now it is 5,000.',
      ],
      [
        'Error rate is 0% and latency is low, but orders fell by 60%. Which cause fits best?',
        [
          'A fallback returns default values, and no alert watches it',
          'A retry storm has filled the queues of the order service',
          'A canary at 5% is failing about one in five requests',
        ],
        0,
        'A storm raises latency and errors. A canary like that costs about 1% of requests. A silent default value looks healthy.',
      ],
      [
        'You need to stop a harmful feature now. Which kill switch design is the weakest?',
        [
          'Each instance polls every 5 s and keeps its last values',
          'The switch page sits behind the login that the feature broke',
          'A config file on each host that a script changes in one minute',
        ],
        1,
        'A slow switch still works. A switch behind the broken system does not. Cloudflare described this kind of delay in July 2019.',
      ],
      [
        'A queue limit of 400 is set for a service that does 200 requests/s. Callers wait 1 s. Load is 240/s. What do users see?',
        [
          'About 200 good answers per second and 40 fast errors',
          'Good answers for all, but each about two seconds late',
          'Almost no good answers, because the queue holds 2 s of work',
        ],
        2,
        'In the simulation, a limit of 400 served 0 at this load. The queue must be shorter than the timeout.',
      ],
    ],

    project: {
      t: 'Prove that one service recovers',
      time: '4 hours',
      why: 'You will leave with one number that your team does not have today: how many seconds your service needs to recover after a slowdown, with no restart.',
      steps: [
        'Choose one endpoint with one important dependency. Draw the call chain and write every timeout, pool size, pool wait and number of attempts on it, with the file where each is set.',
        'Do the arithmetic: capacity, busy connections, longest wait in each queue, and requests per second when every call fails.',
        'Put a fake dependency with a switch in a test environment: 503, slow, no answer, slow body, closed connection. Count requests at the fake.',
        'Run an open-loop load: 5 minutes normal, 10 seconds slow, 5 minutes normal. Record useful answers per second and the time to recover.',
        'Make one change, such as a queue limit or a retry budget. Run the same test again and compare. Then run it once with the change removed.',
      ],
      done: [
        'The map shows every limit, and each number has a file or a setting name next to it',
        'Two runs under the same load show useful answers per second before, during and after the slowdown',
        'The test fails when your change is removed',
        'The report lists what the test could not show, and one open risk with an owner',
      ],
      tplName: 'recovery-report.md',
      tpl: `# Recovery report: SERVICE / ENDPOINT

## Map
| Hop | Timeout | Pool size | Longest wait | Attempts | Set in |
|-----|---------|-----------|--------------|----------|--------|
|     |         |           |              |          |        |

User deadline:            ms
Sum of the worst case:    ms

## Arithmetic
- Capacity (pool size / time per call):
- Busy on average (rate x time):
- Requests/s if every call fails (rate x attempts, all layers):
- Can it be trapped? (is the line above higher than capacity?)

## Belief
After 10 s of a SLOWER dependency at LOAD, useful answers are back above    % within    s, with no restart.

## Runs (same load, same machine)
| Run | Before | During | After 30 s | After 5 min | Requests/s at the dependency |
|-----|--------|--------|------------|-------------|------------------------------|
| Today          | | | | | |
| With change    | | | | | |
| Change removed | | | | | |

## Decision
What we changed, and what it costs on a normal day:

## Not shown by this test

## Open risk
Risk:            Owner:            Date:
`,
    },

    cases: [
      {
        t: 'One more retry, just in case',
        ch: 2,
        ctx: 'Stock is a read-only service with capacity for 2,000 requests per second. At peak, 500 user requests per second need it. The API gateway already makes up to 3 attempts, and so does the order service that contains this code. The pull request adds the loop below.',
        code: `
Stock stock(String sku) throws IOException, InterruptedException {
    for (int i = 1; ; i++) {
        try {
            return stockClient.get(sku);           // 200 ms timeout for each attempt
        } catch (IOException e) {
            if (i == 3) throw e;
            Thread.sleep(ThreadLocalRandom.current().nextLong(100L << i));
        }
    }
}`,
        o: [
          'Approve. Reads are safe to repeat, and full jitter spreads the load',
          'Block. The random pause can be zero, so it needs a minimum value',
          'Block. With the retries above it, one user can cause 27 stock calls',
          'Block. Thread.sleep in a request thread must become a scheduled task',
        ],
        a: 2,
        ai: 0,
        why: 'Three layers with three attempts give 3 x 3 x 3 = 27. If stock is down at peak, up to 13,500 requests per second want to reach a service that can do 2,000. Stock cannot recover. Repeating a read is safe for the data, but not for the load. A pause near zero is normal with full jitter, and sleeping is not the main cost here.',
        fix: `
Stock stock(String sku) throws IOException, InterruptedException {
    return stockClient.get(sku);     // one attempt here; only the gateway repeats, with a 10% budget
}`,
        rule: 'Before you add a retry, multiply the attempts of every layer. Only one layer should repeat a call.',
        ask: 'Which of our calls has the most retry layers, counting the libraries?',
      },
      {
        t: 'The door that returns 503',
        ch: 3,
        ctx: 'A Java 21 service handles each request in a virtual thread. The pool has 8 database connections, and a query holds one for about 50 ms. Callers give up after 500 ms and retry a 503 only within a 10% budget. The filter runs before the body is read, and requests are handled synchronously. Health checks use another port.',
        code: `
private final Semaphore admitted = new Semaphore(24);   // 8 working, 16 waiting

public void doFilter(ServletRequest q, ServletResponse s, FilterChain next)
        throws IOException, ServletException {
    if (!admitted.tryAcquire()) {
        rejected.increment();
        ((HttpServletResponse) s).setStatus(503);
        return;
    }
    try { next.doFilter(q, s); }
    finally { admitted.release(); }
}`,
        o: [
          'Approve. The wait stays near 100 ms, and the rest fail quickly',
          'Block. It should wait for a permit, so that fewer users see errors',
          'Block. Virtual threads are cheap, so a limit only wastes capacity',
          'Block. A semaphore cannot be shared safely by virtual threads',
        ],
        a: 0,
        ai: 2,
        why: 'Eight connections at 50 ms serve 160 requests per second. Sixteen waiting requests need about 100 ms, well below the 500 ms limit. Virtual threads are cheap, but connections are not. An open wait would build the long queue that this filter prevents. All requests here are handled synchronously, so finally is the right place to release.',
        fix: '',
        rule: 'A limit near the front door is good code when its number comes from capacity and accepted wait.',
        ask: 'What limits the number of waiting requests in our services today?',
      },
      {
        t: 'The permission check that never fails',
        ch: 5,
        ctx: 'A hospital portal asks a policy service whether a user may open a patient file. The policy service had two short outages last month, and support received 300 calls. The team wants fewer calls. The alert fires when more than 5% of checks fail.',
        code: `
boolean mayOpen(String userId, String fileId) {
    try {
        return policyClient.allowed(userId, fileId);
    } catch (PolicyTimeoutException e) {
        metrics.counter("policy.timeout").increment();
        log.warn("policy service timeout, allowing {}", userId);
        return true;
    }
}`,
        o: [
          'Approve. Outages are short, and every allowed access is logged',
          'Block. It must refuse access when the answer is unknown',
          'Block. The log line should also contain the id of the file',
          'Block. It should retry three times before it allows access',
        ],
        a: 1,
        ai: 3,
        why: 'During an outage, every logged-in user can open every patient file. A privacy leak cannot be undone, and an attacker could cause the timeout on purpose. Retries only delay the same wrong answer. The file id in the log would help an investigation, but it would not prevent the leak. If doctors need access in an emergency, build a separate emergency access with a reason, an audit and a review.',
        fix: `
    } catch (PolicyTimeoutException e) {
        metrics.counter("policy.unavailable").increment();
        throw new AccessCheckUnavailable(e);     // shown as "try again", never as "allowed"
    }`,
        rule: 'If a check protects data, "I don\'t know" means no. Improve the check, not the exception.',
        ask: 'Which of our security checks answer yes when they fail?',
      },
      {
        t: 'Five percent of the customers',
        ch: 6,
        ctx: 'A new price calculation goes live behind a flag. Both versions only read data. The flags object reads values from memory. A background job loads them every 5 seconds, keeps the last values on failure, and alerts when they are older than 60 seconds. Before the first load, unknown flags are 0%. The team used the switch in production yesterday.',
        code: `
Price price(Cart cart, String userId) {
    int percent = flags.percent("price-engine-2026-01");        // in memory, 0 to 100
    var crc = new CRC32();
    crc.update(("price-engine-2026-01:" + userId).getBytes(StandardCharsets.UTF_8));
    boolean fresh = crc.getValue() % 100 < percent;
    Price p = fresh ? newEngine.price(cart) : oldEngine.price(cart);
    metrics.counter("price.served", "engine", fresh ? "new" : "old").increment();
    return p;
}`,
        o: [
          'Block. If the new engine throws, it must fall back to the old one',
          'Block. CRC32 is not a secure hash, so users can choose their group',
          'Block. Reading the flag from memory can delay a stop by five seconds',
          'Approve. Each user stays in one group, and the switch is proven',
        ],
        a: 3,
        ai: 1,
        why: 'The hash includes the flag name and the user, so the group is stable on every instance and different for each flag. No secret depends on it, so CRC32 is fine. A delay of about five seconds is a good price for reads that never wait on a network. A silent fallback to the old engine would hide the errors that the canary should show.',
        fix: '',
        rule: 'A good rollout has a stable group, a safe start value, a visible result per group and a switch that was really used.',
        ask: 'When did we last use a kill switch in production, and how long did it take?',
      },
    ],
  });
})();
