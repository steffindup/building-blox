// Bloppitmania 2027 sign-up (bloppit.com/mania). A teacher or club leader registers a school team; no student data is
// ever sent or kept. Before sign-up opens the same form takes an "interested" list instead (the fallback in the contact
// plan). Everything lives in two blobs, each updated with an etag check so two sign-ups at once can't lose one:
//   mania/teams    -> { regs: { id: { school, city, state, lead, email, teams, src, at, upd, mailed } } }
//   mania/interest -> { regs: { id: { name, email, school, state, src, at, mailed } } }
// The public can read only the counts (total teams, teams per state). The full lists need MANIA_KEY in x-admin.
//
// Store adapter: get(key) -> { data, etag } | null; set(key, data, { onlyIfMatch?, onlyIfNew? }) -> { modified }.

// Times in UTC. 5 Jan 2027 00:00 Eastern = 05:00 UTC; 15 Feb 2027 11:59 pm Eastern = 16 Feb 04:59 UTC.
export const OPEN_AT = Date.parse('2027-01-05T05:00:00Z');
export const CLOSE_AT = Date.parse('2027-02-16T04:59:59Z');
export const MIN_TEAMS = 400;
export const MAX_TEAMS_PER_ENTRY = 10;
export const MAIL_GAP = 60 * 60 * 1000;

export const STATES = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut',
  DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois',
  IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland',
  MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana',
  NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York',
  NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania',
  RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah',
  VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
};
// States the lawyer has not cleared yet can be listed here; their schools are told so and not registered.
export const CLOSED_STATES = new Set([]);

const EMAIL = /^[^\s@<>()]{1,64}@[^\s@<>()]{1,190}\.[a-z]{2,24}$/i;
const clean = (s, n = 120) => String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const cleanSrc = (s) => (/^[a-z0-9_-]{1,40}$/i.test(String(s || '')) ? String(s).toLowerCase() : '');

// A stable id for one school entry by one person: the same teacher sending the form again updates it, never doubles it.
export function entryId(email, school) {
  const s = `${String(email).trim().toLowerCase()}|${String(school).trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ')}`;
  let h1 = 0x811c9dc5, h2 = 0x9e3779b9;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619); h2 = Math.imul(h2 ^ c, 2246822507); }
  return ((h1 >>> 0).toString(36) + (h2 >>> 0).toString(36));
}

export function phase(now) {
  if (now < OPEN_AT) return 'interest';
  if (now > CLOSE_AT) return 'closed';
  return 'signup';
}

export function counts(regs) {
  const states = {};
  let total = 0;
  for (const r of Object.values(regs || {})) { total += r.teams; states[r.state] = (states[r.state] || 0) + r.teams; }
  return { total, states };
}

// Checks one sign-up; returns { ok, rec } or { error }.
export function validate(body, kind) {
  const b = body || {};
  if (b.hp) return { error: 'spam' };                       // the hidden field a person never fills in
  const email = clean(b.email, 254).toLowerCase();
  if (!EMAIL.test(email)) return { error: 'Please give a valid email address.' };
  const school = clean(b.school);
  if (school.length < 2) return { error: 'Please give your school’s name.' };
  const state = String(b.state || '').toUpperCase();
  if (!STATES[state]) return { error: 'Please choose your school’s state.' };
  if (kind === 'interest') {
    return { ok: true, rec: { name: clean(b.lead || b.name, 80), email, school, state, src: cleanSrc(b.src) } };
  }
  const lead = clean(b.lead, 80);
  if (lead.length < 2) return { error: 'Please give your name.' };
  const city = clean(b.city, 80);
  if (city.length < 2) return { error: 'Please give your school’s city or town.' };
  const teams = Math.floor(Number(b.teams));
  if (!(teams >= 1 && teams <= MAX_TEAMS_PER_ENTRY)) return { error: `Please choose 1 to ${MAX_TEAMS_PER_ENTRY} teams.` };
  if (b.authorised !== true) return { error: 'Please confirm that a school official has authorised your school’s entry.' };
  if (b.noStudentData !== true) return { error: 'Please confirm the last box.' };
  if (CLOSED_STATES.has(state)) return { error: `We’re sorry: Bloppitmania 2027 isn’t open to schools in ${STATES[state]}.` };
  return { ok: true, rec: { school, city, state, lead, email, teams, src: cleanSrc(b.src) } };
}

async function save(store, key, id, rec, now) {
  for (let i = 0; i < 8; i++) {
    const r = await store.get(key);
    const d = r ? r.data : { regs: {} };
    const before = d.regs[id];
    // A confirmation email goes out for a new entry, and for a change at most once an hour (so the form can't be
    // used to flood someone's inbox).
    const mail = !before || !(now - (before.mailed || 0) < MAIL_GAP);
    d.regs[id] = { ...rec, at: before ? before.at : now, ...(before ? { upd: now } : {}), mailed: mail ? now : before.mailed };
    const { modified } = await store.set(key, d, r ? { onlyIfMatch: r.etag } : { onlyIfNew: true });
    if (modified) return { d, updated: !!before, mail };
    await new Promise((res) => setTimeout(res, 30 + Math.random() * 120));
  }
  return null;
}

export async function handle(method, query, body, store, opts = {}) {
  const now = opts.now ?? Date.now();
  const ph = phase(now);
  if (method === 'GET') {
    if (query.list) {
      if (!opts.adminKey || opts.key !== opts.adminKey) return { status: 403, body: { error: 'Not allowed.' } };
      const t = await store.get('mania/teams'), i = await store.get('mania/interest');
      const teams = t ? t.data.regs : {}, interest = i ? i.data.regs : {};
      return { status: 200, body: { phase: ph, ...counts(teams), entries: Object.keys(teams).length, teams, interest } };
    }
    const t = await store.get('mania/teams');
    const c = counts(t ? t.data.regs : {});
    return { status: 200, body: { phase: ph, open: OPEN_AT, close: CLOSE_AT, min: MIN_TEAMS, ...c } };
  }
  if (method !== 'POST') return { status: 405, body: { error: 'Method not allowed' } };
  if (ph === 'closed') return { status: 409, body: { error: 'Sign-up for Bloppitmania 2027 has closed.' } };
  const kind = ph === 'interest' ? 'interest' : 'signup';
  const v = validate(body, kind);
  if (v.error === 'spam') return { status: 200, body: { ok: true, kind } };   // look fine to a bot, keep nothing
  if (v.error) return { status: 400, body: { error: v.error } };
  const id = entryId(v.rec.email, v.rec.school);
  const res = await save(store, kind === 'interest' ? 'mania/interest' : 'mania/teams', id, v.rec, now);
  if (!res) return { status: 503, body: { error: 'Busy: please try again in a moment.' } };
  const out = { ok: true, kind, updated: res.updated };
  if (kind === 'signup') Object.assign(out, counts(res.d.regs));
  // `mail` is for the handler (it sends the confirmation email); it never goes back to the browser.
  return { status: 200, body: out, mail: res.mail ? { kind, rec: v.rec, updated: res.updated } : null };
}
