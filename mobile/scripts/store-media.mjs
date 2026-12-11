// Replace the App Store preview videos of a version and (optionally) resubmit it for review, through the App Store
// Connect API with the same key as releases ("Bloppit ASC"; Codemagic gives it as APP_STORE_CONNECT_* variables).
// Made 11 Dec 2026, after Apple rejected 1.1.16 under guideline 2.3.4 for previews cut from a film.
//   node mobile/scripts/store-media.mjs mobile/store/previews/resubmit.json
// The file: {"version":"1.1.16","iphone":"mobile/store/previews/iphone-gameplay.mp4",
//            "ipad":"mobile/store/previews/ipad-gameplay.mp4","resubmit":true}
// It never touches a version that is waiting for or in review.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const API = 'https://api.appstoreconnect.apple.com';
const APP = process.env.APP_STORE_APPLE_ID || '6821449219';
const cfg = JSON.parse(fs.readFileSync(process.argv[2] || 'mobile/store/previews/resubmit.json', 'utf8'));
const BUSY = ['WAITING_FOR_REVIEW', 'IN_REVIEW', 'PENDING_DEVELOPER_RELEASE', 'PENDING_APPLE_RELEASE', 'PROCESSING_FOR_APP_STORE',
  'READY_FOR_SALE', 'READY_FOR_DISTRIBUTION', 'ACCEPTED', 'REPLACED_WITH_NEW_VERSION'];

// The key can arrive as PEM text, PEM with literal "\n", PEM squashed onto one line, the bare base64 body, the whole
// PEM base64-encoded, or a path to the .p8 file (11 Dec 2026: Codemagic's first run failed with "DECODER unsupported").
export function ascKey(raw) {
  let k = String(raw).trim().replace(/^['"]|['"]$/g, '');
  if (!k.includes('-----') && fs.existsSync(k)) k = fs.readFileSync(k, 'utf8').trim();
  if (!k.includes('-----')) {   // base64: either the PEM itself encoded, or the bare DER body
    const dec = Buffer.from(k.replace(/\s+/g, ''), 'base64');
    if (dec.toString('utf8').includes('-----BEGIN')) k = dec.toString('utf8').trim();
    else return crypto.createPrivateKey({ key: dec, format: 'der', type: 'pkcs8' });
  }
  k = k.replace(/\\n/g, '\n').replace(/\r/g, '');
  const m = k.match(/-----BEGIN ([A-Z ]+)-----([\s\S]*?)-----END \1-----/);
  if (!m) throw new Error(`The App Store Connect key isn't in a form I know (${k.length} characters).`);
  const body = m[2].replace(/\s+/g, '').match(/.{1,64}/g).join('\n');
  return crypto.createPrivateKey(`-----BEGIN ${m[1]}-----\n${body}\n-----END ${m[1]}-----\n`);
}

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

async function upload(setId, file) {
  const buf = fs.readFileSync(file);
  const md5 = crypto.createHash('md5').update(buf).digest('hex');
  const made = await asc('POST', '/v1/appPreviews', { data: { type: 'appPreviews',
    attributes: { fileName: path.basename(file), fileSize: buf.length, mimeType: 'video/mp4', previewFrameTimeCode: '00:00:12:00' },
    relationships: { appPreviewSet: { data: { type: 'appPreviewSets', id: setId } } } } });
  const id = made.data.id;
  for (const op of made.data.attributes.uploadOperations) {
    const headers = Object.fromEntries((op.requestHeaders || []).map((h) => [h.name, h.value]));
    const r = await fetch(op.url, { method: op.method, headers, body: buf.subarray(op.offset, op.offset + op.length) });
    if (!r.ok) throw new Error(`upload part at ${op.offset} → ${r.status} ${await r.text()}`);
  }
  await asc('PATCH', `/v1/appPreviews/${id}`, { data: { type: 'appPreviews', id, attributes: { uploaded: true, sourceFileChecksum: md5 } } });
  console.log(`  uploaded ${path.basename(file)} (${(buf.length / 1e6).toFixed(1)} MB), waiting for Apple to process it`);
  for (let i = 0; i < 80; i++) {   // up to 40 minutes
    await sleep(30e3);
    const s = (await asc('GET', `/v1/appPreviews/${id}`)).data.attributes.assetDeliveryState || {};
    if (s.state === 'COMPLETE') { console.log('  processed'); return; }
    if (s.state === 'FAILED') throw new Error(`Apple could not process ${file}: ${JSON.stringify(s.errors || s)}`);
    if (i % 4 === 0) console.log(`  still ${s.state || 'processing'}…`);
  }
  throw new Error(`Apple did not finish processing ${file} in 40 minutes`);
}

const vs = await asc('GET', `/v1/apps/${APP}/appStoreVersions?filter[versionString]=${encodeURIComponent(cfg.version)}&filter[platform]=IOS`);
const v = vs.data[0];
if (!v) throw new Error(`No iOS version ${cfg.version} in App Store Connect.`);
const state = v.attributes.appStoreState || v.attributes.appVersionState;
console.log(`Version ${cfg.version}: ${state}`);
if (BUSY.includes(state) || BUSY.includes(v.attributes.appVersionState)) {
  throw new Error(`Version ${cfg.version} is ${state}: not changing it (a version waiting for, in or past review is left alone).`);
}
const locs = (await asc('GET', `/v1/appStoreVersions/${v.id}/appStoreVersionLocalizations`)).data;
for (const loc of locs) {
  console.log(`Localization ${loc.attributes.locale}`);
  let sets = (await asc('GET', `/v1/appStoreVersionLocalizations/${loc.id}/appPreviewSets`)).data;
  console.log(`  preview sets: ${sets.map((s) => s.attributes.previewType).join(', ') || 'none'}`);
  const want = { IPHONE_67: cfg.iphone, IPAD_PRO_3GEN_129: cfg.ipad };
  for (const t of Object.keys(want)) {   // make the two sets if the version has none of that family yet
    const fam = t.startsWith('IPHONE') ? 'IPHONE' : 'IPAD';
    if (want[t] && !sets.some((s) => s.attributes.previewType.startsWith(fam))) {
      const made = await asc('POST', '/v1/appPreviewSets', { data: { type: 'appPreviewSets', attributes: { previewType: t },
        relationships: { appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: loc.id } } } } });
      sets.push(made.data); console.log(`  made set ${t}`);
    }
  }
  for (const set of sets) {
    const type = set.attributes.previewType, file = type.startsWith('IPHONE') ? cfg.iphone : type.startsWith('IPAD') ? cfg.ipad : null;
    const old = (await asc('GET', `/v1/appPreviewSets/${set.id}/appPreviews`)).data;
    for (const p of old) { await asc('DELETE', `/v1/appPreviews/${p.id}`); console.log(`  ${type}: deleted ${p.attributes.fileName}`); }
    if (file) { console.log(`  ${type}: uploading`); await upload(set.id, file); }
  }
}

if (cfg.resubmit) {
  const subs = (await asc('GET', `/v1/reviewSubmissions?filter[app]=${APP}&filter[platform]=IOS&limit=20`)).data;
  console.log('Review submissions:', subs.map((s) => `${s.id.slice(0, 8)} ${s.attributes.state}`).join(', ') || 'none');
  let sub = subs.find((s) => s.attributes.state === 'UNRESOLVED_ISSUES');
  if (sub) {
    const items = (await asc('GET', `/v1/reviewSubmissions/${sub.id}/items`)).data;
    for (const it of items) {
      console.log(`  item ${it.id.slice(0, 8)}: ${it.attributes.state}`);
      if (it.attributes.state === 'REJECTED') await asc('PATCH', `/v1/reviewSubmissionItems/${it.id}`, { data: { type: 'reviewSubmissionItems', id: it.id, attributes: { resolved: true } } });
    }
  } else {
    sub = subs.find((s) => s.attributes.state === 'READY_FOR_REVIEW');
    if (!sub) {
      sub = (await asc('POST', '/v1/reviewSubmissions', { data: { type: 'reviewSubmissions', attributes: { platform: 'IOS' },
        relationships: { app: { data: { type: 'apps', id: APP } } } } })).data;
      await asc('POST', '/v1/reviewSubmissionItems', { data: { type: 'reviewSubmissionItems',
        relationships: { reviewSubmission: { data: { type: 'reviewSubmissions', id: sub.id } },
          appStoreVersion: { data: { type: 'appStoreVersions', id: v.id } } } } });
    }
  }
  await asc('PATCH', `/v1/reviewSubmissions/${sub.id}`, { data: { type: 'reviewSubmissions', id: sub.id, attributes: { submitted: true } } });
  const after = (await asc('GET', `/v1/appStoreVersions/${v.id}`)).data.attributes;
  console.log(`Resubmitted ${cfg.version} for review: ${after.appStoreState || after.appVersionState}`);
}
