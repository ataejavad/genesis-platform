import { describe, expect, it } from "vitest";
import { buildHubDoc, loadResearch } from "@/server/hubs";
import { findingsFrom, looksLikeVat, previewPersona, previewTrades } from "@/server/persona-preview";
import { captureLead } from "@/server/leads";
import { useTestDb } from "./helpers";

const db = useTestDb();

// VIES stand-in: numbers ending in 9 belong to ROSSI IMPIANTI SRL, others are not registered.
const fakeVies = (async (_url: string, init: { body: string }) => {
  const { vatNumber } = JSON.parse(init.body) as { vatNumber: string };
  return Response.json({ valid: vatNumber.endsWith("9"), name: vatNumber.endsWith("9") ? "ROSSI IMPIANTI SRL" : "---" });
}) as unknown as typeof fetch;

const installers = () => loadResearch().find((r) => r.industry === "installers" && r.country === "IT")!;

describe("hero 60-second check (persona preview)", () => {
  it("tells a VAT number from a company name", () => {
    expect(looksLikeVat("IT 01234567899")).toBe(true);
    expect(looksLikeVat("01234567899")).toBe(true);
    expect(looksLikeVat("Rossi Impianti")).toBe(false);
    expect(looksLikeVat("Impianti 2000")).toBe(false);
  });

  it("gives three findings from sourced research, the chosen question first, and only future dates", () => {
    const doc = buildHubDoc(installers(), null, "en-gb");
    const now = new Date("2026-12-10T12:00:00Z");
    const f = findingsFrom(doc, "leak", now);
    expect(f.map((x) => x.kind)).toEqual(["leak", "deadlines", "tenders"]);
    const d = f.find((x) => x.kind === "deadlines")!;
    expect(d.date! >= "2026-12-10").toBe(true);
    expect(d.daysLeft).toBeGreaterThanOrEqual(0);
    expect(d.source?.url).toMatch(/^https:/);
    // the tender finding is the weekly alert itself: no invented numbers
    expect(f.find((x) => x.kind === "tenders")).toMatchObject({ title: "", date: null, source: null });
  });

  it("names the company from VIES for a VAT number, keeps a typed name, and needs research for the trade", async () => {
    const base = { industry: "installers", country: "it", locale: "it-it", focus: "deadlines" };
    const byVat = await previewPersona(db, { ...base, query: "01234567899" }, { fetchImpl: fakeVies });
    expect(byVat.company).toEqual({ name: "ROSSI IMPIANTI SRL", vat: "verified" });
    expect(byVat.findings).toHaveLength(3);
    expect(byVat.findings[0].kind).toBe("deadlines");
    const unknown = await previewPersona(db, { ...base, query: "01234567891" }, { fetchImpl: fakeVies });
    expect(unknown.company.vat).toBe("not_found");
    const byName = await previewPersona(db, { ...base, query: "Bianchi Termoidraulica" }, { fetchImpl: fakeVies });
    expect(byName.company).toEqual({ name: "Bianchi Termoidraulica", vat: "none" });
    await expect(previewPersona(db, { ...base, industry: "bakeries", query: "Forno" })).rejects.toMatchObject({ status: 404 });
    await expect(previewPersona(db, { ...base, query: "x" })).rejects.toMatchObject({ status: 400 });
  });

  it("offers every researched trade, labelled like the industry site chip", () => {
    expect(previewTrades("it-it")).toContainEqual({ industry: "installers", country: "IT", label: "Impianti · Italia" });
  });

  it("saving the preview is a normal consented lead (hook persona-preview)", async () => {
    const r = await captureLead(db, { type: "system", id: "public-site" }, {
      email: "Marco@Rossi.it", industry: "installers", country: "IT", locale: "it-it", hook: "persona-preview", reminders: true,
      answers: { company: "ROSSI IMPIANTI SRL", vat: "verified", focus: "deadlines" }, tags: ["deadlines"],
      consent: true, consentText: "Accetto che Legend Partner salvi questa Persona.", website: "",
    });
    expect(r.repeat).toBe(false);
  });
});
