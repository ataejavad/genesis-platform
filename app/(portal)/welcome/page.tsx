import { headers } from "next/headers";
import { moneyCopy } from "@/config/money-copy";
import { guestLang } from "@/lib/portal-auth";
import { DoorStage } from "@/ui/door3d/DoorStage";
import { WelcomeForm } from "./WelcomeForm";

export default async function Welcome({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const lang = await guestLang((await headers()).get("accept-language"));
  const t = moneyCopy(lang).welcome;
  return (
    <DoorStage door="welcome" lang={lang} title={t.title} sub={t.sub} tabs={false}>
      {token ? <WelcomeForm t={t} token={token} /> : <p role="alert">{t.bad}</p>}
    </DoorStage>
  );
}
