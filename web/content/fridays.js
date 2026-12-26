/* Four Friday sessions built on published incident reports. The company stays hidden until the reveal.
   a = best option, or -1 where every option has a real case. Code is reconstructed for discussion. */
const FRIDAYS = [
  {
    d: '8 January',
    t: 'The check that waited two weeks',
    who: 'Google Cloud, 12 June 2025',
    src: 'https://status.cloud.google.com/incidents/ow5i3PPK96RduMcb1SsW',
    s: 'Your service checks quota rules for every API call, in every region. This PR adds a new kind of rule. The rollout goes region by region and looks clean. Nobody has used the new kind of rule yet, so the new code has never run. Rules are copied to all regions within seconds. There is an emergency switch to turn the check off.',
    code: `
for (QuotaRule rule : policy.getExtraRules()) {
    if (usage.of(rule.getMetric()) > rule.getLimit()) {
        return deny(request);
    }
}`,
    q: 'You may insist on one thing before you approve. Which?',
    o: [
      'A feature flag, switched off by default',
      'A slower rollout, one region a day',
      'A load test of the new check',
      'An alert when denials go up',
    ],
    a: 0,
    r: [
      'Two weeks later someone saved a rule with blank fields. It reached every region within seconds. The new code hit a null and crashed everywhere at once.',
      'Engineers found the cause within 10 minutes. The emergency switch was fully rolled out within 40. In the largest region, all the restarting tasks then overloaded a database, and recovery took up to about 2 hours 40 minutes.',
      'The slow rollout gave false comfort, because the new code never ran during it. The report itself says a flag would have caught this in staging.',
    ],
    twist: 'A slower rollout sounds just as careful. Ask its supporters what they would have seen each day.',
    own: 'Which code of ours is live but has never run?',
  },
  {
    d: '15 January',
    t: 'Is my plan still the newest?',
    who: 'Amazon Web Services, 19 October 2025',
    src: 'https://aws.amazon.com/message/101925/',
    s: 'Three workers keep network settings up to date. They run separately, so that one can fail safely. Each takes the latest plan, checks once that it is newer than the current one, then applies it to many endpoints. If an endpoint is busy, the worker retries. When it finishes, it deletes plans that are much older than its own.',
    code: `
if (plan.version() > current.version()) {        // checked once
    for (Endpoint e : endpoints) {
        applyWithRetry(e, plan);                 // can be slow
    }
    plans.deleteOlderThan(plan.version() - KEEP);
}`,
    q: 'What is the most dangerous thing that can happen here?',
    o: [
      'Two workers apply the same plan at the same time',
      'Old plans pile up because clean-up falls behind',
      'Clean-up deletes a plan that is being used',
      'A worker stops half-way and nobody notices',
    ],
    a: 2,
    r: [
      'One worker was unusually slow. Its check had passed long before, so it was out of date. Meanwhile another worker applied a much newer plan and started its clean-up.',
      'The slow worker then put its old plan back on the main endpoint. Clean-up saw a very old plan and deleted it. The endpoint was left with no addresses at all.',
      'DynamoDB in that region could not be reached for almost three hours, and the automation could not repair itself. People had to fix it by hand.',
    ],
    twist: 'Each step is sensible alone. Ask the group to act it out: one person is the slow worker, one is the fast one.',
    own: 'Where do we check something once and act on it much later?',
  },
  {
    d: '22 January',
    t: 'Just a permissions tidy-up',
    who: 'Cloudflare, 18 November 2025',
    src: 'https://blog.cloudflare.com/18-november-2025-outage/',
    s: 'Every few minutes a job runs this query and turns the result into a settings file, which goes to every proxy server. The file has about 60 entries. The proxy reserves space for 200. Another team now makes database permissions more explicit, so accounts can also see the tables of a second, underlying database. Their change is correct.',
    code: `
SELECT name, type
FROM system.columns
WHERE table = 'request_features'
ORDER BY name;`,
    q: 'All four of these are real weaknesses. Which would you fix first?',
    o: [
      'The query does not say which database it means',
      'The proxy crashes when the file is too large',
      'The file goes to every proxy with no check',
      'Nobody told the owners of the query',
    ],
    a: -1,
    r: [
      'The query began to return the columns of both databases. The file more than doubled, passed the limit of 200, and the proxy crashed on an error that nobody handled.',
      'At first the team suspected a huge attack. By coincidence, their status page went down at the same time. The main impact lasted about three hours.',
      'The company fixed several layers, and began by treating its own generated files with the same distrust as user input.',
    ],
    twist: 'There is no single right answer. Whichever option wins, ask what the next surprise would do if you had fixed only that.',
    own: 'Which of our own files or messages do we trust without checking?',
  },
  {
    d: '29 January',
    t: 'Eleven at night, two terminals',
    who: 'GitLab, 31 January 2017',
    src: 'https://about.gitlab.com/blog/postmortem-of-database-outage-of-january-31/',
    s: "The main database is under heavy load. The standby copy has fallen behind and must be rebuilt. The rebuild command hangs and prints nothing. A tired engineer has terminals open on both servers and suggests emptying the standby's data folder to start again. You have daily backups, some disk snapshots, and emails that warn you when a backup fails. No warning has arrived.",
    code: `
Backups we believe we have
  Daily database dump, sent to cloud storage
  Disk snapshots, taken once a day
  A standby server
  An email if any backup fails`,
    q: 'You can ask for one thing before anyone deletes anything. What?',
    o: [
      'Prove which server this terminal is on',
      "Restore last night's backup to prove it works",
      'Take a fresh snapshot of the main database',
      'Stop, and hand over to someone rested',
    ],
    a: -1,
    r: [
      'The folder was deleted on the main server, not the standby. About 300 GB went in a second or two.',
      'The daily dumps had been failing because of a version mismatch, and the storage was empty. The warning emails had been sent, but the mail system rejected them. Nobody had tested a restore.',
      'They recovered from a snapshot that an engineer happened to take six hours earlier for another reason. Copying it back took about 18 hours, and roughly six hours of data was lost.',
    ],
    twist: 'Every option helps. Ask which is cheapest at 11 pm, and which people really do when they are tired.',
    own: 'When did we last restore a backup, and who watched it work?',
  },
];
const FLOW = [
  ['2 min', 'Silence', 'Everyone writes: what breaks, and when? No talking, no phones.'],
  ['1 min', 'Vote', 'Show the options. On three, everyone holds up one to four fingers.'],
  ['8 min', 'Argue', 'Start with the smallest group. The most senior person speaks last.'],
  ['3 min', 'Reveal', 'Read out what happened, then name the company.'],
  ['4 min', 'Us', 'Ask the closing question. Count every "that nearly happened to us".'],
  ['2 min', 'One rule', 'Agree one change and who will make it. No owner means no rule.'],
];
const INVITE = `Friday, 20 minutes: would you have caught it?

I'll show a real change that took down a well-known service. I won't
say which one. You decide what you'd have done, we vote, and we argue.
Then I'll tell you what happened.

No slides, no preparation and no scores. If it isn't worth your time
after four Fridays, we stop.

8, 15, 22 and 29 January. Coming is optional.`;
