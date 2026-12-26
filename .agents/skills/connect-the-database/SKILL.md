---
name: connect-the-database
description: Replace browser storage with a real database and API. Use for any work on shared data, reports with real numbers, or specs/database.
---

# Connect the database

Contracts: `specs/database/schema.sql` and the planned part of `specs/api/openapi.yaml`. Both are plans: correct them when you learn more.

Do it in this order. Each step can be released on its own.
1. **Sign-in first.** Without it, nobody owns any data. Use the skill `connect-single-sign-on`.
2. **Server basics.** Add the PostgreSQL driver, a connection pool and migrations. This ends the rule of no runtime libraries, so record it in `specs/decisions.md`. If you move to Spring Boot, do it now and keep the `learn.model` package as it is.
3. **Settings and content.** Load them before the first draw. `DB.get` answers at once, so fill its memory first and then draw. Replace `DB.adapter`.
4. **Saves.** The browser adapter writes whole tables. With several people that loses work, so send one item at a time, with its `revision`, and refuse an old one with 409.
5. **Own progress.** Send what `save()` in `app.js` writes to `/api/me/progress`. Offer once to bring over what is in the browser.
6. **Activity and reports.** Record that something happened, never whether it was right. Replace the sample functions in `enterprise.js` with the report views.
7. **Limits and audit.** Move `DailyLimit` to `ai_usage`, and write the audit log on the server.

Check on the server for every request: who is it, may this role do it, is it their team or their own item. The browser only hides pages.
Test that: an author can't approve their own work by calling the API, one person can't read another's progress, and a team of four gives no report.
