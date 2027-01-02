// Paying for the unlock on the website (2 Jan 2027). Paddle sells it (it is the merchant of record) and tells this server
// with a signed message when a purchase completes or is refunded. Nothing here trusts the buyer's browser: only a
// message with Paddle's signature unlocks a player. The checkout carries a purchase reference, never the player's id and
// nothing about the child (see payref in ../pup/logic.mjs).
//   pay/txn/<transaction id> -> { pup, at, ref }   which player a purchase unlocked, so a refund can find them
//   pay/lost/<transaction id> -> { ref, at }       a paid purchase whose player could not be found, for Steff to put right
import { createHmac, timingSafeEqual } from 'node:crypto';
import { grantUnlock, revokeUnlock, payRefPup } from '../pup/logic.mjs';

export const PADDLE_TOLERANCE_S = 300;   // how old a message may be (Paddle retries late ones with a fresh signature)

// Paddle-Signature: ts=<unix seconds>;h1=<hex>[;h1=<hex>]  ·  signed text: "<ts>:<raw body>"  ·  HMAC-SHA256 with the
// notification destination's secret (developer.paddle.com/webhooks/about/signature-verification).
export function verifyPaddle(raw, header, secret, now = Date.now()) {
  if (!secret || typeof raw !== 'string' || typeof header !== 'string') return false;
  const parts = header.split(';').map((p) => p.trim());
  const ts = (parts.find((p) => p.startsWith('ts=')) || '').slice(3);
  const sigs = parts.filter((p) => p.startsWith('h1=')).map((p) => p.slice(3));
  if (!/^\d{9,12}$/.test(ts) || !sigs.length) return false;
  if (Math.abs(now / 1000 - +ts) > PADDLE_TOLERANCE_S) return false;
  const want = Buffer.from(createHmac('sha256', secret).update(`${ts}:${raw}`).digest('hex'));
  return sigs.some((s) => { const got = Buffer.from(s); return got.length === want.length && timingSafeEqual(got, want); });
}

// env: { secret, price }  (Netlify: PADDLE_WEBHOOK_SECRET, PADDLE_PRICE_ID). Without both, nothing is accepted.
export async function paddleHook(raw, header, store, env, now = Date.now()) {
  if (!env || !env.secret || !env.price) return { status: 503, body: { error: 'Not set up.' } };
  if (!verifyPaddle(raw, header, env.secret, now)) return { status: 401, body: { error: 'Bad signature.' } };
  let ev; try { ev = JSON.parse(raw); } catch { return { status: 400, body: { error: 'Bad request' } }; }
  const d = (ev && ev.data) || {};
  if (ev.event_type === 'transaction.completed') {
    const ours = Array.isArray(d.items) && d.items.some((i) => i && i.price && i.price.id === env.price);
    const txn = String(d.id || '');
    if (!ours || !/^txn_[a-z0-9]{10,40}$/.test(txn)) return { status: 200, body: { ok: true, ignored: true } };
    if (await store.get(`pay/txn/${txn}`)) return { status: 200, body: { ok: true, already: true } };
    const ref = d.custom_data && d.custom_data.ref;
    const pup = await payRefPup(store, ref);
    const g = pup ? await grantUnlock(store, pup, `paddle:${txn}`, now) : { ok: false, why: 'no player' };
    if (!g.ok && g.why === 'busy') return { status: 503, body: { error: 'Busy' } };   // Paddle sends it again
    if (!g.ok) {   // paid, but no player to unlock: keep a note so it can be put right by hand, and tell Paddle we have it
      await store.set(`pay/lost/${txn}`, { ref: String(ref || '').slice(0, 40), at: now }, {});
      return { status: 200, body: { ok: true, lost: true } };
    }
    await store.set(`pay/txn/${txn}`, { pup, at: now, ref }, {});
    return { status: 200, body: { ok: true, unlocked: true } };
  }
  // A full refund (or a chargeback) that Paddle has approved takes the unlock away again.
  if ((ev.event_type === 'adjustment.created' || ev.event_type === 'adjustment.updated')
      && (d.action === 'refund' || d.action === 'chargeback') && d.status === 'approved' && d.type !== 'partial') {
    const txn = String(d.transaction_id || '');
    const t = /^txn_[a-z0-9]{10,40}$/.test(txn) ? await store.get(`pay/txn/${txn}`) : null;
    if (!t) return { status: 200, body: { ok: true, ignored: true } };
    const r = await revokeUnlock(store, t.data.pup, `paddle:${txn}`);
    if (!r.ok && r.why === 'busy') return { status: 503, body: { error: 'Busy' } };
    return { status: 200, body: { ok: true, locked: !!(r.ok && !r.already) } };
  }
  return { status: 200, body: { ok: true, ignored: true } };
}
