import { permanentRedirect } from "next/navigation";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ tab?: string }> };

// The marketplace moved to its own section, /[locale]/marketplace (Javad 2026-12-26); old links keep working.
// Company Persona pages stay at /[locale]/persona/marketplace/[slug].
export default async function OldMarketplace({ params, searchParams }: Props) {
  const { locale } = await params;
  const { tab } = await searchParams;
  permanentRedirect(`/${locale}/marketplace${tab ? `?tab=${encodeURIComponent(tab)}` : ""}`);
}
