// App Store previews, step 1 (not filmed): play a first visit and a few Trail levels for real, then save the device's
// storage to x/world.json so the filmed run (film.mjs) starts on a lived-in Bloppitopia. Films off: previews show only the app.
import { boot } from '../howto/base.mjs';
import fs from 'node:fs';
const b = await boot({ dsf: 1, query: '?nosplash=1&hour=11&films=0&who=0&intros=0' }); const { page } = b;
const W = (ms) => page.waitForTimeout(ms);
const clean = async (n) => { for (let i = 0; i < n; i++) { await page.evaluate(() => window.bloppitPlaceRight()); await W(900); } };
const st = () => page.evaluate(() => ({ view: [...document.querySelectorAll('section.view')].find(v => !v.hidden)?.id, dlg: [...document.querySelectorAll('dialog[open]')].map(d => d.id), play: document.querySelector('#isWorld .is3-play')?.innerText?.replace(/\s+/g, ' '), status: document.getElementById('status')?.innerText?.slice(0, 60) }));
await page.goto(b.url, { waitUntil: 'load' }); await W(3500);
await page.evaluate(() => document.getElementById('hmCont').click());
await page.waitForFunction(() => document.getElementById('pupDlg').open, null, { timeout: 20000 }); await W(500);
await page.evaluate(() => { document.querySelector('#pupCols [data-col="3"]')?.click(); document.getElementById('pupPickT').click(); document.querySelector('#pupNames [data-pup="0"]').click(); document.getElementById('pupLater').click(); });
await page.waitForFunction(() => /first home/i.test(document.querySelector('#isWorld .is3-play')?.textContent || ''), null, { timeout: 90000 }); await W(1500);
console.log('landed', JSON.stringify(await st()));
await page.evaluate(() => document.querySelector('#isWorld .is3-play').click()); await W(1500);
for (let i = 0; i < 40; i++) { await clean(1); if (await page.evaluate(() => /Every step/i.test(document.getElementById('status').textContent))) break; }
await page.waitForFunction(() => !document.getElementById('view-island').hidden, null, { timeout: 60000 }).catch(() => {}); await W(9000);
console.log('home built', JSON.stringify(await st()));
const LEVELS = +(process.env.LEVELS || 6);
for (let k = 0; k < LEVELS; k++) {
  await page.evaluate(() => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); });
  if (await page.evaluate(() => document.getElementById('view-island').hidden)) await page.evaluate(() => document.getElementById('tab-island').click());
  await W(2500); await page.evaluate(() => document.querySelector('#isWorld .is3-play')?.click()); await W(2000);
  for (let i = 0; i < 60; i++) { await clean(1); if (await page.evaluate(() => /Every step complete|Every step/i.test(document.getElementById('status').textContent))) break; if (await page.evaluate(() => document.getElementById('view-build').hidden)) break; }
  await page.waitForFunction(() => document.getElementById('winDlg').open || !document.getElementById('view-island').hidden, null, { timeout: 30000 }).catch(() => {});
  await W(1500); await page.evaluate(() => { const w = document.getElementById('winDlg'); if (w.open) document.getElementById('winIsland')?.click(); }); await W(10000);
  console.log('level', k, JSON.stringify(await st()), await page.evaluate(() => JSON.parse(localStorage.getItem('bloppit-world-v1')).log.length));
}
const dump = await page.evaluate(() => { const o = {}; for (const k of Object.keys(localStorage)) o[k] = localStorage.getItem(k); return o; });
fs.mkdirSync(new URL('x/', import.meta.url), { recursive: true }); fs.writeFileSync(new URL('x/world.json', import.meta.url), JSON.stringify(dump));
console.log('saved', Object.keys(dump).length, 'keys; errors', b.errors); await b.close(); process.exit(0);
