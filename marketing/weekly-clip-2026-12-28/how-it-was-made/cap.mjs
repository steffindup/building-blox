// Capture a Weekly build brick by brick for the clip composer. Usage: node cap.mjs <week> <outdir> [countOnly]
import path from 'node:path'; import fs from 'node:fs';
const ROOT='/home/claude/building-blox', WEEK=process.argv[2], OUT=process.argv[3], COUNT=process.argv[4]==='count';
fs.mkdirSync(OUT,{recursive:true});
const { start } = await import(path.join(ROOT,'tests/devserver.mjs'));
const { chromium } = await import(path.join(ROOT,'node_modules/playwright/index.mjs'));
const PORT=8796, server=await start(PORT);
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']});
const ctx=await browser.newContext({viewport:{width:430,height:900},deviceScaleFactor:2,isMobile:true,hasTouch:true});
await ctx.route('**/*',async r=>{ const u=r.request().url(); const f=['three.min.js','OrbitControls.js','BufferGeometryUtils.js'].find(k=>u.endsWith(k));
  if(f&&!u.includes('/vendor/')) return r.fulfill({status:302,headers:{location:`http://localhost:${PORT}/vendor/${f}`}});
  if(/fonts\.g/.test(u)) return r.fulfill({status:200,body:'',contentType:'text/css'}); if(!u.startsWith('http://localhost')) return r.abort(); r.continue(); });
const p=await ctx.newPage(); p.on('pageerror',e=>console.log('pageerror',e.message));
await p.goto(`http://localhost:${PORT}/game/?nosplash=1&welcome=0&films=0&intros=0&who=0&weekly=${WEEK}`,{waitUntil:'load'});
await p.waitForFunction(()=>{ const s=document.querySelector('#status')?.innerText||''; return /Go!|Place|step/i.test(s)&&!/Get ready|Wait/.test(s); },null,{timeout:40000}).catch(()=>{});
await p.waitForTimeout(1500);
await p.addStyleTag({content:'dialog{display:none!important} #pvBar{display:none!important}'});
const whole=async()=>{ const c=await p.evaluate(()=>window.bloppitCam()); if(!c.whole){ await p.evaluate(()=>document.querySelector('#fitBtn').click()); await p.waitForTimeout(900);} };
const cv=async(name)=>{ const box=await p.evaluate(()=>{ const c=[...document.querySelectorAll('#view-build canvas')].sort((a,b)=>b.clientHeight*b.clientWidth-a.clientHeight*a.clientWidth)[0]; const par=c.parentElement; window.__hid=[]; for(const e of par.querySelectorAll('*')){ if(e!==c&&!e.contains(c)&&e.tagName!=='CANVAS'){ window.__hid.push([e,e.style.visibility]); e.style.visibility='hidden'; } } const r=c.getBoundingClientRect(); return {x:r.left,y:r.top,width:r.width,height:r.height}; });
  await p.screenshot({path:`${OUT}/${name}.png`,clip:box}); await p.evaluate(()=>{ for(const [e,v] of window.__hid) e.style.visibility=v; }); };
const placed=()=>p.evaluate(()=>window.bloppitPlacedBoxes().length);
const place1=async()=>{ for(let t=0;t<40;t++){ const ok=await p.evaluate(()=>window.bloppitPlaceRight()); if(ok) return true; await p.waitForTimeout(250); } return false; };
if(COUNT){ for(let i=0;i<300;i++){ if(!await place1()) break; await p.waitForTimeout(150); } console.log('TOTAL',await placed()); await p.screenshot({path:OUT+'/count-end.png'}); }
else {
  const TOTAL=+process.env.TOTAL; await whole(); await cv('k000');
  let k=0; while((await placed())<TOTAL-1){ await place1(); await p.waitForTimeout(700); const n=await placed(); if(n>k){ k=n; await whole(); await cv('k'+String(k).padStart(3,'0')); } }
  await whole(); await p.waitForTimeout(600); await cv('pre1'); await p.screenshot({path:OUT+'/full-pre.png'});
  await place1(); await p.waitForTimeout(3000); await whole(); await p.waitForTimeout(800); await cv('final2'); await p.screenshot({path:OUT+'/full-final.png'});
  console.log('captured', k, 'of', TOTAL);
}
await browser.close(); server.close&&server.close(); process.exit(0);
