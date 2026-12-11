// App Store previews, step 2: film real gameplay frame by frame (no films, nothing past Moonstone's mist).
// VP=w,h DSF=n OUT=x/iphone node film.mjs   (iPhone 443,960 @2 → 886×1920; iPad 900,1200 @1.3333 → 1200×1600)
import { recorder } from './prec.mjs';
const [w,h]=(process.env.VP||'443,960').split(',').map(Number), DSF=+(process.env.DSF||2), OUT=process.env.OUT||'x/iphone', EVERY=+(process.env.EVERY||1);
const R = await recorder({ dsf:DSF, every:EVERY, out:OUT, vp:{width:w,height:h}, query:'?nosplash=1&hour=11&films=0&who=0&intros=0' }); const { page } = R;
const log = async (t) => console.log(`  (${R.frame}) ${t}`, JSON.stringify(await R.st()));
const placed = () => page.evaluate(()=>window.bloppitPlacedBoxes().length);
const hideMoon = () => page.evaluate(() => document.querySelectorAll('.is3-label').forEach(l => { if (/Mystery|Moonstone/.test(l.textContent)) l.style.visibility='hidden'; }));
// off camera: to Bloppitopia, settle
await page.evaluate(() => document.getElementById('tab-island').click()); await R.skip(6000); await hideMoon(); await R.run(20,false);
// ---- 1. Bloppitopia, tap Frog Forest, Play  [0,170)
R.frame=0; R.mark('s1');
await R.to(45); for (let k=0;k<4;k++){ if (await page.evaluate(()=>/Frog Forest/.test(document.querySelector('.is3-views .v-name')?.textContent||''))) break; await R.tap('.is3-views button:last-of-type'); await R.run(18); }
for (let i=0;i<40;i++){ await R.step(); await hideMoon(); } await log('on frog forest');
await R.to(140); await R.tap('#isWorld .is3-play'); await R.to(165); await log('after play');
await R.until(() => !document.getElementById('view-build').hidden && !!window.bloppitSpot(), null, {capture:false, max:900}).catch(()=>{}); await R.skip(1500);
// ---- 2. Parts box, take, snap  [165,…)
R.mark('s2'); await log('build');
const next = await page.evaluate(()=>window.bloppitSpot());
await R.run(12); await R.tap('#openBox'); await R.run(20);
{ const at = await page.evaluate((name) => { for (const el of document.querySelectorAll('#view-box .piece')) { if (!el.getAttribute('aria-label').startsWith(name)) continue; const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; if (document.elementFromPoint(x, y)?.closest('.piece') === el) return { x, y }; } return null; }, next.name); if (at) await R.tap(at,{lead:8}); await R.run(14); }
if (await R.pos('#takeBtn')) { await R.tap('#takeBtn',{lead:8}); } await R.run(16); await log('taken');
for (let k=0;k<3&&await placed()<1;k++){ const sp=await page.evaluate(()=>window.bloppitSpot()); if(!sp) break; await R.tap({x:sp.x,y:sp.y},{lead:8,click:'touch'}); await R.run(8); }
await log('snap '+await placed());
// ---- 3. the model grows page by page, then Ta-da and the stars
for (let i=0;i<80;i++){ const n0=await placed(); await page.evaluate(()=>window.bloppitPlaceRight()); await R.run(i<4?12:7);
  if (await page.evaluate(()=>/Every step/i.test(document.getElementById('status').textContent)||!!document.querySelector('.rv-cap'))) break; if(R.frame>620) { await log('too long'); break; } }
await log('built '+await placed());
await R.until(()=>{ const c=document.querySelector('.rv-cap'); return !!(c&&c.parentElement.classList.contains('tap')); },null,{max:90}).catch(()=>console.log('  !! no ta-da'));
await R.run(30); { const p=await R.pos('.rv-pos'); if(p){ await page.evaluate(([x,y])=>window.__ring(x,y),[p.x,p.y]); await R.run(6); } await page.evaluate(()=>document.querySelector('.rv-cap')?.parentElement.click()); }
await R.until(()=>document.getElementById('winDlg').open,null,{max:90}).catch(()=>console.log('  !! no finish card')); R.mark('finish card');
await R.run(48);
// ---- 4. back to the island: the new piece
await R.tap('#winIsland',{lead:8}); 
for (let i=0;i<150;i++){ await R.step(); if(i%10===0) await hideMoon(); } await log('island');
R.mark('end'); console.log('frames',R.frame,'errors',R.b.errors); await R.b.close(); process.exit(0);
