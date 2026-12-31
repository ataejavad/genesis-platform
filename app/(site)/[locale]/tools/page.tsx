import { permanentRedirect } from "next/navigation";

// Free tools page removed (Javad 2026-12-31: no savings calculator, weekly tender alert or GDPR check on the new site).
// The one free tool left is the company check-up; old links land there.
export default async function Tools({ params }: { params: Promise<{ locale: string }> }) {
  permanentRedirect(`/${(await params).locale}/checkup`);
}
