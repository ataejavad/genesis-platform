import { notFound } from "next/navigation";
import { appsCopy } from "@/config/apps-copy";
import { getDb } from "@/db";
import { requireCustomer } from "@/lib/portal-auth";
import { appFor, canOpen } from "@/server/custom-apps";
import { AppFrame } from "@/ui/portal/AppFrame";

// One app inside our portal (our header, our menu); the frame loads it through our launch link.
export default async function PortalApp({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { org, lang } = await requireCustomer();
  const app = /^[0-9a-f-]{36}$/.test(id) ? await appFor(getDb(), id, { orgId: org.id }) : null;
  if (!app) notFound();
  return <AppFrame app={app} lang={lang} back="/portal/apps" ready={canOpen(app.status)} notReady={appsCopy(lang).notReady} />;
}
