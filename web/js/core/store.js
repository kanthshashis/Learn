/* Data layer. Every screen reads and writes through DB, so the storage can change without touching a screen.
   Today: this browser. Later: replace DB.adapter with one that calls your API (read and write take a table name). */
const DB = (() => {
  const NS = 'learn-ent:',
    mem = {},
    subs = [];
  const local = {
    name: 'This browser',
    read: t => {
      try {
        return JSON.parse(localStorage.getItem(NS + t) || 'null');
      } catch (e) {
        return null;
      }
    },
    write: (t, v) => {
      try {
        localStorage.setItem(NS + t, JSON.stringify(v));
        return true;
      } catch (e) {
        return false;
      }
    },
  };
  const DEF = {
    org: { product: 'Learn', company: 'Your company', accent: '', sample: 1, pack: 1, game: 1, board: 1, min: 5, reviewMonths: 6 },
    ai: {
      on: 1,
      redact: 1,
      daily: 60,
      tone: '',
      models: { coach: 'fast', review: 'strong', create: 'strong', check: 'fast' },
      names: { fast: 'default-fast', strong: 'default-strong' },
      base: '',
      provider: 'openai',
    },
    content: [],
    paths: [],
    assign: [],
    audit: [],
    usage: {},
    invites: [],
    roleOf: {},
    seen: 0,
    role: 'learner',
    perms: null,
  };
  const api = { adapter: local, def: DEF };
  api.get = t => {
    if (!(t in mem)) {
      const v = api.adapter.read(t),
        d = DEF[t];
      mem[t] =
        v === null || v === undefined
          ? JSON.parse(JSON.stringify(d === undefined ? null : d))
          : d && typeof d === 'object' && !Array.isArray(d)
            ? { ...JSON.parse(JSON.stringify(d)), ...v }
            : v;
    }
    return mem[t];
  };
  api.set = (t, v) => {
    mem[t] = v;
    const ok = api.adapter.write(t, v);
    subs.forEach(f => f(t));
    return ok;
  };
  api.save = t => api.set(t, api.get(t));
  api.on = f => subs.push(f);
  api.id = p => p + Array.from({ length: 7 }, () => 'abcdefghijkmnpqrstuvwxyz'[Math.floor(Math.random() * 24)]).join('');
  api.log = (what, on = '') => {
    const L = api.get('audit');
    L.unshift({ t: Date.now(), who: api.me().name, role: api.role(), what, on });
    if (L.length > 400) L.length = 400;
    api.save('audit');
  };
  /* Roles. The five preview people stand in for single sign-on. */
  api.ROLES = {
    learner: ['Learner', 'Learns, practises and suggests cases', 'Asha Rao', 'home'],
    lead: ['Team lead', 'Runs sessions, assigns work and sees the team report', 'Vikram Shetty', 'team'],
    author: ['Content author', 'Writes courses and cases, and reviews other authors', 'Meera Nair', 'studio'],
    leader: ['Leader', 'Sees reports for the organisation, never for a person', 'Daniel Okafor', 'org'],
    admin: ['Administrator', 'Manages people, AI models, content and settings', 'Priya Menon', 'people'],
  };
  api.PERMS = [
    ['learn', 'Take courses and decide cases'],
    ['suggest', 'Suggest a case for the library'],
    ['team', 'See the team report'],
    ['assign', 'Assign learning to a team'],
    ['org', 'See the organisation report'],
    ['edit', 'Write and edit content'],
    ['publish', 'Review and publish content'],
    ['people', 'Manage people, teams and roles'],
    ['ai', 'Manage AI models and limits'],
    ['settings', 'Change settings and see the audit log'],
  ];
  const BASE = {
    learner: ['learn', 'suggest'],
    lead: ['learn', 'suggest', 'team', 'assign', 'edit'],
    author: ['learn', 'suggest', 'edit', 'publish'],
    leader: ['learn', 'team', 'org'],
    admin: api.PERMS.map(p => p[0]),
  };
  api.perms = () => api.get('perms') || BASE;
  api.role = () => (api.ROLES[api.get('role')] ? api.get('role') : 'learner');
  api.me = () => ({ name: api.ROLES[api.role()][2], role: api.role(), team: 'Payments' });
  api.can = p => !p || (api.role() === 'admin' ? BASE.admin : api.perms()[api.role()] || []).includes(p);
  api.reset = () => {
    Object.keys(DEF).forEach(t => {
      delete mem[t];
      try {
        localStorage.removeItem(NS + t);
      } catch (e) {}
    });
  };
  api.dump = () => Object.fromEntries(['org', 'ai', 'content', 'paths', 'assign', 'invites', 'roleOf', 'perms'].map(t => [t, api.get(t)]));
  return api;
})();
