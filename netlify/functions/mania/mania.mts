// Bloppitmania 2027 sign-up at /api/mania (see ./logic.mjs). Anyone can read the counts (total teams, teams per state);
// the lists of sign-ups need the MANIA_KEY environment variable in the x-admin header:
// curl -H "x-admin: $MANIA_KEY" "https://bloppit.com/api/mania?list=1"
import type { Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import { handle } from "./logic.mjs";
import { confirmEmail, sendEmail } from "./email.mjs";

function adapter() {
  const store = getStore({ name: "building-blox-rooms", consistency: "strong" });
  return {
    async get(key: string) {
      const r = await store.getWithMetadata(key, { type: "json", consistency: "strong" });
      return r ? { data: r.data, etag: r.etag } : null;
    },
    async set(key: string, data: unknown, opts: { onlyIfMatch?: string; onlyIfNew?: boolean } = {}) {
      const r = await store.setJSON(key, data, opts as any);
      return { modified: r.modified };
    },
  };
}

// The App Store app reads the builds for Steff's "Dev login" from its own origin; nothing else of this API is open to it.
const APP_ORIGINS = new Set(["capacitor://localhost", "ionic://localhost", "https://localhost"]);
function cors(req: Request): Record<string, string> {
  const o = req.headers.get("origin") || "";
  if (!APP_ORIGINS.has(o)) return {};
  return { "access-control-allow-origin": o, "access-control-allow-methods": "GET, OPTIONS", "access-control-allow-headers": "x-admin", "access-control-max-age": "86400", vary: "origin" };
}

export default async (req: Request) => {
  const url = new URL(req.url);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  const query: Record<string, string> = Object.fromEntries(url.searchParams);
  let body: any = null;
  if (req.method === "POST") {
    // A mail program's Unsubscribe button posts a form, not JSON: ?u=address carries what is needed.
    try { body = await req.json(); } catch { if (!query.u) return Response.json({ error: "Bad request" }, { status: 400 }); }
  }
  try {
    const { status, body: out, mail } = await handle(req.method, query, body, adapter(), {
      key: req.headers.get("x-admin") || "", adminKey: process.env.MANIA_KEY || "",
    });
    for (const m of mail || []) {
      // The sign-up is saved either way; a failed email is only logged.
      const e = confirmEmail(m.kind, m.rec, m.updated, { to: m.to, link: m.link });
      const r = await sendEmail({ to: m.to, ...e });
      if (!r.sent) console.error("mania email not sent:", m.kind, r.why);
    }
    return Response.json(out, { status, headers: { "cache-control": "no-store", ...(req.method === "GET" && query.builds ? cors(req) : {}) } });
  } catch (e) {
    console.error("mania error", e);
    return Response.json({ error: "Something went wrong. Please try again, or email hello@bloppit.com." }, { status: 500 });
  }
};

export const config: Config = { path: "/api/mania" };
