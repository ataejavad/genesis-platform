// Turns a 3D page module (English source) into the HTML for one locale: language dictionary + the sample's file links
// mapped to the live routes. Pure string work, so it runs on the server and is easy to test.
import { dictFor } from "./i18n";

// sample file name → live path under /{locale} ("" = home). Industry pages go through /hub, which forwards to the page engine.
const ROUTES: Record<string, string> = {
  index: "", services: "/transformation", area: "/services", packages: "/packages", consulting: "/consulting", dedicated: "/dedicated",
  "customer-finding": "/customer-finding", persona: "/persona", marketplace: "/marketplace", industries: "/industries", insights: "/media",
  about: "/about", metalwork: "/hub/metal/it", "metalwork-news": "/hub/metal/it", installers: "/hub/installers/it", "installers-news": "/hub/installers/it",
};

export function mapLinks(s: string, locale: string): string {
  const home = `/${locale}`;
  return s
    .replace(/services\.html#end/g, `${home}/checkup`)
    .replace(/\b([a-z-]+)\.html(#[\w-]+)?/g, (all, name: string, hash = "") => (name in ROUTES ? `${home}${ROUTES[name]}${hash}` : all));
}

/** EN → target replacements, longest first. Short keys (under 10 characters) only as whole quoted strings or element text, so
 *  "All" never changes inside "Allow". */
export function translate(s: string, dict: Record<string, string>): string {
  const keys = Object.keys(dict).sort((a, b) => b.length - a.length);
  for (const k of keys) {
    const v = dict[k];
    if (k.length >= 10) {
      s = s.split(k).join(v);
      // inside the page scripts an apostrophe is written \'
      if (k.includes("'")) s = s.split(k.replace(/'/g, "\\'")).join(v);
    }
    else for (const [a, b] of [[`'${k}'`, `'${v}'`], [`"${k}"`, `"${v}"`], [`>${k}<`, `>${v}<`], ["`" + k + "`", "`" + v + "`"]]) s = s.split(a).join(b);
  }
  return s;
}

// The live site's global classes (ui.css: .hero, .card, .btn, .grid, .row …) share names with the 3D pages. This puts them back
// to the browser default inside a 3D page; the page's own rules come after and win.
const RESET = `[data-p3d] .hero{padding:0;display:block;grid-template-columns:none;gap:normal;align-items:normal}
[data-p3d] .card{background:none;border:0;border-radius:0;padding:0;box-shadow:none}
[data-p3d] .btn{display:inline-block;gap:normal;font-weight:600;font-size:14px;border:1.5px solid currentColor;background:none;color:inherit;border-radius:99px;padding:8px 15px}
[data-p3d] .grid,[data-p3d] .row{display:block;gap:normal;flex-wrap:nowrap;align-items:normal}
[data-p3d] .lead,[data-p3d] .muted{font-size:inherit;color:inherit}
[data-p3d] :is(h1,h2,h3,h4,p){margin:revert;line-height:revert;font-size:revert}
[data-p3d] a{color:inherit}
[data-p3d] :is(input,select,textarea){width:revert;padding:revert;border-radius:revert;border:revert;background:revert;color:revert}
[data-p3d] .chip,[data-p3d] .badge{display:revert;padding:revert;border-radius:revert;border:revert;background:revert;font-size:revert;color:inherit;font-weight:revert;white-space:revert}
`;

export function renderPage(p: { html: string; css: string }, page: string, locale: string): { html: string; css: string } {
  const dict = dictFor(page, locale);
  return { html: mapLinks(translate(p.html, dict), locale), css: RESET + scopeCss(p.css) };
}

/** Title and description of a 3D page in one locale (from the page's own English text and the dictionary). */
export function pageMeta(p: { title: string; description: string }, page: string, locale: string) {
  const dict = dictFor(page, locale);
  return { title: translate(p.title, dict), description: translate(p.description, dict) };
}

/** Scopes a page's CSS to its container, so the 3D page and the live parts (chat, forms, footer) never restyle each other.
 *  html, body and :root rules stay global (the page sets the background as you scroll); @keyframes stay as they are. */
export function scopeCss(css: string, scope = "[data-p3d]"): string {
  let out = "";
  let i = 0;
  while (i < css.length) {
    const open = css.indexOf("{", i);
    if (open < 0) { out += css.slice(i); break; }
    const head = css.slice(i, open).trim();
    if (head.startsWith("@media") || head.startsWith("@supports") || head.startsWith("@container")) {
      // find the matching brace of the block and scope its inside
      let depth = 1, j = open + 1;
      while (j < css.length && depth) { if (css[j] === "{") depth++; else if (css[j] === "}") depth--; j++; }
      out += `${head}{${scopeCss(css.slice(open + 1, j - 1), scope)}}`;
      i = j;
      continue;
    }
    const close = css.indexOf("}", open);
    if (head.startsWith("@")) {
      // @keyframes / @font-face: copy the whole block untouched
      let depth = 1, j = open + 1;
      while (j < css.length && depth) { if (css[j] === "{") depth++; else if (css[j] === "}") depth--; j++; }
      out += css.slice(i, j);
      i = j;
      continue;
    }
    const sel = head
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => (/^(html|body|:root)\b/.test(s) ? s : `${scope} ${s}`))
      .join(",");
    out += `${sel}{${css.slice(open + 1, close)}}`;
    i = close + 1;
  }
  return out;
}
