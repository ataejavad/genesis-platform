import type { Metadata } from "next";
import { DoorStage } from "@/ui/door3d/DoorStage";
import { visitorCountries } from "@/ui/site/country";
import { Signup } from "@/ui/site/Signup";
import { getCatalog } from "@/server/catalog";
import { personaPublicCopy } from "@/config/persona-public-copy";
import { BRAND } from "@/mock/data";
import { sendSignedInHome } from "@/lib/auth";

export const metadata: Metadata = { title: "Sign up" };

// form title per language; the scene text beside it comes from door-copy
const T: Record<string, string> = { en: "Create your company account", it: "Create l'account della vostra azienda", de: "Firmenkonto anlegen", fa: "ساخت حساب شرکت" };

export default async function SignupPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  await sendSignedInHome();
  const country = (await visitorCountries(locale))[0] ?? "DE";
  return (
    <DoorStage door="signup" lang={locale} title={T[locale.slice(0, 2)] ?? T.en} inSite>
      <Signup locale={locale} country={country} catalog={{ industries: (await getCatalog()).industries, sectors: [] }} start={personaPublicCopy(locale).start} brand={BRAND} />
    </DoorStage>
  );
}
