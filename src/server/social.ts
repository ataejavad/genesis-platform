import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { type ChannelDef, channelOf, RECONNECT_DAYS, SOCIAL_CHANNELS, type SocialTarget } from "@/config/social";
import type { Db, DbOrTx } from "@/db";
import { socialAccounts } from "@/db/schema";
import { type ChannelPost, type Credential, networkReady, SocialAuthError, type SocialPublisher } from "@/providers/social";
import type { Env } from "@/providers/registry";
import { type Actor, actorRef } from "./actor";
import { AppError } from "./errors";
import { audit, emit } from "./events";

/*
 * Social accounts (Javad 2026-12-01: every approved post goes out on every network by itself).
 * Javad connects each account once in Cockpit › Media › Accounts (the network's own sign-in page); the token is stored
 * encrypted here and used by media.publish. When a network refuses it (LinkedIn: every 60 days), the account is marked,
 * its posts go to the phone by hand meanwhile, and ops-watch asks Javad to reconnect (a week ahead for known expiry).
 */

const DAY = 864e5;
const secret = (env: Env = process.env) => env.BETTER_AUTH_SECRET ?? "dev-secret";
const key = () => createHash("sha256").update(`social-token:${secret()}`).digest();

export function sealToken(token: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(token, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64url")).join(".");
}

export function openToken(sealed: string): string | null {
  try {
    const [iv, tag, enc] = sealed.split(".").map((p) => Buffer.from(p, "base64url"));
    const d = createDecipheriv("aes-256-gcm", key(), iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(enc), d.final()]).toString("utf8");
  } catch {
    return null; // secret changed: the account must be connected again
  }
}

/* ───────────── sign-in (OAuth) ───────────── */

const sign = (s: string) => createHmac("sha256", secret()).update(`social-state:${s}`).digest("base64url");

/** state = target.user.time.signature; the callback accepts it for 15 minutes and only for the same admin */
export function signState(target: SocialTarget, userId: string, now = Date.now()) {
  const raw = `${target}.${Buffer.from(userId).toString("base64url")}.${now}`;
  return `${raw}.${sign(raw)}`;
}

export function checkState(state: string, target: string, userId: string, now = Date.now()) {
  const parts = state.split(".");
  if (parts.length !== 4) return false;
  const raw = parts.slice(0, 3).join(".");
  const a = Buffer.from(sign(raw));
  const b = Buffer.from(parts[3]);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
  return parts[0] === target && Buffer.from(parts[1], "base64url").toString() === userId && now - Number(parts[2]) < 15 * 60e3 && now >= Number(parts[2]);
}

const appUrl = (env: Env = process.env) => (env.APP_URL ?? env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(/\/$/, "");
/** the address registered in the network's developer app ("Authorized redirect URL") */
export const redirectUri = (network: string, env: Env = process.env) => `${appUrl(env)}/api/social/${network}/callback`;

function channel(target: string): ChannelDef {
  const c = channelOf(target);
  if (!c) throw new AppError(404, "not_found", "unknown channel");
  if (c.state !== "ready") throw new AppError(409, "conflict", `${c.label} is not built yet: ${c.note ?? ""}`);
  return c;
}

/** Where the Connect button sends Javad. */
export function connectUrl(social: SocialPublisher, target: string, userId: string, env: Env = process.env) {
  const c = channel(target);
  const n = social.network(c.network);
  if (!n) throw new AppError(409, "conflict", `${c.network} app keys are not set yet (see Cockpit › Media › Accounts)`);
  // the state carries the channel, so one callback address per network serves all its channels
  return n.authUrl(c.target, signState(c.target, userId), redirectUri(c.network, env));
}

/** The network sent Javad back with a code: store every account the sign-in covers. */
export async function finishConnect(db: Db, actor: Actor & { id: string }, social: SocialPublisher, network: string, code: string, state: string, env: Env = process.env) {
  const target = state.split(".")[0];
  const c = channel(target);
  if (c.network !== network || !checkState(state, target, actor.id)) throw new AppError(400, "invalid", "sign-in link expired or not yours: press Connect again");
  const n = social.network(c.network);
  if (!n) throw new AppError(409, "conflict", `${c.network} app keys are not set`);
  const got = await n.finish(c.target, code, redirectUri(c.network, env));
  const now = new Date();
  await db.transaction(async (tx) => {
    for (const g of got) {
      const vals = { network: c.network, tokenEnc: sealToken(g.token), subject: g.subject, name: g.name, expiresAt: g.expiresAt, connectedBy: actorRef(actor), connectedAt: now, lastError: null, lastErrorAt: null, updatedAt: now };
      await tx.insert(socialAccounts).values({ target: g.target, ...vals }).onConflictDoUpdate({ target: socialAccounts.target, set: vals });
      await emit(tx, actor, "social.connected", { type: "social_account", id: g.target }, { network: c.network, name: g.name, expiresAt: g.expiresAt?.toISOString() ?? null });
      await audit(tx, actor, "social.connected", { type: "social_account", id: g.target }, null, { network: c.network, name: g.name, subject: g.subject });
    }
  });
  return got.map((g) => ({ target: g.target, name: g.name }));
}

export async function disconnectSocial(db: Db, actor: Actor, target: string) {
  await db.transaction(async (tx) => {
    const [gone] = await tx.delete(socialAccounts).where(eq(socialAccounts.target, target)).returning({ name: socialAccounts.name });
    if (gone) await audit(tx, actor, "social.disconnected", { type: "social_account", id: target }, { name: gone.name }, null);
  });
}

/** The account's token, or null when not connected, expired or refused (its posts are then handed over or skipped). */
export async function credentialOf(db: DbOrTx, target: SocialTarget, now = new Date()): Promise<Credential | null> {
  const [a] = await db.select().from(socialAccounts).where(eq(socialAccounts.target, target));
  if (!a || a.lastError || (a.expiresAt && a.expiresAt <= now)) return null;
  const token = openToken(a.tokenEnc);
  return token ? { token, subject: a.subject, name: a.name, expiresAt: a.expiresAt } : null;
}

/** The network refused the token: mark it, tell the company (ops-watch asks Javad to reconnect). */
export async function markNeedsReconnect(db: Db, target: SocialTarget, error: string, now = new Date()) {
  const actor: Actor = { type: "system", id: "media-publish" };
  await db.transaction(async (tx) => {
    const [a] = await tx.update(socialAccounts).set({ lastError: error.slice(0, 300), lastErrorAt: now, updatedAt: now }).where(eq(socialAccounts.target, target)).returning({ name: socialAccounts.name });
    if (!a) return;
    await emit(tx, actor, "social.needs_reconnect", { type: "social_account", id: target }, { error: error.slice(0, 200) });
    await audit(tx, actor, "social.needs_reconnect", { type: "social_account", id: target }, null, { error: error.slice(0, 300) });
  });
}

export const notePosted = (db: DbOrTx, target: SocialTarget, now = new Date()) => db.update(socialAccounts).set({ lastPostAt: now }).where(eq(socialAccounts.target, target));

export const isAuthError = (e: unknown) => e instanceof SocialAuthError;

/* ───────────── one text, every channel ───────────── */

/** Cut at a paragraph (or word) so the caption fits the network, keeping room for what follows. */
function fit(text: string, max: number) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const para = cut.lastIndexOf("\n\n");
  const space = cut.lastIndexOf(" ");
  const end = para >= max * 0.6 ? para : space > 0 ? space : max - 1;
  return `${cut.slice(0, end).trimEnd()}…`;
}

/** The version of a post for one channel: its voice, its link style, its length, its hashtags. */
export function adaptFor(c: ChannelDef, p: { id: string; body: string; bodyPersonal: string | null; link: string | null; imageUrl: string | null }): ChannelPost {
  const base = (c.voice === "personal" ? p.bodyPersonal || p.body : p.body).trim();
  const tags = c.hashtags?.length ? `\n\n${c.hashtags.join(" ")}` : "";
  if (c.link === "inline") {
    const tail = p.link ? `\n\n👉 ${p.link}` : "";
    return { id: p.id, text: fit(base, c.maxChars - tail.length - tags.length) + tail + tags, link: p.link, imageUrl: p.imageUrl };
  }
  if (c.link === "bio") {
    const tail = p.link ? "\n\n🔗 Link in bio" : "";
    // Instagram links are not clickable: drop raw URLs from the text
    const clean = base.replace(/https?:\/\/\S+/g, "").replace(/👉\s*$/gm, "").trim();
    return { id: p.id, text: fit(clean, c.maxChars - tail.length - tags.length) + tail + tags, link: null, imageUrl: p.imageUrl };
  }
  return { id: p.id, text: fit(base, c.maxChars - tags.length) + tags, link: p.link, imageUrl: p.imageUrl };
}

/* ───────────── what the cockpit shows ───────────── */

export async function socialBoard(db: DbOrTx, env: Env = process.env, now = new Date()) {
  const rows = await db.select().from(socialAccounts);
  const forced = env.SOCIAL_PROVIDER?.trim() === "manual";
  return SOCIAL_CHANNELS.map((c) => {
    const a = rows.find((r) => r.target === c.target);
    const daysLeft = a?.expiresAt ? Math.floor((a.expiresAt.getTime() - now.getTime()) / DAY) : null;
    const appKeys = c.state === "ready" && networkReady(c.network, env);
    const state: "planned" | "no_app" | "manual" | "off" | "reconnect" | "expiring" | "on" =
      c.state === "planned" ? "planned" : forced ? "manual" : !appKeys ? "no_app" : !a ? "off" : a.lastError || (daysLeft !== null && daysLeft < 0) ? "reconnect" : daysLeft !== null && daysLeft <= RECONNECT_DAYS ? "expiring" : "on";
    return { ...c, state, account: a ? { name: a.name, expiresAt: a.expiresAt, daysLeft, lastPostAt: a.lastPostAt, lastError: a.lastError, connectedAt: a.connectedAt } : null };
  });
}

/** Accounts Javad must (re)connect soon: refused, expired, or expiring within RECONNECT_DAYS (ops-watch). */
export async function reconnectDue(db: DbOrTx, now = new Date()) {
  const rows = await db.select().from(socialAccounts);
  return rows
    .filter((a) => a.lastError || (a.expiresAt && a.expiresAt.getTime() - now.getTime() <= RECONNECT_DAYS * DAY))
    .map((a) => ({ target: a.target, label: channelOf(a.target)?.label ?? a.target, expired: Boolean(a.lastError) || Boolean(a.expiresAt && a.expiresAt <= now), expiresAt: a.expiresAt, error: a.lastError }));
}
