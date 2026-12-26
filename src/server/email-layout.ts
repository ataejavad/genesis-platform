import { BRAND, sloganFor } from "@/config/brand";
import { buttonAction, emailCopyFor } from "@/config/email-copy";
import type { Mail, Mailer } from "@/providers/email";

/*
 * One branded frame for every email we send (Javad 2026-12-26: "one tidy, formal, professional template").
 * Templates stay plain text (one source, easy to translate, the text part every mail app can read); this file turns that
 * text into the HTML version: logo header, white letter card, real buttons for links on their own line, the sign-off with
 * our slogan, and a quiet footer. Built with tables and inline styles because mail apps (Outlook, Gmail) ignore modern CSS.
 *
 * Rules the text follows (already true for every template):
 * - paragraphs are separated by an empty line; a single line break stays a line break
 * - a link alone on its line becomes a button; a link inside a sentence stays a link
 * - lines starting with "• " become a list
 * - the last paragraph starting with "— " is the sign-off (our name, then slogan + descriptor); added when missing
 */

const C = BRAND.colors;
const appUrl = () => (process.env.APP_URL ?? process.env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(/\/$/, "");
const URL_ONLY = /^https?:\/\/\S+$/;
const URL_IN_TEXT = /https?:\/\/[^\s<>"]+[^\s<>".,;:!?)»”]/g;
const HAS_URL = /https?:\/\//;
const RTL_SCRIPT = /[\u0590-\u08FF]/;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const linkify = (s: string) => {
  let out = "";
  let last = 0;
  for (const m of s.matchAll(URL_IN_TEXT)) {
    out += esc(s.slice(last, m.index)) + `<a href="${esc(m[0])}" style="color:${C.orangeDeep};text-decoration:underline;word-break:break-all">${esc(m[0])}</a>`;
    last = m.index! + m[0].length;
  }
  return out + esc(s.slice(last));
};

type Part = { kind: "text"; lines: string[] } | { kind: "list"; items: string[] } | { kind: "button"; url: string } | { kind: "facts"; rows: [string, string][] };

// "Label: value" (short label, no link): a paragraph made only of such lines (2 or more) becomes a facts box
const FACT = /^([^:\n]{2,28}):\s+(\S.*)$/;

function parts(block: string): Part[] {
  const lines = block.split("\n").map((l) => l.trim());
  if (lines.length >= 2 && lines.every((l) => FACT.test(l) && !HAS_URL.test(l))) {
    return [{ kind: "facts", rows: lines.map((l) => { const m = l.match(FACT)!; return [m[1], m[2]] as [string, string]; }) }];
  }
  const out: Part[] = [];
  for (const raw of block.split("\n")) {
    const line = raw.trimEnd();
    const prev = out[out.length - 1];
    if (URL_ONLY.test(line.trim())) out.push({ kind: "button", url: line.trim() });
    else if (/^[•·-] /.test(line.trim())) prev?.kind === "list" ? prev.items.push(line.trim().slice(2)) : out.push({ kind: "list", items: [line.trim().slice(2)] });
    else prev?.kind === "text" ? prev.lines.push(line) : out.push({ kind: "text", lines: [line] });
  }
  return out;
}

export type EmailFrame = { subject: string; text: string; locale?: string; unsubscribeUrl?: string; audience?: string; legal?: string; helpEmail?: string };

/** The HTML version of a plain-text email, in our one branded frame. */
export function renderEmailHtml(m: EmailFrame): string {
  const rtl = m.locale ? m.locale.slice(0, 2) === "fa" : RTL_SCRIPT.test(m.text);
  const lang = m.locale?.slice(0, 2) ?? (rtl ? "fa" : "en");
  const t = emailCopyFor(lang);
  const dir = rtl ? "rtl" : "ltr";
  const align = rtl ? "right" : "left";
  const font = rtl ? "Vazirmatn,Tahoma,'Segoe UI',Arial,sans-serif" : "Inter,'Segoe UI',Helvetica,Arial,sans-serif";

  // split off the sign-off ("— name" + slogan lines); every email ends with one
  const blocks = m.text.replace(/\r\n/g, "\n").trim().split(/\n{2,}/);
  let signIdx = blocks.length - 1;
  while (signIdx >= 0 && !blocks[signIdx].trimStart().startsWith("— ")) signIdx--;
  const [signName, ...signLines] = signIdx >= 0 ? blocks.splice(signIdx, 1)[0].trim().slice(2).split("\n") : [BRAND.name];
  const slogan = sloganFor(lang);
  const [sloganLine, descriptor] = signLines.length ? [signLines[0], signLines.slice(1).join(" ")] : [slogan.line, slogan.descriptor];

  const p = `margin:0 0 16px;font-size:15px;line-height:1.65;color:${C.ink}`;
  const body = blocks
    .flatMap(parts)
    .map((part) => {
      if (part.kind === "text") return `<p style="${p}">${part.lines.map(linkify).join("<br>")}</p>`;
      if (part.kind === "facts")
        return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;background:${C.paper};border-radius:8px">${part.rows
          .map(([k, v], i) => `<tr><td style="padding:${i ? 6 : 14}px 18px ${i === part.rows.length - 1 ? 14 : 6}px;font-size:13px;color:${C.stoneDark};white-space:nowrap;vertical-align:top;width:1%">${esc(k)}</td><td style="padding:${i ? 6 : 14}px 18px ${i === part.rows.length - 1 ? 14 : 6}px;font-size:15px;font-weight:600;color:${C.ink};word-break:break-word">${esc(v)}</td></tr>`)
          .join("")}</table>`;
      if (part.kind === "list")
        return `<ul style="margin:0 0 16px;padding-${rtl ? "right" : "left"}:20px;font-size:15px;line-height:1.65;color:${C.ink}">${part.items.map((i) => `<li style="margin:0 0 6px">${linkify(i)}</li>`).join("")}</ul>`;
      return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 8px"><tr><td style="border-radius:6px;background:${C.orangeDeep}">
<a href="${esc(part.url)}" style="display:inline-block;padding:13px 28px;font-family:${font};font-size:15px;font-weight:600;line-height:1;color:#ffffff;text-decoration:none;border-radius:6px">${esc(t.buttons[buttonAction(part.url)])}&nbsp;${rtl ? "&larr;" : "&rarr;"}</a></td></tr></table>
<p style="margin:0 0 20px;font-size:12px;line-height:1.5;color:${C.stoneDark}">${esc(t.copyLink)}<br><a href="${esc(part.url)}" style="color:${C.stoneDark};word-break:break-all">${esc(part.url)}</a></p>`;
    })
    .join("\n");

  // preview line in the inbox list: the first sentence after the greeting
  const preheader = blocks.slice(blocks.length > 1 ? 1 : 0).join(" ").replace(URL_IN_TEXT, "").replace(/\s+/g, " ").trim().slice(0, 140);
  const site = appUrl();
  const help = m.helpEmail || BRAND.contactEmail;
  const reason = t.reason[(m.audience ?? "other") as keyof typeof t.reason] ?? t.reason.other;
  const siteLabel = site.replace(/^https?:\/\//, "");

  return `<!DOCTYPE html>
<html lang="${lang}" dir="${dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${esc(m.subject)}</title>
<style>@media (max-width:480px){.lp-card{padding:28px 22px 22px !important}}</style>
</head>
<body style="margin:0;padding:0;background:${C.paper};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.paper}">
<tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" dir="${dir}" style="max-width:600px;font-family:${font};text-align:${align}">
<tr><td style="padding:0 4px 20px" align="${align}">
<a href="${esc(site)}" style="text-decoration:none"><img src="${esc(site)}/brand/email-logo.png" width="200" height="24" alt="${esc(BRAND.name)}" style="display:block;border:0;width:200px;height:auto;color:${C.ink};font-size:18px;font-weight:700"></a>
</td></tr>
<tr><td class="lp-card" style="background:#ffffff;border-radius:10px;border-top:4px solid ${C.orange};padding:36px 40px 28px">
<h1 style="margin:0 0 24px;font-size:22px;line-height:1.3;font-weight:700;color:${C.ink};letter-spacing:-0.01em">${esc(m.subject)}</h1>
${body}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:12px;border-top:1px solid #E6E3DD"><tr><td style="padding-top:20px">
<p style="margin:0 0 4px;font-size:15px;font-weight:700;color:${C.ink}">${esc(signName)}</p>
${sloganLine ? `<p style="margin:0;font-size:14px;line-height:1.5;color:${C.orangeDeep};font-weight:600">${esc(sloganLine)}</p>` : ""}
${descriptor ? `<p style="margin:2px 0 0;font-size:13px;line-height:1.5;color:${C.stoneDark}">${esc(descriptor)}</p>` : ""}
</td></tr></table>
</td></tr>
<tr><td style="padding:22px 8px 0;font-size:12px;line-height:1.6;color:${C.stoneDark}" align="${align}">
<p style="margin:0 0 4px"><strong style="color:${C.ink}">${esc(BRAND.name)}</strong> &middot; <a href="${esc(site)}" style="color:${C.stoneDark};text-decoration:none">${esc(siteLabel)}</a>${m.unsubscribeUrl ? ` &middot; <a href="${esc(m.unsubscribeUrl)}" style="color:${C.stoneDark};text-decoration:underline">${esc(t.unsubscribe)}</a>` : ""}</p>
<p style="margin:0 0 4px">${esc(t.help.replace("{email}", "\u0000"))
    .split("\u0000")
    .join(`<a href="mailto:${esc(help)}" style="color:${C.stoneDark};text-decoration:underline">${esc(help)}</a>`)}</p>
<p style="margin:0 0 4px">${esc(reason)}</p>
${m.legal ? `<p style="margin:8px 0 0;color:${C.stone}">${esc(m.legal)}</p>` : ""}
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

/**
 * Every mailer business code gets wraps its emails in the frame. Emails that must look like a person's own message stay
 * plain text (layout "plain"): first cold messages, and messages we send in a client's name.
 */
export function withBrandedLayout(mailer: Mailer): Mailer {
  return {
    provider: mailer.provider,
    send: (m: Mail) => mailer.send(m.html || m.layout === "plain" ? m : { ...m, html: renderEmailHtml(m) }),
  };
}
