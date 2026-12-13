import { permanentRedirect } from "next/navigation";

type Props = { params: Promise<{ locale: string }> };

// "Packages" merged into the one AI transformation path (Javad 2026-12-13): old links land on the path table.
export default async function PackagesPage({ params }: Props) {
  const { locale } = await params;
  permanentRedirect(`/${locale}/transformation#path`);
}
