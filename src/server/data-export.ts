import { strToU8, zipSync, type Zippable } from "fflate";
import { and, asc, eq, inArray, isNotNull, or } from "drizzle-orm";
import type { Db, DbOrTx } from "@/db";
import {
  apiKeys,
  brainConnections,
  brainItems,
  changeRequests,
  checkups,
  complaints,
  contracts,
  customApps,
  customerApprovals,
  customerRequests,
  customRequests,
  goals,
  invoices,
  marketplaceListings,
  marketplaceRequests,
  memberships,
  milestones,
  missions,
  offerings,
  orders,
  organizations,
  outcomes,
  personaIntakes,
  portalMessages,
  portalThreads,
  projectInputs,
  projects,
  roomMembers,
  roomMessages,
  rooms,
  subscriptions,
  user,
  workspaceFiles,
} from "@/db/schema";
import { areaName, personaModule, tr } from "@/config/persona-modules";
import { exportCopy, fill } from "@/config/export-copy";
import type { Actor } from "./actor";
import { audit, emit } from "./events";
import { getFile } from "./files";
import { personaExport } from "./persona";

/*
 * "Everything you built here is yours" (Javad 2026-12-17; GDPR art. 15 + 20 data portability).
 * One download holds the company's Persona (readable for any AI, open JSON format, public schema.org profile), every
 * record we keep about the company, CSV tables and the files themselves. Left out on purpose: what is ours, not theirs
 * (internal costs, margins, risk notes, partner identities behind white-label aliases) and secrets (key hashes, app
 * tokens). Files that do not fit one download (hosting response limits) go into further parts.
 */

export const PERSONA_FORMAT = { format: "legendpartner.persona", version: 1 } as const;

/** Bytes of files per download part (Vercel answers at most ~4.5 MB; a real server can raise EXPORT_PART_MB). */
export const partBytes = (env: Record<string, string | undefined> = process.env) => Math.max(1, Number(env.EXPORT_PART_MB) || 4) * 1024 * 1024;

const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);

/** Every record about the company, as the company may see it. */
export async function exportData(db: DbOrTx, orgId: string) {
  const [org] = await db.select().from(organizations).where(eq(organizations.id, orgId));
  const [subs, outs, gs, apps, reqs, members, threads, checks, companyFile] = await Promise.all([
    db.select().from(subscriptions).where(eq(subscriptions.orgId, orgId)),
    db.select().from(outcomes).where(eq(outcomes.orgId, orgId)),
    db.select().from(goals).where(eq(goals.orgId, orgId)),
    db.select().from(customerApprovals).where(eq(customerApprovals.orgId, orgId)),
    db.select().from(customerRequests).where(eq(customerRequests.orgId, orgId)),
    db.select({ name: user.name, email: user.email, role: memberships.role }).from(memberships).innerJoin(user, eq(user.id, memberships.userId)).where(eq(memberships.orgId, orgId)),
    db.select().from(portalThreads).where(eq(portalThreads.orgId, orgId)),
    db.select().from(checkups).where(eq(checkups.orgId, orgId)),
    personaExport(db, orgId),
  ]);
  const msgs = threads.length ? await db.select().from(portalMessages).where(inArray(portalMessages.threadId, threads.map((t) => t.id))) : [];

  const [projs, ords, ctrs, invs, comps, wfiles, inputs, intakes, conns, items, keys, listings, mreqs, creqs, miss, rms] = await Promise.all([
    db.select().from(projects).where(eq(projects.orgId, orgId)).orderBy(asc(projects.startedAt)),
    db.select().from(orders).where(eq(orders.orgId, orgId)),
    db.select().from(contracts).where(and(eq(contracts.orgId, orgId), eq(contracts.kind, "customer"))),
    db.select().from(invoices).where(eq(invoices.orgId, orgId)).orderBy(asc(invoices.createdAt)),
    db.select().from(complaints).where(eq(complaints.orgId, orgId)),
    db.select().from(workspaceFiles).where(and(eq(workspaceFiles.orgId, orgId))).orderBy(asc(workspaceFiles.createdAt)),
    db.select().from(projectInputs).where(eq(projectInputs.orgId, orgId)).orderBy(asc(projectInputs.createdAt)),
    db.select().from(personaIntakes).where(eq(personaIntakes.orgId, orgId)).orderBy(asc(personaIntakes.createdAt)),
    db.select().from(brainConnections).where(eq(brainConnections.orgId, orgId)),
    db.select().from(brainItems).where(eq(brainItems.orgId, orgId)),
    db.select().from(apiKeys).where(eq(apiKeys.orgId, orgId)),
    db.select().from(marketplaceListings).where(eq(marketplaceListings.orgId, orgId)),
    db.select().from(marketplaceRequests).where(eq(marketplaceRequests.orgId, orgId)),
    db.select().from(customRequests).where(eq(customRequests.orgId, orgId)),
    db.select().from(missions).where(eq(missions.orgId, orgId)),
    db.select().from(rooms).where(eq(rooms.orgId, orgId)).orderBy(asc(rooms.createdAt)),
  ]);
  const [packs, apps2] = await Promise.all([
    db.select().from(offerings).where(eq(offerings.orgId, orgId)),
    db.select().from(customApps).where(eq(customApps.orgId, orgId)),
  ]);
  const projectIds = projs.map((p) => p.id);
  const [mss, chs] = projectIds.length
    ? await Promise.all([
        db.select().from(milestones).where(inArray(milestones.projectId, projectIds)).orderBy(asc(milestones.seq)),
        db.select().from(changeRequests).where(inArray(changeRequests.projectId, projectIds)),
      ])
    : [[], []];
  const roomIds = rms.map((r) => r.id);
  const [rmembers, rmsgs] = roomIds.length
    ? await Promise.all([
        db.select().from(roomMembers).where(inArray(roomMembers.roomId, roomIds)),
        // what the company saw: its own messages, and what reached it from the other side
        db
          .select()
          .from(roomMessages)
          .where(and(inArray(roomMessages.roomId, roomIds), or(eq(roomMessages.side, "customer"), and(eq(roomMessages.status, "delivered"), inArray(roomMessages.audience, ["all", "customer"])))))
          .orderBy(asc(roomMessages.createdAt)),
      ])
    : [[], []];
  const alias = new Map(rmembers.map((m) => [m.id, m]));

  return {
    exportedAt: new Date().toISOString(),
    ...PERSONA_FORMAT,
    organization: org ? { name: org.name, slug: org.slug, country: org.country, industry: org.industry, locale: org.locale, baselineEur: org.baselineEur, createdAt: org.createdAt } : null,
    companyFile,
    members,
    // the supplier behind a service stays white-label (company rule); what was bought is all here
    subscriptions: subs.map(({ supplier: _s, supplierSince: _ss, ...s }) => s),
    outcomes: outs,
    goals: gs,
    approvals: apps,
    requests: reqs,
    conversations: threads.map((t) => ({ ...t, messages: msgs.filter((m) => m.threadId === t.id) })),
    checkups: checks,
    orders: ords.map((o) => ({ id: o.id, packageSlug: o.packageSlug, source: o.source, company: o.company, email: o.email, vat: o.vat, vatValid: o.vatValid, country: o.country, industry: o.industry, note: o.note, status: o.status, priceEur: o.priceEur, days: o.days, scope: o.scope, depositEur: o.depositEur, projectId: o.projectId, contractId: o.contractId, createdAt: o.createdAt })),
    projects: projs.map((p) => ({
      id: p.id, code: p.code, title: p.title, packageSlug: p.packageSlug, status: p.status, priceEur: p.priceEur, monthlyEur: p.monthlyEur, language: p.language, startedAt: p.startedAt, dueAt: p.dueAt, closedAt: p.closedAt,
      milestones: mss.filter((m) => m.projectId === p.id).map((m) => ({ seq: m.seq, title: m.title, amountEur: m.amountEur, status: m.status, dueAt: m.dueAt, readyAt: m.readyAt, acceptedAt: m.acceptedAt, acceptedBy: m.acceptedBy, revisions: m.revisions, rating: m.rating, ratingNote: m.ratingNote })),
      changeRequests: chs.filter((c) => c.projectId === p.id).map((c) => ({ text: c.text, priceEur: c.priceEur, days: c.days, status: c.status, createdAt: c.createdAt })),
      materials: inputs.filter((i) => i.projectId === p.id).map((i) => ({ id: i.id, label: i.label, source: i.source, text: i.text, fileName: i.fileName, fileType: i.fileType, fileSize: i.fileSize, createdAt: i.createdAt })),
    })),
    contracts: ctrs.map((c) => ({ id: c.id, title: c.title, jurisdiction: c.jurisdiction, language: c.language, templateVersion: c.templateVersion, body: c.body, onerous: c.onerous, summary: c.summary, amountEur: c.amountEur, monthlyEur: c.monthlyEur, depositEur: c.depositEur, status: c.status, signerName: c.signerName, signerEmail: c.signerEmail, evidence: c.evidence, signedAt: c.signedAt, createdAt: c.createdAt })),
    invoices: invs.map((i) => ({ id: i.id, kind: i.kind, title: i.title, period: i.period, number: i.number, netEur: i.netEur, vatRate: i.vatRate, vatEur: i.vatEur, totalEur: i.totalEur, currency: i.currency, vatNote: i.vatNote, reference: i.reference, status: i.status, dueAt: i.dueAt, paidAt: i.paidAt, issuedAt: i.issuedAt })),
    complaints: comps.map((c) => ({ text: c.text, status: c.status, dueAt: c.dueAt, resolvedAt: c.resolvedAt, note: c.note, createdAt: c.createdAt })),
    files: wfiles.map((f) => ({ id: f.id, direction: f.direction, name: f.name, type: f.type, size: f.size, note: f.note, createdAt: f.createdAt })),
    personaSources: intakes.map((i) => ({ id: i.id, kind: i.kind, label: i.label, status: i.status, suggested: i.suggested, createdAt: i.createdAt })),
    connectedApps: conns.map((c) => ({ connector: c.connector, provider: c.provider, direction: c.direction, status: c.status, label: c.label, lastSyncAt: c.lastSyncAt, createdAt: c.createdAt, items: items.filter((it) => it.connectionId === c.id).map((it) => ({ kind: it.kind, title: it.title, detail: it.detail, who: it.who, ref: it.ref, at: it.at })) })),
    apiKeys: keys.map((k) => ({ name: k.name, prefix: k.prefix, scopes: k.scopes, lastUsedAt: k.lastUsedAt, revokedAt: k.revokedAt, createdAt: k.createdAt })),
    marketplace: {
      listings: listings.map((l) => ({ slug: l.slug, name: l.name, country: l.country, industry: l.industry, region: l.region, offers: l.offers, needs: l.needs, website: l.website, contactEmail: l.contactEmail, status: l.status, consentText: l.consentText, consentAt: l.consentAt })),
      requestsReceived: mreqs.map((r) => ({ need: r.need, fromCompany: r.fromCompany, country: r.country, via: r.via, status: r.status, createdAt: r.createdAt })),
    },
    dedicatedRequests: creqs.map((r) => ({ area: r.area, outcome: r.outcome, problem: r.problem, size: r.size, timing: r.timing, status: r.status, diagnosisEur: r.diagnosisEur, reply: r.reply, createdAt: r.createdAt })),
    // the package cards the company built from its Persona (white-label link to a supplier stays ours)
    packages: packs.map((o) => ({ side: o.side, title: o.title, includes: o.includes, outcome: o.outcome, forWhom: o.forWhom, process: o.process, priceModel: o.priceModel, priceEur: o.priceEur, deliveryDays: o.deliveryDays, lang: o.lang, status: o.status, public: o.public, createdAt: o.createdAt })),
    // apps built for the company: where they live, so it keeps using them after leaving (admin access on request)
    apps: apps2.map((a) => ({ name: a.name, summary: a.summary, kind: a.kind, url: a.url, status: a.status, liveAt: a.liveAt, createdAt: a.createdAt })),
    missions: miss.map((m) => ({ id: m.id, title: m.title, need: m.need, maxPriceEur: m.maxPriceEur, byDate: m.byDate, status: m.status, createdAt: m.createdAt })),
    rooms: rms.map((r) => ({
      id: r.id, kind: r.kind, title: r.title, status: r.status, missionId: r.missionId, projectId: r.projectId, createdAt: r.createdAt, closedAt: r.closedAt,
      members: rmembers.filter((m) => m.roomId === r.id).map((m) => ({ side: m.side, kind: m.kind, name: m.alias, status: m.status })),
      messages: rmsgs
        .filter((m) => m.roomId === r.id)
        .map((m) => {
          const own = m.side === "customer";
          const from = m.memberId ? alias.get(m.memberId) : undefined;
          return { at: m.createdAt, side: m.side, authorKind: m.authorKind, author: own ? m.authorName : (from?.alias ?? m.side), text: own ? m.body : m.shown, ...(own && m.status !== "delivered" ? { status: m.status, note: m.note } : {}) };
        }),
    })),
  };
}

export type DataExport = Awaited<ReturnType<typeof exportData>>;

/* ───────────── The Persona, portable ───────────── */

type CompanyFile = NonNullable<DataExport["companyFile"]>;

/** Open Persona format (documented in README): no internal ids, only what describes the company. */
export function personaJson(org: DataExport["organization"], p: CompanyFile | null) {
  const people = p?.people ?? [];
  const name = new Map(people.map((x) => [x.id, x.name]));
  return {
    ...PERSONA_FORMAT,
    company: { name: org?.name ?? null, country: org?.country ?? null, industry: org?.industry ?? null, nace: p?.nace ?? null, sizeClass: p?.sizeClass ?? null },
    summary: p?.summary ?? {},
    stage: p?.stage ?? null,
    revision: p?.version ?? null,
    facts: (p?.facts ?? [])
      .filter((f) => f.status === "active" || f.status === "suggested")
      .map((f) => ({ area: f.area, kind: f.kind, title: f.title, detail: f.detail, data: f.data, amountEur: f.amountEur, dueAt: iso(f.dueAt), source: f.source, basis: f.basis, status: f.status, visibility: f.visibility, since: iso(f.createdAt) })),
    history: (p?.facts ?? []).filter((f) => f.status === "superseded").map((f) => ({ area: f.area, kind: f.kind, title: f.title, detail: f.detail, until: iso(f.createdAt) })),
    people: people.map((x) => ({ name: x.name, role: x.role, kind: x.kind, manager: x.managerId ? (name.get(x.managerId) ?? null) : null, isManager: x.isManager, active: x.active })),
    tasks: (p?.tasks ?? []).map((t) => ({ module: t.module, title: t.title, why: t.why, assignee: t.assigneeId ? (name.get(t.assigneeId) ?? null) : null, status: t.status, dueAt: iso(t.dueAt), doneAt: iso(t.doneAt) })),
    modules: (p?.modules ?? []).map((m) => ({ module: m.module, state: m.state, since: iso(m.since) })),
  };
}

/** The Persona as one document a person reads and any AI assistant takes as context. */
export function personaMarkdown(org: DataExport["organization"], p: CompanyFile | null, lang: string) {
  const t = exportCopy(lang);
  const j = personaJson(org, p);
  const company = org?.name ?? "";
  const out = [`# ${fill(t.profile, { company })}`, "", `> ${t.profileHint}`, "", `## ${t.company}`, ""];
  const fl = t.fields;
  for (const [k, v] of [[fl.name, company], [fl.country, j.company.country], [fl.industry, j.company.industry], [fl.nace, j.company.nace], [fl.size, j.company.sizeClass]] as const) if (v) out.push(`- **${k}:** ${v}`);
  const src = (s: string) => t.sources[s.split(":")[0]] ?? s;
  const summary = j.summary[lang] ?? j.summary.en ?? Object.values(j.summary)[0];
  if (summary) out.push("", `## ${t.summary}`, "", summary);
  const byArea = new Map<string, typeof j.facts>();
  for (const f of j.facts) byArea.set(f.area, [...(byArea.get(f.area) ?? []), f]);
  for (const [area, facts] of byArea) {
    out.push("", `## ${areaName(area, lang)}`, "");
    for (const f of facts) {
      const bits = [f.amountEur != null ? `€${f.amountEur}` : "", f.dueAt ? `${t.due} ${f.dueAt.slice(0, 10)}` : "", `${t.source}: ${src(f.source)}`, t.visibility[f.visibility] ?? f.visibility].filter(Boolean);
      out.push(`- **${f.title}**${f.detail ? `: ${f.detail.replace(/\s+/g, " ")}` : ""} _(${bits.join(" · ")})_`);
    }
  }
  const team = j.people.filter((x) => x.active);
  if (team.length) out.push("", `## ${t.team}`, "", ...team.map((x) => `- ${x.name}: ${x.role}${x.kind !== "human" ? ` (${x.kind})` : ""}${x.isManager ? " ★" : ""}`));
  const mods = j.modules.filter((m) => m.state === "active");
  if (mods.length) out.push("", `## ${t.modules}`, "", ...mods.map((m) => { const d = personaModule(m.module); return `- ${d ? tr(d.name, lang) : m.module}`; }));
  const open = j.tasks.filter((x) => !["done", "rejected"].includes(x.status));
  if (open.length) out.push("", `## ${t.tasks}`, "", ...open.map((x) => `- ${x.title}${x.assignee ? ` → ${x.assignee}` : ""}${x.dueAt ? ` (${t.due} ${x.dueAt.slice(0, 10)})` : ""}`));
  return out.join("\n") + "\n";
}

/** Only what the company made public, as schema.org data search engines and AI agents read. */
export function publicProfile(org: DataExport["organization"], p: CompanyFile | null) {
  const pub = (p?.facts ?? []).filter((f) => f.visibility === "public" && f.status === "active");
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: org?.name,
    ...(org?.country ? { address: { "@type": "PostalAddress", addressCountry: org.country } } : {}),
    ...(p?.summary?.en ? { description: p.summary.en } : {}),
    ...(p?.nace ? { isicV4: p.nace } : {}),
    additionalProperty: pub.map((f) => ({ "@type": "PropertyValue", propertyID: `${f.area}/${f.kind}`, name: f.title, ...(f.detail ? { value: f.detail } : {}) })),
  };
}

/* ───────────── Tables ───────────── */

const cell = (v: unknown) => {
  const s = v == null ? "" : v instanceof Date ? v.toISOString() : typeof v === "object" ? JSON.stringify(v) : String(v);
  return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** RFC 4180 CSV with a BOM so Excel reads accents and Persian correctly. */
export function csv(rows: Record<string, unknown>[]) {
  if (!rows.length) return "";
  const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  return "\uFEFF" + [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\r\n") + "\r\n";
}

function tables(x: DataExport, persona: ReturnType<typeof personaJson>) {
  const t: Record<string, Record<string, unknown>[]> = {
    "persona-facts": persona.facts,
    "persona-people": persona.people,
    projects: x.projects.map(({ milestones: _m, changeRequests: _c, materials: _i, ...p }) => p),
    milestones: x.projects.flatMap((p) => p.milestones.map((m) => ({ project: p.code, ...m }))),
    subscriptions: x.subscriptions,
    invoices: x.invoices,
    contracts: x.contracts.map(({ body: _b, onerous: _o, summary: _s, evidence: _e, ...c }) => c),
    goals: x.goals,
    outcomes: x.outcomes,
    requests: x.requests,
    files: x.files,
    packages: x.packages,
    apps: x.apps,
  };
  return Object.fromEntries(Object.entries(t).filter(([, rows]) => rows.length));
}

/* ───────────── Files and parts ───────────── */

type FileRef = { path: string; key: string; size: number };

const safe = (s: string) => s.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "_").replace(/^\.+/, "_").slice(0, 120) || "file";

/** Every stored file of the company, with its place in the archive. */
export async function exportFiles(db: DbOrTx, orgId: string): Promise<FileRef[]> {
  const [shared, inputs, intakes] = await Promise.all([
    db.select({ id: workspaceFiles.id, name: workspaceFiles.name, direction: workspaceFiles.direction, size: workspaceFiles.size, key: workspaceFiles.fileKey }).from(workspaceFiles).where(eq(workspaceFiles.orgId, orgId)).orderBy(asc(workspaceFiles.createdAt)),
    db.select({ id: projectInputs.id, name: projectInputs.fileName, size: projectInputs.fileSize, key: projectInputs.fileKey }).from(projectInputs).where(and(eq(projectInputs.orgId, orgId), isNotNull(projectInputs.fileKey))).orderBy(asc(projectInputs.createdAt)),
    db.select({ id: personaIntakes.id, name: personaIntakes.label, key: personaIntakes.fileKey }).from(personaIntakes).where(and(eq(personaIntakes.orgId, orgId), isNotNull(personaIntakes.fileKey))).orderBy(asc(personaIntakes.createdAt)),
  ]);
  const short = (id: string) => id.slice(0, 8);
  return [
    ...shared.map((f) => ({ path: `files/chat/${f.direction === "in" ? "sent-by-you" : "sent-to-you"}/${short(f.id)}-${safe(f.name)}`, key: f.key, size: f.size })),
    ...inputs.map((f) => ({ path: `files/projects/${short(f.id)}-${safe(f.name ?? "file")}`, key: f.key!, size: f.size ?? 0 })),
    ...intakes.map((f) => ({ path: `files/persona-sources/${short(f.id)}-${safe(f.name)}`, key: f.key!, size: 0 })),
  ];
}

/** Splits files into download parts; part 1 also carries all data. */
export function planParts(files: FileRef[], limit: number) {
  const parts: FileRef[][] = [[]];
  let used = 0;
  for (const f of files) {
    if (used > 0 && used + f.size > limit) {
      parts.push([]);
      used = 0;
    }
    parts[parts.length - 1].push(f);
    used += f.size;
  }
  return parts;
}

function readme(x: DataExport, lang: string, part: number, total: number, missing: string[]) {
  const t = exportCopy(lang);
  const lines = [`# ${t.title}`, "", fill(t.intro, { company: x.organization?.name ?? "", date: x.exportedAt.slice(0, 10) }), "", `## ${t.inside}`, "", ...t.items.map((i) => `- ${i}`)];
  if (total > 1) lines.push("", `## ${t.partsTitle}`, "", fill(t.parts, { part, total }));
  lines.push("", `## ${t.notes}`, "", ...t.noteList.map((i) => `- ${i}`));
  if (missing.length) lines.push("", "Files that could not be read:", ...missing.map((m) => `- ${m}`));
  lines.push("", "---", "", `Format: ${PERSONA_FORMAT.format} v${PERSONA_FORMAT.version} · data.json fields are documented in English inside the file names and keys.`);
  return lines.join("\n") + "\n";
}

/**
 * The download: part 1 = README, Persona, data.json, tables and the first files; later parts = more files.
 * Audited, and the team hears about it (someone taking all their data can be about to leave).
 */
export async function buildExport(db: Db, actor: Actor, orgId: string, opts: { lang: string; part?: number; partLimit?: number }) {
  const x = await exportData(db, orgId);
  if (!x.organization) throw new Error("organization not found");
  const files = await exportFiles(db, orgId);
  const parts = planParts(files, opts.partLimit ?? partBytes());
  const part = Math.min(Math.max(1, Math.floor(opts.part ?? 1)), parts.length);
  const zip: Zippable = {};
  const missing: string[] = [];
  for (const f of parts[part - 1]) {
    try {
      zip[f.path] = await getFile(f.key);
    } catch {
      missing.push(f.path);
    }
  }
  if (part === 1) {
    const persona = personaJson(x.organization, x.companyFile);
    zip["persona/persona.md"] = strToU8(personaMarkdown(x.organization, x.companyFile, opts.lang));
    zip["persona/persona.json"] = strToU8(JSON.stringify(persona, null, 2));
    zip["persona/public-profile.jsonld"] = strToU8(JSON.stringify(publicProfile(x.organization, x.companyFile), null, 2));
    zip["data.json"] = strToU8(JSON.stringify({ ...x, files: x.files, archive: { parts: parts.length, files: parts.flatMap((p, i) => p.map((f) => ({ path: f.path, part: i + 1 }))) } }, null, 2));
    for (const [name, rows] of Object.entries(tables(x, persona))) zip[`tables/${name}.csv`] = strToU8(csv(rows));
  }
  zip["README.md"] = strToU8(readme(x, opts.lang, part, parts.length, missing));
  const bytes = zipSync(zip, { level: 6 });
  const facts = { part, parts: parts.length, files: parts[part - 1].length, bytes: bytes.length, company: x.organization.name };
  await db.transaction(async (tx) => {
    await emit(tx, actor, "data.exported", { type: "organization", id: orgId }, facts);
    await audit(tx, actor, "data.exported", { type: "organization", id: orgId }, null, facts);
  });
  return { bytes, part, parts: parts.length, filename: `${x.organization.slug}-data-${x.exportedAt.slice(0, 10)}${parts.length > 1 ? `-part${part}of${parts.length}` : ""}.zip` };
}

/** How many download parts the company's files need (for the My data page). */
export async function exportPartCount(db: DbOrTx, orgId: string, limit = partBytes()) {
  return planParts(await exportFiles(db, orgId), limit).length;
}
