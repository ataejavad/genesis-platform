import type { CompanyRegistry, RegistryRecord } from "./index";

// GLEIF public API (free, no key, CC0 data): https://www.gleif.org/en/lei-data/gleif-api
const BASE = "https://api.gleif.org/api/v1/lei-records";

type Rec = { id?: string; attributes?: { lei?: string; entity?: { legalName?: { name?: string }; legalAddress?: { country?: string }; registeredAs?: string | null; status?: string }; registration?: { status?: string; nextRenewalDate?: string } } };

function toRecord(r: Rec): RegistryRecord | null {
  const a = r.attributes;
  const lei = a?.lei ?? r.id;
  if (!lei || !a?.entity?.legalName?.name) return null;
  const next = a.registration?.nextRenewalDate ? new Date(a.registration.nextRenewalDate) : null;
  return {
    lei,
    legalName: a.entity.legalName.name,
    country: a.entity.legalAddress?.country ?? null,
    registeredAs: a.entity.registeredAs ?? null,
    entityStatus: a.entity.status ?? "UNKNOWN",
    registrationStatus: a.registration?.status ?? "UNKNOWN",
    nextRenewal: next && !Number.isNaN(next.getTime()) ? next : null,
  };
}

export function gleifRegistry(fetchImpl: typeof fetch = fetch): CompanyRegistry {
  const get = async (url: string) => {
    try {
      const res = await fetchImpl(url, { headers: { accept: "application/vnd.api+json" }, signal: AbortSignal.timeout(8000) });
      if (!res.ok) return null;
      return (await res.json()) as { data?: Rec | Rec[] };
    } catch {
      return null;
    }
  };
  return {
    provider: "gleif",
    byLei: async (lei) => {
      const clean = lei.toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (!/^[A-Z0-9]{20}$/.test(clean)) return null;
      const j = await get(`${BASE}/${clean}`);
      return j?.data && !Array.isArray(j.data) ? toRecord(j.data) : null;
    },
    search: async (name, country) => {
      const q = new URLSearchParams({ "filter[entity.legalName]": name.trim().slice(0, 120), "page[size]": "5" });
      if (country) q.set("filter[entity.legalAddress.country]", country.toUpperCase());
      const j = await get(`${BASE}?${q}`);
      return Array.isArray(j?.data) ? j.data.flatMap((r) => toRecord(r) ?? []) : [];
    },
  };
}
