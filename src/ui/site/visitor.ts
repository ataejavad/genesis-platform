import { cookies, headers } from "next/headers";
import { getDb } from "@/db";
import { isLocale, LOCALES } from "@/config/locales";
import { getCurrentUser } from "@/lib/auth";
import { customerOrgFor } from "@/server/portal";
import { forYou, resolveVisitor, type VisitorProfile } from "@/server/visitor";
import { allResearch } from "@/server/hubs";
import { VIEW_COOKIE } from "@/ui/site/view";
import { ACCOUNT_COOKIE, type AccountKind } from "@/ui/site/account-cookie";

type Search = { k?: string; q?: string; utm_term?: string; all?: string; as?: string };

/** This request's visitor (signal ladder in src/server/visitor.ts) and what the site shows them. */
export async function currentVisitor(locale: string, sp: Search = {}) {
  const jar = await cookies();
  const h = await headers();
  const user = await getCurrentUser().catch(() => null);
  const mine = user && user.role !== "admin" ? await customerOrgFor(getDb(), user.id).catch(() => null) : null;
  const profile = await resolveVisitor(getDb(), {
    cookie: (n) => jar.get(n)?.value,
    ipCountry: h.get("cf-ipcountry") ?? h.get("x-vercel-ip-country"),
    localeCountry: isLocale(locale) ? LOCALES[locale].country : null,
    k: sp.k ?? null,
    q: sp.q ?? sp.utm_term ?? null,
    org: mine ? { id: mine.org.id, name: mine.org.name, industry: mine.org.industry, country: mine.org.country } : null,
  }).catch((): VisitorProfile => ({ level: 0, via: "ip", country: null, industry: null, company: null, focus: null, needs: [], terms: [], source: null, identity: null }));
  // ?all=1: the visitor asked to see the whole site; ?as=demo shows a sample known visitor (mockups, sales demos)
  if (sp.as === "demo") Object.assign(profile, { level: 2, via: "check", industry: "installers", country: "IT", company: { name: "Impianti Demo Srl", vat: "verified" }, needs: ["deadlines", "tenders"], focus: "deadlines" });
  const showAll = sp.all === "1" || !profile.industry;
  const fy = showAll ? null : await forYou(getDb(), profile, locale).catch(() => null);
  const all = allResearch().filter((r) => r.industry === profile.industry);
  const research = all.find((r) => r.country === profile.country) ?? all[0];
  const lang = locale.slice(0, 2) as "en";
  const trade = research ? (research.site?.label?.[lang] ?? research.site?.label?.en ?? research.name[lang] ?? research.name.en) : null;
  // the visitor chose the general mother site (Javad 2026-12-13): the home stays general until they switch back
  const general = jar.get(VIEW_COOKIE)?.value === "general";
  // account-aware header (Javad 2027-01-01): signed in → "My dashboard"; a browser that signed in before → the
  // button opens sign-in. The cookie holds only "client" or "partner", never who it is.
  const signedIn: AccountKind | "team" | null = user ? (user.role === "partner" ? "partner" : user.role === "admin" ? "team" : "client") : null;
  const seen = jar.get(ACCOUNT_COOKIE)?.value;
  const known: AccountKind | null = seen === "client" || seen === "partner" ? seen : null;
  return { profile, fy: fy && fy.cards.length ? fy : null, trade, who: profile.company?.name ?? trade, general, signedIn, known };
}
