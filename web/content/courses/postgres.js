(() => {
  const { esc, code, table, coach, ex, recap, fig, T, BX, AR, course } = KIT;
  /* PostgreSQL under real load. Plans and timings: PostgreSQL 16.16, 2 cores, 128 MB shared_buffers, shared with other jobs. */
  const pgPlan = 'Measured on a small, busy test machine: PostgreSQL 16.16, 2 cores. Trimmed.';
  course({
    id: 'postgres',
    name: 'PostgreSQL under real load',
    path: 'Data',
    level: 'Senior',
    full: true,
    line: 'Read a query plan, choose the right index, ship a migration without a lock queue, and prove each change with numbers.',
    time: '7 chapters: about 1 h of reading, 3 h of exercises, 4 h project',
    metric: 'Queries slower than 500 ms per day',
    unit: '',
    guard: 'Write latency, failed requests and wrong balances must not go up.',
    outcomes: [
      'Find the first wrong row estimate in a plan and say whether fixing it will help',
      'Design an index from a query, and explain why an existing index is ignored',
      'Run schema changes that give up quickly instead of blocking every request',
      'Stop lost updates, table bloat and pool exhaustion with evidence, not guesses',
    ],
    lessons: [
      {
        part: 'Reading evidence',
        t: 'Read the plan, not the cost',
        min: 9,
        goal: 'Find the step that does the wasted work, and test if a wrong estimate caused it.',
        body: `<p>A settlement report takes almost 3 seconds. A colleague looks at the plan, sees "Index Scan", and says the query is fine because it uses the index. That is a common wrong belief. In this plan, the index scan is the problem.</p>
<p>All examples in this course use one small shop: 200,000 customers, 1.5 million orders and 2.25 million order items. Amounts are in paise. The machine is small and other jobs were running on it, so read the times as a comparison and not as a benchmark. The page counts are more stable than the times. Parallel query was off for these plans, to keep them short. With the default settings you will also see <code>Gather</code> and parallel workers, and then the numbers per loop are averages over the workers too.</p>
${code(
  'The slow report: ' + pgPlan,
  `
EXPLAIN (ANALYZE, BUFFERS)
SELECT sum(i.price_paise * i.qty)
FROM orders o JOIN order_items i ON i.order_id = o.id
WHERE lower(o.status) = 'delivered';

Aggregate  (actual time=2851.335..2851.337 rows=1 loops=1)
  Buffers: shared hit=5615257 read=53171
  ->  Nested Loop  (rows=11250) (actual rows=2115115 loops=1)
        ->  Seq Scan on orders o  (rows=7500) (actual time=0.011..537.673 rows=1409938 loops=1)
              Filter: (lower(status) = 'delivered'::text)
              Rows Removed by Filter: 90062
        ->  Index Scan using order_items_order on order_items i
              (rows=2) (actual time=0.001..0.001 rows=2 loops=1409938)
              Index Cond: (order_id = o.id)
              Buffers: shared hit=5615257 read=24495
Execution Time: 2851.390 ms
`,
)}
<h2>Read it in this order</h2>
<h3>1. Find the first large gap between estimate and reality</h3>
<p>Start at the deepest, most indented steps and move up. The scan on orders expected 7,500 rows and got 1,409,938. That is 188 times more. Every decision above that step was made for a small input.</p>
<h3>2. Multiply by loops</h3>
<p>The index scan shows 0.001 ms and 2 rows. This looks free. But both numbers are an average for one loop, and there were 1,409,938 loops. The step touched pages 5.6 million times. Most were already in memory, so "hit" does not mean "cheap".</p>
<h3>3. Read buffers before time</h3>
<p>One buffer is one 8 kB page. "Hit" means PostgreSQL found it in its own cache. "Read" means it asked the operating system, which may also have had it in memory. When you compare two versions of a query, the total of hit and read is steadier than the milliseconds.</p>
${fig(640, 230, 'A wrong estimate of 7500 rows leads to a nested loop with 1.4 million index lookups', 'The planner chose well for 7,500 rows. It got 1.4 million.', BX(10, 30, 170, 60, 'Scan orders|expects 7,500', 'field') + AR('M180 60H240') + BX(245, 30, 170, 60, 'Choose nested loop|good if few rows', '') + AR('M415 60H470') + BX(475, 30, 155, 60, 'Expected cost|11,250 rows', 'ok') + BX(10, 140, 170, 60, 'Scan orders|returns 1,409,938', 'hot') + AR('M180 170H240') + BX(245, 140, 170, 60, 'Same nested loop|1,409,938 loops', '') + AR('M415 170H470') + BX(475, 140, 155, 60, 'Real work|5.6 M page hits', 'hot'))}
<h2>Why was the estimate wrong?</h2>
<p>PostgreSQL keeps statistics about columns. It had good statistics for <code>status</code>, but none for <code>lower(status)</code>. With no data it used a fixed guess, 0.5% of the table. You can see it: 0.5% of 1,500,000 is 7,500. When an estimate is suspiciously round like this, suspect a missing statistic.</p>
<p>The best fix is to store one spelling and remove <code>lower()</code>. If you can't change the query this week, give the planner statistics on the expression. This works from PostgreSQL 14.</p>
${code(
  'After giving the planner real numbers: ' + pgPlan,
  `
CREATE STATISTICS orders_lower_status ON (lower(status)) FROM orders;
ANALYZE orders;

Hash Join  (rows=2114175) (actual time=702.233..1701.444 rows=2115115 loops=1)
  Hash Cond: (i.order_id = o.id)
  Buffers: shared hit=12533 read=34893, temp read=15861 written=15861
  ->  Seq Scan on order_items i  (rows=2250000) (actual rows=2250000 loops=1)
  ->  Hash  (actual rows=1409938 loops=1)
        Buckets: 262144  Batches: 16  Memory Usage: 5495kB
        ->  Seq Scan on orders o  (rows=1409450) (actual rows=1409938 loops=1)
Execution Time: 1837.135 ms
`,
)}
<p>Two sequential scans beat 1.4 million index lookups. Time fell from 2,851 to 1,837 ms. Pages touched fell from 5.7 million to 47,000. Notice <code>Batches: 16</code> and the temp numbers. The hash did not fit in <code>work_mem</code> (4 MB here), so part of it went to disk. That is the next thing to test, for this session only.</p>
<h2>A better estimate does not always help</h2>
<p>Pune is always in Maharashtra, but the planner multiplies the two filters as if they were independent. It expected 32,610 orders for the pair and got 135,880. We created <code>dependencies</code> and <code>mcv</code> statistics on the two columns. The new estimate was 139,450, which is very good. Then the planner chose the same hash join, and the run took 877 ms compared with 782 ms before. The difference is noise.</p>
<p>So the lesson has two halves. A wrong estimate is a suspect, not a verdict. Fix it only when a different plan would be better, and check that the plan really changed. Extended statistics also have limits. The dependencies type works for equality and IN with constants, not for ranges or LIKE.</p>
${coach('Before you change anything, write one sentence: "This step does X units of work to return Y rows." If you cannot fill in X and Y from the plan, you are still guessing.')}
<h2>What this method costs</h2>
<p><code>EXPLAIN ANALYZE</code> runs the statement. For an UPDATE or DELETE, wrap it in <code>BEGIN</code> and <code>ROLLBACK</code>, and remember that it still takes locks and creates dead rows. It does not include the cost of sending rows to your Java service. A plan from a laptop with 1,000 rows tells you little about production, because the planner makes other choices for small tables.</p>
<p>In production you often can't repeat the slow moment. The <code>auto_explain</code> module can log the plan of any statement above a limit. We loaded it in one session with a limit of 100 ms and it logged the full plan of a 223 ms query. Logging with <code>log_analyze</code> adds timing work to all statements, so test the overhead first.</p>
${ex('postgres1', 'find the wasted work', `<p>A step in a plan says: <code>Index Scan on payments (rows=1) (actual time=0.020..0.045 rows=12 loops=80000)</code>, <code>Rows Removed by Filter: 300</code>. How much time does this step take in total, how many rows does it return, and what would you check first?</p>`, `<p>Time is about 0.045 × 80,000 = 3,600 ms. Rows returned are 12 × 80,000 = 960,000. The filter number is also per loop, so about 24 million rows were read and thrown away.</p><p>First check why rows are removed by a filter and not by the index condition. A column in the filter probably belongs in the index. Then look at the outer step: were 80,000 loops expected? If the planner expected 80, the estimate below the join is the real cause.</p>`)}
${recap(['Look for the first big gap between estimated and actual rows, from the inside out.', 'Time, rows and removed rows are per loop. Multiply.', 'Compare buffers first, then time.', 'A sequential scan can be the right plan, and an index scan can be the slow one.', 'After you fix an estimate, check that the plan and the work changed.'])}`,
        q: {
          s: 'A nested loop shows an inner index scan with actual time=0.002..0.003, rows=1, loops=900000. The query takes 3 s. What do you conclude?',
          o: [
            [
              'The index scan is fast at 0.003 ms, so look for the problem in another step',
              'The time shown is for one loop. Total is about 2.7 s, which is almost the whole query.',
            ],
            [
              'The inner scan takes most of the time, so ask why so many loops were chosen',
              'Right. 0.003 × 900,000 is 2.7 s. The usual cause is an outer row estimate that was far too low.',
            ],
            [
              'The inner index is bloated, so rebuild it and then measure the same query again',
              'Three microseconds for a lookup is healthy. A rebuild would not reduce 900,000 loops.',
            ],
          ],
          a: 1,
        },
        src: [
          ['PostgreSQL 16: Using EXPLAIN', 'https://www.postgresql.org/docs/16/using-explain.html'],
          ['PostgreSQL 16: Statistics used by the planner', 'https://www.postgresql.org/docs/16/planner-stats.html'],
        ],
      },
      {
        part: 'Reading evidence',
        t: 'Indexes: order, shape and silence',
        min: 9,
        goal: 'Design an index from the query, and explain why PostgreSQL ignores one you already have.',
        body: `<p>Two developers add an index for the same query. Both indexes have the same two columns. Both are 45 MB. One makes the query read 10 pages. The other makes it read 1,238 pages. The only difference is the column order.</p>
${code(
  'Same columns, two orders: ' + pgPlan,
  `
SELECT id, total_paise, created_at FROM orders
WHERE customer_id = 4242 AND created_at >= timestamptz '2025-10-01 00:00+05:30'
ORDER BY created_at DESC;

-- no useful index
Seq Scan on orders   Rows Removed by Filter: 1499997
  Buffers: shared hit=16206 read=12470        Execution Time: 213.358 ms

-- (created_at, customer_id)
Index Scan Backward using o_created_cust   Buffers: shared hit=6 read=1232
                                              Execution Time: 12.461 ms

-- (customer_id, created_at)
Index Scan Backward using o_cust_created   Buffers: shared hit=7 read=3
                                              Execution Time: 0.047 ms
`,
)}
<p>The middle result is dangerous. It is 17 times faster than before, so the ticket gets closed. Both columns even appear in <code>Index Cond</code>. But the scan walks every order since October, for all customers, and checks the customer inside the index. The cost will grow with your total sales, not with one customer.</p>
<h2>The rule for column order</h2>
<p>A B-tree is sorted by the first column, then the second, like a phone book. It can jump to one place and read until the condition stops being true. Equality keeps the range narrow and lets the next column help too. The first range condition is the last one that narrows the scan.</p>
${fig(640, 190, 'Index order: equality columns first, then the sort or range column', 'Put equality first, then the range or sort column.', BX(10, 40, 190, 70, 'Equality|customer_id = ?', 'ok') + AR('M200 75H225') + BX(230, 40, 190, 70, 'Sort or one range|created_at &gt;= ?', 'field') + AR('M420 75H445') + BX(450, 40, 180, 70, 'Later columns|only checked', 'hot') + T(105, 145, 'narrows the scan', 'text-anchor="middle"') + T(325, 145, 'narrows, then stops', 'text-anchor="middle"') + T(540, 145, 'saves table visits', 'text-anchor="middle"'))}
<p>So: equality columns first, then the column you sort by or use as a range. "Most selective column first" is popular advice, but it does not decide this case. What matters is how each column is used.</p>
<p>Sorting has one trap. With an index on (customer_id, status, created_at), a query for one status read 20 rows in order and stopped. With <code>status IN ('SHIPPED','NEW')</code> on PostgreSQL 16, the plan fetched all 76 matches and sorted them, because two lists that are each in order are not one list in order. For 76 rows this is fine. For 76,000 it is not.</p>
<h2>Four reasons an index is silent</h2>
${table(
  ['Reason', 'What we measured', 'Fix'],
  [
    ['A function on the column', '<code>date(created_at) = ...</code>: 4,103 pages, 165 ms', 'Use a range: 16 pages, 0.7 ms'],
    ['The wrong type', 'bigint column compared to numeric: full scan, 212 ms', 'Bind a long: 27 pages, 0.15 ms'],
    ['Too many rows match', '94% are DELIVERED: sequential scan, 386 ms', 'None. Forcing the index took 595 ms'],
    ['A partial index and a parameter', '588 pages with a generic plan', 'Write the fixed value in the SQL: 51 pages'],
  ],
)}
<p>The first one hides well. The date query did use an index: it read the whole index and filtered 1,495,680 entries. An index name in the plan is not proof. Look for <code>Index Cond</code>. The range needs correct day limits for your time zone:</p>
${code(
  'A business day in India as a range',
  `
-- before
WHERE date(created_at) = date '2025-11-10'

-- after: same 4,320 rows in our test, 16 pages instead of 4,103
WHERE created_at >= timestamptz '2025-11-10 00:00+05:30'
  AND created_at <  timestamptz '2025-11-11 00:00+05:30'
`,
)}
<p>The type problem often comes from Java. If an id is a <code>BigDecimal</code> in Java, the driver can send it as numeric. PostgreSQL then converts the column, not the parameter, and the plan shows <code>(customer_id)::numeric</code>. We ran this in SQL with a cast. We did not run it through JDBC here, so check your own plan for a cast on the column side.</p>
<h2>Partial indexes for small hot sets</h2>
<p>Only 3,004 of 1.5 million orders are FAILED, and the retry job looks for them all day.</p>
${code(
  'A small index for a small question: ' + pgPlan,
  `
CREATE INDEX o_failed ON orders (created_at) WHERE status = 'FAILED';

SELECT id, created_at FROM orders
WHERE status = 'FAILED' ORDER BY created_at LIMIT 50;
-- Index Scan using o_failed   Buffers: 51 pages   0.5 ms

   index        | size
----------------+-------
 o_cust_created | 45 MB
 o_status       | 10 MB
 o_failed       | 88 kB
`,
)}
<p>There is a condition. PostgreSQL must be able to prove that your query fits the index. If the status is a bind parameter and the server uses one generic plan for all values, it can't prove it. We forced a generic plan and it read 588 pages through another index. In normal mode PostgreSQL chooses between custom and generic plans by cost, so you may not see this. Write the literal in the SQL and the question goes away.</p>
${coach('For each new index, name one query that needs it, and one existing index it can replace. An index on (customer_id) is usually not needed when you have (customer_id, created_at).')}
<h2>What an index costs</h2>
<p>We inserted the same 300,000 rows into two copies of the table. With only the primary key it took about 1.0 s. With four more indexes it took about 3.5 s. The result was similar in three runs, although the table with more indexes always ran first. Chapter 6 shows a second cost: an index on a column that changes often makes each update more expensive.</p>
<p>Before you drop an index, check <code>idx_scan</code> in <code>pg_stat_user_indexes</code> on every replica, over a full business cycle. A month-end report uses its index once a month. Unique indexes protect data even if no query reads them.</p>
${ex('postgres2', 'design one index', `<p>The query is: <code>WHERE merchant_id = ? AND status = 'CAPTURED' AND created_at &gt;= ? AND created_at &lt; ? ORDER BY created_at LIMIT 100</code>. 99% of payments are CAPTURED. There is an index on (status, created_at) and one on (merchant_id). What do you create, and what do you remove?</p>`, `<p>Create (merchant_id, created_at). It jumps to the merchant and the dates, reads in order, and stops after about 100 rows. Status removes only 1% of rows, so it can stay a filter.</p><p>(merchant_id, status, created_at) also works. Its extra column costs space and helps only if you also search for rare statuses. After checking usage, (merchant_id) can probably go, because the new index starts with it. The (status, created_at) index may serve a different query, such as the failed list. If so, a partial index for that status is smaller.</p>`)}
${recap(['Equality columns first, then one range or sort column.', 'Check Index Cond and buffers, not only the index name.', 'Keep functions and casts away from the column.', 'When most rows match, a sequential scan is right.', 'Each index makes writes slower. Name the query that pays for it.'])}`,
        q: {
          s: 'Query: WHERE tenant_id = ? AND created_at > ? ORDER BY created_at LIMIT 20. Index: (created_at, tenant_id). It is fast for large tenants and slow for small ones. Why?',
          o: [
            [
              'It walks all tenants by date and discards other tenants until it finds 20 rows',
              'Right. A small tenant has few entries in the date range, so the scan passes many others first.',
            ],
            [
              'Statistics for small tenants are missing, so the planner picks a sequential scan',
              'Possible in other cases, but the index order alone explains this pattern. Fix the order first.',
            ],
            [
              'The index is not used for sorting, because tenant_id is not the first column in it',
              'The index is sorted by created_at first, so it does give the order. The wasted entries are the problem.',
            ],
          ],
          a: 0,
        },
        src: [
          ['PostgreSQL 16: Multicolumn indexes', 'https://www.postgresql.org/docs/16/indexes-multicolumn.html'],
          ['PostgreSQL 16: Using EXPLAIN', 'https://www.postgresql.org/docs/16/using-explain.html'],
        ],
      },
      {
        part: 'Application patterns',
        t: 'Pagination and N+1 from the server side',
        min: 9,
        goal: 'See why every single query can be fast while the endpoint is slow.',
        body: `<p>The order list endpoint is slow. You check the database dashboard and find no slow query. The slowest one takes 0.07 ms. So the team starts to look at the network, the JSON library and the garbage collector. The database dashboard was telling the truth, but it answered a different question.</p>
<h2>N+1: fast queries, slow endpoint</h2>
<p>The endpoint loads 50 orders with one query. Then the code calls <code>order.getItems()</code> for each one, and JPA sends 50 more queries. We replayed both forms with pgbench, first over a local socket, then through a small proxy that adds delay. With the proxy, <code>SELECT 1</code> took 2.6 ms.</p>
${table(
  ['50 orders with items', 'Local socket', 'With network delay'],
  [
    ['51 queries (N+1)', '1.9 ms', '139 ms'],
    ['2 queries (list, then one for all items)', '0.5 ms', '5.6 ms'],
  ],
)}
<p>On your laptop you would save 1.4 ms, and nobody would care. With delay you save 133 ms. That is why N+1 passes local tests and fails in production. The cost is the number of round trips. Also, the connection stays busy for all 139 ms, and chapter 7 shows what that does to the pool.</p>
${fig(640, 220, 'N plus 1 sends 51 round trips, a batch sends 2', 'The database is idle for most of the slow version.', T(10, 28, 'N+1: 51 trips, 139 ms') + BX(10, 40, 70, 40, 'orders', 'field') + BX(95, 40, 70, 40, 'items 1', 'hot') + BX(180, 40, 70, 40, 'items 2', 'hot') + BX(265, 40, 70, 40, 'items 3', 'hot') + T(355, 65, '...') + BX(385, 40, 80, 40, 'items 50', 'hot') + AR('M470 60H625') + T(10, 138, 'Batch: 2 trips, 5.6 ms') + BX(10, 150, 70, 40, 'orders', 'field') + BX(95, 150, 170, 40, 'items for 50 ids', 'ok') + AR('M270 170H320'))}
<h3>How to notice it</h3>
<p>Sort your statement statistics by calls, not only by mean time. In <code>pg_stat_statements</code>, look for a query with a tiny mean and a huge number of calls. Then compare calls with the number of HTTP requests in the same period. A ratio near your page size is a strong sign. The module needs a server setting and a restart, and it was not loaded on our test server, so we don't show output from it.</p>
<h3>What to change</h3>
<ul><li>Load the ids of the page first, then fetch the children with one <code>WHERE order_id = ANY(?)</code>. We ran this for the newest 50 orders: 75 items in 0.2 ms.</li>
<li>In Hibernate, <code>hibernate.default_batch_fetch_size</code> gives a similar shape without new queries. Not run here: it needs your own project.</li>
<li>Be careful with a fetch join on a collection together with a page limit. The join multiplies rows, so a limit on rows is not a limit on orders. Hibernate can then load everything and cut the page in memory. Check your log for a warning about this.</li></ul>
<p>To keep it fixed, add a test that counts statements for one request. A test that only checks the JSON will pass again when someone adds a new lazy field.</p>
<h2>OFFSET: the server still does the work</h2>
<p>Page 1 is fast, so the endpoint looks fine in the demo. Then an export job walks through all pages. With <code>OFFSET 1000000</code> the server produces one million rows in order and throws them away.</p>
${code(
  'Deep page, two ways: ' + pgPlan,
  `
CREATE INDEX o_created_id ON orders (created_at DESC, id DESC);

SELECT id, total_paise, created_at FROM orders
ORDER BY created_at DESC, id DESC LIMIT 50 OFFSET 1000000;
-- Index Scan using o_created_id (actual rows=1000050)
-- Buffers: shared hit=11767 read=11185      Execution Time: 248.856 ms

-- keyset: start after the last row of the previous page
SELECT id, total_paise, created_at FROM orders
WHERE (created_at, id) < (:last_created_at, :last_id)
ORDER BY created_at DESC, id DESC LIMIT 50;
-- Index Cond: (ROW(created_at, id) < ROW(...))
-- Buffers: shared hit=5                      Execution Time: 0.081 ms
`,
)}
<p>Depth no longer matters: page 20,000 costs the same as page 1. The <code>id</code> is there to break ties. Without it, rows with the same timestamp can be skipped at a page border.</p>
<h3>A trap: the long form of the same condition</h3>
<p>Many code generators write the row comparison as <code>created_at &lt; ? OR (created_at = ? AND id &lt; ?)</code>. The result is the same. On PostgreSQL 16 the work is not. It became a filter: 1,000,000 rows removed, 22,952 pages, 166 ms. If your query builder can only make the OR form, add <code>AND created_at &lt;= ?</code> so the index has a range to start from, and check the plan.</p>
<h3>OFFSET is also wrong when data moves</h3>
<p>We used a small feed with ids 1 to 10. The user reads page 1. Two new rows arrive. Then the user asks for page 2.</p>
${code(
  'Real output: page size 3, two inserts between the pages',
  `
page 1            {10,9,8}
page 2, OFFSET 3  {9,8,7}    -- 9 and 8 are shown twice
page 2, keyset    {7,6,5}
`,
)}
<p>With deletes, OFFSET skips rows instead. In an export for finance that is a correctness bug, not a speed problem.</p>
${coach('Ask the product owner one question: "Does anyone need to jump to page 700?" The usual need is "next" and "search". Both work with keyset.')}
<h2>When not to use keyset</h2>
<p>Keyset can't jump to a page number, and each sort option needs a matching index. An admin screen with 2,000 rows is fine with OFFSET. If you keep OFFSET, set a maximum depth in the API. Also look at the total count above the table: <code>count(*)</code> on all orders took 200 ms, on every page view. Consider "more than 1,000 results", or ask for 51 rows and use the last one to know if there is a next page.</p>
${ex('postgres3', 'explain a quiet dashboard', `<p>An endpoint returns 100 invoices. It takes 420 ms. The database shows no query above 1 ms. A statement has 9 million calls per day, and the endpoint has 90,000 requests per day. The round trip to the database is 2 ms in this example. Explain the 420 ms and estimate the time after the fix.</p>`, `<p>9,000,000 / 90,000 = 100 calls per request. That matches the page size, so it is N+1. 101 trips × 2 ms = 202 ms of network, plus query time and object mapping. If each lookup costs up to 1 ms, that adds up to 100 ms. This explains 200 to 300 ms of the 420.</p><p>After the fix there are 2 trips, so expect to save roughly 200 to 300 ms. Something else still takes 100 ms or more. Say this before the release, so nobody expects 10 ms. Then measure.</p>`)}
${recap(['Sort statements by calls and compare with request counts.', 'N+1 is a round trip problem. A local test hides it.', 'OFFSET reads all skipped rows and can repeat or lose rows.', 'Use a row comparison with a unique last column, and check for Index Cond.', 'Question the total count. It can cost more than the page.'])}`,
        q: {
          s: 'You replaced OFFSET with: WHERE created_at < ? OR (created_at = ? AND id < ?) ORDER BY created_at DESC, id DESC LIMIT 50. Deep pages are still slow on PostgreSQL 16. What is the best next step?',
          o: [
            [
              'Create a second index on (id, created_at) so that both branches have their own',
              'The existing (created_at, id) index already has the right order. The problem is that the OR can only be a filter.',
            ],
            [
              'Rewrite it as (created_at, id) < (?, ?) and look for Index Cond in the plan',
              'Right. In our test this changed 22,952 pages into 5.',
            ],
            [
              'Run ANALYZE on the table, because the planner estimates an OR condition poorly',
              'Fresh statistics do not turn this filter into a start point for the scan.',
            ],
          ],
          a: 1,
        },
        src: [
          ['PostgreSQL 16: LIMIT and OFFSET', 'https://www.postgresql.org/docs/16/queries-limit.html'],
          ['PostgreSQL 16: Using EXPLAIN', 'https://www.postgresql.org/docs/16/using-explain.html'],
        ],
      },
      {
        part: 'Changing a live system',
        t: 'Lock queues and safe migrations',
        min: 10,
        goal: 'Run a schema change that fails quickly instead of stopping all traffic.',
        body: `<p>"This ALTER takes 2 milliseconds. We can run it at noon." The first sentence is true. The second does not follow. GoCardless wrote about a planned migration that gave them around 15 seconds of API downtime. The DDL was not slow. It waited behind one long SELECT, and all other queries waited behind the DDL.</p>
<p>We repeated the pattern with real sessions. The report session read 999 rows and left its transaction open.</p>
${code(
  'Real sessions, PostgreSQL 16.16. Seconds are from the start of the script',
  `
0.54s report     begin; select count(*) from orders where id<1000;   -- stays open
1.54s migration  alter table orders add column gst_paise bigint;     -- waits
2.54s checkout   select id,status from orders where id=42;           -- waits too

    app    | wait  |        state        | blocked_by |  pid
-----------+-------+---------------------+------------+-------
 report    | Client| idle in transaction | {}         | 16610
 migration | Lock  | active              | {16610}    | 16611
 checkout  | Lock  | active              | {16611}    | 16613

    app    |        mode         | granted
-----------+---------------------+---------
 report    | AccessShareLock     | t
 migration | AccessExclusiveLock | f
 checkout  | AccessShareLock     | f

5.54s report     commit;
5.55s migration  ALTER TABLE     Time: 4008.926 ms
5.55s checkout   42 | DELIVERED  Time: 3009.998 ms
`,
)}
<p>Look at the checkout session. It wants the same weak lock that the report already holds. The two do not conflict. But the migration asked first, so checkout stands in line behind it. A primary key lookup took 3 seconds, and it would take 3 minutes if the report took 3 minutes.</p>
${fig(640, 200, 'Lock queue: report holds a lock, migration waits, checkout waits behind migration', 'The waiting migration blocks everyone who arrives later.', BX(10, 60, 160, 70, 'Report|holds a read lock', 'field') + AR('M215 95H175') + BX(220, 60, 170, 70, 'ALTER TABLE|waits, needs all', 'hot') + AR('M435 95H395') + BX(440, 60, 190, 70, 'Every new query|waits in line', '') + T(320, 165, 'Arrows show who waits for whom', 'text-anchor="middle"'))}
<h2>lock_timeout turns an outage into a retry</h2>
<p>We ran the same scene again with <code>SET lock_timeout = '500ms'</code> in the migration session. After 501 ms the migration failed with <code>55P03: canceling statement due to lock timeout</code>. Checkout waited 301 ms and then got its row. Later the same ALTER worked in 1.8 ms.</p>
<p>So the pattern is: short timeout, one small step, retry. Your limit should be a wait that your users can accept. One to two seconds is a reasonable start in my judgement, not a rule.</p>
${code(
  'migrate.sh, run here against an open transaction (with our own connection options)',
  `
for attempt in 1 2 3 4 5 6; do
  if psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 --single-transaction \\
       -c "SET lock_timeout = '1s'" -f "$1"; then
    echo "applied on attempt $attempt"; exit 0
  fi
  echo "attempt $attempt failed"; sleep $((attempt + RANDOM % 3))
done
echo "gave up"; exit 1

ERROR:  canceling statement due to lock timeout
attempt 1 failed
ERROR:  canceling statement due to lock timeout
attempt 2 failed
applied on attempt 3
`,
)}
<p>This script has weaknesses. It retries on every error, also on a syntax error. It is only for steps that can run in a transaction. The timeout counts for each lock again, so put one table in each file. In our test a file altered orders and then waited for customers. A read on orders had to wait too, although nobody else was using orders. And each attempt still causes up to one second of waiting, so six attempts are six small bumps.</p>
<h2>Know what happens while the lock is held</h2>
<p>A timeout limits the wait to get the lock. It does not limit the time you hold it. For that you must know which statements scan or rewrite the table.</p>
${table(
  ['Change on PostgreSQL 16', 'Time here', 'Why'],
  [
    ['Add column with a constant default', '3 ms', 'Only metadata'],
    ['Add column with <code>gen_random_uuid()</code> default', '8,254 ms', 'Rewrites the table and its indexes'],
    ['<code>SET NOT NULL</code> directly', '265 ms', 'Scans all rows under the strongest lock'],
    ['Same, after a validated CHECK', '0.4 ms', 'The scan is skipped'],
    ['Foreign key, one step', '648 ms', 'Checks all rows while writes wait'],
    ['Foreign key with <code>NOT VALID</code>', '1 ms', 'Checks only new rows'],
  ],
)}
<p>These tables have about 2 million rows. With 200 million, expect times that are far larger, and measure on a copy.</p>
${code(
  'The split version, after the backfill. Each block is its own transaction',
  `
-- first in each session:  SET lock_timeout = '1s';
ALTER TABLE orders ADD CONSTRAINT orders_gst_nn
  CHECK (gst_paise IS NOT NULL) NOT VALID;              -- 2.5 ms

ALTER TABLE orders VALIDATE CONSTRAINT orders_gst_nn;   -- 175 ms, reads and writes continue

ALTER TABLE orders ALTER COLUMN gst_paise SET NOT NULL; -- 0.4 ms
ALTER TABLE orders DROP CONSTRAINT orders_gst_nn;
`,
)}
<p>"Its own transaction" is important. Locks stay until commit. If Flyway puts all steps of a file in one transaction, then the strong lock from the first 2 ms step is held during the slow validation too.</p>
<p><code>NOT VALID</code> does not mean "not active". The CHECK works for every insert and update from the first second. We added it before the backfill. An insert from old code failed, and so did a status change on an old order where <code>gst_paise</code> was still empty. So first release the code that writes the column, then backfill all rows, and only then add the CHECK.</p>
<p>A foreign key also locks the other table. In our test, while a <code>NOT VALID</code> key on order_items was not yet committed, a SELECT on orders worked but an UPDATE on orders timed out. The same happens while the command waits: one open write on orders made it wait, and new writes on orders queued behind it. So <code>NOT VALID</code> needs a <code>lock_timeout</code> too, in a transaction of its own. The later VALIDATE let writes on both tables continue. Dropping a foreign key takes the strongest lock on both tables.</p>
<h2>Indexes</h2>
<p>A normal <code>CREATE INDEX</code> lets reads continue and blocks writes. An update waited 2.2 s for ours. With <code>CONCURRENTLY</code> the same update took 2 ms. You pay in three ways:</p>
<ul><li>It can't run inside a transaction block, so your migration tool needs a non-transactional step.</li>
<li>It waits for old snapshots, even from queries on other tables. An open REPEATABLE READ transaction that had only read customers made our 1.9 s build on orders take 6.5 s. An idle READ COMMITTED session on customers did not delay it. The progress view said <code>waiting for old snapshots</code>.</li>
<li>If it fails, it leaves an INVALID index behind. We set <code>lock_timeout</code> to 1 s, and the build was cancelled during that wait. A 25 MB index remained. Reads do not use it, but writes still maintain it.</li></ul>
<p>So check <code>pg_index.indisvalid</code> after each concurrent build. Remove a broken index with <code>DROP INDEX CONCURRENTLY</code>, or repair it with <code>REINDEX INDEX CONCURRENTLY</code>. A plain <code>DROP INDEX</code> needs the strongest lock on the table, and in our test it made reads queue behind it. Don't retry with <code>IF NOT EXISTS</code>: it found the broken index, printed a notice and reported success. For a concurrent build, use a longer lock timeout or none. Its waiting does not stop normal reads and writes, but it does block other schema changes on the table.</p>
${coach('Before each migration, ask two questions: "What is the longest transaction on this table right now?" and "What does this statement read or write while it holds its lock?" The first is one query on pg_stat_activity.')}
${ex('postgres4', 'split a migration', `<p>You must add <code>merchant_id bigint NOT NULL REFERENCES merchants(id)</code> to a busy payments table with 80 million rows. Old application pods keep running during the release. Write the steps.</p>`, `<ol><li>Add the column as nullable, with a lock timeout.</li><li>Release code that writes the column. Wait until all old pods are gone.</li><li>Backfill in small batches, with a commit after each batch.</li><li>Create an index on merchant_id concurrently, if you delete merchants or query by merchant. Check that it is valid.</li><li>Add the foreign key as NOT VALID, with a lock timeout, because it blocks writes on both tables for a moment. In a separate transaction, validate it.</li><li>Add a NOT VALID check for not null, validate it in a separate transaction, set NOT NULL, and drop the check.</li></ol><p>The common mistake is to add the check or NOT NULL before the old pods are gone and the backfill is complete. Inserts from old pods then fail, and so do updates of rows that are still empty. If you must roll back the code after step 6 has started, the old version can't insert, so plan that too.</p>`)}
${recap(['A waiting ALTER blocks all later queries, even simple reads.', 'Set lock_timeout for DDL and retry with a pause.', 'The timeout limits waiting for the lock, not the work under it.', 'Split: NOT VALID first, VALIDATE in another transaction.', 'After a concurrent index build, check that the index is valid.'])}`,
        q: {
          s: 'A migration sets lock_timeout to 1 s, then adds a column with a random UUID default to a 60 GB table. What happens at noon?',
          o: [
            [
              'It fails after 1 s, because rewriting 60 GB takes longer than the timeout',
              'lock_timeout only counts time spent waiting for a lock. The rewrite itself is not limited.',
            ],
            [
              'It is safe, because adding a column with a default is only a metadata change',
              'Only for non-volatile defaults. A random value must be written for each row.',
            ],
            [
              'It may get the lock quickly and then block all queries for the full rewrite',
              'Right. Add the column as nullable, set the default for new rows, and backfill in batches.',
            ],
          ],
          a: 2,
        },
        src: [
          [
            'GoCardless: Zero-downtime Postgres migrations, the hard parts',
            'https://gocardless.com/blog/zero-downtime-postgres-migrations-the-hard-parts/',
          ],
          ['PostgreSQL 16: Explicit locking', 'https://www.postgresql.org/docs/16/explicit-locking.html'],
          ['PostgreSQL 16: ALTER TABLE', 'https://www.postgresql.org/docs/16/sql-altertable.html'],
          ['PostgreSQL 16: CREATE INDEX', 'https://www.postgresql.org/docs/16/sql-createindex.html'],
        ],
      },
      {
        part: 'Application patterns',
        t: 'Isolation and lost updates',
        min: 9,
        goal: 'Choose the cheapest protection that keeps a number correct.',
        body: `<p>The stock counter is wrong again. The method has <code>@Transactional</code>. There are no errors in the log. All tests pass. We ran the same logic with 8 connections and 8,000 sales. Every transaction committed, and the counter went down by 1,199. The other 6,801 sales are simply gone.</p>
${code(
  'Real sessions, READ COMMITTED (the default). Stock starts at 10',
  `
A> begin; select available from stock where sku='PHONE';        -- 10
B> begin; select available from stock where sku='PHONE';        -- 10
A> update stock set available=9 where sku='PHONE'; commit;      -- UPDATE 1, COMMIT
B> update stock set available=8 where sku='PHONE'; commit;      -- UPDATE 1, COMMIT

select available from stock where sku='PHONE';                  -- 8, should be 7
`,
)}
<p>A sold one and B sold two. The database did nothing wrong. B said "write 8", and the database wrote 8. In READ COMMITTED each statement sees its own fresh snapshot. A transaction does not protect a value that you read earlier and calculated in Java.</p>
<h2>Four protections and their price</h2>
<p>We ran 8,000 sales on one row with 8 connections for each version. One hot row is the worst case on purpose.</p>
${table(
  ['Version', 'Stock removed', 'Sales per second', 'Note'],
  [
    ['Read, calculate, write', '1,199 of 8,000', '2,886', 'Wrong result, no error'],
    ['One atomic UPDATE', '8,000', '3,103', 'Fastest and correct'],
    ['SELECT ... FOR UPDATE', '8,000', '2,430', 'Others wait in line'],
    ['REPEATABLE READ with retry', '8,000', '1,273', '20,591 retries'],
  ],
)}
<h3>1. Let the database calculate</h3>
<p>Use <code>SET available = available - 2 WHERE sku = ? AND available &gt;= 2</code>, and check the row count. If another transaction changed the row, yours waits, then checks the condition again on the new version of the row. In our two-session test B waited for A, and the stock ended at 7 as it should. A row count of 0 means "not enough stock". If you ignore the row count, you have a new bug.</p>
<h3>2. Version column</h3>
<p>JPA's <code>@Version</code> adds the old version to the WHERE clause. In our test the second writer waited, then got <code>UPDATE 0</code>. Hibernate turns this into an exception. This is good when a person edits a form for some minutes, because no lock is held. For a hot counter it only creates retries. A bulk JPQL update does not raise the version unless you write it yourself.</p>
<h3>3. FOR UPDATE</h3>
<p>Use it when the decision needs several steps or several rows. Keep the transaction short. Never call another service while you hold the lock.</p>
<h3>4. Higher isolation</h3>
<p>In REPEATABLE READ, the second writer gets SQLSTATE 40001 instead of silently winning. You must run the whole transaction again, including the reads.</p>
<h2>The bug that row protection does not catch</h2>
<p>The rule is: at least one person must stay on call. Asha and Ravi press "leave" at the same moment. Each transaction counts two active people, and each updates its own row. No row is changed twice, so there is no conflict to find.</p>
${code(
  'Real output of the last commit, and the people still on call',
  `
-- both in REPEATABLE READ
A> commit;   COMMIT
B> commit;   COMMIT
still_on_call: 0

-- both in SERIALIZABLE
A> commit;   COMMIT
B> commit;
ERROR:  40001: could not serialize access due to read/write dependencies among transactions
HINT:  The transaction might succeed if retried.
still_on_call: 1
`,
)}
<p>This is write skew. Atomic updates and <code>@Version</code> on each person don't help. Choose one: lock a shared parent row (the team) with FOR UPDATE before you count, use a database constraint if the rule fits one, or use SERIALIZABLE for all transactions that touch this rule. Use the parent lock in READ COMMITTED. We tested it: after the wait, B counted 1 person and could refuse. In REPEATABLE READ, B waited too but still counted 2, because its snapshot was older than A's commit. SERIALIZABLE in only one of the two code paths does not give you the guarantee.</p>
<h2>Deadlocks are about order</h2>
<p>One order with a phone and a case locks PHONE, then CASE. Another order locks CASE, then PHONE. In our test PostgreSQL found the cycle after one second and stopped one session with <code>40P01: deadlock detected</code>. The cure is to sort the ids before you update. Then the second order waits instead of failing.</p>
<h2>Retry correctly</h2>
${code(
  'Retry.java, compiled and run with JDK 21 (no database in this test)',
  `
interface Tx<T> { T run() throws SQLException; }
static boolean retryable(SQLException e) {
  String state = e.getSQLState();                    // can be null
  return "40001".equals(state) || "40P01".equals(state);
}

/** work must open, commit and close its OWN transaction on every call. */
static <T> T withRetry(int maxAttempts, Tx<T> work) throws SQLException, InterruptedException {
  for (int attempt = 1; ; attempt++) {
    try {
      return work.run();
    } catch (SQLException e) {
      if (!retryable(e) || attempt >= maxAttempts) throw e;
      long cap = Math.min(1000, 20L << Math.min(attempt, 6));
      Thread.sleep(ThreadLocalRandom.current().nextLong(cap + 1));
    }
  }
}
// committed after 3 attempts
// 23505 not retried, attempts 1
// null SQLState not retried, attempts 1
`,
)}
<p>In Spring, the retry must be outside the <code>@Transactional</code> method. Inside, you would repeat a statement in a transaction that has already failed. Spring also wraps the SQLException, so this code would need to look at the cause. Not run here: Spring needs your own project. And if the work sends an email or calls a payment API, a retry does it again. Move that out, or make it idempotent. The helper has no total time limit, so add one if a user is waiting.</p>
${coach('Search your code for a setter that receives a value calculated from a getter, inside @Transactional. For each one, ask what happens if two requests run it together. Begin with money and stock.')}
<h2>Which one to choose</h2>
<p>My judgement: start with the atomic update. If the logic does not fit in one statement, use FOR UPDATE on one clear row. Use a version when a person waits between read and write. Use SERIALIZABLE when the rule covers many rows and you are ready to retry everywhere. Before you raise the isolation of the whole service, count how often the conflict can happen. High contention makes retries expensive, as the table shows.</p>
${ex('postgres5', 'protect a coupon', `<p>A coupon can be used 500 times in total and once per customer. The current code counts the rows in coupon_use, compares with 500, and inserts a row. Peak is 300 requests per second in a sale. Design the protection.</p>`, `<p>Once per customer: a unique constraint on (coupon_id, customer_id). A Java check alone can't do this.</p><p>500 in total: keep a counter on the coupon row, and run <code>UPDATE coupon SET used = used + 1 WHERE id = ? AND used &lt; 500</code>. Insert into coupon_use in the same transaction. If the UPDATE changes 0 rows, the coupon is used up: roll back, or the coupon_use row stays and the customer has a coupon that was never counted. If the insert fails on the unique constraint, roll back too.</p><p>Weakness: all requests queue on one row. Do the insert first and the counter last, so the row lock is held for the shortest time. At 300 per second each commit must hold the lock for less than about 3 ms. Test it. After the coupon is used up, a cached "finished" flag keeps most requests away from the row.</p>`)}
${recap(['@Transactional does not stop lost updates in READ COMMITTED.', 'Prefer one atomic UPDATE, and check the row count.', 'Write skew needs a shared lock, a constraint or SERIALIZABLE.', 'Update rows in a fixed order to avoid deadlocks.', 'Retry the whole transaction on 40001 and 40P01, from outside it.'])}`,
        q: {
          s: 'Two managers approve budgets at the same time. Each transaction sums all approved rows, checks the limit, and inserts a new row. The limit is broken. Isolation is READ COMMITTED. What fixes it?',
          o: [
            [
              'Lock the department row with FOR UPDATE before the sum is calculated',
              'Right, if every approval path does it. The sum runs as a new statement after the lock, so it sees the row that was just committed. In REPEATABLE READ it would use an older snapshot.',
            ],
            [
              'Add a @Version column to the approval rows and retry when it fails',
              'Both transactions insert new rows. No existing row is updated twice, so versions never conflict.',
            ],
            [
              'Add SELECT ... FOR UPDATE to the approved rows that go into the sum',
              'It locks rows that exist. It does not stop another transaction from inserting a new one.',
            ],
          ],
          a: 0,
        },
        src: [
          ['PostgreSQL 16: Transaction isolation', 'https://www.postgresql.org/docs/16/transaction-iso.html'],
          ['PostgreSQL 16: Explicit locking', 'https://www.postgresql.org/docs/16/explicit-locking.html'],
        ],
      },
      {
        part: 'Running it for years',
        t: 'Bloat, long transactions and vacuum',
        min: 9,
        goal: 'Find what stops vacuum before you tune vacuum.',
        body: `<p>An outbox table has zero pending messages. The poller asks for pending messages and gets nothing. The query uses a perfect partial index. It takes 20 ms and touches 2,931 pages to return zero rows. Nobody changed the code. Somewhere else, a person opened a transaction and went to lunch.</p>
<h2>Why an empty answer can be expensive</h2>
<p>An UPDATE in PostgreSQL does not replace the row. It writes a new version and leaves the old one, because an older transaction may still need it. Vacuum removes old versions later, but only the ones that no transaction can still need. One old snapshot protects dead rows in all normal tables of the database, also in tables it never reads.</p>
<p>We inserted 1,000 batches of 100 messages and marked them as sent. During this, one session kept a REPEATABLE READ transaction open. It had only read nine rows from customers. We turned autovacuum off for this table so that we could control the moment.</p>
${code(
  'The same poller query, three moments: ' + pgPlan,
  `
SELECT id FROM outbox WHERE state = 'PENDING' ORDER BY created_at LIMIT 10;

-- before the work
Index Scan using outbox_pending  (rows=0)   Buffers: shared hit=1      0.016 ms

-- after 100,000 messages, old transaction still open, VACUUM has run
tuples: 0 removed, 299952 remain, 100000 are dead but not yet removable
removable cutoff: 53543, which was 2000 XIDs old when operation ended
Index Scan using outbox_pending  (rows=0)   Buffers: shared hit=2931   19.371 ms

-- old transaction closed, VACUUM again
tuples: 100000 removed, 166643 remain, 0 are dead but not yet removable
Index Scan using outbox_pending  (rows=0)   Buffers: shared hit=1      0.015 ms
`,
)}
<p>The first VACUUM worked, returned success, and removed nothing. If you only watch "last vacuum time", all looks healthy. The key words are <code>dead but not yet removable</code>.</p>
${fig(640, 210, 'An old snapshot stops vacuum from removing newer dead rows', 'Vacuum can remove only what died before the oldest snapshot.', BX(10, 50, 170, 60, 'Dead before 10:00|removable', 'ok') + BX(200, 50, 430, 60, 'Dead after 10:00|must stay, in every table', 'hot') + AR('M190 160V118') + T(190, 182, 'oldest snapshot: 10:00', 'text-anchor="middle"') + AR('M625 160V118') + T(630, 182, 'now', 'text-anchor="end"'))}
<h2>Find the one who holds it</h2>
${code(
  'Who keeps old rows alive?',
  `
SELECT pid, application_name, state, now() - xact_start AS tx_age,
       age(backend_xid) AS xid_age, age(backend_xmin) AS xmin_age
FROM pg_stat_activity
WHERE backend_xid IS NOT NULL OR backend_xmin IS NOT NULL
ORDER BY greatest(age(backend_xid), age(backend_xmin)) DESC NULLS LAST;

-- in our test (shorter version of this query)
  pid  |  app  |        state        |     tx_age      | xmin_age
-------+-------+---------------------+-----------------+----------
 18352 | oldtx | idle in transaction | 00:00:29.007356 |     2000
`,
)}
<p>There is a detail here that many articles skip. "Idle in transaction" alone does not hold back vacuum. We tested a READ COMMITTED session that had only done a SELECT: it held no snapshot between statements. After it did one UPDATE it had a transaction id, and then rows that were deleted later could not be removed. So look at both columns. An idle session can still be harmful in another way, because it keeps its table locks, as in chapter 4.</p>
<p>Two more things can hold old rows and do not show here: forgotten prepared transactions (<code>pg_prepared_xacts</code>) and replication slots (<code>pg_replication_slots</code>). If the first query shows nothing old, look there.</p>
<p>In Java, the common sources are a remote call inside <code>@Transactional</code>, a batch job in one large transaction, and a person with a console. GitLab published an incident from October 2024: a DELETE from a console ran inside a transaction for around 20 minutes, and the whole site became slow. Service improved soon after they cancelled the query.</p>
<h2>Prevent it</h2>
<p>Set <code>idle_in_transaction_session_timeout</code> for the application role. The default is off. With a limit of 1 s, our test session was ended with <code>25P03: terminating connection due to idle-in-transaction timeout</code>. The pool must then replace the connection, and the work is rolled back. Start with a generous value such as 60 s, read the logs, fix the code, then lower it. This setting does not stop a transaction that is busy for an hour. That needs a statement timeout, or a job that works in batches.</p>
<h2>The space does not come back</h2>
<p>After the cleanup the table and its indexes still used 52 MB. They started at 17 MB. Plain VACUUM makes space reusable inside the table, but usually does not give it back to the operating system. That is fine if the table will use it again. <code>VACUUM FULL</code> made it 34 MB, but it locks out all reads and writes and needs room for a second copy. Use it on a live table only in a planned window. For a queue table, consider partitions by day, because dropping a partition leaves no dead rows.</p>
<h2>When to tune autovacuum</h2>
<p>With the settings on this server (threshold 50, scale factor 0.2), autovacuum starts for 1.5 million orders after about 300,000 dead rows. For a table with 200 million rows it is 40 million. For large, busy tables set a lower factor on that table only:</p>
${code(
  'Per-table setting: an example, not a universal value',
  `
ALTER TABLE orders SET (autovacuum_vacuum_scale_factor = 0.02);
-- 50 + 0.02 * 1500000 = 30050 dead rows
`,
)}
<p>But if an old snapshot is the cause, more vacuum only burns CPU. Find the holder first.</p>
<h2>Cheaper updates</h2>
<p>PostgreSQL can skip all index work for an update, if no indexed column changes and the page has free space. This is called a HOT update. We ran 200,000 updates of a balance and a <code>touched_at</code> column on two equal tables. Both had <code>fillfactor = 90</code>, which leaves 10% of each page free for new versions. One had an index on <code>touched_at</code>.</p>
${table(
  ['Table', 'HOT updates', 'Index size after', 'WAL written'],
  [
    ['No index on touched_at', '100%', '4.4 MB', '64 MB'],
    ['Index on touched_at', '0%', '10 MB', '94 MB'],
  ],
)}
<p>The throughput numbers were too noisy to compare, so we don't show them. In a second test, the default fillfactor of 100 gave 96% HOT updates and 90 gave 100%. The free space helped, but the extra index made the big difference. More WAL means more to replicate and back up. If nobody queries by <code>updated_at</code>, that index is expensive decoration.</p>
${coach('Put one number on your dashboard: the age of the oldest transaction. It warns you about blocked vacuum, risky migrations and slow index builds before any of them becomes an incident.')}
${ex('postgres6', 'the nightly job', `<p>Every night at 2:00 a report runs for 3 hours in REPEATABLE READ on the primary. From 3:00 the order queue gets slower each hour. At 5:10 it is fast again. Autovacuum logs show regular runs on the queue table all night. Explain, and give two fixes with their costs.</p>`, `<p>The report's snapshot protects all rows that die after 2:00. Autovacuum runs but reports them as not yet removable. The queue index fills with dead entries, and each poll reads through them. When the report ends, the next vacuum removes them.</p><p>Fix 1: run the report on a replica. Cost: replication conflicts can cancel it, and if you turn on hot standby feedback to prevent that, the replica holds back vacuum on the primary again. Fix 2: split the report into short transactions, for example one per merchant. Cost: the parts see different moments in time, so finance must accept this or you must limit all parts to rows created before 2:00.</p><p>Not a fix: more aggressive autovacuum. It can't remove protected rows.</p>`)}
${recap(['"Dead but not yet removable" means someone holds an old snapshot or transaction id.', 'Check backend_xid and backend_xmin, then prepared transactions and slots.', 'Set a timeout for sessions that are idle in a transaction.', 'Plain VACUUM reuses space. It rarely returns it.', 'Do not index columns that change on every update without a real query.'])}`,
        q: {
          s: 'Autovacuum runs every 5 minutes on a queue table, but dead rows keep growing. VACUUM VERBOSE says 4 million rows are dead but not yet removable. What do you do first?',
          o: [
            [
              'Lower the scale factor on this table and give autovacuum a higher cost limit',
              'Vacuum already runs often. It is not allowed to remove these rows, whatever its speed.',
            ],
            [
              'Find the oldest transaction, prepared transaction or slot and see what owns it',
              'Right. Remove the holder and the next vacuum can do its work.',
            ],
            [
              'Run VACUUM FULL in the night, because plain VACUUM can no longer free the space',
              'It locks the table, and it must also keep rows that an old snapshot can still see.',
            ],
          ],
          a: 1,
        },
        src: [
          ['PostgreSQL 16: Routine vacuuming', 'https://www.postgresql.org/docs/16/routine-vacuuming.html'],
          ['GitLab incident review 18695 (October 2024)', 'https://gitlab.com/gitlab-com/gl-infra/production/-/issues/18695'],
        ],
      },
      {
        part: 'Running it for years',
        t: 'Size the pool from evidence',
        min: 9,
        goal: 'Decide if you need more connections, shorter transactions or a faster query.',
        body: `<p>The log says <code>Connection is not available, request timed out after 30000ms</code>. The pool has 10 connections. Someone sets it to 50 and the error is gone. A month later the database reaches <code>max_connections</code> during a deployment, and now nothing works. The first change did not remove a problem. It moved it to a place that all services share.</p>
<h2>What a larger pool can and can't do</h2>
<p>A connection is a worker process on the server. If all CPU cores are busy, more workers don't create more CPU time. They share it. We ran a short query (the sum of all orders of one busy customer, data in memory) with more and more connections on 2 cores.</p>
${table(
  ['Connections', 'Queries per second, rounded', 'p95, rounded'],
  [
    ['1', 'about 3,500', 'under 1 ms'],
    ['4', 'about 6,000', '2 ms'],
    ['16', 'about 7,000', '6 ms'],
    ['48', 'about 7,000', '14 ms'],
  ],
)}
<p><b>This table is not a sizing rule. Please don't quote it as one.</b> Each value is the rounded middle of three runs, and single runs differed by up to 40%. Other jobs and the load generator used the same 2 cores. So the table can't tell you which of 4, 16 or 48 is best.</p>
<p>We checked this with a second test: a heavier query on the same busy machine, five runs. The "best" number of connections was 48, 32, 16, 4 and 48. Two things were the same in both tests. Throughput stopped growing in a clear way after the first few connections, and p95 became many times longer from 4 to 48. That shape is the lesson. Your numbers will be different, so measure your own query on your own server.</p>
<p>The waiting has only changed its place. In the pool, a waiting request costs one Java thread. In the database, it is an active process that can hold locks and use memory while it waits for CPU.</p>
<h2>A starting number</h2>
<p>The HikariCP wiki gives a formula that it credits to the PostgreSQL project: <code>(cores × 2) + effective spindles</code>. Cores are physical cores of the database server. If all your data is in memory, the spindle number is zero. The wiki itself says that the formula was not analysed for SSDs. For our 2 cores it gives 4. Our noisy test does not contradict that, but it does not prove it either. Use the formula to choose the first value to test, not the final one.</p>
<p>Note what is missing from the formula: the number of users, and the number of your application threads.</p>
<h2>Most pools are not too small. They are held too long</h2>
<p>We ran 10 connections with a transaction that reads one row, waits 100 ms as if it called another service, and commits. The result was 98 transactions per second. The database did almost nothing.</p>
${code(
  'The arithmetic of a pool',
  `
connections in use  =  requests per second  x  seconds each one holds a connection

max throughput      =  10 connections / 0.1018 s  =  98 per second   (measured: 98.2)

with the remote call outside the transaction, held for 5 ms (example number):
max throughput      =  10 / 0.005  =  2000 per second, before CPU limits
`,
)}
<p>So before you change the pool, measure how long a request holds a connection. HikariCP has a usage metric for this. Compare it with the SQL time in the same request. If usage is 120 ms and SQL is 6 ms, the pool is a victim.</p>
${fig(640, 230, 'Decision: long hold with little SQL means move work out, high CPU means fix queries, otherwise consider a larger pool', 'Find out why threads wait before you change the number.', BX(230, 10, 180, 44, 'Threads wait for pool', 'field') + AR('M270 54L110 100') + AR('M320 54V100') + AR('M370 54L530 100') + BX(10, 104, 195, 44, 'Held long, little SQL', '') + BX(222, 104, 195, 44, 'Database CPU is full', '') + BX(434, 104, 196, 44, 'Short, CPU has room', '') + AR('M107 148V178') + AR('M320 148V178') + AR('M532 148V178') + BX(10, 182, 195, 40, 'Move calls out', 'ok') + BX(222, 182, 195, 40, 'Fix the queries', 'ok') + BX(434, 182, 196, 40, 'Raise it a little', 'ok'))}
<p>In Spring Boot, one setting hides a long hold: <code>spring.jpa.open-in-view</code>. When it is on, a session can keep its connection until the response is written. Check its value in your service. Not run here.</p>
<h2>A pool can deadlock without the database</h2>
<p>A method with <code>REQUIRES_NEW</code> needs a second connection while the thread still holds the first. If all threads hold one and all want another, nobody can continue. We modelled this with a semaphore, 10 threads and a 1 second timeout.</p>
${code(
  'PoolDeadlock.java: a model with JDK 21, no database. Output of three runs',
  `
pool=10 threads=10 succeeded=1      pool=11 threads=10 succeeded=10
pool=10 threads=10 succeeded=5      pool=11 threads=10 succeeded=10
pool=10 threads=10 succeeded=3      pool=11 threads=10 succeeded=10
`,
)}
<p>With 10 connections, some threads succeed only because others time out and release. One more connection is enough to let one thread finish, then the next. The HikariCP wiki has the general form: threads × (connections per thread − 1) + 1. This is a minimum to avoid the deadlock, not a good size. It is better to remove the nested transaction, for example by writing the audit row in the same transaction or after the commit.</p>
<h2>Count for the whole fleet</h2>
<p>The limit is shared by every pod, job and console. Count the worst moment, which is usually a rolling deployment:</p>
${code(
  'Example budget: max_connections = 200',
  `
orders service    12 pods x 6           =  72
during deploy     + 3 extra pods x 6    =  18
billing service    6 pods x 5           =  30
batch jobs                              =  10
admin, monitoring, reserved             =  15
                                   total = 145   of 200
`,
)}
<p>With autoscaling, use the maximum number of pods. If 40 pods need 5 each but only a few are busy at one time, a shared pooler such as PgBouncer in transaction mode can help. The cost: session state such as <code>SET</code> and session advisory locks does not survive between transactions, and support for prepared statements depends on the version. Test it. We did not run it here.</p>
${coach('When someone asks for a larger pool, ask for two numbers: average time a connection is held, and database CPU. With both, the decision normally takes one minute.')}
<h2>What to set</h2>
<p>Keep the connection timeout below the timeout of your caller. If the user leaves after 5 seconds, a 30 second wait for a connection only creates dead work. Give slow reports their own small pool, so they can't take every connection from checkout. Then add an alert on threads waiting for a connection, not on active connections. A fully used pool with nobody waiting is a well-sized pool.</p>
${ex('postgres7', 'size it', `<p>A service has 8 pods with a pool of 20 each. Peak is 400 requests per second in total. Each request holds a connection for 150 ms. SQL time is 10 ms. The database has 8 cores at 30% CPU, and max_connections is 200. Users get pool timeouts. What do you do?</p>`, `<p>Needed now: 400 × 0.15 = 60 connections on average. There are 160. So the average fits, and timeouts mean that the load is uneven: bursts, one pod with more traffic, or some requests that hold much longer than 150 ms. Look at the p99 of the hold time per pod first.</p><p>140 of the 150 ms are not SQL. Find what happens there, usually a remote call or serialization, and move it out of the transaction. With a 15 ms hold you need about 6 connections on average.</p><p>Don't raise the pool. 8 pods × 30 = 240 is already above max_connections. After the fix, try 5 per pod (40 in total, more than 2 × 8 = 16 to allow for bursts) and watch waiting threads.</p>`)}
${recap(['More connections share the CPU. They do not add any.', 'Connections needed = request rate × hold time.', 'Move remote calls out of the transaction before you resize.', 'Nested transactions can deadlock the pool itself.', 'Budget for all pods at the worst moment, including deployments.'])}`,
        q: {
          s: 'Pool wait time is high. Database CPU is 25%. A request holds its connection for 200 ms and SQL takes 8 ms of that. What do you change first?',
          o: [
            [
              'Double the pool, because the database has 75% of its CPU free',
              'It can hide the symptom. The same slow remote service will also fill the larger pool on a bad day.',
            ],
            ['Add an index for the 8 ms query, because it runs in each request', 'Even at 0 ms the connection would be held for 192 ms.'],
            [
              'Find and move the other 192 ms of work out of the transaction',
              'Right. This can reduce the connections you need by a factor of 10 or more.',
            ],
          ],
          a: 2,
        },
        src: [
          ['HikariCP wiki: About Pool Sizing', 'https://github.com/brettwooldridge/HikariCP/wiki/About-Pool-Sizing'],
          ['PostgreSQL 16: Explicit locking', 'https://www.postgresql.org/docs/16/explicit-locking.html'],
        ],
      },
    ],
    lab: {
      kind: 'review',
      t: 'Review the settlement migration',
      min: 25,
      lang: 'SQL',
      need: 3,
      intro:
        'This file will run at 15:00 on a working day, while 14 application pods serve traffic. PostgreSQL is 16.16. Flyway runs the whole file in ONE transaction. The payments table has 80 million rows, about 1,200 new payments per minute, and also gets reads from every checkout. Each merchant has between 10 and 200,000 payments. The refunds table has 6 million rows and already has an index on payment_id. merchants has 5,000 rows. All sessions use the time zone Asia/Kolkata. Finance agreed that settled_on is the payment date plus 2 calendar days. A nightly job calls settle_day once for each merchant. It may be run again for the same day. The file has no syntax errors: we ran it on a test copy with 500,000 payments. Find what will hurt production.',
      code: [
        '-- V142__settlement.sql',
        "SET LOCAL statement_timeout = '30min';",
        '',
        '-- 1. New columns on payments',
        'ALTER TABLE payments',
        "  ADD COLUMN currency text NOT NULL DEFAULT 'INR';",
        'ALTER TABLE payments',
        '  ADD COLUMN public_ref uuid NOT NULL DEFAULT gen_random_uuid();',
        'ALTER TABLE payments',
        '  ADD COLUMN settled_on date;',
        '',
        '-- 2. Fill settled_on for old payments',
        'UPDATE payments',
        "   SET settled_on = (created_at AT TIME ZONE 'Asia/Kolkata')::date + 2",
        " WHERE status = 'CAPTURED';",
        '',
        '-- 3. Index for: merchant_id = ? AND created_at >= ? AND created_at < ?',
        'CREATE INDEX payments_time_merchant',
        '    ON payments (created_at, merchant_id);',
        '',
        '-- 4. Each refund must belong to a payment',
        'ALTER TABLE refunds',
        '  ADD CONSTRAINT refunds_payment_fk',
        '  FOREIGN KEY (payment_id) REFERENCES payments (id) NOT VALID;',
        '',
        '-- 5. One result per merchant and day',
        'CREATE TABLE settlement_runs (',
        '  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,',
        '  merchant_id bigint NOT NULL REFERENCES merchants (id),',
        '  day         date   NOT NULL,',
        '  total_paise bigint NOT NULL,',
        '  UNIQUE (merchant_id, day)',
        ');',
        '',
        '-- 6. Called by the nightly job, once per merchant',
        'CREATE FUNCTION settle_day(p_merchant bigint, p_day date)',
        'RETURNS bigint LANGUAGE plpgsql AS $$',
        'DECLARE v_total bigint;',
        'BEGIN',
        '  SELECT coalesce(sum(amount_paise), 0) INTO v_total',
        '    FROM payments',
        '   WHERE merchant_id = p_merchant',
        "     AND status = 'CAPTURED'",
        '     AND date(created_at) = p_day;',
        '  INSERT INTO settlement_runs (merchant_id, day, total_paise)',
        '  VALUES (p_merchant, p_day, v_total)',
        '  ON CONFLICT (merchant_id, day)',
        '    DO UPDATE SET total_paise = excluded.total_paise;',
        '  RETURN v_total;',
        'END $$;',
      ],
      defects: [
        {
          l: [7, 8],
          sev: 'Critical',
          n: 'A random default rewrites 80 million rows',
          d: 'gen_random_uuid() is volatile, so each row needs its own value. PostgreSQL rewrites the table and all its indexes under ACCESS EXCLUSIVE. All reads and writes on payments stop. This step alone causes an outage, even if you split the file into small transactions. On our test copy with 500,000 rows this step took 2.1 s, while the constant default took 1 ms.',
          fix: 'Add the column as nullable without a default. Then set the default for new rows, backfill in small batches. Only after the backfill, add NOT NULL through a validated CHECK.',
          ai: true,
        },
        {
          l: [2],
          sev: 'High',
          n: 'No lock_timeout',
          d: 'Each ALTER waits for every open transaction on payments. While it waits, all later queries stand in line behind it. The 30 minute statement timeout allows a 30 minute queue.',
          fix: "SET LOCAL lock_timeout = '2s' for the short DDL steps, and retry the step when it fails.",
          ai: true,
        },
        {
          l: [13, 14, 15],
          sev: 'Critical',
          n: 'The backfill is one huge transaction',
          d: 'It creates a new version of almost every row and holds its locks until the file commits. The first ALTER already took ACCESS EXCLUSIVE, so checkout is blocked for the full update. Vacuum also cannot clean what dies in this time.',
          fix: 'Run the backfill outside the schema migration, in ranges of ids, with a commit after each batch. New code must fill the column for new payments first.',
          ai: true,
        },
        {
          l: [18],
          sev: 'High',
          n: 'The index build blocks writes',
          d: 'A normal CREATE INDEX stops all inserts and updates on payments until it is ready and the transaction commits. In our test an update waited 2.2 s on a table with only 1.5 million rows.',
          fix: 'Use CREATE INDEX CONCURRENTLY in its own non-transactional migration. Then check that the index is valid.',
          ai: true,
        },
        {
          l: [19],
          sev: 'Medium',
          n: 'The index columns are in the wrong order',
          d: 'The query has one merchant and a date range. Even after the date filter is fixed, with created_at first each call reads the entries of all merchants for that day. With 5,000 merchants the job reads the same day 5,000 times.',
          fix: 'Use (merchant_id, created_at).',
          ai: false,
        },
        {
          l: [44],
          sev: 'High',
          n: 'A function on the column hides it from the index',
          d: 'date(created_at) cannot be a range on an index of created_at. On the test copy the call scanned the full table: 12,319 pages. In a second test it read the whole index instead: 3,292 pages. With a range and the right index it read 7 pages or fewer. The nightly job repeats this for each merchant.',
          fix: 'Use created_at >= start AND created_at < next day, with the limits calculated in Asia/Kolkata.',
          ai: false,
        },
      ],
      decoys: {
        6: 'A constant default is stored in the metadata on PostgreSQL 16, so there is no rewrite. The step still needs a short exclusive lock.',
        10: 'A nullable column without a default changes only metadata.',
        24: 'NOT VALID skips the check of the 6 million old refunds. New refunds are checked. Validate it in a later migration.',
        29: 'The new table is empty, so there is nothing to check. The lock on merchants is held only until the end of the file, and the remaining steps are fast.',
        47: 'The job may run again for the same day. The upsert replaces the old total, so a second run is safe.',
      },
    },
    exam: [
      [
        'A plan step shows rows=5 estimated, actual rows=40 loops=25000. How many rows did this step produce in total?',
        [
          '40, because actual rows is already the sum over all loops',
          '1,000,000, because actual rows is an average for one loop',
          '200, because you multiply estimated rows by actual rows',
        ],
        1,
        'Rows and time are reported per loop: 40 × 25,000 = 1,000,000. The estimate is also per loop, so it was wrong by a factor of 8 each time.',
      ],
      [
        'You added extended statistics. The estimate is now right, but plan and time are the same. What is the best conclusion?',
        [
          'The estimate was wrong but did not cause a bad plan, so look for the time elsewhere',
          'The statistics are not active yet, so restart the server and then compare again',
          'The planner ignores extended statistics when an index exists on the same columns',
        ],
        0,
        'This happened in chapter 1 with city and state. A better estimate helps only when it leads to a better plan. The new estimate proves that the statistics are in use.',
      ],
      [
        'The query is: WHERE org_id = ? AND type = ? AND created_at > ? ORDER BY created_at. Which index fits best?',
        [
          '(created_at, org_id, type), because the result must be sorted by created_at',
          '(org_id, created_at, type), because a date is more selective than a type',
          '(org_id, type, created_at), because equality columns come before the range',
        ],
        2,
        'With both equality columns first, the scan reads exactly the matching entries, already in the order of created_at.',
      ],
      [
        'An ALTER TABLE has waited for 40 s. Simple reads on that table also hang. Which action ends the pain fastest with the least damage?',
        [
          'Restart the application pods to clear the connections that hang',
          'Cancel the ALTER, then find the session that blocks it',
          'Raise max_connections so that new reads get a free process',
        ],
        1,
        'Reads queue behind the waiting ALTER. When it is cancelled they continue at once. Then use pg_blocking_pids or pg_stat_activity to find the old transaction before you retry.',
      ],
      [
        'Why run VALIDATE CONSTRAINT in a different transaction from ADD CONSTRAINT ... NOT VALID?',
        [
          'VALIDATE cannot see a constraint that was created in the same transaction',
          'The two together would check all the existing rows of the table twice',
          'The stronger lock from ADD is kept until commit, so it would cover the scan',
        ],
        2,
        'Locks last until the end of the transaction. VALIDATE alone takes a weaker lock that lets reads and writes continue.',
      ],
      [
        'UPDATE wallet SET balance = balance - 500 WHERE id = ? AND balance >= 500 returns 0 rows for an existing wallet. What should the service do?',
        [
          'Treat it as not enough balance and do not continue with the payment',
          'Retry the statement, because a different transaction changed the row',
          'Raise the isolation level, because the read of the balance was stale',
        ],
        0,
        'READ COMMITTED checks the condition again on the newest row version after a wait. Zero rows is a real business answer, not a conflict.',
      ],
      [
        'Which session can stop VACUUM from removing newly dead rows in a queue table?',
        [
          'A READ COMMITTED session, idle in transaction, that has only run one SELECT',
          'A session with an open REPEATABLE READ transaction on an unrelated table',
          'A session that is idle outside a transaction, with temporary tables open',
        ],
        1,
        'Its snapshot stays for the whole transaction and counts for all normal tables in the database. The first session holds no snapshot between statements, as we tested in chapter 6.',
      ],
      [
        'A service has 200 requests per second. Each holds a connection for 50 ms. How many connections are busy on average, and what follows?',
        [
          'About 4, because 200 divided by 50 is 4, so a pool of 5 is enough',
          'About 200, one for each request, so the pool must be at least 200',
          'About 10, so plan somewhat more than this for bursts, then measure',
        ],
        2,
        '200 × 0.05 s = 10. This is an average. Bursts and slow requests need some space above it.',
      ],
    ],
    project: {
      t: 'Make one endpoint and one migration safe',
      time: '4 h',
      why: 'You will remove real database work from one endpoint, and you will change one risky migration before it runs. Your team keeps the evidence and can repeat the method.',
      steps: [
        'Choose one endpoint. Record its p95, the number of SQL statements per request, and the time it holds a connection.',
        'Take the most important query. Save EXPLAIN (ANALYZE, BUFFERS) from a copy with production-like size. Write one sentence about the wasted work.',
        'Make one change: an index, a range, a batch fetch or keyset paging. Compare the pages touched and the time over at least 5 runs.',
        'Take one planned migration. Write down the lock, the work done under it, and the split version with lock_timeout. Test it with a second session that keeps a transaction open.',
        'Release the change. After one week compare the metric and the guard. Record what did not improve.',
      ],
      done: [
        'Before and after plans are saved, with the data size and version',
        'You name one cost of the change, such as slower writes or more disk',
        'The migration was tested against a real blocking session and gave up in time',
        'A colleague can repeat your measurement from your notes',
      ],
      tplName: 'database-change-record.md',
      tpl: `# Database change record

Endpoint or job:
PostgreSQL version, rows in the main tables:

## Before
p95:            statements per request:            connection held (ms):
Slowest step in the plan:
"This step does ____ units of work to return ____ rows."
First wrong row estimate (expected / actual):

## Change
One sentence:
Why this plan or lock will be different:
What gets worse (writes, disk, complexity):

## Proof
| Run | Pages (hit + read) | Time before | Time after |
|-----|--------------------|-------------|------------|

## Migration steps
| Step | Lock mode | Reads or rewrites the table? | Own transaction? | Undo |
|------|-----------|------------------------------|------------------|------|

lock_timeout:            longest open transaction before the start:
Test with a blocking session, result:

## After one week
Metric before / after:
Guard (write latency, errors) before / after:
What did not improve:`,
    },
    cases: [
      {
        t: 'Add a column at noon',
        ch: 4,
        ctx: 'PostgreSQL 16. orders has 90 million rows and serves all checkouts. The file runs as one transaction at 12:00. If it fails, the pipeline runs it again after 30 seconds, up to 5 times. The new code that uses the column goes live after the migration. Old code uses explicit column lists.',
        code: `SET LOCAL lock_timeout = '2s';
ALTER TABLE orders
  ADD COLUMN channel text NOT NULL DEFAULT 'WEB';`,
        o: [
          'Block. NOT NULL makes PostgreSQL scan all 90 million rows under an exclusive lock.',
          'Block. The default is written to 90 million rows, so do it in batches at night.',
          'Approve. The change is metadata only, and a blocked attempt gives up after 2 s.',
          'Approve. ADD COLUMN takes a weak lock, so reads never have to wait for this.',
        ],
        a: 2,
        ai: 'Assistant review: "Risky. Adding a NOT NULL column with a default rewrites the full table. Use a nullable column and a backfill."',
        why: 'The default is a constant, so PostgreSQL stores it once in the catalog. On 1.5 million rows this took 3 ms. The lock is the strongest one, so lock_timeout and the retry are needed, and both are here. The last option has the right decision for a wrong reason.',
        fix: '',
        rule: 'A constant default is cheap. A volatile default rewrites the table.',
        ask: 'What would change your answer if the default was gen_random_uuid()?',
      },
      {
        t: 'Loyalty points',
        ch: 5,
        ctx: 'Spring service with 6 pods on PostgreSQL 16, default isolation. A customer can earn points from an order and from a partner event at the same time. The entity has no version field. Support reports that points are sometimes missing.',
        code: `@Transactional
public void addPoints(long customerId, int points) {
    Account a = accounts.findById(customerId).orElseThrow();
    a.setPoints(a.getPoints() + points);
    accounts.save(a);
}`,
        o: [
          'Approve. @Transactional makes the read and the write one atomic unit of work.',
          'Block. Two calls can read the same value, and the second write removes the first.',
          'Approve. The row lock from the UPDATE makes the second transaction wait for it.',
          'Block. The method must be synchronized so that only one thread adds the points.',
        ],
        a: 1,
        ai: 'Assistant review: "Looks good. The method is transactional and handles a missing account."',
        why: 'Both transactions can read 100 before either writes. The second UPDATE does wait for the row lock, but then it writes its old calculated value. In our test, 8,000 such transactions kept only 1,199 changes. A synchronized method works in one JVM, and there are 6 pods.',
        fix: `@Modifying
@Query("update Account a set a.points = a.points + :p where a.id = :id")
int addPoints(@Param("id") long id, @Param("p") int p);
// Check that the result is 1. Not run here: it needs your own Spring project.`,
        rule: 'Never write a value that you calculated from an unprotected read.',
        ask: 'How would you find the customers who already lost points?',
      },
      {
        t: 'AI rewrites the daily report',
        ch: 2,
        ctx: "PostgreSQL 16. payments has 60 million rows and an index on (created_at). All sessions use the time zone Asia/Kolkata. The report counts the payments of one business day in India. The old filter was: date(created_at) = date '2025-11-10'. India has no daylight saving time.",
        code: `SELECT count(*), sum(amount_paise)
FROM payments
WHERE created_at >= timestamptz '2025-11-10 00:00+05:30'
  AND created_at <  timestamptz '2025-11-11 00:00+05:30';`,
        o: [
          'Block. The upper limit must be <= so that midnight of the next day is included.',
          'Block. The offset +05:30 in the text changes the result, because the column is UTC.',
          'Block. Keep the old filter and add an expression index on date(created_at) for it.',
          'Approve. Same rows as before, and now the index on created_at gives a range.',
        ],
        a: 3,
        ai: 'Assistant review: "I replaced the function on the column with a half-open range. The result is the same and the index can be used."',
        why: 'The range covers exactly one day in the session time zone, so the rows are the same. In our test both forms counted 4,320 rows, with 16 pages instead of 4,103. An index on date(created_at) is not even possible for timestamptz, because the result depends on the session time zone.',
        fix: '',
        rule: 'Keep the column free of functions. Put the calculation on the constant side.',
        ask: 'Which day would you get if a session used UTC with the old filter?',
      },
      {
        t: 'Raise the pool',
        ch: 7,
        ctx: 'The service has 15 pods. The database has 8 cores, 22% CPU, and max_connections = 300. At peak, requests wait for a connection. A trace shows that a request holds its connection for 900 ms. In this time SQL takes 12 ms, and a call to an external KYC service takes about 850 ms, inside the same @Transactional method.',
        code: `spring:
  datasource:
    hikari:
      maximum-pool-size: 40   # was 10
      connection-timeout: 5000`,
        o: [
          'Block. Move the KYC call out of the transaction. 15 × 40 is also above the limit.',
          'Approve. CPU is at 22%, so the database can easily do the work of 600 connections.',
          'Block. Set the pool to 20 and not 40, because 15 × 20 is exactly the server limit.',
          'Approve. Requests wait for a connection, and this change gives them four times more.',
        ],
        a: 0,
        ai: 'Assistant review: "The database has spare CPU, so a larger pool is a safe way to remove the waiting time."',
        why: 'The connection is idle for most of the 900 ms. When KYC becomes slower, any pool fills again. 600 possible connections also break the limit of 300 for all users of this database. Without the call in the transaction, the hold time falls to tens of milliseconds.',
        fix: `KycResult kyc = kycClient.check(request);   // no transaction, no connection
transactions.executeWithoutResult(tx -> saveResult(request.id(), kyc));
// Sketch, not run. Decide what happens if the save fails after a KYC success.`,
        rule: 'Do not hold a connection while you wait for another service.',
        ask: 'What must be true for the KYC call to be safe if it runs twice?',
      },
    ],
  });
})();
