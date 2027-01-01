"use client";
import { useEffect } from "react";
import { rememberAccountCookie, type AccountKind } from "@/ui/site/account-cookie";

/** Placed in the signed-in client and partner areas: tells this browser it has an account (see account-cookie.ts). */
export function RememberAccount({ kind }: { kind: AccountKind }) {
  useEffect(() => { document.cookie = rememberAccountCookie(kind); }, [kind]);
  return null;
}
