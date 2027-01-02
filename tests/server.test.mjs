// Server logic, no network: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { merge, cleanData, seaMigrate, grantUnlock, revokeUnlock, payRefPup, handle as pup } from '../netlify/functions/pup/logic.mjs';
import { weekOf } from '../netlify/functions/challenge/logic.mjs';
import { handle as room } from '../netlify/functions/room/logic.mjs';
import { store, mem } from './devserver.mjs';

test('pup: only allowed fields are kept', () => {
  assert.deepEqual(cleanData({ world: { xp: 1 }, evil: 1, game: {} }), { world: { xp: 1 }, game: {} });
});
test('pup: a decoration put away stays put away; a made-up one is dropped', () => {
  const w = merge({ world: { decor: ['bench', 'kite'], away: { 'decor:bench': 1 } } }, cleanData({ world: { decor: ['bench', 'kite'], away: { 'decor:kite': 1, 'decor:castle': 1, 'm:Nope:3': 1 } } })).world;
  assert.deepEqual(w.away, { 'decor:bench': 1, 'decor:kite': 1 });
});
test('pup: putting a decoration back wins over an older copy that still has it put away', () => {
  const older = { world: { decor: ['bench', 'kite'], away: { 'decor:bench': 1700000000000, 'decor:kite': 1 } } }, newer = { world: { decor: ['bench', 'kite'], away: { 'decor:bench': -1700000005000 } } };
  for (const [a, b] of [[older, newer], [newer, older]]) { const w = merge(a, cleanData(b)).world; assert.equal(w.away['decor:bench'] > 0, false, 'back on the island'); assert.equal(w.away['decor:kite'] > 0, true, 'still away'); }
});
test('pup: world merge keeps the films watched on either device', () => {
  const w = merge({ world: { films: ['frog-arrival'] } }, cleanData({ world: { films: ['frog-arrival', 'blitzbay-arrival', 7] } })).world;
  assert.deepEqual(w.films, ['frog-arrival', 'blitzbay-arrival']);
});
test('pup: world merge keeps the days a message in a bottle was opened on either device', () => {
  const w = merge({ world: { bottles: ['2026-10-28'] } }, cleanData({ world: { bottles: ['2026-10-29', '2026-10-28', 'nope', 5] } })).world;
  assert.deepEqual(w.bottles, ['2026-10-28', '2026-10-29']);
});
test('pup merge: a build made before sailing (pre) stays off the island only while every copy is marked', () => {
  const pre = { world: { builds: { 'w:2026-11-16': { n: 30, l: 0, t: 100, c: 1, k: 'weekly', pre: 1 } }, log: ['w:2026-11-16'] } };
  const later = { world: { builds: { 'w:2026-11-16': { n: 30, l: 1, t: 200, c: 2, k: 'weekly' } }, log: ['w:2026-11-16'] } };
  assert.equal(merge(pre, { world: { builds: {}, log: [] } }).world.builds['w:2026-11-16'].pre, 1, 'kept when only one copy exists');
  assert.equal(merge(pre, pre).world.builds['w:2026-11-16'].pre, 1, 'kept when both copies are marked');
  assert.equal(merge(pre, later).world.builds['w:2026-11-16'].pre, undefined, 'a copy built after sailing wins');
  assert.equal(merge(later, pre).world.builds['w:2026-11-16'].pre, undefined, 'in either order');
  assert.equal(merge(later, pre).world.builds['w:2026-11-16'].l, 0, 'the best stars are still kept');
});

test('pup: world merge keeps best stars, earliest time, union of log/decor, the name, From Memory', () => {
  const a = { world: { xp: 20, builds: { 'm:Tree:6': { n: 6, s: 2, t: 100, c: 1 }, 'm:Duck:18': { n: 18, s: 3, t: 200, c: 1, m: 1 } }, log: ['m:Tree:6', 'm:Duck:18'], decor: ['flag'], pupName: -1 } };
  const b = { world: { xp: 30, bonus: 1, builds: { 'm:Tree:6': { n: 6, s: 3, t: 90, c: 2 }, 'w:2026-10-26': { n: 48, s: 2, t: 300, c: 1 } }, log: ['m:Tree:6', 'w:2026-10-26'], decor: ['crab'], pupName: 4 } };
  const w = merge(a, cleanData(b)).world;
  assert.equal(w.xp, 30); assert.equal(w.bonus, 1);
  assert.deepEqual(w.builds['m:Tree:6'], { n: 6, s: 3, t: 90, c: 2 });
  assert.equal(w.builds['m:Duck:18'].m, 1);
  assert.deepEqual(w.log, ['m:Tree:6', 'm:Duck:18', 'w:2026-10-26']);
  assert.deepEqual(w.decor, ['flag', 'crab']); assert.equal(w.pupName, 4);
});
test('pup: ★ merge keeps the fewest lost (l), reading older records (r out of 10, s out of 3) the same way', () => {
  const a = { world: { builds: { 'm:Tree:6': { n: 6, s: 2, t: 100, c: 1 }, 'm:Duck:18': { n: 18, s: 3, t: 200, c: 1 } }, log: ['m:Tree:6', 'm:Duck:18'] } };
  const b = { world: { builds: { 'm:Tree:6': { n: 6, l: 0, r: 5, s: 3, t: 90, c: 1 }, 'm:Duck:18': { n: 18, l: 1, r: 4, s: 2, t: 300, c: 1 } }, log: ['m:Tree:6', 'm:Duck:18'] } };
  const w = merge(a, cleanData(b)).world;
  assert.equal(w.builds['m:Tree:6'].l, 0);
  assert.equal(w.builds['m:Duck:18'].l, 0, 'an old perfect build (3 of 3) beats one star lost');
  assert.equal(merge({ world: { builds: { k: { n: 6, r: 9 } }, log: ['k'] } }, { world: { builds: { k: { n: 6, l: 3 } }, log: ['k'] } }).world.builds.k.l, 1, '9 out of 10 = one lost');
  assert.equal(merge({ world: { builds: { k: { n: 6, s: 2 } }, log: ['k'] } }, { world: { builds: { k: { n: 6, s: 1 } }, log: ['k'] } }).world.builds.k.l, undefined, 'old builds stay old until rebuilt');
  assert.deepEqual(merge({ world: { decor: ['bench'], paid: { bench: 8 } } }, { world: { decor: ['bench', 'palm'], paid: { bench: 3, palm: 20, x: 'no' } } }).world.paid, { bench: 3, palm: 20 }, 'prices paid: the lower one');
});
test('pup: a set name is never overwritten by an unset one', () => {
  assert.equal(merge({ world: { pupName: 2 } }, { world: { pupName: -1 } }).world.pupName, 2);
});
test('pup: a typed name never reaches the server; latest list name, colour and island flag kept', () => {
  const w = (x) => ({ world: { builds: {}, log: [], ...x } });
  let m = merge(w({ pupName: 2, pupAt: 100 }), w({ pupName: -1, pupText: 'Captain Fizz', pupAt: 200, pupColor: 3, isle: 1 })).world;
  assert.equal(m.pupText, undefined); assert.equal(m.pupName, 2); assert.equal(m.pupColor, 3); assert.equal(m.isle, 1); assert.equal(m.pupAt, 200);
  m = merge(w({ pupName: 2, pupAt: 100 }), w({ pupName: 4, pupAt: 200 })).world; assert.equal(m.pupName, 4);
  m = merge(w({ pupName: 4, pupAt: 300 }), w({ pupName: -1, pupAt: 400 })).world; assert.equal(m.pupName, 4);   // a later 'no name' never wipes one
  m = merge(w({ pupColor: 99 }), w({})).world; assert.equal(m.pupColor, undefined);
  m = merge(w({ pupColor: 15, pupHex: '#7a5cff', pupAt: 5 }), w({ pupColor: 2, pupAt: 1 })).world; assert.equal(m.pupColor, 15); assert.equal(m.pupHex, '#7A5CFF');
  m = merge(w({ pupColor: 15, pupHex: 'red', pupAt: 5 }), w({})).world; assert.equal(m.pupHex, undefined);
  assert.equal(JSON.stringify(merge({}, w({ pupText: 'Zoë' }))).includes('Zo'), false);
});
test('pup: Pippa’s Puzzles scores (sbest) merge like the trails, keeping the higher score', () => {
  const g = merge({ game: { best: { 0: 90 }, sbest: { 0: 100, 1: 50 } } }, cleanData({ game: { sbest: { 1: 120, 2: 80 } } })).game;
  assert.deepEqual(g.sbest, { 0: 100, 1: 120, 2: 80 }); assert.deepEqual(g.best, { 0: 90 });
});
test('pup: odd input does not throw', () => { assert.equal(merge({ world: 1 }, { world: [1] }).world.xp, 0); });
test('pup: create → save (merge) → transfer → claim', async () => {
  mem.clear();
  const c = await pup('POST', {}, { action: 'create', data: { world: { xp: 10, builds: { 'm:Tree:6': { n: 6, s: 3, t: 1, c: 1 } }, log: ['m:Tree:6'], decor: [], pupName: -1 } } }, store);
  assert.equal(c.status, 200); const id = c.body.pup; assert.match(id, /^[a-z0-9]{24}$/);
  const s = await pup('POST', { pid: id }, { action: 'save', data: { world: { xp: 20, builds: { 'm:Duck:18': { n: 18, s: 1, t: 2, c: 1 } }, log: ['m:Duck:18'], decor: [], pupName: 3 } } }, store);
  assert.equal(s.body.data.world.xp, 20); assert.equal(Object.keys(s.body.data.world.builds).length, 2);
  const t = await pup('POST', { pid: id }, { action: 'transfer' }, store); assert.match(t.body.code, /^[A-Z0-9]{8}$/);
  const k = await pup('POST', {}, { action: 'claim', code: t.body.code }, store); assert.equal(k.body.pup, id); assert.equal(k.body.data.world.pupName, 3);
  const again = await pup('POST', {}, { action: 'claim', code: t.body.code }, store); assert.notEqual(again.status, 200);
});
test('pup: a link code carries the player’s name and a typed otter name, kept with the code only and gone once it is used (15 Nov 2026)', async () => {
  mem.clear();
  const c = await pup('POST', {}, { action: 'create', data: { world: { xp: 10, builds: {}, log: [], decor: [], pupName: -1 } } }, store), id = c.body.pup;
  const t = await pup('POST', { pid: id }, { action: 'transfer', name: '  Steff <b>7</b>  ', otter: 'Blue-berry 9!' }, store); assert.equal(t.status, 200);
  assert.deepEqual(JSON.parse(mem.get(`xfer/${t.body.code}`).d).names, { player: 'Steff b7b', otter: 'Blue-berry' }, 'letters, numbers, spaces, hyphens only; an otter name has no numbers');
  assert.equal(mem.get(`pup/${id}`).d.includes('Steff'), false, 'never in the player’s own record');
  const k = await pup('POST', {}, { action: 'claim', code: t.body.code }, store); assert.deepEqual(k.body.names, { player: 'Steff b7b', otter: 'Blue-berry' });
  assert.equal(mem.has(`xfer/${t.body.code}`), false, 'the names go with the code');
  assert.equal([...mem.values()].some((v) => v.d.includes('Steff')), false, 'nothing on the server still holds the name');
  // no names sent (an older app): none kept, none returned
  const t2 = await pup('POST', { pid: id }, { action: 'transfer' }, store); assert.equal('names' in JSON.parse(mem.get(`xfer/${t2.body.code}`).d), false);
  assert.equal('names' in (await pup('POST', {}, { action: 'claim', code: t2.body.code }, store)).body, false);
  // a code that ran out is deleted the moment someone tries it, names and all
  const t3 = await pup('POST', { pid: id }, { action: 'transfer', name: 'Steff' }, store); await store.set(`xfer/${t3.body.code}`, { ...JSON.parse(mem.get(`xfer/${t3.body.code}`).d), exp: Date.now() - 1 });
  assert.equal((await pup('POST', {}, { action: 'claim', code: t3.body.code }, store)).status, 404); assert.equal(mem.has(`xfer/${t3.body.code}`), false);
});
test('weekly: the week key is the Monday, boundary at midnight New York (Sunday night)', () => {
  assert.equal(weekOf(new Date('2026-10-14T18:00:00Z')), '2026-10-12');
  assert.equal(weekOf(new Date('2026-10-19T03:59:00Z')), '2026-10-12');   // Sunday 23:59 EDT
  assert.equal(weekOf(new Date('2026-10-19T04:01:00Z')), '2026-10-19');   // Monday 00:01 EDT
  assert.equal(weekOf(new Date('2026-11-16T04:59:00Z')), '2026-11-09');   // after the DST change, Sunday 23:59 EST
  assert.equal(weekOf(new Date('2026-11-16T05:01:00Z')), '2026-11-16');   // Monday 00:01 EST
});

import { handle as group, PHRASES } from '../netlify/functions/group/logic.mjs';
test('crew: create → join (pending) → approve → contribute → post → report ×3 mutes → parent leaves', async () => {
  mem.clear();
  const A = 'a'.repeat(24), B = 'b'.repeat(24), C = 'c'.repeat(24);
  const c = await group('POST', { pid: A }, { action: 'create', name: 2 }, store); assert.equal(c.status, 200);
  const code = c.body.group.code; assert.equal(c.body.group.name, 'Lighthouse Builders'); assert.equal(c.body.group.me.creator, true);
  const j = await group('POST', { pid: B }, { action: 'join', code }, store); assert.equal(j.body.group.pendingMe, true); assert.equal(j.body.group.me, null);
  const g1 = await group('GET', { pid: A, code }, null, store); assert.equal(g1.body.group.pending.length, 1);
  const ap = await group('POST', { pid: A }, { action: 'approve', code, k: g1.body.group.pending[0].k }, store); assert.equal(ap.body.group.members.length, 2);
  const mine = await group('GET', { pid: B, mine: 1 }, null, store); assert.equal(mine.body.groups.length, 1);
  const ct = await group('POST', { pid: B }, { action: 'contribute', code, bricks: 48 }, store); assert.equal(ct.status, 200); assert.equal(ct.body.group.total, 0);   // other games no longer fill the Mega Build (19 Nov 2026)
  const p = await group('POST', { pid: B }, { action: 'post', code, phrase: 0 }, store); assert.equal(p.body.group.posts[0].phrase, 0); assert.match(p.body.group.posts[0].label, /^[A-Z][a-z]+ [A-Z][a-z]+ \d{3}$/);
  const postId = p.body.group.posts[0].id;
  const r1 = await group('POST', { pid: A }, { action: 'report', code, post: postId }, store); assert.equal(r1.body.group.posts.length, 0);   // hidden for the reporter
  await group('POST', { pid: A }, { action: 'approve', code, k: (await (async () => { await group('POST', { pid: C }, { action: 'join', code }, store); return (await group('GET', { pid: A, code }, null, store)).body.group.pending[0].k; })()) }, store);
  await group('POST', { pid: C }, { action: 'report', code, post: postId }, store);
  const p2 = await group('POST', { pid: B }, { action: 'post', code, sticker: 1 }, store);
  await group('POST', { pid: A }, { action: 'report', code, post: p2.body.group.posts.find((x) => x.sticker === 1).id }, store);
  const muted = await group('POST', { pid: B }, { action: 'post', code, phrase: 1 }, store); assert.equal(muted.status, 403);
  const un = await group('POST', { pid: A }, { action: 'unmute', code, label: (await group('GET', { pid: A, code }, null, store)).body.group.members.find((m) => m.muted).label }, store); assert.equal(un.status, 200);
  const ok = await group('POST', { pid: B }, { action: 'post', code, phrase: 1 }, store); assert.equal(ok.status, 200);
  const lv = await group('POST', { pid: B }, { action: 'leave', code }, store); assert.equal(lv.body.group.members.length, 2);
  assert.equal((await group('GET', { pid: B, mine: 1 }, null, store)).body.groups.length, 0);
  assert.equal(PHRASES.length, 8);
});

test('crew names: three words from the lists make a crew its own name; anything else (typed text, out of range) is refused', async () => {
  mem.clear(); const A = 'd'.repeat(24);
  const c = await group('POST', { pid: A }, { action: 'create', name: [0, 1, 5] }, store); assert.equal(c.status, 200);
  assert.equal(c.body.group.name, 'Brave Puffin Patrol');
  for (const bad of ['Bad words', [0, 1], [0, 1, 99], [-1, 0, 0], ['Brave', 'Puffin', 'Patrol'], [0.5, 1, 1]]) {
    assert.equal((await group('POST', { pid: A }, { action: 'create', name: bad }, store)).status, 400, JSON.stringify(bad)); }
  assert.equal((await group('POST', { pid: A }, { action: 'create', name: 2 }, store)).body.group.name, 'Lighthouse Builders');   // an older app's pick still works
});

test('crew puzzle: suggested by default, chosen at making, fixed once started, next one after it is finished', async () => {
  mem.clear();
  const A = 'a'.repeat(24), B = 'b'.repeat(24);
  const d = await group('POST', { pid: A }, { action: 'create', name: 0 }, store); assert.equal(d.body.group.puzzle, 0);
  assert.equal((await group('POST', { pid: A }, { action: 'create', name: 0, puzzle: 10 }, store)).status, 400);
  const c = await group('POST', { pid: A }, { action: 'create', name: 1, puzzle: 2 }, store); const code = c.body.group.code; assert.equal(c.body.group.puzzle, 2);
  assert.equal((await group('POST', { pid: A }, { action: 'puzzle', code, puzzle: 3 }, store)).body.group.puzzle, 3);   // before anyone builds: free to change
  await group('POST', { pid: B }, { action: 'join', code }, store);
  const k = (await group('GET', { pid: A, code }, null, store)).body.group.pending[0].k; await group('POST', { pid: A }, { action: 'approve', code, k }, store);
  assert.equal((await group('POST', { pid: B }, { action: 'puzzle', code, puzzle: 1 }, store)).status, 403);   // only the maker
  await group('POST', { pid: B }, { action: 'contribute', code, bricks: 900 }, store);   // a build elsewhere: doesn't start the Mega Build
  assert.equal((await group('POST', { pid: A }, { action: 'puzzle', code, puzzle: 3 }, store)).status, 200);
  // the Mega Build is built brick by brick (19 Nov 2026): B places two, then it can't be changed
  const add = (who, moves, extra = {}) => group('POST', { pid: who }, { action: 'mega-add', code, puzzle: 3, n: 4, steps: 2, moves, ...extra }, store);
  const b1 = await add(B, [{ b: 0, x: 0, z: 0 }, { b: 1, x: 1, z: 0 }]); assert.equal(b1.status, 200); assert.equal(b1.body.group.total, 2); assert.equal(b1.body.group.mega.mine, 2);
  assert.equal((await group('POST', { pid: A }, { action: 'puzzle', code, puzzle: 1 }, store)).status, 409);   // started: finish it first
  assert.equal((await add(A, [{ b: 2, x: 2, z: 0 }], { puzzle: 1 })).status, 409);   // not the crew's Mega Build
  assert.equal((await add(A, [{ b: 2, x: 2, z: 0 }], { n: 5 })).status, 409);   // another version's model
  // the same brick from two builders counts once; the moves come back for the other device
  const a1 = await add(A, [{ b: 1, x: 1, z: 0 }, { b: 2, x: 2, z: 0 }]); assert.equal(a1.body.group.total, 3); assert.equal(a1.body.moves.length, 3);
  assert.deepEqual(a1.body.group.members.map((m) => m.bricks).sort(), [1, 2]);
  const got = (await group('GET', { pid: B, code, mega: 1 }, null, store)).body.mega; assert.equal(got.moves.length, 3); assert.equal(got.n, 4);
  assert.equal((await group('GET', { pid: 'c'.repeat(24), code, mega: 1 }, null, store)).status, 403);
  const a2 = await add(A, [{ b: 3, x: 3, z: 0 }]); const f = a2.body.group;
  assert.equal(f.pct, 100); assert.equal(f.mega.done, true); assert.equal(f.mega.lastMe, true); assert.deepEqual(f.done, [3]);
  const n = (await group('POST', { pid: A }, { action: 'puzzle', code, puzzle: 1 }, store)).body.group;
  assert.equal(n.puzzle, 1); assert.deepEqual(n.done, [3]); assert.equal(n.total, 0); assert.equal(n.mega.placed, 0);   // the next one starts empty
});

test('crew games: a Crew Quick Game shows for the crew; Pass the Puzzle goes round in turns and finishes', async () => {
  mem.clear();
  const A = 'a'.repeat(24), B = 'b'.repeat(24), C = 'c'.repeat(24);
  const code = (await group('POST', { pid: A }, { action: 'create', name: 0 }, store)).body.group.code;
  for (const P of [B, C]) { await group('POST', { pid: P }, { action: 'join', code }, store); const k = (await group('GET', { pid: A, code }, null, store)).body.group.pending[0].k; await group('POST', { pid: A }, { action: 'approve', code, k }, store); }
  // Crew Quick Game
  assert.equal((await group('POST', { pid: B }, { action: 'live', code, room: 'ab12c' }, store)).status, 200);
  const seen = (await group('GET', { pid: C, code }, null, store)).body.group.live; assert.equal(seen.room, 'AB12C'); assert.equal(seen.me, false);
  await group('POST', { pid: B }, { action: 'live-end', code }, store); assert.equal((await group('GET', { pid: C, code }, null, store)).body.group.live, null);
  // Pass the Puzzle: 9 pages, 3 in the crew → 3 pages each
  const model = { name: 'Boat', S: {}, photos: [{ name: 'Boat', view: 'front', png: 'data:image/png;base64,AAAA' }] };
  const mv = (n) => Array.from({ length: n }, (_, i) => ({ b: i, x: i, z: 0 }));
  const s = await group('POST', { pid: A }, { action: 'pass-start', code, title: 'Boat', nBricks: 30, steps: 9, to: 3, moves: mv(3), model }, store);
  assert.equal(s.status, 200); const p0 = s.body.group.pass; assert.equal(p0.chunk, 3); assert.equal(p0.page, 3); assert.equal(p0.byMe, true); assert.equal(p0.myTurn, false);
  const pb = (await group('GET', { pid: B, code }, null, store)).body.group.pass; assert.equal(pb.myTurn, true);
  assert.equal((await group('POST', { pid: C }, { action: 'pass-turn', code, id: pb.id, to: 6, moves: mv(3) }, store)).status, 409);   // not C's turn
  const g = await group('GET', { pid: B, code, pass: 1 }, null, store); assert.equal(g.body.moves.length, 3); assert.equal(g.body.model.name, 'Boat');
  assert.equal((await group('POST', { pid: B }, { action: 'pass-turn', code, id: pb.id, to: 6, moves: mv(3) }, store)).body.group.pass.page, 6);
  const end = (await group('POST', { pid: C }, { action: 'pass-turn', code, id: pb.id, to: 9, moves: mv(3), lost: 1 }, store)).body.group.pass;
  { const h = end.history[end.history.length - 1]; assert.equal(h.n, 3); assert.equal(h.lost, 1); assert.equal(end.history[0].lost, undefined, 'a turn from an older app has no result'); }   // a turn's result (24 Dec 2026)
  assert.equal(end.done, true); assert.equal(end.history.length, 3); assert.equal(end.history[2].me, true);
});

test('Pass the Puzzle: the starter picks who takes part, and several go round a crew at once (21 Nov 2026)', async () => {
  mem.clear();
  const A = 'a'.repeat(24), B = 'b'.repeat(24), C = 'c'.repeat(24);
  const code = (await group('POST', { pid: A }, { action: 'create', name: 0 }, store)).body.group.code;
  for (const P of [B, C]) { await group('POST', { pid: P }, { action: 'join', code }, store); const k = (await group('GET', { pid: A, code }, null, store)).body.group.pending[0].k; await group('POST', { pid: A }, { action: 'approve', code, k }, store); }
  const model = (n) => ({ name: n, S: {}, photos: [{ name: n, view: 'front', png: 'data:image/png;base64,AAAA' }] });
  const mv = (n) => Array.from({ length: n }, (_, i) => ({ b: i, x: i, z: 0 }));
  const labels = (await group('GET', { pid: A, code }, null, store)).body.group.members.reduce((o, m) => { o[m.me ? 'A' : '?'] = m.label; return o; }, {});
  const lab = async (P) => (await group('GET', { pid: P, code }, null, store)).body.group.members.find((m) => m.me).label;
  const lB = await lab(B), lC = await lab(C); assert.ok(labels.A);
  // A passes the Boat to C only; B passes the Kite to A and C; both go round at once
  const s1 = await group('POST', { pid: A }, { action: 'pass-start', code, title: 'Boat', nBricks: 30, steps: 6, to: 3, chunk: 3, players: [lC], moves: mv(3), model: model('Boat') }, store);
  assert.equal(s1.status, 200); const boat = s1.body.id;
  assert.equal((await group('POST', { pid: A }, { action: 'pass-start', code, title: 'X', nBricks: 30, steps: 6, to: 3, players: [], moves: mv(3), model: model('X') }, store)).status, 400, 'nobody picked');
  const s2 = await group('POST', { pid: B }, { action: 'pass-start', code, title: 'Kite', nBricks: 20, steps: 4, to: 2, moves: mv(2), model: model('Kite') }, store);   // an older app: no list, everyone
  assert.equal(s2.status, 200); const kite = s2.body.id;
  let gC = (await group('GET', { pid: C, code }, null, store)).body.group;
  assert.equal(gC.passes.length, 2); assert.equal(gC.passes.filter((p) => p.myTurn).length, 1, 'C: the Boat is C\'s turn, the Kite goes to A first');
  const pB = (await group('GET', { pid: B, code }, null, store)).body.group.passes.find((p) => p.id === boat);
  assert.equal(pB.inIt, false); assert.deepEqual(pB.builders.map((x) => x.label), [labels.A, lC]);
  assert.equal((await group('POST', { pid: B }, { action: 'pass-turn', code, id: boat, to: 6, moves: mv(3) }, store)).status, 409, 'B isn\'t in the Boat');
  // each one opens with its own model
  assert.equal((await group('GET', { pid: C, code, pass: 1, id: kite }, null, store)).body.model.name, 'Kite');
  assert.equal((await group('GET', { pid: C, code, pass: 1, id: boat }, null, store)).body.model.name, 'Boat');
  // an older app sees one: the one that's its turn
  assert.equal(gC.pass.id, boat); assert.equal((await group('GET', { pid: C, code, pass: 1 }, null, store)).body.model.name, 'Boat');
  const fin = await group('POST', { pid: C }, { action: 'pass-turn', code, id: boat, to: 6, moves: mv(3) }, store);
  assert.equal(fin.body.group.passes.find((p) => p.id === boat).done, true); assert.equal(fin.body.group.passes.find((p) => p.id === kite).done, false);
  // up to five going round at once
  for (let i = 0; i < 4; i++) assert.equal((await group('POST', { pid: A }, { action: 'pass-start', code, title: 'P' + i, nBricks: 30, steps: 6, to: 3, moves: mv(3), model: model('P') }, store)).status, 200);
  const six = await group('POST', { pid: A }, { action: 'pass-start', code, title: 'Six', nBricks: 30, steps: 6, to: 3, moves: mv(3), model: model('P') }, store);
  assert.equal(six.status, 409); assert.match(six.body.error, /5 puzzles going round/);
});

test('Pass the Puzzle: a crew\'s one puzzle from before 21 Nov still goes round', async () => {
  mem.clear();
  const A = 'a'.repeat(24), B = 'b'.repeat(24);
  const code = (await group('POST', { pid: A }, { action: 'create', name: 0 }, store)).body.group.code;
  await group('POST', { pid: B }, { action: 'join', code }, store); const k = (await group('GET', { pid: A, code }, null, store)).body.group.pending[0].k; await group('POST', { pid: A }, { action: 'approve', code, k }, store);
  // write it as the old server did: g.pass, and the model under the crew's one key
  const key = `group/${code}`, raw = mem.get(key); assert.ok(raw, 'the crew is stored under ' + key);
  const g = JSON.parse(raw.d);
  g.pass = { id: 'OLDPASS1', title: 'Old', nBricks: 10, steps: 4, chunk: 2, order: [A, B], turn: 1, page: 2, moves: [{ b: 0, x: 0, z: 0 }], by: A, at: 1, done: false, history: [{ id: A, from: 0, to: 2, at: 1 }] };
  await store.set(key, g, {}); await store.set(`gpass/${code}`, { name: 'Old', S: {}, photos: [{ name: 'Old', png: 'x' }] }, {});
  const gB = (await group('GET', { pid: B, code }, null, store)).body.group; assert.equal(gB.passes.length, 1); assert.equal(gB.passes[0].myTurn, true);
  assert.equal((await group('GET', { pid: B, code, pass: 1, id: 'OLDPASS1' }, null, store)).body.model.name, 'Old');
  const end = await group('POST', { pid: B }, { action: 'pass-turn', code, id: 'OLDPASS1', to: 4, moves: [{ b: 1, x: 1, z: 0 }] }, store);
  assert.equal(end.status, 200); assert.equal(end.body.group.passes[0].done, true);
});

import { handle as challenge } from '../netlify/functions/challenge/logic.mjs';
test('weekly board: entries only with the switch, generated names, clean first then stars, me flagged', async () => {
  mem.clear();
  const week = weekOf(Date.now()), A = 'a'.repeat(24), B = 'b'.repeat(24);
  await challenge('POST', {}, { action: 'weekly', week, ms: 60000, miss: 2, hint: 0, nBricks: 20 }, store);                       // no switch: counted, not listed
  await challenge('POST', { pid: A }, { action: 'weekly', week, ms: 60000, miss: 1, hint: 0, nBricks: 20, board: true, stars: 2 }, store);
  const r = await challenge('POST', { pid: B }, { action: 'weekly', week, ms: 90000, miss: 0, hint: 0, nBricks: 20, board: true, stars: 3 }, store);
  assert.equal(r.body.n, 3); assert.equal(r.body.board.length, 2); assert.equal(r.body.board[0].me, true); assert.equal(r.body.board[0].clean, true); assert.equal(r.body.board[1].stars, 2);
  const g = await challenge('GET', { weekly: week, board: '1', pid: A }, null, store); assert.equal(g.body.board[1].me, true); assert.match(g.body.board[0].name, /^[A-Z][a-z]+ [A-Z][a-z]+ \d{3}$/);
  const plain = await challenge('GET', { weekly: week }, null, store); assert.equal(plain.body.board, undefined);
});
test('weekly board: ratings out of 10 (scale:10) rank with old out-of-3 entries, and both scales come back', async () => {
  mem.clear();
  const week = weekOf(Date.now()), A = 'a'.repeat(24), B = 'b'.repeat(24), C = 'c'.repeat(24);
  await challenge('POST', { pid: A }, { action: 'weekly', week, ms: 60000, miss: 1, hint: 0, nBricks: 20, board: true, stars: 2 }, store);              // app 1.1: 2 of 3 = 8 of 10
  await challenge('POST', { pid: B }, { action: 'weekly', week, ms: 60000, miss: 1, hint: 0, nBricks: 20, board: true, stars: 9, scale: 10 }, store);
  const r = await challenge('POST', { pid: C }, { action: 'weekly', week, ms: 60000, miss: 3, hint: 0, nBricks: 20, board: true, stars: 7, scale: 10 }, store);
  assert.deepEqual(r.body.board.map((e) => e.rating), [9, 8, 7]);
  assert.deepEqual(r.body.board.map((e) => e.stars), [2, 2, 2], 'app 1.1 still gets stars out of 3');
});

test('family key: create → attach two pups → list → restore → delete one', async () => {
  mem.clear();
  const p1 = (await pup('POST', {}, { action: 'create', data: { world: { xp: 10, builds: { 'm:A:6': { n: 6, s: 3, t: 1, c: 1 } }, log: ['m:A:6'], decor: [], pupName: 2 } } }, store)).body.pup;
  const p2 = (await pup('POST', {}, { action: 'create', data: {} }, store)).body.pup;
  const k = (await pup('POST', {}, { action: 'family-create' }, store)).body.key; assert.match(k, /^[A-Z0-9]{12}$/);
  assert.equal((await pup('POST', { pid: p1 }, { action: 'family-attach', key: k }, store)).body.n, 1);
  assert.equal((await pup('POST', { pid: p2 }, { action: 'family-attach', key: k }, store)).body.n, 2);
  const l = await pup('POST', {}, { action: 'family-list', key: k }, store); assert.equal(l.body.pups.length, 2); assert.equal(l.body.pups[0].builds, 1); assert.equal(l.body.pups[0].pupName, 2);
  const r = await pup('POST', {}, { action: 'family-restore', key: k, pup: p1 }, store); assert.equal(r.body.data.world.xp, 10);
  assert.equal((await pup('POST', {}, { action: 'family-delete', key: k, pup: p2 }, store)).body.ok, true);
  assert.equal((await pup('POST', {}, { action: 'family-list', key: k }, store)).body.pups.length, 1);
  assert.equal((await pup('POST', {}, { action: 'family-list', key: 'NOPE' }, store)).status, 404);
});

import { handle as event } from '../netlify/functions/event/logic.mjs';
test('events: counts only, split by country and by iPhone app, Android app or website; reading needs the key', async () => {
  const st = (() => { const m = new Map(); return { async get(k) { return m.has(k) ? { data: JSON.parse(m.get(k)), etag: 'x' } : null; }, async set(k, d) { m.set(k, JSON.stringify(d)); return { modified: true }; } }; })();
  await event('POST', {}, { events: ['open_day', 'first_open'], p: 'app' }, st, { country: 'BM' });
  await event('POST', {}, { events: ['open_day', 'Bad Name!'] }, st, { country: 'US' });
  await event('POST', {}, { events: ['open_day'], p: 'spaceship' }, st, { country: 'BM' });
  await event('POST', {}, { events: ['open_day'], p: 'android' }, st, { country: 'US' });
  assert.equal((await event('GET', {}, null, st, { key: 'nope', adminKey: 'k' })).status, 403);
  const r = await event('GET', {}, null, st, { key: 'k', adminKey: 'k' });
  assert.equal(r.body.totals.open_day, 4); assert.equal(r.body.totals.first_open, 1); assert.equal(r.body.totals['Bad Name!'], undefined);
  assert.deepEqual(r.body.byPlatform.open_day, { app: 1, web: 2, android: 1 });
  const today = r.body.days[r.body.days.length - 1]; assert.deepEqual(today.c.open_day, { BM: 2, US: 2 });
});

test('pup: outfit (latest wins, only clean ids and colour numbers), the ten-build choice and the arrival are kept', () => {
  const w = (x) => ({ world: { builds: {}, log: [], ...x } });
  let m = merge(w({ wear: { neck: ['scarf', 2] }, wearAt: 100, pick: 'lighthouse' }), w({ wear: { head: ['beanie', 5], neck: ['<b>', 1], face: ['glasses', 99] }, wearAt: 200, arrived: 1, pick: 'castle' })).world;
  assert.deepEqual(m.wear, { head: ['beanie', 5] }); assert.equal(m.pick, 'lighthouse'); assert.equal(m.arrived, 1);
  m = merge(w({ wear: { neck: ['scarf', 2] }, wearAt: 300 }), w({ wear: {}, wearAt: 200 })).world; assert.deepEqual(m.wear, { neck: ['scarf', 2] });
});
test('pup: a decoration keeps where it was dragged, only if the player owns it', () => {
  const w = (x) => ({ world: { builds: {}, log: [], ...x } });
  const m = merge(w({ decor: ['bench'], pos: { 'decor:bench': [400, 520], 'decor:kite': [10, 10], 'decor:<x>': [1, 1] } }), w({ decor: ['flag'], pos: { 'decor:flag': [600, 300], 'decor:bench': [2000, 1] } })).world;
  assert.deepEqual(m.pos, { 'decor:bench': [400, 520], 'decor:flag': [600, 300] });
});
test('pup: the hardest longtail beaten on a Blitz build is kept', () => {
  const w = (lv) => ({ world: { builds: { 'm:Car:20': { n: 20, s: 1, k: 'blitz', t: 5, c: 1, lv } }, log: ['m:Car:20'] } });
  assert.equal(merge(w(2), w(0)).world.builds['m:Car:20'].lv, 2);
  assert.equal(merge(w(0), w(1)).world.builds['m:Car:20'].lv, 1);
});

// Rooms: a room with a host and players let in (Build together or a live Blitz race)
async function roomWith(mode, n, perTurn = 2) {
  const model = { name: 'Test', S: {}, photos: [{ name: 'p', view: 'front', png: 'data:,' }] };
  const c = await room('POST', {}, { action: 'create', name: 'H', mode, perTurn, nBricks: 12, title: 'Test', model }, store);
  const code = c.body.code, ids = [c.body.playerId];
  for (let k = 1; k < n; k++) {
    const j = await room('POST', {}, { action: 'join', code, name: 'P' + k }, store);
    const st = await room('GET', { code, pid: ids[0] }, null, store);
    await room('POST', {}, { action: 'admit', code, playerId: ids[0], k: st.body.state.waiting[0].k }, store);
    ids.push(j.body.playerId);
  }
  return { code, ids, start: () => room('POST', {}, { action: 'start', code, playerId: ids[0] }, store),
    move: (i, b) => room('POST', {}, { action: 'move', code, playerId: ids[i], b }, store),
    leave: (i) => room('POST', {}, { action: 'leave', code, playerId: ids[i] }, store),
    state: async () => (await room('GET', { code }, null, store)).body.state };
}
test('room: Leave room tells the server; their turns are skipped and the host passes on (Build together)', async () => {
  mem.clear();
  const r = await roomWith('classic', 3, 2); await r.start();
  await r.move(0, 0); await r.move(0, 1);                       // host's turn done → player 1
  assert.equal((await r.state()).turn, 1);
  await r.leave(0);                                             // the host leaves (not on their turn)
  let s = await r.state(); assert.equal(s.players[0].left, true); assert.equal(s.host, 1, 'host passes to the next player still in');
  await r.move(1, 2); await r.move(1, 3);                       // → player 2
  await r.move(2, 4); await r.move(2, 5);                       // → skips the host, back to player 1
  assert.equal((await r.state()).turn, 1);
  await r.leave(1);                                             // leaving on your own turn passes it on
  s = await r.state(); assert.equal(s.turn, 2); assert.equal(s.host, 2);
  const rejoin = await room('POST', {}, { action: 'join', code: r.code, name: 'H', playerId: r.ids[0] }, store);
  assert.match(rejoin.body.error || '', /left this game/);
});
test('room: before the start, a leaver is simply taken out', async () => {
  mem.clear();
  const r = await roomWith('classic', 3); await r.leave(0);
  const s = await r.state(); assert.equal(s.players.length, 2); assert.equal(s.host, 0);
});
test('room: a started race takes nobody new; a race finishes when everyone still in has placed their share', async () => {
  mem.clear();
  const r = await roomWith('blitz', 3); await r.start();
  const late = await room('POST', {}, { action: 'join', code: r.code, name: 'Late' }, store);
  assert.match(late.body.error || '', /already started/); assert.equal((await r.state()).players.length, 3);
  let s = await r.state(); assert.equal(s.quota, 4);
  // a race starts with 3-2-1 Go!: the first clock is parked 3 s ahead and no brick goes in before Go
  assert.ok(s.turnStart > Date.now() + 2000, 'the first clock starts after the countdown');
  const early = await r.move(0, 0); assert.match(early.body.error || '', /wait for Go/);
  const realNow = Date.now; Date.now = () => realNow() + 3500;
  try {
  for (let b = 0; b < 3; b++) await r.move(0, b);                // a Blitz turn is 3 bricks → player 1
  assert.equal((await r.state()).turn, 1);
  await r.leave(1);                                             // player 1 leaves on their turn → player 2
  s = await r.state(); assert.equal(s.turn, 2); assert.equal(s.finished, false);
  for (let b = 3; b < 6; b++) await r.move(2, b);                // → back to player 0 (player 1 skipped)
  assert.equal((await r.state()).turn, 0);
  await r.move(0, 6);                                           // player 0's share (4) done → player 2
  assert.equal((await r.state()).turn, 2);
  await r.move(2, 7);                                           // player 2's share done: everyone still in is done
  s = await r.state(); assert.equal(s.finished, true, 'done without the player who left'); assert.equal(s.moves.length, 12, 'Bloppit puts in the rest');
  } finally { Date.now = realNow; }
});
test('room: a full room counts only the players still in', async () => {
  mem.clear();
  const r = await roomWith('classic', 4); await r.start(); await r.leave(3);
  const j = await room('POST', {}, { action: 'join', code: r.code, name: 'New' }, store);
  assert.equal(j.body.waiting, true);
});

test('pup: Pippa’s puzzles from an older save (no seaV) move to their new places before merging, never mixing orders', () => {
  const old = { game: { sbest: { 0: 3, 3: 2, 11: 1 } } }, neu = { game: { seaV: 2, sbest: { 1: 3 } } };
  for (const [a, b] of [[old, neu], [neu, old]]) {
    const g = merge(a, cleanData(b)).game;
    assert.equal(g.seaV, 2);
    assert.deepEqual(g.sbest, { 0: 3, 1: 3, 3: 1, 4: 2, 6: 1, 11: 1, 14: 1 }, 'old 3 → 4, old 11 → 14; a finished beach keeps the three new ones');
  }
  assert.deepEqual(seaMigrate({ seaV: 2, sbest: { 3: 1 } }).sbest, { 3: 1 }, 'a new-order save is left alone');
  assert.deepEqual(seaMigrate({ best: { 1: 2 } }), { best: { 1: 2 }, seaV: 2 }, 'no Pippa scores: just marked');
});

test('crews: a second identical "Make the crew" in a row gives back the same crew; another name makes a new one; Tribe is a word', async () => {
  mem.clear(); const A = 'f'.repeat(24);
  const a = await group('POST', { pid: A }, { action: 'create', name: [22, 14, 2], puzzle: 0 }, store); assert.equal(a.body.group.name, 'Snappy Seahorse Squad');
  const b = await group('POST', { pid: A }, { action: 'create', name: [22, 14, 2], puzzle: 0 }, store);   // the double tap of 19 Nov 2026
  assert.equal(b.status, 200); assert.equal(b.body.group.code, a.body.group.code);
  assert.equal((await group('GET', { pid: A, mine: 1 }, null, store)).body.groups.length, 1);
  const t = await group('POST', { pid: A }, { action: 'create', name: [0, 1, 12], puzzle: 0 }, store); assert.equal(t.body.group.name, 'Brave Puffin Tribe');
  assert.notEqual(t.body.group.code, a.body.group.code);
  assert.equal((await group('GET', { pid: A, mine: 1 }, null, store)).body.groups.length, 2);
});

test('weekly board: a player counted before they had a Player Unique ID gets their row later, without being counted twice; a better re-build moves them up (14 Dec 2026)', async () => {
  mem.clear();
  const week = weekOf(Date.now()), A = 'c'.repeat(24), B = 'd'.repeat(24);
  assert.equal((await challenge('POST', { pid: A }, { action: 'weekly-board', week, clean: false, stars: 5, scale: 10, board: true }, store)).status, 404, 'nothing counted yet');
  await challenge('POST', { pid: B }, { action: 'weekly', week, ms: 60000, miss: 1, hint: 0, nBricks: 20, board: true, stars: 7, scale: 10 }, store);
  await challenge('POST', {}, { action: 'weekly', week, ms: 60000, miss: 2, hint: 0, nBricks: 20, board: true, stars: 6, scale: 10 }, store);   // counted, no ID: no row
  let g = await challenge('GET', { weekly: week, board: '1' }, null, store); assert.equal(g.body.n, 2); assert.equal(g.body.board.length, 1);
  assert.equal((await challenge('POST', {}, { action: 'weekly-board', week, clean: false, stars: 6, scale: 10 }, store)).status, 400, 'needs a Player Unique ID');
  let r = await challenge('POST', { pid: A }, { action: 'weekly-board', week, clean: false, stars: 6, scale: 10, board: true }, store);
  assert.equal(r.status, 200); assert.equal(r.body.board.length, 2); assert.equal(r.body.board[1].me, true);
  r = await challenge('POST', { pid: A }, { action: 'weekly-board', week, clean: false, stars: 4, scale: 10, board: true }, store);
  assert.equal(r.body.board.find((e) => e.me).rating, 6, 'a worse one never replaces it');
  r = await challenge('POST', { pid: A }, { action: 'weekly-board', week, clean: true, stars: 5, scale: 10, board: true }, store);
  assert.equal(r.body.board[0].me, true, 'clean goes first'); assert.equal(r.body.board[0].clean, true);
  g = await challenge('GET', { weekly: week }, null, store); assert.equal(g.body.n, 2, 'never counted twice'); assert.equal(g.body.clean, 0);
});

test('pup: world merge keeps the larger Galaxy Blocks from re-builds (14 Dec 2026)', () => {
  const w = merge({ world: { builds: { 'm:Duck:12': { n: 12, l: 0, t: 1, c: 3, g: 10 } } } }, cleanData({ world: { builds: { 'm:Duck:12': { n: 12, l: 1, t: 2, c: 2, g: 4 } } } })).world;
  assert.equal(w.builds['m:Duck:12'].g, 10); assert.equal(w.builds['m:Duck:12'].l, 0);
  const v = merge({ world: { builds: { 'm:Duck:12': { n: 12, l: 0, t: 1, c: 3, g: 3 } } } }, cleanData({ world: { builds: { 'm:Duck:12': { n: 12, l: 1, t: 2, c: 4, g: 9 } } } })).world;
  assert.equal(v.builds['m:Duck:12'].g, 9);
});

test('pup: the unlock sits with the player on the server, only the server sets it, and a save cannot', async () => {
  mem.clear();
  const c = await pup('POST', {}, { action: 'create', data: { world: { xp: 1, builds: {}, log: [], decor: [] } } }, store);
  const id = c.body.pup;
  let s = await pup('POST', { pid: id }, { action: 'save', data: { world: { xp: 2, builds: {}, log: [], decor: [] }, ent: 1 }, ent: 1 }, store);
  assert.equal(s.status, 200); assert.equal(s.body.ent, undefined, 'a device cannot unlock itself'); assert.ok(s.body.created > 0, 'the day the server first saw the player');
  assert.equal(s.body.data.ent, undefined);
  assert.equal((await pup('POST', { pid: id }, { action: 'unlock' }, store)).body.ent, undefined);
  assert.deepEqual(await grantUnlock(store, id, 'test', 5), { ok: true });
  assert.deepEqual(await grantUnlock(store, id, 'test', 6), { ok: true, already: true });
  assert.equal((await grantUnlock(store, 'nobody-here', 'test')).ok, false);
  s = await pup('POST', { pid: id }, { action: 'save', data: { world: { xp: 3, builds: {}, log: [], decor: [] } } }, store);
  assert.equal(s.body.ent, 1, 'a save keeps it'); assert.equal((await pup('GET', { pid: id }, null, store)).body.ent, 1);
});

import { createHmac as hmacFor } from 'node:crypto';
import { verifyPaddle, paddleHook } from '../netlify/functions/pay/logic.mjs';
test('pay: only a message with Paddle\'s signature unlocks a player; the checkout carries a reference, never the player\'s id; a refund locks again', async () => {
  mem.clear();
  const env = { secret: 'pdl_ntfset_test', price: 'pri_unlock' }, T = 1_800_000_000_000;
  const sign = (raw, ts = T / 1000, secret = env.secret) => `ts=${ts};h1=${hmacFor('sha256', secret).update(`${ts}:${raw}`).digest('hex')}`;
  const c = await pup('POST', {}, { action: 'create', data: { world: { xp: 1, builds: {}, log: [], decor: [] } } }, store);
  const id = c.body.pup;
  const ref = (await pup('POST', { pid: id }, { action: 'payref' }, store)).body.ref;
  assert.match(ref, /^[a-z0-9]{16}$/); assert.notEqual(ref, id); assert.ok(!id.includes(ref));
  assert.equal(await payRefPup(store, ref), id); assert.equal(await payRefPup(store, 'x'.repeat(16)), null);
  assert.equal((await pup('POST', { pid: 'a'.repeat(24) }, { action: 'payref' }, store)).status, 404);
  const done = (over = {}) => JSON.stringify({ event_type: 'transaction.completed', data: { id: 'txn_01hv8wptq8987qeep44cyrewp9', status: 'completed', custom_data: { ref }, items: [{ price: { id: 'pri_unlock' }, quantity: 1 }], ...over } });
  // the signature
  let raw = done();
  assert.equal(verifyPaddle(raw, sign(raw), env.secret, T), true);
  assert.equal(verifyPaddle(raw + ' ', sign(raw), env.secret, T), false, 'a changed body');
  assert.equal(verifyPaddle(raw, sign(raw, T / 1000, 'other'), env.secret, T), false, 'another secret');
  assert.equal(verifyPaddle(raw, sign(raw, T / 1000 - 3600), env.secret, T), false, 'an old message');
  assert.equal(verifyPaddle(raw, `ts=${T / 1000};h1=00;h1=${sign(raw).split('h1=')[1]}`, env.secret, T), true, 'two signatures while a secret rotates');
  assert.equal(verifyPaddle(raw, '', env.secret, T), false); assert.equal(verifyPaddle(raw, sign(raw), '', T), false);
  // not set up, unsigned, someone else's product
  assert.equal((await paddleHook(raw, sign(raw), store, { secret: '', price: '' }, T)).status, 503);
  assert.equal((await paddleHook(raw, 'ts=1;h1=abc', store, env, T)).status, 401);
  assert.equal((await pup('GET', { pid: id }, null, store)).body.ent, undefined);
  let other = done({ items: [{ price: { id: 'pri_something_else' } }] });
  assert.equal((await paddleHook(other, sign(other), store, env, T)).body.ignored, true);
  assert.equal((await pup('GET', { pid: id }, null, store)).body.ent, undefined);
  // the real one unlocks, once
  let r = await paddleHook(raw, sign(raw), store, env, T);
  assert.equal(r.status, 200); assert.equal(r.body.unlocked, true);
  assert.equal((await pup('GET', { pid: id }, null, store)).body.ent, 1);
  assert.equal((await paddleHook(raw, sign(raw), store, env, T)).body.already, true, 'Paddle may send it twice');
  assert.equal((await pup('POST', { pid: id }, { action: 'payref' }, store)).body.ent, 1, 'no second checkout for an unlocked player');
  // a purchase with no player is kept for Steff, and Paddle is told we have it
  const lost = done({ id: 'txn_01hv8wptq8987qeep44cyrewp8', custom_data: { ref: 'zzzzzzzzzzzzzzzz' } });
  r = await paddleHook(lost, sign(lost), store, env, T); assert.equal(r.status, 200); assert.equal(r.body.lost, true);
  assert.ok(mem.has('pay/lost/txn_01hv8wptq8987qeep44cyrewp8'));
  // a part refund changes nothing; a full one locks again
  const adj = (o) => JSON.stringify({ event_type: 'adjustment.updated', data: { id: 'adj_1', action: 'refund', status: 'approved', transaction_id: 'txn_01hv8wptq8987qeep44cyrewp9', ...o } });
  let a = adj({ type: 'partial' }); assert.equal((await paddleHook(a, sign(a), store, env, T)).body.ignored, true);
  a = adj({ status: 'pending_approval' }); assert.equal((await paddleHook(a, sign(a), store, env, T)).body.ignored, true);
  assert.equal((await pup('GET', { pid: id }, null, store)).body.ent, 1);
  a = adj({ type: 'full' }); assert.equal((await paddleHook(a, sign(a), store, env, T)).body.locked, true);
  assert.equal((await pup('GET', { pid: id }, null, store)).body.ent, undefined);
  // an unlock given another way is not taken by a Paddle refund
  await grantUnlock(store, id, 'apple:1'); assert.equal((await revokeUnlock(store, id, 'paddle:txn_x')).ok, false);
  assert.equal((await pup('GET', { pid: id }, null, store)).body.ent, 1);
});
