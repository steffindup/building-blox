// Paddle's messages about the unlock arrive at /api/pay/paddle (see ./logic.mjs). The body must be read as raw text:
// the signature is over the exact bytes, so parsing it first would break the check.
import type { Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import { paddleHook } from "./logic.mjs";

function adapter() {
  const store = getStore({ name: "building-blox-rooms", consistency: "strong" });   // the same store as the players
  return {
    async get(key: string) {
      const r = await store.getWithMetadata(key, { type: "json", consistency: "strong" });
      return r ? { data: r.data, etag: r.etag } : null;
    },
    async set(key: string, data: unknown, opts: { onlyIfMatch?: string; onlyIfNew?: boolean } = {}) {
      const r = await store.setJSON(key, data, opts as any);
      return { modified: r.modified };
    },
    async del(key: string) { await store.delete(key); },
  };
}

export default async (req: Request) => {
  if (req.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405 });
  const raw = await req.text();
  try {
    const env = { secret: process.env.PADDLE_WEBHOOK_SECRET || "", price: process.env.PADDLE_PRICE_ID || "" };
    const { status, body } = await paddleHook(raw, req.headers.get("paddle-signature") || "", adapter(), env);
    return Response.json(body, { status, headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error("pay error", e);
    return Response.json({ error: "Something went wrong." }, { status: 500 });
  }
};

export const config: Config = { path: "/api/pay/paddle" };
