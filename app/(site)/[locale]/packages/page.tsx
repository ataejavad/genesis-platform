import type { Metadata } from "next";
import { Page3D } from "@/ui/site3d/Page3D";
import { meta3d } from "@/ui/site3d/meta";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return meta3d("packages", (await params).locale, "/packages");
}

// Packages (Javad ok 2026-12-27 "How to start"): several services joined, by level L2–L4 or by trade.
export default async function PackagesPage({ params }: Props) {
  const { locale } = await params;
  return <main><Page3D name="packages" locale={locale} /></main>;
}
