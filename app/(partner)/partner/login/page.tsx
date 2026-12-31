import { headers } from "next/headers";
import { partnerCopy } from "@/config/partner-copy";
import { guestLang } from "@/lib/portal-auth";
import { DoorStage } from "@/ui/door3d/DoorStage";
import { LoginForm } from "@/ui/shared/LoginForm";

// Partner sign-in in the 3D door (2026-12-31).
export default async function PartnerLogin() {
  const lang = await guestLang((await headers()).get("accept-language"));
  const t = partnerCopy(lang).login;
  return (
    <DoorStage door="partner" lang={lang} title={t.title}>
      <LoginForm t={t} next="/partner" />
    </DoorStage>
  );
}
