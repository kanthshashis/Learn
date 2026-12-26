# Roles and permissions

Source in code: `ROLES`, `PERMS` and `BASE` in `web/js/core/store.js`. `DB.can(permission)` answers in the browser. An administrator can change the table under People, Roles and permissions. The administrator always has every permission.

| Permission | Key | Learner | Team lead | Author | Leader | Admin |
|---|---|---|---|---|---|---|
| Take courses and decide cases | `learn` | yes | yes | yes | yes | yes |
| Suggest a case | `suggest` | yes | yes | yes | | yes |
| See the team report | `team` | | yes | | yes | yes |
| Assign learning to a team | `assign` | | yes | | | yes |
| See the organisation report | `org` | | | | yes | yes |
| Write and edit content | `edit` | | yes | yes | | yes |
| Review and publish content | `publish` | | | yes | | yes |
| Manage people, teams and roles | `people` | | | | | yes |
| Manage AI models and limits | `ai` | | | | | yes |
| Change settings, see the audit log | `settings` | | | | | yes |

## Rules
- Nobody approves their own content, whatever their role.
- No role can see another person's answers, scores, level or badges.
- **Today** the role comes from the "Preview as" switch. It shows how the site works and protects nothing.
- **With sign-in** the role comes from the directory or the database, and the server checks every request.
