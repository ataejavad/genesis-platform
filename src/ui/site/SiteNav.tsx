"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";

/** A <details> menu that closes on route change, outside click or Escape. */
export function Drop({ summary, className, children }: { summary: ReactNode; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const path = usePathname();
  useEffect(() => {
    if (ref.current) ref.current.open = false;
  }, [path]);
  useEffect(() => {
    const close = (e: Event) => {
      const el = ref.current;
      if (!el?.open) return;
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !el.contains(e.target as Node)) el.open = false;
    };
    document.addEventListener("click", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", close);
    };
  }, []);
  return (
    <details ref={ref} className={className}>
      <summary>{summary}</summary>
      {children}
    </details>
  );
}

/** "Impianti · Italia" next to the logo while the visitor is on an industry site: a label, never a sub-brand (doc 00 §9.8). */
export function SiteChip({ sites }: { sites: { key: string; label: string }[] }) {
  const path = usePathname();
  const m = path.match(/\/hub\/([a-z0-9-]+)\/([a-z]{2})(?:\/|$)/);
  const site = m && sites.find((s) => s.key === `${m[1]}-${m[2]}`);
  return site ? <span className="lp-chip">{site.label}</span> : null;
}

/** Hero picker: industry, then the countries that industry has a site in. */
export function IndustryPicker({
  locale,
  sites,
  copy,
}: {
  locale: string;
  sites: { industry: string; name: string; countries: { code: string; name: string }[] }[];
  copy: { title: string; industry: string; country: string; go: string };
}) {
  const router = useRouter();
  const [industry, setIndustry] = useState(sites[0]?.industry ?? "");
  const countries = sites.find((s) => s.industry === industry)?.countries ?? [];
  const [country, setCountry] = useState(countries[0]?.code ?? "");
  return (
    <form
      className="lp-picker"
      onSubmit={(e) => {
        e.preventDefault();
        if (industry && country) router.push(`/${locale}/hub/${industry}/${country.toLowerCase()}`);
      }}
    >
      <b>{copy.title}</b>
      <div className="f">
        <label>
          <span className="sr-only">{copy.industry}</span>
          <select
            value={industry}
            onChange={(e) => {
              setIndustry(e.target.value);
              setCountry(sites.find((s) => s.industry === e.target.value)?.countries[0]?.code ?? "");
            }}
          >
            {sites.map((s) => <option key={s.industry} value={s.industry}>{s.name}</option>)}
          </select>
        </label>
        <label>
          <span className="sr-only">{copy.country}</span>
          <select value={country} onChange={(e) => setCountry(e.target.value)}>
            {countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
          </select>
        </label>
        <button className="lp-btn or" type="submit">{copy.go} →</button>
      </div>
    </form>
  );
}
