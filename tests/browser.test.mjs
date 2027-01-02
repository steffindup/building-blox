// End-to-end in headless Chromium against the dev server: node --test tests/browser.test.mjs
// Needs the playwright dev dependency and a Chromium (PLAYWRIGHT_CHROMIUM=/path/to/chrome, or playwright's own).
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { start } from './devserver.mjs';
let chromium; try { ({ chromium } = await import('playwright')); } catch { chromium = null; }

const PORT = 8799, BASE = `http://localhost:${PORT}/game/`;
let server, browser;
const launch = () => chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined, args: process.env.PLAYWRIGHT_ARGS ? process.env.PLAYWRIGHT_ARGS.split(' ') : ['--use-gl=swiftshader'] });
// Close a browser, but never wait more than 10 s for one that has stopped answering
const closeBrowser = async (b) => { if (b) await Promise.race([b.close().catch(() => {}), new Promise((r) => setTimeout(r, 10000))]); };
before(async () => { server = await start(PORT); });
// Every test gets a freshly started browser (about a second each). With one browser for the whole file, a browser that
// stopped answering (on GitHub's machine, once while a film played) made every test after it time out (9 Nov 2026).
beforeEach(async () => { if (!chromium) return; await closeBrowser(browser); browser = await launch(); });
const skip = () => !chromium;  // decided when the file loads; the browser itself starts before each test
after(async () => { await closeBrowser(browser); server?.close(); });

// Keep placing until the first build is really finished (slow machines), then let the home appear
async function finishFirst(page) {
  for (let i = 0; i < 30; i++) { if (await page.evaluate(() => (JSON.parse(localStorage.getItem('bloppit-world-v1') || '{}').log || []).length > 0)) break; await autoPlace(page, 1); }
  await page.waitForTimeout(5000);
}
async function open(url, { viewport = { width: 1000, height: 800 }, init, at, touch, slow } = {}) {
  const ctx = await browser.newContext({ viewport, acceptDownloads: true, ...(touch ? { isMobile: true, hasTouch: true } : {}) });
  await ctx.route('**/*', async (r) => { const u = r.request().url();
    if (slow && slow.files.some((f) => u.includes(f))) await new Promise((ok) => setTimeout(ok, slow.ms));   // a file that arrives late (a big model on a slow line)
    const f = ['three.min.js', 'OrbitControls.js', 'BufferGeometryUtils.js'].find((k) => u.endsWith(k));
    if (f && !u.includes('/vendor/')) return r.fulfill({ status: 302, headers: { location: `http://localhost:${PORT}/vendor/${f}` } });
    if (/fonts\.g/.test(u)) return r.fulfill({ status: 200, body: '', contentType: 'text/css' });
    r.continue(); });
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => { errors.push(e.message); if (process.env.STACKS) console.log('STACK', e.stack); });
  if (init) await page.addInitScript(init.fn, init.arg);
  if (at) await page.clock.setFixedTime(new Date(at));
  const u = url.replace(/^([^#]*)/, (m) => m + (m.includes('?') ? '&' : '?') + 'lite3d=1' + (/films=/.test(m) ? '' : '&films=0') + (/intros=/.test(m) ? '' : '&intros=0') + (/who=/.test(m) ? '' : '&who=0') + (/winter=/.test(m) ? '' : '&winter=0') + (/preview=/.test(m) ? '' : '&preview=0'));   // and no "what you're building" card, except in its own test   // winter off unless a test asks (the tests run in December too)   // and no first-time "how it works" guides, except in the tests about them   // a light 3D world: the test machine has no GPU; the island films only in the tests about them
  await page.goto(BASE + u, { waitUntil: 'load' }); await page.waitForTimeout(2500);
  return { page, ctx, errors, view: () => page.evaluate(() => [...document.querySelectorAll('section.view')].find((v) => !v.hidden)?.id), text: (sel) => page.evaluate((s) => document.querySelector(s)?.textContent.replace(/\s+/g, ' ').trim(), sel) };
}
const autoPlace = async (page, n) => { for (let i = 0; i < n; i++) { await page.evaluate(() => document.getElementById('autoBtn')?.click()); await page.waitForTimeout(1100); } };

// QC: no text is cut off (Steff, 21 Nov 2026: "add a QC check for incomplete text boxes"). Walks the main screens and
// dialogs at a phone, a small phone and a computer size and fails on any text that is clipped: shortened with "…",
// cut by a box that hides what overflows, clamped to fewer lines, or running off the side of the screen. Text in a
// box that scrolls doesn't count (it can be reached), nor the arrows at the ends of a row that scrolls sideways (the
// parts box's sort buttons). Approved exceptions: the top tab row (it scrolls, with arrows) and a long build message
// folded to one line on a phone (a tap opens it again).
const CLIP_SCAN = readFileSync(new URL('./clipscan.js', import.meta.url), 'utf8');
const CLIP_SKIP = ['#tabs', '.tabs', '#buildStage .status.brief'];
async function clipWalk(viewport, touch) {
  const seed = () => { if (localStorage.getItem('bloppit-world-v1')) return; const builds = {}, log = []; ['Heart', 'Frog', 'Boat', 'Kite'].forEach((n, i) => { const k = `m:${n}:10`; builds[k] = { n: 10, s: 3, l: 0, t: 1e12 + i, c: 1, k: 'quick' }; log.push(k); });
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ arrived: 1, pupAsked: true, pupName: 2, builds, log, decor: [], films: ['arrival'] })); localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 4, finished: 4, welcome: 1 })); };
  const t = await open('?nosplash=1&welcome=0', { viewport, touch, init: { fn: seed } });
  await t.page.addScriptTag({ content: CLIP_SCAN });
  const found = [];
  const step = async (name, fn, wait = 900, arg) => { await t.page.evaluate(fn, arg); await t.page.waitForTimeout(wait);
    for (const f of await t.page.evaluate((skip) => window.__clipScan({ skip, overOk: ['.sa-arr', '.tabs-arr'] }), CLIP_SKIP)) found.push(`${name}: "${f.text}" (${f.where}, cut ${f.how} by ${f.cutBy})`); };
  const close = () => t.page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  await step('home', () => window.bloppitHome());
  for (const tb of ['quick', 'island', 'game', 'brain', 'sea', 'blitz', 'cove', 'mp']) { await step('tab ' + tb, (tb) => document.getElementById('tab-' + tb).click(), tb === 'island' ? 3500 : 1500, tb); await close(); }   // the island's labels settle once the 3D view has its size   // a tab can open its own card; a child closes it before the next tap
  await step('the unlock: a locked part', () => { window.bloppitPay.set('locked'); window.bloppitPay.open('island'); }); await close();
  await step('the unlock: the grown-ups card', () => { window.bloppitPay.open('', true); }); await close();
  await step('the unlock: ready to buy', () => { window.bloppitPay.paddle({ env: 'sandbox', token: 'test_x', price: 'pri_x' }); window.bloppitPay.open('', true); }); await close(); await step('the unlock: thank you', () => { window.bloppitPay.paddle(null); document.getElementById('payTitle').textContent = 'Bloppit is unlocked'; document.getElementById('payKid').hidden = true; document.getElementById('payAdult').hidden = true; document.getElementById('payDone').hidden = false; document.getElementById('payDlg').showModal(); }); await close();
  await step('the unlock: the locked home page', () => { window.bloppitHome(); }); await t.page.evaluate(() => window.bloppitPay.set('trial')); await step('the unlock: the free week on the home page', () => { window.bloppitHome(); }); await t.page.evaluate(() => window.bloppitPay.set(''));
  await step('Bloppitmania coming soon', () => { window.bloppitHome(); document.getElementById('hmMania').click(); }); await close();
  await step('Bloppitmania dev list', () => { window.bloppitMania.load([{ week: '2027-03-01', name: 'A long Bloppitmania build name to wrap', who: 'Everyone', style: 'Build it clean', stage: 'final', bg: '#BFE3F5', ws: {}, rows: ['.R.', 'RRR', 'YYY'], cols: { R: '#C91A09', Y: '#F2CD37' } }]); window.bloppitMania.open(); window.bloppitMania.list(); }); await close();
  await step('Bloppitmania arena', () => { window.bloppitArena.open(); }, 2500); await step('Bloppitmania arena card', () => { window.bloppitArena.tip(0); }); await t.page.evaluate(() => { document.getElementById('arTip').hidden = true; });
  await t.page.evaluate(() => window.bloppitArena.fly(5, 0)); await t.page.waitForFunction(() => document.getElementById('arTagB').style.visibility !== 'hidden' && window.bloppitArena.state().world, null, { timeout: 60000 });   // the tags show once a frame has placed them
  await step('Bloppitmania arena: Bloppitopia across the water', () => {}, 300); await step('Bloppitmania arena: Bloppitopia locked', () => { window.bloppitArena.lock(true); }, 1500); await t.page.evaluate(() => { window.bloppitArena.lock(false); window.bloppitArena.close(); });
  await step('Play with Friends', () => { window.bloppitHome(); document.querySelector('.hm-tile[data-go="mp"]').click(); });
  await step('Race a Friend', () => document.querySelector('[data-go-race]').click());
  await step('Race a Friend: preview puzzle', () => { const m = document.getElementById('bzModel'); m.value = m.querySelector('optgroup option').value; document.querySelector('[data-pz-preview="#bzModel"]').click(); }, 1500);
  await t.page.evaluate(() => { const x = document.querySelector('.pv-gate .go-btn'); if (x) x.click(); });
  await step('Team Build', () => { window.bloppitHome(); document.querySelector('.hm-tile[data-go="mp"]').click(); document.querySelector('.hm-tile[data-sub="start"]').click(); });
  await step('Team Build: preview puzzle', () => { const m = document.getElementById('mpModel'); m.value = m.querySelector('optgroup option').value; document.querySelector('[data-pz-preview="#mpModel"]').click(); }, 1500);
  await t.page.evaluate(() => { const x = document.querySelector('.pv-gate .go-btn'); if (x) x.click(); });
  await step('Team Build lobby', () => document.getElementById('mpCreate').click(), 2500);
  await step('left the room', () => document.getElementById('mpLeave').click(), 1200);
  await step('Join a Game', () => { window.bloppitHome(); document.querySelector('.hm-tile[data-go="mp"]').click(); document.querySelector('.hm-tile[data-sub="join"]').click(); });
  await step('Your Crews', () => { window.bloppitHome(); document.querySelector('.hm-tile[data-go="crew"]').click(); }, 1500);
  await step('new crew', () => document.getElementById('crewNew').click());
  // the name is picked at random, so check the widest word in each box too (30 Nov 2026: "Lighthouse" didn't fit on a small phone)
  await step('new crew, widest words', () => { const cx = document.createElement('canvas').getContext('2d');
    [0, 1, 2].forEach((i) => { const sel = document.getElementById('crewW' + i); cx.font = getComputedStyle(sel).font; let best = 0, w = -1;
      [...sel.options].forEach((o, k) => { const m = cx.measureText(o.text).width; if (m > w) { w = m; best = k; } }); sel.selectedIndex = best; }); }, 300);
  await step('crew page', async () => { document.getElementById('crewMake').click(); for (let i = 0; i < 40 && !/[A-Z0-9]{6}/.test(document.querySelector('#crewOpen .cc')?.textContent || ''); i++) await new Promise((r) => setTimeout(r, 200)); }, 1200);
  await step('crew: preview puzzle', () => { const x = document.querySelector('[data-pz-preview]'); if (x) x.click(); }, 1200);   // only shows once the crew has a second builder
  await t.page.evaluate(() => { const x = document.querySelector('.pv-gate .go-btn'); if (x) x.click(); });
  await step('Weekly page', () => { window.bloppitHome(); document.querySelector('[data-go="daily"]').click(); }, 1500);
  await step('Weekly build', () => document.getElementById('dyGo').click(), 3500);
  await step('Weekly halfway, back on its page', async () => { for (let i = 0; i < 4; i++) { window.bloppitPlaceRight(); await new Promise((r) => setTimeout(r, 150)); } document.getElementById('tab-game').click(); }, 1500);
  await step('player menu', () => document.getElementById('whoBtn').click());
  await step('Grown-ups', () => document.getElementById('whoGrown').click(), 1500); await close();
  await step('How to Play', () => { window.bloppitHome(); document.getElementById('hmHow').click(); }, 1500); await close();
  await step('Trail build', () => window.bloppitLevel('otter', 0), 2000);
  await step('Trail build, later', () => 0, 5000);
  await step('parts box', () => document.getElementById('openBox').click(), 1200);
  await step('mirror puzzle', () => window.bloppitLevel('sea', 0), 2500);
  await step('Trail finish card', async () => { window.bloppitLevel('otter', 1); for (let i = 0; i < 150; i++) { const d = document.querySelector('dialog[open]'); if (d && d.id !== 'mathDlg') break; if (d) d.close(); window.bloppitPlaceRight(); await new Promise((r) => setTimeout(r, 100)); } await new Promise((r) => setTimeout(r, 6500)); }, 1000); await close();
  await step('Bloppitopia', () => document.getElementById('tab-island').click(), 3000);
  await step('Build Anything', () => document.getElementById('tab-cove').click(), 1500);
  await step('Blitz race against Swoop', async () => { document.getElementById('tab-blitz').click(); await new Promise((r) => setTimeout(r, 800)); document.getElementById('bzCpuGo').click(); await new Promise((r) => setTimeout(r, 3500)); [...document.querySelectorAll('button')].find((b) => /Let.s go/.test(b.textContent) && b.offsetParent)?.click(); }, 4500);
  const errors = t.errors.slice(); await t.ctx.close();
  return { found, errors };
}
for (const [label, vp, touch] of [['a phone', { width: 390, height: 844 }, true], ['a small phone', { width: 360, height: 740 }, true], ['a computer', { width: 1280, height: 800 }, false]]) {
  test(`QC: no text is cut off on any main screen, on ${label} (21 Nov 2026)`, { skip: skip(), timeout: 240000 }, async () => {
    const { found, errors } = await clipWalk(vp, touch);
    assert.deepEqual(found, [], 'text cut off:\n' + found.join('\n'));
    assert.deepEqual(errors, []);
  });
}

test('a finished Weekly: Done on its card goes to the home page, where the Weekly tile says done (30 Nov 2026)', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&welcome=0', { viewport: { width: 390, height: 844 }, touch: true, init: { fn: () => { localStorage.setItem('bloppit-world-v1', JSON.stringify({ arrived: 1, pupAsked: true, pupName: 2, builds: {}, log: [], decor: [] })); localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 2, finished: 2, welcome: 1 })); } } });
  await t.page.evaluate(() => { window.bloppitHome(); document.querySelector('[data-go="daily"]').click(); }); await t.page.waitForTimeout(1200);
  await t.page.evaluate(() => document.getElementById('dyGo').click()); await t.page.waitForFunction(() => document.getElementById('mpBar') && !document.getElementById('mpBar').hidden, null, { timeout: 15000 });
  for (let i = 0; i < 80; i++) { if (await t.page.evaluate(() => document.getElementById('trialDlg').open)) break; await t.page.evaluate(() => window.bloppitPlaceRight()); await t.page.waitForTimeout(250); }
  await t.page.waitForFunction(() => document.getElementById('trialDlg').open && !document.getElementById('trDone').hidden, null, { timeout: 20000 });
  await t.page.evaluate(() => document.getElementById('trDone').click());
  await t.page.waitForFunction(() => !document.getElementById('view-home').hidden, null, { timeout: 5000 });
  assert.match(await t.text('#view-home'), /: (done|clean) ✓/);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('a half-built Weekly stays a Weekly: Frog Forest goes back to its page, with Back to the build and Start again, and never a clock (21 Nov 2026)', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&welcome=0', { viewport: { width: 390, height: 844 }, touch: true, init: { fn: () => { localStorage.setItem('bloppit-world-v1', JSON.stringify({ arrived: 1, pupAsked: true, pupName: 2, builds: {}, log: [], decor: [] })); localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 2, finished: 2, welcome: 1 })); } } });
  await t.page.evaluate(() => { window.bloppitHome(); document.querySelector('[data-go="daily"]').click(); }); await t.page.waitForTimeout(1200);
  await t.page.evaluate(() => document.getElementById('dyGo').click()); await t.page.waitForFunction(() => document.getElementById('mpBar') && !document.getElementById('mpBar').hidden, null, { timeout: 15000 });
  for (let i = 0; i < 3; i++) { await t.page.evaluate(() => window.bloppitPlaceRight()); await t.page.waitForTimeout(400); }
  const n = +(await t.text('#mpBar')).match(/(\d+) of \d+ placed/)[1]; assert.ok(n >= 1);
  // the bar: Bibi, not a clock; no "Room" button
  assert.equal(await t.page.evaluate(() => !!document.querySelector('#mpCodeBadge img[alt="Bibi"]')), true);
  assert.doesNotMatch(await t.text('#mpBar'), /⏱|Room\b/); assert.equal(await t.page.evaluate(() => document.querySelectorAll('#mpBar [data-clk]').length), 0, 'no clock in the bar');
  // like a child: Frog Forest, mid-Weekly
  await t.page.evaluate(() => document.getElementById('tab-game').click()); await t.page.waitForTimeout(1200);
  assert.equal(await t.view(), 'view-daily', 'back on the Weekly page, not Blitz');
  assert.match(await t.text('#dyMsg'), /Finish this week’s Bloppit, or tap Start again here, to play the levels/);
  assert.equal(await t.text('#dyGo'), 'Back to the build'); assert.equal(await t.page.evaluate(() => document.getElementById('dyAgain').hidden), false);
  assert.match(await t.text('#dyInfo'), new RegExp(`You’ve placed ${n} of \\d+\\.`));
  // Back to the build carries on where it was
  await t.page.evaluate(() => document.getElementById('dyGo').click()); await t.page.waitForTimeout(1200);
  assert.equal(await t.view(), 'view-build'); assert.match(await t.text('#mpBar'), new RegExp(`\\D${n} of \\d+ placed`));
  // the race page, if a child goes there, doesn't call it a race or show a clock
  await t.page.evaluate(() => document.getElementById('tab-blitz').click()); await t.page.waitForTimeout(1000);
  const lobby = await t.page.evaluate(() => document.getElementById('mpModelInfo')?.offsetParent ? document.getElementById('mpModelInfo').textContent + ' | ' + document.getElementById('mpGoBuild').textContent + ' | ' + document.getElementById('mpLeave').textContent + ' | ' + document.getElementById('mpList').textContent : '');
  if (lobby) { assert.doesNotMatch(lobby, /clock|race|seconds|\d:\d\d/i); assert.match(lobby, /No clock/); }
  // Your Crews opens beside a half-built Weekly (29 Dec 2026: it opened the Weekly page), and the Weekly still waits
  await t.page.evaluate(() => { window.bloppitHome(); document.querySelector('.hm-tile[data-go="crew"]').click(); }); await t.page.waitForTimeout(1200);
  assert.equal(await t.view(), 'view-mp', 'Your Crews, not the Weekly page'); assert.equal(await t.page.evaluate(() => document.getElementById('view-mp').dataset.sub), 'crews');
  assert.equal(await t.page.evaluate(() => document.getElementById('view-mp').classList.contains('in-room')), false, 'no room lobby on the Crews page');
  await t.page.evaluate(() => { window.bloppitHome(); document.querySelector('[data-go="daily"]').click(); }); await t.page.waitForTimeout(1000);
  assert.equal(await t.text('#dyGo'), 'Back to the build'); assert.match(await t.text('#dyInfo'), new RegExp(`You’ve placed ${n} of \\d+\\.`));
  // Start again starts from the first brick
  await t.page.evaluate(() => { window.bloppitHome(); document.querySelector('[data-go="daily"]').click(); }); await t.page.waitForTimeout(1000);
  await t.page.evaluate(() => document.getElementById('dyAgain').click()); await t.page.waitForTimeout(3000);
  assert.equal(await t.view(), 'view-build'); assert.match(await t.text('#mpBar'), /\D0 of \d+ placed/);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('first visit: name the otter first, then the arrival film, which can be skipped straight to the home', { skip: skip() }, async () => {
  const t = await open('?nosplash=1');
  await t.page.evaluate(() => document.getElementById('hmCont').click());
  // the otter gets its colour and name before it sails: no film yet
  await t.page.waitForFunction(() => document.getElementById('pupDlg').open, null, { timeout: 10000 });
  assert.match(await t.text('#pupTitle'), /Meet your otter/); assert.match(await t.text('#pupLead'), /about to sail to Bloppitopia and meet Bloppit/);
  assert.equal(await t.page.evaluate(() => !document.querySelector('.is3-cine')), true);
  await t.page.evaluate(() => document.getElementById('pupSuggest').click()); await t.page.waitForTimeout(200);
  assert.match(await t.text('#pupLater'), /Set sail/);
  const nm = await t.page.evaluate(() => document.getElementById('pupSuggest').textContent.replace('Call it ', ''));
  await t.page.evaluate(() => document.getElementById('pupLater').click());
  await t.page.waitForFunction(() => !!document.querySelector('#isWorld .is3-cine .cn-skip'), null, { timeout: 10000 }); await t.page.waitForTimeout(800);
  // the arrival is the film (public/video/arrival.mp4), playing
  assert.equal(await t.page.evaluate(() => { const v = document.querySelector('#isWorld .is3-cine video.cn-film'); return !!v && /\/video\/arrival\.mp4(\?v=\w+)?$/.test(v.src) && !!window.bloppitIsland3().cine.film; }), true);
  const t0 = Date.now(); await t.page.evaluate(() => document.querySelector('#isWorld .is3-cine .cn-skip').click());
  await t.page.waitForFunction((nm) => (document.querySelector('#isWorld .is3-banner')?.textContent || '').includes(`${nm} has arrived`), nm, { timeout: 6000 });
  // then straight to the home: no card after the trip
  await t.page.waitForFunction(() => /Build our first home/.test(document.querySelector('#isWorld .is3-play')?.textContent || ''), null, { timeout: 8000 });
  assert.ok(Date.now() - t0 < 8000); assert.equal(await t.page.evaluate(() => document.getElementById('pupDlg').open), false);
  assert.equal(await t.page.evaluate(() => document.getElementById('view-island').classList.contains('cine')), false);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('films on a phone cover the whole page (above the menu bar) and offer ⛶ Full screen; upright or sideways', { skip: skip() }, async () => {
  for (const viewport of [{ width: 393, height: 852 }, { width: 852, height: 393 }]) {
    const t = await open('?nosplash=1&films=1', { viewport, touch: true });
    await t.page.evaluate(() => document.getElementById('hmCont').click());
    await t.page.waitForFunction(() => document.getElementById('pupDlg').open, null, { timeout: 10000 });
    await t.page.evaluate(() => document.getElementById('pupSuggest').click()); await t.page.waitForTimeout(200);
    await t.page.evaluate(() => document.getElementById('pupLater').click());
    await t.page.waitForFunction(() => !!document.querySelector('.is3-cine video.cn-film'), null, { timeout: 10000 }); await t.page.waitForTimeout(1500);
    assert.deepEqual(await t.page.evaluate(() => window.bloppitFilmBig()), { page: true, parent: true, full: true }, JSON.stringify(viewport));
    const r = await t.page.evaluate(() => { const b = document.querySelector('.is3-cine').getBoundingClientRect(), top = document.elementFromPoint(innerWidth / 2, 20); return { w: b.width, h: b.height, top: !!top?.closest('.is3-cine') }; });
    assert.ok(r.w >= viewport.width - 1 && r.h >= viewport.height - 1 && r.top, 'the film is over the whole page, menu bar too');
    // the film's layer is taken away 0.8 s after Skip by a timer; on a busy machine that timer ran up to 5 s late, so a
    // fixed 1.6 s wait failed about one run in six. Wait for it to go, and fail only if it never does.
    await t.page.evaluate(() => document.querySelector('.is3-cine .cn-skip').click());
    await t.page.waitForFunction(() => !document.body.classList.contains('film-on') && !document.querySelector('.is3-cine.page'), null, { timeout: 20000 });
    assert.deepEqual(t.errors, []); await t.ctx.close();
  }
});

test('My films: the locked film shown is the one closest to unlocking (15 Blitz races won: the Grand Prix film, not Frog Forest\'s)', { skip: skip() }, async () => {
  const seed = { fn: () => { if (localStorage.getItem('bloppit-world-v1')) return; const builds = {}, log = []; for (let i = 0; i < 15; i++) { const k = `m:Race${i}:10`; builds[k] = { n: 10, s: 2, t: 1e12 + i, c: 1, k: 'blitz', lv: 2 }; log.push(k); }
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ xp: 50, bonus: 0, builds, log, decor: [], pupName: 3, pupAsked: true, isle: 1, arrived: 1, films: ['frog-arrival', 'brainpeak-arrival', 'sunrise-arrival', 'blitzbay-arrival', 'brickworks-arrival'] }));
    localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 5, finished: 5, welcome: 1 })); } };
  const t = await open('?nosplash=1&welcome=0', { init: seed });
  await t.page.evaluate(() => document.getElementById('hmFilms').click()); await t.page.waitForTimeout(400);
  // 15 races open a mid-island slot, and Blitz Bay is the only island built on: its Midway film is the next to come
  assert.match(await t.text('#filmList button[disabled]'), /8½ · \?\?\?.*Keep building on Blitz Bay/);
  await t.page.evaluate(() => { document.getElementById('filmsDlg').close(); localStorage.setItem('bloppit-seen3-v1', JSON.stringify([...(JSON.parse(localStorage.getItem('bloppit-seen3-v1') || '[]')), 'mid:blitzbay'])); });
  // once it has played: the Grand Prix film, not Frog Forest's (never built on)
  await t.page.evaluate(() => document.getElementById('hmFilms').click()); await t.page.waitForTimeout(400);
  const lock = await t.text('#filmList button[disabled]');
  assert.match(lock, /09 · \?\?\?.*Win the Grand Prix/);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('My films: hidden until the arrival film is unlocked, then plays it again from the menu', { skip: skip() }, async () => {
  const t = await open('?nosplash=1');
  assert.equal(await t.page.evaluate(() => document.getElementById('hmFilms')?.hidden ?? true), true);
  // the menu's first choices: Quick play (where My films was) brings the Solo tiles into view
  assert.equal(await t.page.evaluate(() => document.getElementById('hmQuick').hidden), false);
  await t.ctx.close();
  const u = await open('?nosplash=1', { init: { fn: () => { if (!localStorage.getItem('bloppit-world-v1')) localStorage.setItem('bloppit-world-v1', JSON.stringify({ arrived: 1, pupAsked: true, pupName: 2, builds: {}, log: [], decor: [] })); } } });
  const shot = (n) => process.env.SHOTS ? u.page.screenshot({ path: `${process.env.SHOTS}/films-${n}.png` }) : null;
  assert.equal(await u.page.evaluate(() => document.getElementById('hmFilms').hidden), false);
  assert.match(await u.text('#hmFilmsS'), /1 film to watch again/); await shot(1);
  assert.equal(await u.page.evaluate(() => !!document.querySelector('#hmWorld #hmFilms')), true, 'My films sits in the Bloppitopia tile');
  // arrived but nothing built yet: the menu still leads back to the island
  assert.equal(await u.page.evaluate(() => document.getElementById('hmWorld').hidden), false);
  await u.page.evaluate(() => document.getElementById('hmFilms').click()); await u.page.waitForTimeout(400);
  assert.equal(await u.page.evaluate(() => document.getElementById('filmsDlg').open), true);
  assert.match(await u.text('#filmNow'), /01 · Welcome to Bloppitopia/);
  await u.page.evaluate(() => document.querySelector('#filmList [data-film="arrival"]').click());
  await u.page.waitForFunction(() => { const v = document.getElementById('filmVid'); return /\/video\/arrival\.mp4(\?v=\w+)?$/.test(v.src) && v.currentTime > 0.3; }, null, { timeout: 10000 }); await shot(2);
  await u.page.evaluate(() => document.getElementById('filmsClose').click()); await u.page.waitForTimeout(300);
  assert.equal(await u.page.evaluate(() => !document.getElementById('filmsDlg').open && document.getElementById('filmVid').paused), true);
  assert.deepEqual(u.errors, []); await u.ctx.close();
});

test('first visit: with ?film=0 the arrival made in the game plays instead of the film', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&film=0');
  await t.page.evaluate(() => document.getElementById('hmCont').click());
  // "Pick later" sets sail too, and the card doesn't come back after the trip
  await t.page.waitForFunction(() => document.getElementById('pupDlg').open, null, { timeout: 10000 });
  await t.page.evaluate(() => document.getElementById('pupLater').click());
  // wait for the arrival to be under way (not a fixed 1.5 s: GitHub's machine is slower, 10 Nov), then check it is the made-in-game one
  await t.page.waitForFunction(() => window.bloppitIsland3 && window.bloppitIsland3().cine && window.bloppitIsland3().cine.t > 0.5, null, { timeout: 15000 });
  assert.equal(await t.page.evaluate(() => !document.querySelector('.is3-cine video')), true);
  await t.page.evaluate(() => document.querySelector('#isWorld .is3-cine .cn-skip').click());
  await t.page.waitForFunction(() => /Build our first home/.test(document.querySelector('#isWorld .is3-play')?.textContent || ''), null, { timeout: 8000 });
  assert.equal(await t.page.evaluate(() => document.getElementById('pupDlg').open), false);
  // with no name yet the films call it "pup"
  assert.equal(await t.page.evaluate(() => window.bloppitFilmLine('We did it, {name}!')), 'We did it, pup!');
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('first visit: Start here → name the otter → a boat brings it → Build our first home → the home appears', { skip: skip() }, async () => {
  const t = await open('?nosplash=1'); const shot = (n) => process.env.SHOTS ? t.page.screenshot({ path: `${process.env.SHOTS}/first-${n}.png` }) : null;
  assert.equal(await t.view(), 'view-home'); assert.match(await t.text('#hmContT'), /Start here: meet your otter/);
  await t.page.evaluate(() => document.getElementById('hmCont').click());
  // first the otter's look and name, on the island, before it sails
  await t.page.waitForFunction(() => document.getElementById('pupDlg').open, null, { timeout: 10000 }); await t.page.waitForTimeout(500); await shot(1);
  assert.equal(await t.view(), 'view-island');
  assert.equal(await t.page.evaluate(() => !!document.querySelector('.is3-cine') || document.getElementById('view-island').classList.contains('cine')), false);
  assert.match(await t.text('#pupTitle'), /Meet your otter/); assert.equal(await t.page.evaluate(() => document.getElementById('pupSuggest').hidden), false);
  // the otter's brick: one stud, never red; the colour follows the pick
  assert.equal(await t.page.evaluate(() => document.querySelectorAll('#pupPic .pupfig path[opacity]').length), 1);
  await t.page.evaluate(() => document.querySelector('#pupCols [data-col="2"]').click()); await t.page.waitForTimeout(200);
  assert.match(await t.page.evaluate(() => document.querySelector('#pupPic .pupfig path:nth-of-type(2)').getAttribute('fill')), /^rgb\(31,/);
  await t.page.evaluate(() => document.querySelector('#pupOutfit [data-out="scarf"]').click());
  // naming it yourself is the main way, taken as you type: no letters is refused, digits and symbols are dropped
  await t.page.fill('#pupIn', '7!'); await t.page.waitForTimeout(200);
  assert.equal(await t.page.evaluate(() => document.getElementById('pupErr').hidden), false); assert.match(await t.text('#pupLater'), /Pick later/);
  await t.page.fill('#pupIn', 'Captain Fizz!7'); await t.page.waitForTimeout(300);
  // the card stays open while typing: the look can still change, and "Set sail!" finishes
  assert.equal(await t.page.evaluate(() => document.getElementById('pupDlg').open && document.getElementById('pupErr').hidden && !document.querySelector('#pupOwn button')), true);
  assert.match(await t.text('#pupTitle'), /Meet Captain Fizz!/); assert.match(await t.text('#pupLater'), /Set sail/);
  await t.page.evaluate(() => document.getElementById('pupLater').click()); await t.page.waitForTimeout(2200); await shot(2);
  assert.equal(await t.page.evaluate(() => document.getElementById('pupDlg').open), false);
  // then the arrival plays like a film: a Skip button, over the island
  assert.equal(await t.page.evaluate(() => !!document.querySelector('#isWorld .is3-cine .cn-skip') && document.getElementById('view-island').classList.contains('cine')), true);
  await t.page.waitForFunction(() => /Build our first home/.test(document.querySelector('#isWorld .is3-play')?.textContent || ''), null, { timeout: 45000 }); await t.page.waitForTimeout(500); await shot(3);
  assert.equal(await t.page.evaluate(() => !!document.querySelector('.is3-cine') || document.getElementById('view-island').classList.contains('cine') || document.getElementById('pupDlg').open), false);
  // Bloppit shows the unfinished home, and there is one button
  assert.match(await t.text('#isWorld .is3-play'), /Build our first home/);
  assert.ok(await t.page.evaluate(() => window.bloppitIslandPoint('pup')));
  let w = JSON.parse(await t.page.evaluate(() => localStorage.getItem('bloppit-world-v1')));
  assert.equal(w.pupText, 'Captain Fizz'); assert.equal(w.pupName, -1); assert.equal(w.pupColor, 2); assert.equal(w.arrived, 1); assert.equal(w.wear.neck[0], 'scarf');
  await t.page.evaluate(() => document.querySelector('#isWorld .is3-play').click()); await t.page.waitForTimeout(1500);
  assert.equal(await t.view(), 'view-build'); const m = (await t.text('#progress')).match(/0 of (\d+)/); assert.ok(m && +m[1] >= 4 && +m[1] <= 14, 'a short first build');
  await shot(4); await autoPlace(t.page, +m[1]);
  // straight back home: the cottage appears
  await t.page.waitForFunction(() => /You built your home/.test(document.querySelector('#isWorld .is3-banner')?.textContent || ''), null, { timeout: 15000 }); await shot(5);
  assert.equal(await t.view(), 'view-island');
  assert.equal(await t.page.evaluate(() => document.getElementById('isIntro').hidden), true);
  await t.page.waitForTimeout(6000); await shot(6);
  w = JSON.parse(await t.page.evaluate(() => localStorage.getItem('bloppit-world-v1')));
  assert.equal(w.log.length, 1); assert.equal(w.builds[`m:Little house:${m[1]}`].s, 3);
  // the first home build became the cottage: it doesn't also stand on the island as a model
  assert.equal(await t.page.evaluate(() => { let n = 0; window.bloppitIsland3().world.traverse((x) => { if (/^model:m:Little house/.test(x.userData.info || '')) n++; }); return n; }), 0);
  assert.match(await t.text('#buildsGrid'), /Your home/);
  assert.match(await t.text('#isStage'), /Captain Fizz · Level 1 Pup/); assert.match(await t.text('#isNext'), /Home Island|mist/);
  await t.page.goto(BASE + '?nosplash=1'); await t.page.waitForTimeout(2500);
  assert.equal(await t.view(), 'view-home'); assert.equal(await t.page.evaluate(() => document.getElementById('hmCont').hidden), true);
  // from now on the island leads: first on the menu
  assert.equal(await t.page.evaluate(() => { const w = document.getElementById('hmWorld'); return !w.hidden && !!w.querySelector('.hw-isle img, .hw-isle svg') && w.compareDocumentPosition(document.getElementById('hmCont')) === Node.DOCUMENT_POSITION_FOLLOWING; }), true);
  assert.match(await t.text('#hmWorld'), /Captain Fizz/);
  // bloppit.com is a website now (7 Nov 2026): no island takeover, one Play Bloppit button to the game
  await t.page.goto(new URL('/', BASE).href); await t.page.waitForTimeout(1500);
  assert.match(await t.text('.hero h1'), /Build it/); assert.equal(await t.page.getAttribute('header .btn.play', 'href'), '/game/');
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('a finger on the brick in hand slides the brick, and the view stays still', { skip: skip() }, async () => {
  const t = await open('?nosplash=1#island', { viewport: { width: 402, height: 874 }, touch: true, init: { fn: () => { if (!localStorage.getItem('bloppit-world-v1')) localStorage.setItem('bloppit-world-v1', JSON.stringify({ arrived: 1, pupAsked: true, pupName: 2, builds: {}, log: [], decor: [] })); } } });
  await t.page.evaluate(() => document.querySelector('#isWorld .is3-play').click()); await t.page.waitForTimeout(1500);
  await autoPlace(t.page, 4);
  const g = await t.page.evaluate(() => window.bloppitGhost()); assert.ok(g, 'a brick in hand');
  const cdp = await t.ctx.newCDPSession(t.page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, radiusX: 12, radiusY: 12 }] });
  const slide = async (x0, y0, dx, dy) => { await touch('touchStart', x0, y0); for (let i = 1; i <= 10; i++) { await touch('touchMove', x0 + dx * i, y0 + dy * i); await t.page.waitForTimeout(50); } await touch('touchEnd'); await t.page.waitForTimeout(700); };
  // the brick in hand starts beside the build, not on top of it
  const pl = await t.page.evaluate(() => window.bloppitPlacedBoxes());
  assert.ok(pl.length && !pl.some((b) => g.ax < b.x + b.sx && g.ax + g.sx > b.x && g.az < b.z + b.sz && g.az + g.sz > b.z), 'the brick in hand is clear of the build');
  // press a little off the brick's middle (a fingertip) and slide it in towards the middle of the stage
  const mid = await t.page.evaluate(() => { const r = document.querySelector('#view-build canvas').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await slide(g.x + 18, g.y + 12, Math.sign(mid.x - g.x) * 9, Math.sign(mid.y - g.y) * 4);
  const g2 = await t.page.evaluate(() => window.bloppitGhost());
  assert.ok(g2.ax !== g.ax || g2.az !== g.az, 'the brick moved'); assert.deepEqual(g2.cam, g.cam, 'the view did not turn');
  // sliding away from the brick still turns the view
  await slide(60, 200, 10, 0);
  const g3 = await t.page.evaluate(() => window.bloppitGhost());
  assert.notDeepEqual(g3.cam, g2.cam); assert.deepEqual([g3.ax, g3.az], [g2.ax, g2.az]);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

// "Real hands": a whole build done only with clicks, like a player (Steff, 9 Nov 2026). Open the parts box, click the
// brick, Take it, turn it with Rotate if it faces the wrong way, point at its spot and click. The only help from the game
// is read-only: where the next brick's spot is on screen. Big Ben, so it includes turning bricks and the clock dial.
test('Real hands: Big Ben built start to finish with clicks only (parts box, Take, Rotate, click the spot)', { skip: skip(), timeout: 900000 }, async () => {
  const seed = { fn: () => { localStorage.setItem('bloppit-world-v1', JSON.stringify({ arrived: 1, pupAsked: true, pupName: 2, builds: {}, log: [], decor: [] })); } };
  const t = await open('?nosplash=1&welcome=0&weekly=2026-11-09', { init: seed, viewport: { width: 1100, height: 850 } });
  const { page } = t;
  await page.waitForFunction(() => /^(Go!|Take your time)/.test(document.getElementById('status').textContent), null, { timeout: 30000 });
  const placed = () => page.evaluate(() => { const m = document.body.innerText.match(/(\d+) of (\d+) placed/i); return m ? [+m[1], +m[2]] : null; });
  let turned = 0, dial = false;
  for (let guard = 0; guard < 80; guard++) {
    const [n, total] = await placed(); if (n >= total) break;
    await page.waitForFunction(() => window.bloppitSpot(), null, { timeout: 20000 });
    const spot = await page.evaluate(() => window.bloppitSpot());
    // 1. the parts box: click a brick of that kind (one whose middle isn't under another brick), then Take
    await page.click('#openBox'); await page.waitForTimeout(400);
    const at = await page.evaluate((name) => { for (const el of document.querySelectorAll('#view-box .piece')) { if (!el.getAttribute('aria-label').startsWith(name)) continue; const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; el.scrollIntoView({ block: 'center' }); const r2 = el.getBoundingClientRect(), x2 = r2.left + r2.width / 2, y2 = r2.top + r2.height / 2; if (document.elementFromPoint(x2, y2)?.closest('.piece') === el) return { x: x2, y: y2 }; } return null; }, spot.sp ? '✦' : spot.name);
    assert.ok(at, `a clickable ${spot.name} in the parts box`);
    await page.mouse.click(at.x, at.y); await page.waitForTimeout(150);
    await page.click('#takeBtn'); await page.waitForTimeout(500);
    // 2. turn it if it faces the wrong way
    const held = await page.evaluate(() => window.bloppitSel());
    assert.ok(held, 'a brick in hand after Take');
    if (held.sx !== spot.sx) { await page.click('#rotBtn'); turned++; await page.waitForTimeout(150); }
    assert.deepEqual(await page.evaluate(() => { const s = window.bloppitSel(); return [s.sx, s.sz]; }), [spot.sx, spot.sz], 'Rotate turned it to fit');
    if (spot.sp) dial = true;
    // 3. point at the spot and click
    const s2 = await page.evaluate(() => window.bloppitSpot());
    await page.mouse.move(s2.x + 3, s2.y + 3); await page.mouse.move(s2.x, s2.y, { steps: 3 }); await page.waitForTimeout(100);
    await page.mouse.click(s2.x, s2.y); await page.waitForTimeout(900);
    const after = await placed();
    assert.equal(after[0], n + 1, `the ${spot.name} went in (${await page.evaluate(() => document.getElementById('status').textContent)})`);
  }
  const [n, total] = await placed();
  assert.equal(n, total, 'every brick placed');
  assert.ok(turned > 0, 'at least one brick needed Rotate');
  assert.ok(dial, 'the clock dial went on');
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('Rotate turns the brick in hand, and the Weekly special piece turns too and still goes on last', { skip: skip() }, async () => {
  const seed = { fn: () => { localStorage.setItem('bloppit-world-v1', JSON.stringify({ arrived: 1, pupAsked: true, pupName: 2, builds: {}, log: [], decor: [] })); } };
  const t = await open('?nosplash=1&welcome=0&weekly=2026-11-09', { init: seed });   // Big Ben, as a preview (any date)
  await t.page.waitForFunction(() => document.getElementById('pvBar') && !document.getElementById('pvBar').hidden, null, { timeout: 30000 });
  await t.page.waitForFunction(() => /Take your time/.test(document.getElementById('status').textContent), null, { timeout: 20000 });   // the Weekly starts at once (no 3-2-1)
  // a brick that isn't square: Rotate swaps its length and width, twice brings it back
  const k = await t.page.evaluate(() => { for (let i = 0; i < 40; i++) { const h = window.bloppitHold(i); if (!h) return -1; if (h.sx !== h.sz) return i; } return -1; });
  assert.ok(k >= 0, 'a non-square brick in the first step');
  const a = await t.page.evaluate(() => window.bloppitSel());
  await t.page.click('#rotBtn'); const b = await t.page.evaluate(() => window.bloppitSel());
  assert.deepEqual([b.sx, b.sz], [a.sz, a.sx]);
  await t.page.click('#rotBtn'); assert.deepEqual(await t.page.evaluate(() => window.bloppitSel()), a);
  // build up to the clock dial, then turn it round and back, and put it on the ledge
  for (let i = 0; i < 120; i++) { const left = await t.page.evaluate(() => { const m = document.body.innerText.match(/(\d+) of (\d+) placed/i); return m ? +m[2] - +m[1] : 99; }); if (left <= 1) break; await t.page.evaluate(() => window.bloppitPlaceRight()); await t.page.waitForTimeout(250); }
  await t.page.waitForFunction(() => window.bloppitHold(0), null, { timeout: 15000 });   // the last step has opened
  const dial = await t.page.evaluate(() => window.bloppitHold(0));
  assert.equal(dial.sp, 'dial');
  await t.page.click('#rotBtn'); assert.deepEqual(await t.page.evaluate(() => window.bloppitSel()), { sx: dial.sz, sz: dial.sx, sp: 'dial' });
  await t.page.click('#rotBtn');
  await t.page.evaluate(() => window.bloppitPlaceRight()); await t.page.waitForTimeout(1500);
  assert.match(await t.page.evaluate(() => document.body.innerText), /(\d+) of \1 placed/i);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('the Weekly: the Moon rocket ends on its flame, the Ringed planet on its ring, the snowman on his hat, the tree on its star, the party hat on its pom-pom, the cocoa on its marshmallows and the lighthouse on its lamp, each 24 to 48 bricks', { skip: skip() }, async () => {
  const seed = { fn: () => { localStorage.setItem('bloppit-world-v1', JSON.stringify({ arrived: 1, pupAsked: true, pupName: 2, builds: {}, log: [], decor: [] })); } };
  for (const [week, kind, sx] of [['2026-11-30', 'flame', 3], ['2026-12-07', 'ring', 13], ['2026-12-14', 'hat', 7], ['2026-12-21', 'star', 3], ['2026-12-28', 'pompom', 3], ['2027-01-04', 'cloud', 7], ['2027-01-11', 'lamp', 3]]) {
    const t = await open('?nosplash=1&welcome=0&weekly=' + week, { init: seed });
    await t.page.waitForFunction(() => document.getElementById('pvBar') && !document.getElementById('pvBar').hidden, null, { timeout: 30000 });
    await t.page.waitForFunction(() => /Take your time/.test(document.getElementById('status').textContent), null, { timeout: 20000 });   // the Weekly starts at once (no 3-2-1)
    const total = await t.page.evaluate(() => +(document.body.innerText.match(/of (\d+) placed/i) || [])[1]);
    assert.ok(total >= 24 && total <= 48, week + ': ' + total + ' bricks');
    for (let i = 0; i < 120; i++) { const left = await t.page.evaluate(() => { const m = document.body.innerText.match(/(\d+) of (\d+) placed/i); return m ? +m[2] - +m[1] : 99; }); if (left <= 1) break; await t.page.evaluate(() => window.bloppitPlaceRight()); await t.page.waitForTimeout(250); }
    await t.page.waitForFunction(() => window.bloppitHold(0), null, { timeout: 15000 });   // the last step has opened
    const last = await t.page.evaluate(() => window.bloppitHold(0));
    assert.equal(last.sp, kind); assert.equal(last.sx, sx);
    // nothing of the drawn piece is built before it: no brick stands in the piece's own spot
    await t.page.evaluate(() => window.bloppitPlaceRight()); await t.page.waitForTimeout(1500);
    assert.match(await t.page.evaluate(() => document.body.innerText), /(\d+) of \1 placed/i);
    assert.deepEqual(t.errors, []); await t.ctx.close();
  }
});

test('phone build page: no arrows or Place (tap the brick, Rotate turns it), the build gets the room; yellow and blue table edges mark the same sides in the booklet and the build', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&welcome=0', { viewport: { width: 390, height: 664 }, touch: true });
  await t.page.evaluate(() => { document.querySelector('[data-go="otter"]').click(); document.getElementById('qpIsle').click(); }); await t.page.waitForTimeout(400);
  await t.page.evaluate(() => [...document.querySelectorAll('#view-game button')].find((x) => /Heart/.test(x.textContent) && x.offsetParent).click()); await t.page.waitForTimeout(800);
  await t.page.evaluate(() => [...document.querySelectorAll('button')].find((x) => /^(Play|Start|Build)/.test(x.textContent.trim()) && x.offsetParent)?.click()); await t.page.waitForTimeout(800);
  await autoPlace(t.page, 3);
  await t.page.evaluate(() => document.getElementById('openBox').click()); await t.page.waitForTimeout(600);
  const fill = await t.page.evaluate(() => [document.getElementById('board').offsetHeight, document.getElementById('boardWrap').clientHeight, getComputedStyle(document.getElementById('board')).maxHeight]);
  assert.ok(fill[0] >= fill[1] - 4 && fill[2] === 'none', 'the parts board fills its panel (no black strip under it): ' + fill);   // the weekly top-100 list's style once capped it at 420px
  await t.page.evaluate(() => { document.querySelector('#view-box [data-p]').click(); }); await t.page.waitForTimeout(300);
  await t.page.evaluate(() => document.getElementById('takeBtn').click()); await t.page.waitForTimeout(1000);
  assert.ok(await t.page.evaluate(() => window.bloppitGhost()), 'a brick in hand');
  const m = await t.page.evaluate(() => ({ pad: document.getElementById('placePad').offsetParent !== null, stage: document.getElementById('buildStage').getBoundingClientRect().height, hand: document.querySelector('#view-build .playcol>.card').getBoundingClientRect().height, scroll: document.documentElement.scrollHeight - innerHeight, status: document.getElementById('status').textContent }));
  assert.equal(m.pad, false, 'no arrows, Turn or Place on a phone'); assert.match(m.status, /tap it to put it down/); assert.doesNotMatch(m.status, /Place\./);
  assert.ok(m.stage > m.hand * 2.5 && m.stage >= 220, `the build is the big part (${m.stage} vs ${m.hand})`); assert.ok(m.scroll <= 2, 'no scrolling');
  const sd = await t.page.evaluate(() => window.bloppitSides());
  assert.deepEqual(sd.book.map((x) => x[0]), ['left', 'right']); assert.ok(sd.book[0][1] < sd.book[1][1] && sd.play[0][1] < sd.play[1][1], 'yellow on the left, blue on the right, in both');
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('a world from another device (no model shapes stored): the island rebuilds the game\'s models into bricks; own photos stay cards', { skip: skip() }, async () => {
  const seed = { fn: () => { const t = Date.now() - 864e5; localStorage.setItem('bloppit-world-v1', JSON.stringify({ arrived: 1, pupAsked: true, pupName: 2,
    builds: { 't:brain:1:Apple': { n: 12, l: 0, k: 'game', t, c: 1 }, 'm:Wizard hat:7': { n: 7, l: 0, k: 'blitz', t: t + 1000, c: 1 }, 'p:abc123': { n: 40, l: 0, k: 'free', t: t + 2000, c: 1 } },
    log: ['t:brain:1:Apple', 'm:Wizard hat:7', 'p:abc123'], decor: [] })); localStorage.removeItem('bloppit-shapes-v1'); } };
  const t = await open('?nosplash=1&welcome=0#island', { init: seed });
  await t.page.waitForFunction(() => { const k = window.bloppitShapeKeys(); return k.includes('t:brain:1:Apple') && k.includes('m:Wizard hat:7'); }, null, { timeout: 60000 });
  assert.equal((await t.page.evaluate(() => window.bloppitShapeKeys())).includes('p:abc123'), false, 'a photo build has no recipe to rebuild from');
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('the 3D island has no welcome card on top (a world with builds that never saw the arrival); the drawn island\'s card has ✕', { skip: skip() }, async () => {
  const seed = { fn: () => { localStorage.setItem('bloppit-world-v1', JSON.stringify({ pupAsked: true, pupName: 2, builds: { 'm:Little house:12': { n: 12, s: 2, k: 'quick', t: Date.now() - 864e5, c: 1 } }, log: ['m:Little house:12'], decor: [] })); } };
  let t = await open('?nosplash=1&welcome=0#island', { viewport: { width: 393, height: 760 }, touch: true, init: seed });
  await t.page.waitForTimeout(1000);
  assert.equal(await t.page.evaluate(() => document.getElementById('isIntro').hidden), true);
  assert.deepEqual(t.errors, []); await t.ctx.close();
  t = await open('?nosplash=1&welcome=0&island3d=0#island', { viewport: { width: 393, height: 760 }, touch: true, init: seed });
  await t.page.waitForTimeout(1000);
  if (!(await t.page.evaluate(() => document.getElementById('isIntro').hidden))) {
    await t.page.evaluate(() => document.getElementById('iiX').click()); await t.page.waitForTimeout(200);
    assert.equal(await t.page.evaluate(() => document.getElementById('isIntro').hidden), true);
  }
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('a world with builds that never saw the arrival gets the boat and the arrival film once, then the island as it stands', { skip: skip() }, async () => {
  const seed = { fn: () => { if (!localStorage.getItem('bloppit-world-v1')) localStorage.setItem('bloppit-world-v1', JSON.stringify({ pupAsked: true, pupName: 2, builds: { 'm:Little house:12': { n: 12, s: 2, k: 'quick', t: Date.now() - 864e5, c: 1 } }, log: ['m:Little house:12'], decor: [] })); } };
  const t = await open('?nosplash=1&welcome=0&films=1#island', { init: seed });
  await t.page.waitForFunction(() => !!document.querySelector('.is3-cine video.cn-film'), null, { timeout: 12000 }); await t.page.waitForTimeout(1500);
  await t.page.evaluate(() => document.querySelector('.is3-cine .cn-skip').click());
  await t.page.waitForFunction(() => !!JSON.parse(localStorage.getItem('bloppit-world-v1')).arrived, null, { timeout: 10000 }); await t.page.waitForTimeout(1500);
  assert.equal(await t.page.evaluate(() => !document.querySelector('.is3-cine') && !document.getElementById('view-island').classList.contains('cine')), true);
  assert.equal(await t.page.evaluate(() => /Build our first home/.test(document.querySelector('#isWorld .is3-play')?.textContent || '')), false, 'the island as it stands, not the first home again');
  // and only once
  await t.page.reload(); await t.page.waitForTimeout(3500);
  assert.equal(await t.page.evaluate(() => !document.querySelector('.is3-cine')), true);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('phone build page keeps the whole booklet: its picture, step and layer, with the page arrows inside it and 🏁 for the final build; the hand is one row with the progress under it and a small ↺', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&welcome=0&films=0', { viewport: { width: 402, height: 719 }, touch: true });
  await t.page.evaluate(() => window.bloppitLevel('otter', 8)); await t.page.waitForTimeout(2000);
  await autoPlace(t.page, 3); await t.page.waitForTimeout(800);
  const m = await t.page.evaluate(() => { const R = (q) => document.querySelector(q).getBoundingClientRect(), vis = (q) => { const e = document.querySelector(q); return !!e && e.offsetParent !== null && getComputedStyle(e).display !== 'none'; };
    const card = R('#bpCard'), nav = R('.bookpane .bp-nav');
    return { view: vis('#bpView'), step: vis('#bpStep'), foot: document.getElementById('bpFoot').textContent, navIn: nav.top >= card.top && nav.bottom <= card.bottom + 1, fin: vis('#bpFinalMini'), finWide: vis('#bpFinal'),
      prog: document.getElementById('handProg').textContent, progVis: vis('#handProg'), mini: vis('#restartMini'), foot2: vis('.tray-foot'), stage: Math.round(R('#buildStage').height), scroll: document.documentElement.scrollHeight - innerHeight }; });
  assert.ok(m.view && m.step && /Layer \d+ of \d+/.test(m.foot), 'the booklet keeps its picture, step and layer: ' + JSON.stringify(m));
  assert.ok(m.navIn, 'the page arrows sit inside the booklet'); assert.ok(m.fin && !m.finWide, '🏁 stands in for See final build');
  assert.ok(m.progVis && /of 97 placed/.test(m.prog) && m.mini && !m.foot2, 'one hand row with the progress and ↺: ' + JSON.stringify(m));
  // About half the screen. Not a fixed 370: GitHub's machine lacks the game's fonts, its stand-ins run taller and left 360 (9 Nov)
  assert.ok(m.stage >= 0.47 * 719, 'the build gets the room: ' + m.stage); assert.ok(m.scroll <= 2, 'no page scroll');
  const fp = await t.page.evaluate(() => { document.getElementById('bpFinalMini').click(); return !document.getElementById('bpNow').hidden; }); assert.ok(fp, '🏁 shows the final build (Back to my step appears)');
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('phone parts box: one screen, the booklet page on top, the parts board filling the rest, the tools a ribbon', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&welcome=0', { viewport: { width: 390, height: 664 }, touch: true });
  await t.page.evaluate(() => { document.querySelector('[data-go="otter"]').click(); document.getElementById('qpIsle').click(); }); await t.page.waitForTimeout(400);
  await t.page.evaluate(() => [...document.querySelectorAll('#view-game button')].find((x) => /Heart/.test(x.textContent) && x.offsetParent).click()); await t.page.waitForTimeout(800);
  await t.page.evaluate(() => [...document.querySelectorAll('button')].find((x) => /^(Play|Start|Build)/.test(x.textContent.trim()) && x.offsetParent)?.click()); await t.page.waitForTimeout(800);
  await t.page.evaluate(() => document.getElementById('openBox').click()); await t.page.waitForTimeout(1000);
  await t.page.evaluate(() => document.querySelector('#view-box [data-p]').click()); await t.page.waitForTimeout(300);
  const m = await t.page.evaluate(() => { const r = (q) => document.querySelector(q).getBoundingClientRect(), b = r('#boardWrap'), k = r('#boxBook'), tk = r('#takeBtn');
    return { scroll: document.documentElement.scrollHeight - innerHeight, board: b.height, bookAbove: k.bottom <= b.top + 1, boardBottom: b.bottom <= innerHeight, take: tk.right <= innerWidth && tk.width > 0, ribbon: getComputedStyle(document.querySelector('.box-actions')).flexWrap }; });
  assert.equal(m.scroll <= 2, true, 'no scrolling'); assert.ok(m.board >= 664 * 0.38, `the board is the big part (${m.board})`);
  assert.ok(m.bookAbove && m.boardBottom, 'booklet on top, board below, all on screen'); assert.ok(m.take, 'Take to build fits'); assert.equal(m.ribbon, 'nowrap');
  // the ribbon scrolls sideways, so a little › says there's more; scrolled to the end, a ‹ says there's more back
  let ar = await t.page.evaluate(() => window.bloppitBoxArrows()); assert.ok(ar && ar.r && !ar.l, JSON.stringify(ar));
  await t.page.evaluate(() => { const e = document.querySelector('#view-box .box-actions'); e.scrollLeft = e.scrollWidth; }); await t.page.waitForTimeout(200);
  ar = await t.page.evaluate(() => window.bloppitBoxArrows()); assert.ok(ar.l && !ar.r, JSON.stringify(ar));
  await t.page.evaluate(() => document.getElementById('takeBtn').click()); await t.page.waitForTimeout(800);
  assert.equal(await t.view(), 'view-build');
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('a Pippa puzzle still out at sea can be tapped: it says how many builds bring it in and offers Play next', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&welcome=0&films=0', { init: { fn: () => { const sb = {}; for (let i = 0; i < 9; i++) sb[i] = 2; localStorage.setItem('building-blox-game-v1', JSON.stringify({ best: {}, sbest: sb, seaV: 2 })); } } });
  await t.page.evaluate(() => [...document.querySelectorAll('.tab')].find((x) => /Flipper Beach/.test(x.textContent)).click()); await t.page.waitForTimeout(800);
  assert.match(await t.text('#gmLevels .lvl[data-i="9"] .tagnew'), /\d+ more builds?/);
  assert.equal(await t.page.evaluate(() => document.querySelector('#gmLevels .lvl[data-i="9"]').disabled), false);
  await t.page.evaluate(() => document.querySelector('#gmLevels .lvl[data-i="9"]').click()); await t.page.waitForTimeout(400);
  assert.equal(await t.page.evaluate(() => document.getElementById('tideDlg').open), true);
  assert.match(await t.text('#tdTxt'), /67%.*more builds? on the other islands/);   // puzzle 10 of 15
  assert.equal(await t.page.evaluate(() => document.getElementById('tdGo').hidden), false);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('Pippa’s 15 puzzles: an older save’s puzzles move to their new places, and a finished Flipper Beach stays finished', { skip: skip() }, async () => {
  for (const [n, want] of [[9, [0, 1, 2, 4, 5, 7, 8, 9, 10]], [12, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]]]) {
    const t = await open('?nosplash=1&welcome=0&films=0', { init: { fn: (n) => { if (localStorage.getItem('building-blox-game-v1')) return; const sb = {}; for (let i = 0; i < n; i++) sb[i] = 3; localStorage.setItem('building-blox-game-v1', JSON.stringify({ best: {}, sbest: sb })); }, arg: n } });
    const got = await t.page.evaluate(() => { const g = JSON.parse(localStorage.getItem('building-blox-game-v1')); return Object.keys(g.sbest).filter((k) => g.sbest[k] > 0).map(Number).sort((a, b) => a - b); });
    assert.deepEqual(got, want, n + ' old puzzles'); assert.deepEqual(t.errors, []); await t.ctx.close();
  }
});

test('a Trail level finish shows the stars strip and counts a build', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&welcome=0');
  await t.page.evaluate(() => { document.querySelector('[data-go="otter"]').click(); document.getElementById('qpIsle').click(); }); await t.page.waitForTimeout(400);
  await t.page.evaluate(() => [...document.querySelectorAll('#view-game button')].find((x) => /Heart/.test(x.textContent) && x.offsetParent).click()); await t.page.waitForTimeout(800);
  await t.page.evaluate(() => [...document.querySelectorAll('button')].find((x) => /^(Play|Start|Build)/.test(x.textContent.trim()) && x.offsetParent)?.click()); await t.page.waitForTimeout(800);
  for (let i = 0; i < 40; i++) { await autoPlace(t.page, 1); if (await t.page.evaluate(() => /Every step complete/.test(document.getElementById('status').textContent))) break; }
  await t.page.waitForFunction(() => document.getElementById('winDlg').open, null, { timeout: 15000 });   // after the "Ta-da!" picture has had its moment
  assert.match(await t.text('#winDlg [data-ws]'), /\+\d+ ★ = \+\d+/);
  assert.ok(await t.page.evaluate(() => { const e = document.getElementById('winChars'); return e.hidden || (e.__cv3?.insts || []).some((i) => i.id === 'tiny'); }), 'Tiny joins a Frog Trail finish (unless the real picture is shown)');
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('Tiny is a real 3D model (approved v16) with his eight clips', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&welcome=0');
  const r = await t.page.evaluate(async () => { const pic = await window.bloppitCharShot('tiny', 'full', 200, { model: true, clip: 'cheer', t: 1 }); return { pic: pic.length > 2000, ...window.bloppitChars3d().tiny }; });
  assert.deepEqual(r, { pic: true, model: true, clips: ['cheer', 'focused', 'hop', 'idle', 'offer', 'oops', 'release', 'whistle'] });
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('Pippa is a real 3D model (approved v2) with her nine clips', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&welcome=0');
  const r = await t.page.evaluate(async () => { const pic = await window.bloppitCharShot('pippa', 'full', 200, { model: true, clip: 'greeting', t: .8 }); return { pic: pic.length > 2000, ...window.bloppitChars3d().pippa }; });
  assert.deepEqual(r, { pic: true, model: true, clips: ['cheer', 'excited', 'greeting', 'hop', 'idle', 'offer', 'release', 'wink', 'wobble'] });
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('Bibi is a real 3D model (approved v4) with his nine clips', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&welcome=0');
  const r = await t.page.evaluate(async () => { const pic = await window.bloppitCharShot('bibi', 'full', 200, { model: true, clip: 'roar', t: 1 }); return { pic: pic.length > 2000, ...window.bloppitChars3d().bibi }; });
  assert.deepEqual(r, { pic: true, model: true, clips: ['cheer', 'greeting', 'hop', 'idea', 'idle', 'offer', 'proud', 'release', 'roar'] });
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('Swoop is a real 3D model (approved v1) with his ten clips', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&welcome=0');
  const r = await t.page.evaluate(async () => { const pic = await window.bloppitCharShot('swoop', 'full', 200, { model: true, clip: 'challenge', t: 1 }); return { pic: pic.length > 2000, ...window.bloppitChars3d().swoop }; });
  assert.deepEqual(r, { pic: true, model: true, clips: ['challenge', 'cheer', 'focused', 'greeting', 'hop', 'idle', 'offer', 'release', 'surprised', 'wink'] });
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('Bloppit is a real 3D model (approved v2): twenty clips, his props by activity, a tap looks at you then reacts', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&welcome=0');
  const r = await t.page.evaluate(async () => { const pic = await window.bloppitCharShot('bloppit', 'full', 200, { model: true, clip: 'fish', t: 1 }); return { pic: pic.length > 2000, ...window.bloppitChars3d().bloppit }; });
  assert.deepEqual(r, { pic: true, model: true, clips: ['blink', 'campfire', 'cheer', 'doze', 'fish', 'focused', 'garden', 'giggle_wiggle', 'happy_hop', 'hug', 'idle', 'logo_idle', 'look_at_you', 'reach', 'read', 'release', 'show_brick', 'surprised_jump', 'wake', 'wave'] });
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('Bloppit: his eyes never stick shut after blinking (any frame rate), and his brick stays in his free paw while he gardens and fishes', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&welcome=0');
  for (const [dt, clip] of [[1 / 60, 'fish'], [1 / 15, 'fish'], [1 / 15, 'logo_idle'], [1 / 15, 'garden']]) {
    const lids = await t.page.evaluate(([dt, clip]) => window.bloppitLids(dt, 30, clip, 0), [dt, clip]);
    assert.ok(lids.every(([, h, c]) => h === 0 && c === 0), `${clip} at ${Math.round(1 / dt)} fps: ${JSON.stringify(lids)}`);
  }
  assert.ok((await t.page.evaluate(() => window.bloppitLids(1 / 30, 2, 'doze', 1))).every(([, , c]) => c === 1));   // asleep: shut
  assert.deepEqual(await t.page.evaluate(() => window.bloppitGrip().then((g) => g.clips.sort())), ['fish', 'garden']);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('Nora is a real 3D model (v1) with her nine clips', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&welcome=0');
  const r = await t.page.evaluate(async () => { const pic = await window.bloppitCharShot('nora', 'full', 200, { model: true, clip: 'aha', t: .8 }); return { pic: pic.length > 2000, ...window.bloppitChars3d().nora }; });
  assert.deepEqual(r, { pic: true, model: true, clips: ['aha', 'cheer', 'focused', 'hint', 'hop', 'idle', 'offer', 'release', 'thinking'] });
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('a finished race against Swoop lets go: the banner offers Back to Bloppitopia, and a Trail (Pippa) opens straight away; the parts box says when it is your last brick', { skip: skip() }, async () => {
  // a player with an otter (a new player's banner says "Back to the menu" instead: Steff, 16 Nov 2026)
  const otter = { fn: () => { if (!localStorage.getItem('bloppit-world-v1')) localStorage.setItem('bloppit-world-v1', JSON.stringify({ arrived: 1, pupAsked: true, pupName: 2, builds: {}, log: [], decor: [] })); } };
  const t = await open('?nosplash=1&welcome=0', { init: otter });
  await t.page.evaluate(() => { document.querySelector('[data-go="cpu"]').click(); document.getElementById('qpIsle').click(); }); await t.page.waitForTimeout(400);
  await t.page.evaluate(() => { document.getElementById('bzEasy').click(); document.getElementById('bzName').value = 'Tester'; document.getElementById('bzCpuGo').click(); });
  await t.page.waitForSelector('#buildStage .go-gate .go-btn', { timeout: 20000 }); await t.page.evaluate(() => document.querySelector('#buildStage .go-btn').click()); await t.page.waitForTimeout(4200);
  let sawLast = false, sawGate = '', sawBoard = '', rushed = false;
  for (let i = 0; i < 600; i++) {
    if (await t.page.evaluate(() => /Finished/.test(document.getElementById('mpTurn').textContent))) break;
    // between turns: the big scoreboard, and the clock waits for Your turn!
    if (await t.page.evaluate(() => !!document.querySelector('#buildStage .turn-gate .go-btn'))) {
      if (!sawGate) { sawGate = await t.text('#buildStage .turn-gate'); const c0 = await t.text('.clk[data-clk="0"]'); await t.page.waitForTimeout(700); assert.equal(await t.text('.clk[data-clk="0"]'), c0, 'your clock waits while the scoreboard is up'); }
      await t.page.evaluate(() => document.querySelector('#buildStage .turn-gate .go-btn').click()); await t.page.waitForTimeout(200); continue;
    }
    if (!sawBoard) { const b = await t.page.evaluate(() => document.querySelector('#mpPlayers .rm-top')?.textContent || ''); if (/\+\d+\.\ds|Neck and neck/.test(b)) sawBoard = b; }
    if (!rushed && await t.page.evaluate(() => !!document.querySelector('#mpPlayers [data-rush]'))) { rushed = true; await t.page.evaluate(() => document.querySelector('#mpPlayers [data-rush]').click()); }
    if (await t.page.evaluate(() => !document.getElementById('turnBanner').hidden && /Your turn/.test(document.getElementById('turnBanner').textContent) && !document.querySelector('#buildStage .go-gate'))) {
      if (!sawLast) { const w = await t.page.evaluate(() => window.bloppitPickWhy()); if (w.why === 'last') sawLast = true; }
      await t.page.evaluate(() => window.bloppitPlaceRight()); await t.page.waitForTimeout(200);
      if (await t.page.evaluate(() => { const b = document.getElementById('mpEndTurn'); return !b.hidden && !b.disabled; })) await t.page.evaluate(() => document.getElementById('mpEndTurn').click());
    }
    await t.page.waitForTimeout(300);
  }
  assert.ok(sawLast, 'the parts box knew it was the last brick');
  assert.match(sawGate, /Your turn!/); assert.match(sawGate, /placed brick|finished in/);
  assert.ok(sawBoard, 'the scoreboard says who leads, by how much');
  await t.page.waitForTimeout(1500); await t.page.evaluate(() => document.querySelector('dialog[open]')?.close());
  assert.match(await t.text('#mpRoomBtn'), /Back to Bloppitopia/);
  assert.match(await t.text('.race-meter'), /wins!/);
  await t.page.evaluate(() => [...document.querySelectorAll('.tab')].find((x) => /Flipper Beach/.test(x.textContent)).click()); await t.page.waitForTimeout(800);
  assert.equal(await t.view(), 'view-game'); assert.equal(await t.page.evaluate(() => document.getElementById('mpBar').hidden), true);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('a decided race against Swoop fast-forwards: once you are done and he cannot catch up, his last bricks play at ×4 and his clock runs 4 seconds a second', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&welcome=0');
  await t.page.evaluate(() => { document.querySelector('[data-go="cpu"]').click(); document.getElementById('qpIsle').click(); }); await t.page.waitForTimeout(400);
  await t.page.evaluate(() => { document.getElementById('bzEasy').click(); document.getElementById('bzName').value = 'Tester'; document.getElementById('bzCpuGo').click(); });
  await t.page.waitForSelector('#buildStage .go-gate .go-btn', { timeout: 20000 }); await t.page.evaluate(() => document.querySelector('#buildStage .go-btn').click()); await t.page.waitForTimeout(4200);
  // The fast-forward can be over in a second or two. Looking for it from out here every quarter second missed it on
  // GitHub's machine (15 Nov 2026: the race had already finished when the test looked). So the page itself notes the
  // moment the turn row says it, and reads Swoop's clock every 50 ms for as long as he is still fast-forwarding. (A
  // reading "one second later" was wrong too: when he finished inside that second his clock had stopped, and it came
  // out as 2.1 s a second on GitHub.) The speed is worked out over the readings taken while he was still building.
  await t.page.evaluate(() => { window.__ff = null; const el = document.getElementById('turnBanner');
    const clk = () => { const c = el.querySelector('.clk[data-clk="1"]'); if (!c) return null; const [m, r] = c.textContent.split(':'); return +m * 60 + parseFloat(r); };
    new MutationObserver(() => { if (window.__ff || !/Fast-forward ×4/.test(el.textContent)) return; const o = window.__ff = { text: el.textContent, at: [] };
      const read = () => { const f = window.bloppitRaceFF(), c = clk(); if (f && f.ff === 4 && f.sw < f.quota && c != null && o.at.length < 60) { o.at.push([performance.now(), c]); return true; } o.over = true; return false; };
      if (read()) { const iv = setInterval(() => { if (!read()) clearInterval(iv); }, 50); } }).observe(el, { childList: true, subtree: true, characterData: true }); });
  let ff = '';
  for (let i = 0; i < 600 && !ff; i++) {
    if (await t.page.evaluate(() => !!window.__ff)) break;
    if (await t.page.evaluate(() => /Finished/.test(document.getElementById('mpTurn').textContent))) break;
    if (await t.page.evaluate(() => !!document.querySelector('#buildStage .turn-gate .go-btn'))) { await t.page.evaluate(() => document.querySelector('#buildStage .turn-gate .go-btn').click()); await t.page.waitForTimeout(200); continue; }
    const tb = await t.page.evaluate(() => document.getElementById('turnBanner').hidden ? '' : document.getElementById('turnBanner').textContent);
    if (/Fast-forward ×4/.test(tb)) { ff = tb; break; }
    if (/Your turn/.test(tb) && !await t.page.evaluate(() => !!document.querySelector('#buildStage .go-gate'))) {
      for (let k = 0; k < 3; k++) { if (!await t.page.evaluate(() => /Your turn/.test(document.getElementById('turnBanner').textContent))) break; await t.page.evaluate(() => window.bloppitPlaceRight()); await t.page.waitForTimeout(150); }   // three a turn: you finish first
      if (await t.page.evaluate(() => { const b = document.getElementById('mpEndTurn'); return !b.hidden && !b.disabled; })) await t.page.evaluate(() => document.getElementById('mpEndTurn').click());
    }
    await t.page.waitForTimeout(250);
  }
  await t.page.waitForFunction(() => window.__ff && (window.__ff.over || window.__ff.at.length >= 30), null, { timeout: 15000 }).catch(() => {});
  const F = await t.page.evaluate(() => window.__ff) || {}; ff = F.text || ff;
  assert.match(ff, /You win! ⏩ Fast-forward ×4/, 'the turn bar says it is fast-forwarding: ' + JSON.stringify(await t.page.evaluate(() => window.bloppitRaceFF())));
  { const at = F.at || [], secs = at.length > 1 ? (at[at.length - 1][0] - at[0][0]) / 1000 : 0;
    // timed only over 1.5 s or more: on 18 Nov 2026 GitHub's busy machine read 0.9 over 0.55 s, too short to tell (here 4.3 over 3.6 s)
    if (secs >= 1.5) { const rate = (at[at.length - 1][1] - at[0][1]) / secs; assert.ok(rate > 2.5 && rate < 5.5, `his clock runs about 4 s a second (${rate.toFixed(1)} s over ${secs.toFixed(2)} s)`); console.log('fast-forward speed', rate.toFixed(1), 'over', secs.toFixed(2), 's'); }
    else console.log('fast-forward timed over only', secs.toFixed(2), 's: too short to time his clock'); }
  const t0 = Date.now(); let fin = false;
  for (let i = 0; i < 120 && !fin; i++) { fin = await t.page.evaluate(() => /Finished/.test(document.getElementById('mpTurn').textContent) || !!document.querySelector('#mpEndDlg[open]'));
    if (!fin && await t.page.evaluate(() => !!document.querySelector('#buildStage .turn-gate .go-btn'))) await t.page.evaluate(() => document.querySelector('#buildStage .turn-gate .go-btn').click());
    await t.page.waitForTimeout(500); }
  assert.ok(fin, 'the race finishes: ' + JSON.stringify(await t.page.evaluate(() => window.bloppitRaceFF())) + ' ' + await t.page.evaluate(() => document.getElementById('turnBanner').textContent));
  console.log('finished', ((Date.now() - t0) / 1000).toFixed(1), 's after fast-forward began');
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('a race against Swoop starts and shows him in the banner on his turn', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&welcome=0');
  await t.page.evaluate(() => { document.querySelector('[data-go="cpu"]').click(); document.getElementById('qpIsle').click(); }); await t.page.waitForTimeout(400);
  await t.page.evaluate(() => { document.getElementById('bzHard').click(); document.getElementById('bzName').value = 'Tester'; document.getElementById('bzCpuGo').click(); });
  // the clock waits for Let's go! (it used to count down straight away)
  await t.page.waitForSelector('#buildStage .go-gate .go-btn', { timeout: 20000 }); await t.page.waitForTimeout(2500);
  assert.equal(await t.text('.clk[data-clk="0"]'), '0:00.0'); assert.match(await t.text('#status'), /Let’s go/);
  await t.page.evaluate(() => document.querySelector('#buildStage .go-btn').click());
  await t.page.waitForTimeout(4500);
  assert.equal(await t.page.evaluate(() => !document.querySelector('#buildStage .go-gate')), true);
  assert.equal(await t.page.evaluate(() => document.getElementById('turnBanner').hidden), false);
  assert.match(await t.text('#turnBanner'), /Your turn/);
  // mid-race the button is Leave race, and it takes a second tap
  assert.equal(await t.text('#mpRoomBtn'), 'Leave race');
  await t.page.evaluate(() => document.getElementById('mpRoomBtn').click()); assert.equal(await t.text('#mpRoomBtn'), 'Tap again to leave');
  assert.equal(await t.page.evaluate(() => document.getElementById('mpBar').hidden), false);
  await t.page.evaluate(() => document.getElementById('mpRoomBtn').click()); await t.page.waitForTimeout(600);
  assert.equal(await t.page.evaluate(() => document.getElementById('mpBar').hidden), true);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('Winter Wonderland: snow on Bloppitopia, a tree in the frozen fountain, snow on the home page, a grown-ups switch (Steff, 11 Dec 2026)', { skip: skip() }, async () => {
  const seed = { fn: () => { localStorage.setItem('bloppit-world-v1', JSON.stringify({ arrived: 1, pupAsked: true, pupName: 2, builds: {}, log: [], decor: [] })); } };
  const t = await open('?nosplash=1&welcome=0&winter=1', { init: seed });
  assert.equal(await t.page.evaluate(() => document.documentElement.classList.contains('winter')), true, 'winter is on');
  await t.page.waitForFunction(() => { const c = document.getElementById('winterSnow'); return c && c.style.display !== 'none'; }, null, { timeout: 8000 });   // snow over the home page
  assert.equal(await t.page.evaluate(() => getComputedStyle(document.getElementById('winterSnow')).pointerEvents), 'none', 'the snow takes no taps');
  await t.page.evaluate(() => document.getElementById('tab-island').click());
  await t.page.waitForFunction(() => document.getElementById('winterSnow').style.display === 'none', null, { timeout: 8000 });   // not over Bloppitopia (it has its own) or a build
  await t.page.waitForFunction(() => !!(window.bloppitIsland3 && window.bloppitIsland3().snow), null, { timeout: 20000 });
  const w = await t.page.evaluate(() => { const I = window.bloppitIsland3(); let star = 0, bulbs = 0; I.world.traverse(m => { if (m.isMesh && m.geometry && m.geometry.type === 'ExtrudeGeometry' && (m.material.userData || {}).glow) star++; if (m.isMesh && m.geometry && m.geometry.type === 'SphereGeometry' && (m.material.userData || {}).glow) bulbs++; });
    return { flakes: I.snow.N, star, bulbs }; });
  assert.ok(w.flakes > 100, 'snow falls'); assert.ok(w.star >= 1, 'a star on the tree'); assert.ok(w.bulbs >= 40, 'fairy lights');
  // the grown-ups switch turns it off on this device (from the next visit)
  await t.page.evaluate(() => { localStorage.setItem('bloppit-winter-off', '1'); });
  await t.ctx.close();
  const u = await open('?nosplash=1&welcome=0&winter=', { init: { fn: () => { localStorage.setItem('bloppit-winter-off', '1'); localStorage.setItem('bloppit-world-v1', JSON.stringify({ arrived: 1, pupAsked: true, pupName: 2, builds: {}, log: [], decor: [] })); } }, at: '2026-12-11T15:00:00Z' });
  assert.equal(await u.page.evaluate(() => document.documentElement.classList.contains('winter')), false, 'switched off by a grown-up');
  assert.deepEqual(t.errors, []); assert.deepEqual(u.errors, []); await u.ctx.close();
});

test('the parts box stays shut while Swoop builds: no getting bricks ready on his turn (Steff, 10 Dec 2026)', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&welcome=0');
  await t.page.evaluate(() => { document.querySelector('[data-go="cpu"]').click(); document.getElementById('qpIsle').click(); }); await t.page.waitForTimeout(400);
  await t.page.evaluate(() => { document.getElementById('bzEasy').click(); document.getElementById('bzName').value = 'Tester'; document.getElementById('bzCpuGo').click(); });
  await t.page.waitForSelector('#buildStage .go-gate .go-btn', { timeout: 20000 }); await t.page.waitForTimeout(1500);
  await t.page.evaluate(() => document.querySelector('#buildStage .go-btn').click()); await t.page.waitForTimeout(4200);
  await t.page.waitForFunction(() => /Your turn/.test(document.getElementById('turnBanner').textContent), null, { timeout: 15000 });
  assert.equal(await t.page.evaluate(() => document.getElementById('openBox').disabled), false, 'open on your turn');
  await t.page.evaluate(() => window.bloppitPlaceRight()); await t.page.waitForTimeout(500);
  await t.page.evaluate(() => document.getElementById('tbDone').click());
  await t.page.waitForFunction(() => /Swoop’s turn/.test(document.getElementById('turnBanner').textContent), null, { timeout: 15000 });
  assert.equal(await t.page.evaluate(() => document.getElementById('openBox').disabled), true, 'shut on his turn');
  assert.doesNotMatch(await t.text('#turnBanner'), /bricks ready/);
  await t.page.keyboard.press('p'); await t.page.waitForTimeout(300);
  assert.equal(await t.page.evaluate(() => document.getElementById('view-box') ? document.getElementById('view-box').hidden !== false : true), true, 'P does not open it either');
  await t.page.waitForFunction(() => /Your turn/.test(document.getElementById('turnBanner').textContent), null, { timeout: 30000 });
  assert.equal(await t.page.evaluate(() => document.getElementById('openBox').disabled), false, 'open again on your turn');
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('share links: a Weekly, a library model, and /p/start', { skip: skip() }, async () => {
  const seeded = { fn: () => localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 2, finished: 2, welcome: 1 })) };
  let t = await open('?nosplash=1&p=w-2026-10-12', { init: seeded, at: '2026-10-14T18:00:00Z' });
  assert.equal(await t.page.evaluate(() => document.getElementById('shareDlg').open), true); assert.match(await t.text('#shTitle'), /Bibi’s Weekly Bloppit/);
  await t.page.evaluate(() => document.getElementById('shGo').click()); await t.page.waitForTimeout(4500);
  assert.equal(await t.view(), 'view-build'); assert.deepEqual(t.errors, []); await t.ctx.close();
  t = await open('?nosplash=1&p=m-toadstool', { init: seeded });
  assert.match(await t.text('#shTitle'), /Toadstool/); await t.page.evaluate(() => document.getElementById('shGo').click()); await t.page.waitForTimeout(1200);
  assert.equal(await t.view(), 'view-build'); assert.deepEqual(t.errors, []); await t.ctx.close();
  t = await open('?nosplash=1&p=start');
  assert.equal(await t.view(), 'view-home'); assert.match(await t.text('#hmContT'), /Start here/); assert.deepEqual(t.errors, []); await t.ctx.close();
});

// From 17 Nov 2026 (Steff: a player sails first) anyone who has never sailed gets "Start here" in Bloppitopia's place, so the
// device's original player gets it too; before, the device's old counters hid it and the menu had no way to the island.
test('a New player on a device that has been played on still gets Start here, and so does the original player who never sailed', { skip: skip() }, async () => {
  const seeded = { fn: () => localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 2, finished: 2, welcome: 1 })) };
  const t = await open('?nosplash=1', { init: seeded });
  assert.equal(await t.view(), 'view-home'); assert.equal(await t.page.evaluate(() => document.getElementById('hmCont').hidden), false); assert.match(await t.text('#hmContT'), /Start here: meet your otter/);
  assert.equal(await t.page.evaluate(() => document.getElementById('welcomeDlg').open), false, 'no welcome card pops up for a device that has been played on');
  await t.page.evaluate(() => { document.getElementById('whoBtn').click(); document.getElementById('whoAdd').click(); });
  await t.page.evaluate(() => { document.getElementById('whoNm').value = 'Sam'; document.getElementById('whoForm').requestSubmit(); });
  await t.page.waitForLoadState('load'); await t.page.waitForTimeout(2500);
  assert.equal(await t.view(), 'view-home'); assert.match(await t.text('#hmContT'), /Start here: meet your otter/);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('the Weekly is calm: no Blitz tag, no stopwatch, no seconds for a miss; the menu shows Weekly', { skip: skip() }, async () => {
  const seeded = { fn: () => localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 2, finished: 2, welcome: 1 })) };
  const t = await open('?nosplash=1#daily', { init: seeded, at: '2026-10-14T18:00:00Z' });
  // a first visit to the page: no "Streak 0" and no empty chip
  assert.equal(await t.page.evaluate(() => [...document.querySelectorAll('#dyStats span')].filter((e) => !e.hidden).length), 0);
  await t.page.evaluate(() => document.getElementById('dyGo').click()); await t.page.waitForTimeout(5000);
  assert.equal(await t.view(), 'view-build');
  const ui = await t.page.evaluate(() => ({ tag: !!document.querySelector('#mpTitle .blitz-tag'), race: document.getElementById('mpRoomBtn').hidden, banner: document.getElementById('turnBanner').hidden,
    tab: document.querySelector('.tab[aria-selected="true"]')?.id }));
  assert.deepEqual(ui, { tag: false, race: true, banner: true, tab: 'tab-cove' });   // the Weekly is Bibi's: the Brickyard Cove tab
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('the Weekly: a brick of the wrong colour says which colour the step needs, and the right one fits', { skip: skip() }, async () => {
  const seeded = { fn: () => localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 2, finished: 2, welcome: 1 })) };
  const t = await open('?nosplash=1#daily', { init: seeded, viewport: { width: 402, height: 874 }, touch: true });
  await t.page.evaluate(() => document.getElementById('dyGo').click());
  await t.page.waitForFunction(() => /Take your time/.test(document.getElementById('status').textContent), null, { timeout: 20000 });
  // no 3-2-1 before a Weekly: it has no clock, so the first brick goes in at once (Steff, 19 Nov 2026)
  assert.doesNotMatch(await t.text('#status'), /Get ready|Go!/);
  // the first brick of this step, held in a colour it isn't (White, or Light Grey if the brick is White)
  const c = await t.page.evaluate(() => window.bloppitPeek().c);
  const wrong = await t.page.evaluate((c) => window.bloppitTryBrick(c === 0 ? 1 : 0), c);
  assert.equal(wrong.ok, false); assert.match(wrong.status, /^Step \d+ needs [A-Za-z ]+ here, not (White|Light Grey)\./);
  assert.doesNotMatch(wrong.status, /second/, 'the Weekly is calm');
  const right = await t.page.evaluate((c) => window.bloppitTryBrick(c), c);
  assert.equal(right.ok, true);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('Who\'s building? on the first trip: the player\'s own name and age before the otter card, once; Skip leaves them as they were', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&who=1');
  await t.page.evaluate(() => document.getElementById('hmCont').click());
  await t.page.waitForFunction(() => document.getElementById('whoBuildDlg')?.open, null, { timeout: 15000 });
  assert.equal(await t.page.evaluate(() => document.getElementById('pupDlg').open), false, 'the otter card waits');
  assert.equal(await t.page.evaluate(() => [...document.querySelectorAll('#wbAge [data-age]')].map((b) => b.textContent).join(',')), '5,6,7,8,9,10,11,12,13+');
  await t.page.fill('#wbName', 'Stian'); await t.page.evaluate(() => { document.querySelector('#wbAge [data-age="10"]').click(); document.getElementById('wbNext').click(); });
  await t.page.waitForFunction(() => document.getElementById('pupDlg').open, null, { timeout: 10000 });
  assert.equal(await t.page.evaluate(() => document.getElementById('pupAge').hidden), true, 'the otter card no longer asks the age');
  const p = await t.page.evaluate(() => JSON.parse(localStorage.getItem('bloppit-players-v1')).list[0]);
  assert.deepEqual([p.name, p.age, p.whoAsked], ['Stian', 10, 1]);
  assert.equal(await t.text('#whoName'), 'Stian');
  // every age list is 5 to 13+
  assert.equal(await t.page.evaluate(() => [...document.querySelectorAll('#whoAge option')].map((o) => o.textContent).join(',')), 'Rather not say,5,6,7,8,9,10,11,12,13+');
  assert.equal(await t.page.evaluate(() => [...document.querySelectorAll('#mathAge option')].map((o) => o.textContent).slice(1).join(',')), '5,6,7,8,9,10,11,12,13+');
  // Skip: a second, fresh player keeps "Player 2" and no age, and isn't asked again
  await t.page.evaluate(() => { const ps = JSON.parse(localStorage.getItem('bloppit-players-v1')); ps.list.push({ id: 'p2', name: 'Player 2', age: null, color: '#0369BD', fresh: 1 }); ps.n = 1; ps.cur = 'p2'; localStorage.setItem('bloppit-players-v1', JSON.stringify(ps)); });
  await t.page.reload({ waitUntil: 'load' }); await t.page.waitForTimeout(2500);
  await t.page.evaluate(() => { document.getElementById('welcomeDlg')?.open && document.getElementById('welcomeDlg').close(); document.getElementById('hmCont').click(); });
  await t.page.waitForFunction(() => document.getElementById('whoBuildDlg')?.open, null, { timeout: 15000 });
  await t.page.evaluate(() => document.getElementById('wbSkip').click());
  await t.page.waitForFunction(() => document.getElementById('pupDlg').open, null, { timeout: 10000 });
  const q = await t.page.evaluate(() => JSON.parse(localStorage.getItem('bloppit-players-v1')).list.find((x) => x.id === 'p2'));
  assert.deepEqual([q.name, q.age, q.whoAsked], ['Player 2', null, 1]);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('a player counted for this week\'s Weekly with no row on the board gets their row when the board shows, and is never counted twice (14 Dec 2026)', { skip: skip() }, async () => {
  const { weekOf } = await import('../netlify/functions/challenge/logic.mjs'); const wk = weekOf(Date.now());
  const t = await open('?nosplash=1&welcome=0', { init: { fn: () => localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 2, finished: 2, welcome: 1 })) } });
  // this device finished the Weekly while it had no Player Unique ID: counted on the server, no row (the bug)
  const n0 = await t.page.evaluate(async (wk) => { await fetch('/api/challenge', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'weekly', week: wk, ms: 60000, miss: 0, hint: 0, nBricks: 30, board: true, stars: 8, scale: 10 }) });
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ arrived: 1, pupAsked: true, pupName: 2, builds: { ['w:' + wk]: { n: 30, l: 0, k: 'weekly', t: Date.now(), c: 1 } }, log: ['w:' + wk], decor: [] }));
    localStorage.setItem('bloppit-weekly-v1', JSON.stringify({ total: 1, weeks: { [wk]: { best: 60000, first: 60000, at: Date.now(), clean: true, n: 1 } } }));
    return (await (await fetch('/api/challenge?weekly=' + wk)).json()).n; }, wk);
  await t.page.reload(); await t.page.waitForTimeout(1500);
  await t.page.evaluate(() => { document.getElementById('tab-cove').click(); document.getElementById('qbWeekly').click(); });
  await t.page.waitForFunction(() => /\(you\)/.test(document.getElementById('dyBoardList').textContent), null, { timeout: 20000 });
  assert.match(await t.text('#dyBoardList'), /clean/);
  assert.equal(await t.page.evaluate(async (wk) => (await (await fetch('/api/challenge?weekly=' + wk)).json()).n, wk), n0, 'never counted twice');
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('a new player who starts with the Weekly: Done goes to the menu with nothing found yet; Start here meets the otter, sails, and lands to build the first home, with the Weekly kept off the island', { skip: skip() }, async () => {
  const t = await open('?nosplash=1#daily');   // a fresh device: no otter, never sailed
  await t.page.evaluate(() => document.getElementById('dyGo').click());
  await t.page.waitForFunction(() => /Take your time/.test(document.getElementById('status').textContent), null, { timeout: 20000 });
  for (let i = 0; i < 200; i++) { const more = await t.page.evaluate(() => window.bloppitPlaceRight()); if (!more && await t.page.evaluate(() => /Every step complete/.test(document.getElementById('status').textContent))) break; await t.page.waitForTimeout(150); }
  await t.page.waitForFunction(() => document.getElementById('trialDlg').open && !document.getElementById('trIsland').hidden, null, { timeout: 30000 });
  // the card: Done (the main button), Go to Bloppitopia, the Weekly card; no second Done (Steff, 17 Nov 2026)
  const vis = () => t.page.evaluate(() => [...document.querySelectorAll('#trialDlg .win-btns button')].filter((b) => !b.hidden).map((b) => b.textContent.trim()));
  assert.deepEqual(await vis(), ['Done', 'Go to Bloppitopia', 'Bibi’s Weekly Bloppit card']);
  // the first-ever finish is on the top-100 board too: the Player Unique ID is made before the result goes up (Steff, 14 Dec 2026: counted, but no row)
  const row = await t.page.evaluate(async () => { const pl = JSON.parse(localStorage.getItem('bloppit-players-v1')), me = pl.list.find((p) => p.id === pl.cur) || pl.list[0];
    const wk = Object.keys(JSON.parse(localStorage.getItem('bloppit-weekly-v1')).weeks)[0]; const j = await (await fetch('/api/challenge?weekly=' + wk + '&board=1', { headers: { 'x-pup': me.pup || '' } })).json(); return { pup: !!me.pup, me: j.board.some((e) => e.me) }; });
  assert.deepEqual(row, { pup: true, me: true });   // (other tests share the server, so other rows may be there)
  await t.page.evaluate(() => document.getElementById('trIsland').click());
  await t.page.waitForFunction(() => !document.getElementById('view-home').hidden, null, { timeout: 10000 }); await t.page.waitForTimeout(1500);
  // the menu: no otter card pops up, "Start here" stands where Bloppitopia will be, and nothing counts as found
  assert.deepEqual(await t.page.evaluate(() => [document.getElementById('pupDlg').open, document.getElementById('hmWorld').hidden, document.getElementById('hmCont').hidden, document.getElementById('hmContT').textContent]), [false, true, false, 'Start here: meet your otter']);
  assert.equal(await t.page.evaluate(() => !!document.querySelector('#hmFilms:not([hidden])')), false, 'no films before sailing');
  // Start here: the otter card of the trip, then the arrival, then the first home to build, as on any first visit.
  // The Weekly built before sailing keeps its stars but adds nothing to the island: no hut, no Brickyard Cove, no Bibi
  // film (Steff, 18 Nov 2026).
  await t.page.evaluate(() => document.getElementById('hmCont').click());
  await t.page.waitForFunction(() => document.getElementById('pupDlg').open, null, { timeout: 15000 });
  assert.match(await t.text('#pupLead'), /about to sail to Bloppitopia/);
  await t.page.fill('#pupIn', 'Pebble'); await t.page.evaluate(() => document.getElementById('pupLater').click());
  await t.page.waitForFunction(() => { try { return JSON.parse(localStorage.getItem('bloppit-world-v1')).arrived === 1; } catch (e) { return false; } }, null, { timeout: 60000 });
  const seen = []; await t.page.exposeFunction('__saw', (x) => { if (x && seen[seen.length - 1] !== x) seen.push(x); });
  await t.page.evaluate(() => { const look = () => { const b = document.querySelector('#isWorld .is3-banner'); window.__saw(b ? b.textContent.trim() : ''); }; look(); new MutationObserver(look).observe(document.getElementById('isWorld'), { subtree: true, childList: true, characterData: true }); });
  await t.page.waitForFunction(() => /This is your home/.test(document.querySelector('#isWorld .is3-banner')?.textContent || ''), null, { timeout: 40000 });
  await t.page.waitForTimeout(4000);   // long enough for anything that would rise after the landing
  assert.ok(!seen.some((x) => /You built your home|rose from the mist/.test(x)), 'nothing rises after the landing: ' + seen.join(' | '));
  assert.match(await t.text('#isWorld .is3-play'), /Build our first home/i);
  assert.equal(await t.page.evaluate(() => document.getElementById('pupDlg').open), false, 'the otter is asked about once');
  const w = await t.page.evaluate(() => JSON.parse(localStorage.getItem('bloppit-world-v1')));
  const wk = Object.keys(w.builds).find((k) => k.startsWith('w:'));
  assert.ok(wk && w.builds[wk].pre === 1, 'the Weekly is kept, marked as built before sailing');
  assert.ok(!(w.films || []).some((f) => /brick/i.test(f)), 'no Brickyard Cove film: ' + JSON.stringify(w.films));
  // back on the menu: Bloppitopia has its tile, with no island found yet; the Weekly keeps its stars
  await t.page.evaluate(() => document.getElementById('brandLink').click());
  await t.page.waitForFunction(() => !document.getElementById('hmWorld').hidden, null, { timeout: 10000 });
  assert.match(await t.text('#hmWorld .hw-tag'), /0 of 6 islands/);
  assert.ok(await t.page.evaluate(() => window.bloppitWorld().stars > 0), 'the Weekly\'s stars are kept');
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

// a player with an otter keeps the island as the main action
test('a finished Weekly stands on the 3D island, and can be put away and back', { skip: skip() }, async () => {
  const world = { fn: () => { localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 2, finished: 2, welcome: 1 }));
    if (!localStorage.getItem('bloppit-world-v1')) localStorage.setItem('bloppit-world-v1', JSON.stringify({ arrived: 1, pupAsked: true, pupName: 2, builds: { 'm:Little house:12': { n: 12, s: 2, k: 'quick', t: Date.now() - 864e5, c: 1 } }, log: ['m:Little house:12'], decor: [] })); } };
  const t = await open('?nosplash=1#daily', { init: world });
  await t.page.evaluate(() => document.getElementById('dyGo').click());
  await t.page.waitForFunction(() => /Take your time/.test(document.getElementById('status').textContent), null, { timeout: 20000 });
  await t.page.evaluate(() => { window.__said = []; const el = document.getElementById('status'); new MutationObserver(() => window.__said.push(el.textContent)).observe(el, { childList: true, characterData: true, subtree: true }); });
  for (let i = 0; i < 200; i++) { const more = await t.page.evaluate(() => window.bloppitPlaceRight()); if (!more && await t.page.evaluate(() => /Every step complete/.test(document.getElementById('status').textContent))) break; await t.page.waitForTimeout(150); }
  await t.page.waitForTimeout(3000);
  const said = await t.page.evaluate(() => window.__said.filter((x) => /Finished!/.test(x)));   // the Weekly is scored on clean building: its last message is not about speed
  assert.ok(said.length && said.every((x) => /how clean it was/.test(x) && !/quickest/.test(x)), 'the Weekly finishes with "how clean it was": ' + JSON.stringify(said));
  const key = await t.page.evaluate(() => JSON.parse(localStorage.getItem('bloppit-world-v1')).log.find((k) => k.startsWith('w:')));
  assert.ok(key, 'the Weekly was recorded');
  await t.page.waitForFunction(() => document.getElementById('trialDlg').open && !document.getElementById('trIsland').hidden, null, { timeout: 30000 });
  assert.match(await t.text('#trIsland'), /See Brickyard Cove grow/, 'a player with an otter: the island stays the main action');
  await t.page.goto(new URL('/game/?nosplash=1&lite3d=1#island', 'http://localhost:8799').href); await t.page.waitForTimeout(3000);
  const on = () => t.page.evaluate((k) => { const I = window.bloppitIsland3(); return !!(I && I.shown && I.shown.list.some((m) => m.key === k)); }, key);
  assert.equal(await t.page.evaluate(() => !!window.bloppitIsland3().ok), true, 'the 3D island');
  assert.equal(await on(), true, 'the Weekly stands on the island');
  // its card in Your builds offers Put away, and it comes back with Put on Bloppitopia
  const act = (label) => t.page.evaluate(([k, label]) => { document.querySelector(`#buildsGrid [data-mkey="${k}"]`).click(); const b = [...document.querySelectorAll('#isTip button')].find((x) => x.textContent.trim() === label); if (b) b.click(); return !!b; }, [key, label]);
  assert.equal(await act('Put away'), true); await t.page.waitForTimeout(800); assert.equal(await on(), false);
  assert.equal(await act('Put on Bloppitopia'), true); await t.page.waitForTimeout(800); assert.equal(await on(), true);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('the Brain Trail Ghost keeps its face', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&welcome=0');
  const m = await t.page.evaluate(() => window.bloppitLevel('brain', 4)); await t.page.waitForTimeout(500);
  assert.ok(m.n >= 20 && m.n <= 60, `about 40 bricks, got ${m.n}`);
  assert.ok(m.colors.includes('White') && m.colors.includes('Black'), `a white ghost with a dark face, got ${m.colors}`);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('Pippa\'s puzzles are mirror builds: every model is symmetrical, Pippa builds her half, you build its reflection; in the finale your half is in your colours', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&welcome=0&films=0');
  const sym = await t.page.evaluate(() => window.bloppitLevels.sea.map((L, i) => { window.bloppitLevel('sea', i); const M = window.bloppitMirror(); if (!M) return `${L.name}: not a mirror build`;
    const set = new Set(M.bricks.map((b) => b.join(','))); const bad = M.bricks.filter(([x, y, z, sx, sz, c]) => !set.has([M.W - x - sx, y, z, sx, sz, c].join(','))).length; return bad ? `${L.name}: ${bad} bricks without a twin` : (/PK|KP/.test(M.steps) ? '' : `${L.name}: no turns`); }));
  assert.deepEqual(sym.filter(Boolean), []);
  await t.page.evaluate(() => window.bloppitLevel('sea', 0)); await t.page.waitForTimeout(300);
  assert.equal(await t.page.evaluate(() => window.bloppitMirror().steps[0]), 'P');
  assert.equal(await t.page.evaluate(() => window.bloppitPlaceRight()), false, 'you can’t place Pippa’s bricks for her');
  await t.page.waitForFunction(() => { const M = window.bloppitMirror(); return M.steps[M.cur] === 'K'; }, null, { timeout: 20000 });
  assert.match(await t.text('#status'), /mirror line|reflection/);
  for (let i = 0; i < 400; i++) { const M = await t.page.evaluate(() => window.bloppitMirror()); if (M.cur >= M.steps.length) break; if (M.steps[M.cur] === 'K') await t.page.evaluate(() => window.bloppitPlaceRight()); await t.page.waitForTimeout(150); }
  await t.page.waitForFunction(() => document.getElementById('winDlg').open, null, { timeout: 30000 });
  // the finale: Pippa builds first in her colours, as always; your mirrored half is in any colour you like
  await t.page.evaluate(() => document.getElementById('winDlg').close());
  await t.page.evaluate(() => window.bloppitLevel('sea', window.bloppitLevels.sea.length - 1)); await t.page.waitForTimeout(300);
  assert.equal(await t.page.evaluate(() => window.bloppitMirror().steps[0]), 'P');
  for (let k = 0; k < 4; k++) { await t.page.waitForFunction(() => { const M = window.bloppitMirror(); return M.steps[M.cur] === 'K'; }, null, { timeout: 20000 }); await t.page.evaluate(() => window.bloppitPlaceRight(4)); await t.page.waitForTimeout(150); }
  const fin = await t.page.evaluate(() => { const M = window.bloppitMirror(), m = new Map(M.paint), byKey = new Map(M.bricks.map((b) => [b.slice(0, 5).join(','), b[5]])); let pairs = 0, ok = 0, mine = 0;
    for (const [k, c] of m) { if (c === 4) mine++; const [x, y, z, sx, sz] = k.split(',').map(Number), tw = (M.W - x - sx) + ',' + y + ',' + z + ',' + sx + ',' + sz;
      if (tw > k && m.has(tw)) { pairs++; if ((c === byKey.get(k) && m.get(tw) === 4) || (m.get(tw) === byKey.get(tw) && c === 4)) ok++; } } return { pairs, ok, mine }; });
  assert.ok(fin.pairs > 0 && fin.ok === fin.pairs && fin.mine > 0, 'Pippa keeps her colours, your twin is in yours: ' + JSON.stringify(fin));
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('every island has its own puzzles: no build repeats across the trails, Pippa, Blitz and the mystery', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&welcome=0');
  const r = await t.page.evaluate(() => { const L = window.bloppitLevels, seen = new Map(), dup = [];
    for (const [isle, list] of [['Frog Trail', L.otter], ['Brain Trail', L.brain], ['Pippa', L.sea], ['Blitz', L.blitz], ['mystery', L.mystery()]])
      for (const x of list) { const k = x.sample || x.art || x.name; if (seen.has(k)) dup.push(`${k} (${seen.get(k)} and ${isle})`); else seen.set(k, isle); }
    return { dup, blitz: L.blitz.filter((x) => !x.boss).map((x) => L.count({ ...x })) }; });
  assert.deepEqual(r.dup, []);
  assert.ok(r.blitz.every((n) => n > 0 && n <= 30), `Blitz races stay at 30 bricks or fewer, got ${r.blitz}`);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('How to play: the menu opens the video, and the build page offers it for the first builds only', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&welcome=0');
  assert.equal(await t.page.evaluate(() => !!document.querySelector('#howVid source[src="/video/how-to-play.mp4"]')), true);
  await t.page.evaluate(() => document.getElementById('hmHow').click()); await t.page.waitForTimeout(300);
  assert.equal(await t.page.evaluate(() => document.getElementById('howDlg').open), true);
  await t.page.evaluate(() => document.getElementById('howClose').click()); await t.page.waitForTimeout(200);
  assert.equal(await t.page.evaluate(() => document.getElementById('howDlg').open), false);
  // a new player's first build shows the button on the build page
  await t.page.evaluate(() => window.bloppitLevel('otter', 0)); await t.page.waitForTimeout(500);
  assert.equal(await t.page.evaluate(() => document.getElementById('howBtn').hidden), false);
  await t.ctx.close();
  // after 3 finished builds it steps aside
  const seeded = { fn: () => localStorage.setItem('bloppit-world-v1', JSON.stringify({ arrived: 1, pupAsked: true, pupName: 2, builds: { a: { n: 9, s: 3 }, b: { n: 9, s: 3 }, c: { n: 9, s: 3 } }, log: ['a', 'b', 'c'], decor: [] })) };
  const t2 = await open('?nosplash=1&welcome=0', { init: seeded });
  await t2.page.evaluate(() => window.bloppitLevel('otter', 0)); await t2.page.waitForTimeout(500);
  assert.equal(await t2.page.evaluate(() => document.getElementById('howBtn').hidden), true);
  assert.deepEqual([...t.errors, ...t2.errors], []); await t2.ctx.close();
});

test('How to play in the app: the tall cut on an iPhone held upright, the wide app cut on an iPad, the website keeps its own', { skip: skip() }, async () => {
  const app = { fn: () => { window.BLOPPIT_APP = true; } };
  const src = (t) => t.page.evaluate(() => { document.getElementById('hmHow').click(); const s = document.querySelector('#howVid source').getAttribute('src'), tall = document.getElementById('howDlg').classList.contains('tall'); document.getElementById('howClose').click(); return [s, tall]; });
  let t = await open('?nosplash=1&welcome=0', { init: app, viewport: { width: 393, height: 852 }, touch: true });
  assert.deepEqual(await src(t), ['/video/how-to-play-app-tall.mp4', true]); assert.deepEqual(t.errors, []); await t.ctx.close();
  t = await open('?nosplash=1&welcome=0', { init: app, viewport: { width: 1180, height: 820 }, touch: true });
  assert.deepEqual(await src(t), ['/video/how-to-play-app.mp4', false]); assert.deepEqual(t.errors, []); await t.ctx.close();
  t = await open('?nosplash=1&welcome=0', { viewport: { width: 393, height: 852 }, touch: true });
  assert.deepEqual(await src(t), ['/video/how-to-play.mp4', false]); assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('Footer links in the app: About us, How it works, FAQ and Privacy open in the in-app reader with no grown-ups gate', { skip: skip() }, async () => {
  const app = { fn: () => { window.BLOPPIT_APP = true; } };
  const t = await open('?nosplash=1&welcome=0', { init: app, viewport: { width: 393, height: 852 }, touch: true });
  const tap = (sel) => t.page.evaluate((sel) => { document.querySelector(sel).click(); return [document.getElementById('pageDlg').open, document.getElementById('gateDlg').open, document.getElementById('pageFrame').getAttribute('src')]; }, sel);
  assert.deepEqual(await tap('.appfoot a[href*="/faq/"]'), [true, false, 'pages/faq.html']);
  assert.deepEqual(await tap('.appfoot a[href*="/privacy/"]'), [true, false, 'pages/privacy.html']);
  await t.page.click('#pageClose');
  assert.equal(await t.page.evaluate(() => document.getElementById('pageDlg').open), false);
  // A link that really leaves the app still asks a grown-up
  await t.page.evaluate(() => { const a = document.createElement('a'); a.href = 'https://x.com/playbloppit'; a.id = 'outLink'; document.body.append(a); a.click(); });
  assert.equal(await t.page.evaluate(() => document.getElementById('gateDlg').open), true);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('Brain Trail math: age 9 in October is 4th grade, later levels stay in 4th grade, and puzzles step up a grade only after a long run', { skip: skip() }, async () => {
  const kid = { fn: () => { localStorage.setItem('bloppit-players-v1', JSON.stringify({ cur: 'p1', n: 1, list: [{ id: 'p1', name: 'Alex', age: 9, color: '#D2352B' }] })); localStorage.setItem('bloppit-trail', 'brain'); } };
  const t = await open('?nosplash=1&welcome=0', { init: kid, at: '2026-10-14T15:00:00Z' });
  const st = () => t.page.evaluate(() => window.bloppitMath.state());
  await t.page.evaluate(() => window.bloppitLevel('brain', 13)); await t.page.waitForTimeout(500);
  let m = await st(); assert.equal(m.grade, 4); assert.equal(m.tier, 17, '4th grade, hard step on level 14');
  assert.ok(m.locks.length >= 11, 'enough locked pages to adapt');
  // answer one page: right first time, or wrong first time
  const page = async (k, right) => t.page.evaluate(([k, right]) => { window.bloppitMath.open(k); const M = window.bloppitMath.state(), a = M.q[k].a;
    window.bloppitMath.answer(right ? a : a + 1); if (!right) window.bloppitMath.answer(a); document.getElementById('mathDlg').close(); }, [k, right]);
  for (const k of m.locks.slice(0, 3)) await page(k, true);
  m = await st(); assert.equal(m.tier, 17, 'three right in a row at the top of their own grade: still 4th grade');
  for (const k of m.locks.slice(3, 8)) await page(k, true);
  m = await st(); assert.equal(m.tier, 18, 'eight right in a row on a late level: one step up (5th grade, easy)');
  await t.page.evaluate(() => window.bloppitMath.open(window.bloppitMath.state().locks[8]));
  assert.match(await t.text('#mqTag'), /Stepping up: 5th grade/); await t.page.evaluate(() => document.getElementById('mathDlg').close());
  for (const k of m.locks.slice(8, 11)) await page(k, true);
  m = await st(); assert.equal(m.tier, 18, 'never more than one grade up');
  await t.page.evaluate(() => window.bloppitLevel('brain', 12)); await t.page.waitForTimeout(500);
  m = await st(); assert.equal(m.tier, 18, 'remembered for the next level');
  for (const k of m.locks.slice(0, 2)) await page(k, false);
  m = await st(); assert.equal(m.tier, 17, 'two misses in a row: one step down');
  // the grown-ups' setting says the grade it starts at
  assert.match(await t.page.evaluate(() => document.getElementById('mathTier').textContent), /4th grade math/);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('the Weekly bank: each planned Monday shows its model', { skip: skip() }, async () => {
  for (const [when, name] of [['2026-10-26T13:00:00Z', 'Jack-o’-lantern'], ['2026-11-02T14:00:00Z', 'Red boat'], ['2026-11-16T14:00:00Z', 'Bloppit and the red brick'], ['2026-11-23T14:00:00Z', 'Thanksgiving turkey'], ['2026-11-30T14:00:00Z', 'Moon rocket'], ['2026-12-07T14:00:00Z', 'Ringed planet'], ['2026-12-14T14:00:00Z', 'Snowman and his hat'], ['2026-12-21T14:00:00Z', 'Christmas tree and its star']]) {
    const t = await open('?nosplash=1&welcome=0', { at: when });
    assert.match(await t.text('#hmDailyT'), new RegExp(name)); assert.deepEqual(t.errors, []); await t.ctx.close();
  }
});

test('island pages: Play now under the banner starts that island’s next build; Bloppitopia: found islands glow (not Home Island), misty ones don’t; a special piece keeps its shape on the island (24 Nov 2026)', { skip: skip() }, async () => {
  const seed = () => { if (localStorage.getItem('bloppit-world-v1')) return; const builds = {}, log = []; ['Heart', 'Frog', 'Boat', 'Kite'].forEach((n, i) => { const k = `m:${n}:10`; builds[k] = { n: 10, s: 3, l: 0, t: 1e12 + i, c: 1, k: 'quick' }; log.push(k); });
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ arrived: 1, pupAsked: true, pupName: 2, builds, log, decor: [], films: ['arrival'] })); localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 4, finished: 4, welcome: 1 })); };
  const t = await open('?nosplash=1&welcome=0', { viewport: { width: 390, height: 844 }, touch: true, init: { fn: seed } });
  const playNow = () => t.page.evaluate(() => [...document.querySelectorAll('.ch-play')].filter((x) => !x.hidden && x.offsetParent).map((x) => x.textContent));
  await t.page.evaluate(() => document.getElementById('tab-game').click()); await t.page.waitForTimeout(1200);
  assert.match((await playNow()).join(), /Play now.*Tiny’s Frog Trail level 1: Heart/);
  await t.page.evaluate(() => document.getElementById('tab-cove').click()); await t.page.waitForTimeout(1200);
  assert.match((await playNow()).join(), /Play now.*library/);
  await t.page.evaluate(() => document.getElementById('tab-sea').click()); await t.page.waitForTimeout(1200);
  assert.deepEqual(await playNow(), [], 'nothing washed ashore yet: no Play now on Pippa’s page');
  await t.page.evaluate(() => document.getElementById('tab-game').click()); await t.page.waitForTimeout(1200);
  await t.page.evaluate(() => [...document.querySelectorAll('.ch-play')].find((x) => !x.hidden && x.offsetParent).click());
  await t.page.waitForFunction(() => !document.getElementById('view-build').hidden, null, { timeout: 15000 });
  assert.match(await t.text('#gameBar'), /Heart/);
  // the glow: Brickyard Cove (found), not the islands in the mist, and not Home Island
  await t.page.evaluate(() => { window.bloppitHome(); document.getElementById('tab-island').click(); }); await t.page.waitForTimeout(3500);
  assert.deepEqual(await t.page.evaluate(() => window.bloppitIsleGlows()), ['brickworks']);
  // a special piece keeps its kind, height and print in the island's copy; a copy saved before this is built again with it
  const w = await t.page.evaluate(() => { const k = 'w:2026-11-23', o = JSON.parse(localStorage.getItem('bloppit-world-v1')); o.builds[k] = { n: 26, l: 0, k: 'weekly', t: 2e12, c: 1 }; o.log.push(k); localStorage.setItem('bloppit-world-v1', JSON.stringify(o));
    localStorage.setItem('bloppit-shapes-v1', JSON.stringify({ [k]: { p: 0, b: [0, 0, 0, 1, 1, 9], t: 2e12 } })); return k; });   // an old copy: one plain brick, no v
  await t.page.reload(); await t.page.waitForTimeout(2500);
  await t.page.evaluate(() => document.getElementById('tab-island').click());
  await t.page.waitForFunction((k) => { const s = JSON.parse(localStorage.getItem('bloppit-shapes-v1') || '{}')[k]; return s && s.v === 2; }, w, { timeout: 40000 });
  const sh = await t.page.evaluate((k) => JSON.parse(localStorage.getItem('bloppit-shapes-v1'))[k], w);
  assert.equal(sh.s.length, 1); assert.equal(sh.s[0].sp, 'fan'); assert.ok(sh.s[0].h > 1, 'the tail is taller than a brick'); assert.ok(sh.s[0].print, 'and printed');
  await t.page.waitForFunction((k) => { const m = window.bloppitModel3(k); return m && m.pieces === 1 && m.prints === 1; }, w, { timeout: 15000 });
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('island Play: Bloppitopia keeps the recommended next play; an island plays its own next step; a complete one offers Back to Bloppitopia or Play anyway', { skip: skip() }, async () => {
  const seed = (n) => { const builds = {}, log = [], best = {}; for (let i = 0; i < n; i++) { const k = `t:otter:${i}`; builds[k] = { n: 40, s: 3, t: 1e12 + i, c: 1 }; log.push(k); best[i] = 3; }
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ xp: 50, bonus: 0, builds, log, decor: [], pupName: 3, pupAsked: true, pick: 'treehouse', isle: 1, arrived: 1 }));
    localStorage.setItem('building-blox-game-v1', JSON.stringify({ best })); localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: n, finished: n, welcome: 1 })); };
  for (const n of [5, 15]) {
    const t = await open('?nosplash=1&films=0#island', { init: { fn: seed, arg: n } });
    await t.page.waitForFunction(() => window.bloppitIsland3().ctl, null, { timeout: 90000 });
    const at = async (i) => { await t.page.evaluate((i) => window.bloppitView(i), i); await t.page.waitForTimeout(100);
      return t.page.evaluate(() => { const b = document.querySelector('.is3-play'), a = document.querySelector('.is3-alt'); return [document.querySelector('.v-name').textContent, b.textContent, a.hidden ? '' : a.textContent]; }); };
    const [, world] = await at(0); assert.match(world, /^▶ Play next/);
    const [frog, play, alt] = await at(3); assert.equal(frog, 'Frog Forest');
    if (n === 5) { assert.match(play, /^▶ PlayTiny’s Frog Trail level 6/); assert.equal(alt, ''); }
    else { assert.match(play, /Back to Bloppitopia✓ Frog Forest is complete!/); assert.equal(alt, '▶ Play anyway'); }
    const [, brain] = await at(4); assert.match(brain, /^▶ PlayNora’s Brain Trail level 1/);
    assert.deepEqual(t.errors, []); await t.ctx.close();
  }
});

test('Nora can be tapped on Brainpeak at every stage (the mountain never breaks a tap; a friend wins over the land behind)', { skip: skip() }, async () => {
  const seed = (n) => { const builds = {}, log = [], g = { best: {}, bbest: {}, sbest: {} }; for (let i = 0; i < n; i++) { const k = `t:brain:${i}`; builds[k] = { n: 40, s: 3, t: 1e12 + i, c: 1 }; log.push(k); g.bbest[i] = 3; }
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ xp: 50, bonus: 0, builds, log, decor: [], pupName: 3, pupAsked: true, pick: 'treehouse', isle: 1, arrived: 1 }));
    localStorage.setItem('building-blox-game-v1', JSON.stringify(g)); localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 5, finished: 5, welcome: 1 })); };
  for (const n of [0, 3, 15]) {
    const t = await open('?nosplash=1&films=0#island', { init: { fn: seed, arg: n } });
    await t.page.waitForFunction(() => window.bloppitIsland3().ctl, null, { timeout: 90000 });
    await t.page.evaluate(() => window.bloppitView(4)); await t.page.waitForTimeout(1500);
    const r = await t.page.evaluate(() => { const I = window.bloppitIsland3(), g = I.cast.nora.g, cv = I.r.domElement.getBoundingClientRect(), out = [];
      for (const [dx, fy] of [[0, .3], [0, .6], [-.35, .5], [.35, .5], [0, .9]]) { const v = g.localToWorld(new THREE.Vector3(dx, .2 + 2.3 * fy, 0)).project(I.cam);
        out.push(window.bloppitPick(cv.left + (v.x + 1) / 2 * cv.width, cv.top + (1 - v.y) / 2 * cv.height)); } return out; });
    assert.deepEqual(r, Array(5).fill('char:nora'), `${n} levels: ${r}`);
    assert.deepEqual(t.errors, []); await t.ctx.close();
  }
});

test('Blitz is fair at any age: Swoop paces himself on the child (a first guess from age, then their own pace)', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&welcome=0');
  const r = await t.page.evaluate(() => { const F = window.bloppitBlitzFair, a = [F.agePace(5), F.agePace(9), F.agePace(14), F.pace()]; F.save(60, 10); const b = F.pace(); F.save(30, 10); return [...a, b, F.pace(), F.fair]; });
  assert.deepEqual(r, [8.5, 5, 3.3, 6, 6, 4.8, { easy: 1.26, medium: 1.084, hard: 1, boss: .97 }]);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('Bloppitopia: Bloppit and the otter turn 3D even when their models arrive after the friends’ (they used to stay drawings)', { skip: skip() }, async () => {
  const seed = { fn: () => { const builds = {}, log = []; for (let i = 0; i < 3; i++) { const k = `m:M${i}:10`; builds[k] = { n: 10, s: 2, t: 1e12 + i, c: 1 }; log.push(k); }
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ xp: 30, bonus: 0, builds, log, decor: [], pupName: 3, pupAsked: true, isle: 1, arrived: 1 })); localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 3, finished: 3, welcome: 1 })); } };
  const t = await open('?nosplash=1&hour=11#island', { init: seed, slow: { files: ['/3d/bloppit.glb', '/3d/pup.glb', '/3d/pup-growing.glb', '/3d/pup-older.glb'], ms: 12000 } });
  await t.page.waitForFunction(() => { const I = window.bloppitIsland3(), C = I.cast || {}; return C.tiny && C.tiny.i3 && C.tiny.i3.P.kind === 'model'; }, null, { timeout: 90000, polling: 300 });
  assert.notEqual(await t.page.evaluate(() => window.bloppitIsland3().b3?.P.kind), 'model');   // the friends first: Bloppit is still his drawing
  await t.page.waitForFunction(() => { const I = window.bloppitIsland3(); return I.b3 && I.b3.P.kind === 'model' && I.p3 && I.p3.P.kind === 'model'; }, null, { timeout: 90000, polling: 300 });
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('Bloppitopia renders every stage in 3D (models, buildings, the islands nearby), and as a drawing without WebGL', { skip: skip() }, async () => {
  const seed = (n) => { const builds = {}, log = []; for (let i = 0; i < n; i++) { const k = `m:Model${i}:${10 + i}`; builds[k] = { n: 10 + i, s: 2, t: 1e12 + i, c: 1 }; log.push(k); }
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ xp: n * 10, bonus: 0, builds, log, decor: n >= 3 ? ['flag'] : [], pupName: 3, pupAsked: true, isle: 1 })); localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: n, finished: n, welcome: 1 })); };
  const isles = ['otterwood', 'brainpeak', 'sunrise', 'blitzbay', 'brickworks'];
  for (const [n, models] of [[0, 0], [1, 1], [3, 3], [10, 10]]) {
    const t = await open('?nosplash=1#island', { init: { fn: seed, arg: n } });
    assert.match(await t.text('#isStage'), /^Bubbles · Level \d+ (Pup|Splash)/);
    const w = await t.page.evaluate((ids) => { const I = window.bloppitIsland3(), P = window.bloppitIslandPoint; return { ok: I.ok, models: I.shown.list.length, home: !!(P('home:home0') || P('home:home1') || P('home:home3') || P('home:home10') || P('home:home')), garden: !!P('home:garden'), isles: ids.every((d) => P('isle:' + d)) }; }, isles);
    assert.deepEqual(w, { ok: true, models, home: true, garden: n >= 2, isles: true });
    assert.deepEqual(t.errors, []); await t.ctx.close();
  }
  // no WebGL: the drawn island, still tappable
  const t = await open('?nosplash=1&island3d=0#island', { init: { fn: (n) => { const builds = { 'm:Heart:9': { n: 9, s: 3, t: 1e12, c: 1 } }; localStorage.setItem('bloppit-world-v1', JSON.stringify({ xp: 10, bonus: 0, builds, log: ['m:Heart:9'], decor: [], pupName: 3, pupAsked: true, isle: 1 })); localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 1, finished: 1, welcome: 1 })); }, arg: 1 } });
  assert.equal(await t.page.evaluate(() => document.querySelectorAll('#isWorld svg [data-info="place:hut"]').length), 1);
  await t.ctx.close();
});

test('phone: a Trail level starts with the thing to do, short enough not to fold; a folded message opens again on a tap (21 Nov 2026)', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&welcome=0', { viewport: { width: 390, height: 844 }, touch: true, init: { fn: () => localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 2, finished: 2, welcome: 1 })) } });
  await t.page.evaluate(() => window.bloppitLevel('otter', 0)); await t.page.waitForTimeout(1500);
  assert.equal(await t.view(), 'view-build');
  const st = await t.text('#status'); assert.match(st, /Open the parts box to build the /); assert.ok(st.length <= 60, `short enough not to fold: "${st}"`);
  await t.page.waitForTimeout(5000); assert.equal(await t.page.evaluate(() => document.getElementById('status').classList.contains('brief')), false, 'a short message never folds');
  // a long one folds after 4.5 s; a tap opens it in full
  await t.page.evaluate(() => { const b = document.getElementById('hintBtn'); b.click(); }); await t.page.waitForTimeout(300);
  const long = await t.page.evaluate(() => document.getElementById('status').textContent.length);
  if (long > 60) {
    await t.page.waitForFunction(() => document.getElementById('status').classList.contains('brief'), null, { timeout: 8000 });
    await t.page.locator('#status').click();
    assert.equal(await t.page.evaluate(() => document.getElementById('status').classList.contains('brief')), false, 'open again after a tap');
  }
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('a relay: one friend builds the steps they picked, the other finishes, both islands get the model', { skip: skip() }, async () => {
  const seeded = { fn: () => localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 2, finished: 2, welcome: 1 })) };
  const a = await open('?nosplash=1&welcome=0#blitz', { init: seeded });
  await a.page.evaluate(() => { document.getElementById('bzName').value = 'A'; const sel = document.getElementById('bzModel'); sel.value = [...sel.options].find((o) => o.value !== 'cur').value; sel.dispatchEvent(new Event('change')); });
  await a.page.waitForTimeout(600);
  // the first player builds 3 steps (21 Nov 2026: picked on the card; half is the default)
  assert.equal(await a.page.evaluate(() => document.getElementById('bzRelayPer').value), '0');
  await a.page.evaluate(() => { document.getElementById('bzRelayPer').value = '3'; document.getElementById('bzRelayGo').click(); }); await a.page.waitForTimeout(1200);
  assert.equal(await a.view(), 'view-build'); assert.match(await a.text('#status'), /You build steps 1 to 3; your friend builds 4 to \d+/);
  for (let i = 0; i < 60; i++) { await autoPlace(a.page, 1); if (await a.page.evaluate(() => document.getElementById('trialDlg').open)) break; }
  await a.page.waitForTimeout(1500);
  const code = await a.text('#trCode'); assert.match(code, /^[A-Z0-9]{6}$/); assert.match(await a.text('#trTitle'), /Your part is done/); assert.match(await a.text('#trialDlg'), /build steps 4 to \d+/);
  await a.page.evaluate(() => document.getElementById('trDone').click()); await a.page.waitForTimeout(800);
  assert.match(await a.text('#chMineList'), /Waiting for your friend/);
  const b = await open('?nosplash=1&welcome=0#blitz', { init: seeded });
  await b.page.evaluate((c) => { document.getElementById('bzCodeIn').value = c; document.getElementById('bzJoin').click(); }, code); await b.page.waitForTimeout(2500);
  assert.match(await b.text('#chPreview'), /passed you a puzzle/); assert.match(await b.text('#chPreview'), /built steps 1 to 3\./);
  await b.page.evaluate(() => document.getElementById('relGo').click()); await b.page.waitForTimeout(1200);
  assert.equal(await b.view(), 'view-build'); assert.doesNotMatch(await b.text('#progress'), /^0 of/);
  for (let i = 0; i < 60; i++) { await autoPlace(b.page, 1); if (await b.page.evaluate(() => /Every step complete/.test(document.getElementById('status').textContent))) break; }
  await b.page.waitForFunction(() => document.getElementById('trialDlg').open && /Finished together/.test(document.getElementById('trTitle').textContent), null, { timeout: 15000 });
  await b.page.waitForFunction(() => /built steps 1 to 3, you built the rest/.test(document.getElementById('trialDlg').textContent), null, { timeout: 15000 });
  const wb = JSON.parse(await b.page.evaluate(() => localStorage.getItem('bloppit-world-v1'))); assert.equal(wb.log.length, 1); assert.match(wb.log[0], /^r:/);
  assert.deepEqual(b.errors, []); await b.ctx.close();
  // the first player hears about it on the Blitz page
  await a.page.evaluate(() => window.bloppitHome()); await a.page.waitForTimeout(300);
  await a.page.evaluate(() => document.querySelector('.hm-tile[data-go="mp"]').click()); await a.page.waitForTimeout(400); await a.page.evaluate(() => document.querySelector('[data-go-race]').click()); await a.page.waitForTimeout(2500);
  assert.match(await a.text('#trTitle'), /Your passed puzzle is finished/);
  const wa = JSON.parse(await a.page.evaluate(() => localStorage.getItem('bloppit-world-v1'))); assert.equal(wa.log.length, 1);
  assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('a crew: make, ask to join, let in, a build elsewhere leaves the Mega Build alone, a phrase on the board, a report hides it', { skip: skip() }, async () => {
  // Each player needs builds behind them: the crew card gets their save onto the server (a pup) before a crew can be made
  const mkPlayer = async () => { const t = await open('?nosplash=1&chars3d=0', { init: { fn: () => { if (localStorage.getItem('bloppit-world-v1')) return; const builds = {}, log = [];
      for (let i = 0; i < 3; i++) { const k = `m:Model${i}:10`; builds[k] = { n: 10, s: 2, t: 1e12 + i, c: 1, k: 'quick' }; log.push(k); }
      localStorage.setItem('bloppit-world-v1', JSON.stringify({ xp: 30, bonus: 0, builds, log, decor: [], pupName: 3, pupAsked: true, isle: 1, arrived: 1, pick: 'tree' }));
      localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 3, finished: 3, welcome: 1 })); } } });
    return t; };
  const a = await mkPlayer(), b = await mkPlayer();
  // Together has two halves: Play with Friends (no crews on it) and Your Crews (also the menu's tile)
  const hub = async (t) => { await t.page.evaluate(() => window.bloppitHome()); await t.page.evaluate(() => { location.hash = '#together'; document.getElementById('tab-mp').click(); document.getElementById('tgFriends').click(); }); await t.page.waitForTimeout(800);
    assert.equal(await t.page.evaluate(() => { const c = document.getElementById('crewCard'); return !!c && c.offsetParent === null; }), true, 'Play with Friends has no crews on it');
    assert.equal(await t.page.evaluate(() => [...document.querySelectorAll('#view-mp .t-crew')].some((e) => e.offsetParent)), false, 'and no Your Crews tile');
    await t.page.evaluate(() => window.bloppitHome()); await t.page.evaluate(() => document.querySelector('.hm-tile[data-go="crew"]').click()); await t.page.waitForTimeout(1500);
    assert.equal(await t.page.evaluate(() => document.getElementById('view-mp').dataset.sub), 'crews'); };
  await hub(a);
  await a.page.evaluate(() => { [0, 1, 5].forEach((k, i) => { document.getElementById('crewW' + i).value = String(k); document.getElementById('crewW' + i).dispatchEvent(new Event('change')); }); document.querySelector('#crewPick input[value="2"]').checked = true; document.getElementById('crewMake').click(); }); await a.page.waitForTimeout(1500);
  const code = await a.page.evaluate(() => document.querySelector('#crewOpen .cc')?.textContent); assert.match(code || '', /^[A-Z0-9]{6}$/);
  assert.match(await a.text('#crewOpen h2'), /Brave Puffin Patrol/);   // the crew's own name, picked word by word
  assert.match(await a.text('#crewOpen'), /Space Station: not started yet/);   // the puzzle picked when making the crew
  assert.equal(await a.page.evaluate(() => document.querySelectorAll('#crewPick .crew-pzopt').length), 10);
  await hub(b);
  await b.page.evaluate((c) => { document.getElementById('crewCodeIn').value = c; document.getElementById('crewJoin').click(); }, code); await b.page.waitForSelector('[data-crew-join]', { timeout: 15000 });
  await b.page.evaluate(() => document.querySelector('[data-crew-join]').click()); await b.page.waitForTimeout(1200);
  assert.match(await b.text('#crewOpen'), /Waiting for the crew’s maker/);
  await hub(a); await a.page.evaluate((c) => document.querySelector(`[data-crew="${c}"]`).click(), code); await a.page.waitForTimeout(800);
  await a.page.evaluate(() => document.querySelector('[data-crew-ok]').click()); await a.page.waitForTimeout(1500);
  assert.equal(await a.page.evaluate(() => document.querySelectorAll('#crewOpen .crew-members span').length), 2);
  await a.page.evaluate(() => document.getElementById('crewClose').click());
  // B finishes a Trail level: bricks go to the crew's puzzle
  await b.page.evaluate(() => window.bloppitHome()); await b.page.evaluate(() => { document.querySelector('[data-go="otter"]').click(); document.getElementById('qpIsle').click(); }); await b.page.waitForTimeout(500);
  await b.page.evaluate(() => [...document.querySelectorAll('#view-game button')].find((x) => /Heart/.test(x.textContent) && x.offsetParent).click()); await b.page.waitForTimeout(800);
  await b.page.evaluate(() => [...document.querySelectorAll('button')].find((x) => /^(Play|Start|Build)/.test(x.textContent.trim()) && x.offsetParent)?.click()); await b.page.waitForTimeout(800);
  for (let i = 0; i < 40; i++) { await autoPlace(b.page, 1); if (await b.page.evaluate(() => /Every step complete/.test(document.getElementById('status').textContent))) break; }
  await b.page.waitForFunction(() => document.getElementById('winDlg').open, null, { timeout: 15000 }); await b.page.evaluate(() => document.getElementById('winDlg').close());
  await hub(b); await b.page.evaluate((c) => document.querySelector(`[data-crew="${c}"]`).click(), code); await b.page.waitForTimeout(800);
  // a build elsewhere doesn't go into the Mega Build any more: it's built brick by brick (19 Nov 2026)
  assert.match(await b.text('#crewOpen'), /Space Station: not started yet · \d+ tiles/); assert.doesNotMatch(await b.text('#crewOpen'), /2,000 bricks/);
  await b.page.setViewportSize({ width: 390, height: 600 });   // a phone: the board is well down the crew's page
  await b.page.evaluate(() => document.querySelector('[data-crew-say="0"]').scrollIntoView({ block: 'center' }));
  const yBefore = await b.page.evaluate(() => scrollY); assert.ok(yBefore > 100, 'the board is below the top of the page');
  await b.page.evaluate(() => document.querySelector('[data-crew-say="0"]').click());
  await b.page.waitForFunction(() => !!document.querySelector('#crewFeed .crew-post.me'), null, { timeout: 15000 });
  assert.ok(Math.abs(await b.page.evaluate(() => scrollY) - yBefore) < 120, 'after a post the page stays at the crew board (Steff, 24 Dec 2026)');
  assert.match(await b.text('#crewFeed'), /Nice clean build!/);
  // Crew news: A sees a dot on the menu's Your Crews tile and a New chip, then what happened since; opening the crew clears it
  await hub(a);
  assert.equal(await a.page.evaluate(() => { const d = document.querySelector('.hm-tile[data-go="crew"] .news-dot'); return !!d && !d.hidden; }), true);
  for (const sel of ['#tab-mp', '#tgCrews']) assert.equal(await a.page.evaluate((s) => { const d = document.querySelector(`${s} .news-dot`); return !!d && !d.hidden; }, sel), true, `and on ${sel}`);   // the Together tab and the switch's Your Crews half
  assert.match(await a.text('#crewList'), /New/);
  await a.page.evaluate((c) => document.querySelector(`[data-crew="${c}"]`).click(), code); await a.page.waitForTimeout(800);
  const since = await a.text('#crewOpen .crew-since'); assert.match(since, /Since you were last here/); assert.doesNotMatch(since, /added 10 bricks/); assert.match(since, /1 new on the crew board/);
  assert.equal(await a.page.evaluate(() => document.querySelector('.hm-tile[data-go="crew"] .news-dot').hidden), true);
  assert.match(await a.text('#crewFeed'), /Nice clean build!/);
  await a.page.evaluate(() => document.querySelector('[data-crew-report]').click()); await a.page.evaluate(() => document.querySelector('[data-crew-report]').click()); await a.page.waitForTimeout(1200);
  assert.doesNotMatch(await a.text('#crewFeed'), /Nice clean build!/);
  assert.deepEqual(a.errors, []); assert.deepEqual(b.errors, []); await a.ctx.close(); await b.ctx.close();
});

test('island: tap anything for its card; drag a model anywhere on the grass; put away and back; the weekly board shows by default and a grown-up can switch it off', { skip: skip() }, async () => {
  const t = await open('?nosplash=1#island', { init: { fn: () => { const builds = {}, log = []; for (let i = 0; i < 3; i++) { const k = `m:Model${i}:${10 + i}`; builds[k] = { n: 10 + i, s: 3, t: 1e12 + i, c: 1, d: 95000 }; log.push(k); }
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ xp: 30, bonus: 0, builds, log, decor: ['flag'], pupName: 3, pupAsked: true, isle: 1, arrived: 1 })); localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 3, finished: 3, welcome: 1 })); } } });
  const models = () => t.page.evaluate(() => window.bloppitIsland3().shown.list.map((m) => m.key));
  assert.equal((await models()).length, 3);
  const pt = (id) => t.page.evaluate((i) => window.bloppitIslandPoint(i), id);
  const still = () => t.page.waitForFunction(() => !window.bloppitIsland3().fly, null, { timeout: 20000, polling: 100 }).then(() => t.page.waitForTimeout(300),
    async (e) => { console.log('STILLDBG', await t.page.evaluate(() => { const I = window.bloppitIsland3(); return JSON.stringify({ fly: I.fly && { dur: I.fly.dur, el: Math.round(performance.now() - I.fly.t0) }, raf: I.raf, hidden: I.hidden, on: I.on, down: I.down, lastAgo: Math.round(performance.now() - (I.last || 0)), view: I.viewI, rev: I.revealing, arr: I.arrive && Object.keys(I.arrive) }); })); throw e; });
  const tap = async (id) => { await still(); const c = await pt(id); await t.page.mouse.click(c.x, c.y); await t.page.waitForTimeout(1200);
    await t.page.waitForFunction(() => !document.getElementById('isTip').hidden, null, { timeout: 4000, polling: 100 }).catch(() => {}); const txt = await t.text('#isTip');
    await t.page.evaluate(() => document.querySelector('#isTip .tt-x')?.click());
    if (await t.page.evaluate(() => { if (window.bloppitIsland3().viewI) { window.bloppitView(0); return true; } return false; })) await still();   // tapping flies there; back to the whole world
    return txt; };
  // characters: the first tap is a reaction (a word in a bubble), the second shows who they are
  const tapChar = async (id) => { await still(); let c = await pt(id);
    // record what's said the moment it appears: a bubble lasts 2s, and on a test machine with no GPU the camera's flight can hold the page longer than that
    await t.page.evaluate(() => { window.__said = ''; const grab = () => document.querySelectorAll('#isWorld .is3-say, #isWorld .is3-banner').forEach((b) => { if (!b.hidden && b.textContent) window.__said = b.textContent; });
      (window.__saidObs ||= new MutationObserver(grab)).disconnect(); document.querySelectorAll('#isWorld .is3-say, #isWorld .is3-banner').forEach((b) => window.__saidObs.observe(b, { attributes: true, childList: true, characterData: true, subtree: true })); });
    await t.page.mouse.click(c.x, c.y);
    // a word in a bubble, or (a longtail woken at night) a grumble in the banner
    await t.page.waitForFunction(() => window.__said, null, { timeout: 4000, polling: 100 }).catch(() => {});
    const said = await t.page.evaluate(() => window.__said);
    assert.ok(said, 'a reaction for ' + id); assert.equal(await t.page.evaluate(() => document.getElementById('isTip').hidden), true);
    await still(); c = await pt(id);
    await t.page.evaluate(() => { const I = window.bloppitIsland3(); if (I.lastPoke) I.lastPoke.t = performance.now(); });   // 'soon after': the camera's flight takes seconds on a test machine with no GPU
    await t.page.mouse.click(c.x, c.y); await t.page.waitForTimeout(400); const txt = await t.text('#isTip');
    await t.page.evaluate(() => document.querySelector('#isTip .tt-x')?.click()); if (await t.page.evaluate(() => { if (window.bloppitIsland3().viewI) { window.bloppitView(0); return true; } return false; })) await still();
    return txt; };
  // places, Bloppit, the pup, a decoration, the islands nearby: each says what it is, its level and what's next
  assert.match(await tap('land:beach'), /Home Island.*Builds finished3.*Islands discovered/);
  assert.match(await tapChar('bloppit'), /Bloppit.*storm.*build buddy.*Secret.*red brick/);
  assert.match(await tapChar('longtail:easy'), /Swoop the longtail.*(Blitz Bay’s racer|Asleep on Blitz Bay).*goggles.*Secret.*Speeds beaten.*Did you know\?.*tropicbirds.*Race 1 of 20.*Choose your own race/);
  assert.match(await tapChar('char:pippa'), /Pippa the penguin.*Flipper Beach.*Secret.*A yellow two-stud brick.*still in the mist.*Play Pippa’s puzzle/);
  assert.match(await tapChar('pup'), /Bubbles.*Level \d+ Pup.*1 stud.*Otter Level.*Wardrobe.*Name or colour/);
  assert.match(await tap('decor:flag'), /Flag/);
  assert.match(await tap('isle:sunrise'), /A misty island.*Pippa’s first puzzle washes ashore at 7%.*Back to Bloppitopia/);
  assert.match(await tap('isle:blitzbay'), /A misty island.*Race Swoop/);
  { await still(); const c = await pt('isle:sunrise'); await t.page.mouse.click(c.x, c.y); await t.page.waitForTimeout(600); await still();
    assert.equal(await t.page.evaluate(() => { const I = window.bloppitIsland3(), s = I.isles.sunrise; return Math.hypot(I.ctl.target.x - s.x, I.ctl.target.z - s.z) < 1; }), true);   // flew there
    assert.match(await t.text('#isWorld .is3-views .v-name'), /misty island/);
    assert.equal(await t.page.evaluate(() => document.querySelector('#isWorld .is3-views .v-world').hidden), false);   // one tap back to the whole world, from any view
    await t.page.evaluate(() => { document.querySelector('#isTip .tt-x')?.click(); document.querySelector('#isWorld .is3-views .v-world').click(); }); await still();
    assert.equal(await t.text('#isWorld .is3-views .v-name'), 'Bloppitopia'); assert.equal(await t.page.evaluate(() => document.querySelector('#isWorld .is3-views .v-world').hidden), true);
    // the whole map turns too: a one-finger drag looks around it (the arrows move between views)
    const dir = () => t.page.evaluate(() => { const I = window.bloppitIsland3(); return I.cam.position.clone().sub(I.ctl.target).normalize().toArray().map((v) => +v.toFixed(2)); });
    const d0 = await dir(), w = await t.page.evaluate(() => { const r = document.querySelector('#isWorld canvas').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height * .8 }; });
    await t.page.mouse.move(w.x + 120, w.y); await t.page.mouse.down(); await t.page.mouse.move(w.x, w.y, { steps: 5 }); await t.page.mouse.move(w.x - 120, w.y, { steps: 5 }); await t.page.mouse.up(); await t.page.waitForTimeout(400); await still();
    assert.notDeepEqual(await dir(), d0); assert.equal(await t.text('#isWorld .is3-views .v-name'), 'Bloppitopia');
    await t.page.evaluate(() => window.bloppitView(1)); await still(); assert.equal(await t.text('#isWorld .is3-views .v-name'), 'Home Island');
    // in a chosen view the camera is free: the same drag looks around instead of moving on
    { const d1 = await dir(), m = await t.page.evaluate(() => { const r = document.querySelector('#isWorld canvas').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height * .4 }; });
      await t.page.mouse.move(m.x + 120, m.y); await t.page.mouse.down(); await t.page.mouse.move(m.x, m.y, { steps: 5 }); await t.page.mouse.move(m.x - 120, m.y, { steps: 5 }); await t.page.mouse.up(); await t.page.waitForTimeout(600); await still();
      assert.notDeepEqual(await dir(), d1); assert.equal(await t.text('#isWorld .is3-views .v-name'), 'Home Island'); }
    await t.page.evaluate(() => window.bloppitView(0)); await still(); }
  // a model: where it came from, when, stars, best time; then put it away (the card's button)
  const key = (await models())[0];
  const c = await pt('model:' + key); await t.page.mouse.click(c.x, c.y); await t.page.waitForTimeout(400);
  assert.match(await t.text('#isTip'), /From.*Build Anything with Bibi.*First built.*Best time1:35.*Bricks/);
  await t.page.evaluate(() => [...document.querySelectorAll('#isTip [data-a]')].find((b) => /Put away/.test(b.textContent)).click()); await t.page.waitForTimeout(500);
  assert.equal((await models()).includes(key), false);
  await t.page.evaluate((k) => document.querySelector(`#buildsGrid [data-mkey="${k}"]`).click(), key); await t.page.waitForTimeout(300);
  await t.page.evaluate(() => [...document.querySelectorAll('#isTip [data-a]')].find((b) => /Put on Bloppitopia/.test(b.textContent)).click()); await t.page.waitForTimeout(500);
  assert.equal((await models()).includes(key), true);
  // drag it to a new spot: it stays where it's dropped, on the grass
  const a = await pt('model:' + key);
  await t.page.mouse.move(a.x, a.y); await t.page.mouse.down(); await t.page.mouse.move(a.x - 20, a.y + 10, { steps: 4 }); await t.page.mouse.move(a.x - 60, a.y + 30, { steps: 8 }); await t.page.mouse.up(); await t.page.waitForTimeout(600);
  const w = JSON.parse(await t.page.evaluate(() => localStorage.getItem('bloppit-world-v1')));
  assert.ok(Array.isArray(w.pos[key]), JSON.stringify(w.pos));
  const m = await t.page.evaluate((k) => window.bloppitIsland3().shown.list.find((x) => x.key === k), key);
  assert.ok(m && m.placed, JSON.stringify(m));
  assert.equal(await t.page.evaluate(() => document.getElementById('isTip').hidden), true);   // a drag is not a tap
  // buy a bench: the island shows it and says how to move it; drag it and it stays there
  await still(); await t.page.evaluate(() => document.getElementById('isDecor').click());
  await t.page.evaluate(() => { const b = document.querySelector('#decorGrid [data-decor="bench"]'); b.click(); });
  assert.match(await t.text('#decorGrid [data-decor="bench"]'), /Tap again to buy/);
  await t.page.evaluate(() => document.querySelector('#decorGrid [data-decor="bench"]').click());
  await t.page.waitForFunction(() => /bench is here.*drag it/i.test(document.querySelector('#isWorld .is3-banner')?.textContent || ''), null, { timeout: 30000, polling: 100 })
    .catch(async (e) => { console.log('NOBANNER', await t.page.evaluate(() => JSON.stringify([document.querySelector('#isWorld .is3-banner')?.textContent, window.bloppitIsland3().on, JSON.parse(localStorage.getItem('bloppit-world-v1')).decor, document.getElementById('isShop').hidden]))); throw e; });
  const benchMoved = () => t.page.waitForFunction(() => Array.isArray((JSON.parse(localStorage.getItem('bloppit-world-v1')).pos || {})['decor:bench']), null, { timeout: 6000, polling: 100 }).then(() => true, () => false);
  let moved = false;
  for (let i = 0; i < 2 && !moved; i++) { await still(); const bc = await pt('decor:bench');
    await t.page.mouse.move(bc.x, bc.y); await t.page.mouse.down(); await t.page.mouse.move(bc.x + 20, bc.y + 10, { steps: 4 }); await t.page.mouse.move(bc.x + 70, bc.y + 30, { steps: 8 }); await t.page.mouse.up();
    moved = await benchMoved(); if (!moved) console.log('BENCHMISS', JSON.stringify(bc), await t.page.evaluate((c) => window.bloppitPick(c.x, c.y) + ' ' + JSON.stringify(window.bloppitIsland3().ctl.target) + ' fly:' + !!window.bloppitIsland3().fly + ' tip:' + document.getElementById('isTip').hidden + ' el:' + document.elementFromPoint(c.x, c.y)?.className + ' scrollY:' + scrollY + ' canvas:' + JSON.stringify(document.querySelector('#isWorld canvas').getBoundingClientRect()) + ' head:' + document.querySelector('header.top').getBoundingClientRect().bottom, bc)); }
  assert.ok(moved, 'the bench stays where it was dragged');
  // put the bench away from its card, then back from the Decorate list
  await still(); { const bc = await pt('decor:bench'); await t.page.mouse.click(bc.x, bc.y); }
  await t.page.waitForFunction(() => !document.getElementById('isTip').hidden && /Bench/.test(document.getElementById('isTip').textContent), null, { timeout: 6000, polling: 100 });
  await t.page.evaluate(() => [...document.querySelectorAll('#isTip [data-a]')].find((b) => /Put it away/.test(b.textContent)).click()); await t.page.waitForTimeout(800);
  assert.equal(await t.page.evaluate(() => JSON.parse(localStorage.getItem('bloppit-world-v1')).away['decor:bench'] > 0), true);
  assert.equal(await pt('decor:bench'), null);   // gone from the island
  await t.page.evaluate(() => document.getElementById('isDecor').click());
  assert.match(await t.text('#decorGrid [data-decor="bench"]'), /tap to put it back/);
  await t.page.evaluate(() => document.querySelector('#decorGrid [data-decor="bench"]').click()); await t.page.waitForTimeout(1500);
  assert.equal(await t.page.evaluate(() => JSON.parse(localStorage.getItem('bloppit-world-v1')).away['decor:bench'] > 0), false);
  assert.ok(await pt('decor:bench'), 'the bench is back');
  // the keyboard list has everything too
  assert.ok(await t.page.evaluate(() => document.querySelectorAll('#isA11y [data-info]').length > 15));
  // the board on the Weekly page (Bibi's, through Quick Bricks)
  await t.page.evaluate(() => { document.getElementById('tab-cove').click(); document.getElementById('qbWeekly').click(); }); await t.page.waitForTimeout(1200);
  assert.equal(await t.page.evaluate(() => document.getElementById('dyBoard').hidden), false);
  await t.page.waitForFunction(() => document.getElementById('dyBoardList').textContent.trim().length > 0, null, { timeout: 15000 });   // the board comes from the server
  assert.match(await t.text('#dyBoardList'), /Nobody on the board yet|\d/);   // empty, or rows from other tests' Weeklies (the server is shared)
  // the grown-up switch turns it off (and it stays off)
  assert.equal(await t.page.evaluate(() => { const c = document.getElementById('grownBoard'); c.checked = false; c.dispatchEvent(new Event('change')); return document.getElementById('dyBoard').hidden; }), true, 'off hides the board');
  assert.equal(await t.page.evaluate(() => Object.keys(localStorage).some(k => k.includes('bloppit-board-v1') && localStorage.getItem(k) === '0')), true, 'off is remembered');
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('family key: make, attach a player, bring the player to another device', { skip: skip() }, async () => {
  const a = await open('?nosplash=1#island', { init: { fn: () => { if (!localStorage.getItem('bloppit-world-v1')) localStorage.setItem('bloppit-world-v1', JSON.stringify({ arrived: 1, pupAsked: true, pupName: 5, builds: {}, log: [] })); } } });
  await a.page.evaluate(() => document.querySelector('#isWorld .is3-play').click()); await a.page.waitForTimeout(1500);
  await autoPlace(a.page, +(await a.text('#progress')).match(/0 of (\d+)/)[1]); await finishFirst(a.page);
  await a.page.evaluate(() => window.bloppitHome()); await a.page.waitForTimeout(500);
  const grown = async (t) => { await t.page.evaluate(() => document.getElementById('whoBtn').click()); await t.page.waitForTimeout(300); await t.page.evaluate(() => document.getElementById('whoGrown').click()); await t.page.waitForTimeout(1200); };
  await grown(a);
  await a.page.evaluate(() => document.getElementById('famMake').click()); await a.page.waitForFunction(() => /^[A-Z0-9]{12}$/.test(document.getElementById('famKeyOut').textContent.trim()), null, { timeout: 15000 }).catch(() => {});
  const key = await a.text('#famKeyOut'); assert.match(key, /^[A-Z0-9]{12}$/);
  await a.page.evaluate(() => document.getElementById('famAttach').click()); await a.page.waitForTimeout(1500);
  for (let i = 0; i < 20 && /Loading/.test(await a.text('#famList')); i++) await a.page.waitForTimeout(500);
  assert.match(await a.text('#famList'), /Finn .* 1 build .* on this device/);
  await a.ctx.close();
  const b = await open('?nosplash=1&welcome=0'); await grown(b);
  await b.page.evaluate((k) => { document.getElementById('famKeyIn').value = k; document.getElementById('famGo').click(); }, key); await b.page.waitForTimeout(1500);
  await b.page.evaluate(() => document.querySelector('[data-fam-bring]').click()); await b.page.waitForTimeout(1500);
  for (let i = 0; i < 20 && !/on this device/.test(await b.text('#famList')); i++) await b.page.waitForTimeout(500);
  assert.match(await b.text('#famList'), /on this device/);
  assert.equal(await b.page.evaluate(() => JSON.parse(localStorage.getItem('bloppit-players-v1')).list.filter((p) => p.pup).length), 1);
  assert.deepEqual(b.errors, []); await b.ctx.close();
});

test('a photo becomes a picture a child can finish: Small by default, three sizes, at most 8 colours, zoom, and a new photo replaces the last', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&welcome=0#photos');
  await t.page.evaluate(() => document.querySelector('[data-qb-go="photo"]').click()); await t.page.waitForTimeout(300);
  // a made-up "photo": a speckled sky, grass and a red ball (speckle is what used to turn into hundreds of single tiles)
  const png = (w, h) => t.page.evaluate(([w, h]) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#7db7e8'); g.addColorStop(.6, '#cfe6f7'); g.addColorStop(.61, '#4f9a3c'); g.addColorStop(1, '#2f6e27'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    let s = 7; for (let i = 0; i < 6000; i++) { s = (s * 16807) % 2147483647; const px = s % w; s = (s * 16807) % 2147483647; const py = s % h; x.fillStyle = `rgba(${s % 255},${(s >> 8) % 255},${(s >> 16) % 255},.25)`; x.fillRect(px, py, 3, 3); }
    x.fillStyle = '#d6221c'; x.beginPath(); x.arc(w * .5, h * .55, Math.min(w, h) * .25, 0, 7); x.fill(); return c.toDataURL('image/png').split(',')[1]; }, [w, h]);
  const add = async (name, w, h) => { await t.page.setInputFiles('#file', { name, mimeType: 'image/png', buffer: Buffer.from(await png(w, h), 'base64') });
    await t.page.waitForFunction((n) => document.getElementById('ubName').textContent.toLowerCase() === n && /tiles/.test(document.getElementById('picInfo').textContent), name.replace(/\.png$/, ''), { timeout: 30000 }); await t.page.waitForTimeout(400); };
  const st = () => t.page.evaluate(() => ({ n: +document.getElementById('picInfo').textContent.match(/\d+/)[0], stats: document.getElementById('stats').innerText.replace(/\s+/g, ' '), bar: document.getElementById('ubInfo').textContent,
    size: document.querySelector('input[name=psize]:checked').value, photos: document.getElementById('photoCount').textContent, img: document.getElementById('ubImg').src.slice(0, 22) }));
  await add('ball.png', 600, 800);
  const small = await st(); assert.equal(small.size, '20'); assert.match(small.stats, /15×20 TILES WIDE × TALL/i);   // a tall photo: the same number of tiles as a wide one
  assert.ok(small.n >= 40 && small.n <= 200, `Small is a short build (${small.n} tiles)`); assert.match(small.bar, /^\d+ tiles · 20 steps$/); assert.match(small.img, /^data:image\/png/);
  assert.ok(+small.stats.match(/(\d+) COLOURS/i)[1] <= 8, small.stats);
  await t.page.evaluate(() => document.getElementById('ps-28').click()); await t.page.waitForFunction((n) => +document.getElementById('picInfo').textContent.match(/\d+/)[0] > n, small.n); const med = await st();
  await t.page.evaluate(() => document.getElementById('ps-40').click()); await t.page.waitForFunction((n) => +document.getElementById('picInfo').textContent.match(/\d+/)[0] > n, med.n); const big = await st();
  assert.ok(big.n > med.n && big.n <= 700, `Big stays buildable (${big.n} tiles)`); assert.match(big.stats, /30×40 TILES/i);
  // zoom in: still the same size of picture, of a smaller part of the photo
  await t.page.evaluate(() => { const e = document.getElementById('pzoom'); e.value = 2; e.dispatchEvent(new Event('input', { bubbles: true })); }); await t.page.waitForTimeout(900);
  assert.equal(await t.text('#pzoomOut'), '2.0×'); assert.match((await st()).stats, /30×40 TILES/i);
  // a new photo replaces the last one and starts Small again, with the whole photo
  await add('wide.png', 800, 600); const next = await st();
  assert.equal(next.photos, '1 photo'); assert.equal(next.size, '20'); assert.match(next.stats, /20×15 TILES/i); assert.equal(await t.text('#pzoomOut'), 'whole photo');
  // a build that is saved and opened again (a room, a link and a Crew carry the same things: the picture and the settings)
  // comes back as exactly the same tiles: the photo was replaced by its flat tile picture, so nothing is converted twice
  await t.page.evaluate(() => document.getElementById('startBuild').click()); await t.page.waitForTimeout(1500);
  assert.equal(await t.view(), 'view-build'); const prog = await t.text('#progress'); assert.match(prog, new RegExp(`0 of ${next.n} placed`, 'i'));
  await t.page.evaluate(() => window.bloppitPlaceRight()); await t.page.waitForTimeout(900);
  await t.page.reload({ waitUntil: 'load' }); await t.page.waitForTimeout(3000);
  await t.page.evaluate(() => (document.getElementById('resumeBtn') || document.getElementById('hmCont')).click());
  await t.page.waitForFunction(() => !document.getElementById('view-build').hidden && /of \d+ placed/i.test(document.getElementById('progress').textContent), null, { timeout: 30000 });
  assert.match(await t.text('#progress'), new RegExp(`1 of ${next.n} placed`, 'i'), 'the saved photo build has the same tiles');
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('draw your own: paint, build as a picture, save with the pup, send as a link', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&welcome=0#photos');
  await t.page.evaluate(() => document.querySelector('[data-qb-go="draw"]').click()); await t.page.waitForTimeout(300);   // Quick Bricks: the Draw your own tile opens its screen
  const cv = await t.page.$('#drawCv'); await cv.scrollIntoViewIfNeeded(); await t.page.waitForTimeout(300); const r = await cv.boundingBox();
  const cell = (cx, cy) => ({ x: r.x + (cx + .5) * r.width / 24, y: r.y + (cy + .5) * r.height / 24 });
  // a red square outline with a yellow middle: paint strokes, then fill
  await t.page.evaluate(() => document.querySelector('#drawPal [data-c="1"]').click());
  for (const [x1, y1, x2, y2] of [[6, 6, 17, 6], [17, 6, 17, 17], [17, 17, 6, 17], [6, 17, 6, 6]]) { const a = cell(x1, y1), b = cell(x2, y2); await t.page.mouse.move(a.x, a.y); await t.page.mouse.down(); await t.page.mouse.move(b.x, b.y, { steps: 14 }); await t.page.mouse.up(); }
  await t.page.evaluate(() => { document.querySelector('#drawPal [data-c="3"]').click(); document.getElementById('drawFill').click(); });
  const m = cell(11, 11); await t.page.mouse.click(m.x, m.y);
  const painted = await t.page.evaluate(() => window.bloppitDrawCode()); assert.match(painted, /^24x24-/);
  await t.page.evaluate(() => document.getElementById('drawSave').click()); await t.page.waitForTimeout(300);
  assert.equal(await t.page.evaluate(() => document.querySelectorAll('#drawSaved button').length), 1);
  await t.page.evaluate(() => document.getElementById('drawBuild').click()); await t.page.waitForTimeout(1500);
  assert.equal(await t.view(), 'view-build'); const prog = await t.text('#progress'); assert.match(prog, /0 of (\d+) placed/); assert.ok(+prog.match(/of (\d+)/)[1] >= 100);
  await t.ctx.close();
  const u = await open('?nosplash=1&welcome=0&p=d-' + painted);
  assert.match(await u.text('#shTitle'), /A drawing for you/);
  await u.page.evaluate(() => document.getElementById('shGo').click()); await u.page.waitForTimeout(1500);
  assert.equal(await u.view(), 'view-build'); assert.match(await u.text('#progress'), /0 of \d+ placed/);
  assert.deepEqual(u.errors, []); assert.deepEqual(t.errors, []); await u.ctx.close();
});

test('island: a new build always shows, even when older models were dragged into every space', { skip: skip() }, async () => {
  const t = await open('?nosplash=1#island', { init: { fn: () => { const builds = {}, log = [], pos = {}; const spots = [[485, 530], [535, 540], [565, 495]];
    for (let i = 0; i < 4; i++) { const k = `m:Model${i}:${10 + i}`; builds[k] = { n: 10 + i, s: 2, t: 1e12 + i, c: 1 }; log.push(k); if (i < 3) pos[k] = spots[i]; }
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ xp: 40, bonus: 0, builds, log, pos, decor: [], pupName: 3, pupAsked: true, isle: 1, arrived: 1 })); localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 4, finished: 4, welcome: 1 })); } } });
  const keys = await t.page.evaluate(() => window.bloppitIsland3().shown.list.map((m) => m.key));
  assert.equal(keys.length, 3); assert.ok(keys.includes('m:Model3:13'), keys.join());   // the newest build is on the island
  assert.ok(!keys.includes('m:Model0:10'));                                           // the oldest steps aside
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('The New Horizon plays the first time the Galaxy ship sails to lufu\'s world, then the welcome', { skip: skip() }, async () => {
  const done = { fn: () => { if (localStorage.getItem('bloppit-world-v1')) return; const builds = {}, log = []; for (const n of ['Rowboat', 'Old map', 'Lookout tower', 'Little bridge', 'Moon gate', 'Constellation cube', 'Moonstone Lighthouse', 'Well', 'Moon crystal', 'Galaxy ship']) { const k = `m:${n}:12`; builds[k] = { n: 12, s: 2, t: 1e12, c: 1 }; log.push(k); }
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ xp: 50, bonus: 0, builds, log, decor: [], pupName: 3, pupAsked: true, pick: 'treehouse', isle: 1, arrived: 1, films: ['moon-12', 'moon-13', 'moon-14', 'moon-15', 'moon-16', 'moon-17', 'moon-18', 'moon-19', 'moon-21'] })); localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 5, finished: 5, welcome: 1 })); } };
  const t = await open('?nosplash=1&films=1#island', { init: done });
  await t.page.waitForFunction(() => window.bloppitIsland3().ctl && !document.querySelector('.is3-film'), null, { timeout: 90000 });
  await t.page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  await t.page.evaluate(() => document.querySelector('.is3-realm').click());
  await t.page.waitForFunction(() => window.bloppitFilmOn() === 'moon-22', null, { timeout: 20000, polling: 200 });
  assert.equal(await t.page.evaluate(() => document.getElementById('lufuHiDlg').open), false, 'the welcome waits for the film');
  await t.page.evaluate(() => document.querySelector('.is3-film .cn-skip').click());
  await t.page.waitForFunction(() => document.getElementById('lufuHiDlg').open && window.bloppitIsland3().lufu === 1, null, { timeout: 20000 });
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('the ring ceremony: once the Moon crystal is built (Chapter 9), the child sets their brick in the empty slot (drag or tap), the ring lights, then film 20 straight away (no cut to the island)', { skip: skip() }, async () => {
  const seed = { fn: () => { if (localStorage.getItem('bloppit-world-v1')) return; const builds = {}, log = []; for (const n of ['Rowboat', 'Old map', 'Lookout tower', 'Little bridge', 'Moon gate', 'Constellation cube', 'Moonstone Lighthouse', 'Well', 'Moon crystal']) { const k = `m:${n}:12`; builds[k] = { n: 12, s: 2, t: 1e12, c: 1 }; log.push(k); }
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ xp: 50, bonus: 0, builds, log, decor: [], pupName: 3, pupColor: 3, pupAsked: true, isle: 1, arrived: 1, films: ['moon-12', 'moon-13', 'moon-14', 'moon-15', 'moon-16', 'moon-17', 'moon-18', 'moon-19'] })); localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 5, finished: 5, welcome: 1 })); } };
  const t = await open('?nosplash=1&films=1#island', { init: seed });
  await t.page.waitForFunction(() => window.bloppitIsland3().ctl && !document.querySelector('.is3-film'), null, { timeout: 90000 });
  await t.page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  await t.page.evaluate(() => window.bloppitNext.reveal(['moonstone:8']));
  await t.page.waitForFunction(() => window.bloppitRing(), null, { timeout: 10000, polling: 100 });
  assert.equal(await t.page.evaluate(() => window.bloppitFilmOn()), null, 'film 20 waits for the brick');
  assert.match((await t.page.evaluate(() => window.bloppitRing())).say, /Your brick, .+\. Right in the middle\./);
  await t.page.waitForTimeout(800);
  const br = await t.page.locator('.rg-brick').boundingBox(), sl = await t.page.locator('.rg-slot').boundingBox();
  await t.page.mouse.move(br.x + br.width / 2, br.y + br.height / 2); await t.page.mouse.down();
  for (let k = 1; k <= 10; k++) await t.page.mouse.move(br.x + br.width / 2 + (sl.x + sl.width / 2 - br.x - br.width / 2) * k / 10, br.y + br.height / 2 + (sl.y + sl.height / 2 - br.y - br.height / 2) * k / 10);
  await t.page.mouse.up();
  await t.page.waitForFunction(() => window.bloppitRing()?.lit, null, { timeout: 5000, polling: 100 });
  // from the brick in the ring to film 20 the window is always covered (ring or film): no glimpse of the island in between
  const gap = t.page.evaluate(() => new Promise((res) => { let bare = 0; const t0 = performance.now();
    const tick = () => { if (!document.querySelector('.is3-ring.page, .is3-cine.page')) bare++; if (window.bloppitFilmOn() === 'moon-20' && document.querySelector('.is3-cine.page.on') || performance.now() - t0 > 12000) res(bare); else requestAnimationFrame(tick); }; tick(); }));
  await t.page.waitForFunction(() => window.bloppitFilmOn() === 'moon-20', null, { timeout: 15000, polling: 200 });
  assert.equal(await gap, 0, 'no frame without the ring or the film over the window');
  assert.ok(await t.page.evaluate(() => JSON.parse(localStorage.getItem('bloppit-world-v1')).films.includes('ring')), 'once per world');
  assert.match(await t.page.evaluate(() => document.querySelector('.is3-film video').src), /\/video\/moonstone-the-moon-crystal\.mp4/);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('Moonstone films: building a chapter plays its film as its piece rises (Into the Mist for the rowboat), and it joins My films', { skip: skip() }, async () => {
  const seed = { fn: () => { if (localStorage.getItem('bloppit-world-v1')) return; const k = 'm:Rowboat:10';
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ xp: 30, bonus: 0, builds: { [k]: { n: 10, s: 2, t: 1e12, c: 1 } }, log: [k], decor: [], pupName: 3, pupAsked: true, isle: 1, arrived: 1, films: [] })); localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 1, finished: 1, welcome: 1 }));
    localStorage.setItem('bloppit-seen3-v1', JSON.stringify(['home:home1'])); } };
  const t = await open('?nosplash=1&hour=11&films=1#island', { init: seed });
  await t.page.waitForFunction(() => window.bloppitFilmOn() === 'moon-12', null, { timeout: 40000, polling: 200 });
  assert.match(await t.page.evaluate(() => document.querySelector('.is3-film video').src), /\/video\/moonstone-into-the-mist\.mp4(\?v=\w+)?$/);
  await t.page.evaluate(() => document.querySelector('.is3-film .cn-skip').click()); await t.page.waitForTimeout(1500);
  await t.page.evaluate(() => window.bloppitHome()); await t.page.waitForTimeout(800);
  await t.page.evaluate(() => document.getElementById('hmFilms').click()); await t.page.waitForTimeout(600);
  assert.match(await t.text('#filmList'), /12 · Into the Mist/);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('a film started with sound off: the sound button unmutes the film, and the island music stays quiet until it ends', { skip: skip() }, async () => {
  const seed = { fn: () => { if (localStorage.getItem('bloppit-world-v1')) return; const k = 'm:Rowboat:10';
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ xp: 30, bonus: 0, builds: { [k]: { n: 10, s: 2, t: 1e12, c: 1 } }, log: [k], decor: [], pupName: 3, pupAsked: true, isle: 1, arrived: 1, films: [] })); localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 1, finished: 1, welcome: 1 }));
    localStorage.setItem('bloppit-seen3-v1', JSON.stringify(['home:home1'])); localStorage.setItem('bloppit-sound', 'off'); } };
  const t = await open('?nosplash=1&hour=11&films=1#island', { init: seed });
  await t.page.waitForFunction(() => window.bloppitFilmOn() === 'moon-12', null, { timeout: 40000, polling: 200 });
  await t.page.waitForFunction(() => { const v = document.querySelector('.is3-film video'); return v && !v.paused; }, null, { timeout: 15000 });
  assert.equal(await t.page.evaluate(() => document.querySelector('.is3-film video').muted), true, 'starts on mute');
  await t.page.evaluate(() => document.getElementById('sndTop').click()); await t.page.waitForTimeout(1600);
  assert.equal(await t.page.evaluate(() => document.querySelector('.is3-film video').muted), false, 'the film has its sound now');
  assert.equal(await t.page.evaluate(() => window.bloppitMusic ? window.bloppitMusic() : null) || 0, 0, 'no island music over the film');
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('sound mixes with the player\'s own music: ambient, playback only while a film is heard, island music quiet when other music plays', { skip: skip() }, async () => {
  // Chromium has no navigator.audioSession (iPhone and iPad do): a stand-in records what the game asks for
  const seed = { fn: () => { Object.defineProperty(Navigator.prototype, 'audioSession', { configurable: true, get() { return window.__as || (window.__as = { type: 'auto' }); } });
    if (localStorage.getItem('bloppit-world-v1')) return; const k = 'm:Rowboat:10';
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ xp: 30, bonus: 0, builds: { [k]: { n: 10, s: 2, t: 1e12, c: 1 } }, log: [k], decor: [], pupName: 3, pupAsked: true, isle: 1, arrived: 1, films: [] })); localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 1, finished: 1, welcome: 1 }));
    localStorage.setItem('bloppit-seen3-v1', JSON.stringify(['home:home1'])); localStorage.setItem('bloppit-sound', 'off'); } };
  const t = await open('?nosplash=1&hour=11&films=1#island', { init: seed });
  assert.equal((await t.page.evaluate(() => window.bloppitAudio())).type, 'ambient', 'ambient from the start');
  await t.page.waitForFunction(() => window.bloppitFilmOn() === 'moon-12', null, { timeout: 40000, polling: 200 });
  await t.page.waitForFunction(() => { const v = document.querySelector('.is3-film video'); return v && !v.paused; }, null, { timeout: 15000 });
  assert.equal((await t.page.evaluate(() => window.bloppitAudio())).type, 'ambient', 'a film on mute stays ambient');
  await t.page.evaluate(() => document.getElementById('sndTop').click()); await t.page.waitForTimeout(400);
  assert.equal((await t.page.evaluate(() => window.bloppitAudio())).type, 'playback', 'a film with sound is always heard');
  await t.page.evaluate(() => document.querySelector('.is3-film .cn-skip').click());
  await t.page.waitForFunction(() => window.bloppitAudio().type === 'ambient', null, { timeout: 10000 });
  // the island music plays, then stays quiet while the player's own music plays
  await t.page.waitForFunction(() => !document.querySelector('.is3-film'), null, { timeout: 20000 });
  await t.page.mouse.click(5, 400); await t.page.waitForFunction(() => window.bloppitMusic() > .1, null, { timeout: 15000 });
  await t.page.evaluate(() => window.bloppitAudio(true));
  await t.page.waitForFunction(() => window.bloppitMusic() < .01, null, { timeout: 5000 });
  await t.page.evaluate(() => window.bloppitAudio(false));
  await t.page.waitForFunction(() => window.bloppitMusic() > .1, null, { timeout: 5000 });
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('Frog Forest films: its arrival film plays when it rises from the mist, its completion film when it is complete, then both are in My films', { skip: skip() }, async () => {
  // every Frog Trail level done, and the island not yet revealed: both moments are new
  const seed = { fn: () => { if (localStorage.getItem('bloppit-world-v1')) return; const builds = {}, log = []; for (let i = 0; i < 3; i++) { const k = `m:Model${i}:${10 + i}`; builds[k] = { n: 10 + i, s: 2, t: 1e12 + i, c: 1 }; log.push(k); }
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ xp: 30, bonus: 0, builds, log, decor: [], pupName: 3, pupAsked: true, isle: 1, arrived: 1, films: ['brickworks-arrival'] })); localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 3, finished: 3, welcome: 1 }));
    const best = {}; for (let i = 0; i < 15; i++) best[i] = 3; localStorage.setItem('building-blox-game-v1', JSON.stringify({ best }));
    localStorage.setItem('bloppit-seen3-v1', JSON.stringify(['home:home1'])); } };
  const t = await open('?nosplash=1&hour=11&films=1#island', { init: seed });
  await t.page.waitForFunction(() => window.bloppitFilmOn() === 'frog-arrival', null, { timeout: 30000, polling: 200 });
  assert.match(await t.page.evaluate(() => document.querySelector('.is3-film video').src), /\/video\/frog-forest-arrival\.mp4(\?v=\w+)?$/);
  await t.page.waitForFunction(() => document.querySelector('.is3-film video').currentTime > .3, null, { timeout: 15000 });
  // Tiny welcomes the otter by name when he's on screen (and says nothing before)
  assert.equal(await t.page.evaluate(() => window.bloppitFilmSay()), null);
  await t.page.evaluate(() => { document.querySelector('.is3-film video').playbackRate = 4; });   // (the test server can't seek)
  await t.page.waitForFunction(() => /^TinyWelcome to Frog Forest, \S+!$/.test(window.bloppitFilmSay() || ''), null, { timeout: 20000 });
  await t.page.evaluate(() => document.querySelector('.is3-film .cn-skip').click());
  // then the island rises as before, and later the completion film plays before the fireworks
  await t.page.waitForFunction(() => window.bloppitFilmOn() === 'frog-complete', null, { timeout: 90000, polling: 200 });
  assert.match(await t.page.evaluate(() => document.querySelector('.is3-film video').src), /\/video\/frog-forest-complete\.mp4(\?v=\w+)?$/);
  await t.page.evaluate(() => document.querySelector('.is3-film .cn-skip').click());
  await t.page.waitForFunction(() => /Frog Forest is complete/.test(document.querySelector('#isWorld .is3-banner')?.textContent || ''), null, { timeout: 20000 });
  assert.equal(await t.page.evaluate(() => !document.querySelector('.is3-film') && window.bloppitFilmOn() === null), true);
  await t.ctx.close();
  // My films lists all three, in order
  const u = await open('?nosplash=1', { init: seed });
  await u.page.evaluate(() => document.getElementById('hmFilms').click()); await u.page.waitForTimeout(400);
  assert.deepEqual(await u.page.evaluate(() => [...document.querySelectorAll('#filmList [data-film]')].map((b) => b.dataset.film)), ['arrival', 'frog-arrival', 'frog-complete', 'brickworks-arrival']);   // (its three quick builds found Brickyard Cove too)
  // and the lines play in My films too: Tiny's "We did it" in the completion film
  await u.page.evaluate(() => document.querySelector('#filmList [data-film="frog-complete"]').click());
  await u.page.waitForFunction(() => document.getElementById('filmVid').readyState >= 1, null, { timeout: 15000 });
  await u.page.evaluate(() => { const v = document.getElementById('filmVid'); v.muted = true; v.playbackRate = 4; v.play(); });
  await u.page.waitForFunction(() => /^TinyWe did it, \S+!$/.test(window.bloppitFilmSay() || ''), null, { timeout: 20000 });
  assert.deepEqual(u.errors, []); await u.ctx.close();
});

test('Frog Forest arrival film: Play next to Frog Trail level 1 plays it first, then the puzzle; it never plays twice', { skip: skip() }, async () => {
  // the first home is built, Frog Forest not found yet
  const seed = { fn: () => { if (localStorage.getItem('bloppit-world-v1')) return; const k = 'm:Cottage:12';
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ xp: 10, bonus: 0, builds: { [k]: { n: 12, s: 2, t: 1e12, c: 1 } }, log: [k], decor: [], pupName: 3, pupAsked: true, isle: 1, arrived: 1 }));
    localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 1, finished: 1, welcome: 1 })); } };
  const t = await open('?nosplash=1&hour=11&films=1#island', { init: seed });
  await t.page.waitForFunction(() => /Frog Trail level 1/.test(document.querySelector('#isWorld .is3-play')?.textContent || ''), null, { timeout: 30000 });
  await t.page.evaluate(() => document.querySelector('#isWorld .is3-play').click());
  await t.page.waitForFunction(() => window.bloppitFilmOn() === 'frog-arrival', null, { timeout: 15000, polling: 200 });
  assert.match(await t.page.evaluate(() => document.querySelector('.is3-film video').src), /\/video\/frog-forest-arrival\.mp4(\?v=\w+)?$/);
  await t.page.waitForFunction(() => document.querySelector('.is3-film video').currentTime > .3, null, { timeout: 15000 });
  await t.page.evaluate(() => document.querySelector('.is3-film .cn-skip').click());
  // then the puzzle: Frog Trail level 1
  await t.page.waitForFunction(() => [...document.querySelectorAll('section.view')].find((v) => !v.hidden)?.id === 'view-build' && /Open the parts box to build the /.test(document.getElementById('status').textContent), null, { timeout: 15000 });
  assert.match(await t.text('#gameBar'), /\b1\b/, 'the level is in the bar above');
  assert.deepEqual(await t.page.evaluate(() => JSON.parse(localStorage.getItem('bloppit-world-v1')).films), ['frog-arrival']);
  // finishing level 1 raises Frog Forest from the mist, without the film again
  await t.page.evaluate(() => { const g = { best: { 0: 3 } }; localStorage.setItem('building-blox-game-v1', JSON.stringify(g)); location.hash = ''; });
  await t.page.goto(t.page.url().replace(/#.*$/, '') + '#island', { waitUntil: 'load' });
  await t.page.waitForFunction(() => /Frog Forest/.test(document.querySelector('#isWorld .is3-banner')?.textContent || ''), null, { timeout: 30000 });
  assert.equal(await t.page.evaluate(() => window.bloppitFilmOn()), null);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('island arrival films from the menu: vs Swoop plays Blitz Bay’s first, Quick Bricks plays Brickyard Cove’s, each once', { skip: skip() }, async () => {
  const seed = { fn: () => { if (localStorage.getItem('bloppit-world-v1')) return; const k = 'm:Cottage:12';
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ xp: 10, bonus: 0, builds: { [k]: { n: 12, s: 2, t: 1e12, c: 1, k: 'welcome' } }, log: [k], decor: [], pupName: 3, pupAsked: true, isle: 1, arrived: 1 }));
    localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 1, finished: 1, welcome: 1 })); } };
  const t = await open('?nosplash=1&films=1', { init: seed });
  const film = async (id, file) => {
    await t.page.waitForFunction((id) => window.bloppitFilmOn() === id, id, { timeout: 15000, polling: 200 });
    assert.match(await t.page.evaluate(() => document.querySelector('.is3-film video').src), new RegExp(`/video/${file}\\.mp4(\\?v=\\w+)?$`));
    await t.page.waitForFunction(() => document.querySelector('.is3-film video').currentTime > .3, null, { timeout: 15000 });
    await t.page.evaluate(() => document.querySelector('.is3-film .cn-skip').click()); await t.page.waitForTimeout(1200); };
  await t.page.evaluate(() => { document.querySelector('#view-home [data-go="cpu"]').click(); document.getElementById('qpIsle').click(); });
  await film('blitzbay-arrival', 'blitz-bay-arrival');
  assert.equal(await t.view(), 'view-blitz');
  await t.page.evaluate(() => window.bloppitHome()); await t.page.waitForTimeout(500);
  await t.page.evaluate(() => { document.querySelector('#view-home [data-go="quick"]').click(); document.getElementById('qpIsle').click(); });
  await film('brickworks-arrival', 'brickworks-arrival');
  // seen: not again
  await t.page.evaluate(() => window.bloppitHome()); await t.page.waitForTimeout(500);
  await t.page.evaluate(() => { document.querySelector('#view-home [data-go="cpu"]').click(); document.getElementById('qpIsle').click(); }); await t.page.waitForTimeout(1500);
  assert.equal(await t.page.evaluate(() => window.bloppitFilmOn()), null); assert.equal(await t.view(), 'view-blitz');
  assert.deepEqual(await t.page.evaluate(() => JSON.parse(localStorage.getItem('bloppit-world-v1')).films), ['blitzbay-arrival', 'brickworks-arrival']);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('Build page: a tile asks Play on the island or Quick play; Quick play has no film and adds nothing to Bloppitopia', { skip: skip() }, async () => {
  const seed = { fn: () => { const k = 'm:Toadstool:12';
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ xp: 10, bonus: 0, builds: { [k]: { n: 12, s: 2, t: 1e12, c: 1, k: 'welcome' } }, log: [k], decor: [], pupName: 3, pupAsked: true, isle: 1, arrived: 1 }));
    localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 1, finished: 1, welcome: 1 })); } };
  const t = await open('?nosplash=1&films=1', { init: seed });
  // Quick Bricks: the choice, then Quick play goes straight to the puzzles, no Brickyard Cove film
  await t.page.evaluate(() => document.querySelector('#view-home [data-go="quick"]').click()); await t.page.waitForTimeout(300);
  assert.equal(await t.page.evaluate(() => document.getElementById('qpDlg').open), true);
  assert.match(await t.text('#qpIsleT'), /Play on Brickyard Cove/);
  await t.page.evaluate(() => document.getElementById('qpQuick').click()); await t.page.waitForTimeout(1500);
  assert.equal(await t.page.evaluate(() => window.bloppitFilmOn()), null, 'no film'); assert.equal(await t.page.evaluate(() => window.bloppitQuickPlay()), true);
  // Frog Trail, Quick play: every level open, the bar says Quick play, a finished level keeps nothing
  await t.page.evaluate(() => window.bloppitHome()); await t.page.waitForTimeout(400);
  await t.page.evaluate(() => { document.querySelector('#view-home [data-go="otter"]').click(); document.getElementById('qpPick').click(); }); await t.page.waitForTimeout(800);
  assert.equal(await t.page.evaluate(() => document.getElementById('view-game').dataset.sub), 'otter');
  assert.equal(await t.page.evaluate(() => [...document.querySelectorAll('#gmLevels .lvl')].filter((b) => b.disabled).length), 0, 'any level');
  assert.match(await t.text('#gmIntro'), /Quick Play/);
  await t.page.evaluate(() => document.querySelector('#gmLevels .lvl[data-i="0"]').click()); await t.page.waitForTimeout(1500);
  assert.equal(await t.page.evaluate(() => window.bloppitFilmOn()), null, 'no Frog Forest film'); assert.match(await t.text('#gbWhere'), /Quick Play/);
  for (let i = 0; i < 200; i++) { if (await t.page.evaluate(() => document.getElementById('winDlg').open)) break; await t.page.evaluate(() => window.bloppitPlaceRight()); await t.page.waitForTimeout(150); }
  await t.page.waitForFunction(() => document.getElementById('winDlg').open, null, { timeout: 30000 });
  const w = await t.page.evaluate(() => ({ log: JSON.parse(localStorage.getItem('bloppit-world-v1')).log.length, g: JSON.parse(Object.entries(localStorage).find(([k]) => k.includes('building-blox-game-v1'))?.[1] || '{}') }));
  assert.equal(w.log, 1, 'nothing added to the island'); assert.equal(Object.keys(w.g.best || {}).length, 0, 'the trail keeps nothing');
  // back to Bloppitopia ends Quick play; the other choice plays the island as before (its film first)
  await t.page.evaluate(() => { document.getElementById('winDlg').close(); document.getElementById('winIsland').click(); }); await t.page.waitForTimeout(800);
  assert.equal(await t.page.evaluate(() => window.bloppitQuickPlay()), false);
  await t.page.evaluate(() => { window.bloppitHome(); document.querySelector('#view-home [data-go="quick"]').click(); document.getElementById('qpIsle').click(); });
  await t.page.waitForFunction(() => window.bloppitFilmOn() === 'brickworks-arrival', null, { timeout: 15000, polling: 200 });
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('the menu order: Quick play, Bloppitopia, the Weekly, Continue, How to play; Build Anything with Bibi sits in the middle of Solo, under the trails; Together is Play with Friends and Your Crews (phone)', { skip: skip() }, async () => {
  const t = await open('?nosplash=1', { viewport: { width: 402, height: 874 }, touch: true, init: { fn: () => { localStorage.setItem('bloppit-world-v1', JSON.stringify({ arrived: 1, pupAsked: true, pupName: 2, builds: {}, log: [], decor: [] })); } } });
  await t.page.waitForTimeout(2500); assert.equal(await t.view(), 'view-home');
  const r = await t.page.evaluate(() => { const y = (s) => { const e = document.querySelector(s); return e && !e.hidden ? Math.round(e.getBoundingClientRect().top) : null; }, h = (s) => Math.round(document.querySelector(s).getBoundingClientRect().height);
    return { quick: y('#hmQuick'), world: y('#hmWorld'), daily: y('.hm-daily'), how: y('#hmHow'), qh: h('#hmQuick'), wh: h('#hmWorld'), dh: h('.hm-daily'),
      films: !!document.querySelector('#hmWorld #hmFilms'), streak: !!document.querySelector('.hm-daily #hdStreak'),
      secs: [...document.querySelectorAll('#view-home .hm-sec')].map((e) => e.textContent.trim()),
      solo: [...document.querySelectorAll('#hmSolo + .hm-grid .hm-tile')].map((b) => b.dataset.go), wide: document.querySelector('#hmSolo + .hm-grid .hm-tile.wide')?.dataset.go, bibiBelow: (() => { const g = (s) => document.querySelector(`#hmSolo + .hm-grid [data-go="${s}"]`).getBoundingClientRect().top; return g('brain') < g('quick') && g('quick') < g('flip'); })(), bibiSub: document.getElementById('hmQuickSub').textContent,
      together: [...document.querySelectorAll('#view-home .hm-sec')].pop().nextElementSibling.textContent }; });
  assert.ok(r.quick < r.world && r.world < r.daily && r.daily < r.how, JSON.stringify(r));
  assert.ok(Math.abs(r.wh - 263) <= 2 && Math.abs(r.dh - 158) <= 2 && r.qh >= 68 && r.qh <= 74, JSON.stringify(r));
  assert.ok(r.films && r.streak);
  assert.deepEqual(r.secs, ['Solo', 'Together']);
  assert.deepEqual(r.solo, ['otter', 'brain', 'quick', 'flip', 'cpu']); assert.equal(r.wide, 'quick'); assert.ok(r.bibiBelow, 'between the trails and the puzzles on a phone');
  assert.equal(r.bibiSub, 'Photos, drawings or 60+ library models');
  assert.match(r.together, /Play with Friends.*Your Crews/s); assert.doesNotMatch(r.together, /Join a Game/);   // Together: two halves (Join a Game is inside Play with Friends)
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('menu Quick play: opens one of the five Solo games at random with its choice; Play a different game draws another; bloppit.com’s /game/#solo does the same (phone)', { skip: skip() }, async () => {
  const t = await open('?nosplash=1', { viewport: { width: 390, height: 844 } });
  const dlg = () => t.page.evaluate(() => ({ open: document.getElementById('qpDlg').open, where: window.bloppitQP()?.where, other: !document.getElementById('qpOther').hidden, just: document.getElementById('qpQuickT').textContent }));
  await t.page.evaluate(() => document.getElementById('hmQuick').click()); await t.page.waitForTimeout(500);
  let d = await dlg(); assert.ok(d.open && ['quick', 'otter', 'brain', 'flip', 'cpu'].includes(d.where) && d.other, JSON.stringify(d));
  assert.match(d.just, /Quick Play|Pick how tricky/);
  const seen = new Set([d.where]);
  for (let i = 0; i < 12; i++) { const was = d.where; await t.page.evaluate(() => document.getElementById('qpOther').click()); await t.page.waitForTimeout(150); d = await dlg();
    assert.ok(d.open && d.where !== was, `a different game: ${was} → ${d.where}`); seen.add(d.where); }
  assert.ok(seen.size >= 3, [...seen].join());
  // a tile tapped directly asks the same question but has no "different game"
  await t.page.evaluate(() => { document.getElementById('qpDlg').close(); document.querySelector('#view-home [data-go="otter"]').click(); }); await t.page.waitForTimeout(300);
  d = await dlg(); assert.ok(d.open && d.where === 'otter' && !d.other, JSON.stringify(d));
  assert.equal(await t.view(), 'view-home'); await t.ctx.close();
  const u = await open('?nosplash=1#solo', { viewport: { width: 390, height: 844 } }); await u.page.waitForTimeout(1200);
  assert.equal(await u.view(), 'view-home');
  assert.ok(await u.page.evaluate(() => document.getElementById('qpDlg').open && !document.getElementById('qpOther').hidden));
  assert.deepEqual([...t.errors, ...u.errors], []); await u.ctx.close();
});

test('Build page: the difficulty slider picks a puzzle to match, and Build it starts it (Quick Bricks, the Trails, vs Swoop, Pippa)', { skip: skip() }, async () => {
  const seed = { fn: () => { const k = 'm:Toadstool:12';
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ xp: 10, bonus: 0, builds: { [k]: { n: 12, s: 2, t: 1e12, c: 1, k: 'welcome' } }, log: [k], decor: [], pupName: 3, pupAsked: true, isle: 1, arrived: 1 }));
    localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 1, finished: 1, welcome: 1 })); } };
  const t = await open('?nosplash=1&films=1', { init: seed });
  const tile = async (go) => { await t.page.evaluate(() => window.bloppitHome()); await t.page.waitForTimeout(300); await t.page.evaluate((go) => document.querySelector(`#view-home [data-go="${go}"]`).click(), go); await t.page.waitForTimeout(300); };
  const slide = (d) => t.page.evaluate((d) => { const r = document.getElementById('qpDiff'); r.value = d; r.dispatchEvent(new Event('input', { bubbles: true })); return window.bloppitQP(); }, d);
  // Frog Trail: Tiny is one of its first levels, Super tricky one of its last; Build this one starts that level, no film
  await tile('otter');
  let q = await slide(1); assert.ok(q.i <= 2, `tiny: ${q.name}`); assert.match(await t.text('#qpDiffT'), /Tiny/); assert.match(await t.text('#qpPzInfo'), /Level \d+ · \d+ bricks/);
  q = await slide(5); assert.ok(q.i >= 12, `super tricky: ${q.name}`);
  const before = q.i; await t.page.evaluate(() => document.getElementById('qpShuffle').click()); assert.notEqual((await t.page.evaluate(() => window.bloppitQP())).i, before, '🔀 another one');
  q = await slide(3); await t.page.evaluate(() => document.getElementById('qpQuick').click()); await t.page.waitForTimeout(1500);
  assert.equal(await t.page.evaluate(() => window.bloppitFilmOn()), null, 'no Frog Forest film'); assert.equal(await t.view(), 'view-build');
  assert.equal(await t.text('#gbName'), q.name); assert.match(await t.text('#gbWhere'), /Quick Play/);
  // the slider is kept for that tile
  await tile('otter'); assert.equal((await t.page.evaluate(() => window.bloppitQP())).d, 3); await t.page.evaluate(() => document.getElementById('qpX').click());
  // Quick Bricks: a library puzzle, small and simple at Tiny, big at Super tricky
  await tile('quick'); const tiny = await slide(1); const big = await slide(5);
  const nTiny = await t.page.evaluate((name) => window.bloppitLevels.count({ name, sample: name, size: 6, shape: 'flat', thick: .5, colors: 2 }), big.name);
  const nBig = await t.page.evaluate((name) => window.bloppitLevels.count({ name, sample: name, size: 16, shape: 'puffed', thick: 1, colors: 8 }), big.name);
  assert.ok(nBig > nTiny * 2, `${big.name}: ${nTiny} → ${nBig}`); assert.ok(tiny.pool.length > 10, 'the whole library');
  await t.page.evaluate(() => document.getElementById('qpQuick').click()); await t.page.waitForTimeout(1500);
  assert.equal(await t.view(), 'view-build'); assert.equal(await t.page.evaluate(() => window.bloppitQuickPlay()), true);
  // vs Swoop: the race and Swoop's speed come with the slider
  await tile('cpu'); q = await slide(1); await t.page.evaluate(() => document.getElementById('qpQuick').click()); await t.page.waitForTimeout(800);
  assert.equal(await t.view(), 'view-blitz'); assert.equal(await t.page.evaluate(() => document.getElementById('bzModel').value), 'p' + q.i);
  assert.equal(await t.page.evaluate(() => document.querySelector('input[name=bzLevel]:checked').value), 'easy');
  // Pippa: one of her Flipper Beach puzzles, as Quick Play like the others (Steff, 10 Nov 2026)
  await tile('flip'); q = await slide(2); assert.match(await t.text('#qpPzInfo'), /Puzzle \d+ · \d+ bricks/);
  await t.page.evaluate(() => document.getElementById('qpQuick').click()); await t.page.waitForTimeout(1500);
  assert.equal(await t.view(), 'view-build'); assert.equal(await t.text('#gbName'), q.name); assert.equal(await t.page.evaluate(() => window.bloppitQuickPlay()), true);
  assert.ok(await t.page.evaluate((n) => window.bloppitLevels.sea.some((L) => L.name === n), q.name), 'a Flipper Beach puzzle');
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('living characters: on the island (dressed pup, the friends, tap for a reaction), the wardrobe, the build buddy as Swoop on his turn, and still drawings with ?chars3d=0', { skip: skip() }, async () => {
  const seed = { fn: () => { if (localStorage.getItem('bloppit-world-v1')) return; const builds = {}, log = []; for (let i = 0; i < 3; i++) { const k = `m:Model${i}:${10 + i}`; builds[k] = { n: 10 + i, s: 2, t: 1e12 + i, c: 1 }; log.push(k); }
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ xp: 30, bonus: 0, builds, log, decor: [], pupName: 3, pupAsked: true, isle: 1, arrived: 1, wear: { head: ['beanie', 2] } })); localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 3, finished: 3, welcome: 1 })); } };
  let t = await open('?nosplash=1&hour=11#island', { init: seed });
  await t.page.waitForFunction(() => { const c = window.bloppitChars3d().island; return c.bloppit && c.pup && c.longtail; }, null, { timeout: 90000, polling: 500 });
  const d = await t.page.evaluate(() => { const I = window.bloppitIsland3(), P = I.p3.P; return { wear: P.wear, ci: P.ci, studs: P.R.stage + 1, mode: I.b3.ctl.mode, clips: window.bloppitChars3d().island.clips, sprite: !!I.bloppitSprite }; });
  assert.deepEqual(d.wear, { head: ['beanie', 2] }); assert.equal(d.studs, 1); assert.match(d.clips[0], /^(idle|fish)$/); assert.equal(d.mode, 2);   // fishing at 11: the drawing stands idle, his 3D model plays his fish clip (rod and all) assert.equal(d.sprite, false);   // the living drawing, at rest
  // a new brick colour shows on the otter standing on the island straight away, and stays after the card closes
  await t.page.evaluate(() => window.bloppitPup()); await t.page.waitForTimeout(300);
  await t.page.evaluate(() => document.querySelector('#pupCols [data-col="10"]').click()); await t.page.waitForTimeout(300);
  assert.equal(await t.page.evaluate(() => window.bloppitIsland3().p3.P.ci), 10);
  await t.page.evaluate(() => document.getElementById('pupLater').click()); await t.page.waitForTimeout(300);
  assert.equal(await t.page.evaluate(() => window.bloppitIsland3().p3.P.ci), 10);
  // the friends on their islands are living drawings too
  assert.equal(await t.page.evaluate(() => Object.values(window.bloppitIsland3().cast).filter((K) => K.i3).length), 4);
  // tap Bloppit: a reaction and a word
  // (his word shows for 2 seconds: on a busy machine, three separate looks could take longer than that and find it gone.
  // That made this test fail now and then, 15 Nov 2026. One look from inside the page, as soon as both are there.)
  { const p = await t.page.evaluate(() => window.bloppitIslandPoint('bloppit')); await t.page.mouse.click(p.x, p.y);
    await t.page.waitForFunction(() => window.bloppitChars3d().island.clips[0] !== 'idle' && !document.querySelector('#isWorld .is3-say').hidden, null, { timeout: 5000, polling: 50 }); }
  // the pup's card → the wardrobe: a 3D preview, outfits named for its age, shoes and its toy
  await t.page.waitForTimeout(2500);
  for (let i = 0; i < 3 && !(await t.page.evaluate(() => /Wardrobe/.test(document.getElementById('isTip').textContent) && !document.getElementById('isTip').hidden)); i++) {
    const p = await t.page.evaluate(() => window.bloppitIslandPoint('pup')); await t.page.mouse.click(p.x, p.y); await t.page.waitForTimeout(1500); }
  await t.page.evaluate(() => [...document.querySelectorAll('#isTip [data-a]')].find((b) => /Wardrobe/.test(b.textContent)).click());
  await t.page.waitForFunction(() => document.getElementById('accDlg').open && document.getElementById('accPic').classList.contains('c3on'), null, { timeout: 20000, polling: 250 });
  const list = await t.text('#accList'); assert.match(list, /Beanie/); assert.match(list, /Shoes/); assert.match(list, /Toy boat/);
  assert.deepEqual(t.errors, []); await t.ctx.close();
  // a race against Swoop (full throttle): the buddy is Bloppit, and Swoop himself when it's his turn
  t = await open('?nosplash=1&welcome=0', { init: seed });
  await t.page.evaluate(() => { document.querySelector('[data-go="cpu"]').click(); document.getElementById('qpIsle').click(); }); await t.page.waitForTimeout(400);
  await t.page.evaluate(() => { document.getElementById('bzHard').click(); document.getElementById('bzName').value = 'Tester'; document.getElementById('bzCpuGo').click(); });
  await t.page.waitForSelector('#buildStage .go-gate .go-btn', { timeout: 20000 }); await t.page.evaluate(() => document.querySelector('#buildStage .go-btn').click());
  await t.page.waitForFunction(() => window.bloppitChars3d().views.includes('bud-art'), null, { timeout: 60000, polling: 500 });
  assert.equal(await t.page.evaluate(() => document.querySelector('#buddy .bud-art').__who), 'bloppit');
  await t.page.evaluate(() => document.getElementById('buddy').classList.add('big'));
  await t.page.waitForFunction(() => document.querySelector('#buddy .bud-art').__who === 'swoop', null, { timeout: 30000, polling: 250 });
  assert.deepEqual(t.errors, []); await t.ctx.close();
  // drawings only
  t = await open('?nosplash=1&chars3d=0&hour=11#island', { init: seed }); await t.page.waitForTimeout(4000);
  assert.deepEqual(await t.page.evaluate(() => { const c = window.bloppitChars3d(); return [c.on, c.island.bloppit, !!window.bloppitIsland3().bloppitSprite]; }), [false, false, true]);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('Chapter 2: the ten mystery chapters end with the Galaxy ship; then lufu’s world opens (everyone there, the ship beached, builds on its stands) and the ship sails back and forth', { skip: skip() }, async () => {
  const done = { fn: () => { const builds = {}, log = []; for (const n of ['Rowboat', 'Old map', 'Lookout tower', 'Little bridge', 'Moon gate', 'Constellation cube', 'Moonstone Lighthouse', 'Well', 'Moon crystal', 'Galaxy ship']) { const k = `m:${n}:12`; builds[k] = { n: 12, s: 3, t: 1e12, c: 1 }; log.push(k); }
    builds['m:Here:9'] = { n: 9, s: 2, t: 1e12 + 1, c: 1, realm: 'lufu' }; log.push('m:Here:9'); builds['m:Home:9'] = { n: 9, s: 2, t: 1e12 + 2, c: 1 }; log.push('m:Home:9');
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ xp: 50, bonus: 0, builds, log, decor: [], pupName: 3, pupAsked: true, pick: 'treehouse', isle: 1, arrived: 1 })); localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 5, finished: 5, welcome: 1 })); } };
  const t = await open('?nosplash=1#island', { init: done });
  await t.page.waitForFunction(() => window.bloppitIsland3().ctl, null, { timeout: 90000 });
  const chapters = await t.page.evaluate(() => window.bloppitLevels.mystery().map((m) => m.name));
  assert.deepEqual(chapters, ['Rowboat', 'Old map', 'Lookout tower', 'Little bridge', 'Moon gate', 'Constellation cube', 'Moonstone Lighthouse', 'Well', 'Moon crystal', 'Galaxy ship']);
  // Bloppitopia first: lufu is not on Home Island any more (it lives in its own world), the realm button offers the voyage, the lufu build is not on the island
  let r = await t.page.evaluate(() => { const I = window.bloppitIsland3(); return { lufu: I.lufu, cast: Object.keys(I.cast), btn: document.querySelector('.is3-realm').textContent, hidden: document.querySelector('.is3-realm').hidden, models: I.shown.list.map((m) => m.key) }; });
  assert.equal(r.lufu, 0); assert.ok(!r.cast.includes('lufu')); assert.equal(r.hidden, false); assert.match(r.btn, /Sail to lufu’s world/); assert.ok(r.models.includes('m:Home:9') && !r.models.includes('m:Here:9'));
  await t.page.evaluate(() => document.querySelector('.is3-realm').click()); await t.page.waitForTimeout(1500);
  r = await t.page.evaluate(() => { const I = window.bloppitIsland3(); return { lufu: I.lufu, cast: Object.keys(I.cast).sort(), ship: !!I.world.children.find((x) => x.userData.ship), btn: document.querySelector('.is3-realm').textContent, play: document.querySelector('.is3-play').textContent, models: I.shown.list.map((m) => m.key), views: document.querySelector('.v-name').textContent, b: !!I.bloppit, p: !!I.pupG, l: !!I.longtail }; });
  assert.equal(r.lufu, 1); assert.deepEqual(r.cast, ['bibi', 'lufu', 'nora', 'pippa', 'tiny']); assert.ok(r.ship && r.b && r.p && r.l); assert.match(r.btn, /Sail to Bloppitopia/); assert.match(r.play, /Build here/);
  assert.equal(await t.page.evaluate(() => { const p = document.getElementById('isProg'); return !p || p.hidden; }), true, 'no Bloppitopia progress bar in lufu’s world'); assert.deepEqual(r.models, ['m:Here:9']); assert.equal(r.views, 'lufu’s world');
  // the first time there: the welcome (Chapter 1 done, Chapter 2 being made, what to do meanwhile)
  await t.page.waitForFunction(() => document.getElementById('lufuHiDlg').open, null, { timeout: 5000 });
  assert.match(await t.text('#lhTxt'), /Chapter 1 is complete/); assert.equal(await t.page.evaluate(() => document.querySelectorAll('#lufuHiDlg [data-lh]').length), 6);
  // the whole Moonstone story, from the welcome
  await t.page.evaluate(() => document.querySelector('#lufuHiDlg [data-lh="film"]').click()); await t.page.waitForTimeout(800);
  assert.equal(await t.page.evaluate(() => document.getElementById('filmsDlg').open), true);
  assert.match(await t.page.evaluate(() => document.getElementById('filmVid').src), /moonstone-feature\.mp4/);
  await t.page.evaluate(() => document.getElementById('filmsDlg').close());
  await t.page.evaluate(() => document.querySelector('#lufuHiDlg [data-lh="stay"]').click());
  await t.page.evaluate(() => document.querySelector('.is3-realm').click()); await t.page.waitForTimeout(1500);
  assert.equal(await t.page.evaluate(() => window.bloppitIsland3().lufu), 0);
  await t.page.evaluate(() => document.querySelector('.is3-realm').click()); await t.page.waitForTimeout(2200);
  assert.equal(await t.page.evaluate(() => document.getElementById('lufuHiDlg').open), false, 'only the first time');
  // the home page's Bloppitopia tile says Chapter 1 is done (6 Dec 2026)
  await t.page.evaluate(() => window.bloppitHome()); await t.page.waitForTimeout(1200);
  assert.match(await t.text('#hmWorld .hw-tag'), /Chapter 1 complete/);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('Moonstone Isle once reached: always night, one rowboat (plus the Galaxy ship), no red roof, the moon crystal inside the lighthouse lamp', { skip: skip() }, async () => {
  const M = [['Rowboat', 10], ['Old map', 15], ['Lookout tower', 17], ['Little bridge', 12], ['Moon gate', 14], ['Constellation cube', 9], ['Moonstone Lighthouse', 23], ['Well', 12], ['Moon crystal', 14], ['Galaxy ship', 28]];
  const seed = { arg: M, fn: (M) => { if (localStorage.getItem('bloppit-world-v1')) return; const builds = {}, log = []; M.forEach(([n, z], i) => { const k = `m:${n}:${z}`; builds[k] = { n: z, s: 2, t: 1e12 + i, c: 1 }; log.push(k); });
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ xp: 30, bonus: 0, builds, log, decor: [], pupName: 3, pupAsked: true, isle: 1, arrived: 1, films: [], pick: 'tree' })); localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 1, finished: 1, welcome: 1 })); } };
  const t = await open('?nosplash=1&hour=11&mystery=1#island', { init: seed });
  const r = await t.page.evaluate(() => { const I = window.bloppitIsland3(), T = window.THREE, g = I.isles.moonstone.g; let boats = 0, sails = 0, red = 0;
    g.traverse((x) => { if (x.isMesh && x.visible && x.geometry.type === 'CylinderGeometry' && x.geometry.parameters.radialSegments === 6 && x.geometry.parameters.height < .4) boats++;
      }); const red3 = new T.Color('#C91A09').convertSRGBToLinear().getHexString();
    I.pieces['moonstone:0'].traverse((x) => { if (x.isMesh && x.visible && x.geometry.type === 'ShapeGeometry') sails++; });
    for (const k of ['moonstone:1', 'moonstone:2']) I.pieces[k].traverse((x) => { if (x.isMesh && x.material?.color?.getHexString() === red3) red++; });
    const lamp = I.pieces['moonstone:6'].children[0].children[5], lb = new T.Box3().setFromObject(lamp), cb = new T.Box3().setFromObject(I.pieces['moonstone:8']);
    return { night: !!g.userData.night, boats, sails, red, inLamp: cb.getCenter(new T.Vector3()).y > lb.min.y && cb.getCenter(new T.Vector3()).y < lb.max.y, glass: !!lamp.material.transparent }; });
  assert.ok(r.night, 'always night there'); assert.equal(r.boats, 1, 'one rowboat'); assert.equal(r.sails, 0, 'a rowboat has no sail');
  assert.equal(r.red, 0, 'red is Bloppit\'s alone: not the map mark or the tower roof'); assert.ok(r.inLamp && r.glass, 'the moon crystal sits in the glass lamp room');
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('a Moonstone chapter has the game bar like the trails: Moonstone Isle, chapter N of 10, its name and ★; the Bloppitopia tab is lit; the button goes back to the island and back again keeps the bricks placed, even after another build in between', { skip: skip() }, async () => {
  const seed = { fn: () => { if (localStorage.getItem('bloppit-world-v1')) return; const builds = {}, log = []; [['Rowboat', 10], ['Old map', 15]].forEach(([n, z], i) => { const k = `m:${n}:${z}`; builds[k] = { n: z, s: 2, t: 1e12 + i, c: 1 }; log.push(k); });
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ xp: 30, bonus: 0, builds, log, decor: [], pupName: 3, pupAsked: true, isle: 1, arrived: 1, films: [] })); localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 1, finished: 1, welcome: 1 })); } };
  const t = await open('?nosplash=1&films=0&mystery=1#island', { init: seed });
  await t.page.evaluate(() => window.bloppitNext.chapter(2)); await t.page.waitForTimeout(1500);
  const r = await t.page.evaluate(() => ({ bar: !document.getElementById('gameBar').hidden, txt: document.getElementById('gameBar').innerText.replace(/\s+/g, ' '), tab: document.querySelector('.tab[aria-selected="true"]')?.dataset.tab }));
  assert.ok(r.bar, 'the game bar shows'); assert.match(r.txt, /Moonstone Isle/); assert.match(r.txt, /Part 3 of 10/i); assert.match(r.txt, /The Lookout Tower/); assert.match(r.txt, /With Swoop/); assert.equal(r.tab, 'island');
  for (let i = 0; i < 3; i++) { await t.page.evaluate(() => window.bloppitPlaceRight()); await t.page.waitForTimeout(700); }
  const before = await t.page.evaluate(() => window.bloppitPlacedBoxes().length); assert.ok(before >= 3, `placed ${before}`);
  await t.page.evaluate(() => document.getElementById('gbMap').click()); await t.page.waitForTimeout(800);
  assert.equal(await t.page.evaluate(() => document.getElementById('view-island').hidden), false, 'back on the island');
  // and back to the chapter: the bricks already placed are still there (it doesn't start over)
  await t.page.evaluate(() => window.bloppitNext.chapter(2)); await t.page.waitForTimeout(1200);
  assert.equal(await t.view(), 'view-build'); assert.equal(await t.page.evaluate(() => window.bloppitPlacedBoxes().length), before);
  // and after building something else in between (a Frog Trail level, Just Play): the chapter's own save brings its bricks back
  await t.page.evaluate(() => { window.bloppitHome(); document.querySelector('#view-home [data-go="otter"]').click(); }); await t.page.waitForTimeout(600);
  await t.page.evaluate(() => document.getElementById('qpQuick').click()); await t.page.waitForTimeout(1500);
  await t.page.evaluate(() => window.bloppitPlaceRight()); await t.page.waitForTimeout(800);
  assert.notEqual(await t.page.evaluate(() => document.querySelector('#gameBar strong')?.textContent), 'Moonstone Isle', 'another build is on the table');
  await t.page.evaluate(() => window.bloppitNext.chapter(2)); await t.page.waitForTimeout(2500);
  assert.equal(await t.view(), 'view-build'); assert.equal(await t.page.evaluate(() => window.bloppitPlacedBoxes().length), before, 'the chapter carries on');
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('the next Moonstone chapter goes by the island first: the last chapter’s piece (and film) rises, then the chapter starts; the finish line says "Next chapter: the moon gate"', { skip: skip() }, async () => {
  const seed = { fn: () => { if (localStorage.getItem('bloppit-world-v1')) return; const builds = {}, log = []; [['Rowboat', 10], ['Old map', 15], ['Lookout tower', 17], ['Little bridge', 12]].forEach(([n, z], i) => { const k = `m:${n}:${z}`; builds[k] = { n: z, s: 2, t: 1e12 + i, c: 1 }; log.push(k); });
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ xp: 30, bonus: 0, builds, log, decor: [], pupName: 3, pupAsked: true, isle: 1, arrived: 1, films: [] })); localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 1, finished: 1, welcome: 1 })); } };
  const t = await open('?nosplash=1&films=0&mystery=1#build', { init: seed });
  await t.page.evaluate(() => { const s = window.bloppitNext.unlocked().filter((i) => i !== 'moonstone:3'); localStorage.setItem('bloppit-seen3-v1', JSON.stringify(s)); });
  assert.ok((await t.page.evaluate(() => window.bloppitNext.goals())).includes('Next part: The Moon Gate'));
  assert.ok((await t.page.evaluate(() => window.bloppitNext.titles())).includes('🌙 Moonstone Isle, Part 5: The Moon Gate'));
  await t.page.evaluate(() => window.bloppitNext.via(4)); await t.page.waitForTimeout(600);
  assert.equal(await t.page.evaluate(() => document.getElementById('view-island').hidden), false, 'the island first');
  await t.page.waitForFunction(() => /Part 5 of 10/i.test(document.getElementById('gameBar').innerText) && !document.getElementById('gameBar').hidden, null, { timeout: 30000 });
  assert.ok(await t.page.evaluate(() => window.bloppitNext.seen().includes('moonstone:3')), 'the little bridge was revealed');
  // Nothing left to reveal: straight to the chapter
  await t.page.evaluate(() => window.bloppitNext.via(5)); await t.page.waitForTimeout(800);
  assert.match(await t.page.evaluate(() => document.getElementById('gameBar').innerText), /Part 6 of 10/i);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('Mystery Island label: "N islands to go!" and a bar that counts every piece built on the five islands', { skip: skip() }, async () => {
  // Frog Forest complete (15 of 15) and 6 Brain Trail levels: 1 island done, 21 of 81 steps (15 + 15 + 15 Pippa + 20 races + 16)
  const seed = { fn: () => { if (localStorage.getItem('bloppit-world-v1')) return; const k = 'm:Cottage:12';
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ xp: 200, bonus: 0, builds: { [k]: { n: 12, s: 2, t: 1e12, c: 1, k: 'welcome' } }, log: [k], decor: [], pupName: 3, pupAsked: true, isle: 1, arrived: 1, films: ['frog-arrival', 'frog-complete', 'brainpeak-arrival', 'brainpeak-complete'] }));
    localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 1, finished: 1, welcome: 1 }));
    const best = {}, bbest = {}; for (let i = 0; i < 15; i++) best[i] = 3; for (let i = 0; i < 6; i++) bbest[i] = 2; best[40] = 3;   // (an old level that no longer exists doesn't count)
    localStorage.setItem('building-blox-game-v1', JSON.stringify({ best, bbest }));
    localStorage.setItem('bloppit-seen3-v1', JSON.stringify(['home:home1', 'isle:otterwood', 'isle:brainpeak', 'done:otterwood', ...Array.from({ length: 15 }, (_, i) => 'otterwood:' + i), ...Array.from({ length: 6 }, (_, i) => 'brainpeak:' + i)])); } };
  const t = await open('?nosplash=1&hour=11#island', { init: seed });
  await t.page.waitForFunction(() => !!document.querySelector('.is3-myst'), null, { timeout: 30000 });
  const m = await t.page.evaluate(() => { const l = document.querySelector('.is3-myst'); return { sub: l.querySelector('small').textContent, now: +l.querySelector('[role=progressbar]').getAttribute('aria-valuenow') }; });
  assert.equal(m.sub, '4 islands to go!'); assert.equal(m.now, Math.round(100 * 21 / 81));
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('Solo: Pippa’s tile plays her Flipper Beach puzzles; Quick Play has them all open in any order and keeps nothing; the island keeps its tide', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&welcome=0&films=0');
  assert.match(await t.text('#hmSeaSub'), /^15 puzzles to mirror$/); assert.doesNotMatch(await t.text('#hmSeaSub'), /%/);
  await t.page.evaluate(() => document.querySelector('#view-home [data-go="flip"]').click()); await t.page.waitForTimeout(300);
  assert.equal(await t.page.evaluate(() => document.getElementById('qpDlg').open), true, 'the difficulty choice first');
  // the same two choices as the other Solo tiles: Flipper Beach (greyed until Pippa's first puzzle washes ashore, saying when) and Quick Play
  const isle = await t.page.evaluate(() => { const b = document.getElementById('qpIsle'); return { shown: getComputedStyle(b).display !== 'none', off: b.disabled, t: b.textContent, q: document.getElementById('qpQuickT').textContent, qs: document.getElementById('qpQuickS').textContent }; });
  assert.ok(isle.shown, 'Flipper Beach is a choice too'); assert.equal(isle.off, true, 'not yet, with nothing built');
  assert.match(isle.t, /Play on Flipper Beach/); assert.match(isle.t, /washes ashore when Bloppitopia reaches \d+%/); assert.equal(isle.q, 'Quick Play');
  assert.match(isle.qs, /Nothing is added to Bloppitopia/);
  await t.page.evaluate(() => document.getElementById('qpPick').click()); await t.page.waitForTimeout(800);
  assert.equal(await t.page.evaluate(() => document.getElementById('view-game').dataset.sub), 'sea'); assert.equal(await t.page.evaluate(() => window.bloppitQuickPlay()), true);
  assert.equal(await t.page.evaluate(() => document.querySelectorAll('#gmLevels .lvl').length), 15);
  assert.equal(await t.page.evaluate(() => [...document.querySelectorAll('#gmLevels .lvl')].filter((b) => b.disabled).length), 0, 'any of them, in any order, with nothing built');
  // build one: nothing is kept, and Flipper Beach doesn't grow
  await t.page.evaluate(() => document.querySelector('#gmLevels .lvl[data-i="0"]').click()); await t.page.waitForTimeout(1500);
  assert.equal(await t.page.evaluate(() => window.bloppitQuickPlay()), true);
  for (let i = 0; i < 400; i++) { const M = await t.page.evaluate(() => window.bloppitMirror()); if (!M || M.cur >= M.steps.length) break; if (M.steps[M.cur] === 'K') await t.page.evaluate(() => window.bloppitPlaceRight()); await t.page.waitForTimeout(120); }
  await t.page.waitForFunction(() => document.getElementById('winDlg').open, null, { timeout: 30000 });
  const kept = await t.page.evaluate(() => { const g = JSON.parse(Object.entries(localStorage).find(([k]) => k.includes('building-blox-game-v1'))?.[1] || '{}'), w = JSON.parse(Object.entries(localStorage).find(([k]) => k.includes('bloppit-world-v1'))?.[1] || '{}');
    return { sea: Object.keys(g.sbest || {}).length, builds: Object.keys(w.builds || {}).length }; });
  assert.deepEqual(kept, { sea: 0, builds: 0 }, 'Quick Play keeps nothing');
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('Pippa’s tab: her puzzles and a message in a bottle once a day (a bonus ★); the Weekly is Bibi’s, under Quick Bricks', { skip: skip() }, async () => {
  const seed = { fn: () => { localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 2, finished: 2, welcome: 1 }));
    if (!localStorage.getItem('bloppit-world-v1')) localStorage.setItem('bloppit-world-v1', JSON.stringify({ arrived: 1, pupAsked: true, pupName: 2, builds: {}, log: [], decor: [], free: [] })); } };
  const t = await open('?nosplash=1#island', { init: seed });
  // a bottle is waiting: a dot on Pippa's tab
  let b = await t.page.evaluate(() => window.bloppitBottle()); assert.equal(b.dot, true); assert.deepEqual(b.days, []);
  await t.page.evaluate(() => document.getElementById('tab-sea').click()); await t.page.waitForTimeout(800);
  assert.equal(await t.view(), 'view-game'); assert.equal(await t.page.evaluate(() => document.getElementById('view-game').dataset.sub), 'sea');
  assert.equal(await t.page.evaluate(() => document.querySelector('.tab[aria-selected="true"]').id), 'tab-sea');
  assert.equal(await t.page.evaluate(() => getComputedStyle(document.getElementById('bottleCard')).display !== 'none'), true);
  const st0 = b.stars; await t.page.evaluate(() => document.getElementById('btOpen').click()); await t.page.waitForTimeout(300);
  b = await t.page.evaluate(() => window.bloppitBottle()); assert.equal(b.stars, st0 + 1); assert.deepEqual(b.days, [b.day]); assert.equal(b.dot, false);
  assert.match(await t.text('#btMsg'), /\w/); assert.equal(await t.page.evaluate(() => document.getElementById('btOpen').hidden), true);
  // only one a day
  await t.page.evaluate(() => document.getElementById('btOpen').click()); b = await t.page.evaluate(() => window.bloppitBottle()); assert.equal(b.stars, st0 + 1);
  // the bottle is only on Pippa's page, not the Frog Trail
  await t.page.evaluate(() => document.getElementById('tab-game').click()); await t.page.waitForTimeout(500);
  assert.equal(await t.page.evaluate(() => getComputedStyle(document.getElementById('bottleCard')).display), 'none');
  // Bibi's Weekly is on Quick Bricks too, and the Weekly page lights up the Brickyard Cove tab
  await t.page.evaluate(() => document.getElementById('tab-cove').click()); await t.page.waitForTimeout(500);
  assert.match(await t.text('#qbWeekly'), /Bibi’s Weekly Bloppit/);
  await t.page.evaluate(() => document.getElementById('qbWeekly').click()); await t.page.waitForTimeout(800);
  assert.equal(await t.view(), 'view-daily'); assert.equal(await t.page.evaluate(() => document.querySelector('.tab[aria-selected="true"]').id), 'tab-cove');
  assert.match(await t.text('#view-daily .char-hero'), /Bibi/);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('Play next never sends you to a finished island while another has something ready', { skip: skip() }, async () => {
  // Brickworks complete (15 photo builds), one Blitz win, and Pippa's first puzzles washed ashore; Play next last went to Blitz
  const seed = { fn: () => { const builds = {}, log = []; for (let i = 0; i < 15; i++) { builds['p:x' + i] = { n: 20, s: 3, k: 'quick', t: 1 }; log.push('p:x' + i); }
    builds['m:Swoop race:12'] = { n: 12, s: 1, k: 'blitz', t: 1 }; log.push('m:Swoop race:12');
    localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 2, finished: 2, welcome: 1 }));
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ arrived: 1, pupAsked: true, pupName: 2, builds, log, decor: [], free: [] }));
    localStorage.setItem('bloppit-next-v1', 'blitz'); } };
  const t = await open('?nosplash=1#island', { init: seed });
  const n = await t.page.evaluate(() => ({ next: window.bloppitNext.next(), cands: window.bloppitNext.cands(), done: window.bloppitNext.complete() }));
  assert.ok(n.done.includes('brickworks')); assert.ok(n.cands.includes('library'), 'the library is still a candidate');
  assert.notEqual(n.next.kind, 'library', 'but a finished island is not offered');
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('the 3D pups: Pup, Splash and Legend hold a 1-, 2- and 3-stud brick in the child’s colour and wear the game’s outfits', { skip: skip() }, async () => {
  const t = await open('?nosplash=1');
  const a = await t.page.evaluate(() => window.bloppitPup3('pup0', 0, {}));
  assert.equal(a.kind, 'model'); assert.deepEqual(a.bricks, [1]); assert.deepEqual(a.outfits, []); assert.deepEqual(a.extras, []); assert.ok(a.lids >= 2, 'eyelids to blink'); assert.ok(a.clips >= 14);
  assert.equal(a.hex, '0055bf', 'the child’s blue');
  const b = await t.page.evaluate(() => window.bloppitPup3('pup1', 3, { head: ['beanie', 0], neck: ['scarf', 2], feet: ['shoes', 0] }));
  assert.deepEqual(b.bricks, [2]); assert.deepEqual(b.outfits, ['beanie', 'scarf']); assert.deepEqual(b.extras, ['shoes']);
  const c = await t.page.evaluate(() => window.bloppitPup3('pup2', 6, { head: ['moon', 0], face: ['glasses', 1], prop: ['prop', 0] }));
  assert.deepEqual(c.bricks, [3]); assert.deepEqual(c.outfits, ['crown', 'sunglasses']); assert.deepEqual(c.extras, ['accessory']);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('the Galaxy shop: sections from little touches to showpieces; an island\'s set opens once it is found; a bigger piece finds open ground', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&films=0&lite3d=1&hour=11#island', { init: { fn: () => { const builds = {}, log = []; for (let i = 0; i < 30; i++) { const k = `m:M${i}:10`; builds[k] = { n: 30, s: 3, t: 1e12 + i, c: 1 }; log.push(k); } const ob = {}; for (let i = 0; i < 3; i++) ob[i] = 3;
    localStorage.setItem('building-blox-game-v1', JSON.stringify({ best: ob, sbest: {} }));
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ xp: 500, bonus: 0, builds, log, decor: [], pupName: 3, pupAsked: true, pick: 'lighthouse', isle: 1, arrived: 1 })); localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 5, finished: 5, welcome: 1 })); } } });
  await t.page.waitForFunction(() => window.bloppitIsland3 && window.bloppitIsland3().ctl, null, { timeout: 90000 }); await t.page.waitForTimeout(1500);
  await t.page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  await t.page.evaluate(() => document.getElementById('isCustom').click()); await t.page.waitForTimeout(500);
  const heads = await t.page.evaluate(() => [...document.querySelectorAll('#decorGrid .dg-h')].map((h) => h.firstChild.textContent));
  assert.ok(heads.includes('Little touches') && heads.includes('Bigger builds') && heads.includes('Showpieces') && heads.some((h) => /From Frog Forest/.test(h)), heads.join(','));
  // Frog Forest is found (Frog Trail levels done), Blitz Bay isn't
  assert.equal(await t.page.evaluate(() => document.querySelector('[data-decor="frogstatue"]').disabled), false);
  assert.equal(await t.page.evaluate(() => document.querySelector('[data-decor="finish"]').dataset.locked), '1');
  assert.match(await t.text('[data-decor="finish"] .cost'), /Find Blitz Bay/);
  await t.page.evaluate(() => { const b = document.querySelector('[data-decor="windmill"]'); b.click(); b.click(); }); await t.page.waitForTimeout(1500);
  const w = await t.page.evaluate(() => JSON.parse(localStorage.getItem('bloppit-world-v1')));
  assert.ok(w.decor.includes('windmill')); assert.ok(Array.isArray((w.pos || {})['decor:windmill']), 'it got a spot of its own');
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('stars, Galaxy Blocks and the Otter Level: one job each; the otter grows by level and never shrinks', { skip: skip() }, async () => {
  // 13 big builds since the ★ change (Hard, 10 ★ each, two lost): 104 ★ → Otter Level 4 (72 ★), a Splash
  const big = { fn: () => { const builds = {}, log = []; for (let i = 0; i < 13; i++) { builds['p:big' + i] = { n: 200, s: 2, k: 'quick', t: Date.now() }; log.push('p:big' + i); }
    localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 2, finished: 2, welcome: 1 }));
    if (!localStorage.getItem('bloppit-world-v1')) localStorage.setItem('bloppit-world-v1', JSON.stringify({ arrived: 1, pupAsked: true, pupName: 2, builds, log, decor: ['flag'], free: [], pick: 'treehouse' })); } };
  let t = await open('?nosplash=1', { init: big });
  let w = await t.page.evaluate(() => window.bloppitWorld());
  assert.equal(w.level, 4); assert.equal(w.stage, 'Splash');
  assert.equal(w.stars, 13 * 8, '★ are never spent'); assert.equal(w.galaxy, 13 * 8 - 3, 'every ★ is a Galaxy Block; the flag, bought before prices went up, cost its old 3');
  await t.ctx.close();
  // 30 small builds from before the change: a Splash by builds keeps it, even at a low level
  const old = { fn: () => { const builds = {}, log = []; for (let i = 0; i < 30; i++) { builds['p:old' + i] = { n: 10, s: 1, k: 'quick', t: 1.7e12 }; log.push('p:old' + i); }
    localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 2, finished: 2, welcome: 1 }));
    if (!localStorage.getItem('bloppit-world-v1')) localStorage.setItem('bloppit-world-v1', JSON.stringify({ arrived: 1, pupAsked: true, pupName: 2, builds, log, decor: [], free: [], pick: 'treehouse' })); } };
  t = await open('?nosplash=1', { init: old });
  w = await t.page.evaluate(() => window.bloppitWorld()); assert.equal(w.stage, 'Splash');
  // a Frog Trail level with a hint: the Heart is Easy (5 ★), one brick had help: 4 ★ and 4 Galaxy Blocks, no points anywhere
  await t.page.evaluate(() => window.bloppitLevel('otter', 0)); await t.page.waitForTimeout(1200);
  assert.equal(await t.text('#hintBtn'), 'Hint'); assert.equal(await t.text('#autoBtn'), 'Place one for me');
  await t.page.evaluate(() => document.getElementById('hintBtn').click()); await t.page.waitForTimeout(200);
  assert.equal(await t.text('#gbPts'), '4/5★');
  for (let k = 0; k < 120; k++) { const d = await t.page.evaluate(() => { const m = /(\d+) of (\d+)/.exec(document.getElementById('progress').textContent); if (m && m[1] === m[2]) return true; window.bloppitPlaceRight(); return false; }); if (d) break; await t.page.waitForTimeout(150); }
  await t.page.waitForFunction(() => document.getElementById('winDlg').open, null, { timeout: 20000 });
  const rows = await t.text('#winRows'); assert.match(rows, /Built the Heart/); assert.match(rows, /Help used \(1\)/); assert.match(rows, /Galaxy Blocks ?\+4/); assert.doesNotMatch(rows, /point/i);
  assert.match(await t.text('#winBest'), /Frog Trail: 4 ★ so far/);
  // built again, perfectly: the Heart's ★ go up by one (4 → 5) and the re-build earns all 5 as Galaxy Blocks; a third
  // perfect build adds no ★ but 5 more Galaxy Blocks (Steff, 14 Dec 2026: re-builds earn Galaxy Blocks)
  const g0 = (await t.page.evaluate(() => window.bloppitWorld())).galaxy, s0 = (await t.page.evaluate(() => window.bloppitWorld())).stars;
  for (const k of [1, 2]) {
    await t.page.evaluate(() => { document.getElementById('winDlg').close(); window.bloppitLevel('otter', 0); }); await t.page.waitForTimeout(1200);
    for (let i = 0; i < 120; i++) { const d = await t.page.evaluate(() => { if (document.getElementById('winDlg').open) return true; const m = /(\d+) of (\d+)/.exec(document.getElementById('progress').textContent); if (m && m[1] === m[2]) return true; window.bloppitPlaceRight(); return false; }); if (d) break; await t.page.waitForTimeout(150); }
    await t.page.waitForFunction(() => document.getElementById('winDlg').open, null, { timeout: 20000 });
    assert.match(await t.text('#winRows'), /Galaxy Blocks ?\+5/, 'build ' + (k + 1));
    const w2 = await t.page.evaluate(() => window.bloppitWorld());
    assert.equal(w2.galaxy, g0 + 5 * k, 'Galaxy Blocks after build ' + (k + 1)); assert.equal(w2.stars, s0 + 1, '★ only grow when the best is beaten (' + (k + 1) + ')');
  }
  assert.deepEqual(t.errors, []); await t.ctx.close();
});


test('launch screen: Play Bloppit on the website brings it in (once a visit: not again after a refresh or Back)', { skip: skip() }, async () => {
  const ctx = await browser.newContext(); const page = await ctx.newPage();
  await ctx.route('**/*', async (r) => { const u = r.request().url(); const f = ['three.min.js', 'OrbitControls.js', 'BufferGeometryUtils.js'].find((k) => u.endsWith(k));
    if (f && !u.includes('/vendor/')) return r.fulfill({ status: 302, headers: { location: `http://localhost:${PORT}/vendor/${f}` } });
    if (/fonts\.g/.test(u)) return r.fulfill({ status: 200, body: '', contentType: 'text/css' }); r.continue(); });
  await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
  await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.click('a[href="/game/"]')]);
  assert.ok(await page.evaluate(() => !!document.getElementById('splash')), 'the wink shows on the way in from the website');
  await page.reload({ waitUntil: 'load' });
  assert.equal(await page.evaluate(() => !!document.getElementById('splash')), false, 'not again in the same visit');
  await ctx.close();
});

test('launch screen: it stays about 3 s, the three bricks land one by one with a click each, and none with the sound off', async () => {
  for (const off of [false, true]) {
    const t = await open('?welcome=0&winter=0', off ? { init: { fn: () => localStorage.setItem('bloppit-sound', 'off') } } : {});
    const page = t.page;
    await page.waitForFunction(() => window.bloppitSplashClicks && window.bloppitSplashClicks.length === 3, null, { timeout: 20000 });
    assert.deepEqual(await page.evaluate(() => window.bloppitSplashClicks.map(x => x[0])), [0, 1, 2]);
    if (off) assert.equal(await page.evaluate(() => window.bloppitSplashClicks.some(x => x[1] === true)), false, 'no click with the sound off');   // null = the game loaded after that brick had landed
    await page.waitForFunction(() => !document.getElementById('splash'), null, { timeout: 10000 });
    assert.deepEqual(t.errors, []); await t.ctx.close();
  }
});
test('launch screen: the three bricks are timed one after the other', { skip: skip() }, async () => {
  const ctx = await browser.newContext(); const page = await ctx.newPage();
  await page.goto(BASE + '?lite3d=1&films=0&winter=0', { waitUntil: 'domcontentloaded' });
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('#splash .sp-tag span')].map(e => parseFloat(getComputedStyle(e).animationDelay))), [1, 1.45, 1.9]);
  await ctx.close();
});
test('launch screen: it waits for the game to start up, then plays with the page free: the Library and the home picture are drawn after it (30 Dec 2026)', { skip: skip(), timeout: 120000 }, async () => {
  const ctx = await browser.newContext(); await ctx.addInitScript(() => localStorage.setItem('bloppit-world-v1', JSON.stringify({ arrived: 1, pupAsked: true, pupName: 2, builds: {}, log: [], decor: [] })));
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', r => { const u = r.request().url(), f = ['three.min.js', 'OrbitControls.js', 'BufferGeometryUtils.js'].find(k => u.endsWith(k)); if (f && !u.includes('/vendor/')) return r.fulfill({ status: 302, headers: { location: BASE.replace(/\/game\/.*$/, '') + '/vendor/' + f } }); if (!u.startsWith('http://localhost')) return r.fulfill({ status: 200, body: '', contentType: 'text/plain' }); return r.continue(); });
  const res = await page.goto(BASE + '?lite3d=1&films=0&winter=0', { waitUntil: 'commit' });
  assert.match(await res.text(), /<div class="splash wait" id="splash"/, 'the page arrives with the launch screen standing still');
  assert.equal(await page.evaluate(() => { const sp = document.getElementById('splash'), was = sp.className; sp.className = 'splash wait'; const f = getComputedStyle(sp.querySelector('.sp-face')), w = getComputedStyle(sp.querySelector('.sp-word')), l = sp.querySelector('.sp-load'); const ok = f.opacity === '1' && w.opacity === '1' && /^Loading\.\.\.$/.test(l.textContent) && getComputedStyle(l).opacity !== '0' && getComputedStyle(sp.querySelector('.sp-tag span')).animationPlayState === 'paused'; sp.className = 'splash'; const gone = getComputedStyle(l).transitionProperty.includes('opacity'); sp.className = was; return ok && gone; }), true, 'while it waits Bloppit and his name are there with "Loading...", and the bricks have not started');
  await page.waitForFunction(() => window.BLOPPIT_SPLASH && document.getElementById('splash') && !document.getElementById('splash').classList.contains('wait'), null, { timeout: 30000 });
  const at = await page.evaluate(() => ({ since: Date.now() - window.BLOPPIT_SPLASH, samples: document.getElementById('samples').children.length, running: [...document.querySelectorAll('#splash .sp-face, #splash .sp-for path')].every(e => getComputedStyle(e).animationPlayState.split(', ').every(x => x === 'running')) }));
  if (at.since < 1500) { assert.equal(at.samples, 0, 'the Library is not drawn while the launch screen plays'); assert.equal(at.running, true, 'the wink and the handwriting are playing'); }
  await page.waitForFunction(() => document.getElementById('samples').children.length > 10 && !document.getElementById('hmWorld').hidden && !document.getElementById('splash'), null, { timeout: 60000 });   // both arrive once it has played, and the launch screen goes
  assert.deepEqual(errors, []); await ctx.close();
});
test('launch screen: "Bloppit" is said as Bloppit winks, and not when the sound is off', { skip: skip() }, async () => {
  for (const off of [false, true]) {
    const ctx = await browser.newContext(); const page = await ctx.newPage();
    if (off) await page.addInitScript(() => localStorage.setItem('bloppit-sound', 'off'));
    await page.goto(BASE + '?lite3d=1&films=0', { waitUntil: 'load' }); await page.waitForTimeout(150);
    const r = await page.evaluate(() => window.bloppitWinkSound && window.bloppitWinkSound());
    assert.ok(r, 'the launch screen showed');
    if (off) assert.equal(r.src, null); else assert.match(r.src, /\/sound\/bloppit\.m4a\?v=3$/);
    const res = off ? null : await page.request.get(`http://localhost:${PORT}/sound/bloppit.m4a`);
    if (res) assert.equal(res.status(), 200);
    await ctx.close();
  }
});

test('?rewind=moonstone takes a finished world back to Chapter 7 (the Lighthouse): chapters 1–6 and other builds stay; the later chapters, their films, the ring and lufu’s world go; the link runs once', { skip: skip() }, async () => {
  const seed = { fn: () => { if (localStorage.getItem('bloppit-world-v1')) return; const builds = {}, log = [];
    for (const n of ['Rowboat', 'Old map', 'Lookout tower', 'Little bridge', 'Moon gate', 'Constellation cube', 'Lantern', 'Moonstone Lighthouse', 'Moon crystal', 'Galaxy ship', 'Home']) { const k = `m:${n}:12`; builds[k] = { n: 12, s: 2, t: 1e12, c: 1 }; log.push(k); }
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ xp: 50, bonus: 0, builds, log, decor: [], pupName: 3, pupAsked: true, isle: 1, arrived: 1, films: ['moon-12', 'moon-17', 'moon-18', 'moon-19', 'ring', 'moon-20', 'moon-21', 'moon-22'] }));
    localStorage.setItem('bloppit-realm', 'lufu'); localStorage.setItem('bloppit-lufu-hi', '1'); localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 5, finished: 5, welcome: 1 })); } };
  const t = await open('?nosplash=1&films=0&rewind=moonstone#island', { init: seed });
  await t.page.waitForFunction(() => window.bloppitIsland3().ctl, null, { timeout: 90000 });
  const r = await t.page.evaluate(() => { const o = JSON.parse(localStorage.getItem('bloppit-world-v1'));
    return { builds: Object.keys(o.builds).map((k) => k.split(':')[1]), films: o.films, realm: localStorage.getItem('bloppit-realm'), hi: localStorage.getItem('bloppit-lufu-hi'), url: location.search, note: window.bloppitRewindNote, seen: window.bloppitNext.seen() }; });
  assert.deepEqual(r.builds, ['Rowboat', 'Old map', 'Lookout tower', 'Little bridge', 'Moon gate', 'Constellation cube', 'Home']);
  assert.deepEqual(r.films, ['moon-12', 'moon-17']); assert.equal(r.realm, null); assert.equal(r.hi, null);
  assert.ok(!/rewind/.test(r.url), 'the link takes itself out of the address bar'); assert.match(r.note, /back to Part 7, The Moonstone Lighthouse \(4 builds/);
  assert.ok(!(r.seen || []).some((id) => /^moonstone:[6-9]$/.test(id)), 'the later pieces will rise again');
  assert.equal(await t.page.evaluate(() => window.bloppitIsland3().lufu), 0, 'back in Bloppitopia');
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('the last build: Moonstone complete, the Moonstone crown, then The End; sailing from The End to lufu’s world brings nothing up over the voyage', { skip: skip() }, async () => {
  const seed = { fn: () => { if (localStorage.getItem('bloppit-world-v1')) return; const builds = {}, log = [], add = (k, b) => { builds[k] = { n: 12, s: 2, t: 1e12 + log.length, c: 1, ...b }; log.push(k); };
    for (const n of ['Rowboat', 'Old map', 'Lookout tower', 'Little bridge', 'Moon gate', 'Constellation cube', 'Moonstone Lighthouse', 'Well', 'Moon crystal']) add(`m:${n}:12`, {});
    for (let i = 0; i < 16; i++) add(`b:${i}`, { k: 'blitz', boss: i === 15 });
    for (let i = 0; i < 15; i++) add(`p:${i}`, {});
    const lv = (n) => Object.fromEntries([...Array(n)].map((_, i) => [i, 3]));
    localStorage.setItem('building-blox-game-v1', JSON.stringify({ best: lv(40), bbest: lv(40), sbest: lv(40) }));
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ xp: 30, bonus: 0, builds, log, decor: [], pupName: 3, pupAsked: true, isle: 1, arrived: 1, pick: 'tree', films: [] }));
    localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 5, finished: 5, welcome: 1 })); } };
  const t = await open('?nosplash=1&films=0#island', { init: seed });
  await t.page.waitForFunction(() => window.bloppitIsland3().ctl, null, { timeout: 90000 }); await t.page.waitForTimeout(3000);
  const forms = []; await t.page.route('**/forms.html', (r) => { if (r.request().method() === 'POST') { forms.push(r.request().postData()); return r.fulfill({ status: 200, body: 'ok' }); } return r.continue(); });
  await t.page.addInitScript(() => { window.bloppitFormTest = true; });
  // the last chapter is built
  await t.page.evaluate(() => { const o = JSON.parse(localStorage.getItem('bloppit-world-v1')); o.builds['m:Galaxy ship:28'] = { n: 28, s: 3, t: 2e12, c: 1 }; o.log.push('m:Galaxy ship:28'); localStorage.setItem('bloppit-world-v1', JSON.stringify(o)); document.querySelectorAll('dialog[open]').forEach((d) => d.close()); });
  await t.page.reload({ waitUntil: 'load' });
  await t.page.waitForFunction(() => window.bloppitIsland3 && window.bloppitIsland3().ctl, null, { timeout: 90000 });
  // Moonstone's card, then the crown before The End
  await t.page.waitForFunction(() => document.getElementById('trialDlg').open || document.getElementById('accDlg').open, null, { timeout: 60000, polling: 200 });
  if (await t.page.evaluate(() => document.getElementById('trialDlg').open)) await t.page.evaluate(() => document.getElementById('trialDlg').close());
  await t.page.waitForFunction(() => document.getElementById('accDlg').open, null, { timeout: 20000, polling: 200 });
  assert.match(await t.text('#accTitle'), /moonstone crown/i); assert.equal(await t.page.evaluate(() => !!document.querySelector('.the-end')), false, 'The End waits for the crown');
  await t.page.evaluate(() => document.getElementById('accOn').click());
  await t.page.waitForFunction(() => document.querySelector('.the-end'), null, { timeout: 10000, polling: 200 });
  await t.page.waitForFunction(() => document.querySelector('.the-end .te-skip'), null, { timeout: 10000, polling: 200 });
  { const r = await t.page.evaluate(() => { const b = document.getElementById('isWorld').getBoundingClientRect(), top = document.querySelector('header.top'), e = document.elementFromPoint(innerWidth / 2, 8); return { top: b.top, h: b.height, vh: innerHeight, header: !!top && top.contains(e) }; });
    assert.ok(r.top <= 0 && r.h >= r.vh - 1 && !r.header, 'The End fills the screen, with no top bar over it: ' + JSON.stringify(r)); }
  await t.page.evaluate(() => document.querySelector('.the-end .te-skip').click());
  await t.page.waitForFunction(() => document.querySelector('.the-end [data-te="lufu"]'), null, { timeout: 15000, polling: 200 });
  // a note to Steff when the last card first shows (6 Dec 2026): no names, once per player
  for (let i = 0; i < 50 && !forms.some((f) => f.includes('form-name=the-end')); i++) await t.page.waitForTimeout(100);
  { const f = forms.find((x) => x.includes('form-name=the-end')) || '';
    assert.match(f, /platform=Website/); assert.match(f, /builds=\d+/); assert.doesNotMatch(f, /(^|&)(name|player|pup)=/i, 'no names in the note: ' + f); }
  // "send us a comment": behind the grown-ups gate on the website too, then a box that posts to the feedback form
  await t.page.evaluate(() => document.querySelector('.the-end [data-te="note"]').click());
  await t.page.waitForFunction(() => document.getElementById('gateDlg').open, null, { timeout: 5000 });
  await t.page.evaluate(() => { const W = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
    let n = 0; for (const w of document.getElementById('gateNum').textContent.replace(/ and /g, ' ').split(/[ -]/)) { if (w === 'hundred') n *= 100; else n += W[w]; }
    document.getElementById('gateIn').value = String(n); document.getElementById('gateGo').click(); });
  await t.page.waitForFunction(() => document.getElementById('noteDlg').open, null, { timeout: 5000 });
  await t.page.evaluate(() => document.getElementById('noteGo').click());
  assert.match(await t.text('#noteFb'), /Write something first/);
  await t.page.evaluate(() => { document.getElementById('noteText').value = 'Loved the otter!'; document.getElementById('noteGo').click(); });
  await t.page.waitForFunction(() => /Thank you/.test(document.getElementById('noteFb').textContent), null, { timeout: 5000 });
  { const f = forms.find((x) => x.includes('form-name=feedback')) || '';
    assert.match(f, /message=Loved\+the\+otter/); }
  await t.page.waitForFunction(() => !document.getElementById('noteDlg').open, null, { timeout: 5000 });
  await t.page.evaluate(() => document.querySelector('.the-end [data-te="lufu"]').click()); await t.page.waitForTimeout(2500);
  assert.equal(await t.page.evaluate(() => document.getElementById('accDlg').open || document.getElementById('trialDlg').open), false, 'nothing pops up over the voyage');
  assert.equal(await t.page.evaluate(() => window.bloppitIsland3().lufu), 1, 'in lufu’s world');
  // one Sail button there (6 Dec 2026): the Galaxy Ship's label is a plain label, and the Sail button sails back
  await t.page.waitForFunction(() => !window.bloppitIsland3().revealing && [...document.querySelectorAll('.is3-label')].some((l) => /Galaxy Ship/.test(l.textContent)), null, { timeout: 15000, polling: 200 });
  assert.equal(await t.page.evaluate(() => document.querySelectorAll('.is3-label.is3-act').length), 0);
  await t.page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  assert.match(await t.text('.is3-realm'), /Sail to Bloppitopia/);
  await t.page.evaluate(() => document.querySelector('.is3-realm').click()); await t.page.waitForTimeout(1500);
  assert.equal(await t.page.evaluate(() => window.bloppitIsland3().lufu), 0, 'back in Bloppitopia');
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('lufu in 3D (approved v2): eight clips, its own controller; a feeling plays once, tints its light towards the mood colour and drifts back to idle', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&films=0');
  await t.page.waitForFunction(() => typeof window.bloppitLufu3 === 'function', null, { timeout: 30000 });
  const r = await t.page.evaluate(() => window.bloppitLufu3());
  assert.equal(r.kind, 'model'); assert.equal(r.ctl, 'Lufu3Ctl'); assert.deepEqual(r.clips, ['awe', 'blink', 'cheer', 'curiosity', 'idle', 'offer', 'reverence', 'sorrow']);
  assert.ok(r.lights >= 3, 'eyes, pendant and wisp'); assert.equal(r.mapped, 'awe', 'a drawing’s surprise is lufu’s awe');
  assert.ok(r.mid > .5, 'mid-feeling, the light has turned'); assert.equal(r.tint, r.want, 'curiosity is amber');
  assert.ok(r.after === null || r.after === 'blink'); assert.ok(r.rest); assert.ok(r.calm < .05, 'back to its own gold');
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('mid-island films: every 15 builds a slot opens, and the next build on an island that has not had its mid film plays it (here the in-game moment, as films are off), then its friend speaks and the camera goes back to where the build began (Bloppitopia here); no friend visit after it', { skip: skip() }, async () => {
  const seed = { fn: () => { if (localStorage.getItem('bloppit-world-v1')) return; const builds = {}, log = [];
    for (let i = 0; i < 13; i++) { const k = `m:Model${i}:10`; builds[k] = { n: 10, s: 2, t: 1e12 + i, c: 1, k: 'quick' }; log.push(k); }
    builds['t:otter:0:Heart'] = { n: 10, s: 3, t: 1e12 + 20, c: 1, k: 'trail' }; log.push('t:otter:0:Heart');
    const seen = ['half:brickworks', 'light:1', 'visit:1', 'visit:2'];
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ xp: 80, bonus: 0, builds, log, decor: [], pupName: 3, pupAsked: true, isle: 1, arrived: 1, pick: 'tree', films: ['frog-arrival', 'brainpeak-arrival', 'sunrise-arrival', 'blitzbay-arrival', 'brickworks-arrival'] }));
    localStorage.setItem('building-blox-game-v1', JSON.stringify({ best: { 0: 3 }, sbest: {} }));
    localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 5, finished: 5, welcome: 1 })); } };
  const t = await open('?nosplash=1&films=0&hour=11#island', { init: seed });
  await t.page.waitForFunction(() => window.bloppitIsland3().ctl, null, { timeout: 90000 }); await t.page.waitForTimeout(3000);
  await t.page.evaluate(() => { const k = Object.keys(localStorage).find((x) => /seen3/.test(x)); if (k) { const s = JSON.parse(localStorage.getItem(k)); s.push('half:brickworks', 'light:1', 'visit:1', 'visit:2'); localStorage.setItem(k, JSON.stringify(s)); } });
  const add = (k) => t.page.evaluate((k) => { const o = JSON.parse(localStorage.getItem('bloppit-world-v1')); o.builds[k] = { n: 10, s: 2, t: Date.now(), c: 1, k: k.startsWith('m:') ? 'quick' : 'trail' }; o.log.push(k); localStorage.setItem('bloppit-world-v1', JSON.stringify(o));
    const m = k.match(/^t:otter:(\d+):/); if (m) { const g = JSON.parse(localStorage.getItem('building-blox-game-v1')); g.best[m[1]] = 3; localStorage.setItem('building-blox-game-v1', JSON.stringify(g)); } }, k);
  const away = async () => { await t.page.evaluate(() => document.getElementById('tab-game').click()); await t.page.waitForTimeout(500); await t.page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close())); await t.page.evaluate(() => document.getElementById('tab-island').click()); };
  const beat = async (re) => { let got = ''; for (let i = 0; i < 200 && !got; i++) { await t.page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close())); const b = await t.page.evaluate(() => window.bloppitBeat()); if (b.hold && re.test(b.say + ' ' + b.banner)) got = b.say + b.banner; await t.page.waitForTimeout(300); } return got; };
  // build 15, on Frog Forest: its mid moment (Tiny), not the visit that 15 would bring
  await add('t:otter:1:Duck'); await t.page.evaluate(() => { window.bloppitIsland3().playFrom = 'world'; }); await away();   // started from Play next on the whole map
  assert.ok(await beat(/brings the forest a little closer together/), 'Tiny’s mid-island line at build 15');
  await t.page.waitForFunction(() => !window.bloppitBeat().hold, null, { timeout: 20000 }); await t.page.waitForTimeout(1500);
  assert.equal(await t.page.evaluate(() => window.bloppitIsland3().viewI), 0, 'back to the whole of Bloppitopia, where the build began (Steff, 10 Dec 2026; it used to stay on Frog Forest)');
  // build 16: no friend visit follows (dropped, Steff, 7 Dec 2026)
  await add('m:Robot:10'); await away();
  let talk = ''; for (let i = 0; i < 25; i++) { const b = await t.page.evaluate(() => window.bloppitBeat()); if (/robot/i.test(b.say + b.banner)) talk = b.say + b.banner; await t.page.waitForTimeout(300); }
  assert.equal(talk, '', 'nobody visits to talk about the robot');
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

// Back, on the website and with Android's back button (Steff, 22 Nov 2026: "a full back button test"): a card closes
// first; otherwise the page you came from; a room asks once before leaving; a finished build is skipped.
const backSeed = () => { if (localStorage.getItem('bloppit-world-v1')) return; localStorage.setItem('bloppit-world-v1', JSON.stringify({ arrived: 1, pupAsked: true, pupName: 2, builds: { 'm:Heart:10': { n: 10, s: 3, t: 1e12, c: 1, k: 'quick' } }, log: ['m:Heart:10'], decor: [] })); localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 4, finished: 4, welcome: 1 })); };
const backWhere = (t) => t.page.evaluate(() => { const v = [...document.querySelectorAll('section.view')].find((x) => !x.hidden); const vis = (e) => e && e.offsetParent !== null; const h = v ? [...v.querySelectorAll('h2')].find(vis) : null; return { view: v ? v.id : '', h: (h ? h.textContent : '').trim(), card: [...document.querySelectorAll('dialog[open]')].pop()?.id || '' }; });
async function backJourneys(t, back) {
  const W = (ms) => t.page.waitForTimeout(ms), ev = (fn) => t.page.evaluate(fn);
  // a Trail level: Back goes to its level map, then the menu
  await ev(() => document.getElementById('tab-game').click()); await W(800); await ev(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  await ev(() => window.bloppitLevel('otter', 0)); await W(1500);
  await back(); assert.equal((await backWhere(t)).view, 'view-game', 'a level → its level map');
  await back(); assert.equal((await backWhere(t)).view, 'view-home', 'then the menu');
  // a card over a page: Back closes the card and stays on the page
  await ev(() => document.getElementById('tab-game').click()); await W(800); await ev(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  await ev(() => document.getElementById('whoBtn').click()); await W(500);
  assert.equal((await backWhere(t)).card, 'whoDlg');
  await back(); let w = await backWhere(t); assert.equal(w.card, ''); assert.equal(w.view, 'view-game', 'the card closed, still on the page');
  await back(); assert.equal((await backWhere(t)).view, 'view-home');
  // a crew: Back goes to Your Crews, then on, and never out of Bloppit
  await ev(() => document.querySelector('.hm-tile[data-go="crew"]').click()); await W(1200);
  await ev(() => document.getElementById('crewNew').click()); await W(300);
  await ev(async () => { document.getElementById('crewMake').click(); for (let i = 0; i < 50 && !/[A-Z0-9]{6}/.test(document.querySelector('#crewOpen .cc')?.textContent || ''); i++) await new Promise((r) => setTimeout(r, 200)); }); await W(600);
  assert.equal(await ev(() => document.querySelector('.crews-page').dataset.mode), 'crew');
  await back(); assert.equal(await ev(() => document.querySelector('.crews-page').dataset.mode), 'list', 'a crew → Your Crews');
  await back(); assert.equal((await backWhere(t)).view, 'view-home', 'Your Crews → the menu');
  // a Team Build room: the first Back says so and stays, the second leaves the room
  await ev(() => { document.querySelector('.hm-tile[data-go="mp"]').click(); }); await W(500);
  await ev(() => document.querySelector('.hm-tile[data-sub="start"]').click()); await W(400);
  await ev(() => document.getElementById('mpCreate').click()); await t.page.waitForFunction(() => /^[A-Z0-9]{5}$/.test(document.getElementById('mpBigCode')?.textContent.trim() || ''), null, { timeout: 15000 });
  await back(); await W(300); assert.match(await t.text('#mpMsg'), /Press Back again to leave the room/); assert.equal(await ev(() => !document.getElementById('mpRoom').hidden), true, 'still in the room');
  await back(); await W(800); assert.equal(await ev(() => document.getElementById('mpRoom').hidden), true, 'left the room');
  // a finish card: Back takes its way out (the level map), and the finished build is skipped after that
  await ev(() => { window.bloppitHome(); document.getElementById('tab-game').click(); }); await W(800); await ev(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  await ev(async () => { window.bloppitLevel('otter', 1); for (let i = 0; i < 150; i++) { const d = document.querySelector('dialog[open]'); if (d && d.id !== 'mathDlg') break; if (d) d.close(); window.bloppitPlaceRight(); await new Promise((r) => setTimeout(r, 100)); } });
  await t.page.waitForFunction(() => document.getElementById('winDlg').open, null, { timeout: 20000 });
  await back(); w = await backWhere(t); assert.equal(w.card, ''); assert.equal(w.view, 'view-game', 'the finish card → the level map');
  await back(); assert.notEqual((await backWhere(t)).view, 'view-build', 'never back into a finished build');
}
test('Back on the website: a card closes first, then the page before; a crew → Your Crews; a room asks once; never out of Bloppit by surprise (22 Nov 2026)', { skip: skip(), timeout: 180000 }, async () => {
  const t = await open('?nosplash=1&welcome=0', { viewport: { width: 390, height: 844 }, touch: true, init: { fn: backSeed } });
  await backJourneys(t, async () => { await t.page.goBack(); await t.page.waitForTimeout(900); assert.match(t.page.url(), /\/game\//, 'still in Bloppit'); });
  assert.deepEqual(t.errors, []); await t.ctx.close();
});
test('Back in the app (Android): the same steps as the website, then the menu, then the app goes to the background (22 Nov 2026)', { skip: skip(), timeout: 180000 }, async () => {
  const t = await open('?nosplash=1&welcome=0', { viewport: { width: 390, height: 844 }, touch: true, init: { fn: backSeed } });
  // the game as the app runs it, which talks to bloppit.com: send that to the test server
  await t.page.addInitScript(() => { window.BLOPPIT_APP = true; });
  const base = new URL(t.page.url()).origin;
  await t.ctx.route('https://bloppit.com/**', async (r) => { const q = r.request(); const res = await fetch(q.url().replace('https://bloppit.com', base), { method: q.method(), headers: q.headers(), body: q.postData() || undefined }); r.fulfill({ status: res.status, headers: Object.fromEntries(res.headers), body: Buffer.from(await res.arrayBuffer()) }); });
  await t.page.reload(); await t.page.waitForTimeout(2000);
  await backJourneys(t, async () => { await t.page.evaluate(() => window.bloppitAppBack()); await t.page.waitForTimeout(900); });
  // on the menu: Back puts the app in the background
  await t.page.evaluate(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); window.bloppitHome(); });
  let r = ''; for (let i = 0; i < 8 && r !== 'background'; i++) r = await t.page.evaluate(() => window.bloppitAppBack());
  assert.equal(r, 'background');
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('links into the app (bloppit://weekly, bloppit://bloppitopia) open their page, never during a build (15 Dec 2026)', { skip: skip(), timeout: 120000 }, async () => {
  const t = await open('?nosplash=1&welcome=0', { init: { fn: () => { if (!localStorage.getItem('bloppit-world-v1')) localStorage.setItem('bloppit-world-v1', JSON.stringify({ arrived: 1, pupAsked: true, pupName: 2, builds: {}, log: [], decor: [] })); } } });
  await t.page.waitForTimeout(1500);
  assert.equal(await t.page.evaluate(() => window.bloppitAppLink('bloppit://weekly')), 'weekly');
  assert.equal(await t.page.evaluate(() => document.getElementById('view-daily').hidden), false);
  assert.equal(await t.page.evaluate(() => window.bloppitAppLink('bloppit://bloppitopia')), 'island');
  assert.equal(await t.page.evaluate(() => document.getElementById('view-island').hidden), false);
  assert.equal(await t.page.evaluate(() => window.bloppitAppLink('https://example.com/')), 'none');
  // mid-build the link does nothing
  await t.page.evaluate(() => { window.bloppitHome(); document.getElementById('qbWeekly').click(); }); await t.page.waitForTimeout(800);
  await t.page.evaluate(() => document.getElementById('dyGo').click()); await t.page.waitForTimeout(2500);
  await t.page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  assert.equal(await t.page.evaluate(() => window.bloppitAppLink('bloppit://bloppitopia')), 'busy');
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('mid-island films with films on: build 15 on Frog Forest plays its Midway film (frog-forest-mid.mp4), then Tiny speaks, and it joins My films', { skip: skip() }, async () => {
  const seed = { fn: () => { if (localStorage.getItem('bloppit-world-v1')) return; const builds = {}, log = [];
    for (let i = 0; i < 13; i++) { const k = `m:Model${i}:10`; builds[k] = { n: 10, s: 2, t: 1e12 + i, c: 1, k: 'quick' }; log.push(k); }
    builds['t:otter:0:Heart'] = { n: 10, s: 3, t: 1e12 + 20, c: 1, k: 'trail' }; log.push('t:otter:0:Heart');
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ xp: 80, bonus: 0, builds, log, decor: [], pupName: 3, pupAsked: true, isle: 1, arrived: 1, pick: 'tree', films: ['frog-arrival', 'brainpeak-arrival', 'sunrise-arrival', 'blitzbay-arrival', 'brickworks-arrival'] }));
    localStorage.setItem('building-blox-game-v1', JSON.stringify({ best: { 0: 3 }, sbest: {} }));
    localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 5, finished: 5, welcome: 1 })); } };
  const t = await open('?nosplash=1&films=1&hour=11#island', { init: seed });
  await t.page.waitForFunction(() => window.bloppitIsland3().ctl, null, { timeout: 90000 }); await t.page.waitForTimeout(3000);
  await t.page.evaluate(() => { const k = Object.keys(localStorage).find((x) => /seen3/.test(x)); if (k) { const s = JSON.parse(localStorage.getItem(k)); s.push('half:brickworks', 'light:1', 'visit:1', 'visit:2'); localStorage.setItem(k, JSON.stringify(s)); } });
  await t.page.evaluate(() => { const o = JSON.parse(localStorage.getItem('bloppit-world-v1')); const k = 't:otter:1:Duck'; o.builds[k] = { n: 10, s: 2, t: Date.now(), c: 1, k: 'trail' }; o.log.push(k); localStorage.setItem('bloppit-world-v1', JSON.stringify(o));
    const g = JSON.parse(localStorage.getItem('building-blox-game-v1')); g.best[1] = 3; localStorage.setItem('building-blox-game-v1', JSON.stringify(g)); });
  await t.page.evaluate(() => document.getElementById('tab-game').click()); await t.page.waitForTimeout(500);
  await t.page.evaluate(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); document.getElementById('tab-island').click(); });
  // Tiny calls you over first (10 Dec 2026), then the film
  await t.page.waitForFunction(() => /Bloppit is helping me down at the pond/.test(window.bloppitBeat().say), null, { timeout: 30000, polling: 100 });
  await t.page.waitForFunction(() => window.bloppitFilmOn() === 'frog-mid', null, { timeout: 30000, polling: 200 });
  assert.match(await t.page.evaluate(() => document.querySelector('.is3-film video').src), /\/video\/frog-forest-mid\.mp4(\?v=\w+)?$/);
  await t.page.waitForFunction(() => document.querySelector('.is3-film video').currentTime > .3, null, { timeout: 15000 });
  await t.page.evaluate(() => document.querySelector('.is3-film .cn-skip').click());
  let said = ''; for (let i = 0; i < 60 && !said; i++) { const b = await t.page.evaluate(() => window.bloppitBeat()); if (/brings the forest a little closer together/.test(b.say)) said = b.say; await t.page.waitForTimeout(300); }
  assert.ok(said, 'Tiny’s line follows the film');
  assert.ok((await t.page.evaluate(() => JSON.parse(localStorage.getItem('bloppit-world-v1')).films)).includes('frog-mid'), 'the Midway film is in My films');
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('story beats in the middle of Chapter 1: the lavender light at 10 builds waits for Back; no friend visits Home Island at 15; each once, Play next held while it plays', { skip: skip() }, async () => {
  const seed = { fn: () => { if (localStorage.getItem('bloppit-world-v1')) return; const builds = {}, log = [];
    for (let i = 0; i < 9; i++) { const k = `m:Model${i}:10`; builds[k] = { n: 10, s: 2, t: 1e12 + i, c: 1, k: 'quick' }; log.push(k); }
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ xp: 50, bonus: 0, builds, log, decor: [], pupName: 3, pupAsked: true, isle: 1, arrived: 1, pick: 'tree', films: ['frog-arrival', 'brainpeak-arrival', 'sunrise-arrival', 'blitzbay-arrival', 'brickworks-arrival'] }));
    localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 5, finished: 5, welcome: 1 })); } };
  const t = await open('?nosplash=1&films=0&hour=11#island', { init: seed });
  await t.page.waitForFunction(() => window.bloppitIsland3().ctl, null, { timeout: 90000 }); await t.page.waitForTimeout(3000);
  // Brickyard Cove is past its middle already (9 builds of 15): its halfway moment has been, so it doesn't come first here
  await t.page.evaluate(() => { const k = Object.keys(localStorage).find((x) => /seen3/.test(x)); if (k) { const s = JSON.parse(localStorage.getItem(k)); s.push('half:brickworks'); localStorage.setItem(k, JSON.stringify(s)); } });
  const add = (name, extra) => t.page.evaluate(([name, extra]) => { const o = JSON.parse(localStorage.getItem('bloppit-world-v1')); const k = `m:${name}:10`; o.builds[k] = { n: 10, s: 2, t: Date.now(), c: 1, k: 'quick', ...extra }; o.log.push(k); localStorage.setItem('bloppit-world-v1', JSON.stringify(o)); }, [name, extra || {}]);
  const away = async () => { await t.page.evaluate(() => document.getElementById('tab-game').click()); await t.page.waitForTimeout(500); await t.page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close())); await t.page.evaluate(() => document.getElementById('tab-island').click()); };
  const beat = async (re) => { let got = ''; for (let i = 0; i < 200 && !got; i++) { await t.page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close())); const b = await t.page.evaluate(() => window.bloppitBeat()); if (b.hold && re.test(b.say + ' ' + b.banner)) got = b.say + b.banner; await t.page.waitForTimeout(300); } return got; };
  // build 10: the light
  await add('Robot'); await away();
  const light = await beat(/Bloppit: .*lavender light/); assert.ok(light, 'the light at 10 builds');
  assert.equal(await t.page.evaluate(() => { const b = document.querySelector('.is3-play'); return !b || b.hidden; }), true, 'Play next waits');
  // it stays until Back is tapped (Steff, 7 Dec 2026: it went too quickly)
  await t.page.waitForTimeout(8000);
  assert.equal((await t.page.evaluate(() => window.bloppitBeat())).hold, true, 'the light is still there after 8 s');
  assert.equal(await t.page.evaluate(() => { const b = document.querySelector('.is3-back'); return !!b && !b.hidden && b.textContent.trim(); }), '‹ Back', 'with a Back button');
  await t.page.evaluate(() => document.querySelector('.is3-back').click());
  await t.page.waitForFunction(() => !window.bloppitBeat().hold, null, { timeout: 20000 });
  assert.equal(await t.page.evaluate(() => document.querySelector('.is3-back').hidden), true, 'Back goes away again');
  // the same visit again: nothing new
  await away(); await t.page.waitForTimeout(4000); assert.equal((await t.page.evaluate(() => window.bloppitBeat())).hold, false);
  // build 15: no friend walks over to Home Island any more (Steff, 7 Dec 2026: "feels out of place")
  for (let i = 11; i < 15; i++) await add('Filler' + i);
  // let any moment the fillers bring play out first: visit until one passes quietly (a slow machine starts them later, 10 Nov)
  for (let v = 0; v < 6; v++) { await away(); await t.page.waitForTimeout(4000); if (!(await t.page.evaluate(() => window.bloppitBeat())).hold) break; await t.page.waitForFunction(() => !window.bloppitBeat().hold, null, { timeout: 30000 }); }
  // build 15 opens a mid-island slot, but Brickyard Cove is now complete (15 of 15), so no mid film, and no visit either
  await add('Dinosaur'); await away();
  let talk = ''; for (let i = 0; i < 25; i++) { const b = await t.page.evaluate(() => window.bloppitBeat()); if (/dinosaur/i.test(b.say + b.banner)) talk = b.say + b.banner; await t.page.waitForTimeout(300); }
  assert.equal(talk, '', 'nobody visits to talk about the dinosaur');
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('after a build the camera stays over the new piece while it appears, even after the whole map was chosen (its zoom limits used to pull it back out)', { skip: skip() }, async () => {
  const seed = { fn: () => { if (localStorage.getItem('bloppit-world-v1')) return; const builds = {}, log = []; ['Heart', 'Frog', 'Boat', 'Kite'].forEach((n, i) => { const k = `m:${n}:10`; builds[k] = { n: 10, s: 3, l: 0, t: 1e12 + i, c: 1, k: 'quick' }; log.push(k); });
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ arrived: 1, pupAsked: true, pupName: 2, builds, log, decor: [], films: ['arrival', 'brickworks-arrival'] })); localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 4, finished: 4, welcome: 1 })); } };
  const t = await open('?nosplash=1#island', { viewport: { width: 390, height: 844 }, init: seed });
  await t.page.waitForFunction(() => window.bloppitIsland3().ctl, null, { timeout: 90000 }); await t.page.waitForTimeout(3000);
  await t.page.evaluate(() => window.bloppitView(1)); await t.page.waitForTimeout(1500);
  await t.page.evaluate(() => window.bloppitView(0)); await t.page.waitForTimeout(1500);
  const whole = await t.page.evaluate(() => { const I = window.bloppitIsland3(); return I.cam.position.distanceTo(I.ctl.target); });
  await t.page.evaluate(() => window.bloppitNext.reveal(['home:home3']));
  await t.page.waitForFunction(() => /New on Home Island/.test(document.querySelector('#isWorld .is3-banner:not([hidden])')?.textContent || ''), null, { timeout: 15000, polling: 100 });
  await t.page.waitForTimeout(600);
  const near = await t.page.evaluate(() => { const I = window.bloppitIsland3(); return I.cam.position.distanceTo(I.ctl.target); });
  assert.ok(near < whole * .3, `close to the new piece while its line shows (${near.toFixed(1)} vs the whole map's ${whole.toFixed(1)})`);
  await t.page.waitForFunction(() => !window.bloppitIsland3().revealing, null, { timeout: 15000 });
  // wait for the flight home to land rather than a fixed 1.5 s (GitHub's slower machine was still flying, 13 Dec 2026)
  await t.page.waitForFunction((w) => { const I = window.bloppitIsland3(); return Math.abs(I.cam.position.distanceTo(I.ctl.target) - w) < 2; }, whole, { timeout: 15000 }).catch(() => {});
  const back =await t.page.evaluate(() => { const I = window.bloppitIsland3(); return [I.cam.position.distanceTo(I.ctl.target), I.ctl.minDistance]; });
  assert.ok(Math.abs(back[0] - whole) < 2, 'then back to the whole map'); assert.ok(back[1] > whole * .5, 'with the whole map’s zoom limits again');
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('Brain Trail asks the child’s age before its first level when none is set, and the maths follows it', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&welcome=0');
  await t.page.evaluate(() => window.bloppitLevel('brain', 0, true)); await t.page.waitForTimeout(500);
  assert.equal(await t.page.evaluate(() => document.getElementById('ageDlg')?.open), true, 'the age question first');
  await t.page.evaluate(() => document.querySelector('#ageDlg [data-age="10"]').click()); await t.page.waitForTimeout(800);
  const r = await t.page.evaluate(() => ({ open: document.getElementById('ageDlg').open, age: JSON.parse(localStorage.getItem('bloppit-players-v1')).list[0].age, math: !!window.bloppitMath.state() }));
  assert.equal(r.open, false); assert.equal(r.age, 10); assert.ok(r.math, 'then the level starts, with its maths');
  // asked once: the next level goes straight in
  await t.page.evaluate(() => window.bloppitLevel('brain', 1, true)); await t.page.waitForTimeout(500);
  assert.equal(await t.page.evaluate(() => document.getElementById('ageDlg').open), false);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

// ---------- Together (fixes from the full Together test, 6 Nov 2026) ----------
const T_OPEN = '?nosplash=1&welcome=0&chars3d=0&island3d=0';
const tCode = (t) => t.page.evaluate(() => document.getElementById('mpBigCode')?.textContent.trim() || '');
async function tMakeRoom(t, perTurn = 5) {
  await t.page.evaluate(() => document.querySelector('.hm-tile[data-go="mp"]').click()); await t.page.waitForTimeout(600);
  // a second room in the same test: the (hidden) code of the last room is still on the page until the new room arrives,
  // so wait for a code that is new. Before, the guest was sometimes sent to the old, finished room and never knocked.
  const old = await tCode(t);
  await t.page.evaluate((pt) => { document.getElementById('pt' + pt)?.click(); document.getElementById('mpCreate').click(); }, perTurn);   // no name box (21 Nov 2026)
  await t.page.waitForFunction((old) => { const c = document.getElementById('mpBigCode')?.textContent.trim() || ''; return /^[A-Z0-9]{5}$/.test(c) && c !== old; }, old, { timeout: 15000 });
  assert.match(await t.page.evaluate(() => document.querySelector('#mpRoom .mp-room-top .note').textContent), /tap Together, then Join a Game, and enter this code/);
  return tCode(t);
}
async function tJoin(t, code) {
  await t.page.evaluate(() => (document.querySelector('.hm-tile[data-go="mp"]').click(), document.querySelector('#view-mp .hub [data-sub="join"]').click())); await t.page.waitForTimeout(500);
  await t.page.fill('#mpCodeIn', code); await t.page.evaluate(() => document.getElementById('mpJoin').click()); await t.page.waitForTimeout(1500);
}
async function tAdmitStart(host) {
  await host.page.waitForSelector('[data-admit]', { state: 'attached', timeout: 30000 });
  await host.page.waitForTimeout(500);
  assert.ok(await host.page.evaluate(() => [...document.querySelectorAll('[data-admit]')].some((x) => x.getClientRects().length > 0)), 'the host can see the knock');
  while (await host.page.evaluate(() => { const b = document.querySelector('[data-admit]:not([disabled])'); if (b) { b.click(); return true; } return false; })) await host.page.waitForTimeout(900);
  await host.page.waitForTimeout(1200); await host.page.evaluate(() => document.getElementById('mpStart').click()); await host.page.waitForTimeout(2000);
}
const tRoom = (t, code) => t.page.evaluate(async (c) => (await (await fetch('/api/room?code=' + c)).json()).state, code);
async function tPlay(players, code, blitzPer = 0) {
  for (let r = 0; r < 200; r++) { const s = await tRoom(players[0], code); if (s.finished) return s;
    const who = players[s.turn]; if (!who || s.players[s.turn].left) { await players[0].page.waitForTimeout(500); continue; }
    for (let k = 0; k < (blitzPer || s.perTurn); k++) { await who.page.evaluate(() => window.bloppitPlaceRight()); await who.page.waitForTimeout(350); }
    if (blitzPer) await who.page.evaluate(() => { const b = document.getElementById('mpEndTurn'); if (b && !b.hidden) b.click(); });
    await who.page.waitForTimeout(800); }
  return tRoom(players[0], code);
}

test('Together: a room invite link opens the join form with the code in (not the Together hub)', { skip: skip() }, async () => {
  const a = await open(T_OPEN); const code = await tMakeRoom(a);
  const b = await open(T_OPEN + '&room=' + code, { viewport: { width: 390, height: 844 }, touch: true });
  assert.equal(await b.page.inputValue('#mpCodeIn'), code);
  assert.equal(await b.page.locator('#view-mp input[autocomplete="nickname"]:visible').count(), 0, 'no name box on Team Build (21 Nov 2026)'); assert.ok(await b.page.locator('#mpJoin').isVisible(), 'Join shows');
  await b.page.evaluate(() => document.getElementById('mpJoin').click()); await b.page.waitForTimeout(1500);
  assert.ok(await b.page.locator('#mpWaitBox').isVisible(), 'knocking');
  assert.deepEqual(a.errors, []); assert.deepEqual(b.errors, []); await a.ctx.close(); await b.ctx.close();
});

test('Together: Join a game takes every code: a challenge code opens the challenge; an unknown 6-letter code is tried as a crew', { skip: skip() }, async () => {
  const a = await open(T_OPEN);
  await a.page.evaluate(() => document.querySelector('.hm-tile[data-go="mp"]').click()); await a.page.waitForTimeout(400); await a.page.evaluate(() => document.querySelector('[data-go-race]').click()); await a.page.waitForTimeout(600);
  await a.page.evaluate(() => { document.getElementById('bzName').value = 'Maker'; document.getElementById('bzChMake').click(); }); await a.page.waitForTimeout(1500);
  await a.page.waitForSelector('.go-btn', { timeout: 10000 }); await a.page.evaluate(() => document.querySelector('.go-btn').click()); await a.page.waitForTimeout(1000);
  for (let i = 0; i < 60 && !(await a.page.evaluate(() => { const c = document.getElementById('trCode'); return c && !c.hidden && c.textContent.trim().length === 6; })); i++) {
    await a.page.evaluate(() => { window.bloppitPlaceRight(); const b = document.getElementById('mpEndTurn'); if (b && !b.hidden) b.click(); }); await a.page.waitForTimeout(450); }
  const code = await a.page.evaluate(() => document.getElementById('trCode').textContent.trim()); assert.match(code, /^[A-Z0-9]{6}$/);
  const b = await open(T_OPEN);
  await b.page.evaluate(() => (document.querySelector('.hm-tile[data-go="mp"]').click(), document.querySelector('#view-mp .hub [data-sub="join"]').click())); await b.page.waitForTimeout(500);
  await b.page.fill('#mpCodeIn', code); assert.equal(await b.page.inputValue('#mpCodeIn'), code, 'all 6 letters fit');
  await b.page.evaluate(() => document.getElementById('mpJoin').click()); await b.page.waitForTimeout(3000);
  assert.match(await b.text('#chPreview'), /challenged you!/);
  await b.page.evaluate(() => window.bloppitHome()); await b.page.evaluate(() => (document.querySelector('.hm-tile[data-go="mp"]').click(), document.querySelector('#view-mp .hub [data-sub="join"]').click())); await b.page.waitForTimeout(500);
  await b.page.fill('#mpCodeIn', 'QQQQQ9'); await b.page.evaluate(() => document.getElementById('mpJoin').click()); await b.page.waitForTimeout(2500);
  assert.equal(await b.view(), 'view-mp'); assert.ok(await b.page.locator('#crewCard').isVisible(), 'tried as a crew code on the Crews card');
  assert.equal(await b.page.inputValue('#crewCodeIn'), 'QQQQQ9');
  assert.deepEqual(a.errors, []); assert.deepEqual(b.errors, []); await a.ctx.close(); await b.ctx.close();
});

test('Together: a Team Build ends with no medals or points (bricks each, ★ as in every build); a host who taps Leave room is skipped and the guest plays on', { skip: skip() }, async () => {
  const a = await open(T_OPEN), b = await open(T_OPEN);
  let code = await tMakeRoom(a, 5); await tJoin(b, code); await tAdmitStart(a);
  const end = await tPlay([a, b], code); assert.equal(end.finished, true);
  await a.page.waitForTimeout(2500);
  const rows = await a.page.evaluate(() => [...document.querySelectorAll('#mpEndRows > div')].map((d) => d.textContent));
  assert.equal(rows.length, 2); assert.ok(rows.every((r) => /\d+ bricks?$/.test(r.trim()) && !/pts|🥇|🥈/.test(r)), 'bricks each, no medals or points: ' + rows.join(' | '));
  assert.doesNotMatch(await a.text('#mpEndNote'), /points/); assert.equal(await a.text('#hintBtn'), 'Hint');
  assert.equal(await a.text('#status'), await b.text('#status'), 'both read the same finish line');
  await a.page.evaluate(() => document.getElementById('mpEndNew').click()); await b.page.evaluate(() => document.getElementById('mpEndNew').click()); await a.page.waitForTimeout(800);
  // a new room: the host leaves on their own turn
  code = await tMakeRoom(a, 10); await tJoin(b, code); await tAdmitStart(a);
  await a.page.evaluate(() => window.bloppitPlaceRight()); await a.page.waitForTimeout(800);
  await a.page.evaluate(() => { document.getElementById('tab-mp')?.click(); }); await a.page.waitForTimeout(600); await a.page.evaluate(() => document.getElementById('mpLeave').click()); await a.page.waitForTimeout(2000);
  const s = await tRoom(b, code); assert.equal(s.players[0].left, true); assert.equal(s.turn, 1, 'the guest’s turn straight away'); assert.equal(s.host, 1);
  await b.page.waitForFunction(() => /Your turn/.test(document.getElementById('mpTurn')?.textContent || ''), null, { timeout: 8000 });
  assert.match(await b.text('#mpPlayers'), /left/);
  assert.deepEqual(a.errors, []); assert.deepEqual(b.errors, []); await a.ctx.close(); await b.ctx.close();
});

test('Together: a live race between friends: only the winner sees Race won; a late joiner is told the race has started', { skip: skip() }, async () => {
  const a = await open(T_OPEN), b = await open(T_OPEN);
  for (const t of [a, b]) { await t.page.evaluate(() => document.querySelector('.hm-tile[data-go="mp"]').click()); await t.page.waitForTimeout(400); await t.page.evaluate(() => document.querySelector('[data-go-race]').click()); await t.page.waitForTimeout(600); await t.page.evaluate(() => { document.getElementById('bzName').value = 'Racer'; }); }
  await a.page.evaluate(() => document.getElementById('bzMake').click()); await a.page.waitForFunction(() => /^[A-Z0-9]{5}$/.test(document.getElementById('mpBigCode')?.textContent.trim() || ''), null, { timeout: 15000 });
  const code = await tCode(a);
  await b.page.fill('#bzCodeIn', code); await b.page.evaluate(() => document.getElementById('bzJoin').click()); await b.page.waitForTimeout(1500);
  await tAdmitStart(a);
  for (const t of [a, b]) assert.equal(await t.page.evaluate(() => document.getElementById('tab-mp').getAttribute('aria-selected')), 'true', 'a race with friends stays in Together (it showed Blitz Bay)');
  const late = await open(T_OPEN); await late.page.evaluate(() => document.querySelector('.hm-tile[data-go="mp"]').click()); await late.page.waitForTimeout(400); await late.page.evaluate(() => document.querySelector('[data-go-race]').click()); await late.page.waitForTimeout(600);
  await late.page.evaluate((c) => { document.getElementById('bzName').value = 'Late'; document.getElementById('bzCodeIn').value = c; document.getElementById('bzJoin').click(); }, code); await late.page.waitForTimeout(2000);
  assert.match(await late.text('#mpMsg'), /already started/); assert.equal(await late.page.locator('#mpWaitBox').isVisible(), false);
  const end = await tPlay([a, b], code, 3); assert.equal(end.finished, true);
  await a.page.waitForTimeout(3000);
  const ta = await a.text('#mpEndDlg'), tb = await b.text('#mpEndDlg');
  const winnerSaw = /You win/.test(ta) ? ta : tb, loserSaw = /You win/.test(ta) ? tb : ta;
  assert.match(winnerSaw, /Race won/); assert.doesNotMatch(loserSaw, /Race won/); assert.match(loserSaw, /2nd place/);
  assert.deepEqual(a.errors, []); assert.deepEqual(b.errors, []); await a.ctx.close(); await b.ctx.close(); await late.ctx.close();
});

test('Together: the menu has a Crews tile that opens the Crews card; Race a friend is called that everywhere', { skip: skip() }, async () => {
  const t = await open(T_OPEN, { viewport: { width: 402, height: 874 } });
  assert.match(await t.text('.hm-tile[data-go="crew"]'), /Crews/);
  await t.page.evaluate(() => document.querySelector('.hm-tile[data-go="crew"]').click()); await t.page.waitForTimeout(1200);
  assert.equal(await t.view(), 'view-mp'); assert.ok(await t.page.locator('#crewCard').isVisible());
  // Your Crews and Play with Friends are two pages: the crews page shows no Team Build tiles, Play with Friends no crews
  assert.equal(await t.page.locator('#view-mp .hub [data-sub="start"]').isVisible(), false);
  await t.page.evaluate(() => window.bloppitHome()); await t.page.evaluate(() => document.querySelector('.hm-tile[data-go="mp"]').click()); await t.page.waitForTimeout(400);
  assert.ok(await t.page.locator('#view-mp .hub [data-sub="start"]').isVisible()); assert.equal(await t.page.locator('#crewCard').isVisible(), false); await t.page.evaluate(() => document.querySelector('[data-go-race]').click()); await t.page.waitForTimeout(600);
  assert.match(await t.text('#bzHeadT'), /Race a Friend/); assert.doesNotMatch(await t.page.evaluate(() => document.body.innerText), /vs Friend/);
  assert.equal(await t.page.getAttribute('#bzName', 'placeholder'), 'e.g. Sam');
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('Together pages: Race a Friend stays in Together (tab lit, back to Together), Join a Game has its own words, the banner is on Play with Friends only', { skip: skip() }, async () => {
  const t = await open(T_OPEN, { viewport: { width: 402, height: 874 } });
  const hero = () => t.page.evaluate(() => { const v = [...document.querySelectorAll('section.view')].find((x) => !x.hidden); const h = v.querySelector(':scope>.char-hero'); return !!h && h.offsetParent !== null; });
  await t.page.evaluate(() => document.querySelector('.hm-tile[data-go="mp"]').click()); await t.page.waitForTimeout(600);
  assert.equal(await hero(), true, 'the Together banner on Play with Friends');
  await t.page.evaluate(() => document.querySelector('#view-mp [data-go-race]').click()); await t.page.waitForTimeout(800);
  assert.equal(await t.view(), 'view-blitz'); assert.equal(await hero(), false, 'no banner on Race a Friend');
  assert.equal(await t.page.evaluate(() => document.getElementById('tab-mp').getAttribute('aria-selected')), 'true', 'the Together tab is lit');
  assert.match(await t.text('#bzHeadT'), /^Race a Friend$/); assert.match(await t.text('#view-blitz>.crumb[data-up]'), /Together/);
  await t.page.evaluate(() => document.querySelector('#view-blitz>.crumb[data-up]').click()); await t.page.waitForTimeout(600);
  assert.equal(await t.view(), 'view-mp'); assert.equal(await t.page.evaluate(() => document.getElementById('view-mp').dataset.sub), 'hub');
  await t.page.evaluate(() => window.bloppitHome()); await t.page.evaluate(() => (document.querySelector('.hm-tile[data-go="mp"]').click(), document.querySelector('#view-mp .hub [data-sub="join"]').click())); await t.page.waitForTimeout(600);
  assert.equal(await hero(), false, 'no banner on Join a Game'); assert.match(await t.text('#mpHeadN'), /^Got a code from a friend\?/); assert.equal(await t.page.locator('#mpToRace').isVisible(), false);
  // Blitz Bay's own pages keep Swoop's banner
  await t.page.evaluate(() => window.bloppitHome()); await t.page.evaluate(() => document.querySelector('.hm-tile[data-go="cpu"]').click()); await t.page.waitForTimeout(800);
  if (await t.page.evaluate(() => document.getElementById('qpDlg')?.open)) { await t.page.evaluate(() => document.getElementById('qpIsle').click()); await t.page.waitForTimeout(800); }
  assert.equal(await t.view(), 'view-blitz'); assert.equal(await hero(), true, 'Swoop’s banner on Blitz with Swoop'); assert.match(await t.text('#view-blitz>.crumb[data-up]'), /Blitz Bay/);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('Your Crews: the list says how many of 6, each crew is a card that opens on its own, Make and Join are their own views, the 6th crew is the last', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&chars3d=0', { viewport: { width: 402, height: 874 }, init: { fn: () => { if (localStorage.getItem('bloppit-world-v1')) return; const builds = {}, log = [];
    for (let i = 0; i < 3; i++) { const k = `m:Model${i}:10`; builds[k] = { n: 10, s: 2, t: 1e12 + i, c: 1, k: 'quick' }; log.push(k); }
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ xp: 30, bonus: 0, builds, log, decor: [], pupName: 3, pupAsked: true, isle: 1, arrived: 1, pick: 'tree' }));
    localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 3, finished: 3, welcome: 1 })); } } });
  const mode = () => t.page.evaluate(() => document.querySelector('.crews-page').dataset.mode);
  await t.page.evaluate(() => document.querySelector('.hm-tile[data-go="crew"]').click()); await t.page.waitForTimeout(2500);
  assert.equal(await mode(), 'list'); assert.match(await t.text('#crewList'), /No crews yet/); assert.equal(await t.page.locator('#crewCount').isVisible(), false);
  assert.equal(await t.page.locator('#crewMake').isVisible(), false, 'the maker opens only when asked');
  for (let k = 0; k < 6; k++) {
    await t.page.evaluate(() => document.getElementById('crewNew').click()); assert.equal(await mode(), 'make'); assert.ok(await t.page.locator('#crewMake').isVisible());
    await t.page.evaluate((k) => { document.getElementById('crewW0').value = String(k); document.getElementById('crewMake').click(); }, k); await t.page.waitForTimeout(1500);
    assert.equal(await mode(), 'crew', 'a new crew opens on its own'); assert.equal(await t.page.locator('#crewCard').isVisible(), false);
    await t.page.evaluate(() => document.getElementById('crewClose').click()); await t.page.waitForTimeout(1200); assert.equal(await mode(), 'list');
    assert.equal(await t.text('#crewCount'), `Your crews · ${k + 1} of 6`); assert.equal(await t.page.locator('.crew-tile').count(), k + 1);
  }
  assert.equal(await t.page.evaluate(() => document.getElementById('crewNew').disabled), true); assert.match(await t.text('#crewNew'), /6 crews, the most/);
  await t.page.evaluate(() => document.getElementById('crewHave').click()); assert.equal(await mode(), 'join'); assert.ok(await t.page.locator('#crewCodeIn').isVisible());
  await t.page.evaluate(() => document.querySelector('.crew-v-join [data-crew-back]').click()); assert.equal(await mode(), 'list');
  await t.page.evaluate(() => document.querySelector('.crew-tile').click()); await t.page.waitForTimeout(800); assert.equal(await mode(), 'crew');
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('Together is one category: the menu has Play with Friends and Your Crews, the Together page switches between them, the tab opens the half used last', { skip: skip() }, async () => {
  const t = await open(T_OPEN, { viewport: { width: 402, height: 874 } });
  const vis = (sel) => t.page.evaluate((s) => { const e = document.querySelector(s); return !!e && e.offsetParent !== null; }, sel);
  const sub = () => t.page.evaluate(() => document.getElementById('view-mp').dataset.sub);
  assert.deepEqual(await t.page.evaluate(() => [...[...document.querySelectorAll('#view-home .hm-sec')].pop().nextElementSibling.querySelectorAll('.hm-tile')].map((b) => b.dataset.go)), ['mp', 'crew']);
  await t.page.evaluate(() => document.querySelector('.hm-tile[data-go="mp"]').click()); await t.page.waitForTimeout(600);
  assert.equal(await sub(), 'hub'); assert.ok(await vis('.tg-switch')); assert.ok(await vis('#view-mp>.char-hero'));
  assert.equal(await t.page.evaluate(() => document.getElementById('tgFriends').getAttribute('aria-selected')), 'true');
  await t.page.evaluate(() => document.getElementById('tgCrews').click()); await t.page.waitForTimeout(1200);
  assert.equal(await sub(), 'crews'); assert.ok(await vis('.tg-switch'), 'the switch on Your Crews too'); assert.ok(await vis('#view-mp>.char-hero'));
  assert.equal(await t.page.evaluate(() => document.getElementById('tab-mp').getAttribute('aria-selected')), 'true', 'Together is lit on both halves');
  // the Together tab opens the half used last
  await t.page.evaluate(() => window.bloppitHome()); await t.page.evaluate(() => document.getElementById('tab-mp').click()); await t.page.waitForTimeout(800); assert.equal(await sub(), 'crews');
  await t.page.evaluate(() => document.getElementById('tgFriends').click()); await t.page.waitForTimeout(500);
  // pages under a half have their own heading and a way back, no switch
  await t.page.evaluate(() => document.querySelector('#view-mp .hub [data-sub="start"]').click()); await t.page.waitForTimeout(500);
  assert.equal(await vis('.tg-switch'), false); assert.equal(await vis('#view-mp>.char-hero'), false); assert.match(await t.text('#view-mp>.crumb[data-up]'), /Together/);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('a crew: two quick taps on Make the crew make one crew; Share sends the crew name and a link that opens its join page; Leave this crew', { skip: skip() }, async () => {
  const seed = { fn: () => { if (localStorage.getItem('bloppit-world-v1')) return; const builds = {}, log = [];
    for (let i = 0; i < 3; i++) { const k = `m:Model${i}:10`; builds[k] = { n: 10, s: 2, t: 1e12 + i, c: 1, k: 'quick' }; log.push(k); }
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ xp: 30, bonus: 0, builds, log, decor: [], pupName: 3, pupAsked: true, isle: 1, arrived: 1, pick: 'tree' }));
    localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 3, finished: 3, welcome: 1 }));
    window.__shared = null; Object.defineProperty(navigator, 'share', { value: async (d) => { window.__shared = d; }, configurable: true }); } };
  const a = await open('?nosplash=1&chars3d=0', { init: seed });
  await a.page.evaluate(() => window.bloppitHome()); await a.page.evaluate(() => document.querySelector('.hm-tile[data-go="crew"]').click()); await a.page.waitForTimeout(1500);
  await a.page.evaluate(() => document.getElementById('crewNew').click());
  await a.page.evaluate(() => { [22, 14, 12].forEach((k, i) => { const el = document.getElementById('crewW' + i); el.value = String(k); el.dispatchEvent(new Event('change')); }); });
  assert.match(await a.text('#crewNameSee'), /Snappy Seahorse Tribe/);
  await a.page.evaluate(() => { document.getElementById('crewMake').click(); document.getElementById('crewMake').click(); });   // a double tap
  await a.page.waitForFunction(() => /[A-Z0-9]{6}/.test(document.querySelector('#crewOpen .cc')?.textContent || ''), null, { timeout: 15000 });
  await a.page.waitForTimeout(1500);
  const code = await a.page.evaluate(() => document.querySelector('#crewOpen .cc').textContent.trim());
  await a.page.evaluate(() => document.querySelector('[data-crew-share]').click()); await a.page.waitForTimeout(500);
  const sh = await a.page.evaluate(() => window.__shared);
  assert.match(sh.text, /^Join my Bloppit crew, the Snappy Seahorse Tribe! .*Your Crews.*Join a crew with a code/); assert.ok(sh.text.endsWith(code));
  assert.equal(sh.url, 'https://bloppit.com/join/' + code);
  await a.page.evaluate(() => document.getElementById('crewClose').click()); await a.page.waitForTimeout(1500);
  assert.equal(await a.page.evaluate(() => document.querySelectorAll('#crewList [data-crew]').length), 1, 'one crew, not two');
  // a friend taps the link (bloppit.com/join/CODE comes in as ?code=CODE): the crew's join page opens
  const b = await open('?nosplash=1&chars3d=0&code=' + code, { init: seed });
  await b.page.waitForSelector('[data-crew-join]', { timeout: 20000 });
  assert.match(await b.text('#crewOpen'), /Snappy Seahorse Tribe/);
  // the maker leaves by themselves, on the crew's own page: the first tap asks, the second leaves; the last builder out ends the crew (Steff, 19 Nov 2026)
  await a.page.evaluate(() => document.querySelector('#crewList [data-crew]').click()); await a.page.waitForSelector('[data-crew-leave]');
  await a.page.evaluate(() => document.querySelector('[data-crew-leave]').click());
  assert.equal(await a.text('[data-crew-leave]'), 'Tap again to leave');
  await a.page.evaluate(() => document.querySelector('[data-crew-leave]').click());
  await a.page.waitForFunction(() => /the crew is gone/.test(document.getElementById('crewMsg').textContent), null, { timeout: 15000 });
  assert.equal(await a.page.evaluate(() => document.querySelectorAll('#crewList [data-crew]').length), 0);
  assert.deepEqual(a.errors, []); assert.deepEqual(b.errors, []); await a.ctx.close(); await b.ctx.close();
});

test('a crew: Pass the Puzzle goes round (first pages, then the next builder finishes it); a Crew Quick Game shows on the crew', { skip: skip() }, async () => {
  const mk = () => open('?nosplash=1&welcome=0&chars3d=0', { init: { fn: () => { if (localStorage.getItem('bloppit-world-v1')) return; const builds = {}, log = [];
    for (let i = 0; i < 3; i++) { const k = `m:Model${i}:10`; builds[k] = { n: 10, s: 2, t: 1e12 + i, c: 1, k: 'quick' }; log.push(k); }
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ xp: 30, bonus: 0, builds, log, decor: [], pupName: 3, pupAsked: true, isle: 1, arrived: 1, pick: 'tree' }));
    localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 3, finished: 3, welcome: 1 })); } } });
  const a = await mk(), b = await mk();
  const crews = async (t) => { await t.page.evaluate(() => window.bloppitHome()); await t.page.evaluate(() => document.querySelector('.hm-tile[data-go="crew"]').click()); await t.page.waitForTimeout(1500); };
  await crews(a); await a.page.evaluate(() => document.getElementById('crewMake').click()); await a.page.waitForTimeout(1500);
  const code = await a.page.evaluate(() => document.querySelector('#crewOpen .cc').textContent);
  assert.match(await a.text('#crewOpen'), /Crew Quick Game.*Pass the Puzzle.*Crew Mega Build/s);
  assert.match(await a.text('#crewOpen'), /needs at least two/);
  await crews(b); await b.page.evaluate((c) => { document.getElementById('crewCodeIn').value = c; document.getElementById('crewJoin').click(); }, code);
  await b.page.waitForSelector('[data-crew-join]', { timeout: 15000 }); await b.page.evaluate(() => document.querySelector('[data-crew-join]').click()); await b.page.waitForTimeout(1200);
  await crews(a); await a.page.evaluate((c) => document.querySelector(`[data-crew="${c}"]`).click(), code); await a.page.waitForTimeout(800);
  await a.page.evaluate(() => document.querySelector('[data-crew-ok]').click()); await a.page.waitForTimeout(1500);
  // A starts Pass the Puzzle with a ready-made puzzle and builds the first pages
  // the starter picks the steps in each turn (19 Nov 2026); "Share it evenly" here, so B finishes it in one turn
  assert.equal(await a.page.evaluate(() => document.getElementById('crewPassPer').value), '4');
  // who takes part: every other builder, ticked (21 Nov 2026); with nobody ticked it says so
  assert.equal(await a.page.evaluate(() => document.querySelectorAll('#crewOpen [data-pass-who]:checked').length), 1);
  // the whole Library is offered (Steff, 24 Dec 2026), without special-piece models, and a Library model previews
  const libN = await a.page.evaluate(() => document.querySelectorAll('#crewPassModel optgroup[label^="Library"] option').length); assert.ok(libN >= 50, 'the Library is in the picker (' + libN + ')');
  assert.equal(await a.page.evaluate(() => [...document.querySelectorAll('#crewPassModel option')].some(o => /Moon rocket|Ringed planet/.test(o.textContent))), false, 'no special-piece models');
  { const was = await a.page.evaluate(() => { const m = document.getElementById('crewPassModel'), v = m.value; m.value = [...m.options].find(o => o.textContent === 'Sailboat' || /^l\d+$/.test(o.value)).value; document.querySelector('[data-pz-preview="#crewPassModel"]').click(); return v; });
    await a.page.waitForFunction(() => document.querySelectorAll('.pv-gate .pv-pics img').length === 2, null, { timeout: 15000 });
    if (process.env.PZSHOT) { await a.page.setViewportSize({ width: 390, height: 844 }); await a.page.waitForTimeout(300); await a.page.evaluate(() => document.querySelector('.pv-gate .go-btn').click()); await a.page.evaluate(() => document.getElementById('crewPassModel').scrollIntoView({ block: 'center' })); await a.page.screenshot({ path: process.env.PZSHOT.replace('.png', '-list.png') }); }
    else await a.page.evaluate(() => document.querySelector('.pv-gate .go-btn').click());
    await a.page.evaluate((v) => { document.getElementById('crewPassModel').value = v; }, was); }
  // Preview puzzle (Steff, 24 Dec 2026): the picture and the finished build of the puzzle picked, and nothing else changes
  const pvBefore = await a.page.evaluate(() => [document.getElementById('crewPassModel').value, document.querySelectorAll('#crewOpen [data-pass-who]:checked').length]);
  await a.page.evaluate(() => document.querySelector('[data-pz-preview="#crewPassModel"]').click());
  await a.page.waitForFunction(() => document.querySelectorAll('.pv-gate .pv-pics img').length === 2, null, { timeout: 15000 });
  assert.match(await a.text('.pv-gate .pv-card'), /\d+ bricks · \d+ steps/);
  assert.equal(await a.page.evaluate(() => [...document.querySelectorAll('.pv-gate .pv-pics img')].every(i => i.src.startsWith('data:image/png') && i.src.length > 2000)), true, 'both pictures are drawn');
  if (process.env.PZSHOT) { await a.page.setViewportSize({ width: 390, height: 844 }); await a.page.waitForTimeout(400); await a.page.screenshot({ path: process.env.PZSHOT }); }
  await a.page.evaluate(() => document.querySelector('.pv-gate .go-btn').click());
  assert.equal(await a.page.evaluate(() => document.querySelectorAll('.pv-gate').length), 0);
  assert.deepEqual(await a.page.evaluate(() => [document.getElementById('crewPassModel').value, document.querySelectorAll('#crewOpen [data-pass-who]:checked').length]), pvBefore);
  await a.page.evaluate(() => { document.querySelector('[data-pass-who]').checked = false; document.querySelector('[data-pass-start]').click(); }); await a.page.waitForTimeout(400);
  assert.equal(await a.view(), 'view-mp'); assert.match(await a.text('#crewMsg'), /Pick at least one friend/);
  await a.page.evaluate(() => { document.querySelector('[data-pass-who]').checked = true; });
  await a.page.evaluate(() => { document.getElementById('crewPassPer').value = '0'; document.querySelector('[data-pass-start]').click(); }); await a.page.waitForTimeout(1200);
  assert.equal(await a.view(), 'view-build'); assert.match(await a.text('#status'), /Pass the Puzzle! You build steps 1 to \d+: \d+ steps? to go, then it passes on\./);
  // the bar above the build: whose turn, and the way back; Together stays lit, not Brickyard Cove
  assert.equal(await a.page.evaluate(() => document.getElementById('crewBar').hidden), false);
  assert.match(await a.text('#crewBar'), /Pass the Puzzle: .*Your turn · steps 1 to \d+.*Back to the crew/s);
  assert.equal(await a.page.evaluate(() => document.getElementById('tab-mp').getAttribute('aria-selected')), 'true');
  let sawLeft = false;
  for (let i = 0; i < 80; i++) { await autoPlace(a.page, 1); if (/On to step \d+\. \d+ steps? to go, then it passes on/.test(await a.text('#status'))) sawLeft = true;
    if (await a.page.evaluate(() => document.getElementById('trialDlg').open && /Passed on/.test(document.getElementById('trTitle').textContent))) break; }
  assert.match(await a.text('#trTitle'), /Passed on/); assert.ok(sawLeft, 'the message line counts the steps left');
  // Done goes back to the crew, not the Blitz page
  await a.page.evaluate(() => document.getElementById('trDone').click()); await a.page.waitForTimeout(2500);
  assert.equal(await a.view(), 'view-mp'); assert.match(await a.text('#crewOpen'), /Waiting for .* to build the next steps/);
  // and A can look at it while it's B's turn, without building
  await a.page.evaluate(() => document.querySelector('[data-pass-look]').click()); await a.page.waitForTimeout(2500);
  assert.equal(await a.view(), 'view-build'); assert.match(await a.text('#status'), /steps built\. Next to build:/);
  // just looking is clear from the start: the bar says whose turn, and there's no hand, parts box, Hint or Place one
  assert.match(await a.text('#crewBar'), /Just looking\. It’s .+’s turn to build\./);
  assert.deepEqual(await a.page.evaluate(() => ['#hintBtn', '#autoBtn', '#openBox'].map((q) => document.querySelector(q).offsetParent !== null)), [false, false, false]);
  const n0 = await a.page.evaluate(() => window.bloppitPlacedBoxes ? window.bloppitPlacedBoxes().length : -1);
  await autoPlace(a.page, 1); await a.page.waitForTimeout(800);
  assert.equal(await a.page.evaluate(() => window.bloppitPlacedBoxes ? window.bloppitPlacedBoxes().length : -1), n0, 'just looking: no brick goes in');
  // Back to the crew
  await a.page.evaluate(() => document.getElementById('cbBack').click()); await a.page.waitForTimeout(1500);
  assert.equal(await a.view(), 'view-mp'); assert.match(await a.text('#crewOpen'), /Waiting for .* to build the next steps/);
  assert.equal(await a.page.evaluate(() => document.body.classList.contains('pass-look')), false);
  // B sees it's their turn, builds the rest and finishes it
  await crews(b); await b.page.evaluate((c) => document.querySelector(`[data-crew="${c}"]`).click(), code); await b.page.waitForTimeout(800);
  assert.match(await b.text('#crewOpen'), /Your turn!/);
  await b.page.evaluate(() => document.querySelector('[data-pass-go]').click()); await b.page.waitForTimeout(2500);
  assert.equal(await b.view(), 'view-build'); assert.doesNotMatch(await b.text('#progress'), /^0 of/);
  for (let i = 0; i < 80; i++) { await autoPlace(b.page, 1); if (await b.page.evaluate(() => /Every step complete/.test(document.getElementById('status').textContent))) break; }
  await b.page.waitForTimeout(2500);
  // A: finished together, and the model lands on A's island too
  await crews(a); await a.page.evaluate((c) => document.querySelector(`[data-crew="${c}"]`).click(), code); await a.page.waitForTimeout(800);
  { const built = await a.text('#crewOpen .pass-built');   // the built ones are listed with their details (Steff, 24 Dec 2026)
    assert.match(built, /Built together/); assert.match(built, /\d+ bricks · \d+ steps · finished \S/); assert.match(built, /Crew score: \d+ of \d+ bricks right first time/);
    assert.match(built, /You: steps 1 to \d+ · \d+ of \d+ bricks right first time/); assert.match(built, /It’s on the island of everyone who built it/);
    if (process.env.PZSHOT) { await a.page.setViewportSize({ width: 390, height: 844 }); await a.page.evaluate(() => document.querySelector('#crewOpen .pass-built').scrollIntoView({ block: 'center' })); await a.page.waitForTimeout(300); await a.page.screenshot({ path: process.env.PZSHOT.replace('.png', '-built.png') }); await a.page.setViewportSize({ width: 1280, height: 800 }); }
    await a.page.evaluate(() => document.querySelector('#crewOpen .pass-built [data-pass-look]').click());
    await a.page.waitForFunction(() => /built together by your crew/i.test(document.getElementById('status').textContent), null, { timeout: 30000 });
    assert.match(await a.text('#crewBar'), /Built together by your crew/);
    await crews(a); await a.page.evaluate((c) => document.querySelector(`[data-crew="${c}"]`).click(), code); await a.page.waitForTimeout(800); }
  const wa = JSON.parse(await a.page.evaluate(() => localStorage.getItem('bloppit-world-v1'))); assert.ok(wa.log.some((k) => /^p:/.test(k)), wa.log.join(','));
  // A Crew Quick Game: A makes a Team Build room from the crew; B sees "started a game"
  await a.page.evaluate(() => document.querySelector('[data-crew-live-start]').click()); await a.page.waitForTimeout(800);
  await a.page.evaluate(() => { document.getElementById('mpCreate').click(); }); await a.page.waitForTimeout(2500);
  await crews(b); await b.page.evaluate((c) => document.querySelector(`[data-crew="${c}"]`).click(), code); await b.page.waitForTimeout(800);
  assert.match(await b.text('#crewOpen'), /started a game/);
  // B starts a Pass the Puzzle with a model from the Library: it builds, and its first turn can be placed
  const libName = await b.page.evaluate(() => { const m = document.getElementById('crewPassModel'), o = m.querySelector('optgroup[label^="Library"] option'); m.value = o.value; document.querySelector('[data-pass-start]').click(); return o.textContent; });
  await b.page.waitForFunction(() => { const c = document.getElementById('crewBar'); return !!c && !c.hidden && /Your turn/.test(c.textContent); }, null, { timeout: 30000 });
  assert.match(await b.text('#crewBar'), new RegExp(libName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  await b.page.evaluate(() => window.bloppitPlaceRight()); await b.page.waitForTimeout(600);
  assert.ok((await b.page.evaluate(() => window.bloppitPlacedBoxes().length)) >= 1, 'a Library model builds in Pass the Puzzle');
  assert.deepEqual(a.errors, []); assert.deepEqual(b.errors, []); await a.ctx.close(); await b.ctx.close();
});

test('the Crew Mega Build is a real build: one builder starts it, another carries on where the crew left off, and each sees the other’s bricks (19 Nov 2026)', { skip: skip() }, async () => {
  const mk = () => open('?nosplash=1&welcome=0&chars3d=0', { init: { fn: () => { if (localStorage.getItem('bloppit-world-v1')) return; const builds = {}, log = [];
    for (let i = 0; i < 3; i++) { const k = `m:Model${i}:10`; builds[k] = { n: 10, s: 2, t: 1e12 + i, c: 1, k: 'quick' }; log.push(k); }
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ xp: 30, bonus: 0, builds, log, decor: [], pupName: 3, pupAsked: true, isle: 1, arrived: 1, pick: 'tree' }));
    localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 3, finished: 3, welcome: 1 })); } } });
  const a = await mk(), b = await mk();
  const crews = async (t) => { await t.page.evaluate(() => window.bloppitHome()); await t.page.evaluate(() => document.querySelector('.hm-tile[data-go="crew"]').click()); await t.page.waitForTimeout(1500); };
  await crews(a); await a.page.evaluate(() => document.getElementById('crewNew').click()); await a.page.evaluate(() => document.getElementById('crewMake').click());
  await a.page.waitForFunction(() => /[A-Z0-9]{6}/.test(document.querySelector('#crewOpen .cc')?.textContent || ''), null, { timeout: 15000 });
  const code = await a.page.evaluate(() => document.querySelector('#crewOpen .cc').textContent.trim());
  // the Mega Build card: tiles, not bricks from other games, and a button to build it
  const card = await a.text('#crewOpen'); assert.match(card, /not started yet · \d+ tiles/); assert.doesNotMatch(card, /in any game/);
  const N = +card.match(/not started yet · (\d+) tiles/)[1]; assert.ok(N > 100 && N < 700, 'a big picture: ' + N);
  await crews(b); await b.page.evaluate((c) => { document.getElementById('crewCodeIn').value = c; document.getElementById('crewJoin').click(); }, code);
  await b.page.waitForSelector('[data-crew-join]', { timeout: 15000 }); await b.page.evaluate(() => document.querySelector('[data-crew-join]').click()); await b.page.waitForTimeout(1200);
  await crews(a); await a.page.evaluate((c) => document.querySelector(`[data-crew="${c}"]`).click(), code); await a.page.waitForTimeout(800);
  await a.page.evaluate(() => document.querySelector('[data-crew-ok]').click()); await a.page.waitForTimeout(1500);
  // A starts building: a brick picture of N tiles
  await a.page.evaluate(() => document.querySelector('[data-mega-go]').click()); await a.page.waitForTimeout(2500);
  assert.equal(await a.view(), 'view-build'); assert.match(await a.text('#status'), new RegExp(`Mega Build: 0 of ${N} tiles in`));
  await autoPlace(a.page, 5); await a.page.waitForTimeout(3500);   // saved a moment after the bricks go in
  const placedA = await a.page.evaluate(() => window.bloppitPlacedBoxes().length); assert.equal(placedA, 5);
  assert.match(await a.text('#crewBar'), new RegExp(`Crew Mega Build: .*5 of ${N} tiles in.*Back to the crew`, 's'));
  // B opens it: carries on from the crew's 5 tiles, places 3 more
  await crews(b); await b.page.evaluate((c) => document.querySelector(`[data-crew="${c}"]`).click(), code); await b.page.waitForTimeout(800);
  assert.match(await b.text('#crewOpen'), new RegExp(`5 of ${N} tiles built`)); assert.match(await b.text('#crewOpen'), /Carry on building/);
  await b.page.evaluate(() => document.querySelector('[data-mega-go]').click()); await b.page.waitForTimeout(2500);
  assert.match(await b.text('#status'), new RegExp(`Mega Build: 5 of ${N} tiles in`));
  assert.equal(await b.page.evaluate(() => window.bloppitPlacedBoxes().length), 5, 'the crew’s tiles are already in');
  await autoPlace(b.page, 3); await b.page.waitForTimeout(3500);
  // A, still on their build, places the next tile: B already placed that one, so it counts once, and the save brings
  // B's other two into A's build
  await autoPlace(a.page, 1); await a.page.waitForFunction(() => window.bloppitPlacedBoxes().length >= 8, null, { timeout: 15000 });
  assert.equal(await a.page.evaluate(() => window.bloppitPlacedBoxes().length), 8);
  // the crew page (through Back to the crew): 8 tiles, and each builder's count
  await a.page.evaluate(() => document.getElementById('cbBack').click()); await a.page.waitForTimeout(1800);
  assert.equal(await a.view(), 'view-mp');
  const page = await a.text('#crewOpen'); assert.match(page, new RegExp(`8 of ${N} tiles built`)); assert.match(page, /You’ve put in 5\./);
  assert.match(await a.text('#crewList'), new RegExp(`8 of ${N} tiles`));
  assert.deepEqual(a.errors, []); assert.deepEqual(b.errors, []); await a.ctx.close(); await b.ctx.close();
});

test('the Crew Mega Build: the last tile finishes it for the crew, it goes on the island, and the maker picks the next one (19 Nov 2026)', { skip: skip() }, async () => {
  const a = await open('?nosplash=1&welcome=0&chars3d=0', { init: { fn: () => { if (localStorage.getItem('bloppit-world-v1')) return; const builds = {}, log = [];
    for (let i = 0; i < 3; i++) { const k = `m:Model${i}:10`; builds[k] = { n: 10, s: 2, t: 1e12 + i, c: 1, k: 'quick' }; log.push(k); }
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ xp: 30, bonus: 0, builds, log, decor: [], pupName: 3, pupAsked: true, isle: 1, arrived: 1, pick: 'tree' }));
    localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 3, finished: 3, welcome: 1 })); } } });
  await a.page.evaluate(() => window.bloppitHome()); await a.page.evaluate(() => document.querySelector('.hm-tile[data-go="crew"]').click()); await a.page.waitForTimeout(1500);
  await a.page.evaluate(() => document.getElementById('crewNew').click()); await a.page.evaluate(() => document.getElementById('crewMake').click());
  await a.page.waitForSelector('[data-mega-go]', { timeout: 15000 });
  await a.page.evaluate(() => document.querySelector('[data-mega-go]').click()); await a.page.waitForTimeout(2500);
  // every tile, quickly (a test hook that places the right brick, as a tap would)
  await a.page.evaluate(async () => { for (let i = 0; i < 4000; i++) { if (document.getElementById('trialDlg').open) break; if (!window.bloppitPlaceRight()) await new Promise((r) => setTimeout(r, 60)); } });
  await a.page.waitForFunction(() => document.getElementById('trialDlg').open && /Mega Build finished/.test(document.getElementById('trTitle').textContent), null, { timeout: 30000 });
  const w = JSON.parse(await a.page.evaluate(() => localStorage.getItem('bloppit-world-v1'))); assert.ok(w.log.some((k) => /^p:[A-Z0-9]{6}:m0$/.test(k)), w.log.join(','));
  // Done: back to the crew, finished, and the maker picks the next one
  await a.page.evaluate(() => document.getElementById('trDone').click()); await a.page.waitForTimeout(2500);
  assert.equal(await a.view(), 'view-mp'); const pg = await a.text('#crewOpen');
  assert.match(pg, /Bloppit Harbour: finished!/); assert.match(pg, /Bloppit Harbour is finished!/); assert.match(pg, /Pick the crew’s next Mega Build/); assert.doesNotMatch(pg, /Carry on building/);
  await a.page.evaluate(() => { document.querySelector('.crew-next input[value="5"]').click(); document.querySelector('[data-crew-pz]').click(); }); await a.page.waitForTimeout(2000);
  assert.match(await a.text('#crewOpen'), /Pirate Ship: not started yet/);
  assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('iPhone Duo: the build page fits folded (466 x 678), open (890 x 626) and open upright; folding mid-build keeps the brick in hand (19 Nov 2026)', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&welcome=0&chars3d=0', { viewport: { width: 466, height: 678 }, touch: true, init: { fn: () => { if (localStorage.getItem('bloppit-world-v1')) return;
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ arrived: 1, pupAsked: true, pupName: 2, builds: {}, log: [], decor: [] })); } } });
  await t.page.evaluate(() => { window.bloppitHome(); document.querySelector('[data-go="otter"]').click(); }); await t.page.waitForTimeout(600);
  await t.page.evaluate(() => document.getElementById('qpIsle')?.click()); await t.page.waitForTimeout(600);
  await t.page.evaluate(() => [...document.querySelectorAll('#view-game button')].find((x) => /Heart/.test(x.textContent) && x.offsetParent)?.click()); await t.page.waitForTimeout(800);
  await t.page.evaluate(() => [...document.querySelectorAll('button')].find((x) => /^(Play|Start|Build)/.test(x.textContent.trim()) && x.offsetParent)?.click()); await t.page.waitForTimeout(1500);
  assert.equal(await t.view(), 'view-build'); await autoPlace(t.page, 2);
  await t.page.evaluate(() => window.bloppitHold(0)); await t.page.waitForTimeout(400); const held = await t.page.evaluate(() => JSON.stringify(window.bloppitSel()));
  const fit = () => t.page.evaluate(() => { const st = document.getElementById('buildStage').getBoundingClientRect(), bx = document.getElementById('openBox').getBoundingClientRect(), bk = document.getElementById('bpCard').getBoundingClientRect();
    return { w: Math.round(st.width), h: Math.round(st.height), box: bx.bottom <= innerHeight + 1 && bx.width > 0, scroll: document.documentElement.scrollHeight > innerHeight + 2, side: bk.right <= st.left + 2 }; });
  for (const [w, h, side] of [[466, 678, false], [890, 626, true], [626, 890, false], [466, 678, false]]) {
    await t.page.setViewportSize({ width: w, height: h }); await t.page.waitForTimeout(1200); const f = await fit();
    assert.ok(f.box && !f.scroll, `${w}x${h}: the Parts box on the screen, no scrolling ${JSON.stringify(f)}`);
    assert.ok(f.h >= 300, `${w}x${h}: room to build ${JSON.stringify(f)}`); assert.equal(f.side, side, `${w}x${h}: booklet beside the build only when open and wide`);
    assert.equal(await t.page.evaluate(() => JSON.stringify(window.bloppitSel())), held, 'the brick in hand stays');
  }
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('Link a player: a code works once; tapping Link again with the code that just worked says it worked, not "expired" (15 Nov 2026)', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&welcome=0');
  // another device's player on the server, and a link code for it
  const code = await t.page.evaluate(async () => {
    const post = (b, pid) => fetch('/api/pup', { method: 'POST', headers: { 'content-type': 'application/json', ...(pid ? { 'x-pup': pid } : {}) }, body: JSON.stringify(b) }).then((r) => r.json());
    const c = await post({ action: 'create', data: { world: { arrived: 1, pupName: 2, builds: {}, log: [] } } });
    return (await post({ action: 'transfer' }, c.pup)).code;
  });
  assert.match(code, /^[A-Z0-9]{8}$/);
  const link = async (c) => { await t.page.evaluate((c) => { const d = document.getElementById('grownDlg'); if (!d.open) d.showModal(); document.getElementById('grownClaimIn').value = c; document.getElementById('grownClaimGo').click(); }, c);
    await t.page.waitForFunction(() => { const n = document.getElementById('grownClaimNote'); return !n.hidden && !/Linking the player/.test(n.textContent) && !document.getElementById('grownClaimGo').disabled; }, null, { timeout: 10000 }); return t.text('#grownClaimNote'); };
  const n0 = await t.page.evaluate(() => (JSON.parse(localStorage.getItem('bloppit-players-v1')) || { list: [0] }).list.length);   // nothing saved yet = the one first player
  assert.match(await link(code), /^Linked as Player \d+\./);
  assert.equal(await t.page.evaluate(() => document.getElementById('grownClaimIn').value), '', 'the box is emptied after a link');
  assert.equal(await t.page.evaluate(() => JSON.parse(localStorage.getItem('bloppit-players-v1')).list.length), n0 + 1);
  // the same code again (typed or pasted a second time): no "wasn't found or has expired", and no second player
  const again = await link(code);
  assert.match(again, /the player is linked on this device/); assert.doesNotMatch(again, /expired/);
  assert.equal(await t.page.evaluate(() => JSON.parse(localStorage.getItem('bloppit-players-v1')).list.length), n0 + 1);
  // a code that was never made still says so
  assert.match(await link('ZZZZ2222'), /wasn’t found or has expired/);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('island cards stay on a phone screen: Mystery Island’s long card is all on the screen, close button and Back button too (15 Nov 2026)', { skip: skip() }, async () => {
  const seed = { fn: () => { if (localStorage.getItem('bloppit-world-v1')) return; const k = 'm:Cottage:12';
    localStorage.setItem('bloppit-world-v1', JSON.stringify({ xp: 30, bonus: 0, builds: { [k]: { n: 12, s: 2, t: 1e12, c: 1, k: 'welcome' } }, log: [k], decor: [], pupName: 3, pupAsked: true, isle: 1, arrived: 1 }));
    localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 1, finished: 1, welcome: 1 })); } };
  for (const viewport of [{ width: 393, height: 740 }]) {   // an iPhone in Safari
    const t = await open('?nosplash=1&hour=11#island', { viewport, touch: true, init: seed });
    await t.page.waitForFunction(() => !!document.querySelector('.is3-myst'), null, { timeout: 30000 });
    await t.page.waitForFunction(() => !window.bloppitIsland3().fly, null, { timeout: 20000, polling: 100 });
    await t.page.evaluate(() => document.querySelector('#isWorld .is3-views .v-world').click()); await t.page.waitForTimeout(300);   // the whole map, so the island is in sight
    await t.page.waitForFunction(() => !window.bloppitIsland3().fly, null, { timeout: 20000, polling: 100 }); await t.page.waitForTimeout(300);
    const c = await t.page.evaluate(() => window.bloppitIslandPoint('isle:moonstone')); assert.ok(c, 'Mystery Island is on the map'); await t.page.mouse.click(c.x, c.y);
    await t.page.waitForFunction(() => !document.getElementById('isTip').hidden && /Mystery Island/.test(document.getElementById('isTip').textContent), null, { timeout: 15000, polling: 100 });
    await t.page.waitForFunction(() => !window.bloppitIsland3().fly, null, { timeout: 20000, polling: 100 }); await t.page.waitForTimeout(400);
    const r = await t.page.evaluate(() => { const b = document.getElementById('isTip').getBoundingClientRect(); return { top: b.top, bottom: b.bottom, left: b.left, right: b.right, vh: innerHeight, vw: document.documentElement.clientWidth }; });
    assert.ok(r.top >= 0 && r.left >= 0 && r.right <= r.vw && r.bottom <= r.vh, 'the card is inside the screen: ' + JSON.stringify(r));
    assert.ok(await t.page.evaluate(() => parseFloat(getComputedStyle(document.getElementById('isTip')).maxHeight) <= innerHeight), 'on a shorter screen the card scrolls inside itself');
    if (process.env.SHOT) await t.page.screenshot({ path: `${process.env.SHOT}-${viewport.width}.png` });
    assert.deepEqual(t.errors, []); await t.ctx.close();
  }
});

test('Make a link code when the server copy is gone (deleted on a linked device): the player is saved again and the code is made, no "pup wasn’t found" (15 Nov 2026)', { skip: skip() }, async () => {
  const world = { arrived: 1, pupAsked: true, pupName: 2, builds: { 'm:Cottage:12': { n: 12, s: 2, t: 1e12, c: 1 } }, log: ['m:Cottage:12'], decor: [] };
  const t = await open('?nosplash=1&welcome=0', { init: { fn: (w) => { if (!localStorage.getItem('bloppit-world-v1')) localStorage.setItem('bloppit-world-v1', JSON.stringify(w)); }, arg: world } });
  const post = (b, pid) => t.page.evaluate(([b, pid]) => fetch('/api/pup', { method: 'POST', headers: { 'content-type': 'application/json', ...(pid ? { 'x-pup': pid } : {}) }, body: JSON.stringify(b) }).then(async (r) => ({ status: r.status, ...(await r.json()) })), [b, pid]);
  // this device's player has a server copy…
  const made = await post({ action: 'create', data: { world } });
  await t.page.evaluate((pup) => localStorage.setItem('bloppit-players-v1', JSON.stringify({ cur: 'p1', n: 1, list: [{ id: 'p1', name: 'Steff', age: null, color: '#D62F2A', pup }] })), made.pup);
  await t.page.reload({ waitUntil: 'load' }); await t.page.waitForTimeout(4000);   // the save on opening has gone through
  // …and then it is deleted from another device
  assert.equal((await post({ action: 'delete' }, made.pup)).status, 200);
  const gone = await post({ action: 'transfer' }, made.pup); assert.equal(gone.status, 404); assert.match(gone.error, /player wasn’t found/); assert.doesNotMatch(gone.error, /pup/);
  await t.page.evaluate(() => { document.getElementById('grownDlg').showModal(); document.getElementById('grownXfer').click(); });
  await t.page.waitForFunction(() => !document.getElementById('grownCode').hidden, null, { timeout: 15000 });
  assert.match(await t.text('#grownCode'), /^[A-Z0-9]{8}$/); assert.match(await t.text('#grownXferNote'), /type this within 72 hours/);
  // the code brings the player, with its build, to another device
  const pup2 = await t.page.evaluate(() => JSON.parse(localStorage.getItem('bloppit-players-v1')).list[0].pup); assert.notEqual(pup2, made.pup);
  const k = await post({ action: 'claim', code: await t.text('#grownCode') }); assert.equal(k.pup, pup2); assert.deepEqual(k.data.world.log, ['m:Cottage:12']);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('Remove player takes the player off this device only: the server copy stays for a linked device (Steff, 15 Nov 2026)', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&welcome=0');
  const post = (b, pid) => t.page.evaluate(([b, pid]) => fetch('/api/pup', { method: 'POST', headers: { 'content-type': 'application/json', ...(pid ? { 'x-pup': pid } : {}) }, body: JSON.stringify(b) }).then(async (r) => ({ status: r.status, ...(await r.json()) })), [b, pid]);
  const made = await post({ action: 'create', data: { world: { arrived: 1, pupName: 2, builds: {}, log: ['m:Cottage:12'] } } });
  // a second player on this device, linked to that server copy
  await t.page.evaluate((pup) => localStorage.setItem('bloppit-players-v1', JSON.stringify({ cur: 'p1', n: 2, list: [{ id: 'p1', name: 'Steff', age: null, color: '#D62F2A' }, { id: 'p2', name: 'Blueberry', age: null, color: '#2F7FD0', pup }] })), made.pup);
  await t.page.reload({ waitUntil: 'load' }); await t.page.waitForTimeout(2500);
  await t.page.evaluate(() => document.getElementById('whoBtn').click()); await t.page.waitForSelector('#whoList [data-edit="p2"]', { state: 'attached', timeout: 5000 });
  await t.page.evaluate(() => document.querySelector('#whoList [data-edit="p2"]').click());
  await t.page.evaluate(() => document.getElementById('whoDel').click());
  assert.match(await t.text('#whoDel'), /remove Blueberry and their scores from this device/);
  await t.page.evaluate(() => document.getElementById('whoDel').click());
  await t.page.waitForFunction(() => JSON.parse(localStorage.getItem('bloppit-players-v1')).list.length === 1, null, { timeout: 5000 }); await t.page.waitForTimeout(1500);
  // gone from this device, still on the server: a link code can still be made for it
  const code = await post({ action: 'transfer' }, made.pup); assert.equal(code.status, 200); assert.match(code.code, /^[A-Z0-9]{8}$/);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('Remove player takes everything of theirs off the device, and the only player can be removed: a new Player 1 meets the welcome card (Steff, 16 Nov 2026)', { skip: skip() }, async () => {
  // every key the game keeps per player is in the list Remove player clears (the first player's keys can only be cleared by name)
  const src = readFileSync(new URL('../public/game/index.html', import.meta.url), 'utf8');
  const wipe = src.match(/function playerWipe\(id\)\{\s*const keys=\[([^\]]+)\]/)[1].split(',').map((k) => k.trim());
  const used = [...new Set([...src.matchAll(/pkey\(([A-Z_]+)\)/g)].map((m) => m[1]))];
  assert.ok(used.length >= 15); for (const k of used) assert.ok(wipe.includes(k), `${k} is kept per player but Remove player doesn't clear it`);
  // this device: Steff (the first player, playing) and Blueberry, each with an island, an otter and a Weekly record;
  // and what a player removed before this fix left behind (p3)
  const world = (n) => ({ arrived: 1, pupAsked: true, pupName: n, xp: 30, bonus: 0, builds: { 'm:Cottage:12': { n: 12, s: 2, t: 1e12, c: 1 } }, log: ['m:Cottage:12'], decor: [] });
  const t = await open('?nosplash=1&films=0', { init: { fn: (w) => { if (localStorage.getItem('bloppit-players-v1')) return;
    localStorage.setItem('bloppit-players-v1', JSON.stringify({ cur: 'p1', n: 3, list: [{ id: 'p1', name: 'Steff', age: null, color: '#D62F2A' }, { id: 'p2', name: 'Blueberry', age: null, color: '#2F7FD0' }] }));
    for (const [id, n] of [['', 2], [':p2', 3], [':p3', 4]]) { localStorage.setItem('bloppit-world-v1' + id, JSON.stringify(w[n])); localStorage.setItem('bloppit-weekly-v1' + id, JSON.stringify({ weeks: { '2026-11-09': { l: 0 } } })); localStorage.setItem('bloppit-intro-v1' + id, '{"blitz":1}'); }
    localStorage.setItem('building-blox-name', 'Steff'); localStorage.setItem('bloppit-sound', '0'); }, arg: { 2: world(2), 3: world(3), 4: world(4) } } });
  const remove = async (id, name) => {
    await t.page.evaluate(() => document.getElementById('whoBtn').click()); await t.page.waitForSelector(`#whoList [data-edit="${id}"]`, { state: 'attached', timeout: 5000 });
    await t.page.evaluate((id) => document.querySelector(`#whoList [data-edit="${id}"]`).click(), id);
    assert.equal(await t.page.evaluate(() => document.getElementById('whoDel').hidden), false);
    await t.page.evaluate(() => document.getElementById('whoDel').click());
    assert.match(await t.text('#whoDel'), new RegExp(`remove ${name} and their scores from this device`));
    await t.page.evaluate(() => document.getElementById('whoDel').click()); };
  const keys = () => t.page.evaluate(() => Object.keys(localStorage).sort());
  // Blueberry goes: nothing of hers is left, Steff's things are untouched
  await remove('p2', 'Blueberry');
  await t.page.waitForFunction(() => JSON.parse(localStorage.getItem('bloppit-players-v1')).list.length === 1, null, { timeout: 5000 });
  let k = await keys(); assert.deepEqual(k.filter((x) => x.endsWith(':p2')), []); assert.ok(k.includes('bloppit-world-v1') && k.includes('bloppit-weekly-v1') && k.includes('bloppit-world-v1:p3'));
  await t.page.evaluate(() => document.getElementById('whoDlg').close());
  // Steff is the only player now, and can be removed too
  await Promise.all([t.page.waitForNavigation({ waitUntil: 'load', timeout: 15000 }), remove('p1', 'Steff')]);
  await t.page.waitForFunction(() => /Start here: meet your otter/.test(document.getElementById('hmCont')?.textContent || ''), null, { timeout: 15000 });   // the home page of a first visit
  await t.page.evaluate(() => document.getElementById('hmCont').click()); await t.page.waitForFunction(() => document.getElementById('pupDlg').open, null, { timeout: 10000 });
  assert.match(await t.text('#pupTitle'), /Meet your otter/);
  const pl = await t.page.evaluate(() => JSON.parse(localStorage.getItem('bloppit-players-v1')));
  assert.equal(pl.cur, 'p1'); assert.equal(pl.n, 1); assert.equal(pl.list.length, 1); assert.equal(pl.list[0].name, 'Player 1'); assert.equal(pl.list[0].pup, undefined);
  assert.equal(await t.text('#whoName'), 'Player 1');
  k = await keys(); assert.deepEqual(k.filter((x) => /:p\d+$/.test(x)), [], 'what earlier players left behind is gone');
  const w = await t.page.evaluate(() => JSON.parse(localStorage.getItem('bloppit-world-v1') || 'null')); assert.ok(!w || (!w.arrived && !(w.log || []).length), 'the new player has no island yet');
  assert.equal(await t.page.evaluate(() => localStorage.getItem('bloppit-weekly-v1')), null); assert.equal(await t.page.evaluate(() => localStorage.getItem('building-blox-name')), null);
  assert.equal(await t.page.evaluate(() => localStorage.getItem('bloppit-sound')), '0', 'the device keeps its sound setting');
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('a linked player arrives with its own progress and otter only, under a name not already used: nothing of the player who was playing (15 Nov 2026)', { skip: skip() }, async () => {
  // this device: one player called "Player 2" (the first was removed), otter Bubbles (name 3), one build
  const mine = { arrived: 1, pupAsked: true, pupName: 3, pupAt: 2e12, xp: 30, bonus: 0, builds: { 'm:Cottage:12': { n: 12, s: 2, t: 1e12, c: 1 } }, log: ['m:Cottage:12'], decor: ['flag'] };
  const t = await open('?nosplash=1&welcome=0', { init: { fn: (w) => { if (localStorage.getItem('bloppit-players-v1')) return;
    localStorage.setItem('bloppit-players-v1', JSON.stringify({ cur: 'p2', n: 2, list: [{ id: 'p2', name: 'Player 2', age: null, color: '#2F7FD0' }] })); localStorage.setItem('bloppit-world-v1:p2', JSON.stringify(w)); }, arg: mine } });
  // the other device's player: otter Finn (name 5), a different build
  const theirs = { arrived: 1, pupAsked: true, pupName: 5, pupAt: 1e12, xp: 50, bonus: 0, builds: { 'm:Red Boat:20': { n: 20, s: 3, t: 1e12, c: 1 } }, log: ['m:Red Boat:20'], decor: [] };
  const code = await t.page.evaluate(async (world) => { const post = (b, pid) => fetch('/api/pup', { method: 'POST', headers: { 'content-type': 'application/json', ...(pid ? { 'x-pup': pid } : {}) }, body: JSON.stringify(b) }).then((r) => r.json());
    const c = await post({ action: 'create', data: { world } }); return (await post({ action: 'transfer' }, c.pup)).code; }, theirs);
  await t.page.evaluate((c) => { document.getElementById('grownDlg').showModal(); document.getElementById('grownClaimIn').value = c; document.getElementById('grownClaimGo').click(); }, code);
  await t.page.waitForFunction(() => /^Linked as Player 3\./.test(document.getElementById('grownClaimNote').textContent), null, { timeout: 10000 });
  const got = await t.page.evaluate(() => { const P = JSON.parse(localStorage.getItem('bloppit-players-v1')), n = P.list[1]; return { names: P.list.map((p) => p.name), world: JSON.parse(localStorage.getItem('bloppit-world-v1:' + n.id)), mine: JSON.parse(localStorage.getItem('bloppit-world-v1:p2')) }; });
  assert.deepEqual(got.names, ['Player 2', 'Player 3'], 'no second "Player 2"');
  assert.deepEqual(Object.keys(got.world.builds), ['m:Red Boat:20'], 'only its own build'); assert.equal(got.world.pupName, 5, 'its own otter name'); assert.deepEqual(got.world.decor, []);
  assert.deepEqual(Object.keys(got.mine.builds), ['m:Cottage:12']); assert.equal(got.mine.pupName, 3);   // and the player who was playing is untouched
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('How Blitz works: offered before a player’s first race against Swoop, then never in the way again; a button on the Blitz page brings it back; no Skip button over the build (15 Nov 2026)', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&welcome=0&intros=1');
  await t.page.evaluate(() => { document.querySelector('[data-go="cpu"]').click(); document.getElementById('qpIsle')?.click(); }); await t.page.waitForTimeout(400);
  await t.page.evaluate(() => { document.getElementById('bzEasy').click(); document.getElementById('bzName').value = 'Tester'; document.getElementById('bzCpuGo').click(); });
  await t.page.waitForFunction(() => document.getElementById('introDlg').open, null, { timeout: 5000 });
  assert.equal(await t.text('#inT'), 'How Blitz works'); assert.equal(await t.page.evaluate(() => document.querySelectorAll('#inSteps li').length), 4);
  assert.match(await t.text('#inSteps'), /Take turns.*Place 1, 2 or 3 bricks.*Your clock only runs on your turn.*a hint adds 2.*Shortest time wins/);
  assert.match(await t.text('#inGo'), /Start the race/); assert.equal(await t.page.evaluate(() => !!window.bloppitRaceFF()), false, 'the race has not started behind the guide');
  await t.page.evaluate(() => document.getElementById('inGo').click());
  await t.page.waitForSelector('#buildStage .go-gate .go-btn', { timeout: 20000 });   // the race it was started for
  await t.page.evaluate(() => document.querySelector('#buildStage .go-btn').click()); await t.page.waitForTimeout(4200);
  // play your bricks; once they are in and Swoop is finishing, the banner over the build has no Skip button
  let done = false;
  for (let i = 0; i < 400 && !done; i++) {
    if (await t.page.evaluate(() => /Finished/.test(document.getElementById('mpTurn').textContent))) break;
    if (await t.page.evaluate(() => !!document.querySelector('#buildStage .turn-gate .go-btn'))) { await t.page.evaluate(() => document.querySelector('#buildStage .turn-gate .go-btn').click()); await t.page.waitForTimeout(200); continue; }
    const f = await t.page.evaluate(() => window.bloppitRaceFF());
    if (f && f.n >= f.quota && f.turn === 1) { done = true; assert.match(await t.text('#turnBanner'), /Swoop’s turn/); assert.equal(await t.page.evaluate(() => !!document.querySelector('#turnBanner button')), false, 'nothing to tap over the build while Swoop finishes'); break; }
    if (await t.page.evaluate(() => !document.getElementById('turnBanner').hidden && /Your turn/.test(document.getElementById('turnBanner').textContent) && !document.querySelector('#buildStage .go-gate'))) { await t.page.evaluate(() => window.bloppitPlaceRight()); await t.page.waitForTimeout(200); continue; }
    await t.page.waitForTimeout(150);
  }
  assert.ok(done, 'saw Swoop finishing after your bricks were in');
  // a second race: straight in, no guide
  await t.page.evaluate(() => { document.getElementById('mpLeave')?.click(); }); await t.page.waitForTimeout(300);
  await t.page.goto(BASE + '?nosplash=1&welcome=0&intros=1&lite3d=1&films=0', { waitUntil: 'load' }); await t.page.waitForTimeout(2500);
  await t.page.evaluate(() => { document.querySelector('[data-go="cpu"]').click(); document.getElementById('qpIsle')?.click(); }); await t.page.waitForTimeout(400);
  await t.page.evaluate(() => { document.getElementById('bzName').value = 'Tester'; document.getElementById('bzCpuGo').click(); });
  await t.page.waitForSelector('#buildStage .go-gate .go-btn', { timeout: 20000 }); assert.equal(await t.page.evaluate(() => document.getElementById('introDlg').open), false);
  await t.page.evaluate(() => document.getElementById('mpLeave')?.click()); await t.page.waitForTimeout(300);
  // and it can be read again from the Blitz page
  await t.page.goto(BASE + '?nosplash=1&welcome=0&intros=1&lite3d=1&films=0', { waitUntil: 'load' }); await t.page.waitForTimeout(2500);
  await t.page.evaluate(() => { document.querySelector('[data-go="cpu"]').click(); document.getElementById('qpIsle')?.click(); }); await t.page.waitForTimeout(400);
  await t.page.evaluate(() => document.getElementById('bzHow').click()); await t.page.waitForTimeout(200);
  assert.equal(await t.page.evaluate(() => document.getElementById('introDlg').open), true); assert.equal(await t.text('#inGo'), 'Got it');
  await t.page.evaluate(() => document.getElementById('inGo').click()); await t.page.waitForTimeout(300);
  assert.equal(await t.page.evaluate(() => !!window.bloppitRaceFF()), false, 'reading it again starts nothing');
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('How mirror puzzles work: before Pippa’s first brick of a player’s first mirror puzzle; then Pippa says “Watch me”, Bloppit says “Copy Pippa” (10 Dec 2026), and her bricks to copy glow on the table (15 Nov 2026)', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&welcome=0&intros=1');
  await t.page.evaluate(() => window.bloppitLevel('sea', 1));
  await t.page.waitForFunction(() => document.getElementById('introDlg').open, null, { timeout: 8000 });
  assert.equal(await t.text('#inT'), 'How mirror puzzles work'); assert.match(await t.text('#inSteps'), /Pippa goes first.*Then you copy her.*Flipped, like a mirror.*glowing bricks/);
  await t.page.waitForTimeout(1500); assert.equal(await t.page.evaluate(() => window.bloppitMirror().cur), 0, 'Pippa waits while the guide is open');
  await t.page.evaluate(() => document.getElementById('inGo').click());
  await t.page.waitForFunction(() => /Watch me/.test(document.getElementById('status').textContent), null, { timeout: 5000 });
  await t.page.waitForFunction(() => { const m = window.bloppitMirror(); return m.steps[m.cur] === 'K'; }, null, { timeout: 30000 });
  await t.page.waitForFunction(() => /Bloppit: “Copy Pippa! Do what she just did, on your side of the mirror line/.test(document.getElementById('status').textContent), null, { timeout: 5000 });
  const g0 = await t.page.evaluate(() => window.bloppitMirrorGlow()); assert.ok(g0 > 0, 'her bricks to copy glow on the table');
  // copy them all: the glow goes brick by brick, and she builds again
  for (let i = 0; i < 12 && await t.page.evaluate(() => { const m = window.bloppitMirror(); return m.steps[m.cur] === 'K'; }); i++) { const before = await t.page.evaluate(() => window.bloppitMirrorGlow());
    await t.page.evaluate(() => window.bloppitPlaceRight()); await t.page.waitForTimeout(900);
    if (await t.page.evaluate(() => { const m = window.bloppitMirror(); return m.steps[m.cur] === 'K'; })) assert.equal(await t.page.evaluate(() => window.bloppitMirrorGlow()), before - 1); }
  // the next mirror puzzle starts without the guide; Pippa's page has the way back to it
  await t.page.evaluate(() => window.bloppitLevel('sea', 0)); await t.page.waitForTimeout(1500);
  assert.equal(await t.page.evaluate(() => document.getElementById('introDlg').open), false);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('a link code takes the player’s name and a typed otter name to the other device; the server keeps them with the code only (15 Nov 2026)', { skip: skip() }, async () => {
  // the first device: Steff, whose otter was named Blueberry by typing
  const world = { arrived: 1, pupAsked: true, pupName: -1, pupText: 'Blueberry', pupAt: 1e12, xp: 20, bonus: 0, builds: { 'm:Cottage:12': { n: 12, s: 2, t: 1e12, c: 1 } }, log: ['m:Cottage:12'], decor: [] };
  const a = await open('?nosplash=1&welcome=0', { init: { fn: (w) => { if (localStorage.getItem('bloppit-players-v1')) return;
    localStorage.setItem('bloppit-players-v1', JSON.stringify({ cur: 'p1', n: 1, list: [{ id: 'p1', name: 'Steff', age: null, color: '#D62F2A' }] })); localStorage.setItem('bloppit-world-v1', JSON.stringify(w)); }, arg: world } });
  await a.page.evaluate(() => { document.getElementById('grownDlg').showModal(); document.getElementById('grownXfer').click(); });
  await a.page.waitForFunction(() => !document.getElementById('grownCode').hidden, null, { timeout: 15000 });
  const code = await a.text('#grownCode'); assert.match(code, /^[A-Z0-9]{8}$/);
  const pup = await a.page.evaluate(() => JSON.parse(localStorage.getItem('bloppit-players-v1')).list[0].pup);
  // the player's own record on the server has no name in it
  const rec = await a.page.evaluate((pid) => fetch('/api/pup', { headers: { 'x-pup': pid } }).then((r) => r.text()), pup); assert.doesNotMatch(rec, /Steff|Blueberry/);
  await a.ctx.close();
  // the second device already has a "Player 2" with an otter from the list (Bubbles)
  const b = await open('?nosplash=1&welcome=0', { init: { fn: () => { if (localStorage.getItem('bloppit-players-v1')) return;
    localStorage.setItem('bloppit-players-v1', JSON.stringify({ cur: 'p2', n: 2, list: [{ id: 'p2', name: 'Player 2', age: null, color: '#2F7FD0' }] }));
    localStorage.setItem('bloppit-world-v1:p2', JSON.stringify({ arrived: 1, pupAsked: true, pupName: 3, pupAt: 2e12, xp: 30, bonus: 0, builds: {}, log: [], decor: [] })); } } });
  await b.page.evaluate((c) => { document.getElementById('grownDlg').showModal(); document.getElementById('grownClaimIn').value = c; document.getElementById('grownClaimGo').click(); }, code);
  await b.page.waitForFunction(() => /^Linked/.test(document.getElementById('grownClaimNote').textContent), null, { timeout: 10000 });
  assert.match(await b.text('#grownClaimNote'), /^Linked: Steff now plays on this device too/);
  const got = await b.page.evaluate(() => { const P = JSON.parse(localStorage.getItem('bloppit-players-v1')), n = P.list[1], w = JSON.parse(localStorage.getItem('bloppit-world-v1:' + n.id)); return { names: P.list.map((p) => p.name), otter: w.pupText, builds: Object.keys(w.builds), other: JSON.parse(localStorage.getItem('bloppit-world-v1:p2')).pupName }; });
  assert.deepEqual(got, { names: ['Player 2', 'Steff'], otter: 'Blueberry', builds: ['m:Cottage:12'], other: 3 });
  // used once: the code and the names it carried are gone from the server
  const again = await b.page.evaluate((c) => fetch('/api/pup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'claim', code: c }) }).then(async (r) => ({ status: r.status, text: await r.text() })), code);
  assert.equal(again.status, 404); assert.doesNotMatch(again.text, /Steff|Blueberry/);
  assert.deepEqual(b.errors, []); await b.ctx.close();
});

test('races against Swoop have an even number of bricks, half each, and the first races give at least two turns each; a puzzle shared with a friend is not changed (Steff, 15 Nov 2026)', { skip: skip() }, async () => {
  const t = await open('?nosplash=1&welcome=0');
  const c = await t.page.evaluate(() => window.bloppitLevels.blitz.map((p) => ({ name: p.name, plain: window.bloppitLevels.count({ ...p }), race: window.bloppitLevels.count({ ...p, even: true }) })));
  assert.deepEqual(c.filter((x) => x.race % 2).map((x) => x.name), [], 'every race is an even number of bricks');
  assert.deepEqual(c.filter((x) => x.race !== x.plain + x.plain % 2).map((x) => x.name), [], 'evening up adds one brick to an odd puzzle and nothing to an even one');
  assert.ok(c.slice(0, 7).every((x) => x.race >= 10), 'the Warm-up races: 5 bricks each or more, so at least two turns: ' + JSON.stringify(c.slice(0, 7)));
  assert.equal(c[0].name, 'Wizard hat'); assert.equal(c[19].race, 40);
  for (let i = 1; i < 7; i++) assert.ok(c[i].race >= c[i - 1].race, 'the Warm-up races grow: ' + c[i].name);
  // race 2 (the Astronaut, 9 bricks as a puzzle) is 10 bricks against Swoop: 5 each, nothing left over
  await t.page.evaluate(() => { document.querySelector('[data-go="cpu"]').click(); document.getElementById('qpIsle')?.click(); }); await t.page.waitForTimeout(400);
  await t.page.evaluate(() => { const s = document.getElementById('bzModel'); s.value = 'p1'; s.dispatchEvent(new Event('change')); document.getElementById('bzEasy').click(); document.getElementById('bzName').value = 'Tester'; });
  assert.match(await t.text('#bzPzInfo'), /10 bricks/);
  await t.page.evaluate(() => document.getElementById('bzCpuGo').click());
  await t.page.waitForSelector('#buildStage .go-gate .go-btn', { timeout: 20000 });
  assert.deepEqual(await t.page.evaluate(() => { const f = window.bloppitRaceFF(); return [f.nBricks, f.quota, f.even]; }), [10, 5, true]);
  // the same puzzle in a live room with a friend is the puzzle as it always was (an older app builds the same bricks)
  await t.page.evaluate(() => document.querySelector('#mpBar .ghost, #mpLeave')?.click()); await t.page.waitForTimeout(300);
  await t.page.goto(BASE + '?nosplash=1&welcome=0&intros=0&lite3d=1&films=0', { waitUntil: 'load' }); await t.page.waitForTimeout(2500);
  const shared = await t.page.evaluate(async () => { let sent = null; const f = window.fetch; window.fetch = (u, o) => { if (String(u).includes('/api/room') && o && o.body) { const b = JSON.parse(o.body); if (b.action === 'create') sent = { n: b.nBricks, even: !!b.model.S.even }; } return f(u, o); };
    document.querySelector('[data-go="cpu"]').click(); document.getElementById('qpIsle')?.click(); await new Promise((r) => setTimeout(r, 400));
    const s = document.getElementById('bzModel'); s.value = 'p1'; s.dispatchEvent(new Event('change')); document.getElementById('bzName').value = 'Tester'; document.getElementById('bzMake').click();
    for (let i = 0; i < 50 && !sent; i++) await new Promise((r) => setTimeout(r, 100)); return sent; });
  assert.deepEqual(shared, { n: 9, even: false });
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('the turn row never lies over the build: “Your turn!” and “Swoop’s turn” sit in a row of their own under the build, on a phone and on a wide screen, and never widen the page (Steff, 15 Nov 2026)', { skip: skip() }, async () => {
  for (const viewport of [{ width: 393, height: 740 }, { width: 1280, height: 800 }]) {
    const t = await open('?nosplash=1&welcome=0', { viewport, touch: viewport.width < 500 });
    await t.page.evaluate(() => { document.querySelector('[data-go="cpu"]').click(); document.getElementById('qpIsle')?.click(); }); await t.page.waitForTimeout(400);
    await t.page.evaluate(() => { document.getElementById('bzEasy').click(); document.getElementById('bzName').value = 'Tester'; document.getElementById('bzCpuGo').click(); });
    await t.page.waitForSelector('#buildStage .go-gate .go-btn', { timeout: 20000 });
    await t.page.evaluate(() => document.querySelector('#buildStage .go-btn').click()); await t.page.waitForTimeout(4200);
    const look = () => t.page.evaluate(() => { const b = document.getElementById('turnBanner').getBoundingClientRect(), s = document.getElementById('buildStage').getBoundingClientRect(), st = document.getElementById('status');
      return { text: document.getElementById('turnBanner').textContent, over: b.bottom > s.top + 1 && b.top < s.bottom - 1 && b.right > s.left && b.left < s.right, inside: !!document.querySelector('#buildStage #turnBanner'), below: b.top >= s.bottom - 1,
        wide: document.documentElement.scrollWidth > innerWidth + 1, w: Math.round(b.width), status: !!st.offsetParent, done: !!document.querySelector('#turnBanner #tbDone') }; });
    await t.page.waitForFunction(() => /Your turn/.test(document.getElementById('turnBanner').textContent) && !document.getElementById('turnBanner').hidden, null, { timeout: 10000 });
    const mine = await look(); assert.deepEqual([mine.over, mine.inside, mine.below, mine.wide], [false, false, true, false], 'your turn: ' + JSON.stringify(mine));
    await t.page.evaluate(() => window.bloppitPlaceRight()); await t.page.waitForTimeout(500);
    assert.equal((await look()).done, true, 'Done is in the row once a brick is in');
    await t.page.evaluate(() => document.getElementById('tbDone').click());
    await t.page.waitForFunction(() => /Swoop’s turn/.test(document.getElementById('turnBanner').textContent), null, { timeout: 10000 }); await t.page.waitForTimeout(300);
    const his = await look(); assert.deepEqual([his.over, his.inside, his.below, his.wide], [false, false, true, false], 'Swoop’s turn: ' + JSON.stringify(his));
    if (viewport.width < 500) assert.equal(his.status, false, 'on a phone no message lies over the build while Swoop builds');
    assert.deepEqual(t.errors, []); await t.ctx.close();
  }
});

test('What you’re building: a Trail level opens with the picture and the finished build, then Let’s build, once (Steff, 11 Dec 2026)', { skip: skip() }, async () => {
  const seed = () => { if (localStorage.getItem('bloppit-world-v1')) return; localStorage.setItem('bloppit-world-v1', JSON.stringify({ arrived: 1, pupAsked: true, pupName: 2, builds: {}, log: [], decor: [], films: ['arrival'] })); localStorage.setItem('bloppit-ev-v1', JSON.stringify({ started: 4, finished: 4, welcome: 1 })); };
  const t = await open('?nosplash=1&welcome=0&preview=1', { viewport: { width: 390, height: 844 }, touch: true, init: { fn: seed } });
  await t.page.evaluate(() => document.getElementById('tab-game').click()); await t.page.waitForTimeout(1200);
  await t.page.evaluate(() => [...document.querySelectorAll('.ch-play')].find((x) => !x.hidden && x.offsetParent).click());
  await t.page.waitForFunction(() => document.querySelector('.pv-gate .pv-pics'), null, { timeout: 15000 });
  const card = await t.page.evaluate(() => ({ title: document.querySelector('.pv-card b').textContent, imgs: [...document.querySelectorAll('.pv-pics img')].map((i) => i.naturalWidth > 0 && i.src.startsWith('data:image/png')) }));
  assert.match(card.title, /Let’s build Heart!/); assert.deepEqual(card.imgs, [true, true]);
  await t.page.locator('.pv-gate .go-btn').click();
  await t.page.waitForFunction(() => !document.querySelector('.pv-gate'), null, { timeout: 5000 });
  // once only: going to the parts box and back doesn't show it again
  await t.page.evaluate(() => { window.bloppitPlaceRight(); }); await t.page.waitForTimeout(300);
  assert.equal(await t.page.evaluate(() => !!document.querySelector('.pv-gate')), false);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('Preview puzzle beside the Team Build and Race a Friend pickers: the picture and the finished build, and the pick stays (Steff, 24 Dec 2026)', async () => {
  const t = await open('?nosplash=1&welcome=0', { init: { fn: () => localStorage.setItem('bloppit-world-v1', JSON.stringify({ arrived: 1, pupAsked: true, pupName: 2, builds: {}, log: [], decor: [] })) } });
  for (const [id, go] of [['bzModel', () => { window.bloppitHome(); document.querySelector('.hm-tile[data-go="mp"]').click(); document.querySelector('[data-go-race]').click(); }],
    ['mpModel', () => { window.bloppitHome(); document.querySelector('.hm-tile[data-go="mp"]').click(); document.querySelector('.hm-tile[data-sub="start"]').click(); }]]) {
    await t.page.evaluate(go); await t.page.waitForTimeout(1200);
    const pick = await t.page.evaluate((id) => { const m = document.getElementById(id); m.value = m.querySelector('optgroup option').value; m.dispatchEvent(new Event('change')); return m.value; }, id);
    assert.equal(await t.page.evaluate((id) => !!document.querySelector(`[data-pz-preview="#${id}"]`).offsetParent, id), true, id + ': the button shows');
    await t.page.evaluate((id) => document.querySelector(`[data-pz-preview="#${id}"]`).click(), id);
    await t.page.waitForFunction(() => document.querySelectorAll('.pv-gate .pv-pics img').length === 2, null, { timeout: 15000 });
    assert.match(await t.text('.pv-gate .pv-card'), /\d+ bricks · \d+ steps/);
    await t.page.evaluate(() => document.querySelector('.pv-gate .go-btn').click());
    assert.equal(await t.page.evaluate((id) => document.getElementById(id).value, id), pick, id + ': the pick stays');
    assert.equal(await t.page.evaluate(() => document.querySelectorAll('.pv-gate').length), 0);
  }
  assert.deepEqual(t.errors, []);
});

test('Bloppitmania: the home tile opens the coming-soon card, and the dev login lists the builds from the server and plays one as a preview', async () => {
  const builds = [{ week: '2027-03-01', name: 'Mania test build', who: 'Bloppit', style: 'Plain build', bg: '#BFE3F5', ws: { maxColors: 6 }, rows: ['..RR..', '.RRRR.', 'YYYYYY', 'YYUUYY', 'YYYYYY'], cols: { R: '#C91A09', Y: '#F2CD37', U: '#0055BF' } }];
  const up = await fetch(`http://localhost:${PORT}/api/mania`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-admin': 'k' }, body: JSON.stringify({ action: 'builds-put', builds }) });
  assert.equal(up.status, 200);
  const t = await open('?nosplash=1&welcome=0', { init: { fn: () => localStorage.setItem('bloppit-world-v1', JSON.stringify({ arrived: 1, pupAsked: true, pupName: 2, builds: {}, log: [], decor: [] })) } });
  await t.page.evaluate(() => document.getElementById('hmMania').click());
  await t.page.waitForFunction(() => document.getElementById('maniaDlg').open);
  assert.match(await t.text('#maniaDlg'), /Coming soon[\s\S]*Bloppitmania 2027[\s\S]*free online brick-building competition/i);
  assert.ok(!/Mania test build/.test(await t.page.content()), 'no build is on the page before the login');
  await t.page.evaluate(() => document.getElementById('maniaDevGo').click());
  await t.page.waitForFunction(() => document.getElementById('gateDlg').open);   // the grown-ups gate, on the website too
  const n = await t.page.evaluate(() => { const N = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
    let k = 0; for (const w of document.getElementById('gateNum').textContent.replace(/-/g, ' ').split(/\s+/)) { if (w === 'hundred') k *= 100; else if (w !== 'and') k += N[w]; } return k; });
  await t.page.fill('#gateIn', String(n)); await t.page.evaluate(() => document.getElementById('gateGo').click());
  await t.page.waitForFunction(() => !document.getElementById('maniaDev').hidden);
  await t.page.fill('#maniaKeyIn', 'wrong'); await t.page.evaluate(() => document.getElementById('maniaLogin').click());
  await t.page.waitForFunction(() => /isn’t right/.test(document.getElementById('maniaFb').textContent));
  await t.page.fill('#maniaKeyIn', 'k'); await t.page.evaluate(() => document.getElementById('maniaLogin').click());
  await t.page.waitForSelector('#maniaList .mb');
  assert.match(await t.text('#maniaList'), /Mania test build/);
  await t.page.evaluate(() => document.querySelector('#maniaList .mb').click());
  await t.page.waitForFunction(() => /of \d+ placed/i.test(document.body.innerText), null, { timeout: 30000 });
  assert.match(await t.text('#pvBar'), /Bloppitmania preview.*Mania test build.*Nothing is saved/);
  assert.equal(await t.page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('bloppit-world-v1')).builds).length), 0);
});

test('Bloppitmania arena and Bloppitopia: Sail goes to the island map, where the arena is an island whose label sails back, and Back returns to the map', { skip: skip(), timeout: 240000 }, async () => {
  const t = await open('?nosplash=1&welcome=0', { init: { fn: () => localStorage.setItem('bloppit-world-v1', JSON.stringify({ arrived: 1, pupAsked: true, pupName: 2, builds: {}, log: [], decor: [] })) } });
  await t.page.waitForFunction(() => !!window.bloppitMania && !!window.bloppitArena);
  const rows = ['RRRRRR', 'RBBBBR', 'RBYYBR', 'RBYYBR', 'RBBBBR', 'RRRRRR'], cols = { R: '#D62F2A', B: '#0369BD', Y: '#F4BC22' };
  await t.page.evaluate(b => window.bloppitMania.load(b), [0, 1, 2].map(i => ({ week: '2027-03-' + String(1 + i * 7).padStart(2, '0'), name: 'Sail test ' + i, who: 'Bloppit', style: 'Plain build', stage: 'regional', bg: '#9BD3F0', ws: { maxColors: 4 }, rows, cols })));
  await t.page.evaluate(() => window.bloppitArena.open()); await t.page.waitForFunction(() => { const s = window.bloppitArena.state(); return s.on && s.world && s.boat; }, null, { timeout: 60000 });
  await t.page.evaluate(() => window.bloppitArena.fly(5, 0)); await t.page.waitForFunction(() => !document.getElementById('arSail').hidden);
  // connected again: Sail goes to Bloppitopia's map, where the arena is an island whose label sails back
  await t.page.evaluate(() => document.getElementById('arSail').click());
  await t.page.waitForFunction(() => !window.bloppitArena.state().on && document.getElementById('view-island').offsetParent, null, { timeout: 20000 });
  await t.page.waitForFunction(() => [...document.querySelectorAll('.is3-label.is3-act')].some(b => /Bloppitmania[\s\S]*Sail to the arena/.test(b.textContent)), null, { timeout: 60000 });
  await t.page.evaluate(() => [...document.querySelectorAll('.is3-label.is3-act')].find(b => /Bloppitmania/.test(b.textContent)).click());
  await t.page.waitForFunction(() => window.bloppitArena.state().on, null, { timeout: 30000 });
  await t.page.evaluate(() => document.getElementById('arBack').click()); assert.equal(await t.view(), 'view-island', 'Back from the arena returns to the map it was sailed from'); assert.ok(!(await t.page.evaluate(() => document.getElementById('maniaDlg').open)));
  await t.page.evaluate(() => [...document.querySelectorAll('.is3-label.is3-act')].find(b => /Bloppitmania/.test(b.textContent)).click()); await t.page.waitForFunction(() => window.bloppitArena.state().on, null, { timeout: 30000 });
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('Bloppitmania arena: it opens from the dev list, shows the stage, the row and the views, a tap opens a card, Play starts a preview, and nothing is kept', { timeout: 180000 }, async () => {
  const t = await open('?nosplash=1&welcome=0', { init: { fn: () => localStorage.setItem('bloppit-world-v1', JSON.stringify({ arrived: 1, pupAsked: true, pupName: 2, builds: {}, log: [], decor: [] })) } });
  await t.page.waitForFunction(() => !!window.bloppitMania && !!window.bloppitArena);
  const rows = ['RRRRRR', 'RBBBBR', 'RBYYBR', 'RBYYBR', 'RBBBBR', 'RRRRRR'], cols = { R: '#D62F2A', B: '#0369BD', Y: '#F4BC22' };
  const mk = (week, name, style, riddle) => ({ week, name, who: 'Bloppit', style, stage: 'regional', bg: '#9BD3F0', ws: { maxColors: 4 }, rows, cols, ...(riddle ? { riddle } : {}) });
  const keys = () => t.page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map(k => [k, k === 'bloppit-island-v1' ? 'picture' : localStorage.getItem(k).length])));   // the home page's picture of the island is drawn again once the dev login puts the arena on the map, so its size may change: it is a picture, not a record
  const before = await keys();
  assert.equal(await t.page.evaluate(() => window.bloppitArena.open()), false, 'no arena without builds from the server');
  await t.page.evaluate(b => { window.bloppitMania.load(b); window.bloppitMania.open(); window.bloppitMania.list(); }, [mk('2027-03-01', 'Arena test one', 'Plain build'), mk('2027-03-08', 'Arena test two', 'Plain build', 'It is red all round'), mk('2027-03-15', 'Arena test three', 'Plain build')]);
  await t.page.waitForSelector('#maniaArena');
  await t.page.evaluate(() => document.getElementById('maniaArena').click());
  await t.page.waitForFunction(() => { const s = window.bloppitArena.state(); return s.on && s.picks >= 4 && s.meshes > 200; }, null, { timeout: 60000 });   // the stage and three plinths can be tapped
  assert.ok(!(await t.page.evaluate(() => document.getElementById('maniaDlg').open)), 'the list card closed');
  assert.match(await t.text('#arena'), /Week 1 of 6 · Bloppit’s week[\s\S]*nothing is saved[\s\S]*Scoreboard[\s\S]*The arena[\s\S]*Play/);
  // the canvas really draws: not one flat colour
  const varied = await t.page.evaluate(() => { const c = document.querySelector('.arena-canvas'), r = window.bloppitArena; return new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(() => { const k = document.createElement('canvas'); k.width = 64; k.height = 36; const g = k.getContext('2d'); g.drawImage(c, 0, 0, 64, 36); const d = g.getImageData(0, 0, 64, 36).data, set = new Set(); for (let i = 0; i < d.length; i += 4) set.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4)); ok(set.size); }))); });
  assert.ok(varied > 12, `the arena is drawn (${varied} colours)`);
  // the views
  await t.page.evaluate(() => document.getElementById('arNext').click()); assert.match(await t.text('#arView'), /The stage/);
  await t.page.evaluate(() => document.getElementById('arScore').click()); assert.match(await t.text('#arView'), /The scoreboard/);
  // next week's crate: a riddle, an opening day, and no picture or name of the build
  await t.page.evaluate(() => window.bloppitArena.tip(1));
  let tip = await t.text('#arTip'); assert.match(tip, /Week 2 · Tiny[\s\S]*Next week’s build[\s\S]*It is red all round[\s\S]*Opens Monday, March 8|Opens Monday 8 March|Opens /); assert.ok(!/Arena test two/.test(tip), 'a crate never names its build'); assert.equal(await t.page.evaluate(() => document.querySelectorAll('#arTip img').length), 0);
  await t.page.evaluate(() => document.getElementById('arTipBack').click());
  // a week later, week 1 is a finished build with its picture
  await t.page.evaluate(() => document.getElementById('arWkNext').click());
  await t.page.waitForFunction(() => /Week 2 of 6 · Tiny’s week/.test(document.getElementById('arWeek').textContent));
  await t.page.evaluate(() => window.bloppitArena.tip(0)); tip = await t.text('#arTip'); assert.match(tip, /Week 1 · Bloppit[\s\S]*Arena test one/); assert.equal(await t.page.evaluate(() => document.querySelectorAll('#arTip img').length), 1);
  await t.page.keyboard.press('Escape'); assert.ok(await t.page.evaluate(() => document.getElementById('arTip').hidden), 'Escape closes the card first');
  // zoomed out: Bloppitopia across the water, connected (the buoys, the boat, Sail) or locked (mist, a plain line, no price)
  await t.page.waitForFunction(() => window.bloppitArena.state().world, null, { timeout: 20000 });
  await t.page.evaluate(() => window.bloppitArena.fly(5, 0)); await t.page.waitForFunction(() => !document.getElementById('arSail').hidden && document.getElementById('arTagB').style.left);
  assert.match(await t.text('#arView'), /Bloppitopia/); assert.equal(await t.page.evaluate(() => window.bloppitArena.state().boat), true);
  assert.equal(await t.page.evaluate(() => document.getElementById('arPlay').hidden && document.getElementById('arLock').hidden), true);
  assert.match(await t.text('#arTagA'), /Bloppitmania 2027[\s\S]*You are here/); assert.match(await t.text('#arTagB'), /Bloppitopia[\s\S]*Your world/);
  await t.page.evaluate(() => document.getElementById('arLockDev').click()); await t.page.waitForFunction(() => { const s = window.bloppitArena.state(); return s.locked && s.world && !s.boat; });
  assert.equal(await t.page.evaluate(() => document.getElementById('arSail').hidden && !document.getElementById('arLock').hidden), true);
  const lockTxt = await t.text('#arLock'); assert.match(lockTxt, /not part of the competition[\s\S]*Grown-ups: find out more/); assert.ok(!/\$|buy|unlock|price/i.test(lockTxt), 'nothing is sold in the arena');
  assert.match(await t.text('#arTagB'), /in the mist/);
  await t.page.evaluate(() => document.getElementById('arLockMore').click()); await t.page.waitForFunction(() => document.getElementById('gateDlg').open); await t.page.evaluate(() => document.getElementById('gateDlg').close());   // the grown-ups gate, on the website too
  await t.page.evaluate(() => window.bloppitArena.sail()); assert.equal(await t.page.evaluate(() => window.bloppitArena.state().on), true, 'a locked Bloppitopia cannot be sailed to');
  await t.page.evaluate(() => document.getElementById('arLockDev').click()); await t.page.waitForFunction(() => window.bloppitArena.state().boat); await t.page.evaluate(() => window.bloppitArena.fly(0, 0));
  // Play starts this week's preview and the arena closes
  await t.page.evaluate(() => document.getElementById('arPlay').click());
  await t.page.waitForFunction(() => /of \d+ placed/i.test(document.body.innerText), null, { timeout: 30000 });
  assert.match(await t.text('#pvBar'), /Bloppitmania preview.*Arena test two.*Nothing is saved/);
  assert.equal(await t.page.evaluate(() => window.bloppitArena.state().on), false);
  assert.equal(await keys(), before, 'the arena and its preview keep nothing on the device');
  assert.deepEqual(t.errors, []);
});

test('Bloppitmania: a preview plays in its week\'s style (Nora\'s maths, Pippa\'s mirror, a race against Swoop) and keeps nothing', { timeout: 240000 }, async () => {
  const t = await open('?nosplash=1&welcome=0', { init: { fn: () => localStorage.setItem('bloppit-world-v1', JSON.stringify({ arrived: 1, pupAsked: true, pupName: 2, builds: {}, log: [], decor: [] })) } });
  await t.page.waitForFunction(() => !!window.bloppitMania);
  const rows = ['RRRRRR', 'RBBBBR', 'RBYYBR', 'RBYYBR', 'RBBBBR', 'RRRRRR'], cols = { R: '#D62F2A', B: '#0369BD', Y: '#F4BC22' };
  const mk = (week, name, style) => ({ week, name, style, stage: 'regional', bg: '#9BD3F0', ws: { maxColors: 4, ...(style === 'Mirror' ? { mirror: true } : style === 'Blitz race' ? { even: true } : {}) }, rows, cols });
  await t.page.evaluate(b => window.bloppitMania.load(b), [mk('2027-03-15', 'Mania maths test', 'Maths'), mk('2027-03-22', 'Mania mirror test', 'Mirror'), mk('2027-03-29', 'Mania race test', 'Blitz race')]);
  const keys = () => t.page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map(k => [k, k === 'bloppit-island-v1' ? 'picture' : localStorage.getItem(k).length])));   // as in the arena test: the home page's picture of the island may be drawn again, so its size is not a record
  const before = await keys();
  // Nora's week: maths opens the pages, the build finishes, no level is won
  await t.page.evaluate(() => window.bloppitMania.play(0));
  await t.page.waitForFunction(() => !!window.bloppitMath.state(), null, { timeout: 30000 });
  assert.match(await t.text('#pvBar'), /Bloppitmania preview.*with Nora’s maths.*Nothing is saved/);
  assert.ok((await t.page.evaluate(() => window.bloppitMath.state().locks.length)) > 0);
  for (let i = 0; i < 200 && await t.page.evaluate(() => !!window.bloppitMath.state()); i++) {
    await t.page.evaluate(() => { const M = window.bloppitMath.state(); for (const k of M.locks) if (!M.solved.includes(k)) { window.bloppitMath.open(k); window.bloppitMath.answer(window.bloppitMath.state().q[k].a); } const d = document.getElementById('mathDlg'); if (d.open) d.close(); window.bloppitPlaceRight(); });
    await t.page.waitForTimeout(150);
  }
  await t.page.waitForFunction(() => /Bloppitmania preview, so nothing was saved/.test(document.getElementById('status').textContent), null, { timeout: 30000 });
  await t.page.waitForFunction(() => document.getElementById('maniaDlg').open, null, { timeout: 10000 });
  // Pippa's week: she builds her half, you mirror it
  await t.page.evaluate(() => window.bloppitMania.play(1));
  await t.page.waitForFunction(() => { const M = window.bloppitMirror(); return !!M && /P/.test(String(M.steps)); }, null, { timeout: 30000 });
  assert.match(await t.text('#pvBar'), /as a mirror build with Pippa/);
  for (let i = 0; i < 600; i++) { const M = await t.page.evaluate(() => { const M = window.bloppitMirror(); return M ? { cur: M.cur, n: M.steps.length, s: String(M.steps)[M.cur] } : null; });
    if (!M || M.cur >= M.n) break; if (M.s === 'K') await t.page.evaluate(() => window.bloppitPlaceRight()); await t.page.waitForTimeout(150); }
  await t.page.waitForFunction(() => /Bloppitmania preview, so nothing was saved/.test(document.getElementById('status').textContent), null, { timeout: 30000 });
  await t.page.waitForFunction(() => document.getElementById('maniaDlg').open, null, { timeout: 10000 });
  // Swoop's week: a race against Swoop, by turns
  await t.page.evaluate(() => window.bloppitMania.play(2));
  await t.page.waitForFunction(() => /as a race against Swoop/.test(document.getElementById('pvBar').textContent), null, { timeout: 30000 });
  for (let i = 0; i < 700 && !await t.page.evaluate(() => document.getElementById('mpEndDlg').open); i++) {
    await t.page.evaluate(() => { const b = document.querySelector('#buildStage .go-gate .go-btn') || document.querySelector('#buildStage .turn-gate .go-btn'); if (b) return b.click();
      const tb = document.getElementById('turnBanner'); if (tb && !tb.hidden && /Your turn/.test(tb.textContent)) window.bloppitPlaceRight(); });
    await t.page.waitForTimeout(220);
  }
  assert.match(await t.text('#mpEndDlg'), /Swoop/);
  await t.page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
  await t.page.waitForTimeout(2500);
  assert.equal(await keys(), before, 'a preview leaves nothing behind on the device');
});

test('the unlock: off for players; in the free week everything is open; after it Bibi stays free and the rest shows a card, with the price only behind the grown-ups gate', async () => {
  const seed = { fn: () => localStorage.setItem('bloppit-world-v1', JSON.stringify({ arrived: 1, pupAsked: true, pupName: 2, builds: {}, log: [], decor: [] })) };
  // off (what players have today): no strip, no locks, Bloppitopia opens
  let t = await open('?nosplash=1&welcome=0&island3d=0', { viewport: { width: 390, height: 800 }, init: seed });
  assert.equal(await t.page.evaluate(() => window.bloppitPay.state().s), 'off');
  assert.equal(await t.page.evaluate(() => document.getElementById('hmPay').hidden), true);
  assert.equal(await t.page.evaluate(() => document.querySelectorAll('.pay-lock').length), 0);
  await t.page.evaluate(() => document.getElementById('tab-island').click()); assert.equal(await t.view(), 'view-island');
  assert.ok(await t.page.evaluate(() => +localStorage.getItem('bloppit-t0') > 0), 'the first play is stamped before the switch-on');
  await t.ctx.close();
  // the free week
  t = await open('?nosplash=1&welcome=0&island3d=0&paywall=trial', { viewport: { width: 390, height: 800 }, init: seed });
  assert.match(await t.text('#hmPay'), /Free week: 5 days left\. Everything is open\./);
  assert.equal(await t.page.evaluate(() => document.querySelectorAll('.pay-lock').length), 0);
  await t.page.evaluate(() => document.getElementById('tab-game').click()); assert.equal(await t.view(), 'view-game');
  await t.ctx.close();
  // locked
  t = await open('?nosplash=1&welcome=0&island3d=0&paywall=locked', { viewport: { width: 390, height: 800 }, init: seed });
  assert.match(await t.text('#hmPay'), /Your free week is over\. Bibi’s Weekly and Build Anything are still free\./);
  const locked = await t.page.evaluate(() => [...document.querySelectorAll('#view-home .pay-lock')].map((b) => b.id || b.dataset.go).sort());
  assert.deepEqual(locked, ['brain', 'cpu', 'crew', 'flip', 'hmQuick', 'hmWorld', 'otter'].sort());
  const shut = async (what, fn, title) => { await t.page.evaluate(fn); await t.page.waitForFunction(() => document.getElementById('payDlg').open);
    assert.match(await t.text('#payTitle'), title, what); assert.equal(await t.view(), 'view-home', what + ': you stay where you are');
    assert.ok(!/4\.99/.test(await t.page.evaluate(() => document.getElementById('payKid').textContent)), 'no price on the child’s card');
    assert.equal(await t.page.evaluate(() => document.getElementById('payAdult').hidden), true);
    await t.page.evaluate(() => document.getElementById('payOk').click()); await t.page.waitForFunction(() => !document.getElementById('payDlg').open);
    await t.page.waitForTimeout(350); };   // a card closed by its own button steps the browser's history back; let that land before the next card opens
  await shut('Bloppitopia tab', () => document.getElementById('tab-island').click(), /Bloppitopia is locked/);
  await shut('Tiny’s tile', () => document.querySelector('#view-home [data-go="otter"]').click(), /Tiny’s Frog Trail is locked/);
  await shut('Nora’s tab', () => document.getElementById('tab-brain').click(), /Nora’s Brain Trail is locked/);
  await shut('Blitz tab', () => document.getElementById('tab-blitz').click(), /Blitz with Swoop is locked/);
  await shut('Quick Play', () => document.getElementById('hmQuick').click(), /Quick Play is locked/);
  await shut('Your Crews', () => document.querySelector('#view-home [data-go="crew"]').click(), /Your Crews is locked/);
  // free for good: the Weekly, Build Anything, and Play with Friends with the Rocket only
  await t.page.evaluate(() => document.querySelector('#view-home [data-go="daily"]').click()); assert.equal(await t.view(), 'view-daily');
  await t.page.evaluate(() => { window.bloppitHome(); document.getElementById('tab-cove').click(); }); assert.equal(await t.view(), 'view-create');
  await t.page.evaluate(() => { window.bloppitHome(); document.getElementById('tab-mp').click(); }); assert.equal(await t.view(), 'view-mp');
  await t.page.waitForFunction(() => document.querySelectorAll('#mpModel option').length === 1);
  assert.deepEqual(await t.page.evaluate(() => [...document.querySelectorAll('#mpModel option')].map((o) => o.textContent.replace(/ \(.*/, ''))), ['Rocket']);
  // the price is behind the grown-ups gate, on the website too
  await t.page.evaluate(() => { window.bloppitHome(); document.getElementById('hmPayGo').click(); });
  await t.page.waitForFunction(() => document.getElementById('gateDlg').open);
  assert.equal(await t.page.evaluate(() => document.getElementById('payDlg').open), false);
  const words = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  const num = (await t.text('#gateNum')).replace(/ and /g, ' ').split(/[ -]/).reduce((a, w) => (w === 'hundred' ? a * 100 : a + (words[w] || 0)), 0);
  await t.page.fill('#gateIn', String(num)); await t.page.evaluate(() => document.getElementById('gateGo').click());
  await t.page.waitForFunction(() => document.getElementById('payDlg').open && !document.getElementById('payAdult').hidden);
  assert.match(await t.text('#payAdult'), /\$4\.99, once\. No subscription and no ads\.[\s\S]*Free for good[\s\S]*Rocket puzzle[\s\S]*The free week is over/);
  assert.equal(await t.page.evaluate(() => document.getElementById('payBuy').disabled), true, 'nothing can be bought yet');
  // the dev switch unlocks for this tab
  await t.page.evaluate(() => document.getElementById('payDevUnlock').click());
  assert.equal(await t.page.evaluate(() => window.bloppitPay.state().s), 'unlocked');
  assert.equal(await t.page.evaluate(() => document.querySelectorAll('.pay-lock').length), 0);
  await t.page.evaluate(() => document.getElementById('tab-island').click()); assert.equal(await t.view(), 'view-island');
  assert.deepEqual(t.errors, []);
  await t.ctx.close();
});

test('the unlock on the website: Buy opens Paddle\'s checkout only after the gate, with a reference and never the player\'s id; the unlock comes from the server once Paddle\'s signed message arrives', async () => {
  const { createHmac } = await import('node:crypto');
  const seed = { fn: () => localStorage.setItem('bloppit-world-v1', JSON.stringify({ arrived: 1, pupAsked: true, pupName: 2, builds: {}, log: [], decor: [] })) };
  const t = await open('?nosplash=1&welcome=0&island3d=0&paywall=locked', { viewport: { width: 390, height: 800 }, init: seed });
  // a stand-in for Paddle's script: it records what the page hands it, and says "completed" when the test asks
  let asked = 0;
  await t.page.route('https://cdn.paddle.com/**', (r) => { asked++; r.fulfill({ status: 200, contentType: 'text/javascript', body: 'window.Paddle={Environment:{set:function(e){window.__pdl.env=e}},Initialize:function(o){window.__pdl.init=o},Checkout:{open:function(o){window.__pdl.open=o},close:function(){window.__pdl.closed=1}}};window.__pdl={};' }); });
  // not set up: nothing to buy, and Paddle is never fetched
  await t.page.evaluate(() => window.bloppitPay.open('', true));
  assert.equal(await t.text('#payBuy'), 'Buying opens soon'); assert.equal(await t.page.evaluate(() => document.getElementById('payBuy').disabled), true);
  assert.equal(await t.page.evaluate(() => document.getElementById('payLegal').hidden), true);
  await t.page.evaluate(() => document.getElementById('payDlg').close()); await t.page.waitForTimeout(350);
  // set up (the sandbox, for this tab)
  await t.page.evaluate(() => { window.bloppitPay.paddle({ env: 'sandbox', token: 'test_abc', price: 'pri_dev' }); window.bloppitPay.open('', true); });
  assert.equal(await t.text('#payBuy'), 'Unlock for $4.99'); assert.match(await t.text('#payLegal'), /Sold through Paddle/);
  assert.equal(asked, 0, 'nothing from Paddle until Buy is pressed'); assert.equal(await t.page.evaluate(() => !!window.Paddle), false);
  await t.page.evaluate(() => document.getElementById('payBuy').click());
  await t.page.waitForFunction(() => window.__pdl && window.__pdl.open);
  const got = await t.page.evaluate(() => ({ env: window.__pdl.env, token: window.__pdl.init.token, open: window.__pdl.open, pup: JSON.parse(localStorage.getItem('bloppit-players-v1')).list[0].pup, card: document.getElementById('payDlg').open }));
  assert.equal(got.env, 'sandbox'); assert.equal(got.token, 'test_abc'); assert.equal(got.card, false, 'our card is out of the checkout\'s way');
  assert.deepEqual(got.open.items, [{ priceId: 'pri_dev', quantity: 1 }]); assert.deepEqual(Object.keys(got.open.customData), ['ref']);
  assert.match(got.open.customData.ref, /^[a-z0-9]{16}$/); assert.ok(got.pup && got.pup.length === 24, 'a player with no build yet gets a place on the server for the unlock');
  assert.ok(!JSON.stringify(got.open).includes(got.pup), 'the player\'s id is never given to Paddle');
  // the buyer finishes; the page waits for the server, which still knows nothing
  await t.page.evaluate(() => window.__pdl.init.eventCallback({ name: 'checkout.completed' }));
  await t.page.waitForTimeout(2500);
  assert.equal(await t.page.evaluate(() => window.bloppitPay.state().s), 'locked', 'the browser saying so unlocks nothing');
  // Paddle's signed message reaches the server
  const raw = JSON.stringify({ event_type: 'transaction.completed', data: { id: 'txn_01hv8wptq8987qeep44cyrewp7', custom_data: got.open.customData, items: [{ price: { id: 'pri_dev' } }] } });
  const ts = Math.floor(Date.now() / 1000), sig = `ts=${ts};h1=${createHmac('sha256', 'pdl_ntfset_dev').update(`${ts}:${raw}`).digest('hex')}`;
  const bad = await fetch('http://localhost:' + PORT + '/api/pay/paddle', { method: 'POST', body: raw, headers: { 'paddle-signature': 'ts=' + ts + ';h1=00' } }); assert.equal(bad.status, 401);
  const ok = await fetch('http://localhost:' + PORT + '/api/pay/paddle', { method: 'POST', body: raw, headers: { 'paddle-signature': sig } }); assert.equal((await ok.json()).unlocked, true);
  await t.page.waitForFunction(() => document.getElementById('payDlg').open && !document.getElementById('payDone').hidden, null, { timeout: 15000 });
  assert.equal(await t.text('#payTitle'), 'Bloppit is unlocked'); assert.match(await t.text('#payDone'), /Thank you! Everything in Bloppit is open for this player/);
  assert.equal(await t.page.evaluate(() => JSON.parse(localStorage.getItem('bloppit-players-v1')).list[0].ent), 1);
  await t.page.evaluate(() => document.getElementById('payDoneOk').click()); await t.page.waitForTimeout(350);
  assert.equal(await t.page.evaluate(() => document.querySelectorAll('.pay-lock').length), 0);
  await t.page.evaluate(() => document.getElementById('tab-island').click()); assert.equal(await t.view(), 'view-island');
  assert.deepEqual(t.errors, []);
  await t.ctx.close();
});
