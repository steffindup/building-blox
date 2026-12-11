// Loads x/world.json into the page and grows it from its real builds (as tests/store-screens.mjs does for the stills)
import fs from 'node:fs';
export async function seed(page){
  const dump = JSON.parse(fs.readFileSync(new URL('x/world.json', import.meta.url)));
  await page.addInitScript((dump) => { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded','1'); localStorage.clear(); for (const [k,v] of Object.entries(dump)) localStorage.setItem(k,v);
    const o=JSON.parse(localStorage.getItem('bloppit-world-v1')), t=JSON.parse(localStorage.getItem('bloppit-thumbs-v1')||'{}');
    const real=o.log.filter(k=>k.startsWith('m:')&&t[k]);
    for (let i=0;i<3&&real.length;i++){ const src=real[i%real.length], [,name,n]=src.split(':'), k=`m:${name}:${+n+100+i}`; o.builds[k]={...o.builds[src],k:'blitz',lv:2,t:Date.now()-i*36e5}; o.log.push(k); t[k]=t[src]; }
    o.decor=['flag','campfire','bench','lantern']; o.free=[...o.decor];
    for (const k of Object.keys(localStorage)) if (k.startsWith('bloppit-seen3')) localStorage.removeItem(k);
    localStorage.setItem('bloppit-world-v1',JSON.stringify(o)); localStorage.setItem('bloppit-thumbs-v1',JSON.stringify(t)); }, dump);
}
