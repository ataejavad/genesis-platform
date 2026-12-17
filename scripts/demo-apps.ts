import { and, eq } from "drizzle-orm";
import { createDb } from "../src/db";
import { customApps, organizations, partners, subscriptions } from "../src/db/schema";
import { createApp, setAppStatus } from "../src/server/custom-apps";

// My apps for the demo logins (once): a live finance dashboard (sample page /demo-apps/finance, built by the demo
// partner), a customer list in testing, a request form being built, and a delivery checklist tool for the partner.
const db = createDb(process.env.DATABASE_URL!, 1);
const actor = { type: "system", id: "demo" } as const;
const [org] = await db.select({ id: organizations.id }).from(organizations).where(eq(organizations.name, "Rossi Impianti Srl (demo)"));
const [partner] = await db.select({ id: partners.id }).from(partners).where(eq(partners.email, "partner@local.test"));
const [have] = org ? await db.select({ id: customApps.id }).from(customApps).where(eq(customApps.orgId, org.id)).limit(1) : [];
if (!org || have) {
  console.log(org ? "demo apps exist" : "no demo customer");
} else {
  const [sub] = await db.select({ id: subscriptions.id }).from(subscriptions).where(and(eq(subscriptions.orgId, org.id), eq(subscriptions.product, "followup-agent")));
  const add = async (v: Parameters<typeof createApp>[2], status: "live" | "testing" | "building") => {
    const a = await createApp(db, actor, v);
    if (status !== "building") await setAppStatus(db, actor, a.id, status);
  };
  await add({ audience: "customer", orgId: org.id, partnerId: partner?.id, name: "Cruscotto finanziario", summary: "Incassi, scadenze e margini del mese in una pagina, aggiornati ogni notte dalla contabilità.", icon: "📊", kind: "dashboard", url: "/demo-apps/finance", vendor: "sample page", adminUrl: "https://example.com/admin" }, "live");
  await add({ audience: "customer", orgId: org.id, name: "Clienti e preventivi", summary: "Ogni cliente con i suoi preventivi, chiamate e prossimo passo: nessun preventivo dimenticato.", icon: "👥", kind: "white_label", open: "tab", url: "https://example.com/crm", vendor: "white-label CRM (example)", subscriptionId: sub?.id }, "testing");
  await add({ audience: "customer", orgId: org.id, name: "Richieste di intervento", summary: "Il modulo per i vostri clienti: foto, indirizzo e urgenza arrivano già ordinati al tecnico giusto.", icon: "🛠️", kind: "form", url: "https://example.com/form" }, "building");
  if (partner) await add({ audience: "partner", partnerId: partner.id, name: "Checklist di consegna", summary: "I passi da spuntare prima di ogni consegna, con le prove richieste.", icon: "✅", kind: "form", url: "/partner/work" }, "live");
  console.log("demo apps created");
}
await db.$client.end();
