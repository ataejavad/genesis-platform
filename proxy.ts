import { NextResponse, type NextRequest } from "next/server";
import { LOCALES } from "@/config/locales";
import { sectionWords } from "@/config/trade-copy";

const SECTION = sectionWords();
// /<language>-<country>/<section word of that language>/<industry word>[/<news word>]
const TRADE = /^\/([a-z]{2})-([a-z]{2})\/([a-z]+)\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\/([a-z]+))?\/?$/;

// 1. Industry pages on the 3D template (Javad 2026-12-27): one address per market country × language, served by
//    app/(trade). The page itself checks the industry and language; it carries its own canonical + hreflang.
// 2. Every other public page: hreflang as an HTTP Link header (each URL lists its other language versions), so search
//    engines show visitors their own language without us redirecting anyone by IP.
export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const m = TRADE.exec(path);
  if (m && SECTION[m[1]] === m[3]) {
    const url = request.nextUrl.clone();
    url.pathname = `/trade/${m[1]}-${m[2]}/${m[4]}${m[5] ? `/${m[5]}` : ""}`;
    const headers = new Headers(request.headers);
    headers.set("x-trade-page", "1");
    return NextResponse.rewrite(url, { request: { headers } });
  }
  if (path.startsWith("/trade/")) {
    // the internal address is not a page of its own
    const headers = new Headers(request.headers);
    headers.set("x-trade-page", "0");
    return NextResponse.next({ request: { headers } });
  }
  const [, first, ...rest] = path.split("/");
  const response = NextResponse.next();
  if (!Object.hasOwn(LOCALES, first)) return response;
  const tail = rest.length ? `/${rest.join("/")}` : "";
  const origin = request.nextUrl.origin;
  const links = Object.keys(LOCALES).map((code) => `<${origin}/${code}${tail}>; rel="alternate"; hreflang="${code}"`);
  links.push(`<${origin}/>; rel="alternate"; hreflang="x-default"`);
  response.headers.set("Link", links.join(", "));
  return response;
}

export const config = { matcher: ["/((?!api|_next|portal|partner|cockpit|map|.*\\..*).*)"] };
