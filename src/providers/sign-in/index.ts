import type { Env } from "../registry";

/*
 * Sign in with another account (Javad 2026-12-31: Google, Microsoft, Apple, Facebook, GitHub, LinkedIn on the sign-in
 * page, like nvidia.com). Each company is switched on only by its own keys, several at once; with none set, people sign
 * in with email and password (the fallback). The OAuth exchange runs inside Better Auth; business code only reads
 * `signInChoices()` (which buttons work) and passes `socialProviders(env)` to the auth set-up.
 *
 * Rule: another account signs in only someone we already know (same email as an existing account). A stranger is sent
 * to the sign-up, which creates the company and its owner, so no account without a company and a role appears.
 */

export const SIGN_IN_COMPANIES = ["google", "microsoft", "apple", "facebook", "github", "linkedin"] as const;
export type SignInCompany = (typeof SIGN_IN_COMPANIES)[number];

const KEYS: Record<SignInCompany, [string, string]> = {
  google: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
  microsoft: ["MICROSOFT_CLIENT_ID", "MICROSOFT_CLIENT_SECRET"],
  apple: ["APPLE_CLIENT_ID", "APPLE_CLIENT_SECRET"],
  facebook: ["FACEBOOK_CLIENT_ID", "FACEBOOK_CLIENT_SECRET"],
  github: ["GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET"],
  linkedin: ["LINKEDIN_CLIENT_ID", "LINKEDIN_CLIENT_SECRET"],
};

export function signInKeys(c: SignInCompany) {
  return KEYS[c];
}

/** The companies whose keys are set, in the order the buttons show. */
export function signInChoices(env: Env = process.env): SignInCompany[] {
  return SIGN_IN_COMPANIES.filter((c) => KEYS[c].every((k) => env[k]?.trim()));
}

/** Better Auth `socialProviders` for the companies that are switched on. */
export function socialProviders(env: Env = process.env) {
  const out: Record<string, Record<string, unknown>> = {};
  for (const c of signInChoices(env)) {
    const [id, secret] = KEYS[c];
    out[c] = {
      clientId: env[id]!.trim(),
      clientSecret: env[secret]!.trim(),
      disableSignUp: true,
      ...(c === "microsoft" ? { tenantId: env.MICROSOFT_TENANT_ID?.trim() || "common" } : {}),
      ...(c === "google" ? { prompt: "select_account" } : {}),
    };
  }
  return out;
}

/** Companies whose email we trust enough to join an existing account with the same email. */
export const TRUSTED_FOR_LINKING: SignInCompany[] = ["google", "microsoft", "apple"];
