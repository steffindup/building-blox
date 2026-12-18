// Bloppitmania sign-up logic, no network: node --test tests/mania.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handle, entryId, phase, OPEN_AT, CLOSE_AT } from '../netlify/functions/mania/logic.mjs';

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
const team = (o = {}) => ({ school: 'Lincoln Elementary', city: 'Springfield', state: 'IL', lead: 'Ms Rivera', email: 'rivera@lincoln.k12.il.us', teams: 2, authorised: true, noStudentData: true, src: 'email1', ...o });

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
  assert.deepEqual(Object.keys(rec).sort(), ['at', 'city', 'email', 'lead', 'school', 'src', 'state', 'teams']);
});
test('mania: sign-ups are checked', async () => {
  const s = mem();
  for (const [bad, msg] of [[{ email: 'nope' }, /email/], [{ state: 'ZZ' }, /state/], [{ teams: 0 }, /teams/], [{ teams: 11 }, /teams/], [{ authorised: false }, /authorised/], [{ lead: '' }, /name/], [{ noStudentData: undefined }, /last box/]]) {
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
