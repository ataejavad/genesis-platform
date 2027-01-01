import { headers } from "next/headers";
import { portalCopy } from "@/config/portal-copy";
import { guestLang } from "@/lib/portal-auth";
import { signInChoices } from "@/providers/sign-in";
import { DoorStage } from "@/ui/door3d/DoorStage";
import { doorCopy, siteLocale } from "@/config/door-copy";
import { LoginForm } from "@/ui/shared/LoginForm";

// Client sign-in (redesign 2026-12-31: another account or email first, then the password); the doors tabs replace the old "other logins" links.
export default async function PortalLogin({ searchParams }: { searchParams: Promise<{ lang?: string | string[] }> }) {
  const lang = await guestLang((await headers()).get("accept-language"), (await searchParams).lang);
  const t = portalCopy(lang).login;
  return (
    <DoorStage door="client" lang={lang} title={t.title}>
      <LoginForm t={t} next="/portal" lang={lang} social={signInChoices()} back="/portal/login" create={{ href: `/${siteLocale(lang)}/signup`, label: doorCopy(lang).signUpShort }} />
    </DoorStage>
  );
}
