import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDb } from "@/db";
import { copyFor } from "@/config/site-copy";
import { BOOKING } from "@/config/booking";
import { bookingView, slotDay, slotLabel, slotTime } from "@/server/booking";
import { BookSlots } from "@/ui/site/BookSlots";

type Props = { params: Promise<{ locale: string; token: string }>; searchParams: Promise<{ from?: string }> };

// Private booking link (signed, expires); never indexed.
export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function BookPage({ params, searchParams }: Props) {
  const { locale, token } = await params;
  const { from } = await searchParams;
  const view = await bookingView(getDb(), token);
  if (!view) notFound();
  const t = copyFor(locale).book;
  const lang = locale.slice(0, 2);
  const slots = view.slots.map((s) => ({ iso: s.toISOString(), day: slotDay(s, lang), time: slotTime(s, lang), label: slotLabel(s, lang) }));
  return (
    <main className="wrap-site section" style={{ maxWidth: 760 }}>
      <h1>📅 {t.title}</h1>
      <p className="lead">{t.sub.replace("{company}", view.company).replace("{n}", String(BOOKING.minutes))}</p>
      {view.booked ? (
        <p className="card" role="status">✓ {t.already.replace("{when}", slotLabel(view.booked, lang))}</p>
      ) : (
        <BookSlots token={token} locale={locale} source={from ?? "email"} slots={slots} t={t} />
      )}
      <p className="muted small" style={{ marginTop: 18 }}>{t.tz}</p>
    </main>
  );
}
