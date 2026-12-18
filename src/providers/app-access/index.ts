import type { Env } from "../registry";
import { KINDS } from "../registry";
import { signedLaunch } from "./signed";

/*
 * How a person gets into an app we deliver (My apps, Javad 2026-12-17). The customer always opens it through our
 * own launch link (/api/apps/<id>/open), never through the vendor's address, so the vendor behind a white-label
 * app can be swapped without the customer noticing. Each app row names its access adapter:
 *   - link:   the app's own address (public dashboards, forms, apps with their own sign-in)
 *   - signed: the address plus a short-lived signed sign-in token (HS256 JWT, APP_SSO_SECRET), which most
 *             white-label and embedding tools accept for single sign-on
 * A vendor with its own sign-in API (e.g. a magic-link endpoint) is one more adapter file here.
 */

export type Viewer = { userId: string; email: string; name: string; orgId: string | null; partnerId: string | null; lang: string };
export type LaunchApp = { id: string; url: string; access: string };
export type AppAccess = { id: string; launch: (app: LaunchApp, viewer: Viewer, now?: Date) => string };

export const plainLink: AppAccess = { id: "link", launch: (app) => app.url };

const ACCESS = () => KINDS.find((k) => k.kind === "app_access")!.options;

/** The adapter for one app: its own choice when that adapter can work (keys set), else the plain link. */
export function appAccessFor(access: string, env: Env = process.env): AppAccess {
  const opt = ACCESS().find((o) => o.id === access && o.state === "ready");
  if (opt && opt.keys.every((k) => env[k])) {
    if (opt.id === "signed") return signedLaunch(env.APP_SSO_SECRET!);
  }
  return plainLink;
}

/** Access choices for the cockpit form (ready adapters only) and whether each can work now. */
export const accessChoices = (env: Env = process.env) => ACCESS().filter((o) => o.state === "ready").map((o) => ({ id: o.id, label: o.label, ready: o.keys.every((k) => env[k]) }));
