"use client";

import { guestSignOut } from "./actions";

export function GuestSignOut({ label }: { label: string }) {
  return <button onClick={async () => { await guestSignOut(); location.reload(); }}>{label}</button>;
}
