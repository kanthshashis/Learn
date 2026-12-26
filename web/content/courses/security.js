(() => {
  const { esc, code, table, coach, ex, recap, fig, T, BX, AR, course } = KIT;
  course({
    id: 'security',
    name: 'Secure APIs for Java teams',
    path: 'Security',
    level: 'Everyone',
    line: 'Spot an access, input or token weakness in a pull request, fix it, and add the test that keeps it fixed.',
    time: '7 chapters: about 1 h 15 min of reading, 3 h of exercises, 4 h project',
    full: true,
    metric: 'Endpoints without a cross-user test',
    unit: '',
    guard: 'Median time from opening a pull request to merging it',
    outcomes: [
      'Find the endpoint that checks who you are but not what you may touch',
      'Replace unsafe binding, query and URL code with a version you can defend',
      'Decide what a token must prove, and how long a stolen one stays useful',
      'Write regression tests that fail on the old code and pass on the fix',
    ],
    lessons: [
      {
        part: 'Access',
        t: 'Logged in is not the same as allowed',
        min: 13,
        goal: 'Put the ownership rule in the lookup and prove it with a caller matrix.',
        body: `
<p>Asha and Ravi are both customers. Ravi signs in, opens his own order, and then asks the API for Asha's order number. He gets it. The token was valid. The gateway did its job. Every test was green, because every test used one user reading that user's own data.</p>
<p>OWASP puts this weakness first in its 2023 API list and calls it broken object level authorization. The advice is short: any function that uses an id from the client to reach a record must check that this caller may do this action on this record.</p>
<h2>What it looks like in a pull request</h2>
<p>You rarely see a wrong check. You see no check. Look for three things: an id that comes from the request, a repository call that uses only that id, and a caller who is never mentioned again.</p>
${code(
  'The weak lookup and the fixed one (ran on JDK 21)',
  `
static Optional<Order> weakFind(Caller caller, long id) {
    return Optional.ofNullable(TABLE.get(id));
}

// The rule is part of the lookup. Tenant first, then owner or role.
static Optional<Order> safeFind(Caller caller, long id) {
    return Optional.ofNullable(TABLE.get(id))
        .filter(o -> o.tenantId().equals(caller.tenantId()))
        .filter(o -> caller.role() == Role.SUPPORT || o.ownerId().equals(caller.userId()));
}`,
)}
<p>The fix gives the same empty answer for "does not exist" and "not yours". Return 404 for both. A 403 for one and a 404 for the other tells the caller which ids are real.</p>
<p>Random ids are a good second layer, and OWASP recommends them. They don't replace the check. Ids travel in emails, logs, screenshots and support tickets.</p>
<h2>The test that was missing</h2>
<p>Write a small matrix of callers against one record. Run it against the old code first. If it doesn't fail there, it doesn't test the rule.</p>
${code(
  'Real output, shortened: the same six checks against both versions',
  `
weakFind
  ok   owner reads own order
  FAIL other user, same tenant
  ok   support, same tenant
  FAIL support, other tenant
  FAIL same user id, other tenant
  ok   order does not exist
safeFind
  ok   (all six)
failed: weak=3 safe=0`,
)}
<p>The two allowed rows matter as much as the refused ones. A method that always returns empty would pass a test that contains only refusals.</p>
${code(
  'The same idea in Spring. Not compiled or run here: Spring needs your own project',
  `
Optional<Order> findByIdAndTenantIdAndOwnerId(long id, String tenantId, String ownerId);

@Test void anotherCustomerGets404() throws Exception {
    mvc.perform(get("/orders/101")
            .with(jwt().jwt(j -> j.subject("ravi").claim("tenant_id", "t1"))))
       .andExpect(status().isNotFound());
}`,
)}
<p>With Spring method security, prefer a check that runs before the method. <code>@PostAuthorize</code> decides after the method has returned. The Spring Security documentation warns against it on methods that write, because the write has already happened. Also remember that Boot doesn't switch these annotations on by default. You need <code>@EnableMethodSecurity</code>.</p>
<h2>A second lock for tenants</h2>
<p>One forgotten filter among hundreds of queries is enough to show one company's data to another. PostgreSQL row-level security (RLS) adds the tenant condition in the database, so a query that forgets it returns nothing.</p>
${fig(
  620,
  170,
  'A request passes three checks: token, ownership rule in the service, and row policy in the database',
  'Each layer answers a different question. The row policy helps when the service rule is forgotten.',
  BX(10, 50, 120, 60, 'Token|Who are you?') +
    AR('M130 80H170') +
    BX(170, 50, 180, 60, 'Service rule|May you touch this?', 'field') +
    AR('M350 80H390') +
    BX(390, 50, 210, 60, 'Row policy|Is it your tenant?', 'ok') +
    T(170, 140, 'Knows owner and role') +
    T(390, 140, 'Knows the tenant only'),
)}
${code(
  'PostgreSQL 16: the policy and how a request sets its tenant',
  `
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_only ON orders
    USING (tenant_id = current_setting('app.tenant', true));

BEGIN;
SELECT set_config('app.tenant', 't1', true);   -- true: only this transaction
SELECT id, tenant_id FROM orders ORDER BY id;
COMMIT;`,
)}
<p>We ran this on PostgreSQL 16.16 with three orders: two for t1 and one for t2. Two built-in roles without superuser rights stood in for the application and the table owner.</p>
${table(
  ['What the application role did', 'Result'],
  [
    ['Query with no tenant set', '0 rows'],
    ['Query as t1', 'Orders 101 and 102'],
    ['Same connection after COMMIT', '0 rows'],
    ['Insert a row for t2 while set to t1', 'ERROR: new row violates row-level security policy'],
    ['Insert id 201, which belongs to t2', 'ERROR: duplicate key value'],
    ['Set the tenant with <code>false</code>, then COMMIT', 'The next query on this connection still sees t2'],
    ['Query a plain view with totals per tenant', 'Totals for both tenants'],
    ['Same view with <code>security_invoker = true</code>', 'Total for t1 only'],
  ],
)}
<p>Read the last four rows again. The duplicate key error reveals that an id exists. A session-level setting leaks through a connection pool. A plain view reads the table with its owner's rights, and our view belonged to a superuser. RLS is a safety net with known holes, so test the holes.</p>
<p>Superusers and roles with <code>BYPASSRLS</code> skip every policy. A table owner skips them too, unless you add <code>FORCE ROW LEVEL SECURITY</code>. In our run the owner saw 3 rows before FORCE and 0 after. If your application connects as the role that runs migrations, RLS may be doing nothing. The owner can also switch FORCE off again, and in our run that worked. So the stronger fix is a separate application role that owns nothing.</p>
<h2>What it costs</h2>
<p>Every tenant query now needs a transaction. With auto-commit, a setting made with <code>true</code> ends before the next statement runs, and you get 0 rows. After COMMIT the setting was empty text in our run, not null, so never store an empty tenant id. Reports that cross tenants need their own role and their own review. RLS also knows nothing about owners inside one tenant unless you teach it. For a system with one tenant, skip it and spend the time on the caller matrix.</p>
${coach('In review, ask one question about every id in a request: "Which line stops me from using somebody else\'s?" If the author has to open three files to answer, move the rule into the lookup.')}
${ex(
  'security1',
  'the export endpoint',
  "<p>A colleague adds <code>GET /exports/{id}/file</code>. The code loads the export by id and compares <code>export.tenantId</code> with the caller's tenant. Customers can see only their own orders. An export contains the orders of the person who created it. Is the check enough? Write the caller matrix.</p>",
  "<p>No. It stops other companies but not colleagues. Any customer in the tenant can fetch an export that contains someone else's orders. The rule must also compare the creator, or a role that may read all exports.</p><p>Matrix: creator gets the file. Other customer in the same tenant gets 404. Support in the same tenant gets the file, if that is your rule. Support in another tenant gets 404. Unknown id gets 404. Then ask about time: if the creator has moved to another tenant, their old export must be refused, so add that row too.</p>",
)}
${recap(['A valid token says who is calling. It says nothing about this record.', 'Put tenant and owner in the lookup, and return 404 for both missing and forbidden.', 'Test allowed and refused callers, and see the test fail on the old code.', 'RLS catches a forgotten tenant filter only if the role cannot bypass it and the setting is local to the transaction.'])}`,
        q: {
          s: 'Your app connects to PostgreSQL as the role that owns the tables. RLS is enabled with a correct tenant policy, and nothing else was changed. A query forgets the tenant filter. What happens?',
          o: [
            [
              'It returns no rows, because the policy refuses by default',
              'Default deny applies to roles that are subject to row security. The owner is not, unless you force it.',
            ],
            [
              'It returns rows from every tenant, because the policy is skipped',
              'Yes. The owner skips policies until you add FORCE ROW LEVEL SECURITY or connect with another role.',
            ],
            [
              'It fails with a row-level security error',
              'That error appears when a write breaks a policy. Reads are filtered silently, and here they are not even filtered.',
            ],
          ],
          a: 1,
        },
        src: [
          [
            'OWASP API1:2023 Broken Object Level Authorization',
            'https://api-security.owasp.org/editions/2023/en/0xa1-broken-object-level-authorization/',
          ],
          ['PostgreSQL 16: Row Security Policies', 'https://www.postgresql.org/docs/16/ddl-rowsecurity.html'],
          [
            'Spring Security: Method Security',
            'https://docs.spring.io/spring-security/reference/servlet/authorization/method-security.html',
          ],
        ],
      },

      {
        part: 'Access',
        t: 'The field nobody meant to accept',
        min: 10,
        goal: 'Separate request, entity and response types, and test the contract.',
        body: `
<p>A profile screen has two inputs: name and phone. The endpoint accepts the entity, because the entity has a name and a phone. It also has a credit limit. The screen never sends that field, so nobody thinks about it. But the screen is not the client. Anyone who can send a request is.</p>
<p>The same shortcut fails in the other direction. The endpoint returns the entity, the page shows two fields, and the response carries twelve. One is a note that says "manual review". OWASP treats both as one problem: the API checked the object but not its properties.</p>
<h2>How the extra field gets in</h2>
<p>JSON mappers and form binders do what you ask. They match names from the request to names on your class. If the class is your entity, every column is an input. We reproduced this with a small binder that uses reflection.</p>
${code(
  'Weak: every request key that matches a field is written (ran on JDK 21)',
  `
static class Customer {
    String displayName = "Asha"; String phone = "1111";
    int creditLimitInr = 10_000; String riskNote = "manual review 2026-03";
}

static void bindAll(Customer c, Map<String, Object> body) throws Exception {
    for (var e : body.entrySet()) {
        Field f = Customer.class.getDeclaredField(e.getKey());
        f.set(c, e.getValue());
    }
}`,
)}
<p>A request with a phone number and one extra field printed <code>weak: creditLimitInr is now 900000</code>. No error, no log line, no failed validation. A normal update and a harmful one look the same in your dashboards.</p>
<h2>The fix is a type, not a filter</h2>
<p>Give the request its own record. It holds only what this caller may change with this action. Then copy the fields by hand, or with a mapper that you configured.</p>
${code(
  'Fixed: a request type and a response type (ran on JDK 21)',
  `
record UpdateProfile(String displayName, String phone) {
    static UpdateProfile from(Map<String, Object> body) {
        var unknown = new TreeSet<>(body.keySet());
        unknown.removeAll(names(UpdateProfile.class));   // names of the record components
        if (!unknown.isEmpty()) throw new IllegalArgumentException("unknown fields: " + unknown);
        return new UpdateProfile((String) body.get("displayName"), (String) body.get("phone"));
    }
}

record ProfileView(String displayName, String phone) {
    static ProfileView of(Customer c) { return new ProfileView(c.displayName, c.phone); }
}`,
)}
<p>Why not keep the entity and block the dangerous fields? Because a block list is correct only on the day you write it. Next month someone adds <code>loyaltyTier</code> to the entity, and it is open from the first deployment. With an allow list, a new field is closed until somebody opens it.</p>
<p>That is also the problem with putting <code>@JsonIgnore</code> on the entity. It works for the fields you remembered. It also makes one class serve the customer screen, the admin screen and the event stream, and those three need different answers.</p>
<h2>Refuse or ignore unknown fields?</h2>
<p>With a separate record, the extra field can do no harm either way. The choice is about contracts.</p>
${table(
  ['Choice', 'Good when', 'Price'],
  [
    ['Refuse with 400', 'You control the clients, or money is involved', 'Old and new clients must be released in the right order'],
    ['Ignore silently', 'Many outside clients that you cannot update', 'A misspelled field looks like a successful save'],
    ['Ignore and count', 'You want to move from the second row to the first', 'Someone must read the counter'],
  ],
)}
<p>Our judgement: refuse on internal and money endpoints, and ignore but count on public ones. Log the field name in a cleaned form, never the value.</p>
<h2>Prove both directions</h2>
${code(
  'Real output of the regression test',
  `
weak: creditLimitInr is now 900000
ok   extra field is refused: unknown fields: [creditLimitInr]
ok   credit limit unchanged: 10000
ok   phone unchanged too: 1111
ok   allowed field is saved: 2222
ok   name kept when absent: Asha
ok   response fields: [displayName, phone]`,
)}
<p>The third check matters. When a request is refused, nothing from it should be saved, not even the legal part. The last check compares the exact set of response fields. When somebody adds a field, this test fails, and the reviewer has to say yes on purpose.</p>
${code(
  'Spring version. Not compiled or run here: Spring needs your own project',
  `
@Test void responseHasOnlyThePublishedFields() throws Exception {
    String json = mvc.perform(get("/profile").with(jwt().jwt(j -> j.subject("asha"))))
        .andExpect(status().isOk())
        .andReturn().getResponse().getContentAsString();
    Set<String> fields = new TreeSet<>();
    objectMapper.readTree(json).fieldNames().forEachRemaining(fields::add);
    assertEquals(Set.of("displayName", "phone"), fields);
}`,
)}
<p>This test is written for Jackson 2, the default in Spring Boot 3. Test the JSON, not only the record. A nested object or a mapper setting can add fields that the Java type doesn't show. The test above looks only at the top level, so write one for each nested object.</p>
<h2>What remains weak</h2>
<p>Our small example treats "absent" and "null" as the same thing, so a customer can't clear a phone number. It also casts to <code>String</code>, so a number in the phone field gives a ClassCastException and probably a 500. A real JSON mapper and validation handle the second problem. The first needs a design decision.</p>
<p>A clean type also doesn't decide who may use it. If only a manager may change the credit limit, make a separate endpoint with its own type, its own permission and its own audit record. Don't add an <code>if</code> to the customer endpoint. The cost is more small classes. For an internal admin tool where every user may edit every column, one type can be enough.</p>
${coach('When you review a new entity column, search for every controller that accepts or returns that entity. The dangerous change is often not in the controller. It is the harmless-looking migration.')}
${ex(
  'security2',
  'review a PATCH',
  '<p>This runs on an order entity with the fields <code>note</code>, <code>deliverySlot</code>, <code>status</code> and <code>totalInr</code>: <code>objectMapper.readerForUpdating(order).readValue(body)</code>. The author says the lookup already checks the owner. What do you ask for, and which three tests prove the fix?</p>',
  '<p>The owner check is right but answers a different question. The owner may read the order, but may not set its status or total. Ask for <code>record ChangeDelivery(String note, String deliverySlot)</code> and copy those two values.</p><p>Tests: a request with <code>status</code> is refused, or ignored, and the stored status is the same. A request with <code>note</code> changes only the note. A refused request with a legal note and an illegal total leaves the note unchanged. Reload the order from the database in each test. An assertion on the response alone can pass while the row is wrong.</p>',
)}
${recap(['The entity is a storage type. It should not be the request or the response.', 'An allow list keeps new fields closed. A block list leaves them open.', 'Compare the exact set of response fields in a test.', 'A refused request must change nothing.'])}`,
        q: {
          s: 'A team puts @JsonIgnore on creditLimit and keeps using the entity as request and response. What is the main remaining risk?',
          o: [
            [
              'The next sensitive column is exposed from its first day',
              'Yes. The default is still open, and safety depends on every future author remembering the annotation.',
            ],
            [
              'Jackson can still write the field when the class has no getter',
              'The annotation is made for this and applies to the property. The weakness is the open default, not the annotation.',
            ],
            [
              'Reflection makes requests slower under load',
              'Mapping cost is about the same for an entity and a record. It is not a security matter.',
            ],
          ],
          a: 0,
        },
        src: [
          [
            'OWASP API3:2023 Broken Object Property Level Authorization',
            'https://api-security.owasp.org/editions/2023/en/0xa3-broken-object-property-level-authorization/',
          ],
          ['Spring Framework: Data Binding', 'https://docs.spring.io/spring-framework/reference/core/validation/data-binding.html'],
        ],
      },

      {
        part: 'Input',
        t: 'Injection where bind variables stop',
        min: 11,
        goal: 'Keep request text out of every language your code speaks.',
        body: `
<p>"We use prepared statements everywhere, so we are safe from injection." Then you search the code for <code>ORDER BY</code> and find a plus sign after it. A bind variable carries a value. It can't carry a column name or a sort direction, so the author who needed a sortable table fell back to string building.</p>
<p>SQL is one language among many. Your service also writes LIKE patterns, file paths, command arguments, search queries and log lines. The rule is the same for all: request text may be data, but it must never become syntax.</p>
<h2>Sort order: map, don't clean</h2>
<p>Don't try to remove bad characters from a column name. Let the client choose from words that you published, and keep the SQL in your own code. The OWASP guidance is the same: map the choice to a fixed value and reject everything else.</p>
${code(
  'A published word becomes our SQL (ran on JDK 21)',
  `
static final Map<String, String> SORT = Map.of(
    "newest", "created_at DESC, id DESC",
    "total",  "total_inr DESC, id DESC");

static String orderBy(String requested) {
    String sql = SORT.get(requested);
    if (sql == null) throw new IllegalArgumentException("unknown sort");
    return sql;
}`,
)}
<p>There is still a plus sign in the final query. That is fine, because only your constants can reach it. In review, don't look for plus signs. Ask where the string on the right side was born.</p>
<p>This also protects performance. A client can sort only by the orders you have indexes for. One small trap: <code>Map.of</code> throws a NullPointerException for a null key, so give a missing sort a default.</p>
<h2>LIKE: safe from injection, still wrong</h2>
<p>A bound LIKE value can't break out of the statement. But the percent sign and the underscore still have meaning inside the pattern. We loaded three coupon codes in PostgreSQL 16 and searched for a prefix.</p>
${table(
  ['User typed', 'Pattern bound as is', 'Pattern escaped'],
  [
    ['<code>%</code>', 'All 3 codes', '0 codes'],
    ['<code>50%_a</code>', '<code>50%_a1</code> and <code>50xya2</code>', '<code>50%_a1</code> only'],
  ],
)}
<p>In the first row, a person can list every code when you meant to offer a search by known prefix. It is also an easy way to force a full scan. Escape the backslash first, then the two wildcards, and add your own percent sign at the end.</p>
${code(
  'Escape for PostgreSQL, whose default LIKE escape character is the backslash',
  String.raw`
static String likePrefix(String typed) {
    return typed.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";
}
// likePrefix("50%_a") gives 50\%\_a%`,
)}
<p>Escaping belongs to one dialect. If you support another database, name the escape character in the query with <code>ESCAPE</code> and test there too. Also ask for a minimum length, because one letter can still match half the table.</p>
<h2>Paths: resolve, then compare</h2>
${code(
  'A file name from a request (ran on JDK 21)',
  `
static Path under(Path base, String name) throws IOException {
    Path root = base.toRealPath();
    Path p = root.resolve(name).normalize();
    if (!p.startsWith(root) || p.equals(root)) throw new IllegalArgumentException("outside folder");
    Path real = p.toRealPath();                      // follows links, needs the file to exist
    if (!real.startsWith(root)) throw new IllegalArgumentException("link leaves folder");
    return real;
}`,
)}
${code(
  'Real output',
  `
ok   normal file: a.txt
ok   parent folder: IllegalArgumentException outside folder
ok   absolute path: IllegalArgumentException outside folder
ok   link to outside: IllegalArgumentException link leaves folder`,
)}
<p>Use <code>Path.startsWith</code>, not <code>String.startsWith</code>. The path version compares whole names, so <code>/data/invoices-old</code> is not inside <code>/data/invoices</code>. A gap remains: someone who can write to the folder can swap a file for a link between your check and your read. The better design is to avoid the problem. Store a generated name, keep the user's file name in a database column, and never build a path from it.</p>
<h2>Commands: no shell is only half the fix</h2>
<p><code>ProcessBuilder</code> with separate arguments doesn't start a shell, so shell characters mean nothing. But the program you start still reads its own options. We created a file whose legal name begins with two dashes and asked <code>wc</code> to count its lines.</p>
${code(
  'Real output: the file name was read as an option',
  `
wc -l NAME     -> wc (GNU coreutils) 9.4
wc -l -- NAME  -> 3 --version`,
)}
<p>In the first line the program printed its version and never opened the file. The harmless option here could be a harmful one in another tool. The <code>--</code> marker ends the options for many programs, but not all. It also doesn't cover every case: <code>wc</code> still treats a single dash as standard input. A path that starts with <code>./</code> or an absolute path that you built is safer. Best of all, use a Java library and start no process.</p>
<h2>When the database account helps</h2>
<p>If one query slips through, the damage depends on what the account may do. Give the service account no right to create or drop tables, and give reports a read-only account. This limits a mistake. It doesn't make string building acceptable.</p>
<p>The price of these rules is small but real. Every new sort needs a code change. If your product offers a free report builder, a map is not enough. Use a query builder that takes column objects, and check each column against the caller's permissions.</p>
${coach('Search the repository for the sinks, not for the word "injection": ORDER BY, nativeQuery, createQuery, ProcessBuilder, resolve(, and your search client. Ten minutes gives you a better list than a day of theory.')}
${ex(
  'security3',
  'the harmless-looking filter',
  '<p>A PR builds JPQL: <code>"select o from Order o where o.tenantId = :t and o." + field + " = :v"</code>. The author validates <code>field</code> with the pattern <code>[a-zA-Z]+</code>, so no spaces or quotes can pass. Is it safe? What do you suggest?</p>',
  "<p>The pattern stops extra syntax, so the statement can't be extended. But the caller can still filter by any property of the entity, including ones that the API never shows, such as <code>riskNote</code>. By asking many yes or no questions, a caller can learn a hidden value. A valid name is not a permitted name.</p><p>Use a map from published filter words to JPQL paths, and refuse the rest. Test one published filter, one real but unpublished property, and one unknown word. The second test is the important one, because the old code passes the other two.</p>",
)}
${recap(['Bind values. Map names, directions and operators to your own constants.', 'A bound LIKE pattern can still match far too much.', 'Compare paths as paths, after resolving them.', 'A process without a shell can still misread a file name as an option.'])}`,
        q: {
          s: 'Which review finding is a real problem?',
          o: [
            [
              '"ORDER BY " + SORT.get(word), where SORT is a constant map and an unknown word gives 400',
              'Only your own constants can reach the SQL. This is the recommended form.',
            ],
            [
              'new ProcessBuilder("convert", uploadName, "out.png"), where uploadName comes from the user',
              'Yes. There is no shell, but a name that begins with a dash can be read as an option.',
            ],
            [
              'jdbc.query("... WHERE code = ?", mapper, code), where code is any text that the user typed',
              'The value is bound, so its characters have no meaning in the statement.',
            ],
          ],
          a: 1,
        },
        src: [
          [
            'OWASP: SQL Injection Prevention Cheat Sheet',
            'https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html',
          ],
        ],
      },

      {
        part: 'Input',
        t: 'When your server fetches their URL',
        min: 11,
        goal: 'Limit where your service can connect, and know what a host check cannot do.',
        body: `
<p>A partner wants a webhook. You add a text box for the URL and call it when an order changes. The feature works in the demo. You have also built a machine that sends requests from inside your network to any address a stranger types. Your firewall trusts that machine.</p>
<p>This is server-side request forgery, or SSRF. The danger is not in the bytes you send. It is your position. Your service can reach admin pages, other services and, in many clouds, a metadata address that describes the machine and its credentials.</p>
<h2>First question: do you need a URL at all?</h2>
${table(
  ['Feature', 'What the client should send', 'Main control'],
  [
    ['Call one of 20 known partners', 'A partner id', 'The URL comes from your own configuration'],
    ['Import from two known sites', 'A document id', 'You build the URL with a fixed host'],
    ['Customer types their own webhook', 'A URL', 'A separate sender with restricted network access'],
    ['Preview any link', 'A URL', 'The same, and consider not building it'],
  ],
)}
<p>The first two rows remove the problem. Always try to move your feature up in this table before you write a validator.</p>
<h2>Host checks that look right</h2>
<p>If you accept a URL and know the permitted hosts, parse it and compare the whole host. A prefix check on text is a common mistake in reviews. We ran both.</p>
${code(
  'Fixed check: parse once, compare exactly, return the parsed value (ran on JDK 21)',
  `
static URI check(String url) {
    URI u;
    try { u = new URI(url); } catch (URISyntaxException e) { throw new IllegalArgumentException("not a URL"); }
    if (!"https".equalsIgnoreCase(u.getScheme())) throw new IllegalArgumentException("scheme");
    if (u.getRawUserInfo() != null) throw new IllegalArgumentException("user info");
    if (u.getPort() != -1 && u.getPort() != 443) throw new IllegalArgumentException("port");
    String host = u.getHost();
    if (host == null || !HOSTS.contains(host.toLowerCase(Locale.ROOT))) throw new IllegalArgumentException("host");
    return u;
}`,
)}
${code(
  'Real output, shortened. weak is url.startsWith("https://hooks.partner.example")',
  `
https://hooks.partner.example/v1               weak=true  safe=allow
https://HOOKS.partner.example/v1               weak=false safe=allow
https://hooks.partner.example.other.test/v1    weak=true  safe=refuse (host)
https://hooks.partner.example:8443/v1          weak=true  safe=refuse (port)`,
)}
<p>The third line is a different owner's domain. A suffix check has the mirror problem: <code>notpartner.example</code> ends with <code>partner.example</code>. The method returns the <code>URI</code> object. Give that object to the client, not the original text. Two parsers can disagree about the same string.</p>
<h2>The redirect goes around your check</h2>
<p>You checked the first address. The partner's server answers 302 and names a second one, which nobody checked. We started two local servers. One redirected to the other, which played the internal page.</p>
${code(
  'Real output on JDK 21',
  `
HttpURLConnection default: 200 internal page
HttpClient NORMAL: 200 internal page
HttpClient NEVER: 302
HttpClient default policy: NEVER`,
)}
<p>The JDK <code>HttpClient</code> doesn't follow redirects unless you ask. The older <code>HttpURLConnection</code> does. Other libraries have their own defaults, so set the policy in code and test it. If you must follow, check each step again as if it were new.</p>
<h2>Names, addresses and time</h2>
<p>When you can't list hosts, you check addresses instead: resolve the name and refuse internal ranges. Two things go wrong. First, the JDK helper methods don't cover every internal range.</p>
${table(
  ['Address', 'JDK helpers say internal', 'With our extra ranges'],
  [
    ['<code>10.1.2.3</code>', 'yes', 'yes'],
    ['<code>169.254.1.1</code>', 'yes', 'yes'],
    ['<code>100.64.0.1</code> (shared space)', 'no', 'yes'],
    ['<code>fd00::1</code> (IPv6 unique local)', 'no', 'yes'],
    ['<code>64:ff9b::a01:203</code> (NAT64)', 'no', 'no'],
  ],
)}
<p>The last row is a hole in our own code. The address wraps an IPv4 address for translation, and the OWASP cheat sheet lists these ranges among those to block. This is why it treats a deny list as a last resort.</p>
<p>Second, the answer can change. Your check asks DNS once, and the client asks again when it connects. The JVM keeps good answers for a short time (30 seconds by default in JDK 21), so the second question often gets the old answer. That makes the problem hard to see in a test. It doesn't close it.</p>
${fig(
  620,
  210,
  'The check resolves a name to a public address, then the client resolves it again and gets an internal address',
  'We simulated this with a resolver that gave two different answers. The check passed and the connection would have gone inside.',
  BX(10, 20, 150, 56, 'Your check', 'field') +
    AR('M160 48H240') +
    BX(240, 20, 130, 56, 'DNS answer 1') +
    AR('M370 48H440') +
    BX(440, 20, 165, 56, 'Public address|check passes', 'ok') +
    BX(10, 120, 150, 56, 'HTTP client', 'field') +
    AR('M160 148H240') +
    BX(240, 120, 130, 56, 'DNS answer 2') +
    AR('M370 148H440') +
    BX(440, 120, 165, 56, 'Internal address|connected', 'hot'),
)}
<p>The fix is to resolve once, check every address in the answer, and connect to exactly the address you checked, while TLS still verifies the original name. The JDK <code>HttpClient</code> has no simple setting for that. Our judgement: don't write it yourself. Send these calls through an outbound proxy that resolves, checks and connects in one place.</p>
<h2>Let the network say no</h2>
<p>Put the webhook sender in its own service. Allow it to reach the internet through the proxy, and refuse every route to internal networks. Then a mistake in Java meets a second wall. On AWS, also require version 2 of the instance metadata service. OWASP notes that this reduces some of the impact.</p>
<p>Three more limits are cheap. Set a time limit, cap the response size, and don't show the response body or the exact network error to the user. On JDK 21, <code>HttpRequest.timeout</code> stops counting when the response headers arrive. We set 1 second, and a server that sent its body slowly still held the call for 8 seconds. Waiting on <code>sendAsync(...).get(1, SECONDS)</code> gave up on time. A detailed error turns your feature into a scanner for your own network.</p>
<p>This costs an extra service and a proxy to operate. For a fixed list of partners in configuration it is too much. There, an exact list and no redirects are a reasonable start.</p>
${coach('Ask the author to show you the test in which the partner answers with a redirect. It takes ten lines with the JDK HttpServer, and it finds more than a long talk about URL syntax.')}
${ex(
  'security4',
  'the logo import',
  '<p>Shop owners paste a logo URL. The service checks that the host resolves to a public address, downloads the image with a client that follows redirects, and returns "connection refused" or "timeout" to the user. Name three weaknesses and give a design that you would approve.</p>',
  '<p>1. The redirect target is never checked. 2. The name is resolved again when the client connects, so the address can change. 3. The exact error tells the user which internal ports are open.</p><p>Best design: remove the feature and let the owner upload the file. If the URL must stay, use a separate fetcher with no route to internal networks, an outbound proxy that checks the address it connects to, no redirects, a 5 second limit, a size limit such as 2 MB, and one general error message. Decode and write the image again before you serve it. Tests: a redirect is not followed, a large body is cut off, and a refused port and a timeout give the same text to the user.</p>',
)}
${recap(['Accept an id before you accept a URL.', 'Compare the whole parsed host, and use the parsed object for the call.', 'Turn redirects off in code, and test it.', 'A DNS check can be out of date by the time you connect. Use a proxy and network rules.'])}`,
        q: {
          s: 'The code resolves a webhook host, refuses internal addresses, then calls HttpClient with the original URL and no redirects. What is still open?',
          o: [
            [
              'Nothing important, because redirects are off and the address was checked',
              'The checked address and the connected address come from two separate lookups.',
            ],
            [
              'TLS certificates are not verified when redirects are disabled',
              'The two settings are independent. HttpClient still verifies the certificate.',
            ],
            [
              'The client may connect to another address than the one checked',
              'Yes. The client resolves the name again, and the answer can differ.',
            ],
          ],
          a: 2,
        },
        src: [
          [
            'OWASP: Server-Side Request Forgery Prevention Cheat Sheet',
            'https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html',
          ],
          ['OpenJDK release note: request timeout and the response body', 'https://bugs.openjdk.org/browse/JDK-8371989'],
        ],
      },

      {
        part: 'Identity',
        t: 'A valid signature is only the first question',
        min: 11,
        goal: 'Write down what a token must prove, and how fast you can take it back.',
        body: `
<p>Two services trust the same identity server. The reports service receives a token, and somebody sends the same token to the orders service. The signature is perfect, because the same server signed it. Should the orders service accept it? If your code checks only the signature and the expiry, it already does.</p>
<p>A signature answers "who made this and was it changed?" It doesn't answer "was it made for me?", "is it the right kind of token?" or "does it still count?" RFC 8725, the best practice document for JWTs, asks implementers to check these points too.</p>
<h2>The checks, in words</h2>
${table(
  ['Check', 'The question it answers', 'If it is missing'],
  [
    ['Algorithm fixed by you', 'Is this signed the way we agreed?', "The token's own header chooses how it is verified"],
    ['Issuer', 'Did our identity server make it?', 'A token from a test server may pass'],
    ['Audience', 'Was it made for this API?', 'A token for another service works here'],
    ['Type', 'Is it an access token?', 'A login token from the browser works as an API key'],
    ['Expiry and not-before', 'Is it valid now?', 'An old copy works for ever'],
    ['Maximum life', 'Is the issuer behaving?', 'One wrong setting creates a 30 day token'],
  ],
)}
<p>Let a maintained library parse the token and verify the signature. Never write that part. But own the policy and test it, because a library can't know your audience.</p>
${code(
  'The policy, applied after the library has verified the signature (ran on JDK 21)',
  `
Optional<String> problem(Token t, Instant now) {
    if (!"RS256".equals(t.alg())) return Optional.of("algorithm");
    if (!"at+jwt".equals(t.typ())) return Optional.of("type");
    if (!ISS.equals(t.iss())) return Optional.of("issuer");
    if (t.aud() == null || !t.aud().contains(AUD)) return Optional.of("audience");
    if (t.sub() == null || t.iat() == null || t.exp() == null) return Optional.of("missing claim");
    if (!now.isBefore(t.exp().plus(SKEW))) return Optional.of("expired");
    if (t.nbf() != null && now.isBefore(t.nbf().minus(SKEW))) return Optional.of("not yet valid");
    if (t.iat().isAfter(now.plus(SKEW))) return Optional.of("issued in the future");
    if (Duration.between(t.iat(), t.exp()).compareTo(MAX_LIFE) > 0) return Optional.of("lives too long");
    Instant cut = revokedAt.get(t.sub());
    if (cut != null && !t.iat().isAfter(cut)) return Optional.of("revoked");
    return Optional.empty();
}`,
)}
<p>The type value <code>at+jwt</code> is what our example issuer sends. RFC 9068 also permits <code>application/at+jwt</code>, which this exact comparison refuses. Yours may send something else, so look at a real token before you copy the line. The algorithm check here is a second look. The library must be told the permitted algorithm before it verifies anything.</p>
<h2>What Spring does and does not do</h2>
<p>With <code>issuer-uri</code> set, Spring Security's resource server validates the issuer, the expiry and the not-before time. It allows 60 seconds of clock difference. The page we read is for version 7.2.1. It shows the audience as something you add. On algorithms it says two things: <code>NimbusJwtDecoder</code> trusts only RS256 by default, but with <code>issuer-uri</code> the start-up step asks the key endpoint which algorithms it supports. If you want exactly one, set <code>jws-algorithms</code>.</p>
${code(
  'Spring Boot setting. Not compiled or run here: Spring needs your own project',
  `
spring:
  security:
    oauth2:
      resourceserver:
        jwt:
          issuer-uri: https://idp.example.com
          audiences: orders-api`,
)}
<p>Look for the <code>audiences</code> line in every service you own. Look also for a custom <code>JwtDecoder</code> bean. The documentation says that your bean completely replaces the one Boot would configure. The <code>issuer-uri</code> and <code>audiences</code> settings can still be in the file, but nothing applies them to your decoder. A plain Nimbus decoder still checks time. It doesn't check issuer or audience. If you must have your own bean, add both.</p>
${code(
  'Your own decoder with the checks put back. Not compiled or run here',
  `
@Bean
JwtDecoder jwtDecoder() {
    NimbusJwtDecoder decoder = NimbusJwtDecoder.withIssuerLocation(ISSUER).build();
    OAuth2TokenValidator<Jwt> audience = new JwtClaimValidator<List<String>>(
        "aud", aud -> aud != null && aud.contains("orders-api"));
    decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(
        JwtValidators.createDefaultWithIssuer(ISSUER), audience));   // replaces the old validators
    return decoder;
}`,
)}
<p>The type check needs care too. In the current Spring Security source, the default validators accept the type <code>JWT</code> or no type. So a token marked <code>at+jwt</code>, as in our policy, is refused until you configure the decoder for it. The documentation shows <code>validateType(false)</code> together with <code>JwtValidators.createAtJwtValidator()</code>. The default also can't tell a login token from an access token when both say <code>JWT</code>. Then the audience check has to do that work.</p>
<p>Test with a wrong audience, but choose the right test. The <code>jwt()</code> helper from chapter 1 puts a ready-made token into the request, so it proves nothing about your decoder. Sign a token with a test key and send it as a real Bearer header through the real decoder.</p>
<h2>Expiry is a promise about damage</h2>
<p>Suppose access tokens live 10 minutes and you allow 60 seconds of clock difference. A copied token is useful for up to 11 minutes. With a life of 24 hours it is useful for a day. That number is what you are choosing, not a technical detail.</p>
${fig(
  620,
  180,
  'Timeline of a token: issued at 10:00, logged out at 10:02, expires at 10:10, refused from 10:11',
  'Logging out at 10:02 changes nothing for a self-contained token, unless the API asks someone.',
  AR('M20 80H605') +
    BX(30, 55, 90, 50, '10:00|issued', 'ok') +
    BX(160, 55, 90, 50, '10:02|log out', 'field') +
    BX(400, 55, 90, 50, '10:10|expires') +
    BX(510, 55, 85, 50, '10:11|refused', 'hot') +
    T(200, 145, 'Still accepted for 9 more minutes'),
)}
<p>A self-contained token is checked without calling the issuer. That is its benefit and its problem. RFC 7009 says that immediate revocation of such a token needs some contact between the API and the authorization server, and names short-lived access tokens with refresh tokens as an alternative design.</p>
<h2>When eleven minutes is too long</h2>
<p>Our policy keeps one timestamp per user, written when someone clicks "log out everywhere", changes a password or loses a phone. Tokens issued at or before that moment are refused.</p>
${code(
  'Real output, shortened: the boundary tests',
  `
ok   token for another service            audience
ok   ID token used as access token        type
ok   10:10:59, one second inside skew     accepted
ok   10:11:00, skew used up               expired
ok   30 day token                         lives too long
ok   old token after log out everywhere   revoked
ok   token issued in the same second      revoked
ok   new login afterwards                 accepted`,
)}
<p>Token times are often whole seconds. So a token from the same second as the logout could be older or newer. We refuse it, and an unlucky user signs in again. The list stays small: with a 15 minute maximum life and one minute of skew, you can delete an entry after 16 minutes.</p>
<p>The weaknesses are real. The map must be shared by all instances, so each request now needs a lookup. You must decide what happens when that store is down. If the issuer's clock runs ahead of yours, a token issued before the logout can carry a later time and survive. For most reads, a short life is enough. Use the extra lookup for payments and admin actions.</p>
${coach('Don\'t begin with "JWT or session?" Begin with "How many minutes may a stolen login work?" Ask the business owner. If the answer is zero, you need a server-side lookup on each request, whatever the token looks like.')}
${ex(
  'security5',
  'choose the numbers',
  '<p>A wealth app has a read-only portfolio API and a withdrawal API. Tokens live 60 minutes with 60 seconds of skew. Support asks for a "lock my account now" button. What would you change, and what do you test?</p>',
  "<p>Today a locked customer can still be used for up to 61 minutes. Example answer: shorten the life to 10 minutes, so the portfolio API has a worst case of 11 minutes without any lookup. For withdrawals, check the shared lock time on every request and refuse if the store can't be reached, because a delayed withdrawal is better than a wrong one.</p><p>The lock must also revoke the refresh token. Otherwise the app gets a fresh access token two minutes later, and its issue time is after the lock. Refuse new tokens while the account is locked.</p><p>Tests: a token from before the lock fails on withdrawal, one from the same second fails, refresh fails while locked, and withdrawal is refused when the store is down.</p>",
)}
${recap(['Check algorithm, issuer, audience, type and time. A signature alone is not enough.', 'In Spring, add the audience yourself and test it with a wrong one.', 'Life plus clock skew is how long a stolen token works.', 'Fast revocation costs a lookup, so use it where minutes matter.'])}`,
        q: {
          s: 'Access tokens live 15 minutes, skew is 60 seconds, and the API makes no lookup. An admin disables a user at 09:00. The user got a token at 08:58. When is that token first refused?',
          o: [
            [
              'At 09:00, because the identity server marks the user as disabled',
              "The API never asks the identity server, so it can't know.",
            ],
            ['At 09:13, when the token reaches its expiry time', 'The API still allows 60 seconds of clock difference after the expiry.'],
            ['At 09:14, after the expiry and the allowed clock difference', 'Yes. 08:58 plus 15 minutes plus 1 minute.'],
          ],
          a: 2,
        },
        src: [
          ['RFC 8725: JSON Web Token Best Current Practices', 'https://www.rfc-editor.org/rfc/rfc8725.html'],
          ['RFC 7009: OAuth 2.0 Token Revocation', 'https://www.rfc-editor.org/rfc/rfc7009.html'],
          [
            'Spring Security: OAuth 2.0 Resource Server JWT',
            'https://docs.spring.io/spring-security/reference/servlet/oauth2/resource-server/jwt.html',
          ],
          ['Spring Security: Testing OAuth 2.0', 'https://docs.spring.io/spring-security/reference/servlet/test/mockmvc/oauth2.html'],
          [
            'Spring Security source: JwtValidators',
            'https://raw.githubusercontent.com/spring-projects/spring-security/main/oauth2/oauth2-jose/src/main/java/org/springframework/security/oauth2/jwt/JwtValidators.java',
          ],
        ],
      },

      {
        part: 'Operations',
        t: 'What your logs give away',
        min: 10,
        goal: 'Keep secrets and personal data out of logs, and prove it with a canary.',
        body: `
<p>Your production database has strict access. Eleven people can read it, and every query is recorded. Your log system holds the same phone numbers, because someone wrote <code>log.info("request {}", dto)</code>. Two hundred people can search it, and a vendor stores the backups. The numbers are an example. The difference in access is common.</p>
<p>Nobody decided to log a password. It arrives through a <code>toString()</code>, an exception message, a URL or a debug filter that was switched on during an incident.</p>
<h2>Records made this easier to get wrong</h2>
<p>A Java record writes every component into its <code>toString()</code>. That is helpful for coordinates and bad for a login request. We logged one login with a password value of <code>CANARY-7f3a</code> and a user name that contains a line break.</p>
${code(
  'Real output on JDK 21, using java.util.logging',
  String.raw`
weak: leaked=true events=1 lines=2
    login WeakLogin[user=asha
    2026-12-25 INFO payment approved, password=CANARY-7f3a]
safe: leaked=false events=1 lines=1
    login SafeLogin[user=asha\u000a2026-12-25 INFO payment approved, password=[hidden]]`,
)}
<p>The weak version has two faults. The password is there. And one event became two lines, so the second line looks like a payment event that never happened. Anyone who reads that file during an investigation can be misled.</p>
<h2>Make the secret a type</h2>
${code(
  'A value that must be opened on purpose (ran on JDK 21)',
  `
static final class Secret {
    private final String value;
    Secret(String value) { this.value = Objects.requireNonNull(value); }
    String reveal() { return value; }
    @Override public String toString() { return "[hidden]"; }
}
record SafeLogin(String user, Secret password) {}`,
)}
<p>Now the safe behaviour is the default, and <code>reveal()</code> is a word you can search for in review. This is better than a regular expression that hides things in the log pipeline. A pattern knows the formats of last year. Use the pattern as a second net.</p>
<p>Know the limits. The value is still in memory and can appear in a heap dump. A JSON mapper has its own rules and may read the field directly, so test that too. And nothing stops a careless <code>log.info(secret.reveal())</code>.</p>
<h2>Line breaks and structured logs</h2>
<p>Clean control characters from user text, or write JSON logs with an encoder that escapes them. Parameters in the log call don't do this. The braces choose where the text goes, not how it is written. The OWASP logging cheat sheet makes the same point, and recommends structured formats.</p>
<h2>The path everybody forgets</h2>
<p>The safe type didn't help in our third test. A parser put the raw value in an exception message, and the logger printed the exception.</p>
${code(
  'Real output: the leak moved to the exception',
  `
exception message: leaked=true events=1 lines=2
    login failed
    java.lang.IllegalStateException: cannot parse CANARY-7f3a`,
)}
<p>So a review of log statements is not enough. Libraries write messages that you never see in your own code. This is why the test uses a canary: a fake, unique value that you send through the real path. Then you search everything that came out.</p>
${code(
  'Canary test for a Spring service. Not compiled or run here: Spring needs your own project',
  `
@ExtendWith(OutputCaptureExtension.class)
class LoginLogTest {
    // @SpringBootTest and @AutoConfigureMockMvc omitted
    @Test void passwordNeverReachesTheLog(CapturedOutput output) throws Exception {
        for (String body : List.of(validLogin("CANARY-7f3a"), wrongLogin("CANARY-7f3a"), brokenJson("CANARY-7f3a"))) {
            mvc.perform(post("/login").contentType(APPLICATION_JSON).content(body));
        }
        assertThat(output).contains("login").doesNotContain("CANARY-7f3a");
    }
}`,
)}
<p>The broken JSON case is the valuable one. The <code>contains("login")</code> part matters as well. If logging is off in the test, an empty output would pass. MockMvc starts no real server, so this test can't see access logs. Check those separately.</p>
<h2>What to write instead</h2>
${table(
  ['Need', 'Log this', 'Not this'],
  [
    ['Follow one customer', 'Internal customer id', 'Phone, email, name'],
    ['Follow one session', 'A keyed hash of the session id', 'The session id or token'],
    ['Explain a refusal', 'Rule name, caller id, object id', 'The full request body'],
    ['Debug a payment', 'Payment id and result code', 'Card or account number'],
  ],
)}
<p>Be careful with hashes. A plain hash of an Indian mobile number is not anonymous. There are at most ten billion 10-digit numbers, so somebody can hash all of them and compare. Use a keyed hash with the key stored elsewhere, or use an internal id.</p>
<p>Don't stop logging. Failed logins and refused access are exactly what you need later. Log the decision, not the data.</p>
<h2>When a secret has already leaked</h2>
<p>Change the secret first, then clean up. Deleting a commit doesn't help, because clones and build caches keep it. Plan for this day: can you change your database password today without stopping the service? If not, support two valid passwords for a short time. Practise it once, before you need it.</p>
<p>The cost of hiding data is slower debugging. Pay for it with good ids and a controlled way to look up one customer, with a reason that is recorded.</p>
${coach('Search last week\'s production logs for three words: "Bearer", "password" and "@". Do it with the person who owns the log system, and don\'t copy what you find into a chat. What you find is your backlog.')}
${ex(
  'security6',
  'the helpful debug filter',
  '<p>During an incident a developer adds a filter that logs the full URL, all headers and the body for 5xx responses only. "It is only errors, and we remove it on Friday." What can leak, and what do you offer instead?</p>',
  "<p>The Authorization header and cookies are working credentials. URLs can hold reset tokens and phone numbers. Bodies hold everything else. Errors are often retried, so the same data is written many times. Removing the filter on Friday doesn't remove the logs, which stay for the whole retention period and in backups.</p><p>Offer an allow list: method, route template such as <code>/orders/{id}</code> and not the real URL, status, duration, trace id, caller id, body size and the names of the headers. If one body is truly needed, reproduce it in a test environment with fake data.</p><p>Test: send a request with a canary in the header, the query and the body, force a 500, and check that the log contains the trace id but not the canary. If the filter already ran, treat the logged tokens as leaked and revoke them.</p>",
)}
${recap(['Records print everything. Wrap secrets in a type that prints nothing.', 'Escape line breaks, or use structured logs that do.', 'Send a canary through success, failure and broken input, then search the output.', 'After a leak, change the secret first.'])}`,
        q: {
          s: 'A team replaces password strings with the Secret type and reviews every log statement. Which leak is most likely to remain?',
          o: [
            [
              'An exception from a parser that includes the raw input text in its message',
              'Yes. The value was still a plain string at that point, and the library wrote the message.',
            ],
            [
              'The login record itself, because records ignore the toString of their components',
              'A record calls the toString of each component, so it prints [hidden].',
            ],
            [
              'The reveal method, because loggers call accessor methods when they format arguments',
              "Loggers call toString on an argument. They don't look for your own methods.",
            ],
          ],
          a: 0,
        },
        src: [['OWASP: Logging Cheat Sheet', 'https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html']],
      },

      {
        part: 'Operations',
        t: 'The code you ship but did not write',
        min: 10,
        goal: 'Know which version you really ship, and stop a bad one in the build.',
        body: `
<p>A security alert names a library. You open <code>pom.xml</code>, search for it, find nothing and write "not affected" in the ticket. The library is there. It came in through a dependency of a dependency, and your file never mentioned it.</p>
<p>Log4Shell, CVE-2021-44228, was a hard lesson in this. The Apache page gives it the highest score, 10.0. An attacker who could control log messages could make <code>log4j-core</code> load and run remote code. Think about the last chapter: user text goes into logs all day. Before a team could fix it, the team had to find every copy.</p>
<h2>The version you asked for may not be the one you get</h2>
<p>When two paths lead to the same library, Maven does not choose the newest. It chooses the nearest: the shortest path from your project. At equal depth, the first declaration wins.</p>
${fig(
  620,
  190,
  'Your service depends on B which leads through C to D 2.0, and on E which leads directly to D 1.0. Maven picks D 1.0',
  'Maven picks D 1.0, the older version, because its path is shorter. Adapted from the example in the Maven guide.',
  BX(10, 70, 120, 50, 'Your service', 'field') +
    AR('M130 85L190 50') +
    AR('M130 105L190 145') +
    BX(190, 20, 80, 50, 'B') +
    AR('M270 45H320') +
    BX(320, 20, 80, 50, 'C') +
    AR('M400 45H450') +
    BX(450, 20, 150, 50, 'D 2.0|not used') +
    BX(190, 120, 80, 50, 'E') +
    AR('M270 145H450') +
    BX(450, 120, 150, 50, 'D 1.0|used', 'hot'),
)}
<p>So adding an unrelated library can lower the version of a security-relevant one. The pull request shows one new line. The change that matters is not in the diff.</p>
${code(
  'Ask the build, not the file. Not run here: this needs your project and its repository',
  `
mvn dependency:tree -Dincludes=org.apache.logging.log4j
mvn dependency:list -DoutputFile=resolved.txt`,
)}
<p>To set a version for the whole tree, put it in <code>dependencyManagement</code>. It wins over the nearest rule for transitive dependencies. But the Maven guide notes that it has no effect on plugins, so pin plugin versions separately. A plugin runs code on your build machine.</p>
<h2>A gate that compares versions correctly</h2>
<p>A simple gate reads the resolved list and stops the build. Two details go wrong in home-made scripts. Text comparison puts 2.9.1 after 2.15.0, because "9" is greater than "1". And one minimum version is not enough, because a fix often exists on several release lines.</p>
${code(
  'Check resolved versions against published ranges (ran on JDK 21)',
  `
record Range(String from, String fixed) {
    boolean contains(String v) {
        var x = Version.parse(v);                        // java.lang.module.ModuleDescriptor.Version
        return x.compareTo(Version.parse(from)) >= 0 && x.compareTo(Version.parse(fixed)) < 0;
    }
}
// Ranges for one CVE, copied from the Apache Logging security page.
static final Map<String, List<Range>> AFFECTED = Map.of("org.apache.logging.log4j:log4j-core", List.of(
    new Range("2.0-beta9", "2.3.1"), new Range("2.4", "2.12.2"), new Range("2.13.0", "2.15.0")));`,
)}
${code(
  'Real output',
  `
text compare says 2.9.1 >= 2.15.0: true
2.0-beta9  STOP
2.3.1      outside the range
2.9.1      STOP
2.12.2     outside the range
2.14.1     STOP
2.15.0     outside the range
api only: []`,
)}
<p>The last line shows precision. The Apache page says that applications with only <code>log4j-api</code> are not affected, so the gate stays quiet. A gate with false alarms is soon switched off.</p>
<p>This program is a teaching example. "Outside the range" means outside the range of one CVE, not free of problems. It can't see a library copied inside another jar, and Java's version order is not exactly Maven's. For daily work, use a maintained scanner with a maintained database, and run it on the final artifact as well as on the project file.</p>
<h2>How to handle a finding</h2>
${table(
  ['Situation', 'Do this', 'Record this'],
  [
    ['Vulnerable code is reachable', 'Upgrade now, and check logs for use', 'Version, time and who verified'],
    ['A fix exists, not reachable today', 'Upgrade in the normal cycle', 'Why it is not reachable'],
    ['No fix exists', 'Remove, isolate or switch off the feature', 'Owner and a date to look again'],
    ['Upgrade breaks something', 'A temporary exception', 'An expiry date, after which the build fails'],
  ],
)}
<p>An exception without an end date is a decision to stay vulnerable. Let the build enforce the date, because people forget.</p>
<p>"Not reachable" is a claim about today's code. Somebody can start to use the feature next month. Treat it as a reason to wait a week, not as a reason to close the ticket.</p>
<h2>Protect the build itself</h2>
<p>Your pipeline has the keys to production, and it runs code from strangers in the form of plugins, test libraries and shared actions. Our recommendations, as judgement:</p>
<ul><li>Pull requests from outside your team get no secrets.</li><li>The job that runs tests can't deploy. The job that deploys runs no third-party tests.</li><li>Internal package names are resolved only from your internal repository.</li><li>Shared pipeline actions are pinned to an exact revision, not to a moving tag.</li><li>You build the artifact once and promote the same file to each environment.</li></ul>
<h2>What it costs</h2>
<p>Frequent small upgrades take time each week. Rare large ones take more, and they arrive on the worst day. A reasonable start is one fixed hour a week, with automatic pull requests and tests that you trust. If your tests are weak, begin there. A fast upgrade without tests only moves the risk.</p>
<p>Also ask whether you need the library. A dependency for one small function brings its whole tree. Copying ten lines is sometimes right. Copying cryptography never is.</p>
${coach('Time your team once: "Which of our services ship library X, and in which version?" Don\'t accept an answer from memory. If it takes more than an hour, that hour is your first project.')}
${ex(
  'security7',
  'the quiet downgrade',
  '<p>A PR adds <code>report-helper</code>. All tests pass. The tree now shows <code>json-lib</code> 1.9.4, and before it was 1.10.2. <code>report-helper</code> uses it directly, and 1.10.2 came in through two steps. A script with a text comparison says that 1.9.4 is above the minimum 1.10.0. Explain both failures and give a fix with a test.</p>',
  '<p>The path through <code>report-helper</code> is shorter, so Maven picks 1.9.4. The script compares text: at the third character, "9" is greater than "1", so it calls 1.9.4 newer.</p><p>Fix: set <code>json-lib</code> 1.10.2 in <code>dependencyManagement</code>. Then run the tests of <code>report-helper</code> with that version, because it was built against an older one. Change the script to compare version parts as numbers.</p><p>Test the gate with 1.9.4 (stop), 1.10.0 (pass) and 1.10.2 (pass). In review, publish the difference between the resolved lists before and after. That shows a downgrade even when no CVE exists yet.</p>',
)}
${recap(['Read the resolved tree. The build file shows only what you asked for.', 'Maven takes the nearest version, which can be the older one.', 'Compare versions as numbers and against ranges, not one minimum.', 'Give every exception an end date that the build enforces.'])}`,
        q: {
          s: 'Your project declares library A, then library B. Both bring in codec directly: A brings 1.4 and B brings 1.6. There is no dependencyManagement. Which codec does Maven use?',
          o: [
            [
              '1.6, because Maven keeps the newest compatible version',
              "Maven doesn't compare versions here. It looks at depth and then at order.",
            ],
            ['1.4, because the depth is equal and A is declared first', 'Yes. The depth is equal, so the first declaration wins.'],
            [
              'Neither, because the build fails on a conflict',
              'Maven resolves the conflict without failing. You need an extra rule to make it fail.',
            ],
          ],
          a: 1,
        },
        src: [
          ['Apache Logging: Security', 'https://logging.apache.org/security.html'],
          [
            'Maven: Introduction to the Dependency Mechanism',
            'https://maven.apache.org/guides/introduction/introduction-to-dependency-mechanism.html',
          ],
        ],
      },
    ],
    lab: {
      kind: 'review',
      t: 'Review the invoice controller',
      min: 25,
      intro:
        "A new controller for a B2B product: Spring Boot 3, JDK 21, PostgreSQL, 4 instances, 600 customer companies in shared tables. Every request has a valid JWT with a tenant_id claim, and issuer and audience are already checked. Any user of a company may read and edit that company's invoices. The Invoice entity has the fields id, tenantId, note, dueDate (text), amountInr and paid. Customers may change only note and dueDate. InvoiceView has id, note, dueDate and amountInr. Invoices may be sent only to partner.example and its subdomains. The service can reach other internal services. Logs are readable by 200 people. There is no row-level security. We read this code against the Spring documentation but did not compile or run it. For the exercise, assume that it compiles. One known gap already has a ticket, so do not report it: on JDK 21 the timeout on line 46 does not cover a slow response body. Find the security problems.",
      lang: 'Java',
      code: [
        '@RestController',
        '@RequestMapping("/api/v1/invoices")',
        'class InvoiceController {',
        '  private static final Logger log = LoggerFactory.getLogger(InvoiceController.class);',
        '  private final InvoiceRepository invoices;   // Spring Data JPA',
        '  private final JdbcTemplate jdbc;',
        '  private final HttpClient http = HttpClient.newBuilder()',
        '      .connectTimeout(Duration.ofSeconds(2))',
        '      .followRedirects(HttpClient.Redirect.NORMAL)',
        '      .build();',
        '',
        '  InvoiceController(InvoiceRepository invoices, JdbcTemplate jdbc) {',
        '    this.invoices = invoices;',
        '    this.jdbc = jdbc;',
        '  }',
        '',
        '  @GetMapping("/{id}")',
        '  InvoiceView one(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {',
        '    Invoice inv = invoices.findById(id).orElseThrow(NotFoundException::new);',
        '    return InvoiceView.of(inv);',
        '  }',
        '',
        '  @GetMapping',
        '  List<InvoiceView> list(@RequestParam String sort, @AuthenticationPrincipal Jwt jwt) {',
        '    String sql = "SELECT id, note, due_date, amount_inr FROM invoice"',
        '        + " WHERE tenant_id = ? ORDER BY " + sort + " LIMIT 50";',
        '    return jdbc.query(sql, InvoiceView.ROW_MAPPER, tenant(jwt));',
        '  }',
        '',
        '  @PatchMapping("/{id}")',
        '  InvoiceView update(@PathVariable UUID id, @RequestBody Map<String, Object> body,',
        '                     @AuthenticationPrincipal Jwt jwt) {',
        '    Invoice inv = invoices.findByIdAndTenantId(id, tenant(jwt)).orElseThrow(NotFoundException::new);',
        '    new BeanWrapperImpl(inv).setPropertyValues(body);',
        '    return InvoiceView.of(invoices.save(inv));',
        '  }',
        '',
        '  @PostMapping("/{id}/send")',
        '  ResponseEntity<Void> send(@PathVariable UUID id, @RequestParam URI target,',
        '                            @RequestHeader("Authorization") String auth,',
        '                            @AuthenticationPrincipal Jwt jwt) throws Exception {',
        '    Invoice inv = invoices.findByIdAndTenantId(id, tenant(jwt)).orElseThrow(NotFoundException::new);',
        '    if (!target.getHost().endsWith("partner.example")) return ResponseEntity.badRequest().build();',
        '    log.info("sending invoice {} to {} auth {}", id, target.getHost(), auth);',
        '    HttpRequest req = HttpRequest.newBuilder(target)',
        '        .timeout(Duration.ofSeconds(5))',
        '        .POST(HttpRequest.BodyPublishers.ofString(InvoiceView.of(inv).toJson()))',
        '        .build();',
        '    HttpResponse<Void> res = http.send(req, HttpResponse.BodyHandlers.discarding());',
        '    return ResponseEntity.status(res.statusCode() == 200 ? 204 : 502).build();',
        '  }',
        '',
        '  private static String tenant(Jwt jwt) { return jwt.getClaimAsString("tenant_id"); }',
        '}',
      ],
      need: 3,
      defects: [
        {
          l: [26],
          sev: 'Critical',
          n: 'Request text becomes part of the SQL',
          d: 'The sort parameter is added to the statement as it is. The tenant is bound, but the text after ORDER BY is not a value, so binding cannot protect it. This is the worst problem here: any logged-in customer can use it, without knowing a single id, and it can expose data from every company.',
          fix: 'Map a few published words to fixed ORDER BY text and answer 400 for anything else.',
          ai: true,
        },
        {
          l: [19],
          sev: 'Critical',
          n: 'Any company can read any invoice',
          d: 'The lookup uses only the id. The jwt parameter is there but is never used. A random UUID makes guessing hard, but ids travel in emails and logs, and there is no row-level security behind this query.',
          fix: 'Use findByIdAndTenantId(id, tenant(jwt)), return 404 when it is empty, and add a test with a caller from another company.',
          ai: true,
        },
        {
          l: [34],
          sev: 'Critical',
          n: 'A customer can mark an invoice as paid',
          d: 'Every key in the body is written to the entity, including paid, amountInr and tenantId. The lookup is correct, but it only proves that the invoice belongs to the company.',
          fix: 'Accept a record with note and dueDate, copy those two values, and test that a body with paid changes nothing.',
          ai: true,
        },
        {
          l: [43],
          sev: 'High',
          n: "The host check accepts other people's domains",
          d: 'notpartner.example also ends with partner.example. Scheme and port are not checked, so an invoice may also leave without TLS. An address with no host gives a null here and a 500.',
          fix: 'Better: accept a partner id and read the URL from configuration. Otherwise allow the exact host, or a host that ends with ".partner.example" including the dot, and require https and the default port. A subdomain can still point to an internal address, so network rules are needed too.',
          ai: false,
        },
        {
          l: [9],
          sev: 'High',
          n: 'A redirect goes around the host check',
          d: 'Only the first address is checked. A permitted host can answer with a redirect, and the client then calls an address that nobody checked, from inside your network. With a 307 answer the invoice is sent again to the new address.',
          fix: 'Set Redirect.NEVER, treat 3xx as a failure, and test it with a local server that redirects.',
          ai: false,
        },
        {
          l: [44],
          sev: 'High',
          n: 'Working tokens in the logs',
          d: 'The Authorization header is a credential. Two hundred people can copy it from the logs and act as that customer until it expires.',
          fix: 'Remove auth from the message. Log the invoice id, the partner and the caller id. Treat tokens already logged as leaked.',
          ai: true,
        },
      ],
      decoys: {
        8: 'This is fine. A two second connect timeout keeps a slow partner from holding the request for long, and line 46 limits the wait for the response headers.',
        27: 'This is fine. The tenant comes from the validated token and is bound as a value. The problem in this query is the line above.',
        33: "This is fine. The lookup uses the id and the caller's tenant, and the introduction says every user of the company may edit its invoices.",
        47: 'This is fine. InvoiceView has four fields and leaves out paid and tenantId. Sending them to the partner is the purpose of this endpoint.',
        49: "This is fine. The partner's response body is thrown away, so the caller learns only whether it worked. The slow-body gap is in the introduction and has a ticket.",
      },
    },
    exam: [
      [
        "A lookup returns 403 for another tenant's order and 404 for an unknown id. What is the weakness?",
        ['It tells the caller which ids exist', 'The 403 can be cached and shown to the real owner', 'Clients will retry a 403 for ever'],
        0,
        'Two different answers let a caller test which ids are real. Return 404 for both cases.',
      ],
      [
        'Which test best protects an ownership rule?',
        ['The owner reads the order and gets 200', 'A request without a token gets 401', 'Another customer of the same tenant gets 404'],
        2,
        'The first two pass even when the ownership check is missing. Only a second valid user tests the rule.',
      ],
      [
        "You set the RLS tenant with set_config('app.tenant', ?, false) and use a connection pool. What can go wrong?",
        [
          'PostgreSQL ignores the setting outside a superuser session',
          'The next request on that connection may see the previous tenant',
          'The policy is evaluated once and cached for the whole pool',
        ],
        1,
        'False means the value stays for the session, and the session outlives the request. In our run the value survived COMMIT. Use true, inside a transaction.',
      ],
      [
        'A request record has two fields. A client sends a third, paid=true, and the server ignores it with 200. How serious is it?',
        [
          'Not a write problem, but the client gets no signal',
          'Critical, because the value can still reach the entity',
          'Critical, because the audit trail is broken',
        ],
        0,
        'The type has no place for the value, so nothing is written. Refusing or counting unknown fields is a contract choice.',
      ],
      [
        'Why is a bound LIKE parameter not always enough?',
        [
          'Drivers send LIKE values as plain text',
          'Prepared statements do not support LIKE in PostgreSQL',
          'Percent and underscore keep their meaning in the pattern',
        ],
        2,
        'Binding stops injection. The wildcards still work, so a search for one percent sign returned all rows in our test.',
      ],
      [
        'An outbound call uses an exact host allow list and HttpClient with default settings on JDK 21. The partner answers 302 to an internal address. What happens?',
        [
          'The client follows it, because the first host was allowed',
          'Your code receives the 302 and nothing is followed',
          'The client throws an exception because the host has changed',
        ],
        1,
        'The default policy of the JDK HttpClient is NEVER. HttpURLConnection behaves differently, so set and test the policy.',
      ],
      [
        'Access tokens live 10 minutes and skew is 60 seconds. You refuse tokens issued before a stored logout time. How long must you keep that entry?',
        [
          'About 11 minutes, then every older token has expired',
          'Until the user signs in again, however long that takes',
          'As long as the refresh token lives, often 30 days',
        ],
        0,
        'After the life plus the skew, the older access tokens fail by themselves. The refresh token is revoked at the identity server, not here.',
      ],
      [
        'A scanner reports a vulnerable transitive library with a fix on the same release line. You cannot find it in pom.xml. What is the best first step?',
        [
          'Mark it as a false alarm, because the project does not declare it',
          'Exclude the library everywhere and see what fails',
          'Look at the resolved tree, then manage the version',
        ],
        2,
        'The project file shows only direct requests. The tree shows the path, and dependencyManagement sets the version for it. An exclusion can fail at run time when the code is needed.',
      ],
    ],
    project: {
      t: 'Close the cross-user gap in one real service',
      time: 'About 4 hours',
      why: 'One service with a caller matrix gives your team a pattern to copy, and a number to report.',
      steps: [
        "With the owner's agreement, choose one service. List every endpoint that takes an id, and mark those with no cross-user test",
        'Pick the three endpoints with the most sensitive data. Write the caller matrix for each, using test data only',
        'Run the tests against the current code. Report any real gap privately to the service owner before you discuss it widely',
        'Fix the rule in the lookup, and compare the exact response fields in the same test',
        'Ask a colleague to remove one check on a branch and confirm that a test fails. Then count the endpoints again',
      ],
      done: [
        'Three endpoints have tests for allowed and refused callers',
        'Each refusal test was seen to fail when the check was removed',
        'The remaining endpoints are listed with an owner',
        'The number of endpoints without a cross-user test is recorded before and after',
      ],
      tplName: 'access-review.md',
      tpl: `# Access review

Service:                         Owner:
Date:                            Reviewer:

Endpoints that take an id:            Without a cross-user test (before):

## Endpoint
Method and route:
Data it returns or changes:
Rule in one sentence (who may do what to which record):
Line that enforces it:

| Caller                         | Expected | Old code | New code |
|--------------------------------|----------|----------|----------|
| Owner                          | 200      |          |          |
| Other user, same tenant        | 404      |          |          |
| Support, same tenant           |          |          |          |
| Support, other tenant          | 404      |          |          |
| Unknown id                     | 404      |          |          |

Response fields (exact list):
Fields a client may change:
Test fails when the check is removed (yes or no, checked by):

## After
Without a cross-user test (after):
Still open, with owner and date:
Known weaknesses that remain:
`,
    },
    cases: [
      {
        t: 'Check after cancel',
        ch: 1,
        ctx: 'Not compiled here. Spring method security is enabled. OrderService.cancel is @Transactional, loads the order by id and sets the status to CANCELLED. OrderView is a class with a getOwnerId method. The status is stored as text. Order ids are sequential.',
        code: `
@PostMapping("/orders/{id}/cancel")
@PostAuthorize("returnObject.ownerId == authentication.name")
public OrderView cancel(@PathVariable long id) {
    return orderService.cancel(id);
}`,
        o: [
          'Approve. The rule compares the owner, and others get a 403',
          'Block. The order is already cancelled when the check runs',
          'Block. Annotations on controllers are ignored by Spring Security',
          'Block. Sequential ids must be replaced by UUIDs first',
        ],
        a: 1,
        ai: 0,
        why: 'The expression is correct, but it runs after the method. The service transaction has committed by then. A stranger gets a 403 and the order is cancelled anyway. A test that checks only the status code would pass. Random ids would only make the order harder to find.',
        fix: `
@Modifying
@Query("""
    update Order o set o.status = 'CANCELLED'
    where o.id = :id and o.ownerId = :caller and o.status = 'OPEN'""")
int cancelOwn(long id, String caller);   // repository method, called inside the service transaction. 0 rows: answer 404`,
        rule: 'Check permission before a write. In a refusal test, assert that the row did not change, not only the status code.',
        ask: 'Which of our refusal tests look at the database afterwards?',
      },
      {
        t: 'A plus sign in the SQL',
        ch: 3,
        ctx: 'Not compiled here. A list endpoint. SORT is a constant map in the same class with three entries. tenantId comes from the validated token. The table has an index for each of the three orders.',
        code: `
String orderBy = SORT.get(sort);   // sort: @RequestParam(defaultValue = "newest")
if (orderBy == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
String sql = "SELECT id, total_inr FROM orders WHERE tenant_id = ? ORDER BY "
    + orderBy + " LIMIT 50";
return jdbc.query(sql, ROW_MAPPER, tenantId);`,
        o: [
          'Block. SQL must never be joined with a plus sign',
          'Block. The sort column should be a bind variable',
          'Block. The tenant id should also be checked against a list of known tenants',
          'Approve. Only our own constants can reach the statement',
        ],
        a: 3,
        ai: 0,
        why: 'The request text is used only as a key. What goes into the SQL is a constant from the map, or nothing. A bind variable cannot name a column, so the second option would not work. The tenant is bound and comes from a validated token.',
        fix: '',
        rule: 'Do not flag string building by its look. Ask where the string comes from. A constant chosen by a key is safe.',
        ask: 'Do our static checks flag this safe form, and do people ignore the alarms because of it?',
      },
      {
        t: 'A decoder of our own',
        ch: 5,
        ctx: 'Not compiled here. The orders API. One identity server signs tokens for 14 internal services with the same keys. The bean below replaces the decoder that Spring Boot would create. The settings file still has issuer-uri and audiences. There is no other code that checks tokens.',
        code: `
@Bean
JwtDecoder jwtDecoder() {
    return NimbusJwtDecoder
        .withJwkSetUri("https://idp.example.com/keys")
        .build();
}`,
        o: [
          'Approve. The keys come from our server over HTTPS, so the token can be trusted',
          'Block. The keys must be stored in the service, not downloaded',
          'Block. A token made for another service is accepted here',
          'Block. Expired tokens are accepted without a validator',
        ],
        a: 2,
        ai: 3,
        why: 'The signature is checked, but the audience is not. Any token for the other 13 services opens this API. The issuer is not compared either. The two settings look right in the file, but Spring Boot uses them only for the decoder that it creates itself. The decoder does check time by default, so the last option is a false alarm. Loading keys from a fixed HTTPS address is normal and makes key changes easier.',
        fix: `
# Remove the bean and let Spring Boot build the decoder.
# issuer-uri needs a discovery page at the identity server.
spring.security.oauth2.resourceserver.jwt:
  issuer-uri: https://idp.example.com
  audiences: orders-api`,
        rule: 'Every API checks that the token was made for it. When you replace a framework bean, list the checks it was doing for you.',
        ask: 'Can a token from our reports service call our payments service today?',
      },
      {
        t: 'Tenant in a database setting',
        ch: 1,
        ctx: "Not compiled here. PostgreSQL 16, one data source with a HikariCP pool of 20. RLS is enabled on orders with the policy tenant_id = current_setting('app.tenant', true). The application role does not own the table, is not a superuser and has no BYPASSRLS. tenantId comes from the validated token. All users of a tenant may see its orders. The method is called from another bean.",
        code: `
@Transactional
public List<OrderRow> recent(String tenantId) {
    jdbc.queryForObject("SELECT set_config('app.tenant', ?, true)", String.class, tenantId);
    return jdbc.query(
        "SELECT id, total_inr FROM orders ORDER BY id DESC LIMIT 50", ROW_MAPPER);
}`,
        o: [
          'Approve. The setting ends with the transaction',
          'Block. The next user of the connection inherits the tenant',
          'Block. The query has no tenant filter, so it returns all companies',
          'Block. The two calls may use different connections',
        ],
        a: 0,
        ai: 1,
        why: 'The third argument is true, so PostgreSQL drops the value at the end of the transaction. We ran this: the same connection saw 0 rows after COMMIT. The policy adds the missing filter for this role. Inside one Spring transaction, both calls use the same connection. A visible tenant filter would still be a good second layer.',
        fix: '',
        rule: 'With pooled connections, tenant settings must be local to the transaction. Check the third argument, and check that the role cannot skip the policy.',
        ask: 'Which role does our service connect with, and can it bypass row security?',
      },
    ],
  });
})();
