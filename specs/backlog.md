# What comes next

In this order. Each step can be released on its own.

## 1. Try a real model
Connect one supplier, run the skill `check-and-release` step 6, and compare two models on the same three cases. Record the choice in `docs/configuration.md`.

## 2. A pilot without new code
One squad, four Friday sessions, their own cases. Stop when people don't come back without a reminder. Until then, everything below is a guess about what people need.

## 3. Sign-in
Skill `connect-single-sign-on`. Done when: the role comes from the company, "Preview as" is gone, and the server refuses what a role may not do.

## 4. Database and shared content
Skill `connect-the-database`, steps 2 to 5. Done when: two authors work on two computers and lose nothing, and progress follows a person to another device.

## 5. Real reports
Steps 6 and 7 of the same skill. Done when: sample data is off, a team of four gives no report, and the numbers match a count by hand.

## 6. Connections
Shown as planned on the Integrations page: pull requests, team chat, staff directory, company learning system (xAPI or CSV). Choose by what the pilot asks for.

## Smaller things
- Answers from the server arrive in one piece. Stream them, so that long drafts show progress.
- A second supplier when the first one fails.
- Serve the fonts from the site itself.
- `app.js` is long. Split it by screen when you next change it a lot.
- The review course has its own older format. Move it to `content/courses/`.
- The database password, backups and a plan to delete a person's data are needed with step 4.
