// Captures raw screens for the App Store at iPhone 6.9" (440×956 @3x) and iPad 13" (1032×1376 @2x), and wide
// 1280×720 press screenshots (@2x, scaled down by tests/press-wide.py; SHOTS=wide for those alone)
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path'; import { fileURLToPath } from 'node:url';
const OUT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../mobile/store/screenshots/raw/')+'/'; fs.mkdirSync(OUT,{recursive:true});
const FONTS=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../node_modules/@fontsource');
const FONT_CSS=[['Lilita One','lilita-one/files/lilita-one-latin-400-normal.woff2',400],['Nunito','nunito/files/nunito-latin-400-normal.woff2',400],['Nunito','nunito/files/nunito-latin-700-normal.woff2',700],['Nunito','nunito/files/nunito-latin-800-normal.woff2',800]]
  .map(([fam,file,w])=>`@font-face{font-family:'${fam}';font-weight:${w};font-display:block;src:url(http://fonts.local/${file}) format('woff2')}`).join('');
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined, args: (process.env.PLAYWRIGHT_ARGS || '--use-gl=swiftshader').split(/\s+/) });   // the cloud sandbox needs the same PLAYWRIGHT_ARGS as the browser tests
// Places the next brick as a player tapping the right spot would (unlike "Place one for me", nothing counts as help),
// so a Trail level finishes clean with three stars
const clean = async (p,n)=>{ for(let i=0;i<n;i++){ await p.evaluate(()=>window.bloppitPlaceRight()); await p.waitForTimeout(1100); } };
const auto = async (p,n)=>{ for(let i=0;i<n;i++){ await p.evaluate(()=>document.getElementById('autoBtn')?.click()); await p.waitForTimeout(1100); } };
const SIZES=[['iphone',{width:440,height:956},3,true],['ipad',{width:1032,height:1376},2,true],['wide',{width:1280,height:720},2,false]];
for (const [tag, vp, dsf, mob] of SIZES.filter(([t])=>(process.env.SHOTS||'iphone,ipad').split(',').includes(t))) {
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: dsf, isMobile: mob, hasTouch: mob });
  await ctx.route('**/*', r => { const u=r.request().url(); if (/three\.min|OrbitControls|BufferGeometryUtils/.test(u) && !u.includes('/vendor/')) return r.fulfill({status:302,headers:{location:'http://localhost:8788/vendor/'+u.split('/').pop()}});
    // The app's fonts (Lilita One, Nunito) from the @fontsource packages, so the screenshots match the real thing offline
    if (/fonts\.googleapis\.com/.test(u)) return r.fulfill({status:200,contentType:'text/css',body:FONT_CSS});
    const f=u.match(/^http:\/\/fonts\.local\/(.+)$/); if (f) return r.fulfill({status:200,contentType:'font/woff2',body:fs.readFileSync(path.join(FONTS,f[1]))});
    r.continue(); });
  const page = await ctx.newPage(); page.setDefaultTimeout(180000); page.on('pageerror', e => console.log('ERR', e.message));
  await page.goto('http://localhost:8788/game/?nosplash=1&hour=11&who=0&intros=0',   // late morning, whatever the clock says
    { waitUntil: 'load' }); await page.waitForTimeout(3500);
  // first visit: the otter gets its name first (Pebble, from the list), then the boat brings it to Home Island
  await page.evaluate(() => document.getElementById('hmCont').click());
  await page.waitForFunction(() => document.getElementById('pupDlg').open, null, { timeout: 20000 }); await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}${tag}-meet.png` });
  await page.evaluate(() => { document.getElementById('pupPickT').click(); document.querySelector('#pupNames [data-pup="0"]').click(); document.getElementById('pupLater').click(); });
  // the arrival film: hold a frame of Bloppit on the jetty, take it, then Skip
  await page.waitForFunction(() => window.bloppitIsland3 && window.bloppitIsland3().cine, null, { timeout: 30000, polling: 50 });
  await page.waitForFunction(() => { const A = window.bloppitIsland3().cine; return !A.film || A.film.classList.contains('on'); }, null, { timeout: 30000 });
  await page.evaluate(() => { const A = window.bloppitIsland3().cine; if (A.film) { A.film.pause(); A.film.currentTime = 9; }   // the film: Bloppit waiting on the jetty
    else Object.defineProperty(A, 't0', { get: () => performance.now() - 7000, set() {}, configurable: true }); }); await page.waitForTimeout(2600);   // held at 7 s
  await page.screenshot({ path: `${OUT}${tag}-arrival.png` });
  await page.evaluate(() => document.querySelector('.is3-cine .cn-skip').click());
  await page.waitForFunction(() => /Build our first home/.test(document.querySelector('#isWorld .is3-play')?.textContent || ''), null, { timeout: 20000 }); await page.waitForTimeout(1500);
  // Build Our First Home → the build → back home, where the cottage appears
  await page.evaluate(() => document.querySelector('#isWorld .is3-play').click()); await page.waitForTimeout(1500);
  await auto(page,tag==='wide'?9:5); await page.waitForTimeout(400); await page.screenshot({ path: `${OUT}${tag}-build.png` });
  for(let i=0;i<20;i++){ await auto(page,1); if(await page.evaluate(()=>/You built your home/.test(document.querySelector('#isWorld .is3-banner')?.textContent||''))) break; }
  await page.waitForTimeout(1200);
  await page.waitForTimeout(4000); await page.evaluate(() => document.querySelector('#isWorld .is3-play').click()); await page.waitForTimeout(1500);
  // setting off for Frog Forest plays its arrival film over the whole page: skip it, or it stays behind the build and the finish card
  for (let i=0;i<8;i++){ if (await page.evaluate(() => { const s=document.querySelector('.is3-cine.page .cn-skip'); if(s){ s.click(); return true; } return false; })) break; await page.waitForTimeout(500); }
  await page.waitForFunction(() => !document.querySelector('.is3-cine.page') && !document.body.classList.contains('film-on'), null, { timeout: 20000 }).catch(()=>{}); await page.waitForTimeout(1200);
  // play next through a few Trail levels for real thumbnails
  let shotFinish = false;
  for (let k=0;k<6;k++){ if (k) { await page.evaluate(() => document.getElementById('budNext')?.click()); await page.waitForTimeout(1500); }
    for (let i=0;i<60;i++){ await clean(page,1); if (await page.evaluate(()=>/Every step complete/.test(document.getElementById('status').textContent))) break; }
    // the finish card (stars, See Bloppitopia, Play next): wait for it to open, take the first one
    const won = await page.waitForFunction(() => document.getElementById('winDlg').open, null, { timeout: 12000 }).then(() => true, () => false);
    if (won && !shotFinish) { await page.waitForTimeout(1500); await page.screenshot({ path: `${OUT}${tag}-finish.png` }); shotFinish = true; }
    await page.evaluate(() => document.getElementById('winDlg').close()); await page.waitForTimeout(500);
    // a newly found island plays its reveal on the island; Play next from there starts the next level
    if (await page.evaluate(() => !document.getElementById('view-island').hidden)) { await page.waitForTimeout(6000); await page.evaluate(() => document.querySelector('#isWorld .is3-play')?.click()); await page.waitForTimeout(1500); } }
  // grow the world from the real builds (no placeholders): four Blitz wins on real models, Brain Trail and Weekly progress
  await page.evaluate(() => { const o=JSON.parse(localStorage.getItem('bloppit-world-v1')), t=JSON.parse(localStorage.getItem('bloppit-thumbs-v1'));
    const real=o.log.filter(k=>k.startsWith('m:')&&t[k]);
    for (let i=0;i<4;i++){ const src=real[(i+1)%real.length], [,name,n]=src.split(':'), k=`m:${name}:${+n+100+i}`; o.builds[k]={...o.builds[src],k:'blitz',lv:2,t:Date.now()-i*36e5}; o.log.push(k); t[k]=t[src]; }
    o.pick='lighthouse'; o.wear={neck:['scarf',4],head:['beanie',1]}; o.wearAt=Date.now();
    for (const k of Object.keys(localStorage)) if (k.startsWith('bloppit-seen3')) localStorage.removeItem(k);   // no reveal parade for the still
    o.decor=['flag','campfire','bench','lantern','palm','kite']; o.free=['flag','campfire','bench','lantern','palm','kite']; localStorage.setItem('bloppit-world-v1',JSON.stringify(o)); localStorage.setItem('bloppit-thumbs-v1',JSON.stringify(t));
    for (const k of Object.keys(localStorage)) if (k.includes('building-blox-game-v1')) { const g=JSON.parse(localStorage.getItem(k)); const b=Object.values(g.best||{})[0]; if(b){ g.bbest={0:b,1:b,2:b}; } localStorage.setItem(k,JSON.stringify(g)); }
    // three Weeklies built in the weeks before this one (a 3-week streak), this week's still to build
    const wk=(n)=>{ const d=new Date(); d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7)-7*n); return d.toISOString().slice(0,10); };
    const weeks={}; for (let n=1;n<=3;n++) weeks[wk(n)]={best:84000+n*3000,first:Date.now()-n*6048e5,at:Date.now()-n*6048e5,clean:true};
    const wkey=Object.keys(localStorage).find(k=>k.includes('bloppit-weekly-v1'))||'bloppit-weekly-v1', w=JSON.parse(localStorage.getItem(wkey)||'{}');
    w.weeks={...(w.weeks||{}),...weeks}; w.total=Math.max(w.total||0,4); localStorage.setItem(wkey,JSON.stringify(w)); });
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(3500);
  await page.evaluate(() => document.getElementById('tab-island').click()); await page.waitForTimeout(3500);
  // launch rule (12 Nov 2026): Moonstone Isle shows only in its mist, with no "Mystery Island" sign
  await page.evaluate(() => document.querySelectorAll('.is3-label').forEach(l => { if (/Mystery|Moonstone/.test(l.textContent)) l.style.visibility='hidden'; })); await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}${tag}-island.png` });
  await page.evaluate(() => (document.getElementById('tab-cove').click(), document.getElementById('qbWeekly').click())); await page.waitForTimeout(1200); await page.screenshot({ path: `${OUT}${tag}-weekly.png` });
  await page.evaluate(() => { window.bloppitHome(); }); await page.waitForTimeout(400); await page.evaluate(() => { document.querySelector('[data-go="cpu"]').click(); document.getElementById('qpIsle').click(); }); await page.waitForTimeout(600);
  await page.evaluate(() => { document.getElementById('bzHard')?.click(); const n=document.getElementById('bzName'); if(n) n.value='Pebble'; document.getElementById('bzCpuGo').click(); }); await page.waitForTimeout(1500);
  // past the "Ready to race Swoop?" card, then a few bricks in, with Swoop racing alongside
  await page.waitForSelector('.go-btn', { timeout: 15000 }).then(() => page.evaluate(() => document.querySelector('.go-btn').click()), () => {}); await page.waitForTimeout(1200);
  await clean(page,tag==='wide'?5:3); await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}${tag}-blitz.png` });
  // leave the race properly (a second tap confirms), so the menu has no "Back to your race"
  for (let i=0;i<2;i++){ await page.evaluate(() => document.getElementById('mpRoomBtn')?.click()); await page.waitForTimeout(400); }
  await page.evaluate(() => { document.querySelectorAll('dialog[open]').forEach(d=>d.close()); window.bloppitHome(); }); await page.waitForTimeout(1200); await page.screenshot({ path: `${OUT}${tag}-menu.png` });
  await ctx.close(); console.log(tag,'done');
}
await b.close();
