import { headers } from "next/headers";
import { portalDir } from "@/config/portal-copy";
import { portalLangSoft } from "@/lib/portal-auth";
import "../ui.css";

export const metadata = { title: "Demo app", robots: { index: false, follow: false } };

// Sample apps for the demo logins (My apps): a stand-in for a dashboard a supplier or vendor would host.
export default async function DemoRoot({ children }: { children: React.ReactNode }) {
  const lang = await portalLangSoft((await headers()).get("accept-language"));
  return (
    <html lang={lang} dir={portalDir(lang)}>
      <body style={{ background: "#fff" }}>{children}</body>
    </html>
  );
}
