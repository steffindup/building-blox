import path from 'node:path'; import fs from 'node:fs';
const ROOT='/home/claude/building-blox', OUT=process.argv[2], LV=process.argv[3]; fs.mkdirSync(OUT,{recursive:true});
const { start } = await import(path.join(ROOT,'tests/devserver.mjs')); const { chromium } = await import(path.join(ROOT,'node_modules/playwright/index.mjs'));
const PORT=8795, server=await start(PORT);
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']});
const ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
await ctx.route('**/*',async r=>{ const u=r.request().url(); const f=['three.min.js','OrbitControls.js','BufferGeometryUtils.js'].find(k=>u.endsWith(k));
  if(f&&!u.includes('/vendor/')) return r.fulfill({status:302,headers:{location:`http://localhost:${PORT}/vendor/${f}`}});
  if(/fonts\.g/.test(u)) return r.fulfill({status:200,body:'',contentType:'text/css'}); if(!u.startsWith('http://localhost')) return r.abort(); r.continue(); });
const p=await ctx.newPage(); p.on('pageerror',e=>console.log('pageerror',e.message));
await p.addInitScript(()=>{ localStorage['bloppit-world-v1']=JSON.stringify({arrived:1,pupAsked:true,pupName:2,builds:{},log:[],decor:[]}); });
await p.goto(`http://localhost:${PORT}/game/?nosplash=1&welcome=0&films=0&intros=0&who=0`,{waitUntil:'load'}); await p.waitForTimeout(2000);
if(LV==='list'){ console.log(JSON.stringify(await p.evaluate(()=>window.bloppitLevels.sea.map((L,i)=>{ const r=window.bloppitLevel('sea',i); return i+' '+L.name+' '+(r&&r.n); })))); process.exit(0); }
await p.evaluate(i=>window.bloppitLevel('sea',i),+LV); await p.waitForTimeout(300);
let n=0; const shot=async()=>{ await p.screenshot({path:`${OUT}/s${String(n++).padStart(3,'0')}.png`}); };
const kid=()=>p.evaluate(()=>{ const m=window.bloppitMirror(); return m&&m.steps[m.cur]==='K'; });
const done=()=>p.evaluate(()=>{ const m=window.bloppitMirror(); return !m||m.cur>=m.steps.length; });
for(let t=0;t<400&&!(await done());t++){
  if(await kid()){ await shot(); await p.evaluate(()=>window.bloppitPlaceRight()); await p.waitForTimeout(500); await shot(); }
  else { await p.waitForTimeout(450); await shot(); }
}
for(let j=0;j<6;j++){ await p.waitForTimeout(500); await shot(); }
console.log('shots',n); await browser.close(); server.close&&server.close(); process.exit(0);
