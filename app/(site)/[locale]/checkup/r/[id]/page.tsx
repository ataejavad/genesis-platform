import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDb } from "@/db";
import { copyFor } from "@/config/site-copy";
import { getCheckup, lockedView } from "@/server/checkup";
import { CheckupReport } from "@/ui/site/CheckupReport";
import { checkupDefsFor } from "@/ui/site/checkup-defs";
import { Conversation } from "@/ui/site/Conversation";
import { BRAND } from "@/mock/data";

type Props = { params: Promise<{ locale: string; id: string }> };

// Private report link (the random id is the key); never indexed.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function CheckupResult({ params }: Props) {
  const { locale, id } = await params;
  const row = await getCheckup(getDb(), id);
  if (!row) notFound();
  const site = copyFor(locale);
  const c = site.checkup;
  return (
    <main className="wrap-site section" style={{ maxWidth: 860 }}>
      <h1>🩺 {c.title}</h1>
      <p className="muted small">{row.createdAt.toISOString().slice(0, 10)}</p>
      <CheckupReport report={row.unlockedAt ? row.report : lockedView(row.report)} c={c} locale={locale} />
      {!row.unlockedAt && (
        // process map checkup.nurture: unlock right here instead of starting a new check-up
        <div className="card chatbox" style={{ padding: 22, marginTop: 16 }}>
          <h3 style={{ marginTop: 0 }}>{c.unlockTitle}</h3>
          <Conversation defs={await checkupDefsFor(locale)} industry={row.industry} locale={locale} entrance="page" source="report-link" c={site} brand={BRAND} start={{ id: row.id, report: lockedView(row.report) }} />
        </div>
      )}
    </main>
  );
}
