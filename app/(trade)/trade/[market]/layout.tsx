import { notFound } from "next/navigation";
import { parseMarket } from "@/server/trades";
import "../../trade.css";

// Industry pages on the 3D template have their own chrome (main menu + industry bar), so their own root layout.
// Public address: /<language>-<country>/<section>/<industry> (proxy.ts rewrites here).
export default async function TradeLayout({ children, params }: { children: React.ReactNode; params: Promise<{ market: string }> }) {
  const m = parseMarket((await params).market);
  if (!m) notFound();
  return (
    <html lang={`${m.lang}-${m.country}`} dir={m.lang === "fa" || m.lang === "ar" ? "rtl" : "ltr"}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@500;700;800&family=Inter:wght@400;500;600&family=Instrument+Serif:ital@1&family=Vazirmatn:wght@400;600;800&display=swap" />
      </head>
      <body>{children}</body>
    </html>
  );
}
