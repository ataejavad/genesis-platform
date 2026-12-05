import { and, count, eq } from "drizzle-orm";
import type { Db } from "@/db";
import { memberships, personaFacts } from "@/db/schema";
import { addFact, addPerson, suggestTask } from "./persona";

/*
 * A filled company brain for the demo customer (Rossi Impianti, demo flag set on the org), so the dashboard shows what
 * a persona looks like. Runs once: skipped when the file already has facts. Every row belongs to a demo org, so it
 * stays out of alerts, KPIs and gates (demo.ts). seedPersonaZero below fills our own company brain (real, not demo).
 */
export async function seedDemoPersona(db: Db, orgId: string, now = new Date()) {
  const [{ n }] = await db.select({ n: count() }).from(personaFacts).where(eq(personaFacts.orgId, orgId));
  if (n > 0) return { skipped: true };
  const actor = { type: "system", id: "demo" } as const;
  const inDays = (d: number) => new Date(now.getTime() + d * 864e5);
  const fact = (kind: string, title: string, more: Partial<Parameters<typeof addFact>[3]> = {}) => addFact(db, actor, orgId, { kind, title, source: "customer", ...more });
  await fact("offer", "Impianti idraulici e termici per case e piccole aziende");
  await fact("customer_type", "Famiglie e condomini a Milano e provincia");
  await fact("pain", "Chiamate perse quando la squadra è in cantiere", { detail: "Circa 15 chiamate a settimana senza risposta" });
  await fact("cost", "Energia elettrica magazzino", { amountEur: 410, data: { per: "month", supplier: "Fornitore energia A" } });
  await fact("cost", "Telefonia e internet (3 linee)", { amountEur: 129, data: { per: "month" } });
  await fact("cost", "Leasing furgoni (2)", { amountEur: 980, data: { per: "month" } });
  await fact("contract", "Contratto energia elettrica", { amountEur: 4920, dueAt: inDays(24), detail: "Disdetta entro la data, poi rinnovo automatico 12 mesi" });
  await fact("contract", "Assicurazione RC impresa", { amountEur: 2300, dueAt: inDays(70) });
  await fact("supplier", "Grossista materiale idraulico", { data: { since: 2015 } });
  await fact("supplier", "Noleggio attrezzature", {});
  await fact("tool", "Fatturazione elettronica (software del commercialista)", {});
  await fact("goal", "Rispondere a tutte le chiamate entro un'ora", {});
  const [owner] = await db.select({ userId: memberships.userId }).from(memberships).where(and(eq(memberships.orgId, orgId), eq(memberships.role, "owner")));
  const boss = await addPerson(db, actor, orgId, { name: "Marco Rossi", role: "Titolare", isManager: true, userId: owner?.userId ?? null });
  const giulia = await addPerson(db, actor, orgId, { name: "Giulia", role: "Ufficio e preventivi", managerId: boss.id });
  await addPerson(db, actor, orgId, { name: "Luca", role: "Capo squadra cantieri", managerId: boss.id });
  await suggestTask(db, actor, orgId, { module: "service", title: "Richiamare i 3 clienti della settimana scorsa senza preventivo", why: "Tre richieste senza risposta da più di 5 giorni", assigneeId: giulia.id, dueAt: inDays(3) });
  return { facts: 12, people: 3, tasks: 1 };
}

/**
 * Persona #0 = Legend Partner itself (doc 00 §10): the first facts of our own company brain, so the brain we sell
 * runs on us first. Filled once (skipped when it has facts); real data, not demo.
 */
export async function seedPersonaZero(db: Db, orgId: string) {
  const [{ n }] = await db.select({ n: count() }).from(personaFacts).where(eq(personaFacts.orgId, orgId));
  if (n > 0) return { skipped: true };
  const actor = { type: "system", id: "seed" } as const;
  const fact = (kind: string, title: string, detail?: string) => addFact(db, actor, orgId, { kind, title, detail: detail ?? null, source: "user:founder", basis: "contract" });
  await fact("offer", "Results for small trade firms: fixed monthly fee, result reported monthly", "Integrator, not builder; any provider, no lock-in");
  await fact("customer_type", "Small firms (micro/small) in Italy and Germany, one trade × country at a time");
  await fact("goal", "G1: 3 paying customers within 90 days", "Else change the front service, keep the company brain");
  await fact("decision", "Hybrid path: service in front, company brain behind (Javad, 2026-12-05)", "Front service type still open; every service is a module");
  await fact("tool", "Genesis platform (this app)", "Next.js + Postgres; agents behind our own adapters");
  const founder = await addPerson(db, actor, orgId, { name: "Javad", role: "Founder", isManager: true });
  await addPerson(db, actor, orgId, { name: "Claude", role: "CEO agent (strategy, build, steering)", kind: "agent", managerId: founder.id });
  return { facts: 5, people: 2 };
}
