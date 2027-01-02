// Bloppitmania sign-up logic, no network: node --test tests/mania.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handle, entryId, phase, cleanup, unsubscribed, OPEN_AT, CLOSE_AT, INTEREST_DELETE_AT, APPROVAL_DELETE_AT } from '../netlify/functions/mania/logic.mjs';

function mem() {
  const m = new Map(); let n = 0;
  return {
    async get(k) { return m.has(k) ? { data: JSON.parse(JSON.stringify(m.get(k).d)), etag: m.get(k).e } : null; },
    async set(k, d, o = {}) {
      const cur = m.get(k);
      if (o.onlyIfNew && cur) return { modified: false };
      if (o.onlyIfMatch && (!cur || cur.e !== o.onlyIfMatch)) return { modified: false };
      m.set(k, { d: JSON.parse(JSON.stringify(d)), e: String(++n) }); return { modified: true };
    },
  };
}
const open = OPEN_AT + 1000;
const team = (o = {}) => ({ school: 'Lincoln Elementary', city: 'Springfield', state: 'IL', lead: 'Ms Rivera', email: 'rivera@lincoln.k12.il.us', teams: 2, authorised: true, noStudentData: true, src: 'email1', type: 'public', officialName: 'Dr Okafor', officialRole: 'Principal', officialEmail: 'okafor@lincoln.k12.il.us', ...o });

test('mania: phases follow the dates', () => {
  assert.equal(phase(OPEN_AT - 1), 'interest');
  assert.equal(phase(OPEN_AT), 'signup');
  assert.equal(phase(CLOSE_AT + 1), 'closed');
});
test('mania: a team sign-up counts per state, and the same teacher and school again updates, never doubles', async () => {
  const s = mem();
  let r = await handle('POST', {}, team(), s, { now: open });
  assert.equal(r.status, 200); assert.equal(r.body.total, 2); assert.equal(r.body.states.IL, 2); assert.equal(r.body.updated, false);
  r = await handle('POST', {}, team({ teams: 3, email: 'RIVERA@lincoln.k12.il.us', school: 'lincoln elementary' }), s, { now: open + 5 });
  assert.equal(r.body.total, 3); assert.equal(r.body.updated, true);
  r = await handle('POST', {}, team({ school: 'Austin Middle', state: 'TX', teams: 1 }), s, { now: open + 9 });
  assert.equal(r.body.total, 4); assert.deepEqual(r.body.states, { IL: 3, TX: 1 });
  const g = await handle('GET', {}, null, s, { now: open });
  assert.equal(g.body.total, 4); assert.equal(g.body.phase, 'signup'); assert.equal(g.body.teams, undefined, 'no list in public counts');
});
test('mania: the lists need the admin key and hold no student data', async () => {
  const s = mem();
  await handle('POST', {}, team({ student: 'Sam' }), s, { now: open });
  assert.equal((await handle('GET', { list: '1' }, null, s, { now: open, key: 'x', adminKey: 'k' })).status, 403);
  const l = await handle('GET', { list: '1' }, null, s, { now: open, key: 'k', adminKey: 'k' });
  const rec = Object.values(l.body.teams)[0];
  assert.deepEqual(Object.keys(rec).sort(), ['asked', 'at', 'city', 'email', 'lead', 'leadTok', 'mailed', 'official', 'school', 'src', 'state', 'status', 'teams', 'tok', 'type']);
  assert.deepEqual(Object.keys(rec.official).sort(), ['email', 'name', 'role']);
});
test('mania: sign-ups are checked', async () => {
  const s = mem();
  for (const [bad, msg] of [[{ email: 'nope' }, /email/], [{ state: 'ZZ' }, /state/], [{ teams: 0 }, /teams/], [{ teams: 11 }, /teams/], [{ authorised: false }, /authorised/], [{ lead: '' }, /name/], [{ noStudentData: undefined }, /last box/], [{ type: 'x' }, /kind of school/], [{ officialEmail: 'no' }, /official/], [{ officialName: '' }, /official/]]) {
    const r = await handle('POST', {}, team(bad), s, { now: open });
    assert.equal(r.status, 400); assert.match(r.body.error, msg);
  }
});
test('mania: before opening the form keeps an interest list; after closing it refuses; a bot is quietly dropped', async () => {
  const s = mem();
  const r = await handle('POST', {}, { lead: 'Mr Lee', email: 'lee@school.org', school: 'Oak Park', state: 'CA' }, s, { now: OPEN_AT - 1000 });
  assert.equal(r.body.kind, 'interest');
  assert.equal((await handle('GET', {}, null, s, { now: OPEN_AT - 1000 })).body.total, 0);
  assert.equal((await handle('POST', {}, team(), s, { now: CLOSE_AT + 1 })).status, 409);
  const bot = await handle('POST', {}, team({ hp: 'x' }), s, { now: open });
  assert.equal(bot.body.ok, true); assert.equal((await handle('GET', {}, null, s, { now: open })).body.total, 0);
});
test('mania: entry ids ignore case and punctuation in the school name', () => {
  assert.equal(entryId('A@b.org', 'St. Mary’s School'), entryId('a@b.org', 'st marys school'.replace('marys', 'mary s')));
});
test('mania: a confirmation email for each new entry, and for a change at most once an hour', async () => {
  const s = mem();
  let r = await handle('POST', {}, team(), s, { now: open });
  assert.deepEqual(r.mail.map((m) => [m.kind, m.to]), [['signup', 'rivera@lincoln.k12.il.us'], ['official', 'okafor@lincoln.k12.il.us']]);
  assert.equal(r.mail[0].updated, false); assert.equal(r.body.mail, undefined);
  assert.match(r.mail[1].link, /^https:\/\/bloppit\.com\/mania\/approve\/#t=[\w-]{24}$/);
  r = await handle('POST', {}, team({ teams: 3 }), s, { now: open + 60e3 });
  assert.equal(r.mail, null, 'a change within the hour sends nothing');
  r = await handle('POST', {}, team({ teams: 4 }), s, { now: open + 61 * 60e3 });
  assert.equal(r.mail[0].updated, true); assert.equal(r.mail[0].rec.teams, 4);
  assert.equal(r.mail[1].kind, 'official', 'still unapproved: the official gets a reminder, at most hourly');
  assert.equal((await handle('POST', {}, team({ hp: 'x' }), s, { now: open })).mail, undefined, 'no email for a bot');
  assert.equal((await handle('POST', {}, team({ email: 'x' }), s, { now: open })).mail, undefined);
});
test('mania email: the words, both versions, and a signed SES call', async () => {
  const { confirmEmail, sendEmail, signRequest } = await import('../netlify/functions/mania/email.mjs');
  const rec = { school: 'Lincoln <Elementary>', city: 'Springfield', state: 'IL', lead: 'Ms Rivera', email: 'rivera@lincoln.k12.il.us', teams: 2 };
  const e = confirmEmail('signup', rec);
  assert.match(e.subject, /signed up.*Lincoln <Elementary>/);
  assert.match(e.text, /Teams: 2 teams of 10 students/); assert.match(e.text, /17 February/); assert.match(e.text, /Sheridan, WY/);
  assert.match(e.html, /Lincoln &lt;Elementary&gt;/); assert.doesNotMatch(e.html, /<Elementary>/);
  assert.match(e.html, /href="https:\/\/bloppit.com\/mania\/bloppitmania-permission-slip.pdf"/);
  assert.match(confirmEmail('signup', rec, true).subject, /updated/);
  const i = confirmEmail('interest', { name: '', email: 'a@b.org', school: 'Oak Park' });
  assert.match(i.text, /^Hi there,/); assert.match(i.text, /5 January 2027/); assert.doesNotMatch(i.text, /\{|\}/);
  // AWS's own SigV4 example key: the signature must be stable and well formed.
  const h = signRequest({ region: 'us-east-1', accessKeyId: 'AKIDEXAMPLE', secretAccessKey: 'wJalrXUtnFEMI/K7MDENG+bPxRfiCYEXAMPLEKEY', host: 'email.us-east-1.amazonaws.com', path: '/v2/email/outbound-emails', body: '{}', now: new Date('2026-12-18T15:00:00Z') });
  assert.equal(h['x-amz-date'], '20261218T150000Z');
  assert.match(h.authorization, /^AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE\/20261218\/us-east-1\/ses\/aws4_request, SignedHeaders=content-type;host;x-amz-date, Signature=[0-9a-f]{64}$/);
  assert.deepEqual(await sendEmail({ to: 'a@b.org', ...e }, {}), { sent: false, why: 'no keys' });
  let seen;
  const ok = await sendEmail({ to: 'a@b.org', ...e }, { SES_ACCESS_KEY_ID: 'k', SES_SECRET_ACCESS_KEY: 's' }, async (url, o) => { seen = { url, o }; return new Response('{"MessageId":"m1"}', { status: 200 }); });
  assert.deepEqual(ok, { sent: true, id: 'm1' });
  assert.equal(seen.url, 'https://email.us-east-1.amazonaws.com/v2/email/outbound-emails');
  const sent = JSON.parse(seen.o.body);
  assert.deepEqual(sent.Destination.ToAddresses, ['a@b.org']); assert.equal(sent.FromEmailAddress, 'Bloppitmania <hello@bloppit.com>');
  const bad = await sendEmail({ to: 'a@b.org', ...e }, { SES_ACCESS_KEY_ID: 'k', SES_SECRET_ACCESS_KEY: 's' }, async () => new Response('denied', { status: 403 }));
  assert.equal(bad.sent, false); assert.match(bad.why, /403/);
});

const admin = { key: 'k', adminKey: 'k' };
async function tokens(s) { const l = await handle('GET', { list: '1' }, null, s, { now: open, ...admin }); return Object.entries(l.body.teams)[0]; }

test('mania: the school official approves through their link, then the team lead confirms permission', async () => {
  const s = mem();
  await handle('POST', {}, team({ state: 'TX', school: 'Austin Middle', email: 'lee@austin.org', officialEmail: 'p@austin.org' }), s, { now: open });
  let [id, r] = await tokens(s);
  assert.equal(r.status, 'official');
  // the page reads the entry with the link, and only the entry
  const g = await handle('GET', { t: r.tok }, null, s, { now: open });
  assert.equal(g.body.school, 'Austin Middle'); assert.equal(g.body.official.name, 'Dr Okafor'); assert.equal(g.body.needsDistrict, false);
  assert.equal((await handle('GET', { t: 'x'.repeat(24) }, null, s, { now: open })).status, 404);
  // too early to certify
  let c = await handle('POST', {}, { action: 'certify', t: r.leadTok, agree: true }, s, { now: open });
  assert.equal(c.status, 409); assert.match(c.body.error, /official/);
  assert.equal((await handle('POST', {}, { action: 'approve', t: r.tok, name: 'Dr Okafor', role: 'Principal' }, s, { now: open })).status, 400, 'needs the tick');
  const a = await handle('POST', {}, { action: 'approve', t: r.tok, name: 'Dr Okafor', role: 'Principal', agree: true }, s, { now: open + 5 });
  assert.equal(a.body.status, 'approved');
  assert.equal(a.mail[0].kind, 'approved'); assert.equal(a.mail[0].to, 'lee@austin.org'); assert.match(a.mail[0].link, /\/mania\/certify\/#t=/);
  assert.equal((await handle('POST', {}, { action: 'approve', t: r.tok, name: 'x y', role: 'x y', agree: true }, s, { now: open })).status, 404, 'the link works once');
  [id, r] = await tokens(s);
  assert.deepEqual([r.approval.name, r.approval.agreement, r.approval.at, r.tok], ['Dr Okafor', '2027-v1', open + 5, undefined]);
  // an update by the same teacher with the same official keeps the approval
  await handle('POST', {}, team({ state: 'TX', school: 'Austin Middle', email: 'lee@austin.org', officialEmail: 'p@austin.org', teams: 3 }), s, { now: open + 10 });
  [id, r] = await tokens(s); assert.equal(r.status, 'approved'); assert.equal(r.teams, 3);
  c = await handle('POST', {}, { action: 'certify', t: r.leadTok, agree: true }, s, { now: open + 20 });
  assert.equal(c.body.status, 'ready');
  [id, r] = await tokens(s); assert.equal(r.status, 'ready'); assert.equal(r.cert.at, open + 20);
  // a new official means a new approval
  const n = await handle('POST', {}, team({ state: 'TX', school: 'Austin Middle', email: 'lee@austin.org', officialEmail: 'vp@austin.org' }), s, { now: open + 30 });
  assert.equal(n.mail.at(-1).to, 'vp@austin.org');
  [id, r] = await tokens(s); assert.equal(r.status, 'official'); assert.equal(r.approval, undefined);
});

test('mania: public schools in Illinois, New York and California wait for the district before certifying', async () => {
  const s = mem();
  await handle('POST', {}, team(), s, { now: open });
  let [id, r] = await tokens(s);
  const a = await handle('POST', {}, { action: 'approve', t: r.tok, name: 'Dr Okafor', role: 'Principal', agree: true }, s, { now: open });
  assert.equal(a.body.status, 'state'); assert.equal(a.body.needsDistrict, true);
  assert.deepEqual(a.mail.map((m) => [m.kind, m.to]), [['approved', 'rivera@lincoln.k12.il.us'], ['district', 'hello@bloppit.com']], 'Steff hears at once');
  assert.equal((await handle('POST', {}, { action: 'certify', t: r.leadTok, agree: true }, s, { now: open })).status, 409);
  assert.equal((await handle('POST', {}, { action: 'district-ok', id }, s, { now: open })).status, 403, 'only Steff');
  const d = await handle('POST', {}, { action: 'district-ok', id, note: 'District 186 DPA signed' }, s, { now: open, ...admin });
  assert.equal(d.body.status, 'approved');
  assert.equal(d.mail.length, 1); assert.equal(d.mail[0].kind, 'district-done'); assert.equal(d.mail[0].to, 'rivera@lincoln.k12.il.us');
  assert.match(d.mail[0].link, new RegExp(`certify/#t=${r.leadTok}$`));
  assert.equal((await handle('POST', {}, { action: 'district-ok', id, note: 'again' }, s, { now: open, ...admin })).mail, undefined, 'no second email');
  assert.equal((await handle('POST', {}, { action: 'certify', t: r.leadTok, agree: true }, s, { now: open })).body.status, 'ready');
  // a private school in Illinois does not need it
  const s2 = mem();
  await handle('POST', {}, team({ type: 'private' }), s2, { now: open });
  [id, r] = await tokens(s2);
  assert.equal((await handle('POST', {}, { action: 'approve', t: r.tok, name: 'Dr Okafor', role: 'Principal', agree: true }, s2, { now: open })).body.status, 'approved');
  // a charter school in California does (its board signs), a charter in Texas does not
  for (const [state, want] of [['CA', 'state'], ['TX', 'approved']]) {
    const s3 = mem();
    await handle('POST', {}, team({ type: 'charter', state }), s3, { now: open });
    [id, r] = await tokens(s3);
    assert.equal((await handle('POST', {}, { action: 'approve', t: r.tok, name: 'Dr Okafor', role: 'Director', agree: true }, s3, { now: open })).body.status, want, state);
  }
});

test('mania: the retention schedule deletes interest notes, team leads and approvals on time', async () => {
  const s = mem();
  await handle('POST', {}, { lead: 'Mr Lee', email: 'lee@school.org', school: 'Oak Park', state: 'CA' }, s, { now: OPEN_AT - 1000 });
  await handle('POST', {}, team(), s, { now: open });
  let [id, r] = await tokens(s);
  await handle('POST', {}, { action: 'approve', t: r.tok, name: 'Dr Okafor', role: 'Principal', agree: true }, s, { now: open });
  assert.deepEqual(await cleanup(s, INTEREST_DELETE_AT - 1), { interest: 0, teams: 0, approvals: 0 });
  assert.deepEqual(await cleanup(s, INTEREST_DELETE_AT), { interest: 1, teams: 0, approvals: 0 });
  // prizes delivered: team leads go 90 days later, the approval is kept until 28 May 2030
  const prizes = Date.parse('2027-07-27T12:00:00Z');
  await handle('POST', {}, { action: 'prizes-done' }, s, { now: prizes, ...admin });
  assert.equal((await cleanup(s, prizes + 89 * 86400e3)).teams, 0);
  assert.equal((await cleanup(s, prizes + 90 * 86400e3)).teams, 1);
  const l = await handle('GET', { list: '1' }, null, s, { now: open, ...admin });
  assert.deepEqual(l.body.teams, {}); assert.deepEqual(l.body.interest, {});
  assert.equal((await s.get('mania/approvals')).data.list[0].name, 'Dr Okafor');
  assert.equal((await cleanup(s, APPROVAL_DELETE_AT)).approvals, 1);
  assert.deepEqual((await s.get('mania/approvals')).data.list, []);
});

test('mania: a cancelled competition deletes team leads 30 days later', async () => {
  const s = mem();
  await handle('POST', {}, team(), s, { now: open });
  const cancel = Date.parse('2027-02-17T15:00:00Z');
  await handle('POST', {}, { action: 'cancel' }, s, { now: cancel, ...admin });
  assert.equal((await cleanup(s, cancel + 29 * 86400e3)).teams, 0);
  assert.equal((await cleanup(s, cancel + 30 * 86400e3)).teams, 1);
});

test('mania email: the approval request and the approved notice', async () => {
  const { confirmEmail } = await import('../netlify/functions/mania/email.mjs');
  const rec = { school: 'Lincoln Elementary', city: 'Springfield', state: 'IL', lead: 'Ms Rivera', email: 'rivera@x.org', teams: 2,
    official: { name: 'Dr Okafor', role: 'Principal', email: 'okafor@x.org' }, status: 'official' };
  const o = confirmEmail('official', rec, false, { to: 'okafor@x.org', link: 'https://bloppit.com/mania/approve/#t=abc' });
  assert.match(o.subject, /approve Lincoln Elementary/); assert.match(o.text, /^Hi Dr Okafor,/); assert.match(o.text, /okafor@x\.org was entered/);
  assert.match(o.html, /href="https:\/\/bloppit\.com\/mania\/approve\/#t=abc"/);
  assert.match(confirmEmail('signup', rec).text, /We have emailed Dr Okafor a link/);
  const ap = confirmEmail('approved', { ...rec, status: 'state', approval: { name: 'Dr Okafor', role: 'Principal' } }, false, { link: 'https://bloppit.com/mania/certify/#t=z' });
  assert.match(ap.text, /district’s own student data agreement/); assert.match(ap.text, /certify\/#t=z/);
  const st = { ...rec, status: 'state', approval: { name: 'Dr Okafor', role: 'Principal', email: 'okafor@x.org' } };
  const di = confirmEmail('district', st, false, { to: 'hello@bloppit.com', link: 'https://bloppit.com/mania/admin/' });
  assert.match(di.subject, /District agreement needed: Lincoln Elementary, IL/); assert.match(di.text, /^Hi Steff,/); assert.match(di.text, /IL addendum/);
  assert.doesNotMatch(di.text, /reply “stop”/);
  const dd = confirmEmail('district-done', st, false, { link: 'https://bloppit.com/mania/certify/#t=z' });
  assert.match(dd.text, /^Hi Ms Rivera,/); assert.match(dd.text, /certify\/#t=z/);
});

test('mania: the builds are kept on the server and only the admin key reads or writes them', async () => {
  const s = mem(), K = { adminKey: 'k', key: 'k' };
  const b = { week: '2027-03-01', name: 'Test build', who: 'Bloppit', style: 'Plain', bg: '#BFE3F5', ws: { maxColors: 6, even: true, junk: 1 }, rows: ['.R.', 'RRR', 'YYY'], cols: { R: '#C91A09', Y: '#F2CD37' } };
  let r = await handle('GET', { builds: '1' }, null, s, {}); assert.equal(r.status, 403);
  r = await handle('GET', { builds: '1' }, null, s, { adminKey: 'k', key: 'x' }); assert.equal(r.status, 403);
  r = await handle('POST', {}, { action: 'builds-put', builds: [b] }, s, { adminKey: 'k', key: 'x' }); assert.equal(r.status, 403);
  r = await handle('GET', { builds: '1' }, null, s, K); assert.equal(r.status, 200); assert.deepEqual(r.body.builds, []);
  r = await handle('POST', {}, { action: 'builds-put', builds: [{ ...b, rows: ['.R.', 'RR'] }] }, s, K); assert.equal(r.status, 400);
  r = await handle('POST', {}, { action: 'builds-put', builds: [{ ...b, cols: { R: '#C91A09' } }] }, s, K); assert.equal(r.status, 400);
  r = await handle('POST', {}, { action: 'builds-put', builds: [b] }, s, K); assert.equal(r.status, 200); assert.equal(r.body.builds, 1);
  r = await handle('GET', { builds: '1' }, null, s, K);
  assert.equal(r.body.builds[0].name, 'Test build'); assert.deepEqual(r.body.builds[0].ws, { maxColors: 6, even: true }); assert.equal(r.body.builds[0].stage, 'regional');
  assert.equal(r.body.builds[0].riddle, undefined);
  r = await handle('POST', {}, { action: 'builds-put', builds: [{ ...b, riddle: '  It is yellow and never late  ' + 'x'.repeat(200) }] }, s, K); assert.equal(r.status, 200);
  r = await handle('GET', { builds: '1' }, null, s, K); assert.ok(r.body.builds[0].riddle.startsWith('It is yellow and never late')); assert.ok(r.body.builds[0].riddle.length <= 90);   // a riddle line travels with a build, trimmed
  r = await handle('GET', {}, null, s, {}); assert.equal(r.body.builds, undefined);   // the public counts never carry them
});

test('mania: anyone can unsubscribe an address; the list is kept for good and only the admin key reads it', async () => {
  const s = mem();
  let r = await handle('POST', {}, { action: 'unsub', email: ' Ms.Rivera@Lincoln.k12.il.us ' }, s, { now: open });
  assert.equal(r.status, 200); assert.equal(r.body.ok, true); assert.equal(r.mail, undefined, 'no email about an unsubscribe');
  r = await handle('POST', {}, { action: 'unsub', email: 'ms.rivera@lincoln.k12.il.us' }, s, { now: open + 5 });
  assert.equal(r.status, 200, 'a second time is fine');
  assert.equal((await handle('POST', {}, { action: 'unsub', email: 'nope' }, s, { now: open })).status, 400);
  assert.equal((await handle('POST', {}, { action: 'unsub', email: 'bot@x.com', hp: 'x' }, s, { now: open })).body.ok, true);
  // a mail program's own Unsubscribe button: no JSON, the address in the link
  assert.equal((await handle('POST', { u: 'lee@school.org' }, null, s, { now: open + 9 })).status, 200);
  assert.equal((await handle('GET', { unsub: '1' }, null, s, { now: open, key: 'x', adminKey: 'k' })).status, 403);
  const l = await handle('GET', { unsub: '1' }, null, s, { now: open, key: 'k', adminKey: 'k' });
  assert.equal(l.body.count, 2);
  assert.deepEqual(Object.keys(l.body.list).sort(), ['lee@school.org', 'ms.rivera@lincoln.k12.il.us']);
  assert.deepEqual(l.body.list['ms.rivera@lincoln.k12.il.us'], { at: open, how: 'page' });
  assert.equal(l.body.list['lee@school.org'].how, 'button');
  assert.equal(await unsubscribed(s, 'MS.Rivera@lincoln.k12.il.us'), true); assert.equal(await unsubscribed(s, 'other@school.org'), false);
  // the retention clean-up never touches it, even years later
  await cleanup(s, APPROVAL_DELETE_AT + 1);
  assert.equal((await handle('GET', { unsub: '1' }, null, s, { now: open, key: 'k', adminKey: 'k' })).body.count, 2);
  // unsubscribing never blocks a person's own sign-up or its confirmation
  r = await handle('POST', {}, team({ email: 'ms.rivera@lincoln.k12.il.us' }), s, { now: open + 20 });
  assert.equal(r.status, 200); assert.ok(r.mail && r.mail.length);
});
