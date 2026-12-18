import { headers } from "next/headers";
import { portalDir } from "@/config/portal-copy";
import { portalLangSoft } from "@/lib/portal-auth";
import "../ui.css";

export const metadata = { title: "Shared data", robots: { index: false, follow: false } };

// What a company shares with an outside provider through a private link (One profile, shared with consent): no login.
export default async function ShareRoot({ children }: { children: React.ReactNode }) {
  const lang = await portalLangSoft((await headers()).get("accept-language"));
  return (
    <html lang={lang} dir={portalDir(lang)}>
      <body>{children}</body>
    </html>
  );
}
