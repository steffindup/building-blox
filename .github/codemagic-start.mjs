// Decides which Codemagic workflows a push needs and starts them through Codemagic's API.
// Run by .github/workflows/codemagic.yml; see the notes there. `node .github/codemagic-start.mjs --dry` prints the plan.
import { execSync } from 'node:child_process';

const API = 'https://api.codemagic.io';
const REPO = 'building-blox';
const dry = process.argv.includes('--dry');
const sh = c => { try { return execSync(c, { encoding: 'utf8' }).trim(); } catch { return ''; } };
const lines = s => s.split('\n').filter(Boolean);

export function plan(pushed, last) {
  const app = pushed.some(f => (f.startsWith('public/game/') || f.startsWith('mobile/'))
    && !f.endsWith('.md') && !f.startsWith('mobile/store/') && !f.startsWith('mobile/android/'));
  const out = [];
  if (last.includes('mobile/store/release.json')) out.push('ios-release');
  else if (app) out.push('ios-testflight'); // never both: they'd ask Apple for the same build number
  if (last.includes('mobile/store/previews/resubmit.json')) out.push('ios-store-media');
  if (last.includes('mobile/store/events/submit.json')) out.push('ios-app-events');
  return out;
}

const last = lines(sh('git diff --name-only HEAD~1 HEAD'));
const before = process.env.BEFORE;
const pushed = before && !/^0+$/.test(before) && sh(`git cat-file -t ${before}`) === 'commit'
  ? lines(sh(`git diff --name-only ${before} HEAD`)) : last;
const want = process.env.MANUAL ? [process.env.MANUAL] : plan(pushed, last);
console.log(`Changed in this push: ${pushed.length} file(s). Starting: ${want.join(', ') || 'nothing'}`);
if (dry) process.exit(0);

const token = process.env.CM_TOKEN;
if (!token) { console.error('::error::The repository secret CODEMAGIC_API_TOKEN is missing.'); process.exit(1); }
async function cm(path, opt = {}) {
  const r = await fetch(API + path, { ...opt, headers: { 'x-auth-token': token, 'content-type': 'application/json' } });
  const t = await r.text();
  if (!r.ok) throw new Error(`${opt.method || 'GET'} ${path}: ${r.status} ${t.slice(0, 300)}`);
  return t ? JSON.parse(t) : {};
}

const apps = (await cm('/apps')).applications || [];
const appObj = apps.find(a => (a.repository?.htmlUrl || a.repository?.url || a.appName || '').includes(REPO));
if (!appObj) throw new Error('Codemagic app for ' + REPO + ' not found');
const appId = appObj._id;
console.log('Codemagic key works; app ' + appId); // checked on every push, even one that starts nothing

for (const wf of want) {
  if (wf === 'ios-testflight') { // a newer push replaces a TestFlight build still waiting or running
    const { builds = [] } = await cm(`/builds?appId=${appId}&workflowId=${wf}&branch=main`).catch(() => ({}));
    for (const b of builds.filter(b => b.workflowId === wf && /queued|preparing|fetching|building|testing|publishing|waiting/.test(b.status || ''))) {
      await cm(`/builds/${b._id}/cancel`, { method: 'POST' }).catch(e => console.log('cancel failed', e.message));
      console.log(`Cancelled older TestFlight build ${b._id} (${b.status})`);
    }
  }
  const r = await cm('/builds', { method: 'POST', body: JSON.stringify({ appId, workflowId: wf, branch: 'main' }) });
  console.log(`Started ${wf}: https://codemagic.io/app/${appId}/build/${r.buildId}`);
}
