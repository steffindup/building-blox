// Phone-sized capture of a build for the spotlights. node cap-phone.mjs <outdir> level <trail> <i> | weekly <week>
import path from 'node:path'; import fs from 'node:fs';
const ROOT='/home/claude/building-blox', OUT=process.argv[2], MODE=process.argv[3], A=process.argv[4], B=process.argv[5]; fs.mkdirSync(OUT,{recursive:true});
const { start } = await import(path.join(ROOT,'tests/devserver.mjs')); const { chromium } = await import(path.join(ROOT,'node_modules/playwright/index.mjs'));
const PORT=8794, server=await start(PORT);
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']});
const ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
await ctx.route('**/*',async r=>{ const u=r.request().url(); const f=['three.min.js','OrbitControls.js','BufferGeometryUtils.js'].find(k=>u.endsWith(k));
  if(f&&!u.includes('/vendor/')) return r.fulfill({status:302,headers:{location:`http://localhost:${PORT}/vendor/${f}`}});
  if(/fonts\.g/.test(u)) return r.fulfill({status:200,body:'',contentType:'text/css'}); if(!u.startsWith('http://localhost')) return r.abort(); r.continue(); });
const p=await ctx.newPage(); p.on('pageerror',e=>console.log('pageerror',e.message));
await p.addInitScript(()=>{ localStorage['bloppit-world-v1']=JSON.stringify({arrived:1,pupAsked:true,pupName:2,builds:{},log:[],decor:[]}); });
const q=MODE==='weekly'?`&weekly=${A}`:'';
await p.goto(`http://localhost:${PORT}/game/?nosplash=1&welcome=0&films=0&intros=0&who=0${q}`,{waitUntil:'load'}); await p.waitForTimeout(2500);
if(MODE==='weekly') await p.addStyleTag({content:'#pvBar{display:none!important}'});
if(MODE==='level'){ console.log(JSON.stringify(await p.evaluate(([t,i])=>window.bloppitLevel(t,+i),[A,B]))); }
await p.waitForTimeout(1500);
let n=0; const shot=async()=>{ await p.screenshot({path:`${OUT}/s${String(n++).padStart(3,'0')}.png`}); };
const solve=(q)=>{ q=q.replace(/−/g,'-').replace(/×/g,'*').replace(/÷/g,'/');
  let m=q.match(/(-?\d+),\s*(-?\d+),\s*(-?\d+),\s*\?/); if(m){ const a=+m[1],b=+m[2],c=+m[3]; return c+(c-b); }
  m=q.match(/(\d+)\s*([-+*\/])\s*(\d+)\s*=\s*\?/); if(m) return Math.round(eval(m[1]+m[2]+m[3]));
  m=q.match(/(\d+)\s*groups? of\s*(\d+)/i); if(m) return +m[1]*+m[2];
  return null; };
const mathOpen=()=>p.evaluate(()=>{ const d=document.getElementById('mathDlg'); return d&&d.open?document.getElementById('mqQ').textContent:null; });
async function doMath(){ const q=await mathOpen(); if(!q) return false; let a=solve(q); console.log('maths:',q,'->',a);
  await shot(); await p.waitForTimeout(400); await shot();
  if(a!=null){ for(const ch of String(a)){ await p.evaluate(ch=>{ const b=[...document.querySelectorAll('#mqPad button')].find(x=>x.textContent.trim()===ch); b&&b.click(); },ch); await p.waitForTimeout(350); await shot(); }
    await p.evaluate(()=>{ const b=[...document.querySelectorAll('#mqPad button, #mqGo')].find(x=>/✓|Check/.test(x.textContent)||x.querySelector('svg')&&x.classList.contains('ok')); (document.querySelector('#mqPad .ok')||document.getElementById('mqGo')).click(); }); await p.waitForTimeout(300); await shot(); await p.waitForTimeout(500); await shot(); }
  if(await mathOpen()){ for(let v=0;v<=400&&await mathOpen();v++) await p.evaluate(v=>window.bloppitMath.answer(v),v); console.log('maths brute-forced'); }
  await p.waitForTimeout(800); return true; }

await shot();
const placed=()=>p.evaluate(()=>{ const m=document.body.innerText.match(/(\d+) of (\d+) placed/i); return m?[+m[1],+m[2]]:null; });
for(let t=0;t<200;t++){ const pl=await placed(); if(pl&&pl[0]>=pl[1]) break;
  if(await doMath()) continue;
  let ok=false; for(let k=0;k<30&&!ok;k++){ if(await mathOpen()) break; ok=await p.evaluate(()=>window.bloppitPlaceRight()); if(!ok) await p.waitForTimeout(200); }
  await p.waitForTimeout(450); await shot(); }
for(let j=0;j<8;j++){ await p.waitForTimeout(500); await shot(); }
console.log('shots',n); await browser.close(); server.close&&server.close(); process.exit(0);
