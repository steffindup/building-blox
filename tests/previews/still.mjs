import { boot } from '../howto/base.mjs'; import { seed } from './seed.mjs';
const [w,h,dsf]=(process.env.VP||'443,960,1').split(',').map(Number);
const b = await boot({ dsf, query: '?nosplash=1&hour=11&films=0&who=0&intros=0'+(process.env.Q||'') }); const { page } = b;
await page.setViewportSize({width:w,height:h}); await seed(page);
await page.goto(b.url, { waitUntil: 'load' }); await page.waitForTimeout(3500);
await page.evaluate(() => document.getElementById('tab-island').click()); await page.waitForTimeout(+(process.env.WAIT||6000));
for(let i=0;i<+(process.env.NEXT||0);i++){ await page.evaluate(()=>document.querySelector('.is3-views button:last-of-type').click()); await page.waitForTimeout(4000); }
await page.evaluate(() => document.querySelectorAll('.is3-label').forEach(l => { if (/Mystery|Moonstone/.test(l.textContent)) l.style.visibility='hidden'; }));
await page.screenshot({ path: 'x/still.png' }); console.log(await page.evaluate(()=>document.querySelector('#isWorld .is3-play')?.innerText), b.errors); await b.close(); process.exit(0);
