import { createHmac } from "node:crypto";
import { asc, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { appsCopy } from "@/config/apps-copy";
import { customApps, events, notifications } from "@/db/schema";
import { appAccessFor } from "@/providers/app-access";
import { appFor, appsForOrg, appsForPartner, createApp, launchApp, setAppStatus, stuckApps, updateApp } from "@/server/custom-apps";
import { notifyEvent } from "@/server/notify";
import { opsWatch } from "@/server/ops-watch";
import { applyPartner, decideApplication } from "@/server/partners";
import { detectPartnerIntent, partnerReply } from "@/server/partner-chat";
import { addSubscription, createCustomer } from "@/server/portal";
import { detectIntent, scriptedReply } from "@/server/portal-chat";
import { useTestDb } from "./helpers";

const db = useTestDb();
const sys = { type: "system", id: "test" } as const;
const day = 864e5;

async function customer(name = "Bianchi Impianti", email = "m@bianchi.test") {
  const c = await db.transaction((tx) => createCustomer(tx, sys, { name, country: "IT", industry: "installers", locale: "it", baselineEur: 4000, email, contactName: "Marco" }, "a-long-test-password"));
  const sub = await db.transaction((tx) => addSubscription(tx, sys, c.org.id, "finance-dashboard", "Standard", 190, new Date("2026-08-01")));
  return { ...c, sub };
}

async function supplier(email = "g@studio.example") {
  const p = await applyPartner(db, { kind: "company", name: "Studio Rossi", email, country: "IT", languages: ["it"], skills: ["crm"], consent: true });
  await decideApplication(db, sys, p.id, true, "a-long-test-password");
  return p;
}

const viewer = (orgIds: string[], partnerId: string | null = null) => ({ userId: "u1", email: "m@bianchi.test", name: "Marco", lang: "it", orgIds, partnerId });

describe("My apps", () => {
  it("shows a customer's app without vendor or address and opens it only for them, once ready", async () => {
    const a = await customer();
    const b = await customer("Verdi Srl", "v@verdi.test");
    const s = await supplier();
    const subId = (a.sub as { id: string }).id;
    const app = await createApp(db, sys, { audience: "customer", orgId: a.org.id, partnerId: s.id, name: "Cruscotto finanziario", summary: "Incassi e scadenze in una pagina", icon: "📊", kind: "dashboard", url: "https://acme.vendor.example/d/42", vendor: "VendorX", adminUrl: "https://acme.vendor.example/admin", subscriptionId: subId });
    expect(app.status).toBe("building");
    // a service of another customer cannot be linked
    await expect(createApp(db, sys, { audience: "customer", orgId: b.org.id, name: "X app", kind: "form", url: "https://x.example", subscriptionId: subId })).rejects.toThrow(/another customer/);
    await expect(createApp(db, sys, { audience: "customer", orgId: a.org.id, name: "Bad", kind: "form", url: "javascript:alert(1)" })).rejects.toThrow();

    const mine = await appsForOrg(db, a.org.id);
    expect(mine).toHaveLength(1);
    expect(JSON.stringify(mine)).not.toMatch(/vendor\.example|VendorX|Studio Rossi/);
    expect(mine[0]).toMatchObject({ name: "Cruscotto finanziario", status: "building", href: `/portal/apps/${app.id}`, launch: `/api/apps/${app.id}/open` });
    expect(await appsForOrg(db, b.org.id)).toEqual([]);
    expect(await appFor(db, app.id, { orgId: b.org.id })).toBeNull();

    // not open while it is being built; then only for its own company
    expect(await launchApp(db, app.id, viewer([a.org.id]))).toBeNull();
    await setAppStatus(db, sys, app.id, "live");
    expect(await launchApp(db, app.id, viewer([b.org.id]))).toBeNull();
    expect((await launchApp(db, app.id, viewer([b.org.id, a.org.id])))?.url).toBe("https://acme.vendor.example/d/42");
    // the team's preview opens it without counting as use
    await launchApp(db, app.id, { ...viewer([]), admin: true });
    const [row] = await db.select().from(customApps).where(eq(customApps.id, app.id));
    expect(row.opens).toBe(1);
    expect(row.liveAt).not.toBeNull();

    // the supplier sees it with the project code only, plus their admin link, and cannot open it as the customer
    const sp = await appsForPartner(db, s.id);
    expect(sp.tools).toEqual([]);
    expect(sp.runs[0]).toMatchObject({ name: "Cruscotto finanziario", adminUrl: "https://acme.vendor.example/admin", projectCode: null });
    expect(JSON.stringify(sp)).not.toMatch(/Bianchi/);
    expect(await launchApp(db, app.id, viewer([], s.id))).toBeNull();

    // swapping the vendor: same app for the customer, an event for the rest of the company
    await updateApp(db, sys, app.id, { audience: "customer", orgId: a.org.id, name: "Cruscotto finanziario", summary: "Incassi e scadenze in una pagina", icon: "📊", kind: "dashboard", url: "https://new.other.example/x", vendor: "OtherCo" });
    expect((await appsForOrg(db, a.org.id))[0].launch).toBe(`/api/apps/${app.id}/open`);
    const types = (await db.select().from(events).orderBy(asc(events.id))).map((e) => e.type);
    expect(types).toEqual(expect.arrayContaining(["app.created", "app.live", "app.supplier_changed"]));

    // pausing stops it at once
    await setAppStatus(db, sys, app.id, "paused");
    expect(await launchApp(db, app.id, viewer([a.org.id]))).toBeNull();
  });

  it("emails the customer once when an app first goes live", async () => {
    const a = await customer();
    const app = await createApp(db, sys, { audience: "customer", orgId: a.org.id, name: "Elenco clienti", kind: "software", url: "https://crm.example/app" });
    await setAppStatus(db, sys, app.id, "testing");
    await setAppStatus(db, sys, app.id, "live");
    await setAppStatus(db, sys, app.id, "paused");
    await setAppStatus(db, sys, app.id, "live");
    for (const e of await db.select().from(events).orderBy(asc(events.id))) await notifyEvent(db, e);
    const mails = (await db.select().from(notifications)).filter((n) => n.template === "appLive");
    expect(mails).toHaveLength(1);
    expect(mails[0].subject).toContain("Elenco clienti");
    expect(mails[0].body).toContain(`/portal/apps/${app.id}`);
  });

  it("gives a supplier its own tools and keeps them from other suppliers", async () => {
    const s = await supplier();
    const t = await supplier("x@other.example");
    const tool = await createApp(db, sys, { audience: "partner", partnerId: s.id, orgId: "", name: "Modulo consegne", kind: "form", url: "/partner/work" });
    await setAppStatus(db, sys, tool.id, "live");
    expect((await appsForPartner(db, s.id)).tools.map((x) => x.href)).toEqual([`/partner/apps/${tool.id}`]);
    expect((await appsForPartner(db, t.id)).tools).toEqual([]);
    expect(await appFor(db, tool.id, { partnerId: t.id })).toBeNull();
    expect((await launchApp(db, tool.id, viewer([], s.id)))?.url).toBe("/partner/work");
    expect(await launchApp(db, tool.id, viewer([], t.id))).toBeNull();
    await expect(createApp(db, sys, { audience: "partner", name: "No one", kind: "form", url: "https://x.example" })).rejects.toThrow(/supplier/);
  });

  it("answers 'my apps' in the chat in four languages", async () => {
    expect(detectIntent("Mostra le mie app")).toBe("apps");
    expect(detectIntent("Show my apps")).toBe("apps");
    expect(detectIntent("Zeig meine Apps")).toBe("apps");
    expect(detectIntent(appsCopy("fa").ask)).toBe("apps");
    expect(detectIntent("داشبورد مالی من کجاست؟")).toBe("apps");
    // a broken dashboard is a support request, not a list of apps
    expect(detectIntent("The dashboard is not working")).toBe("support");
    expect(detectPartnerIntent("Show my apps and tools")).toBe("apps");

    const a = await customer();
    const none = await scriptedReply(db, a.org.id, "it", "Mostra le mie app");
    expect(none.text).toBe(appsCopy("it").replyNone);
    const app = await createApp(db, sys, { audience: "customer", orgId: a.org.id, name: "Cruscotto", kind: "dashboard", url: "https://d.example" });
    await setAppStatus(db, sys, app.id, "live");
    const r = await scriptedReply(db, a.org.id, "it", "Mostra le mie app");
    expect(r.cards[0]).toMatchObject({ type: "apps", data: [{ name: "Cruscotto" }] });

    const s = await supplier();
    expect((await partnerReply(db, s.id, "en", "Show my apps")).text).toBe(appsCopy("en").none.partner);
  });

  it("flags an app stuck in testing and a live app nobody opens", async () => {
    const a = await customer();
    const now = new Date();
    const t = await createApp(db, sys, { audience: "customer", orgId: a.org.id, name: "Modulo ordini", kind: "form", url: "https://f.example" });
    await setAppStatus(db, sys, t.id, "testing", new Date(now.getTime() - 6 * day));
    const l = await createApp(db, sys, { audience: "customer", orgId: a.org.id, name: "Cruscotto", kind: "dashboard", url: "https://d.example" });
    await setAppStatus(db, sys, l.id, "live", new Date(now.getTime() - 20 * day));
    const fresh = await createApp(db, sys, { audience: "customer", orgId: a.org.id, name: "Nuovo", kind: "dashboard", url: "https://n.example" });
    await setAppStatus(db, sys, fresh.id, "live", now);

    const s = await stuckApps(db, now);
    expect(s.testing.map((x) => x.name)).toEqual(["Modulo ordini"]);
    expect(s.unused).toMatchObject([{ name: "Cruscotto", never: true }]);
    const w = await opsWatch(db, now);
    expect(w.items.filter((i) => i.key.startsWith("app_")).map((i) => i.kind).sort()).toEqual(["churn", "request"]);

    // opened recently = in use
    await launchApp(db, l.id, viewer([a.org.id]), now);
    expect((await stuckApps(db, now)).unused).toEqual([]);
  });
});

describe("app sign-in adapter", () => {
  it("signs a short-lived token only when the secret is set, else a plain link", () => {
    const app = { id: "a1", url: "https://tool.example/x?y=1", access: "signed" };
    const v = { userId: "u1", email: "m@b.test", name: "Marco", orgId: "o1", partnerId: null, lang: "it" };
    expect(appAccessFor("signed", {}).launch(app, v)).toBe(app.url);
    const url = new URL(appAccessFor("signed", { APP_SSO_SECRET: "s3cret" }).launch(app, v, new Date("2026-12-17T10:00:00Z")));
    expect(url.searchParams.get("y")).toBe("1");
    const [h, p, sig] = url.searchParams.get("lp_token")!.split(".");
    expect(createHmac("sha256", "s3cret").update(`${h}.${p}`).digest("base64url")).toBe(sig);
    const claims = JSON.parse(Buffer.from(p, "base64url").toString());
    expect(claims).toMatchObject({ sub: "u1", aud: "a1", org: "o1", email: "m@b.test" });
    expect(claims.exp - claims.iat).toBe(300);
  });
});
