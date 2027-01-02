// Bloppitmania 2027 sign-up (bloppit.com/mania). A teacher or club leader registers a school team; no student data is
// ever sent or kept. Before sign-up opens the same form takes an "interested" list instead (the fallback in the contact
// plan). Everything lives in two blobs, each updated with an etag check so two sign-ups at once can't lose one:
//   mania/teams     -> { regs: { id: { school, city, state, type, lead, email, teams, src, at, upd, mailed,
//                                       official: { name, role, email }, status, tok, leadTok, approval, cert } } }
//   mania/interest  -> { regs: { id: { name, email, school, state, src, at, mailed } } }
//   mania/approvals -> { list: [ approval records kept 3 years after the team lead's details are deleted ] }
//   mania/meta      -> { cancelledAt?, prizesDoneAt? }  (set by Steff through the admin actions)
//   mania/unsub     -> { list: { email: { at, how } } }  people who asked not to be emailed; kept for good, never cleaned up
// The public can read only the counts (total teams, teams per state). The full lists need MANIA_KEY in x-admin.
//
// School sign-off (the 18 Dec 2026 privacy review): a team sign-up names a school official. The official gets an email
// with a link (tok) to approve the entry and accept the school agreement. Then the team lead gets a link (leadTok) to
// confirm that parent permission was collected for every player. Status, in order:
//   official  waiting for the school official's approval
//   state     approved, waiting for the district's (or charter board's) own agreement (public and charter schools in STATE_EXTRA), cleared by Steff
//   approved  waiting for the team lead to confirm parent permission
//   ready     player codes can be switched on
//
// Store adapter: get(key) -> { data, etag } | null; set(key, data, { onlyIfMatch?, onlyIfNew? }) -> { modified }.

// Times in UTC. 5 Jan 2027 00:00 Eastern = 05:00 UTC; 15 Feb 2027 11:59 pm Eastern = 16 Feb 04:59 UTC.
export const OPEN_AT = Date.parse('2027-01-05T05:00:00Z');
export const CLOSE_AT = Date.parse('2027-02-16T04:59:59Z');
export const MIN_TEAMS = 400;
export const MAX_TEAMS_PER_ENTRY = 10;
export const MAIL_GAP = 60 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;
// Versions of the documents a school official accepts; a change of wording means a new version.
export const AGREEMENT_VERSION = '2027-v1';
export const NOTICE_VERSION = '2027-v1';
// Public schools in these states need the district's own student data agreement before codes switch on.
export const STATE_EXTRA = new Set(['IL', 'NY', 'CA']);
export const SCHOOL_TYPES = { public: 'Public', charter: 'Charter', private: 'Private or independent' };
// Retention (the privacy notice's table). Interest notes: 30 days after sign-up closes. Team lead details: 90 days
// after the last prize is delivered, or 30 days after a cancellation. Approval records: until 28 May 2030.
export const INTEREST_DELETE_AT = CLOSE_AT + 30 * DAY;
export const APPROVAL_DELETE_AT = Date.parse('2030-05-28T12:00:00Z');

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

const SITE = 'https://bloppit.com';
// A long random link code (URL-safe), for the approval and certification links.
export function newToken() {
  const a = new Uint8Array(18); globalThis.crypto.getRandomValues(a);
  return Buffer.from(a).toString('base64url');
}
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
  if (!SCHOOL_TYPES[b.type]) return { error: 'Please choose the kind of school.' };
  const oName = clean(b.officialName, 80), oRole = clean(b.officialRole, 80), oEmail = clean(b.officialEmail, 254).toLowerCase();
  if (oName.length < 2) return { error: 'Please give the name of the school official who approves your entry.' };
  if (oRole.length < 2) return { error: 'Please give the school official’s role (for example, principal).' };
  if (!EMAIL.test(oEmail)) return { error: 'Please give the school official’s school email address.' };
  if (b.authorised !== true) return { error: 'Please confirm that a school official has authorised your school’s entry.' };
  if (b.noStudentData !== true) return { error: 'Please confirm the last box.' };
  if (CLOSED_STATES.has(state)) return { error: `We’re sorry: Bloppitmania 2027 isn’t open to schools in ${STATES[state]}.` };
  return { ok: true, rec: { school, city, state, type: b.type, lead, email, teams, src: cleanSrc(b.src),
    official: { name: oName, role: oRole, email: oEmail } } };
}

async function save(store, key, id, rec, now) {
  for (let i = 0; i < 8; i++) {
    const r = await store.get(key);
    const d = r ? r.data : { regs: {} };
    const before = d.regs[id];
    // A confirmation email goes out for a new entry, and for a change at most once an hour (so the form can't be
    // used to flood someone's inbox).
    const mail = !before || !(now - (before.mailed || 0) < MAIL_GAP);
    const next = { ...rec, at: before ? before.at : now, ...(before ? { upd: now } : {}), mailed: mail ? now : before.mailed };
    let askOfficial = false;
    if (rec.official) {
      // The sign-off carries over an update unless the official changed; a new official is asked again.
      const same = before && before.official && before.official.email === rec.official.email;
      if (same) { for (const k of ['status', 'tok', 'leadTok', 'approval', 'cert', 'asked']) if (before[k] !== undefined) next[k] = before[k]; }
      else { next.status = 'official'; next.tok = newToken(); next.leadTok = newToken(); askOfficial = true; next.asked = now; }
      if (same && next.status === 'official' && mail) { askOfficial = true; next.asked = now; }  // a reminder, at most hourly
    }
    d.regs[id] = next;
    const { modified } = await store.set(key, d, r ? { onlyIfMatch: r.etag } : { onlyIfNew: true });
    if (modified) return { d, updated: !!before, mail, askOfficial, rec: d.regs[id] };
    await new Promise((res) => setTimeout(res, 30 + Math.random() * 120));
  }
  return null;
}

export async function handle(method, query, body, store, opts = {}) {
  const now = opts.now ?? Date.now();
  const ph = phase(now);
  if (method === 'GET') {
    if (query.builds) {
      // The competition's builds live only here, never in the public repo or the game's files, so no one can see a
      // build before its week. For now only Steff reads them (the game's "Dev login"); weekly release comes later.
      if (!opts.adminKey || opts.key !== opts.adminKey) return { status: 403, body: { error: 'Not allowed.' } };
      const b = await store.get('mania/builds');
      return { status: 200, body: { builds: b ? b.data.builds : [], savedAt: b ? b.data.savedAt : null } };
    }
    if (query.unsub) {
      // The permanent "do not email" list, for Steff to take out of any list before a send.
      if (!opts.adminKey || opts.key !== opts.adminKey) return { status: 403, body: { error: 'Not allowed.' } };
      const u = await store.get('mania/unsub');
      const list = u ? u.data.list : {};
      return { status: 200, body: { count: Object.keys(list).length, list } };
    }
    if (query.list) {
      if (!opts.adminKey || opts.key !== opts.adminKey) return { status: 403, body: { error: 'Not allowed.' } };
      const t = await store.get('mania/teams'), i = await store.get('mania/interest');
      const teams = t ? t.data.regs : {}, interest = i ? i.data.regs : {};
      return { status: 200, body: { phase: ph, ...counts(teams), entries: Object.keys(teams).length, teams, interest } };
    }
    if (query.t || query.c) {
      // What the approval or certification page shows: the entry, never anything about students.
      const which = query.t ? 'tok' : 'leadTok', tok = String(query.t || query.c);
      const t = await store.get('mania/teams');
      const hit = t && findTok(t.data.regs, which, tok);
      if (!hit) return { status: 404, body: { error: 'This link has expired or has already been used. Questions: hello@bloppit.com.' } };
      return { status: 200, body: summary(hit[1]) };
    }
    const t = await store.get('mania/teams');
    const c = counts(t ? t.data.regs : {});
    return { status: 200, body: { phase: ph, open: OPEN_AT, close: CLOSE_AT, min: MIN_TEAMS, ...c } };
  }
  if (method !== 'POST') return { status: 405, body: { error: 'Method not allowed' } };
  // A mail program's own Unsubscribe button posts here with no JSON (RFC 8058, "List-Unsubscribe-Post").
  if (query.u) return unsubscribe(store, query.u, now, 'button');
  if (body && body.action) return action(body, store, now, opts);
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
  // `mail` is for the handler (it sends the emails); it never goes back to the browser.
  const mail = [];
  if (res.mail) mail.push({ kind, rec: res.rec, updated: res.updated, to: res.rec.email });
  if (res.askOfficial) mail.push({ kind: 'official', rec: res.rec, to: res.rec.official.email, link: `${SITE}/mania/approve/#t=${res.rec.tok}` });
  return { status: 200, body: out, mail: mail.length ? mail : null };
}

function findTok(regs, which, tok) {
  if (!tok || tok.length < 16) return null;
  for (const [id, r] of Object.entries(regs || {})) if (r[which] === tok) return [id, r];
  return null;
}

function summary(r) {
  return {
    school: r.school, city: r.city, state: r.state, stateName: STATES[r.state] || r.state, type: r.type, teams: r.teams,
    lead: r.lead, leadEmail: r.email, official: r.official, status: r.status,
    approvedAt: r.approval ? r.approval.at : null, certifiedAt: r.cert ? r.cert.at : null,
    needsDistrict: needsDistrict(r), agreement: AGREEMENT_VERSION, notice: NOTICE_VERSION,
  };
}

// Charter schools count too: all three states treat them as public schools; their own board signs instead of a district.
export function needsDistrict(r) { return (r.type === 'public' || r.type === 'charter') && STATE_EXTRA.has(r.state); }
export const signer = (r) => (r.type === 'charter' ? 'your charter school’s board' : 'your district');

// Unsubscribe (2 Jan 2027): anyone can ask that an address is never emailed about Bloppitmania again. No link code is
// needed, because the only thing it can do is stop email. The address is kept for good, since that is the only way to
// keep the promise; nothing else is kept with it. A sign-up's own confirmation emails still go (the person asked).
export const UNSUB_MAX = 200000;
export async function unsubscribe(store, raw, now, how) {
  const email = String(raw == null ? '' : raw).trim().toLowerCase().slice(0, 256);
  if (!EMAIL.test(email)) return { status: 400, body: { error: 'Please give the email address to unsubscribe.' } };
  const out = await edit(store, 'mania/unsub', (d) => {
    if (d.list[email]) return { skip: true };
    if (Object.keys(d.list).length >= UNSUB_MAX) return { skip: true, full: true };
    d.list[email] = { at: now, how };
  }, { list: {} });
  if (out.busy) return { status: 503, body: { error: 'Busy: please try again in a moment.' } };
  if (out.full) return { status: 503, body: { error: 'Please email hello@bloppit.com and we will take you off the list.' } };
  return { status: 200, body: { ok: true } };
}
export async function unsubscribed(store, email) {
  const u = await store.get('mania/unsub');
  return !!(u && u.data.list[String(email || '').trim().toLowerCase()]);
}

// Read-change-write one blob with an etag check, retrying when two changes meet.
async function edit(store, key, fn, empty) {
  for (let i = 0; i < 8; i++) {
    const r = await store.get(key);
    const d = r ? r.data : JSON.parse(JSON.stringify(empty));
    const out = fn(d);
    if (out && out.skip) return out;
    const { modified } = await store.set(key, d, r ? { onlyIfMatch: r.etag } : { onlyIfNew: true });
    if (modified) return out || {};
    await new Promise((res) => setTimeout(res, 30 + Math.random() * 120));
  }
  return { busy: true };
}

export const ADMIN_EMAIL = 'hello@bloppit.com';   // where Steff hears about schools waiting for their district
const ADMIN_ACTIONS = new Set(['district-ok', 'cancel', 'prizes-done', 'cleanup', 'builds-put']);

// The builds file Steff uploads on the admin page: at most 20 builds, each a small stud drawing (one letter a stud).
export function cleanBuilds(list) {
  if (!Array.isArray(list) || !list.length || list.length > 20) return { error: 'Send 1 to 20 builds.' };
  const out = [];
  for (const x of list) {
    if (!x || typeof x !== 'object') return { error: 'A build is not an object.' };
    const name = clean(x.name, 60), week = String(x.week || '');
    if (name.length < 2 || !/^\d{4}-\d{2}-\d{2}$/.test(week)) return { error: 'Each build needs a name and a week (YYYY-MM-DD).' };
    const rows = Array.isArray(x.rows) ? x.rows.map(String) : [];
    if (rows.length < 3 || rows.length > 60 || rows[0].length < 3 || rows[0].length > 60 || rows.some((r) => r.length !== rows[0].length || !/^[A-Za-z.]+$/.test(r)))
      return { error: `${name}: rows must be 3 to 60 lines of the same length, letters and dots only.` };
    const cols = {};
    for (const [k, v] of Object.entries(x.cols || {})) if (/^[A-Za-z]$/.test(k) && /^#[0-9a-fA-F]{6}$/.test(String(v))) cols[k] = String(v);
    const missing = [...new Set(rows.join('').replace(/\./g, ''))].filter((c) => !cols[c]);
    if (missing.length) return { error: `${name}: no colour for ${missing.join(', ')}.` };
    const ws = {};
    for (const k of ['maxColors']) if (Number.isFinite(x.ws && x.ws[k])) ws[k] = Math.max(2, Math.min(16, Math.round(x.ws[k])));
    for (const k of ['mirror', 'even']) if (x.ws && x.ws[k] === true) ws[k] = true;
    const o = { week, name, who: clean(x.who, 20), style: clean(x.style, 20), stage: x.stage === 'final' ? 'final' : 'regional',
      bg: /^#[0-9a-fA-F]{6}$/.test(String(x.bg)) ? String(x.bg) : '#BFE3F5', ws, rows, cols };
    if (x.special && /^[a-z]{2,12}$/.test(String(x.special.kind)) && ['col', 'row', 'r'].every((k) => Number.isFinite(x.special[k])))
      o.special = { kind: String(x.special.kind), col: x.special.col, row: x.special.row, r: x.special.r };
    const riddle = clean(x.riddle, 90);   // one line to hint at a build before its week (the arena shows it on next week's crate)
    if (riddle) o.riddle = riddle;
    out.push(o);
  }
  return { builds: out };
}

async function action(b, store, now, opts) {
  const a = String(b.action);
  if (ADMIN_ACTIONS.has(a) && (!opts.adminKey || opts.key !== opts.adminKey)) return { status: 403, body: { error: 'Not allowed.' } };
  if (a === 'unsub') return b.hp ? { status: 200, body: { ok: true } } : unsubscribe(store, b.email, now, 'page');
  if (a === 'approve') {
    // The school official approves the entry and accepts the school agreement (their link is their proof).
    if (b.agree !== true) return { status: 400, body: { error: 'Please tick the box to approve and accept the agreement.' } };
    const name = clean(b.name, 80), role = clean(b.role, 80);
    if (name.length < 2 || role.length < 2) return { status: 400, body: { error: 'Please give your name and role.' } };
    let rec = null;
    const out = await edit(store, 'mania/teams', (d) => {
      const hit = findTok(d.regs, 'tok', String(b.t || ''));
      if (!hit) return { skip: true, gone: true };
      const r = hit[1];
      if (r.approval) { rec = r; return { skip: true, again: true }; }
      r.approval = { name, role, email: r.official.email, at: now, agreement: AGREEMENT_VERSION, notice: NOTICE_VERSION,
        school: r.school, city: r.city, state: r.state, type: r.type, teams: r.teams, lead: r.lead };
      r.status = needsDistrict(r) ? 'state' : 'approved';
      delete r.tok;    // the link works once
      rec = r;
      return {};
    }, { regs: {} });
    if (out.busy) return { status: 503, body: { error: 'Busy: please try again in a moment.' } };
    if (out.gone) return { status: 404, body: { error: 'This link has expired or has already been used. Questions: hello@bloppit.com.' } };
    const res = { status: 200, body: { ok: true, status: rec.status, needsDistrict: needsDistrict(rec) } };
    if (!out.again) {
      res.mail = [{ kind: 'approved', rec, to: rec.email, link: `${SITE}/mania/certify/#t=${rec.leadTok}` }];
      // A school that waits for its district: tell Steff the same minute, so the district paperwork starts at once.
      if (rec.status === 'state') res.mail.push({ kind: 'district', rec, to: ADMIN_EMAIL, link: `${SITE}/mania/admin/` });
    }
    return res;
  }
  if (a === 'certify') {
    // The team lead confirms parent permission for every player. Only once the school official has approved.
    if (b.agree !== true) return { status: 400, body: { error: 'Please tick the box to confirm.' } };
    let rec = null;
    const out = await edit(store, 'mania/teams', (d) => {
      const hit = findTok(d.regs, 'leadTok', String(b.t || ''));
      if (!hit) return { skip: true, gone: true };
      const r = hit[1];
      if (r.status === 'official' || r.status === 'state') { rec = r; return { skip: true, early: true }; }
      if (!r.cert) r.cert = { at: now, teams: r.teams };
      r.status = 'ready';
      rec = r;
      return {};
    }, { regs: {} });
    if (out.busy) return { status: 503, body: { error: 'Busy: please try again in a moment.' } };
    if (out.gone) return { status: 404, body: { error: 'This link has expired. Questions: hello@bloppit.com.' } };
    if (out.early) return { status: 409, body: { error: rec.status === 'state'
      ? `We’re still waiting for the student data agreement with ${signer(rec)}. We’ll email you when it’s done.`
      : 'Your school official hasn’t approved the entry yet. We’ve emailed them a link.' } };
    return { status: 200, body: { ok: true, status: 'ready' } };
  }
  if (a === 'district-ok') {
    const out = await edit(store, 'mania/teams', (d) => {
      const r = d.regs[String(b.id || '')];
      if (!r) return { skip: true, gone: true };
      const was = r.status;
      r.district = { at: now, note: clean(b.note, 200) };
      if (r.status === 'state') r.status = 'approved';
      return { rec: r, freed: was === 'state' };
    }, { regs: {} });
    if (out.busy) return { status: 503, body: { error: 'Busy: please try again in a moment.' } };
    if (out.gone) return { status: 404, body: { error: 'No such entry.' } };
    const res = { status: 200, body: { ok: true, status: out.rec.status } };
    // The team lead was told "we will email you when it is done": this is that email.
    if (out.freed) res.mail = [{ kind: 'district-done', rec: out.rec, to: out.rec.email, link: `${SITE}/mania/certify/#t=${out.rec.leadTok}` }];
    return res;
  }
  if (a === 'cancel' || a === 'prizes-done') {
    await edit(store, 'mania/meta', (m) => { m[a === 'cancel' ? 'cancelledAt' : 'prizesDoneAt'] = m[a === 'cancel' ? 'cancelledAt' : 'prizesDoneAt'] || now; }, {});
    return { status: 200, body: { ok: true } };
  }
  if (a === 'cleanup') return { status: 200, body: await cleanup(store, now) };
  if (a === 'builds-put') {
    const v = cleanBuilds(b.builds);
    if (v.error) return { status: 400, body: { error: v.error } };
    await store.set('mania/builds', { builds: v.builds, savedAt: now });
    return { status: 200, body: { ok: true, builds: v.builds.length } };
  }
  return { status: 400, body: { error: 'Unknown action.' } };
}

// The retention schedule, run daily by mania-cleanup. Returns what it deleted (counts only).
export async function cleanup(store, now = Date.now()) {
  const done = { interest: 0, teams: 0, approvals: 0 };
  if (now >= INTEREST_DELETE_AT) {
    await edit(store, 'mania/interest', (d) => {
      done.interest = Object.keys(d.regs).length;
      if (!done.interest) return { skip: true };
      d.regs = {};
    }, { regs: {} });
  }
  const m = await store.get('mania/meta');
  const meta = m ? m.data : {};
  const teamsAt = meta.cancelledAt ? meta.cancelledAt + 30 * DAY : meta.prizesDoneAt ? meta.prizesDoneAt + 90 * DAY : null;
  if (teamsAt && now >= teamsAt) {
    const kept = [];
    await edit(store, 'mania/teams', (d) => {
      done.teams = Object.keys(d.regs).length;
      if (!done.teams) return { skip: true };
      for (const r of Object.values(d.regs)) if (r.approval) kept.push(r.approval);
      d.regs = {};
    }, { regs: {} });
    if (kept.length) await edit(store, 'mania/approvals', (d) => { d.list.push(...kept); }, { list: [] });
  }
  if (now >= APPROVAL_DELETE_AT) {
    await edit(store, 'mania/approvals', (d) => {
      done.approvals = d.list.length;
      if (!done.approvals) return { skip: true };
      d.list = [];
    }, { list: [] });
  }
  return done;
}
