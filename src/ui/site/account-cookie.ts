/**
 * Account-aware header (Javad 2027-01-01). After a sign-in the browser remembers only that it has an account here and
 * whether as client or partner: no name, no email, no id. It is a functional cookie like the language choice (it only
 * changes where the header button leads), kept 1 year and not cleared on sign-out, so the next visit opens sign-in.
 */
export type AccountKind = "client" | "partner";
export const ACCOUNT_COOKIE = "lp_acct";
export const rememberAccountCookie = (k: AccountKind) => `${ACCOUNT_COOKIE}=${k}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
