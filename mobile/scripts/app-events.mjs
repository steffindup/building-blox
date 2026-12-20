// Finish the App Store In-App Events and send them for review, through the App Store Connect API with the same key
// as releases ("Bloppit ASC"), so no browser is needed (Steff, 20 Dec 2026: App Store work goes the automatic way).
//   node mobile/scripts/app-events.mjs mobile/store/events/submit.json
// The file: {"events":[{"match":"Winter Wonderland","deepLink":"bloppit://bloppitopia"}, …],
//            "earliest":"2026-12-21T05:00:00Z","submit":true}
// Each event whose reference name contains "match" gets its deep link; a publish or start time earlier than
// "earliest" moves to "earliest" (end times stay). With "submit":true the events go into one review submission.
import crypto from 'node:crypto';
import fs from 'node:fs';

const API = 'https://api.appstoreconnect.apple.com';
const APP = process.env.APP_STORE_APPLE_ID || '6821449219';
const cfg = JSON.parse(fs.readFileSync(process.argv[2] || 'mobile/store/events/submit.json', 'utf8'));

import { ascKey } from './asc-key.mjs';

function token() {
  const key = process.env.APP_STORE_CONNECT_PRIVATE_KEY, kid = process.env.APP_STORE_CONNECT_KEY_IDENTIFIER,
    iss = process.env.APP_STORE_CONNECT_ISSUER_ID;
  if (!key || !kid || !iss) throw new Error('The App Store Connect key is missing (APP_STORE_CONNECT_* variables).');
  const b64 = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const data = `${b64({ alg: 'ES256', kid, typ: 'JWT' })}.${b64({ iss, iat: now, exp: now + 1100, aud: 'appstoreconnect-v1' })}`;
  let pk; try { pk = ascKey(key); } catch (e) {
    const t = String(key).trim();   // the shape of the key only, never the key
    console.log(`Key shape: ${t.length} characters, starts "${t.slice(0, 5).replace(/[A-Za-z0-9+/=]/g, 'x')}", ${t.split('\n').length} lines, has BEGIN: ${t.includes('BEGIN')}, has \\n: ${t.includes('\\n')}`);
    throw e; }
  const sig = crypto.sign('sha256', Buffer.from(data), { key: pk, dsaEncoding: 'ieee-p1363' });
  return `${data}.${sig.toString('base64url')}`;
}
let tok = null, tokAt = 0;
async function asc(method, url, body) {
  if (!tok || Date.now() - tokAt > 15 * 60e3) { tok = token(); tokAt = Date.now(); }
  const r = await fetch(url.startsWith('http') ? url : API + url, {
    method, headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined });
  const text = await r.text();
  if (!r.ok) throw new Error(`${method} ${url} → ${r.status}\n${text.slice(0, 1500)}`);
  return text ? JSON.parse(text) : {};
}
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));


const later = (a, b) => (new Date(a) > new Date(b) ? a : b);
const events = (await asc('GET', `/v1/apps/${APP}/appEvents?limit=50`)).data;
console.log(`Events in App Store Connect: ${events.map((e) => `"${e.attributes.referenceName}" (${e.attributes.eventState})`).join(', ') || 'none'}`);
const picked = [];
for (const want of cfg.events) {
  const e = events.find((x) => (x.attributes.referenceName || '').toLowerCase().includes(want.match.toLowerCase()));
  if (!e) throw new Error(`No event whose reference name contains "${want.match}".`);
  const a = e.attributes;
  const sched = (a.territorySchedules || []).map((t) => ({ ...t,
    publishStart: cfg.earliest ? later(t.publishStart, cfg.earliest) : t.publishStart,
    eventStart: cfg.earliest ? later(t.eventStart, cfg.earliest) : t.eventStart }));
  console.log(`"${a.referenceName}": ${a.eventState}, deep link ${a.deepLink || 'none'} → ${want.deepLink}`);
  for (const t of sched) console.log(`  publish ${t.publishStart}, start ${t.eventStart}, end ${t.eventEnd}, ${(t.territories || []).length} territories`);
  if (!['DRAFT', 'READY_FOR_REVIEW', 'REJECTED', 'DEVELOPER_REJECTED'].includes(a.eventState)) {
    console.log('  not a draft: left alone'); continue; }
  await asc('PATCH', `/v1/appEvents/${e.id}`, { data: { type: 'appEvents', id: e.id,
    attributes: { deepLink: want.deepLink, ...(sched.length ? { territorySchedules: sched } : {}) } } });
  console.log('  updated');
  picked.push(e);
}
if (!cfg.submit) { console.log('Not submitting ("submit" is not true).'); process.exit(0); }
if (!picked.length) { console.log('Nothing to submit.'); process.exit(0); }
const open = (await asc('GET', `/v1/reviewSubmissions?filter[app]=${APP}&filter[platform]=IOS&filter[state]=READY_FOR_REVIEW`)).data;
const sub = open[0] || (await asc('POST', '/v1/reviewSubmissions', { data: { type: 'reviewSubmissions',
  attributes: { platform: 'IOS' }, relationships: { app: { data: { type: 'apps', id: APP } } } } })).data;
console.log(`Review submission ${sub.id}${open[0] ? ' (one already open)' : ' (new)'}`);
for (const e of picked) {
  try {
    await asc('POST', '/v1/reviewSubmissionItems', { data: { type: 'reviewSubmissionItems', relationships: {
      reviewSubmission: { data: { type: 'reviewSubmissions', id: sub.id } }, appEvent: { data: { type: 'appEvents', id: e.id } } } } });
    console.log(`  added "${e.attributes.referenceName}"`);
  } catch (err) { if (/already|409/.test(String(err.message))) console.log(`  "${e.attributes.referenceName}" was already in it`); else throw err; }
}
await asc('PATCH', `/v1/reviewSubmissions/${sub.id}`, { data: { type: 'reviewSubmissions', id: sub.id, attributes: { submitted: true } } });
console.log('Submitted for review.');
