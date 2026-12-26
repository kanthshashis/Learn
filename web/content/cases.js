/* Weekly cases. o = four options, a = best one, ai = what the scripted AI reviewer picks.
   To use your own, add an entry here, or write one on the "Write a case" page. */
const CASES = [
  {
    t: 'The one-time coupon',
    ch: 10,
    ctx: 'A festival sale starts at midnight. The coupon table has no version column, and the database uses its default isolation level, READ COMMITTED.',
    code: `
@Transactional
public void apply(String code, Order order) {
    Coupon c = coupons.findByCode(code).orElseThrow(UnknownCoupon::new);
    if (c.isUsed()) throw new CouponAlreadyUsed(code);
    c.setUsed(true);
    order.applyDiscount(c.getPercent());
}`,
    o: [
      'Approve. The transaction makes it safe',
      'Block. The changed flag is never written back to the database',
      'Block. Two requests can both see the coupon as unused',
      'Block. An unknown code should not end in an exception',
    ],
    a: 2,
    ai: 2,
    why: 'Two requests read the row before either one commits. Both see "unused", and both apply the discount. A transaction at this level does not stop that. JPA saves the changed entity by itself, so the missing save() is a false alarm.',
    fix: `
@Modifying
@Query("update Coupon c set c.used = true where c.code = :code and c.used = false")
int claim(String code);   // 1 means it is ours, 0 means someone was faster`,
    rule: 'Anything that may be used only once must be claimed with a conditional update or a unique constraint. A read followed by a write lets two requests through.',
    ask: 'Where else do we read a flag and then set it?',
  },
  {
    t: 'A tidy-up of status checks',
    ch: 7,
    ctx: 'A refactoring PR with 40 changes like this one. Status is a Java enum. Some old orders have a null status.',
    code: `
- if (order.getStatus().equals(Status.PAID)) {
+ if (order.getStatus() == Status.PAID) {
      invoice.release(order);
  }`,
    o: [
      'Block. == compares references, so use equals()',
      'Block. Orders with a null status will now throw',
      'Block. Forty changes at once need a feature flag',
      'Approve. Comparing enums this way is correct',
    ],
    a: 3,
    ai: 0,
    why: 'There is one instance of each enum constant, so == is correct. It also returns false for null, where the old line threw a NullPointerException. Approving is right, but notice the trade: a null status used to fail loudly, and now that invoice is quietly skipped. If null is never valid, say so in the review.',
    fix: '',
    rule: 'Do not flag == or != between enum values. Each constant is a single instance, and the comparison copes with null.',
    ask: 'Which correct code do we keep arguing about in reviews?',
  },
  {
    t: 'Download an invoice',
    ch: 10,
    ctx: 'A business product used by 600 companies. Every request is authenticated. Invoice ids are sequential numbers.',
    code: `
@GetMapping("/invoices/{id}/pdf")
public byte[] download(@PathVariable long id) {
    Invoice invoice = invoices.findById(id).orElseThrow(NotFound::new);
    return pdf.render(invoice);
}`,
    o: [
      'Block. It never checks whose invoice this is',
      'Block. It should return a stream, not a byte array',
      'Approve. Every request here is already authenticated',
      'Block. Sequential numeric ids should be replaced by UUIDs first',
    ],
    a: 0,
    ai: 0,
    why: "Being logged in is not the same as being allowed to see this invoice. With sequential ids, one customer can walk through everyone's invoices. Streaming would be nice for large files, but it is not a reason to block.",
    fix: `
Invoice invoice = invoices.findByIdAndCompanyId(id, currentUser.companyId())
                          .orElseThrow(NotFound::new);   // 404, never 403`,
    rule: "Every lookup by id on customer data must also filter by the caller's company. Return 404 when it does not match.",
    ask: 'Which of our endpoints take an id and never check the owner?',
  },
  {
    t: 'A small index',
    ch: 10,
    ctx: 'PostgreSQL. The payment table has 60 million rows and takes about 300 inserts a second. Migrations run during a normal weekday deployment.',
    code: `
-- V42__speed_up_customer_history.sql
CREATE INDEX idx_payment_customer ON payment (customer_id);`,
    o: [
      'Approve. Adding an index cannot break anything',
      'Block. Payments cannot be written while it builds',
      'Block. A second index will slow every insert too much',
      'Block. The column needs a foreign key before an index',
    ],
    a: 1,
    ai: 1,
    why: 'A plain CREATE INDEX lets people read the table but blocks inserts and updates until it finishes. On 60 million rows that can take minutes, and payments fail for all of them.',
    fix: `
-- Run on its own, outside a transaction
CREATE INDEX CONCURRENTLY idx_payment_customer ON payment (customer_id);`,
    rule: 'On PostgreSQL, indexes on large live tables must be created CONCURRENTLY, in a migration that does not run inside a transaction.',
    ask: 'Which of our tables are too big for a normal migration?',
  },
  {
    t: 'Refresh exchange rates',
    ch: 8,
    ctx: 'The service runs on three instances. Each one keeps its own rates in memory. The rate provider allows 1,000 calls an hour.',
    code: `
@Scheduled(fixedDelay = 60_000)
public void refresh() {
    Map<String, BigDecimal> latest = provider.fetchAll();   // one call
    this.rates = Map.copyOf(latest);                        // volatile field
}`,
    o: [
      'Block. It needs a lock, so only one instance runs it',
      'Block. The map is not thread safe',
      'Approve. Each instance refreshes its own copy',
      'Block. fixedDelay should be fixedRate',
    ],
    a: 2,
    ai: 0,
    why: 'Running three times does no harm here: about 180 calls an hour, all reads. A lock would cause a bug, because two instances would keep old rates. Replacing a volatile reference to an immutable map is safe.',
    fix: '',
    rule: 'Scheduled jobs that only refresh local memory should run on every instance. Do not ask for a lock on them.',
    ask: 'Which of our scheduled jobs must run once, and which must run everywhere?',
  },
  {
    t: 'Tell everyone it shipped',
    ch: 10,
    ctx: 'The email service reads the order-shipped event and writes to the customer within seconds. stock.reduce throws an exception if there is not enough stock.',
    code: `
@Transactional
public void ship(long orderId) {
    Order order = orders.findById(orderId).orElseThrow();
    events.send("order-shipped", new OrderShipped(orderId));
    order.setStatus(Status.SHIPPED);
    stock.reduce(order.getLines());
}`,
    o: [
      'Block. The event is too small, so consumers must call back',
      'Approve. A failure rolls everything back',
      'Block. Stock should be reduced before the order is loaded',
      'Block. The message can go out for a failed order',
    ],
    a: 3,
    ai: 1,
    why: 'The database rolls back, but the message has gone. The customer gets a shipping email for an order that never left. Moving the send to the last line helps, but the commit itself can still fail after it.',
    fix: `
// Same transaction as the order, so both are saved or neither is
outbox.save(new OutboxEvent("order-shipped", orderId));
// A separate job publishes outbox rows after the commit`,
    rule: 'Do not publish events or send emails inside a transaction. Save them to the outbox table and publish after the commit.',
    ask: 'What have we told a customer that later turned out not to be true?',
  },
  {
    t: 'Is the loan overdue?',
    ch: 10,
    ctx: 'A lending product for customers in India. Servers run on UTC. A job uses this method at 00:30 India time to add late fees.',
    code: `
public boolean isOverdue(Loan loan) {
    return LocalDate.now().isAfter(loan.getDueDate());
}`,
    o: [
      'Block. The job will use the wrong date',
      'Block. A loan due today should already count as overdue',
      'Approve. LocalDate has no time zone, so zones cannot matter',
      'Block. A null due date makes the whole job fail',
    ],
    a: 0,
    ai: 0,
    why: "India is 5 hours 30 minutes ahead of UTC. At 00:30 there, the server still has the previous date, so loans that became overdue at midnight are picked up a day late. LocalDate has no zone, but now() has to choose one, and it takes the server's.",
    fix: `
private static final ZoneId INDIA = ZoneId.of("Asia/Kolkata");

return LocalDate.now(clock.withZone(INDIA)).isAfter(loan.getDueDate());`,
    rule: "Never call LocalDate.now() or LocalDateTime.now() without a clock and the customer's time zone.",
    ask: 'What do we run around midnight, and in whose time zone?',
  },
  {
    t: 'Retry the rate lookup',
    ch: 12,
    ctx: 'This call only reads. The client has a 1-second connect timeout and a 2-second read timeout. Spring Retry is enabled, callers are in other beans, and they already handle a failure.',
    code: `
@Retryable(retryFor = { ResourceAccessException.class,
                        HttpServerErrorException.class },
           maxAttempts = 3,
           backoff = @Backoff(delay = 200, multiplier = 2))
public Rate getRate(String pair) {
    return client.fetch(pair);
}`,
    o: [
      'Block. Retries need an idempotency key',
      'Approve. It is a limited, safe retry of a read',
      'Block. Three attempts are too few for a rate lookup',
      'Block. It hides errors from the caller',
    ],
    a: 1,
    ai: 0,
    why: 'Reading twice changes nothing, so no key is needed. It retries only failures that may pass, waits longer each time, stops after three attempts and then lets the error through. This is what a good retry looks like.',
    fix: '',
    rule: 'Read-only calls may be retried without an idempotency key, if they have a timeout, a limit and a growing wait.',
    ask: 'Do our retries that change data look different from our retries that only read?',
  },
];
const SURE = [
  [40, 'Mostly guessing'],
  [60, 'Leaning this way'],
  [80, 'Fairly sure'],
  [95, 'Would bet on it'],
];
