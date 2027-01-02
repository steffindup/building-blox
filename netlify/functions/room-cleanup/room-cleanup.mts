// Deletes Build together and Blitz rooms (and their shared models and photos) 3 days after their last activity,
// Blitz challenges 30 days after their last run, Weekly Bloppit counts after 8 weeks, pups not played for a year,
// expired transfer codes, and Bloppitmania records on the schedule in its privacy notice.
// Runs once a day as a Netlify scheduled function. The privacy policy (public/privacy/) promises this.
import type { Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";

const ROOM_TTL_MS = 3 * 86400_000; // keep in step with ROOM_TTL_MS in ../room/logic.mjs
import { CHALLENGE_TTL_MS, WEEKLY_KEEP_WEEKS, weekOf } from "../challenge/logic.mjs";
import { PUP_TTL_MS, PAYREF_TTL_MS } from "../pup/logic.mjs";
import { EVENT_KEEP_DAYS } from "../event/logic.mjs";
import { GROUP_TTL_MS } from "../group/logic.mjs";
import { cleanup as maniaCleanup } from "../mania/logic.mjs";

export default async () => {
  const store = getStore({ name: "building-blox-rooms", consistency: "strong" });
  const now = Date.now();
  const { blobs: rooms } = await store.list({ prefix: "room/" });
  const live = new Set<string>();
  let deleted = 0;
  for (const { key } of rooms) {
    const code = key.slice("room/".length);
    const room = (await store.get(key, { type: "json" })) as { updated?: number } | null;
    if (room && typeof room.updated === "number" && now - room.updated <= ROOM_TTL_MS) { live.add(code); continue; }
    await store.delete(key);
    deleted++;
  }
  // Shared models whose room is gone (or was never written).
  const { blobs: models } = await store.list({ prefix: "model/" });
  for (const { key } of models) {
    const code = key.slice("model/".length);
    if (live.has(code)) continue;
    // Look again in case the room was created after the list above.
    const room = (await store.get(`room/${code}`, { type: "json" })) as { updated?: number } | null;
    if (room && typeof room.updated === "number" && now - room.updated <= ROOM_TTL_MS) continue;
    await store.delete(key); deleted++;
  }
  // Blitz challenges, and their puzzles
  const { blobs: chs } = await store.list({ prefix: "ch/" });
  const liveCh = new Set<string>();
  for (const { key } of chs) {
    const c = (await store.get(key, { type: "json" })) as { updated?: number } | null;
    if (c && typeof c.updated === "number" && now - c.updated <= CHALLENGE_TTL_MS) { liveCh.add(key.slice(3)); continue; }
    await store.delete(key); deleted++;
  }
  const { blobs: chModels } = await store.list({ prefix: "chmodel/" });
  for (const { key } of chModels) {
    const code = key.slice("chmodel/".length);
    if (liveCh.has(code)) continue;
    const c = (await store.get(`ch/${code}`, { type: "json" })) as { updated?: number } | null;
    if (c && typeof c.updated === "number" && now - c.updated <= CHALLENGE_TTL_MS) continue;
    await store.delete(key); deleted++;
  }
  // Weekly Bloppit counts older than 8 weeks, and any leftover Daily Bloppit times (the Daily ended in October 2026)
  const oldestWeek = weekOf(now - WEEKLY_KEEP_WEEKS * 7 * 86400_000);
  const { blobs: weeks } = await store.list({ prefix: "weekly/" });
  for (const { key } of weeks) if (key.slice("weekly/".length) < oldestWeek) { await store.delete(key); deleted++; }
  const { blobs: days } = await store.list({ prefix: "daily/" });
  for (const { key } of days) { await store.delete(key); deleted++; }
  // Pups not played for a year, and transfer codes past their 72 hours
  const { blobs: pups } = await store.list({ prefix: "pup/" });
  let livePups = 0;
  for (const { key } of pups) {
    const p = (await store.get(key, { type: "json" })) as { updated?: number; ent?: unknown } | null;
    if (p && p.ent) { livePups++; continue; }   // a paid unlock is never lost to the one-year clean-up (privacy policy)
    if (p && typeof p.updated === "number" && now - p.updated <= PUP_TTL_MS) { livePups++; continue; }
    await store.delete(key); deleted++;
  }
  // Purchase references older than 30 days (a checkout that was never finished, or one long since dealt with)
  const { blobs: refs } = await store.list({ prefix: "payref/" });
  for (const { key } of refs) {
    const r = (await store.get(key, { type: "json" })) as { at?: number } | null;
    if (r && typeof r.at === "number" && now - r.at <= PAYREF_TTL_MS) continue;
    await store.delete(key); deleted++;
  }
  const { blobs: xfers } = await store.list({ prefix: "xfer/" });
  for (const { key } of xfers) {
    const x = (await store.get(key, { type: "json" })) as { exp?: number } | null;
    if (x && typeof x.exp === "number" && now <= x.exp) continue;
    await store.delete(key); deleted++;
  }
  // Usage counts older than EVENT_KEEP_DAYS
  const oldestEv = new Date(now - EVENT_KEEP_DAYS * 86400_000).toISOString().slice(0, 10);
  const { blobs: evs } = await store.list({ prefix: "ev/" });
  for (const { key } of evs) if (key.slice("ev/".length) < oldestEv) { await store.delete(key); deleted++; }
  // Crews nobody has built in for GROUP_TTL_MS, and the membership lists that point at nothing
  const { blobs: groups } = await store.list({ prefix: "group/" });
  const liveGroups = new Set<string>();
  for (const { key } of groups) {
    const g = (await store.get(key, { type: "json" })) as { updated?: number } | null;
    if (g && typeof g.updated === "number" && now - g.updated <= GROUP_TTL_MS) { liveGroups.add(key.slice("group/".length)); continue; }
    await store.delete(key); deleted++;
  }
  const { blobs: gms } = await store.list({ prefix: "gmember/" });
  for (const { key } of gms) {
    const m = (await store.get(key, { type: "json" })) as { codes?: string[] } | null;
    const codes = (m && m.codes || []).filter((c) => liveGroups.has(c));
    if (!codes.length) { await store.delete(key); deleted++; }
    else if (codes.length !== (m!.codes || []).length) await store.setJSON(key, { codes, updated: now });
  }
  // Bloppitmania: the retention schedule in its privacy notice (interest notes, team leads, approval records)
  const mania = await maniaCleanup({
    async get(key: string) {
      const r = await store.getWithMetadata(key, { type: "json", consistency: "strong" });
      return r ? { data: r.data, etag: r.etag } : null;
    },
    async set(key: string, data: unknown, opts: { onlyIfMatch?: string; onlyIfNew?: boolean } = {}) {
      const r = await store.setJSON(key, data, opts as any);
      return { modified: r.modified };
    },
  }, now);
  console.log(`room-cleanup: Bloppitmania deleted ${mania.interest} interest notes, ${mania.teams} team entries, ${mania.approvals} approval records`);
  console.log(`room-cleanup: ${livePups} pups kept, ${liveGroups.size} crews kept`);
  console.log(`room-cleanup: ${live.size} rooms and ${liveCh.size} challenges kept, ${deleted} blobs deleted`);
};

export const config: Config = { schedule: "@daily" };
