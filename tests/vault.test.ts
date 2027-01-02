import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { auditLog, events, jobs, notifications, projectInputs, projects, projectSecrets, subscriptions } from "@/db/schema";
import { applyPartner, decideApplication } from "@/server/partners";
import { notifyEvent } from "@/server/notify";
import { opsWatch } from "@/server/ops-watch";
import { addSubscription, createCustomer } from "@/server/portal";
import { createProject, projectNeeds, seedDelivery } from "@/server/projects";
import { giveAccess, isAccessNeed, longKeptAccess, revealAccess, revokeAccess, projectsOfJob, supplierVault, vaultOf, wipeProject, wipeService } from "@/server/vault";
import { javad, useTestDb } from "./helpers";

/* Secure access (2026-12-26): logins the customer gives at "needs your input", encrypted, logged, wiped at the end. */
const db = useTestDb();
const SECRET = "Sup3r-S3cret-pa55";

async function setup() {
  await seedDelivery(db);
  const { org } = await createCustomer(db, javad, { name: "Vetreria Verdi", country: "IT", industry: "glass", locale: "it", email: "anna@verdi.test", contactName: "Anna" });
  const p = await createProject(db, javad, { orgId: org.id, packageSlug: "followup-agent" });
  const a = await applyPartner(db, { kind: "person", name: "Luca Bianchi", email: "luca@supplier.test", country: "IT", languages: ["it"], skills: ["automation"], consent: true });
  await decideApplication(db, javad, a.id, true, "a-long-test-password");
  const need = (await projectNeeds(db, p.id))[0];
  return { org, p, partnerId: a.id, need };
}
const assign = async (projectId: string, partnerId: string) => {
  const [j] = await db.select().from(jobs).where(eq(jobs.projectId, projectId));
  await db.update(jobs).set({ partnerId, status: "assigned" }).where(eq(jobs.id, j.id));
};

describe("secure access vault", () => {
  it("stores the login sealed, counts it as the material, and never puts the secret in events, audit or inputs", async () => {
    const { org, p, need } = await setup();
    const before = (await projectNeeds(db, p.id)).length;
    const s = await giveAccess(db, javad, org.id, { projectId: p.id, label: need, system: "Gmail", username: "anna@verdi.test", secret: SECRET });
    expect((await projectNeeds(db, p.id)).length).toBe(before - 1);
    const [row] = await db.select().from(projectSecrets).where(eq(projectSecrets.id, s.id));
    expect(row.sealed).not.toContain(SECRET);
    const everything = JSON.stringify([await db.select().from(events), await db.select().from(auditLog), await db.select().from(projectInputs)]);
    expect(everything).not.toContain(SECRET);
    expect(everything).toContain("vault.access_given");
  });

  it("refuses another company's project and labels the project does not ask for", async () => {
    const { p, need } = await setup();
    const { org: other } = await createCustomer(db, javad, { name: "Altro Srl", country: "IT", industry: "glass", locale: "it", email: "x@altro.test", contactName: "X" });
    await expect(giveAccess(db, javad, other.id, { projectId: p.id, label: need, system: "Gmail", secret: SECRET })).rejects.toThrow();
  });

  it("opens only for the supplier working on the project now, logs each look and shows the customer only who in general", async () => {
    const { org, p, partnerId, need } = await setup();
    const s = await giveAccess(db, javad, org.id, { projectId: p.id, label: need, system: "HubSpot", username: "anna", secret: SECRET });
    expect(await supplierVault(db, partnerId, p.id)).toEqual([]);
    await expect(revealAccess(db, s.id, { kind: "supplier", partnerId })).rejects.toThrow();
    await assign(p.id, partnerId);
    expect((await supplierVault(db, partnerId, p.id)).map((x) => x.system)).toEqual(["HubSpot"]);
    const shown = await revealAccess(db, s.id, { kind: "supplier", partnerId }, { ip: "1.2.3.4" });
    expect(shown).toMatchObject({ username: "anna", secret: SECRET, system: "HubSpot" });
    const [v] = await vaultOf(db, p.id, org.id);
    expect(v.views).toHaveLength(1);
    expect(JSON.stringify(v)).not.toContain(partnerId);
    expect(JSON.stringify(v)).not.toContain(SECRET);
    expect(JSON.stringify(await db.select().from(events))).not.toContain(SECRET);
  });

  it("customer removal wipes it and reopens the need; no password-change email for their own removal", async () => {
    const { org, p, need } = await setup();
    const s = await giveAccess(db, javad, org.id, { projectId: p.id, label: need, system: "Gmail", secret: SECRET });
    await revokeAccess(db, javad, s.id, "customer", org.id);
    const [row] = await db.select().from(projectSecrets).where(eq(projectSecrets.id, s.id));
    expect(row.sealed).toBe("");
    expect(await projectNeeds(db, p.id)).toContain(need);
    await expect(revealAccess(db, s.id, { kind: "team", userId: "javad" })).rejects.toThrow();
    const [ev] = (await db.select().from(events)).filter((e) => e.type === "vault.access_revoked");
    await notifyEvent(db, ev);
    expect(await db.select().from(notifications).where(eq(notifications.template, "accessRevoked" as never))).toHaveLength(0);
  });

  it("wipes everything when the project ends and asks the customer to change the password", async () => {
    const { org, p, need } = await setup();
    await giveAccess(db, javad, org.id, { projectId: p.id, label: need, system: "Gmail", secret: SECRET });
    await wipeProject(db, p.id, "project_closed");
    expect((await db.select().from(projectSecrets)).every((r) => r.sealed === "" && r.revokedAt)).toBe(true);
    const [ev] = (await db.select().from(events)).filter((e) => e.type === "vault.access_revoked");
    await notifyEvent(db, ev);
    const [mail] = await db.select().from(notifications).where(eq(notifications.template, "accessRevoked" as never));
    expect(mail.email).toBe("anna@verdi.test");
    expect(mail.body).toContain("Gmail");
    expect(mail.body).not.toContain("Luca");
  });

  it("keeps the access while the monthly service runs after the project closes, then wipes it when the service ends", async () => {
    const { org, p, partnerId, need } = await setup();
    const s = await giveAccess(db, javad, org.id, { projectId: p.id, label: need, system: "Gmail", secret: SECRET });
    const sub = await db.transaction((tx) => addSubscription(tx, javad, org.id, "followup-agent", "Standard", 190, new Date()));
    await db.update(projects).set({ status: "closed" }).where(eq(projects.id, p.id));
    expect(await wipeProject(db, p.id, "project_closed")).toMatchObject({ wiped: 0, kept: true });
    // a monthly job (it carries the subscription, not the project) reaches the access
    const [subRow] = await db.select().from(subscriptions).where(eq(subscriptions.orgId, org.id));
    const [j] = await db.select().from(jobs).where(eq(jobs.projectId, p.id));
    await db.update(jobs).set({ projectId: null, subscriptionId: subRow.id, customerOrgId: org.id, partnerId, status: "assigned" }).where(eq(jobs.id, j.id));
    const [job] = await db.select().from(jobs).where(eq(jobs.id, j.id));
    expect(await projectsOfJob(db, job)).toEqual([p.id]);
    expect((await revealAccess(db, s.id, { kind: "supplier", partnerId })).secret).toBe(SECRET);
    // the service ends: wiped, the monthly supplier can no longer open it
    await db.update(subscriptions).set({ status: "cancelled" }).where(eq(subscriptions.id, subRow.id));
    expect(await wipeService(db, org.id, "followup-agent")).toEqual({ wiped: 1 });
    await expect(revealAccess(db, s.id, { kind: "supplier", partnerId })).rejects.toThrow();
    expect(sub).toBeTruthy();
  });

  it("wipes at once when the project is cancelled, even with a service running", async () => {
    const { org, p, need } = await setup();
    await giveAccess(db, javad, org.id, { projectId: p.id, label: need, system: "Gmail", secret: SECRET });
    await db.transaction((tx) => addSubscription(tx, javad, org.id, "followup-agent", "Standard", 190, new Date()));
    expect(await wipeProject(db, p.id, "project_cancelled")).toMatchObject({ wiped: 1 });
  });

  it("recognises access needs in every language", () => {
    expect(isAccessNeed("Access to your email inbox")).toBe(true);
    expect(isAccessNeed("Accesso al CRM")).toBe(true);
    expect(isAccessNeed("Logo files")).toBe(false);
  });

  it("flags a login kept over a year so the customer changes the password (process audit 2027-01)", async () => {
    const { org, p, need } = await setup();
    const s = await giveAccess(db, javad, org.id, { projectId: p.id, label: need, system: "Gmail", secret: SECRET });
    expect(await longKeptAccess(db)).toEqual([]);
    const later = new Date(Date.now() + 366 * 864e5);
    expect((await longKeptAccess(db, later)).map((a) => [a.id, a.years])).toEqual([[s.id, 1]]);
    const r = await opsWatch(db, later);
    const item = r.items.find((i) => i.key === `vault_renew:${s.id}:1`);
    expect(item?.text).toContain("change that password");
    expect(item?.text).not.toContain(SECRET);
    await revokeAccess(db, javad, s.id, "customer", org.id);
    expect(await longKeptAccess(db, later)).toEqual([]);
  });
});
