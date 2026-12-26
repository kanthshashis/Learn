(() => {
  const { esc, code, table, coach, ex, recap, fig, T, BX, AR, course } = KIT;
  course({
    id: 'events',
    name: 'Events you can trust',
    path: 'Architecture',
    level: 'Senior',
    line: 'Design and review event flows so that a crash, a duplicate, a late reply or a new partition does not corrupt business data.',
    time: '7 chapters: about 1 h 10 min of reading, 3 h of exercises, 5 h project',
    full: true,
    metric: 'Events lost, duplicated or applied out of order per month',
    unit: '',
    guard: 'The 95th percentile delay from commit to consumed event must not get worse',
    outcomes: [
      'Find the crash point in any save-and-publish flow, and close it with an outbox that keeps order',
      'Write a consumer that stays correct when the same event arrives twice, or arrives late',
      'Choose keys, partition counts, batch sizes and retry rules from numbers instead of habit',
      'Say exactly where a Kafka transaction stops, and design the saga that covers the rest',
    ],
    lessons: [
      {
        part: 'Publishing',
        t: 'The outbox that still loses events',
        min: 11,
        goal: 'Publish every committed change, and keep the order of changes to one entity.',
        body: `
<p>Your order service saves an order, then sends OrderPlaced to Kafka. A pod is killed between the two lines. The order exists, and no other service will ever hear about it. No exception is logged, because the process that would log it is gone.</p>
<p>Many teams swap the lines, or put the send inside the transaction. That only changes which side is wrong. This is the dual write problem: two systems, no shared commit.</p>
<h2>Kill the process at every step</h2>
<p>This is a simulation. A small Java program uses lists in place of a database and a broker, and dies after step 1 or step 2 of each design. After the restart it runs only what the design allows it to resume.</p>
${code(
  'Simulation output: Crash.java, JDK 21',
  `
commit, then send  crash after step 1:  orders=1  events=0
commit, then send  crash after step 2:  orders=1  events=1
send, then commit  crash after step 1:  orders=0  events=1
send, then commit  crash after step 2:  orders=1  events=1
outbox and relay   crash after step 1:  orders=1  events=1
outbox and relay   crash after step 2:  orders=1  events=2
`,
)}
<p>The outbox writes the event into a table in the same database transaction as the order. A separate relay publishes the rows later. It never loses the event. It can send it twice, when it dies after publishing and before marking the row. So an outbox gives you at-least-once, and the next chapter is not optional.</p>
<h2>The relay most people write</h2>
<p>The usual relay remembers the last id it sent and asks for higher ones. Sequence numbers are handed out at insert, but rows become visible at commit. Those two orders can differ. Here one transaction inserts order-1 and stays open for two seconds, while another inserts order-2 and commits.</p>
${code(
  'Real output: PostgreSQL 16.16 (trimmed)',
  `
-- poll 1: WHERE id > 0       (order-1 is not committed yet)
 id | msg_key
----+---------
  2 | order-2

-- poll 2: WHERE id > 2       (order-1 has now committed)
 id | msg_key
----+---------
(0 rows)

-- what the table holds
 id | msg_key
----+---------
  1 | order-1
  2 | order-2
`,
)}
${fig(
  700,
  210,
  'Timeline: transaction A takes id 1 and commits late, transaction B takes id 2 and commits first, and the relay moves its cursor past id 1',
  'The relay moves its cursor to 2 while id 1 is still invisible. Nothing ever reads id 1.',
  BX(20, 20, 60, 36, 'A', 'field') +
    BX(110, 20, 420, 36, 'took id 1, still open', 'hot') +
    BX(540, 20, 130, 36, 'commit', 'ok') +
    BX(20, 80, 60, 36, 'B', 'field') +
    BX(170, 80, 120, 36, 'took id 2') +
    BX(300, 80, 90, 36, 'commit', 'ok') +
    BX(20, 140, 60, 36, 'Relay', 'field') +
    BX(410, 140, 120, 36, 'cursor = 2') +
    BX(540, 140, 130, 36, 'id 1 skipped', 'hot') +
    AR('M345 118V158H406'),
)}
<h2>The well-known repair is also wrong</h2>
<p>A common fix hides rows whose transaction id is not yet below every running transaction: add <code>tx &lt; pg_snapshot_xmin(pg_current_snapshot())</code>. It repairs the example above. Now try three transactions. B gets its transaction id early but waits. C is unrelated and stays open. A starts last, marks order 7 as Paid and commits. Then B marks it Shipped and commits.</p>
${code(
  'Real output: PostgreSQL 16.16, id cursor plus xmin guard (trimmed)',
  `
-- C is still open. Guarded poll, WHERE id > 0:
 id | tx  |  type
----+-----+---------
  2 | 821 | Shipped

-- C has finished. Guarded poll, WHERE id > 2:
 id | tx | type
----+----+------
(0 rows)
`,
)}
<p>Paid has id 1 but transaction id 824, so the guard held it back while Shipped went out. The cursor then passed it. The guard works only when the cursor is the pair <code>(tx, id)</code>, and even then the order follows when each transaction got its id, not when it changed the order. In this example the pair still gives Shipped before Paid. The guard also waits for any open writing transaction on the server. In our test, one in a different database held it back.</p>
<h2>What to do instead</h2>
<p>Stop using a cursor. Mark each row when it is sent, and poll for rows that are not marked. A late row is then late, not lost. Three rules keep the order for one entity:</p>
<ol><li>Change the entity row first, then insert the outbox row. The row lock makes the second writer wait, so ids follow the real order. When we inserted the outbox row first, the relay read Shipped before Paid.</li><li>Run one publishing relay at a time.</li><li>Put a version number from the entity row in every event, so a consumer can check for itself.</li></ol>
${code(
  'SQL: write side and relay (run on PostgreSQL 16.16 in parts)',
  `
-- in the business transaction, in this order
UPDATE orders SET status = 'PAID' WHERE id = 7;
INSERT INTO outbox(topic, msg_key, payload)
VALUES ('orders', 'order-7', '{"type":"Paid"}');

-- the relay, in one transaction
SELECT pg_try_advisory_xact_lock(4711);      -- false: another relay is working, stop
SELECT id, topic, msg_key, payload FROM outbox
 WHERE sent_at IS NULL ORDER BY id LIMIT 100;
-- send all, wait for every acknowledgement, then:
UPDATE outbox SET sent_at = now() WHERE id = ANY(:ids);

CREATE INDEX outbox_unsent ON outbox (id) WHERE sent_at IS NULL;
`,
)}
<p>Don't scale the relay with <code>FOR UPDATE SKIP LOCKED</code> unless order is irrelevant. With two such relays and a batch size of two, our second relay published Shipped and Delivered before the first published Placed and Paid.</p>
${coach('In a review, ask one question about every outbox: "What happens to a row that commits after a higher id was read?" If the answer mentions a cursor, ask to see the test.')}
<h2>Weaknesses that remain</h2>
<ul><li>The relay holds a transaction open while it waits for Kafka. Keep batches small.</li><li>If the relay loses its database connection, the lock is released while its sends may still be in flight. Two relays can overlap for a moment.</li><li>If one send in a batch fails, the whole batch is sent again. The topic may then hold versions 2, 1, 2.</li><li>Rule 1 needs a row to lock, and a sequence without a larger <code>CACHE</code>.</li><li>One row that can never be sent, such as a record that is too large, blocks every row behind it. Alert on the age of the oldest unsent row, and decide who may set a row aside.</li><li>Sent rows pile up. Delete them, or drop old partitions of the table.</li></ul>
<p>Reading the database log is the other option. It follows commit order and removes the polling, but you now run a connector and must watch the log it holds back. My judgement: start with polling if a delay of a second is fine and you have a few hundred events a second. Measure before you change.</p>
${ex(
  'events1',
  'two relays for speed',
  "<p>A colleague wants four relays, because one can't keep up. Order matters per order id. Design it without losing that order. What do you check first?</p>",
  '<p>First check why one relay is slow. If it sends one row and waits for each acknowledgement, send the batch and wait once for all. That may be enough.</p><p>If not, split by key, not by row. Give each relay a slot from 0 to 3, and let it read only rows where the hash of <code>msg_key</code> modulo 4 equals its slot. Each slot has its own advisory lock number. All rows for one order go to one relay.</p><p>Watch the sign. In PostgreSQL, <code>hashtext()</code> can be negative, and so can <code>%</code>. With <code>hashtext(msg_key) % 4</code>, 3,815 of 10,000 test keys got -1, -2 or -3, so no relay would ever read them. <code>hashtext(msg_key) &amp; 3</code> gives only 0 to 3.</p><p>What remains: changing 4 to 8 moves keys between relays, so stop all relays for that change. One very busy key is still limited to one relay.</p>',
)}
${recap(['Save-then-send loses events, and send-then-save invents them. Reordering lines does not help.', 'Ids are given at insert and seen at commit. An id cursor can skip rows forever.', 'An xmin guard on an id cursor can still lose a row. Mark rows as sent instead.', 'Lock the entity row before the outbox insert, and run one relay per key.', 'An outbox can publish twice, so consumers must handle that.'])}`,
        q: {
          s: 'An outbox relay uses "WHERE id > :last ORDER BY id". Under load, about one event a day never reaches Kafka. The relay checks the result of every send, and no errors are logged. What is the best first suspect?',
          o: [
            [
              'A lower id committed after a higher id was already read',
              'Yes. The cursor moved past a row that was not visible yet, and nothing goes back for it.',
            ],
            [
              'The relay crashed after it published but before it saved its new cursor',
              'That sends the event again. It creates duplicates, not missing events.',
            ],
            [
              'The producer ran out of retries and Kafka dropped the record after the timeout',
              'A failed send is reported to the producer. This relay checks every result, so you would see an error in the log.',
            ],
          ],
          a: 0,
        },
        src: [
          ['Pattern: Transactional outbox, microservices.io', 'https://microservices.io/patterns/data/transactional-outbox.html'],
          [
            'PostgreSQL 16: System information functions (transaction ids and snapshots)',
            'https://www.postgresql.org/docs/16/functions-info.html',
          ],
        ],
      },

      {
        part: 'Consuming',
        t: 'The same event, twice, at the same time',
        min: 10,
        goal: 'Make a consumer correct when an event is delivered again, including two copies at once.',
        body: `
<p>A wallet service credits Rs 500 for each RefundApproved event. It has a duplicate check: look in a table of processed ids, and skip the event if the id is there. The check passed its tests. One day a customer gets Rs 1,000.</p>
<p>The test sent the second copy after the first had finished. Production sent it while the first was still running.</p>
<h2>Why copies overlap</h2>
<p>Kafka is at-least-once by default. A consumer that processes first and commits its offset after will see some events again after a crash. The producer side of your outbox can also send twice, and those copies have different offsets. So the Kafka offset is not an event id. Put your own id in the event, created once, in the business transaction.</p>
<p>Overlap comes from slow consumers. If a consumer takes too long between polls, the group gives its partitions to another member. The first one does not know this yet and is still working. For a while, two processes handle the same event.</p>
<h2>Check, then act</h2>
<p>We ran two PostgreSQL sessions with the same event id. Each one checks, waits a second, credits the wallet, then records the id.</p>
${code(
  'Real output: PostgreSQL 16.16, SELECT first (trimmed)',
  `
worker 1 already done? false
worker 2 already done? false

 account | balance_paise
---------+---------------
 asha    |        100000
`,
)}
<p>Both checks were true when they ran. The unique key on the table did not help, because the insert came last and used <code>ON CONFLICT DO NOTHING</code>. It hid the evidence.</p>
<h2>Claim, then act, in one transaction</h2>
<p>Insert the id first. Let the unique key decide who may continue. Do the business change in the same transaction.</p>
${code(
  'SQL: idempotent credit',
  `
CREATE TABLE inbox(
  consumer text, event_id uuid,
  processed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (consumer, event_id));

BEGIN;
WITH fresh AS (
  INSERT INTO inbox(consumer, event_id) VALUES ('wallet', :event_id)
  ON CONFLICT DO NOTHING RETURNING event_id)
UPDATE wallet SET balance_paise = balance_paise + 50000
 WHERE account = 'asha' AND EXISTS (SELECT 1 FROM fresh);
COMMIT;
`,
)}
${code(
  'Real output: two sessions at once (trimmed)',
  `
worker 1: UPDATE 1
worker 1: COMMIT
worker 2: UPDATE 0
worker 2: COMMIT

 account | balance_paise
---------+---------------
 asha    |         50000
`,
)}
<p>Worker 2 waits on the unique key until worker 1 commits, then finds it has nothing to do. If worker 1 rolls back, the claim disappears with it. We tested that too: after a rollback, the next insert of the same id succeeds.</p>
<p>One trap is left. <code>UPDATE 0</code> has two meanings: a duplicate, or a wallet that does not exist. In our test with a missing wallet, the claim was committed and no money moved. When we created the wallet and sent the event again, it was skipped. So check the two steps separately. If the claim is new and the update changes no row, roll back and treat the event as failed.</p>
<p>The word "same" matters. If the claim commits on its own and the process dies before the credit, the event is marked as done and the money never moves. That is worse than a duplicate, because every retry now skips it. In Spring, look for a claim method with its own transaction, or with no transaction at all.</p>
<h2>Late events need a different guard</h2>
<p>An inbox stops the same event. It does not stop an old event that arrives after a new one. If each event carries the full state and a version from the source row, let the version decide.</p>
${code(
  'SQL and real output: version guard, with notes added',
  `
INSERT INTO order_view VALUES (7, :status, :version)
ON CONFLICT (order_id) DO UPDATE
   SET status = EXCLUDED.status, version = EXCLUDED.version
 WHERE order_view.version < EXCLUDED.version;

PLACED v1  -> INSERT 0 1
SHIPPED v3 -> INSERT 0 1
PAID v2    -> INSERT 0 0     (late, ignored)
SHIPPED v3 -> INSERT 0 0     (duplicate, ignored)
`,
)}
<p>One statement handles both cases, with no inbox to clean. But it skips v2 completely. That is correct for "the order is now X" and wrong for "add Rs 500". For amounts, use the inbox. If the steps must also run in order, accept only version + 1 and hold the rest.</p>
${table(
  ['Effect', 'Guard', 'What it costs'],
  [
    ['Copy of the latest state', 'Version check on the row', 'Every event must carry full state and a version'],
    ['Add, subtract, count', 'Inbox row in the same transaction', 'One more write, and a table to clean'],
    ['Call to another company', 'Idempotency key sent with the call', 'Works only for as long as they keep the key'],
    ['Email or SMS', 'Inbox, and accept a rare second message', 'You must choose between rare loss and rare repeat'],
  ],
)}
<h2>How long to keep the ids</h2>
<p>Keep inbox rows for longer than the oldest event you might read again. This is a design number, not a cleaning detail. Suppose you keep 7 days of ids, and someone resets the group's offsets by 30 days to rebuild a report. In that example, 23 days of refunds are paid again. Write the limit next to the replay instructions.</p>
${coach('Test duplicates with two threads and a delay between the check and the write. A test that sends the second copy after the first has finished proves very little.')}
${ex(
  'events2',
  'the bank call in the middle',
  '<p>A consumer must call a bank API, then mark the refund as paid. The bank accepts an idempotency key and remembers it for 24 hours. Where do you put the claim, the call and the update? What still goes wrong?</p>',
  "<p>Don't hold a database transaction open during the bank call. Call the bank first, with the event id as the key. Then, in one short transaction, insert the inbox row, mark the refund as paid and add an outbox row. Commit the Kafka offset last.</p><p>If you crash after the call, the event comes back, the bank sees the same key and does not pay again, and your transaction then runs.</p><p>What remains: if the event comes back after more than 24 hours, the key is forgotten and the bank pays twice. So check the refund status before you call, and send refunds older than, say, 20 hours to a person or to a bank status query.</p>",
)}
${recap(['Use an event id you created, not the Kafka offset.', 'Insert the id first and let the unique key decide. A SELECT check fails when copies overlap.', 'The claim and the business change must commit together.', 'Use a version guard for state, and an inbox for amounts.', 'Keep ids for longer than your longest replay.'])}`,
        q: {
          s: 'A consumer inserts the event id in its own transaction, then credits the wallet in a second transaction. What is the worst result of a crash between them?',
          o: [
            [
              'The credit never happens, because each redelivery of the event is skipped as already done',
              'Yes. The id says "done", and nothing will run the second transaction later.',
            ],
            [
              'The wallet is credited twice, because the event is delivered again after the restart',
              'The event does come again, but the id is already there, so the consumer skips it.',
            ],
            [
              'The offset is lost and the whole partition is read again from the start',
              'The committed offset is still in Kafka. A restart continues from there.',
            ],
          ],
          a: 0,
        },
        src: [
          ['Apache Kafka 4.4: Design, message delivery semantics', 'https://kafka.apache.org/44/design/design/'],
          [
            'Apache Kafka 4.4: KafkaConsumer Javadoc',
            'https://kafka.apache.org/44/javadoc/org/apache/kafka/clients/consumer/KafkaConsumer.html',
          ],
        ],
      },

      {
        part: 'Consuming',
        t: 'What adding partitions does to order',
        min: 9,
        goal: 'Choose a key and a partition count, and change the count without mixing up old and new events.',
        body: `
<p>Lag is growing on the orders topic. Someone raises the partition count from 6 to 12. The command takes a second and prints no error. An hour later, support reports orders that were cancelled before they existed.</p>
<p>Nothing is broken. Kafka promises order inside one partition. It never promised that a key stays in the same partition for ever.</p>
<h2>Half of your keys move</h2>
<p>The Java producer hashes the key and takes the remainder after dividing by the partition count. Change the count and the remainder changes. We copied the hash (murmur2) into a JDK-only program and checked it against test values from Kafka's own source. Then we counted.</p>
${code(
  'Simulation output: Keys.java, JDK 21',
  `
key      6 partitions  8 partitions  12 partitions
order-1             4             6             10
order-2             3             3              3
order-3             3             7              3
order-4             2             2              2
order-5             2             6              2
order-6             3             1              9
6 -> 7 partitions: 85.8% of 100,000 keys move
6 -> 8 partitions: 74.9% of 100,000 keys move
6 -> 12 partitions: 50.0% of 100,000 keys move
`,
)}
<p>Doubling is the kindest change, and it still moves half of the keys. Kafka does not move the old records. So for order-1, the old events stay in partition 4 and new ones go to partition 10. Two partitions can mean two consumers, at two speeds.</p>
${code(
  'Simulation output: partition 4 has a backlog, partition 10 is empty',
  `
order-1: placed in partition 4, cancelled in partition 10
tick 0  p4  OrderPlaced other-0
tick 0  p10  OrderCancelled order-1   <- order not known yet
tick 1  p4  OrderPlaced other-1
tick 2  p4  OrderPlaced other-2
tick 3  p4  OrderPlaced other-3
tick 4  p4  OrderPlaced order-1
`,
)}
${fig(
  680,
  200,
  'Before the change order-1 goes to partition 4, which has a backlog. After the change order-1 goes to partition 10, which is empty, so the newer event is read first',
  'The newer event waits behind nothing. The older one waits behind the backlog.',
  BX(10, 30, 130, 44, 'Placed') +
    BX(10, 120, 130, 44, 'Cancelled') +
    AR('M142 52H196') +
    AR('M142 142H196') +
    BX(200, 30, 260, 44, 'partition 4: 4 records waiting', 'hot') +
    BX(200, 120, 260, 44, 'partition 10: empty', 'ok') +
    AR('M462 52H526') +
    AR('M462 142H526') +
    BX(530, 30, 140, 44, 'read fifth') +
    BX(530, 120, 140, 44, 'read first', 'field'),
)}
<p>The size of the risk depends on lag. With an empty backlog, the window is short. But people add partitions when there is a backlog, which is the worst moment.</p>
<h2>How to change the count</h2>
<p>Pick by what the consumers need, not by what the command allows.</p>
${table(
  ['Situation', 'What to do'],
  [
    ['Records have no key, or consumers ignore order', 'Add partitions'],
    ['Consumers compare versions and events carry full state', 'Add partitions, then watch the count of ignored late events'],
    ['Order matters and a short pause is possible', 'Stop producers, wait for zero lag in every group, add partitions, start producers'],
    ['Order matters and no pause is possible', 'Create a new topic with more partitions and move over in a planned way'],
  ],
)}
<p>With an outbox, the pause is cheap. Stop the relay, not the service. Orders are still saved, and events wait in the table until lag is zero and the new partitions are ready.</p>
<p>Draining protects today's readers only. A later replay from the start reads old and new partitions side by side, so it can mix the order again. On a compacted topic, the old value of a key can also stay in its old partition.</p>
<p>Three more facts to plan for. You can't reduce the number of partitions of a topic. Clients find new partitions only when their metadata refreshes. And a consumer with <code>auto.offset.reset=latest</code>, the default, can miss records that were written to a new partition before it found it. The Kafka 4.4 docs suggest the <code>by_duration</code> setting for this case.</p>
<h2>Choose the key from the rule it protects</h2>
<p>Ask: which two events must never swap? Their common id is the key. For "an order can't ship before it is paid", use the order id. For "a wallet can't go below zero", use the wallet id, because two orders can touch one wallet.</p>
<ul><li><b>Too wide.</b> A tenant id as key puts a large customer in one partition. More consumers will not help that partition.</li><li><b>Too narrow.</b> An event id as key spreads the load well and gives no useful order.</li><li><b>No key.</b> The producer fills a batch for one partition, then moves on. Related events can land anywhere.</li></ul>
<p>Order also depends on the producer. In Kafka 4.x, idempotence is on by default, which keeps order inside a partition even when sends are retried with up to 5 requests in flight. If someone sets <code>acks=1</code> without setting idempotence explicitly, idempotence is turned off without an exception. Then a retry can swap records. Search your configuration for <code>acks</code>.</p>
<p>If you have producers in other languages, check that they use the same hash. Test it: send one key from each client and compare partitions.</p>
${coach('Create important topics with more partitions than you need today. Unused partitions have a cost, but it is easier to plan for than a change to a live ordered topic. How many is a judgement: work from peak rate and time per record, then leave space for growth.')}
${ex(
  'events3',
  'one topic, two rules',
  '<p>A payments topic is keyed by payment id. A new consumer must keep a running balance per wallet, and reject a debit that would go below zero. One wallet has many payments. The team suggests changing the key to wallet id today. What do you say?</p>',
  '<p>The key is right for the old rule and wrong for the new one. But changing it on a live topic has the same effect as adding partitions: old and new events for one payment can be in different partitions.</p><p>Better: publish to a new topic keyed by wallet id, and let the balance consumer read that. If you have an outbox, one business transaction can insert two rows.</p><p>Also question the design. Rejecting a debit is a decision, and an event says something has already happened. The wallet service should check the balance in its own database transaction and then publish the result. The consumer should only report.</p>',
)}
${recap(['Order holds in a partition, not in a topic.', 'Going from 6 to 12 partitions moved half of our keys. Old records stay where they were.', 'Drain first, then add partitions, if order matters.', 'The key is the id shared by events that must not swap.', 'Setting acks=1 can turn off idempotence without an exception.'])}`,
        q: {
          s: 'A topic keyed by order id has 2 million records of lag. Consumers must see each order in sequence. What is wrong with raising partitions from 6 to 12 now?',
          o: [
            [
              'Kafka will move the existing records to balance the partitions, which adds load',
              'Kafka does not move existing records when you add partitions.',
            ],
            [
              "A consumer group can't use the new partitions until its offsets are reset",
              'The group finds new partitions after a metadata refresh and gets them assigned.',
            ],
            [
              'New events for an order can be read before its older ones in the backlog',
              'Yes. Half of the keys move to empty partitions, while their older events wait in the backlog.',
            ],
          ],
          a: 2,
        },
        src: [
          ['Apache Kafka 4.4: Basic operations, modifying topics', 'https://kafka.apache.org/44/operations/basic-kafka-operations/'],
          ['Apache Kafka 4.3: Producer configs', 'https://kafka.apache.org/43/configuration/producer-configs/'],
          [
            'Apache Kafka source: UtilsTest, murmur2 test values',
            'https://github.com/apache/kafka/blob/trunk/clients/src/test/java/org/apache/kafka/common/utils/UtilsTest.java',
          ],
        ],
      },

      {
        part: 'Consuming',
        t: 'Busy consumers that make no progress',
        min: 9,
        goal: 'Tell a slow consumer from a stuck one, and size batches, partitions and catch-up time with arithmetic.',
        body: `
<p>CPU is normal. Logs show records being processed all day. Lag only goes up. The team adds two more pods, and nothing improves. The consumer is working hard on the same 500 records, again and again.</p>
<h2>The five-minute limit</h2>
<p>A Kafka consumer must call <code>poll()</code> often enough. The limit is <code>max.poll.interval.ms</code>, 300,000 ms by default in Kafka 4.4. One poll returns up to <code>max.poll.records</code>, 500 by default. So the default budget is 300,000 / 500 = 600 ms for each record.</p>
<p>Your code took 550 ms for each record last month. A partner API got a little slower, and now it takes 650 ms. This simulation uses a virtual clock, one partition, 2,000 waiting records and one new record each second. It stops after the first batch that ends past one hour, and assumes the consumer rejoins at once, which is kinder than real life.</p>
${code(
  'Simulation output: Poll.java, JDK 21',
  `
max.poll.records=500, 550 ms each: handled 5599, committed 5599, evictions 0, lag 1
max.poll.records=500, 650 ms each: handled 6000, committed 0, evictions 12, lag 5900
max.poll.records=100, 650 ms each: handled 5575, committed 5575, evictions 0, lag 48
`,
)}
<p>With 100 ms more, committed progress went from 5,599 to zero. The batch takes 325 seconds. At 300 seconds the consumer is out of the group. Its commit fails, another member gets the partition, reads from the same offset and fails in the same way. Each round repeats 500 side effects.</p>
${fig(
  690,
  180,
  'A batch of 325 seconds passes the 300 second poll limit. The group reassigns the partition, the commit fails, and the same batch is read again',
  'The work finishes. The commit does not.',
  BX(20, 30, 430, 44, '500 records x 650 ms = 325 s') +
    BX(460, 30, 210, 44, 'commit fails', 'hot') +
    BX(290, 110, 160, 44, 'limit at 300 s', 'field') +
    AR('M452 132H506') +
    BX(510, 110, 160, 44, 'same batch again', 'hot') +
    AR('M370 108V78'),
)}
<h2>Recognise it</h2>
<p>Look at the committed offset, not at activity.</p>
${code(
  'Command: compare two samples, one minute apart. Not run here, it needs a broker',
  `
kafka-consumer-groups.sh --bootstrap-server $KAFKA --describe --group refund-service

# TOPIC  PARTITION  CURRENT-OFFSET  LOG-END-OFFSET  LAG  CONSUMER-ID  HOST  CLIENT-ID
`,
)}
${table(
  ['CURRENT-OFFSET', 'LOG-END-OFFSET', 'Probable cause'],
  [
    ['Does not move, on one partition', 'Grows', 'A record that always fails, or one very slow key'],
    ['Does not move, on all partitions', 'Grows', 'Poll limit passed, or a dependency is down. Search logs for CommitFailedException'],
    ['Moves, but slower than the end', 'Grows', 'Not enough capacity'],
    ['Moves faster than the end', 'Grows', 'Catching up. Calculate when it finishes'],
  ],
)}
<h2>Choose a repair</h2>
<ol><li><b>Fetch fewer records.</b> Set <code>max.poll.records</code> so that the slowest realistic batch uses half of the limit or less. Use slow times, not the average. This is the first thing to try.</li><li><b>Set a timeout on every outside call.</b> Without one, a single call can use the whole budget.</li><li><b>Raise the limit</b> if one record really needs minutes. The cost: a consumer that hangs is noticed later.</li><li><b>Pause and hand over.</b> Pause the partition, work in another thread, keep polling, and commit only finished work. This is harder to get right when partitions are taken away in the middle.</li><li><b>Turn the event into a job.</b> Save a job row with the event id as unique key, commit the offset, and let workers handle the jobs. Good for work of many minutes. You now own a job queue and its order.</li></ol>
<h2>Rebalances</h2>
<p>When membership changes, partitions move. Commit finished work in <code>onPartitionsRevoked</code>. Treat <code>onPartitionsLost</code> differently: the partitions may already belong to someone else, so you may not be able to commit. By default it calls the revoked method, so a listener that writes offsets to your own database should override it.</p>
<p>Kafka 4.0 made a new rebalance protocol generally available. It has no global pause, but in 4.4 consumers still use the old one unless you set <code>group.protocol=consumer</code>. Then the session timeout and heartbeat are set on the broker. The poll limit still applies, so the new protocol does not repair a slow batch.</p>
<h2>Lag in minutes</h2>
<p>"400,000 records behind" means nothing to a business owner. Convert it. In a group, each partition goes to one consumer, so partitions limit parallel work. (Share groups, production-ready since Kafka 4.2, remove that limit, but you give up order inside a partition.) In this example, 6 partitions at 40 ms per record give 6 x 25 = 150 records a second. If 120 arrive each second, you have only 30 to spare.</p>
<p>A one-hour stop leaves 432,000 records. At 30 a second that takes 4 hours to clear. A seventh pod will do nothing, because there is no seventh partition. Reduce the work to 20 ms and capacity is 300, spare is 180, and the same backlog clears in 40 minutes.</p>
${coach('Alert on the age of the oldest unprocessed event, not only on the number of records. "Refunds are 25 minutes late" gets the right people into the call.')}
${ex(
  'events4',
  'can this group recover?',
  '<p>8 partitions, 8 consumers, 50 ms for each record, 140 records a second arriving. The group stopped for 2 hours. How long is recovery? The business limit is 3 hours. What would you change, in what order?</p>',
  '<p>Capacity is 8 x 20 = 160 a second. Spare capacity is 20. The backlog is 140 x 7,200 = 1,008,000 records. Recovery takes 50,400 seconds, which is 14 hours. It misses the limit.</p><p>To clear it in 3 hours you need 1,008,000 / 10,800 = 94 a second spare, so 234 in total. That is about 34 ms for each record.</p><p>First, reduce time per record: write to the database in batches, and remove calls made once per record. Second, process different keys in parallel inside each consumer, and commit only up to the oldest unfinished record. Adding partitions comes last, because the backlog stays in the old ones and order may break.</p>',
)}
${recap(['With defaults you have 600 ms for each record. Know your own number.', 'A consumer past the poll limit does the work and loses the commit.', 'Watch the committed offset to tell slow from stuck.', 'In a consumer group, more pods than partitions add nothing.', 'Convert lag to time: backlog divided by spare capacity.'])}`,
        q: {
          s: 'All partitions show a committed offset that has not moved for 40 minutes. Logs show steady processing and some CommitFailedException. What do you change first?',
          o: [
            [
              'Lower max.poll.records so that a batch fits the limit',
              'Yes. The batches pass the poll limit. Smaller batches let the commit happen in time.',
            ],
            ['Add pods until lag starts to fall', 'New members read from the same offsets and hit the same limit.'],
            [
              'Raise session.timeout.ms to 5 minutes',
              'That controls missing heartbeats. The heartbeat continues while your code is slow, so it is not the limit you passed.',
            ],
          ],
          a: 0,
        },
        src: [
          ['Apache Kafka 4.4: Consumer configs', 'https://kafka.apache.org/44/configuration/consumer-configs/'],
          ['Apache Kafka 4.4: Consumer rebalance protocol', 'https://kafka.apache.org/44/operations/consumer-rebalance-protocol/'],
          [
            'Apache Kafka 4.2.0 release announcement (share groups)',
            'https://kafka.apache.org/blog/2026/02/17/apache-kafka-4.2.0-release-announcement/',
          ],
          [
            'Apache Kafka 4.4: ConsumerRebalanceListener Javadoc',
            'https://kafka.apache.org/44/javadoc/org/apache/kafka/clients/consumer/ConsumerRebalanceListener.html',
          ],
        ],
      },

      {
        part: 'Failure',
        t: 'Your dead letter topic breaks order',
        min: 11,
        goal: 'Choose a retry rule for each kind of failure, and know what it does to the events that follow.',
        body: `
<p>A Paid event fails, because its amount is empty. The consumer sends it to a dead letter topic and moves on. The dashboard is green. Two seconds later the Shipped event for the same order arrives and succeeds. Next morning someone repairs and replays Paid. The order goes from Shipped back to Paid, and the warehouse sends the parcel again.</p>
<p>The dead letter topic did its job. It kept the partition moving. It did this by breaking the order you chose a key for.</p>
<h2>Two failures that need opposite answers</h2>
<p><b>The world is broken.</b> The database is down, or the partner returns 503. The next record will fail too. Moving on is wrong: you would send the whole topic to the dead letter topic in minutes. Stop and wait. But don't sleep inside the loop for long: retries count against the poll limit. Pause the partition and keep calling <code>poll()</code>.</p>
<p><b>The record is broken.</b> The amount is empty, or the type is unknown. It will fail for ever. Waiting is wrong: every key in that partition stops for one record. This is a poison message.</p>
<p>So classify before you count retries. Make a short list of errors that are clearly permanent, such as failed validation. Treat all others as temporary, with a limit. An unknown error that hits many keys in a minute is probably the world, not the records.</p>
<h2>Compare three rules</h2>
<p>This simulation has one partition and two orders. For the "block" rule, Paid for order-1 fails three times and then works. For the others it is set aside at once and replayed at the end.</p>
${code(
  'Simulation output: Retry.java, JDK 21',
  `
block         {order-1=[Placed, Paid, Shipped], order-2=[Placed, Paid]}  order-2 waited for 3 retries
dead letter   {order-1=[Placed, Shipped, Paid], order-2=[Placed, Paid]}  order-2 waited for 0 retries
park the key  {order-1=[Placed, Paid, Shipped], order-2=[Placed, Paid]}  order-2 waited for 0 retries
`,
)}
${table(
  ['Rule', 'Good for', 'Price'],
  [
    ['Block and retry', 'Temporary failures, and strict order', 'All keys in the partition wait'],
    ['Retry topics with delays', 'Independent events, such as emails', 'Later events pass the failed one'],
    ['Dead letter topic', 'Permanent failures where order is not needed', 'Same, plus someone must own the replay'],
    ['Park the key', 'Permanent failures where order is needed', 'A table, a replay tool, and state to check for each event'],
  ],
)}
<p>Retry topics have the same order problem as a dead letter topic. A record that waits for 10 minutes in a retry topic is passed by all newer records with that key.</p>
<h2>Park the key</h2>
<p>When one event for a key fails for good, hold back every later event for that key. Other keys continue. A table in the consumer's own database is enough.</p>
${code(
  'SQL with real results: PostgreSQL 16.16 (notes added)',
  `
CREATE TABLE parked(
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  msg_key text NOT NULL, event jsonb NOT NULL, error text);

-- before you process an event: hold it if its key is already parked
INSERT INTO parked(msg_key, event, error)
SELECT :key, :event, 'behind an earlier failure'
 WHERE EXISTS (SELECT 1 FROM parked WHERE msg_key = :key);
-- 1 row: held, commit the offset and go on.   0 rows: process normally.

 id | msg_key |  type   |           error
----+---------+---------+---------------------------
  1 | order-1 | Paid    | amount is null
  2 | order-1 | Shipped | behind an earlier failure
`,
)}
<p>Order-2 was not held. To replay, repair the first row, process the rows for that key by id, and delete them. That sentence hides a race.</p>
<h3>The replay race</h3>
<p>Delivered arrives while a replay of Paid and Shipped is running. We tried three versions in two PostgreSQL sessions:</p>
${table(
  ['Replay, without a lock', 'What happened to Delivered'],
  [
    ['Delete the rows and commit, then process', 'It found no parked row and was applied before Paid'],
    ['Process, then delete by key, in one transaction', 'It was parked during the replay, then deleted without being processed: lost'],
    ['Process, then delete by id, in one transaction', 'It stayed parked after the replay, and so did every later event for the key'],
  ],
)}
<p>The repair is one lock per key, taken by the consumer and by the replay.</p>
${code(
  'SQL: both paths take the same lock (run in two sessions on PostgreSQL 16.16)',
  `
-- consumer
BEGIN;
SELECT pg_advisory_xact_lock(hashtextextended(:key, 0));   -- a statement of its own
INSERT INTO inbox(consumer, event_id) VALUES ('orders', :event_id)
ON CONFLICT DO NOTHING;                                    -- 0 rows: a copy, commit and stop
-- now the INSERT ... WHERE EXISTS from above. 1 row: held. 0 rows: process here.
COMMIT;

-- replay
BEGIN;
SELECT pg_advisory_xact_lock(hashtextextended(:key, 0));
SELECT id, event FROM parked WHERE msg_key = :key ORDER BY id;   -- process them in this order
DELETE FROM parked WHERE msg_key = :key;
COMMIT;
`,
)}
<p>With the lock, Delivered waited and was applied last. When we put the lock inside the INSERT statement, it failed: that statement had already taken its snapshot, so it still saw the deleted rows and parked Delivered for nothing. The inbox row matters too. Without it, a copy that arrives after the replay finds no parked row and is applied again.</p>
<p>If processing fails, the whole transaction rolls back, including the inbox row. Park the failed event in a new transaction, with the same lock and inbox insert.</p>
<p>Weak points remain. The lock covers database work only, so a call to a partner during the replay is not undone by a rollback. The consumer waits while a replay runs, so keep replays short. And a failure on many keys fills the table, so set a limit: above, say, 100 parked keys, stop the consumer and call a person. That number is an example.</p>
<h2>The order of three steps</h2>
<p>For a dead letter topic, the sequence matters: send the record, wait for the acknowledgement, then commit the offset. If you commit first and die, the record is in neither place.</p>
${code(
  'Java: not run here, it needs a broker',
  `
// Permanent failure. Keep the original key, and enough to find and replay the record.
ProducerRecord<byte[], byte[]> dead = new ProducerRecord<>("orders.dead", rec.key(), rec.value());
dead.headers()
    .add("source", (rec.topic() + "-" + rec.partition() + "@" + rec.offset()).getBytes(UTF_8))
    .add("error", failure.getClass().getName().getBytes(UTF_8));
producer.send(dead).get();                        // wait: throws if Kafka did not take it
consumer.commitSync(Map.of(
    new TopicPartition(rec.topic(), rec.partition()),
    new OffsetAndMetadata(rec.offset() + 1)));    // the next offset to read, not this one
`,
)}
<p>Use byte arrays here. If the value could not be deserialised, you don't have an object to send. Also check what your framework does after its last retry. If it only logs the record and continues, that is data loss with a log line.</p>
<p>Error messages can contain personal data. The dead letter topic needs the same access rules and retention limits as its source.</p>
${coach('Before you approve a dead letter topic, ask who reads it, how soon, and what command replays one record. No name and no command means it is a slow way to delete events.')}
${ex(
  'events5',
  'write the rule',
  '<p>A consumer updates a loan account from events: Disbursed, InterestAdded, PaymentReceived. It writes to PostgreSQL and calls a credit bureau API. Write the rule for: (a) PostgreSQL is down, (b) the bureau returns 503, (c) InterestAdded has a negative rate.</p>',
  '<p>(a) Block. Nothing can succeed without the database. Pause the partitions, keep polling so that you stay in the group, and test the connection with growing delays.</p><p>(b) Take the bureau out of this consumer. In the account transaction, insert a job or an outbox row for the bureau. Another worker retries it. A slow bureau must not delay loan balances.</p><p>(c) Park the key. Later payments for that loan depend on the interest. Other loans continue. Alert a person with the loan id.</p><p>Still weak: a bug that rejects all rates would park many loans. A limit on the number of parked keys turns that into a stop.</p>',
)}
${recap(['Is the world broken or the record? Block for the first, set aside for the second.', 'Dead letter and retry topics let newer events pass older ones.', 'If order matters, park the key and not just the record.', 'Send, wait for the acknowledgement, then commit the offset.', 'A dead letter topic needs an owner and a tested replay.'])}`,
        q: {
          s: 'A database outage lasts 10 minutes. Each consumer has one partition and max.poll.records is 50. It retries each record 3 times in 3 seconds, then sends it to a dead letter topic. What happens?',
          o: [
            [
              'The consumer falls behind by 10 minutes and then catches up normally',
              'That would happen if it blocked. This one moves on after 3 seconds for each record.',
            ],
            [
              'The group rebalances again and again, because each retry misses a heartbeat',
              'Heartbeats run in the background. The slowest batch is 50 x 3 = 150 seconds, which is inside the poll limit of 300.',
            ],
            [
              'Healthy records go to the dead letter topic until the database is back',
              'Yes. The records were fine and the database was not. At 3 seconds each, up to 200 good records per consumer are set aside.',
            ],
          ],
          a: 2,
        },
        src: [
          [
            'Apache Kafka 4.4: KafkaConsumer Javadoc (committed offsets, pause)',
            'https://kafka.apache.org/44/javadoc/org/apache/kafka/clients/consumer/KafkaConsumer.html',
          ],
          ['Apache Kafka 4.4: Design', 'https://kafka.apache.org/44/design/design/'],
        ],
      },

      {
        part: 'Change',
        t: 'The schema check passed and the invoices were wrong',
        min: 9,
        goal: 'Change an event without breaking consumers you may not know about.',
        body: `
<p>A team changes <code>amount</code> from rupees to paise. The field name is the same. The type is the same. The schema registry says "compatible", and it is right about the only thing it checks. The invoice service prints Rs 49,900 for an order of Rs 499.</p>
<p>A schema check answers one question: can this reader decode these bytes? It can't answer the other one: does the value still mean the same thing?</p>
<h2>What old code really does</h2>
<p>Here, version 2 of an event has a new status value, and an amount in paise. The old consumer runs unchanged.</p>
${code(
  'Real output: Schema.java, JDK 21 (maps in place of a schema library)',
  `
strict:   PAID
tolerant: PAID
old invoice code reads Rs 499
strict:   No enum constant Schema.Status.PARTLY_REFUNDED
tolerant: UNKNOWN
old invoice code reads Rs 49900
`,
)}
<p>The strict consumer fails on the new status. That event is now a poison message, and the last chapter applies. The tolerant consumer continues. The amount is the worst of the three, because nothing fails at all.</p>
<h2>Who must deploy first?</h2>
<p>Compatibility modes have confusing names. Read them as instructions for deployment order. These rules are for Avro in Confluent Schema Registry, where BACKWARD is the default.</p>
${table(
  ['Mode', 'Promise', 'Deploy first', 'Safe change'],
  [
    ['BACKWARD', 'New reader, old data', 'Consumers', 'Remove a field, or add one with a default'],
    ['FORWARD', 'Old reader, new data', 'Producers', 'Add a field, or remove one that has a default'],
    ['FULL', 'Both', 'Any order', 'Add or remove only fields with defaults'],
  ],
)}
<p>Think about who owns the consumers. With BACKWARD, all of them must upgrade before the producer. If six teams read your topic, you need six deployments before yours. My judgement: for a topic that other teams read, FULL is a better rule. It allows less, and it removes that meeting.</p>
<p>The rules are not the same for Protobuf and JSON Schema. Look up the table for your format.</p>
<h2>The check you may be missing</h2>
<p>The default mode compares a new schema only with the latest one. Kafka keeps old events, and a new consumer may read them all. Take three versions. In v1 there is no currency. In v2 it is added with a default. In v3 the default is removed.</p>
${code(
  'Simulation output: Compat.java, a small model of the Avro reader rule',
  `
consumer on v2 reads v1 data: ok
consumer on v3 reads v2 data: ok
consumer on v3 reads v1 data: FAILS
`,
)}
<p>Each step passes. The path does not. BACKWARD_TRANSITIVE compares with all earlier versions and would reject v3. Use a transitive mode when old events can be read again: long retention, compacted topics, or any plan to replay.</p>
<h2>Change the meaning in steps</h2>
<p>For a change of unit or meaning, never reuse the name. Expand, move, then contract:</p>
<ol><li><b>Expand.</b> Add <code>amountPaise</code> with a default of null. Keep <code>amount</code> in rupees. The producer fills both.</li><li><b>Move.</b> Each consumer reads the new field, and uses the old one when the new one is missing.</li><li><b>Prove.</b> Find out who still reads the old field. A list of consumer groups tells you who reads the topic, not which fields. You must ask owners or search code.</li><li><b>Contract.</b> Stop filling the old field only when old events have expired or readers can handle both.</li></ol>
${code(
  'Java: a reader that survives the move (not compiled here, OrderEvent is your generated class)',
  `
static long amountPaise(OrderEvent e) {
    if (e.getAmountPaise() != null) return e.getAmountPaise();   // new producers
    if (e.getAmount() != null) return Math.multiplyExact(e.getAmount(), 100L);   // old events: rupees
    throw new InvalidEvent("no amount in event " + e.getEventId());   // never guess zero
}
`,
)}
<p>The last line is a choice. Unknown is not zero. A default that makes the decoder happy can still be a wrong business value.</p>
<h2>When you need a new topic</h2>
<p>Some changes don't fit in steps: a new key, a split of one event into two, or a different meaning for the whole event. Create a new topic, such as <code>orders.v2</code>. Publish to both from the same outbox transaction for a fixed time. Set the end date on the first day.</p>
<p>Two topics have a cost. There is no order between them, so a consumer must switch at a clean point and must handle duplicates. Event ids that are equal in both topics make this much easier.</p>
<h2>Enums deserve distrust</h2>
<p>For a producer, a new enum value looks like a small addition. For consumers it is a case they never wrote. Decide what unknown means for each consumer. A dashboard can show "Other". A service that pays money must stop and park the event. Mapping every unknown value to a default branch is how a partly refunded order gets a full refund.</p>
${coach('For each schema change, write one sentence: "An old consumer that sees the new event will ...". If you can\'t finish it, the change is not ready, whatever the registry says.')}
${ex(
  'events6',
  'three changes, one release',
  '<p>A producer team wants to ship three changes to an Avro topic with FULL_TRANSITIVE mode and 5 consumer teams: (a) add optional <code>couponCode</code>, (b) rename <code>custId</code> to <code>customerId</code>, (c) send status in lower case. What do you answer to each?</p>',
  '<p>(a) Ship it. It has a default, so old and new readers both work. Say in the schema text what null means.</p><p>(b) Not as a rename. For old readers it is one field removed and one added, and <code>custId</code> has no default, so the registry should refuse it. Add <code>customerId</code>, fill both, move consumers. Ask if the new name is worth months of two fields. Often it is not.</p><p>(c) Block. If status is a string, the registry will accept this change, and it is the dangerous one. Code that compares with "PAID" silently stops matching. There is no benefit for consumers. If it is needed, treat it as a new field.</p>',
)}
${recap(['A registry checks decoding, not meaning.', 'A compatibility mode tells you who deploys first.', 'Use a transitive mode if old events can be read again.', 'Never change the unit or meaning of an existing field. Add a new one.', 'Decide what an unknown enum value means in each consumer.'])}`,
        q: {
          s: 'A topic uses BACKWARD compatibility. The producer team removes a required field and deploys first. The registry accepted the schema. What is the risk?',
          o: [
            [
              "Consumers on the new schema can't read the older events that are still in the topic",
              'They can. That is what BACKWARD promises.',
            ],
            [
              "Consumers that are still on the old schema can't decode the newly written events",
              'Yes. BACKWARD means consumers go first. An old reader still expects that field.',
            ],
            [
              'The registry will reject events at runtime until all consumers have upgraded',
              'The registry accepted the schema. It does not follow which consumers have upgraded.',
            ],
          ],
          a: 1,
        },
        src: [
          [
            'Confluent Platform: Schema evolution and compatibility',
            'https://docs.confluent.io/platform/current/schema-registry/fundamentals/schema-evolution.html',
          ],
        ],
      },

      {
        part: 'Across services',
        t: 'Where exactly once ends and sagas begin',
        min: 10,
        goal: 'Mark the limit of a Kafka transaction, and design cross-service work that survives late replies.',
        body: `
<p>"We turned on exactly once, so we removed the duplicate check." This sentence comes before a double payment. The setting is real and it works. It covers less than its name suggests.</p>
<h2>What the setting covers</h2>
<p>With a transactional producer, Kafka can commit two things together: the records you write to topics and the input offsets you have consumed. If the process dies before the commit, neither takes effect. A <code>read_committed</code> consumer never gets records from an aborted transaction. Your code may still run twice. What happens once is the effect inside Kafka.</p>
<p>Look at what is missing from that list: your database, the bank and the SMS provider.</p>
${table(
  ['Step', 'Covered?', 'What you need'],
  [
    [
      'Producer retries a send to one partition',
      'Yes, by the idempotent producer (on by default)',
      'Nothing more, until the producer restarts or your code sends again',
    ],
    ['Your code calls send() twice for one event', 'No, these are two records', 'Your own event id'],
    [
      'Read topic A, write topic B, commit offsets',
      'Yes, by a Kafka transaction',
      'transactional.id, offsets sent through the producer, auto commit off, and read_committed in the readers',
    ],
    ['Read a topic, write to PostgreSQL', 'No', 'Inbox row, or the offset saved in the same database transaction'],
    ['Read a topic, call a bank', 'No', 'Idempotency key, and a way to ask for the status'],
  ],
)}
<p>Two details cause surprises. The consumer default is <code>read_uncommitted</code>, so a reader that nobody configured sees records from aborted transactions. And a <code>read_committed</code> reader can't pass the first open transaction in a partition. A producer that hangs in a transaction delays those readers until the transaction times out, 60 seconds by default.</p>
<p>A good use for Kafka transactions is a stream job: topic in, calculation, topic out. For a service with a database, an outbox plus an inbox is usually simpler. That is a judgement, but notice that the database transaction is needed in both designs.</p>
<h2>Work across three services</h2>
<p>An order needs stock, a payment and a delivery slot. Three services, three databases, no shared transaction. A saga is a chain of local transactions. If a later step fails, earlier steps are undone by new transactions, called compensations.</p>
<p>The simple picture is "on failure, run the undo steps". The hard case is not failure. It is silence.</p>
${fig(
  700,
  250,
  'State diagram: awaiting payment goes to confirmed when payment is captured, or to cancelling on timeout. A late captured reply in cancelling goes to refunding',
  'The state decides what a reply means. The same reply confirms one order and refunds another.',
  BX(20, 40, 170, 48, 'AWAITING|PAYMENT', 'field') +
    AR('M192 64H456') +
    T(324, 54, 'PaymentCaptured', 'text-anchor="middle"') +
    BX(460, 40, 170, 48, 'CONFIRMED', 'ok') +
    AR('M105 90V166') +
    T(116, 132, 'timeout') +
    BX(20, 170, 170, 48, 'CANCELLING') +
    AR('M192 194H456') +
    T(324, 184, 'late PaymentCaptured', 'text-anchor="middle"') +
    BX(460, 170, 170, 48, 'REFUNDING', 'hot'),
)}
<h2>A timeout is not a no</h2>
<p>You ask for a payment and hear nothing for 15 minutes. You cancel the order and release the stock. Then the reply arrives: the money was taken. If your handler sets the status to CONFIRMED, you have sold stock you released. If it ignores the reply, you keep money for a cancelled order.</p>
<p>Save the state of the saga in a row. Let every change name the state it expects.</p>
${code(
  'SQL with real results: PostgreSQL 16.16 (notes added)',
  `
-- the timeout job
UPDATE saga SET state = 'CANCELLING'
 WHERE order_id = 7 AND state = 'AWAITING_PAYMENT' AND deadline < now();   -- UPDATE 1

-- the late reply PaymentCaptured: try the normal path
UPDATE saga SET state = 'CONFIRMED'
 WHERE order_id = 7 AND state = 'AWAITING_PAYMENT';                        -- UPDATE 0

-- zero rows: this order is being cancelled, so give the money back
UPDATE saga SET state = 'REFUNDING'
 WHERE order_id = 7 AND state IN ('CANCELLING', 'CANCELLED');              -- UPDATE 1

 order_id |   state
----------+-----------
        7 | REFUNDING
`,
)}
<p>The number of updated rows is the decision. But a second copy of the same reply also matches neither update. So claim the event id in an inbox first, in the same transaction, and stop if it is a copy. If a new reply matches neither update, don't ignore it: alert, because it reached a state you did not plan for. In the same transaction as each update, insert the next command into the outbox. Without that you have a dual write inside your saga.</p>
<h2>Design rules</h2>
<ul><li><b>Order the steps by how hard they are to undo.</b> Reserve stock first, take money later, send the parcel last. After the parcel leaves, there is no undo, only a return process.</li><li><b>Compensation is a business action.</b> A refund is not a deleted payment. It has fees, a delay and a message to the customer. Ask the business owner what "undo" means.</li><li><b>Compensation can fail too.</b> It must be safe to repeat, must be retried, and must reach a person after a limit.</li><li><b>Cancel can arrive before the request.</b> If ReleaseStock comes first, save it as a marker, so that a late ReserveStock does nothing.</li><li><b>Others can see the middle.</b> There is no isolation. Show "payment pending" instead of hiding it.</li></ul>
<h2>Events or an orchestrator?</h2>
<p>In choreography, services react to each other's events. In orchestration, one service holds the state and sends commands. With two steps and one failure path, events are enough. With three or more steps, or with timeouts, my judgement is to use an orchestrator. Someone must own the deadline, and "where is order 7?" should have one table as its answer.</p>
<p>And ask if you need a saga. If two steps always change together and one team owns both, putting them in one service with one transaction removes this whole chapter.</p>
${coach('In a design review, ask for the state table before the sequence diagram. The happy path is easy to draw. Ask what happens for each reply in each state, including "arrives twice" and "arrives after cancel".')}
${ex(
  'events7',
  'fill the empty cell',
  '<p>A travel saga books a flight, then a hotel. The hotel fails, so CancelFlight is sent. The airline answers: "too late, the ticket can\'t be cancelled". What state is the saga in, what do you tell the customer, and how could the design have avoided this?</p>',
  "<p>The compensation was refused for a business reason, so retrying will not help. Use an explicit state such as NEEDS_ACTION, with an owner and a deadline. Don't call it FAILED: the customer holds a real ticket.</p><p>Tell the customer the truth: the flight is booked, the hotel is not. Offer another hotel, or cancellation under the airline's rules.</p><p>A better design holds both first, if the partners support holds, and confirms the hardest one to undo last. If holds don't exist, book the hotel first when it has free cancellation. Both designs still need NEEDS_ACTION, because a hold can expire while you wait.</p>",
)}
${recap(['A Kafka transaction covers topics and offsets. It does not cover your database or a partner API.', 'Readers must choose read_committed. It is not the default.', 'A timeout means unknown. Plan for the reply that comes later.', 'Every state change names the state it expects, and zero rows is an answer.', 'Save the next command in the outbox, in the same transaction.'])}`,
        q: {
          s: 'A consumer uses a Kafka transaction and calls a payment API for each record. It dies after the call and before the commit. What happens after restart?',
          o: [
            [
              'The API is called again, because the record is read again after the abort',
              'Yes. The abort discards the offset and the output, but not the call. Only an idempotency key prevents a second payment.',
            ],
            [
              'The record is skipped, because its offset was part of the open transaction',
              'An aborted transaction does not commit the offset, so the record comes back.',
            ],
            ['Kafka holds back the record until the API confirms that payment', 'Kafka knows nothing about the API call.'],
          ],
          a: 0,
        },
        src: [
          ['Apache Kafka 4.4: Design, using transactions', 'https://kafka.apache.org/44/design/design/'],
          ['Apache Kafka 4.4: Consumer configs (isolation.level)', 'https://kafka.apache.org/44/configuration/consumer-configs/'],
          ['Pattern: Saga, microservices.io', 'https://microservices.io/patterns/data/saga.html'],
        ],
      },
    ],
    lab: {
      kind: 'review',
      t: 'Review the refund consumer',
      min: 25,
      lang: 'Java',
      intro:
        'This consumer pays refunds through a bank API. Kafka 4.4 clients with the classic group protocol, PostgreSQL 16, 3 instances, 6 partitions. The bank call usually takes 800 ms, and after busy hours each partition has thousands of records waiting. The bank ignores a repeated idempotency key (its third argument) for 7 days. jdbc is a JdbcTemplate, and no transaction is open around handle(), so each update commits by itself. Records in refund-requests always deserialise. Other services read refund-events and need the events of one refund in order; the service that sends RefundRequested there uses the refund id as key. The bank client has a 5 second timeout and throws if the payment is not accepted. Every request has a value, and its refund row exists. If run() throws, the platform restarts the process. Fields, wiring and shutdown are left out. Mark the lines that can lose money, lose events or stop progress.',
      code: `@Component
class RefundConsumer implements Runnable {

  static Properties consumerConfig() {
    Properties p = new Properties();
    p.put("bootstrap.servers", System.getenv("KAFKA"));
    p.put("group.id", "refund-service");
    p.put("enable.auto.commit", "false");
    p.put("auto.offset.reset", "earliest");
    p.put("max.poll.records", "500");
    p.put("key.deserializer", StringDeserializer.class.getName());
    p.put("value.deserializer", RefundDeserializer.class.getName());
    return p;
  }

  public void run() {
    consumer.subscribe(List.of("refund-requests"));
    while (running) {
      ConsumerRecords<String, Refund> batch = consumer.poll(Duration.ofMillis(500));
      for (ConsumerRecord<String, Refund> r : batch) {
        try {
          handle(r.value());
        } catch (Exception e) {
          log.error("refund {} failed", r.value().id(), e);
        }
      }
      consumer.commitSync();
    }
  }

  void handle(Refund f) {
    if (!claim(f.eventId())) return;

    BankReply reply = bank.pay(f.account(), f.amountPaise(), f.eventId());

    jdbc.update("UPDATE refund SET status = 'PAID', bank_ref = ? WHERE id = ?",
        reply.reference(), f.id());

    producer.send(new ProducerRecord<>("refund-events",
        UUID.randomUUID().toString(), RefundPaid.of(f)));
  }

  /** True for the first caller, false for every later copy. */
  boolean claim(UUID eventId) {
    int rows = jdbc.update("""
        INSERT INTO inbox(consumer, event_id) VALUES ('refund', ?)
        ON CONFLICT DO NOTHING""", eventId);
    return rows == 1;
  }
}`.split('\n'),
      need: 3,
      defects: [
        {
          l: [32, 45],
          sev: 'Critical',
          n: 'The event is marked as done before the money moves',
          d: 'The claim commits by itself. If the process dies or the bank call fails after it, the event comes back, claim() returns false, and the refund is never paid. The duplicate check has become a way to lose refunds.',
          fix: 'Call the bank first with the event id as key. Then, in one transaction, insert the inbox row, update the refund and insert the outbox row. A repeat before that commit calls the bank with the same key, which is safe for 7 days. Send older refunds to a status check.',
          ai: true,
        },
        {
          l: [23, 24],
          sev: 'High',
          n: 'A failed refund is logged and then committed',
          d: 'The loop continues after any exception, and commitSync() moves past the failed record. If the bank is down for ten minutes, all refunds in that time become log lines.',
          fix: 'Separate the causes. For a temporary failure, stop the batch, seek back to the failed offset and wait before trying again. For a permanent one, store the record in a dead letter topic or parked table, and commit only after that has succeeded.',
          ai: true,
        },
        {
          l: [10],
          sev: 'High',
          n: 'A full batch takes longer than the poll limit',
          d: '500 records at 800 ms is 400 seconds. The default max.poll.interval.ms is 300 seconds. With thousands of records waiting, batches are full, the consumer leaves the group, commitSync() throws and the process restarts. The same batch is then read again. Here the early claims make the second pass skip finished records, so lag falls slowly, with a crash for each full batch. Without them, each pass would repeat the whole batch.',
          fix: 'Set max.poll.records to about 100, which is 80 seconds in the usual case. With the 5 second timeout, the slowest batch is 500 seconds, so also stop the batch after the first timeout or raise the limit.',
          ai: false,
        },
        {
          l: [36, 39],
          sev: 'High',
          n: 'The database update and the event are a dual write',
          d: 'If the process dies after the update, the refund is PAID and no event is published. The result of send() is also ignored, so a failed send leaves no trace.',
          fix: 'Insert RefundPaid into an outbox table in the same transaction as the update. Let a relay send it and wait for the acknowledgement.',
          ai: false,
        },
        {
          l: [40],
          sev: 'Medium',
          n: 'A random key removes the order of events',
          d: 'RefundRequested uses the refund id as key. A random key puts RefundPaid in any of the partitions, so a reader can see it before RefundRequested.',
          fix: 'Use the refund id as the key, and put the event id in the event itself.',
          ai: true,
        },
      ],
      decoys: {
        8: 'Manual commit is right here. The offset is committed after the batch, which gives at-least-once.',
        9: 'For a new partition or a new group, earliest reads all waiting refunds. The default, latest, could skip some.',
        27: 'Committing after the loop is the right order. The problem is that failures are hidden before this line is reached.',
        34: 'The event id is the idempotency key, so a repeated call within 7 days does not pay twice.',
        47: 'ON CONFLICT DO NOTHING with a check on the row count is a correct way to claim an id. The problem is when it commits.',
      },
    },
    exam: [
      [
        'A relay publishes a batch, then dies before it sets sent_at. What must be true for the business data to stay correct?',
        [
          'Kafka must have idempotence enabled in the relay, so the second copy is dropped',
          'The relay must take the rows with FOR UPDATE SKIP LOCKED',
          'Consumers must give the same result when one event arrives twice',
        ],
        2,
        'The restarted relay sends the rows again as new records. Producer idempotence covers its own retries, not a second send() by a new process. SKIP LOCKED does not change the crash.',
      ],
      [
        'Two transactions change order 7. The outbox row must be inserted after the order row is updated. Why?',
        [
          'The row lock then makes outbox ids follow the real order',
          'It makes the transaction shorter and lowers lock time',
          'The foreign key check needs the order row to exist',
        ],
        0,
        'The second writer waits for the lock, so it gets its outbox id later. In our test with the opposite order, Shipped had a lower id than Paid.',
      ],
      [
        'Events say "add Rs 200 to the wallet" and carry a version. Which guard is right?',
        [
          'An inbox row in the same transaction',
          'Update only if the version is higher than the stored one',
          'Skip the event if its Kafka offset is lower than the last one',
        ],
        0,
        'With "only if higher", a late event is dropped and its Rs 200 is lost. Offsets do not identify events that were sent twice.',
      ],
      [
        'A group has 6 partitions, 6 consumers, 50 ms per record and 100 records a second arriving. It has 360,000 records of lag. How long until it is clear?',
        ['About 50 minutes', 'About 5 hours', 'Never'],
        1,
        'Capacity is 6 x 20 = 120 a second. Only 20 a second is spare. 360,000 / 20 = 18,000 seconds, which is 5 hours. 50 minutes forgets that new records keep arriving.',
      ],
      [
        'An event for account 12 fails validation, and later events for account 12 depend on it. Other accounts must continue. What do you choose?',
        [
          'Retry the record in place until someone repairs the data',
          'Hold that event and all later events for account 12',
          'Send only that record to a dead letter topic and go on',
        ],
        1,
        'Retrying in place stops every account in the partition. A dead letter topic lets later events for account 12 pass the failed one.',
      ],
      [
        'You need to replay 90 days of events into a new consumer. The registry mode is BACKWARD. What do you check first?',
        [
          'Whether the topic has enough partitions for a second consumer group',
          'Whether producers have been upgraded to the newest schema version',
          'Whether the new schema can read all versions from those 90 days',
        ],
        2,
        'BACKWARD compares only with the latest version, so an older one may be unreadable. Producer versions do not change old records, and groups do not share partitions.',
      ],
      [
        'A service reads a topic and writes to PostgreSQL. Someone sets transactional.id on its producer. What has improved for the database write?',
        ['It is exactly once', 'Nothing has changed for it', 'It is rolled back if Kafka aborts'],
        1,
        'A Kafka transaction covers records and offsets in Kafka. The database commits separately. You still need an inbox, or the offset saved in the same database transaction.',
      ],
      [
        'A saga timed out waiting for a payment and cancelled the order. Then PaymentCaptured arrives. What should the handler do?',
        [
          'Ignore it, because the saga has already finished',
          'Confirm the order, because the customer has paid',
          'Start a refund, because the saved state is cancelled',
        ],
        2,
        'The stock is released, so confirming may sell it twice. Ignoring the reply keeps the money. The saved state tells you that this reply needs a refund.',
      ],
    ],
    project: {
      t: 'Prove one event flow',
      time: '5 h',
      why: 'Take one real flow in your system, from database change to final effect, and show by test what happens at each crash point. You get a one-page record that a reviewer can check, and usually at least one repair to plan.',
      steps: [
        'Pick a flow where a lost or repeated event costs money or trust. List each write: database, topic, offset, outside call. Mark which ones commit together.',
        'Between each pair of writes, write what happens if the process dies there: lost, repeated, late or correct. Then test two of them for real, in a test environment, by killing the process at a breakpoint.',
        'Send two copies of one event at the same time, with a delay inside the handler. Then send versions 1, 3, 2. Save the final state of the data as evidence.',
        'Measure time per record at the 99th percentile, and calculate the slowest batch, spare capacity and recovery time after a one-hour stop. Compare the batch with your poll limit.',
        'Choose the one weakness with the highest cost. Write the repair, what it does not solve, and the number you will watch. Review it with a team that consumes your events.',
      ],
      done: [
        'Every pair of writes has a stated crash result, and two were tested by killing the process',
        'The overlapping duplicate test and the late event test have saved output',
        'Recovery time after a one-hour stop is written in minutes, with the calculation',
        'One repair is agreed, with an owner, a date and its remaining weaknesses',
      ],
      tplName: 'event-flow-record.md',
      tpl: `# Event flow record: <name>
Owner:            Date:            Reviewed by (consumer team):

## Flow
Entity and key:                     Rule the key protects:
Topic, partitions, retention:       Who consumes it:

| # | Write (database, topic, offset, call) | Commits together with | If we die just after it | Tested? |
|---|---------------------------------------|-----------------------|-------------------------|---------|
| 1 |                                       |                       | lost / repeated / late / correct | |

## Duplicates and late events
Event id is created where:
Guard: inbox / version / idempotency key
Ids kept for ___ days. Longest possible replay: ___ days.
Result of two copies at once (paste output):
Result of versions 1, 3, 2 (paste output):

## Speed
p99 time per record ___ ms x max.poll.records ___ = ___ s     Poll limit ___ s
Capacity ___ /s - arrival ___ /s = spare ___ /s
Backlog after 1 h stop ___ / spare = ___ minutes

## Failure rules
Temporary failure:                  Permanent failure:
Who owns the dead letters:          Command to replay one record:

## Decision
Weakness to repair:                 Owner and date:
What the repair does not solve:
Number we will watch:
`,
    },
    cases: [
      {
        t: 'The outbox gap repair',
        ch: 1,
        ai: true,
        ctx: 'The relay lost an event last week, because a lower id committed late. This change is the repair. The relay keeps only the last id. PostgreSQL 16, many writers at the same time, and some transactions run for 30 seconds. The author tested it with two transactions.',
        code: `-- outbox(id identity, tx xid8 default pg_current_xact_id(), msg_key, payload)
SELECT id, msg_key, payload
  FROM outbox
 WHERE id > :last_id
   AND tx < pg_snapshot_xmin(pg_current_snapshot())
 ORDER BY id
 LIMIT 100;
-- then: UPDATE relay_state SET last_id = <highest id in the batch>;`,
        o: [
          "Approve. Rows from open transactions are hidden, so the cursor can't pass them.",
          'Approve. It is correct, but add an index on tx before the table becomes large.',
          'Block. A lower id with a higher tx can still be hidden, and is then skipped.',
          'Block. The snapshot functions return 32-bit values that will wrap around.',
        ],
        a: 2,
        why: "Ids and transaction ids are given at different moments, so they can be in opposite order. In our PostgreSQL test, id 2 (tx 821) was sent while id 1 (tx 824) was held back by an unrelated open transaction. The cursor moved to 2 and id 1 was never read. The author's test had two transactions, and the failure needs three. The xid8 type is 64-bit and does not wrap.",
        fix: `-- mark rows, so a late row is late and not lost. Run one relay.
-- before the switch, set sent_at on rows that were already sent
SELECT id, msg_key, payload FROM outbox
 WHERE sent_at IS NULL ORDER BY id LIMIT 100;
-- after every acknowledgement:
UPDATE outbox SET sent_at = now() WHERE id = ANY(:ids);`,
        rule: 'A cursor is safe only if no row can appear behind it later.',
        ask: 'Can a row with a lower id be hidden while a higher one is visible?',
      },
      {
        t: 'More partitions for page views',
        ch: 3,
        ai: false,
        ctx: 'Lag is growing on page-views. Producers send no key. The only consumer group inserts raw rows with a unique event id and ON CONFLICT DO NOTHING, and a nightly job counts them by the time in the event. The group uses auto.offset.reset=earliest. Consumers will go from 6 to 12 pods in the same change, and the database has been load tested at double the rate.',
        code: `kafka-topics.sh --bootstrap-server $KAFKA --alter \\
  --topic page-views --partitions 12

# deployment.yaml
replicas: 12        # was 6
# consumer.properties (no change)
auto.offset.reset=earliest`,
        o: [
          'Approve. No key and no order rule, so nothing depends on the partition.',
          'Block. Half of the keys will move, and events will be read out of order.',
          'Block. Drain the lag to zero first, then add the partitions.',
          'Block. Existing records must be spread over the new partitions first.',
        ],
        a: 0,
        why: 'Adding partitions is risky when order for a key matters. Here there is no key, each row is independent, and the count uses the event time. Duplicates are handled by the unique id. With earliest, records written to a new partition before the group finds it are still read. The old backlog stays in 6 partitions, so it drains more slowly than the pod count suggests, but that is not a reason to block.',
        fix: '',
        rule: 'Block a partition change for an order rule you can name, not from habit.',
        ask: 'Which two events must never swap?',
      },
      {
        t: 'A consumer without Kafka transactions',
        ch: 2,
        ai: false,
        ctx: 'This consumer adds loyalty points. The method is called from another Spring bean, so the transaction works. The listener commits the offset only after the method returns, and an exception stops the batch and causes a retry. inbox has the primary key (consumer, event_id). Rows are kept for 60 days and topic retention is 14 days. The producer checks that the account exists and that points is never null, and accounts are never deleted. A reviewer asks for "real exactly once" with transactional.id.',
        code: `@Transactional
public void on(PointsEarned e) {
  int fresh = jdbc.update("""
      INSERT INTO inbox(consumer, event_id) VALUES ('points', ?)
      ON CONFLICT DO NOTHING""", e.eventId());
  if (fresh == 0) return;
  jdbc.update("UPDATE account SET points = points + ? WHERE id = ?",
      e.points(), e.accountId());
}`,
        o: [
          'Block. Without a Kafka transaction, a crash can add the points twice.',
          'Approve. The claim and the points commit together, and repeats do nothing.',
          'Block. Two copies at once can both see zero rows and both add points.',
          'Block. The inbox row must be written after the points, not before.',
        ],
        a: 1,
        why: 'The inbox row and the points are in one database transaction, so both happen or neither does. A second copy waits on the primary key and then gets zero rows. If the offset commit is lost, the event returns and is skipped. A Kafka transaction would not include the database, so it adds nothing here. Ids are kept for longer than the topic keeps events.',
        fix: '',
        rule: 'For a database effect, the guard belongs in the database transaction.',
        ask: 'Do the duplicate check and the effect commit together?',
      },
      {
        t: 'Exactly once payouts',
        ch: 7,
        ai: true,
        ctx: 'A payout service reads payout-requests, calls a payment partner and writes payout-results. The partner supports an idempotency key, but the client below does not send one. 4 instances, about 20,000 payouts a day. Deployments happen during the day and restart pods. The description says: "Exactly once is on, so payouts can\'t be repeated."',
        code: `producer.beginTransaction();
for (ConsumerRecord<String, Payout> r : records) {
  Result res = partner.pay(r.value().account(), r.value().amountPaise());
  producer.send(new ProducerRecord<>("payout-results", r.key(), res));
}
producer.sendOffsetsToTransaction(nextOffsets(records), consumer.groupMetadata());
producer.commitTransaction();`,
        o: [
          'Approve. Offsets and results commit together, so a payout is never repeated.',
          'Block. The result must be sent before the partner is called.',
          'Block. Offsets must be committed with commitSync() after the transaction.',
          'Block. A restart after pay() aborts the transaction, and the partner is then called again.',
        ],
        a: 3,
        why: 'The transaction covers payout-results and the offsets. It does not cover the partner. If a pod stops after some calls to pay() and before the commit, Kafka discards the results and the offsets, and the next instance reads the same records and pays them again. A separate commitSync() would break the part that is correct now.',
        fix: `// the same event always sends the same key
Result res = partner.pay(r.value().account(), r.value().amountPaise(),
    r.value().eventId());`,
        rule: 'Exactly once ends at the last thing Kafka writes.',
        ask: 'What happens outside Kafka if this transaction is aborted?',
      },
    ],
  });
})();
