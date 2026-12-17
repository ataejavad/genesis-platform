import { and, desc, eq, inArray, isNotNull, ne, or } from "drizzle-orm";
import { z } from "zod";
import type { Db, DbOrTx } from "@/db";
import { customApps, organizations, partners, projects, subscriptions } from "@/db/schema";
import { appAccessFor, type Viewer } from "@/providers/app-access";
import type { Actor } from "./actor";
import { realOrg, realPartner } from "./demo";
import { AppError, notFound } from "./errors";
import { audit, emit } from "./events";

/*
 * My apps (Javad 2026-12-17). Some customers need something only for them: a finance dashboard, a customer list, a
 * form, a small piece of software, or a white-label app we resell. It is delivered as one more card in "My apps"
 * of their portal and opens inside our portal, under our brand:
 *   - the customer sees the result it gives (name, summary, status), never the vendor or its address;
 *   - it opens through our launch link (/api/apps/<id>/open), which checks who asks and signs them in through the
 *     access adapter (src/providers/app-access), so the vendor or supplier behind it is swapped by editing one row;
 *   - a supplier sees two lists: tools we give them to work with us, and the apps they run for our customers
 *     (project code only, with their own admin link), never the customer's name;
 *   - "live" is a promise: the customer is told in the chat and by email; ops-watch flags an app left in testing
 *     and a live app nobody opens (the customer pays for something unused: churn risk).
 * Fees stay on the subscription (sell results, not tools); the app only points at it.
 */

export const APP_KINDS = ["dashboard", "form", "software", "white_label", "automation"] as const;
export const APP_STATUS = ["building", "testing", "live", "paused", "retired"] as const;
export const OPEN_MODES = ["frame", "tab"] as const;
export type AppStatus = (typeof APP_STATUS)[number];

/** Chat words for "my apps" in four languages (portal and partner chat). */
export const APPS_RULE = /\b(my|our) apps?\b|\bapps?\b|le (mie|nostre) app|\bdashboard|cruscott|meine apps|unsere apps|(برنامه|اپ).?(هایم|هامون|های ?(من|ما)|ها ?(ی ?)?(من|ما))|داشبورد/;

/** Limits the watcher uses (days). */
export const APPS_WATCH = { testingDays: 5, unusedDays: 14 };

const url = z
  .string()
  .trim()
  .max(2000)
  .refine((s) => /^https:\/\/[^\s]+$/i.test(s) || /^\/(?!\/)[^\s]*$/.test(s), "an https:// address or one of our own paths (/…)");
const optUrl = z.preprocess((v) => (v === "" ? undefined : v), url.optional());
const optId = z.preprocess((v) => (v === "" || v == null ? undefined : v), z.uuid().optional());

export const appInput = z.object({
  audience: z.enum(["customer", "partner"]),
  orgId: optId,
  partnerId: optId,
  name: z.string().trim().min(2).max(80),
  summary: z.string().trim().max(300).default(""),
  icon: z.string().trim().min(1).max(8).default("🧩"),
  kind: z.enum(APP_KINDS),
  open: z.enum(OPEN_MODES).default("frame"),
  url,
  access: z.enum(["link", "signed"]).default("link"),
  vendor: z.preprocess((v) => (v === "" ? undefined : v), z.string().trim().max(80).optional()),
  adminUrl: optUrl,
  subscriptionId: optId,
  projectId: optId,
});
export type AppInput = z.input<typeof appInput>;

/** What a customer or supplier may see of an app: no vendor, no real address. */
export type AppView = {
  id: string;
  name: string;
  summary: string;
  icon: string;
  kind: string;
  open: string;
  status: AppStatus;
  opens: number;
  lastOpenedAt: string | null;
  href: string;
  launch: string;
};
export type PartnerRunView = AppView & { projectCode: string | null; adminUrl: string | null };

const launchPath = (id: string) => `/api/apps/${id}/open`;
/** Statuses the person can open: a live app, and one in testing (they test it with us). */
export const canOpen = (s: string) => s === "live" || s === "testing";

function view(r: typeof customApps.$inferSelect, base: string): AppView {
  return { id: r.id, name: r.name, summary: r.summary, icon: r.icon, kind: r.kind, open: r.open, status: r.status as AppStatus, opens: r.opens, lastOpenedAt: r.lastOpenedAt?.toISOString() ?? null, href: `${base}/${r.id}`, launch: launchPath(r.id) };
}

const order = (a: { status: string }, b: { status: string }) => APP_STATUS.indexOf(a.status as AppStatus) - APP_STATUS.indexOf(b.status as AppStatus);
const rank = (s: string) => (s === "live" ? 0 : s === "testing" ? 1 : s === "building" ? 2 : 3);

/** A customer's apps (My apps in the portal), ready first; retired ones left out. */
export async function appsForOrg(db: DbOrTx, orgId: string): Promise<AppView[]> {
  const rows = await db.select().from(customApps).where(and(eq(customApps.audience, "customer"), eq(customApps.orgId, orgId), ne(customApps.status, "retired"))).orderBy(desc(customApps.createdAt));
  return rows.sort((a, b) => rank(a.status) - rank(b.status)).map((r) => view(r, "/portal/apps"));
}

/** A supplier's two lists: tools we gave them, and the customer apps they build or run (project code only). */
export async function appsForPartner(db: DbOrTx, partnerId: string): Promise<{ tools: AppView[]; runs: PartnerRunView[] }> {
  const rows = await db
    .select({ a: customApps, code: projects.code })
    .from(customApps)
    .leftJoin(projects, eq(projects.id, customApps.projectId))
    .where(and(eq(customApps.partnerId, partnerId), ne(customApps.status, "retired")))
    .orderBy(desc(customApps.createdAt));
  const tools = rows.filter((r) => r.a.audience === "partner").sort((x, y) => rank(x.a.status) - rank(y.a.status)).map((r) => view(r.a, "/partner/apps"));
  const runs = rows
    .filter((r) => r.a.audience === "customer")
    .sort((x, y) => order(x.a, y.a))
    .map((r) => ({ ...view(r.a, "/partner/apps"), href: "", launch: "", projectCode: r.code, adminUrl: r.a.adminUrl }));
  return { tools, runs };
}

/** One app for its own customer or supplier (the page that shows it inside our frame), else null. */
export async function appFor(db: DbOrTx, id: string, who: { orgId?: string | null; partnerId?: string | null }): Promise<AppView | null> {
  const [r] = await db.select().from(customApps).where(eq(customApps.id, id));
  if (!r || r.status === "retired" || !owns(r, who)) return null;
  return view(r, r.audience === "partner" ? "/partner/apps" : "/portal/apps");
}

function owns(r: typeof customApps.$inferSelect, who: { orgId?: string | null; partnerId?: string | null }) {
  return r.audience === "customer" ? Boolean(who.orgId) && r.orgId === who.orgId : Boolean(who.partnerId) && r.partnerId === who.partnerId;
}

/**
 * The launch link: checks the person may open it (their own company's app, or the team), counts the opening and
 * returns where to send them, signed in by the app's access adapter. Null = not theirs or not open yet.
 */
export async function launchApp(db: Db, id: string, who: { userId: string; email: string; name: string; lang: string; orgIds: string[]; partnerId: string | null; admin?: boolean }, now = new Date()) {
  const [r] = await db.select().from(customApps).where(eq(customApps.id, id));
  if (!r) return null;
  const orgId = r.orgId && who.orgIds.includes(r.orgId) ? r.orgId : null;
  const mine = owns(r, { orgId, partnerId: who.partnerId });
  if (!who.admin && (!mine || !canOpen(r.status))) return null;
  // the team previewing it is not use by the customer
  if (mine) await db.update(customApps).set({ opens: r.opens + 1, lastOpenedAt: now }).where(eq(customApps.id, id));
  const viewer: Viewer = { userId: who.userId, email: who.email, name: who.name, lang: who.lang, orgId: r.orgId, partnerId: r.audience === "partner" ? r.partnerId : null };
  const target = r.url.startsWith("/") ? r.url : appAccessFor(r.access).launch({ id: r.id, url: r.url, access: r.access }, viewer, now);
  return { url: target, name: r.name };
}

async function check(db: DbOrTx, v: z.infer<typeof appInput>) {
  if (v.audience === "customer" && !v.orgId) throw new AppError(400, "invalid", "pick the customer");
  if (v.audience === "partner" && !v.partnerId) throw new AppError(400, "invalid", "pick the supplier");
  let demo = false;
  if (v.orgId) {
    const [o] = await db.select({ demo: organizations.demo }).from(organizations).where(eq(organizations.id, v.orgId));
    if (!o) throw notFound("customer");
    demo ||= o.demo;
  }
  if (v.partnerId) {
    const [p] = await db.select({ demo: partners.demo }).from(partners).where(eq(partners.id, v.partnerId));
    if (!p) throw notFound("supplier");
    demo ||= p.demo;
  }
  if (v.subscriptionId) {
    const [s] = await db.select({ orgId: subscriptions.orgId }).from(subscriptions).where(eq(subscriptions.id, v.subscriptionId));
    if (!s || s.orgId !== v.orgId) throw new AppError(400, "invalid", "that service belongs to another customer");
  }
  if (v.projectId && v.orgId) {
    const [p] = await db.select({ orgId: projects.orgId }).from(projects).where(eq(projects.id, v.projectId));
    if (!p || p.orgId !== v.orgId) throw new AppError(400, "invalid", "that project belongs to another customer");
  }
  return demo;
}

/** The team adds an app for a customer or a supplier (status building). */
export async function createApp(db: Db, actor: Actor, raw: unknown) {
  const p = appInput.safeParse(raw);
  if (!p.success) throw new AppError(400, "invalid", p.error.issues[0]?.message ?? "invalid input");
  const v = { ...p.data, orgId: p.data.audience === "partner" ? undefined : p.data.orgId };
  return db.transaction(async (tx) => {
    const demo = await check(tx, v);
    const [row] = await tx
      .insert(customApps)
      .values({ audience: v.audience, orgId: v.orgId ?? null, partnerId: v.partnerId ?? null, name: v.name, summary: v.summary, icon: v.icon, kind: v.kind, open: v.open, url: v.url, access: v.access, vendor: v.vendor ?? null, adminUrl: v.adminUrl ?? null, subscriptionId: v.subscriptionId ?? null, projectId: v.projectId ?? null, demo, createdBy: `${actor.type}:${actor.id}` })
      .returning();
    const payload = { audience: row.audience, orgId: row.orgId, partnerId: row.partnerId, name: row.name, kind: row.kind };
    await emit(tx, actor, "app.created", { type: "custom_app", id: row.id }, payload);
    await audit(tx, actor, "app.created", { type: "custom_app", id: row.id }, null, { ...payload, vendor: row.vendor, access: row.access, open: row.open });
    return row;
  });
}

/** Edit what an app is and where it lives (swapping the vendor = a new url/vendor here; the customer sees no change). */
export async function updateApp(db: Db, actor: Actor, id: string, raw: unknown) {
  const p = appInput.safeParse(raw);
  if (!p.success) throw new AppError(400, "invalid", p.error.issues[0]?.message ?? "invalid input");
  const v = { ...p.data, orgId: p.data.audience === "partner" ? undefined : p.data.orgId };
  return db.transaction(async (tx) => {
    const [before] = await tx.select().from(customApps).where(eq(customApps.id, id));
    if (!before) throw notFound("app");
    const demo = await check(tx, v);
    const [row] = await tx
      .update(customApps)
      .set({ audience: v.audience, orgId: v.orgId ?? null, partnerId: v.partnerId ?? null, name: v.name, summary: v.summary, icon: v.icon, kind: v.kind, open: v.open, url: v.url, access: v.access, vendor: v.vendor ?? null, adminUrl: v.adminUrl ?? null, subscriptionId: v.subscriptionId ?? null, projectId: v.projectId ?? null, demo })
      .where(eq(customApps.id, id))
      .returning();
    // a new vendor or supplier behind the same app is a swap other parts of the company care about
    if (before.vendor !== row.vendor || before.url !== row.url || before.partnerId !== row.partnerId) {
      await emit(tx, actor, "app.supplier_changed", { type: "custom_app", id }, { orgId: row.orgId, partnerId: row.partnerId, fromPartner: before.partnerId, name: row.name });
    }
    await audit(tx, actor, "app.updated", { type: "custom_app", id }, { vendor: before.vendor, url: before.url, partnerId: before.partnerId, name: before.name }, { vendor: row.vendor, url: row.url, partnerId: row.partnerId, name: row.name });
    return row;
  });
}

/** building → testing → live → paused | retired. The first time it goes live the customer is told (chat + email). */
export async function setAppStatus(db: Db, actor: Actor, id: string, status: AppStatus, now = new Date()) {
  if (!APP_STATUS.includes(status)) throw new AppError(400, "invalid", "unknown status");
  return db.transaction(async (tx) => {
    const [before] = await tx.select().from(customApps).where(eq(customApps.id, id));
    if (!before) throw notFound("app");
    if (before.status === status) return before;
    const first = status === "live" && !before.liveAt;
    const [row] = await tx.update(customApps).set({ status, statusAt: now, liveAt: first ? now : before.liveAt }).where(eq(customApps.id, id)).returning();
    const payload = { audience: row.audience, orgId: row.orgId, partnerId: row.partnerId, name: row.name, from: before.status, to: status, first };
    await emit(tx, actor, status === "live" ? "app.live" : "app.status_changed", { type: "custom_app", id }, payload);
    await audit(tx, actor, "app.status", { type: "custom_app", id }, { status: before.status }, { status });
    return row;
  });
}

/** Cockpit › My apps: every app with whose it is, behind what and how it is used. */
export async function appBoard(db: Db) {
  const rows = await db
    .select({ a: customApps, company: organizations.name, partner: partners.name, code: projects.code, product: subscriptions.product })
    .from(customApps)
    .leftJoin(organizations, eq(organizations.id, customApps.orgId))
    .leftJoin(partners, eq(partners.id, customApps.partnerId))
    .leftJoin(projects, eq(projects.id, customApps.projectId))
    .leftJoin(subscriptions, eq(subscriptions.id, customApps.subscriptionId))
    .orderBy(desc(customApps.createdAt));
  return rows.map((r) => ({ ...r.a, company: r.company, partner: r.partner, projectCode: r.code, product: r.product }));
}

/** Who the team can add an app for: customers (with their services and projects) and active suppliers. */
export async function appTargets(db: Db) {
  const [orgs, ps, subs, prj] = await Promise.all([
    db.select({ id: organizations.id, name: organizations.name }).from(organizations).where(eq(organizations.kind, "customer")).orderBy(organizations.name),
    db.select({ id: partners.id, name: partners.name }).from(partners).where(inArray(partners.status, ["active", "paused"])).orderBy(partners.name),
    db.select({ id: subscriptions.id, orgId: subscriptions.orgId, product: subscriptions.product, plan: subscriptions.plan }).from(subscriptions).where(eq(subscriptions.status, "active")),
    db.select({ id: projects.id, orgId: projects.orgId, code: projects.code, title: projects.title }).from(projects).where(isNotNull(projects.orgId)),
  ]);
  const name = new Map(orgs.map((o) => [o.id, o.name]));
  return {
    customers: orgs,
    partners: ps,
    subscriptions: subs.map((s) => ({ id: s.id, label: `${name.get(s.orgId) ?? "?"} · ${s.product} (${s.plan})` })),
    projects: prj.map((p) => ({ id: p.id, label: `${p.code} · ${name.get(p.orgId!) ?? "?"} · ${p.title}` })),
  };
}

/**
 * What stopped moving (ops-watch): an app in testing longer than APPS_WATCH.testingDays (the customer waits for
 * it), and a live app nobody opened for APPS_WATCH.unusedDays (paid and unused: they will cancel). Demo left out.
 */
export async function stuckApps(db: Db, now = new Date()) {
  const day = 864e5;
  const rows = await db
    .select({ a: customApps, company: organizations.name, partner: partners.name })
    .from(customApps)
    .leftJoin(organizations, eq(organizations.id, customApps.orgId))
    .leftJoin(partners, eq(partners.id, customApps.partnerId))
    .where(and(eq(customApps.demo, false), or(eq(customApps.status, "testing"), eq(customApps.status, "live")), realOrg(customApps.orgId), realPartner(customApps.partnerId)));
  const testing = rows.filter((r) => r.a.status === "testing" && now.getTime() - r.a.statusAt.getTime() > APPS_WATCH.testingDays * day);
  const unused = rows.filter((r) => r.a.status === "live" && r.a.audience === "customer" && now.getTime() - (r.a.lastOpenedAt ?? r.a.liveAt ?? r.a.statusAt).getTime() > APPS_WATCH.unusedDays * day);
  const who = (r: (typeof rows)[number]) => (r.a.audience === "customer" ? (r.company ?? "a customer") : (r.partner ?? "a supplier"));
  return {
    testing: testing.map((r) => ({ id: r.a.id, name: r.a.name, who: who(r), days: Math.floor((now.getTime() - r.a.statusAt.getTime()) / day) })),
    unused: unused.map((r) => ({ id: r.a.id, name: r.a.name, who: who(r), days: Math.floor((now.getTime() - (r.a.lastOpenedAt ?? r.a.liveAt ?? r.a.statusAt).getTime()) / day), never: !r.a.lastOpenedAt })),
  };
}

/** Cockpit › Systems KPI: apps live, used in the last 30 days, waiting (building/testing). Demo left out. */
export async function appsKpi(db: Db, now = new Date()) {
  const rows = await db.select({ status: customApps.status, last: customApps.lastOpenedAt, audience: customApps.audience }).from(customApps).where(eq(customApps.demo, false));
  const live = rows.filter((r) => r.status === "live");
  return { live: live.length, used30: live.filter((r) => r.last && now.getTime() - r.last.getTime() < 30 * 864e5).length, waiting: rows.filter((r) => r.status === "building" || r.status === "testing").length };
}
