import { headers } from "next/headers";
import { portalCopy } from "@/config/portal-copy";
import { guestLang } from "@/lib/portal-auth";
import { DoorStage } from "@/ui/door3d/DoorStage";
import { LoginForm } from "@/ui/shared/LoginForm";

// Client sign-in in the 3D door (2026-12-31); the doors tabs replace the old "other logins" links.
export default async function PortalLogin() {
  const lang = await guestLang((await headers()).get("accept-language"));
  const t = portalCopy(lang).login;
  return (
    <DoorStage door="client" lang={lang} title={t.title}>
      <LoginForm t={t} next="/portal" />
    </DoorStage>
  );
}
