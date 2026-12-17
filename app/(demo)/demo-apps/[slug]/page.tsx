import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { NUM_LOCALE } from "@/config/portal-copy";
import { portalLangSoft } from "@/lib/portal-auth";

// A sample finance dashboard (demo data only) that the demo customer's "My apps" opens inside the portal.
const T: Record<string, { title: string; sample: string; cash: string; due: string; margin: string; late: string; months: string[]; trend: string; top: string; rows: [string, number, string][] }> = {
  it: { title: "Cruscotto finanziario", sample: "Dati di esempio", cash: "Incassi del mese", due: "Da incassare entro 30 giorni", margin: "Margine medio", late: "Fatture scadute", months: ["Lug", "Ago", "Set", "Ott", "Nov", "Dic"], trend: "Incassi degli ultimi 6 mesi", top: "Fatture da sollecitare", rows: [["Condominio Verdi", 2400, "12 gg"], ["Hotel Lago Blu", 1850, "8 gg"], ["Studio Neri", 640, "3 gg"]] },
  en: { title: "Finance dashboard", sample: "Sample data", cash: "Cash in this month", due: "Due within 30 days", margin: "Average margin", late: "Overdue invoices", months: ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], trend: "Cash in, last 6 months", top: "Invoices to chase", rows: [["Verdi Condominium", 2400, "12 d"], ["Lago Blu Hotel", 1850, "8 d"], ["Studio Neri", 640, "3 d"]] },
  de: { title: "Finanz-Dashboard", sample: "Beispieldaten", cash: "Zahlungseingang diesen Monat", due: "Fällig in 30 Tagen", margin: "Durchschnittliche Marge", late: "Überfällige Rechnungen", months: ["Jul", "Aug", "Sep", "Okt", "Nov", "Dez"], trend: "Zahlungseingang, letzte 6 Monate", top: "Mahnen", rows: [["WEG Verdi", 2400, "12 T"], ["Hotel Lago Blu", 1850, "8 T"], ["Studio Neri", 640, "3 T"]] },
  fa: { title: "داشبورد مالی", sample: "داده نمونه", cash: "دریافتی این ماه", due: "قابل وصول تا ۳۰ روز", margin: "میانگین حاشیه سود", late: "فاکتورهای معوق", months: ["تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر"], trend: "دریافتی ۶ ماه اخیر", top: "فاکتورهایی که باید پیگیری شوند", rows: [["ساختمان وردی", 2400, "۱۲ روز"], ["هتل لاگو بلو", 1850, "۸ روز"], ["استودیو نری", 640, "۳ روز"]] },
};
const CASH = [31200, 28400, 33900, 36100, 34800, 38600];

export default async function DemoApp({ params }: { params: Promise<{ slug: string }> }) {
  if ((await params).slug !== "finance") notFound();
  const lang = await portalLangSoft((await headers()).get("accept-language"));
  const t = T[lang] ?? T.en;
  const eur = (n: number) => new Intl.NumberFormat(NUM_LOCALE[lang] ?? "en-GB", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);
  const max = Math.max(...CASH);
  return (
    <main style={{ padding: 20, display: "grid", gap: 16, fontFamily: "inherit" }}>
      <div className="row"><h2 style={{ margin: 0 }}>{t.title}</h2><span className="badge gray">{t.sample}</span></div>
      <div className="grid g4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
        {[[t.cash, eur(38600), "ok"], [t.due, eur(21450), ""], [t.margin, new Intl.NumberFormat(NUM_LOCALE[lang] ?? "en-GB", { style: "percent" }).format(0.27), ""], [t.late, `${new Intl.NumberFormat(NUM_LOCALE[lang] ?? "en-GB").format(3)} · ${eur(4890)}`, "warn"]].map(([k, v, tone]) => (
          <div key={k} className="card pcard"><div className="muted small">{k}</div><div className="mid" style={{ color: tone === "warn" ? "var(--warn)" : tone === "ok" ? "var(--ok)" : undefined }}>{v}</div></div>
        ))}
      </div>
      <div className="card pcard">
        <div className="small muted" style={{ marginBottom: 10 }}>{t.trend}</div>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 12, height: 150 }}>
          {CASH.map((v, i) => (
            <div key={i} style={{ flex: 1, display: "grid", gap: 6, justifyItems: "center" }}>
              <div style={{ width: "100%", maxWidth: 46, height: Math.round((v / max) * 120), background: i === CASH.length - 1 ? "var(--brand)" : "color-mix(in srgb, var(--brand) 35%, transparent)", borderRadius: 6 }} title={eur(v)} />
              <span className="small muted">{t.months[i]}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="card pcard">
        <div className="small muted" style={{ marginBottom: 6 }}>{t.top}</div>
        <ul className="plist">{t.rows.map(([n, v, d]) => <li key={n}><span>{n}</span><span className="spacer" /><b>{eur(v)}</b><span className="badge warn">{d}</span></li>)}</ul>
      </div>
    </main>
  );
}
