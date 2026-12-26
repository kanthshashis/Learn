-- PLANNED. No code uses this yet. PostgreSQL 16.
-- It replaces the browser storage in web/js/core/store.js (tables of DB) and web/js/features/app.js (one person's own answers).

create table team (
  id    bigint generated always as identity primary key,
  name  text not null unique
);

create table person (
  id         bigint generated always as identity primary key,
  subject    text not null unique,              -- the fixed id from single sign-on, never the email address
  name       text not null,
  email      text not null,
  team_id    bigint references team,
  role       text not null default 'learner' check (role in ('learner', 'lead', 'author', 'leader', 'admin')),
  active     boolean not null default true,
  created_at timestamptz not null default now()
);
create index on person (team_id);

-- Settings of the site: org, ai, perms. The shapes are the defaults (DEF) in store.js.
create table setting (
  name       text primary key,
  value      jsonb not null,
  updated_by bigint references person,
  updated_at timestamptz not null default now()
);

-- Courses, cases and learning paths. "body" is the working copy (specs/content-model.md).
create table content (
  id         text primary key,
  kind       text not null check (kind in ('course', 'case', 'path')),
  state      text not null default 'draft' check (state in ('draft', 'review', 'published', 'archived')),
  body       jsonb not null,
  owner_id   bigint not null references person,
  note       text not null default '',          -- what the reviewer asked for
  check_by   date,                              -- when the facts must be checked again
  revision   integer not null default 0,        -- raise by one on each save; refuse a save that names an old one
  updated_at timestamptz not null default now()
);

-- What learners see. A published version never changes.
create table content_version (
  content_id   text not null references content,
  version      integer not null,
  body         jsonb not null,
  written_by   bigint not null references person,
  approved_by  bigint not null references person,
  published_at timestamptz not null default now(),
  primary key (content_id, version),
  constraint two_people check (written_by <> approved_by)
);

create table assignment (
  id         bigint generated always as identity primary key,
  item       text not null,                     -- c:<course id> or p:<path id>
  team_id    bigint references team,            -- null: everyone
  due_on     date,
  reason     text not null default '',
  created_by bigint not null references person,
  created_at timestamptz not null default now()
);

-- One person's own answers. Only that person may read this. No report, lead or administrator reads it.
create table own_progress (
  person_id  bigint primary key references person on delete cascade,
  body       jsonb not null,
  updated_at timestamptz not null default now()
);

-- That something happened, never whether it was right. The only source for reports.
create table activity (
  person_id bigint not null references person on delete cascade,
  kind      text not null check (kind in ('joined', 'case', 'chapter', 'course', 'lab', 'project')),
  item      text not null,
  done_at   timestamptz not null default now(),
  primary key (person_id, kind, item)
);
create index on activity (done_at);

-- One row for each person and day, so that several servers share one limit.
create table ai_usage (
  person_id bigint not null references person on delete cascade,
  day       date not null,
  task      text not null check (task in ('coach', 'review', 'create', 'check')),
  requests  integer not null default 0,
  primary key (person_id, day, task)
);

create table audit_log (
  id        bigint generated always as identity primary key,
  at        timestamptz not null default now(),
  person_id bigint references person on delete set null,
  role      text not null,
  action    text not null,
  target    text not null default ''
);
create index on audit_log (at desc);

-- Reports read these views and nothing else. A group with fewer than five people is left out.
create view report_team_week with (security_barrier) as
  select t.id as team_id, t.name as team, date_trunc('week', a.done_at)::date as week, count(distinct a.person_id) as active_people
  from team t
  join person p on p.team_id = t.id and p.active
  join activity a on a.person_id = p.id
  where (select count(*) from person x where x.team_id = t.id and x.active) >= 5
  group by t.id, t.name, week;

create view report_team_step with (security_barrier) as
  select t.id as team_id, t.name as team, a.kind, count(distinct a.person_id) as people
  from team t
  join person p on p.team_id = t.id and p.active
  join activity a on a.person_id = p.id
  where (select count(*) from person x where x.team_id = t.id and x.active) >= 5
  group by t.id, t.name, a.kind;
