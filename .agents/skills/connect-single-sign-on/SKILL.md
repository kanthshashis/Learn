---
name: connect-single-sign-on
description: Connect company sign-in with OpenID Connect or SAML, and real roles. Use for any work on login, users, roles or the Preview as switch.
---

# Connect single sign-on

Prefer a sign-in proxy in front of the server, such as oauth2-proxy or the gateway that the company already uses. Then this product never handles passwords or tokens.

1. Agree with the identity team: the fixed user id, name, email, team, and which groups become which role.
2. Set up the proxy. It must overwrite the user header on every request.
3. Set `auth.header`. Let only the proxy reach the server: bind to 127.0.0.1 or use a network rule. Otherwise anyone can send the header.
4. Add `GET /api/me`: name, team, role and permissions. The role comes from the directory or the database, never from the browser.
5. Use it in `api.me` and `api.role` in `web/js/core/store.js`.
6. Remove the "Preview as" selector (`#rsel`) and the five invented people. Keep a preview for administrators only if it can't change data.
7. Check permissions on the server for every request (`specs/roles-and-permissions.md`).
8. Show "Sign in again" when the session ends. `ai.js` already does this for status 401.
9. Test: no header, a forged header from outside, a person who left, a person who changed team, and a role taken away during a session.
