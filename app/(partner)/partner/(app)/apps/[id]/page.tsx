import { notFound } from "next/navigation";
import { appsCopy } from "@/config/apps-copy";
import { getDb } from "@/db";
import { requirePartner } from "@/lib/partner-auth";
import { appFor, canOpen } from "@/server/custom-apps";
import { AppFrame } from "@/ui/portal/AppFrame";

// A tool we gave this supplier, inside the partner portal.
export default async function PartnerApp({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { partner, lang } = await requirePartner();
  const app = /^[0-9a-f-]{36}$/.test(id) ? await appFor(getDb(), id, { partnerId: partner.id }) : null;
  if (!app) notFound();
  return <AppFrame app={app} lang={lang} back="/partner/apps" ready={canOpen(app.status)} notReady={appsCopy(lang).notReady} />;
}
