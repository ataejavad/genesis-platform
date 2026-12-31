import { headers } from "next/headers";
import { portalCopy } from "@/config/portal-copy";
import { guestLang } from "@/lib/portal-auth";
import { signInChoices } from "@/providers/sign-in";
import { DoorStage } from "@/ui/door3d/DoorStage";
import { LoginForm } from "@/ui/shared/LoginForm";

// Client sign-in (redesign 2026-12-31: another account or email first, then the password); the doors tabs replace the old "other logins" links.
export default async function PortalLogin() {
  const lang = await guestLang((await headers()).get("accept-language"));
  const t = portalCopy(lang).login;
  return (
    <DoorStage door="client" lang={lang} title={t.title}>
      <LoginForm t={t} next="/portal" lang={lang} social={signInChoices()} back="/portal/login" />
    </DoorStage>
  );
}
