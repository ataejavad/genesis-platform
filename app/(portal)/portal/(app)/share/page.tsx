import { sharingCopy } from "@/config/sharing-copy";
import { getDb } from "@/db";
import { requireCustomer } from "@/lib/portal-auth";
import { sharingHome } from "@/server/sharing";
import { SharePanel } from "@/ui/portal/SharePanel";
import { PageHead } from "@/ui/Shell";

// One profile, shared with consent (Javad 2026-12-17): the company's data once; a provider reads the ticked part
// through one private link, until a date, revocable, every opening logged.
export default async function PortalShare() {
  const { org, lang } = await requireCustomer();
  const c = sharingCopy(lang);
  const home = await sharingHome(getDb(), org.id, lang);
  return (
    <main className="stack" style={{ maxWidth: 1000 }}>
      <PageHead title={c.title} sub={c.sub} />
      <SharePanel initial={home} lang={lang} />
    </main>
  );
}
