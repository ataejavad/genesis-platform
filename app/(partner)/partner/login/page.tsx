import { headers } from "next/headers";
import { partnerCopy } from "@/config/partner-copy";
import { guestLang } from "@/lib/portal-auth";
import { signInChoices } from "@/providers/sign-in";
import { DoorStage } from "@/ui/door3d/DoorStage";
import { doorCopy, siteLocale } from "@/config/door-copy";
import { LoginForm } from "@/ui/shared/LoginForm";

// Partner sign-in (redesign 2026-12-31: another account or email first, then the password).
export default async function PartnerLogin({ searchParams }: { searchParams: Promise<{ lang?: string | string[] }> }) {
  const lang = await guestLang((await headers()).get("accept-language"), (await searchParams).lang);
  const t = partnerCopy(lang).login;
  return (
    <DoorStage door="partner" lang={lang} title={t.title}>
      <LoginForm t={t} next="/partner" lang={lang} social={signInChoices()} back="/partner/login" create={{ href: `/${siteLocale(lang)}/partners`, label: doorCopy(lang).signUpShort }} />
    </DoorStage>
  );
}
