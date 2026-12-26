import { and, desc, eq, isNull, lt } from "drizzle-orm";
import type { Db, DbOrTx } from "@/db";
import { organizations, partners, personaFacts, personas, workspaceFiles } from "@/db/schema";
import { BRAND } from "@/mock/data";
import { workspaceCopy } from "@/config/workspace-copy";
import type { Actor } from "./actor";
import { realOrg } from "./demo";
import { AppError } from "./errors";
import { audit, emit } from "./events";
import { cleanFile } from "./file-clean";
import { getFile, putFile } from "./files";
import { publicOfferings } from "./public-catalog";
import { ALLOWED_FILES, MAX_FILE_BYTES } from "./redact";

/*
 * The chat workspace (Javad 2026-12-15): customers and partners do everything with us in one Claude-style
 * conversation: ask, send and receive files, see their contract and pay or get paid. This module keeps the files
 * that go back and forth (in = they sent it, out = we sent it) and what the assistant may say about our own
 * company. Money and signatures never move from the chat by themselves: the cards open the signing flow or show
 * the bank details, and a person presses the button.
 */

export type Party = { orgId: string; partnerId?: string | null };
export type IncomingFile = { name: string; type: string; bytes: Uint8Array };
export type WorkspaceFile = { id: string; name: string; direction: "in" | "out"; at: string; size: number; note: string | null; href: string };

const href = (id: string) => `/api/workspace-files/${id}`;

function check(file: IncomingFile) {
  if (!ALLOWED_FILES.includes(file.type)) throw new AppError(400, "file_type", "this kind of file is not accepted");
  if (file.bytes.byteLength === 0 || file.bytes.byteLength > MAX_FILE_BYTES) throw new AppError(400, "file_size", "the file is empty or larger than 10 MB");
}

async function save(db: Db, actor: Actor, party: Party, direction: "in" | "out", file: IncomingFile, opts: { note?: string | null; threadId?: string | null }) {
  check(file);
  const [org] = await db.select({ id: organizations.id, name: organizations.name, demo: organizations.demo }).from(organizations).where(eq(organizations.id, party.orgId));
  if (!org) throw new AppError(404, "not_found", "no such company");
  // white-label (Javad 2026-12-26): a supplier's file loses its hidden author/company details on the way in, and
  // anything we send out (often a supplier's work passed on) is cleaned again before the customer can open it
  const clean = direction === "out" || !!party.partnerId;
  const bytes = clean ? (await cleanFile(file.bytes, file.name)).bytes : file.bytes;
  file = { ...file, bytes };
  const key = await putFile(file.bytes);
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(workspaceFiles)
      .values({ orgId: party.orgId, partnerId: party.partnerId ?? null, direction, name: file.name.slice(0, 200), type: file.type, size: file.bytes.byteLength, fileKey: key, note: opts.note?.slice(0, 1000) || null, threadId: opts.threadId ?? null, createdBy: `${actor.type}:${actor.id}`, demo: org.demo })
      .returning();
    const payload = { orgId: party.orgId, partnerId: party.partnerId ?? null, company: org.name, name: row.name, note: row.note };
    await emit(tx, actor, direction === "in" ? "workspace.file_received" : "workspace.file_sent", { type: "workspace_file", id: row.id }, payload);
    await audit(tx, actor, direction === "in" ? "workspace.file_received" : "workspace.file_sent", { type: "workspace_file", id: row.id }, null, { ...payload, size: row.size, type: row.type });
    return row;
  });
}

/** A customer or partner dropped a file into the chat: kept for the team, who is told at once. */
export const receiveFile = (db: Db, actor: Actor, party: Party, file: IncomingFile, opts: { note?: string | null; threadId?: string | null } = {}) => save(db, actor, party, "in", file, opts);

/** The team sends a file into a customer's or partner's workspace (they get an email with the link). */
export const sendFileTo = (db: Db, actor: Actor, party: Party, file: IncomingFile, note?: string | null) => save(db, actor, party, "out", file, { note });

/** Every file between us and this company or partner, newest first. */
export async function filesFor(db: DbOrTx, party: Party, limit = 30): Promise<WorkspaceFile[]> {
  const rows = await db
    .select()
    .from(workspaceFiles)
    .where(party.partnerId ? and(eq(workspaceFiles.orgId, party.orgId), eq(workspaceFiles.partnerId, party.partnerId)) : and(eq(workspaceFiles.orgId, party.orgId), isNull(workspaceFiles.partnerId)))
    .orderBy(desc(workspaceFiles.createdAt))
    .limit(limit);
  return rows.map((r) => ({ id: r.id, name: r.name, direction: r.direction as "in" | "out", at: r.createdAt.toISOString(), size: r.size, note: r.note, href: href(r.id) }));
}

/**
 * Opens a file for whoever asks: the team always; the customer's own people and the partner only for their own
 * workspace. Opening by the other side marks it seen (the team's "seen" clears the inbox).
 */
export async function openWorkspaceFile(db: Db, id: string, who: { admin: boolean; orgIds: string[]; partnerId: string | null }, now = new Date()) {
  const [row] = await db.select().from(workspaceFiles).where(eq(workspaceFiles.id, id));
  if (!row) return null;
  const own = row.partnerId ? who.partnerId === row.partnerId : who.orgIds.includes(row.orgId);
  if (!who.admin && !own) return null;
  const otherSide = (row.direction === "in" && who.admin) || (row.direction === "out" && own);
  if (otherSide && !row.seenAt) await db.update(workspaceFiles).set({ seenAt: now }).where(eq(workspaceFiles.id, id));
  return { row, bytes: await getFile(row.fileKey) };
}

/** Files customers and partners sent us, for Cockpit › Workspace files (unseen first). */
export async function inboundFiles(db: Db, limit = 100) {
  const rows = await db
    .select({ f: workspaceFiles, company: organizations.name, partner: partners.name })
    .from(workspaceFiles)
    .innerJoin(organizations, eq(organizations.id, workspaceFiles.orgId))
    .leftJoin(partners, eq(partners.id, workspaceFiles.partnerId))
    .orderBy(desc(workspaceFiles.createdAt))
    .limit(limit);
  return rows.map((r) => ({ ...r.f, from: r.partner ?? r.company, side: r.f.partnerId ? "partner" : "customer", href: href(r.f.id) }));
}

/** Files they sent us that nobody of the team opened yet (older than `hours`), demo data left out. */
export async function unseenInbound(db: Db, now = new Date(), hours = 0) {
  return db
    .select({ id: workspaceFiles.id, name: workspaceFiles.name, orgId: workspaceFiles.orgId, partnerId: workspaceFiles.partnerId, createdAt: workspaceFiles.createdAt })
    .from(workspaceFiles)
    .where(and(eq(workspaceFiles.direction, "in"), isNull(workspaceFiles.seenAt), eq(workspaceFiles.demo, false), lt(workspaceFiles.createdAt, new Date(now.getTime() - hours * 36e5)), realOrg(workspaceFiles.orgId)));
}

export async function markFileSeen(db: Db, actor: Actor, id: string, now = new Date()) {
  await db.update(workspaceFiles).set({ seenAt: now }).where(and(eq(workspaceFiles.id, id), isNull(workspaceFiles.seenAt)));
  await audit(db, actor, "workspace.file_seen", { type: "workspace_file", id }, null, { at: now.toISOString() });
}

/** Everyone the team can send a file to: customers and partners (name, org, partner). */
export async function recipients(db: Db) {
  const orgs = await db.select({ id: organizations.id, name: organizations.name }).from(organizations).where(eq(organizations.kind, "customer")).orderBy(organizations.name);
  const ps = await db.select({ id: partners.id, name: partners.name, orgId: partners.orgId }).from(partners).where(eq(partners.status, "active")).orderBy(partners.name);
  return [...orgs.map((o) => ({ value: `org:${o.id}`, label: `Customer · ${o.name}` })), ...ps.flatMap((p) => (p.orgId ? [{ value: `partner:${p.id}:${p.orgId}`, label: `Partner · ${p.name}` }] : []))];
}

export function partyFrom(value: string): Party {
  const [kind, a, b] = value.split(":");
  if (kind === "org" && a) return { orgId: a };
  if (kind === "partner" && a && b) return { orgId: b, partnerId: a };
  throw new AppError(400, "bad_recipient", "pick a customer or a partner");
}

/* ───────────── What the assistant may say about us ───────────── */

const HOW_WE_WORK = [
  "We are an integrator, not a software builder: we find the right solution for a company's problem, have vetted partners set it up, and stay accountable for the result.",
  "Customers buy a result with a fixed monthly fee (and sometimes a one-off setup), never usage or tokens. A new problem gets a fixed price within 24 hours.",
  "Partners (freelancers, companies, AI agents) do the work white-label under a framework agreement: they see the customer only by code, deliver against a protocol checklist, and are paid by bank transfer after the delivery is accepted; higher levels are paid faster.",
  "Contracts are signed with a one-time code by email; payments are bank transfers (SEPA) to our account with the invoice reference. Nobody pays or signs inside the chat by itself: the chat shows what to sign or pay and the person presses the button.",
  "Every company gets a Persona, the digital twin of the company: the facts it keeps about its offers, customers, costs, contracts and people.",
];

/**
 * Our own company for the assistants: the public facts of Persona #0 (never internal costs or contracts) and the
 * catalogue with prices. Same source as the site and the MCP server, so the chat never says something else.
 */
export async function ourCompanyBrief(db: Db, lang: string) {
  const [internal] = await db.select({ id: organizations.id }).from(organizations).where(eq(organizations.kind, "internal")).limit(1);
  const [p] = internal ? await db.select({ summary: personas.summary }).from(personas).where(eq(personas.orgId, internal.id)) : [];
  const facts = internal
    ? await db
        .select({ title: personaFacts.title, detail: personaFacts.detail })
        .from(personaFacts)
        .where(and(eq(personaFacts.orgId, internal.id), eq(personaFacts.status, "active"), eq(personaFacts.visibility, "public")))
        .limit(30)
    : [];
  const catalogue = await publicOfferings(db).catch(() => ({ offerings: [] as Awaited<ReturnType<typeof publicOfferings>>["offerings"] }));
  const name = (n: unknown) => (n && typeof n === "object" ? ((n as Record<string, string>)[lang] ?? (n as Record<string, string>).en ?? Object.values(n as Record<string, string>)[0]) : String(n ?? ""));
  return {
    name: BRAND,
    summary: p?.summary?.[lang] ?? p?.summary?.en ?? null,
    facts: facts.map((f) => (f.detail ? `${f.title}: ${f.detail.slice(0, 200)}` : f.title)),
    howWeWork: HOW_WE_WORK,
    offerings: catalogue.offerings.slice(0, 25).map((o) => ({ name: name(o.name), setupEur: o.setupEur, monthlyEur: o.monthlyEur })),
  };
}

/** The chat's answer to a dropped file: saved for the team, then the files between us. */
export async function workspaceFileReply(db: Db, actor: Actor, party: Party, lang: string, file: IncomingFile, note: string | null, threadId: string | null) {
  const row = await receiveFile(db, actor, party, file, { note, threadId });
  const files = await filesFor(db, party);
  // a customer's document can also teach their Persona (company file); the customer presses the button
  const teach = party.partnerId ? [] : [{ type: "teach" as const, data: { fileId: row.id, name: row.name } }];
  return { text: workspaceCopy(lang).fileGot.replace("{name}", row.name), cards: [...teach, { type: "files" as const, data: files }] };
}

/** A customer's own workspace file, for the Persona reader (never another company's). */
export async function ownFile(db: Db, orgId: string, id: string) {
  const [row] = await db.select().from(workspaceFiles).where(and(eq(workspaceFiles.id, id), eq(workspaceFiles.orgId, orgId), isNull(workspaceFiles.partnerId)));
  return row ? { name: row.name, type: row.type, bytes: await getFile(row.fileKey) } : null;
}
