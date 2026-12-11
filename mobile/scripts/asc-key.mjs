// Turns the App Store Connect API key, in whatever form it arrives, into a private key for signing.
// It can be PEM text, PEM with literal "\n", PEM squashed onto one line, the bare base64 body, the whole PEM
// base64-encoded, a path to the .p8 file, or a Codemagic reference: "@file:/path/to/AuthKey.p8" or "@env:NAME".
// 11 Dec 2026: the first run failed with "DECODER unsupported"; the second with ERR_OSSL_ASN1_WRONG_TAG, because
// Codemagic's App Store Connect integration gives APP_STORE_CONNECT_PRIVATE_KEY as "@file:…" (its own CLI reads that).
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';

export function ascKeyText(raw, depth = 0) {
  let k = String(raw ?? '').trim().replace(/^['"]|['"]$/g, '');
  const ref = k.match(/^@(file|env):(.+)$/s);
  if (ref) {
    if (depth > 3) throw new Error('The App Store Connect key points to itself.');
    const target = ref[2].trim();
    if (ref[1] === 'env') {
      if (!process.env[target]) throw new Error(`The App Store Connect key points to the variable ${target}, which is empty.`);
      return ascKeyText(process.env[target], depth + 1);
    }
    const file = target.replace(/^~(?=\/|$)/, os.homedir());
    if (!fs.existsSync(file)) throw new Error(`The App Store Connect key points to a file that isn't there (${file}).`);
    return ascKeyText(fs.readFileSync(file, 'utf8'), depth + 1);
  }
  if (!k.includes('-----') && k.length < 1024 && !/\s/.test(k) && fs.existsSync(k)) return ascKeyText(fs.readFileSync(k, 'utf8'), depth + 1);
  return k;
}

export function ascKey(raw) {
  let k = ascKeyText(raw);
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
