import type { Metadata } from "next";
import { PAGES3D, type Page3DName } from "@/site3d";
import { pageMeta } from "@/site3d/render";

/** Metadata for a 3D page: its title, description and canonical address under the locale. */
export function meta3d(name: Page3DName, locale: string, path: string): Metadata {
  const m = pageMeta(PAGES3D[name], name, locale);
  return { title: m.title, description: m.description, alternates: { canonical: `/${locale}${path}` } };
}
