import type { Env } from "../registry";
import { chosen } from "../registry";
import { gleifRegistry } from "./gleif";

/*
 * Company register lookup for the trust hub (Javad 2026-12-17): is this company registered, active, under this
 * name? COMPANY_REGISTRY_PROVIDER = gleif | none (auto: gleif, free, official, no key). GLEIF covers companies
 * with an LEI; for the others the company uploads its register extract (visura camerale, Handelsregisterauszug)
 * and our team checks it. A national register API (Registro Imprese, OpenCorporates, Creditsafe) is one more file here.
 */

export type RegistryRecord = {
  lei: string;
  legalName: string;
  country: string | null;
  /** the national register number, when GLEIF has it */
  registeredAs: string | null;
  /** ACTIVE / INACTIVE (the company) */
  entityStatus: string;
  /** ISSUED / LAPSED / RETIRED … (the LEI) */
  registrationStatus: string;
  nextRenewal: Date | null;
};

export type CompanyRegistry = {
  provider: string;
  /** one record by LEI; null when unknown or the register does not answer */
  byLei: (lei: string) => Promise<RegistryRecord | null>;
  /** records whose legal name matches, in one country (max 5) */
  search: (name: string, country: string | null) => Promise<RegistryRecord[]>;
};

export function noRegistry(): CompanyRegistry {
  return { provider: "none", byLei: async () => null, search: async () => [] };
}

export function companyRegistryFromEnv(env: Env = process.env, fetchImpl: typeof fetch = fetch): CompanyRegistry {
  switch (chosen("company_registry", env)) {
    case "none":
      return noRegistry();
    default:
      return gleifRegistry(fetchImpl);
  }
}
