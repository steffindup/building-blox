// The App Store Connect key reaches mobile/scripts/store-media.mjs in many forms; every one must give the same key.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ascKey } from '../mobile/scripts/asc-key.mjs';

const { privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const pem = privateKey.export({ format: 'pem', type: 'pkcs8' });
const want = privateKey.export({ format: 'der', type: 'pkcs8' }).toString('hex');
const same = (k) => assert.equal(ascKey(k).export({ format: 'der', type: 'pkcs8' }).toString('hex'), want);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'asckey-'));
const file = path.join(dir, 'AuthKey_TEST.p8');
fs.writeFileSync(file, pem);

test('PEM text, escaped newlines, one line', () => {
  same(pem); same(pem.replace(/\n/g, '\\n')); same(pem.replace(/\n/g, ' '));
});
test('base64 body and base64 of the whole PEM', () => {
  same(pem.split('\n').filter((l) => l && !l.startsWith('-----')).join(''));
  same(Buffer.from(pem).toString('base64'));
});
test('a path, and Codemagic\'s @file: and @env: references', () => {
  same(file); same(`@file:${file}`);
  process.env.ASC_KEY_TEST = pem; same('@env:ASC_KEY_TEST');
  process.env.ASC_KEY_REF = `@file:${file}`; same('@env:ASC_KEY_REF');
});
test('a reference to nothing says so', () => {
  assert.throws(() => ascKey(`@file:${dir}/missing.p8`), /isn't there/);
  delete process.env.ASC_KEY_NONE; assert.throws(() => ascKey('@env:ASC_KEY_NONE'), /empty/);
});
