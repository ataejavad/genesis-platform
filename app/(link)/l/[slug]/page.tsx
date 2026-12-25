import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { fill, salesLinkCopy } from "@/config/sales-link-copy";
import { DEFAULT_LOCALE, LOCALES, matchLocale } from "@/config/locales";
import { getDb } from "@/db";
import { BRAND } from "@/mock/data";
import { countVisit, publicLink } from "@/server/sales-links";
import { OrderBox } from "@/ui/site/OrderBox";

export const dynamic = "force-dynamic";

const LANGS = ["it", "de", "en", "fa"] as const;
const pickText = (r: Record<string, string>, lang: string) => r[lang] ?? r.en ?? Object.values(r)[0] ?? "";
const eur = (n: number) => `€${n.toLocaleString("en-GB")}`;

async function langOf(asked: string | undefined, supplierLocale: string) {
  if (asked && (LANGS as readonly string[]).includes(asked)) return asked;
  const m = matchLocale((await headers()).get("accept-language"));
  return m ? LOCALES[m].lang : (LANGS as readonly string[]).includes(supplierLocale.slice(0, 2)) ? supplierLocale.slice(0, 2) : "en";
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const l = await publicLink(getDb(), slug).catch(() => null);
  return l ? { title: `${l.supplier.name} · ${BRAND}`, description: fill(salesLinkCopy(l.supplier.locale).page.by, { name: l.supplier.name }) } : { title: BRAND };
}

/**
 * The supplier's own page its customers open from its link: its name, its packages that passed our check at its own
 * prices, and the order conversation. The order carries the link (our lower share); the work comes back to this
 * supplier only, with our contract, invoice and quality check.
 */
export default async function SalesLinkPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ p?: string; lang?: string }> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const db = getDb();
  const l = await publicLink(db, slug);
  if (!l) notFound();
  await countVisit(db, l.link.id).catch(() => null);
  const lang = await langOf(sp.lang, l.supplier.locale);
  const t = salesLinkCopy(lang).page;
  const dir = lang === "fa" ? "rtl" : "ltr";
  const country = new Intl.DisplayNames([lang], { type: "region" }).of(l.supplier.country) ?? l.supplier.country;
  const chosen = l.packages.find((x) => x.item.slug === sp.p) ?? l.packages[0];
  const q = (p?: string, lg = lang) => `?${new URLSearchParams({ ...(p ? { p } : {}), lang: lg }).toString()}`;
  const per = (monthly: number) => (monthly ? t.perMonth : t.once);
  const locale = (Object.keys(LOCALES) as (keyof typeof LOCALES)[]).find((k) => LOCALES[k].lang === lang) ?? DEFAULT_LOCALE;
  return (
    <html lang={lang} dir={dir}>
      <body>
        <header className="wrap-site row" style={{ padding: "14px 20px", gap: 12 }}>
          <span className="muted small">{BRAND}</span>
          <nav className="row small" style={{ gap: 8, marginInlineStart: "auto" }} aria-label="Language">
            {LANGS.map((x) => (x === lang ? <b key={x}>{x.toUpperCase()}</b> : <a key={x} href={q(chosen?.item.slug, x)} hrefLang={x}>{x.toUpperCase()}</a>))}
          </nav>
        </header>
        <main className="wrap-site section stack" style={{ gap: 22 }}>
          <div className="stack" style={{ gap: 6 }}>
            <h1 style={{ margin: 0 }}>{l.supplier.name}</h1>
            <div className="muted">{fill(t.by, { name: l.supplier.name })} · {fill(t.from, { country })}</div>
          </div>
          {!chosen ? (
            <div className="card muted">{fill(t.empty, { name: l.supplier.name })}</div>
          ) : (
            <div className="grid g-2-1" style={{ alignItems: "start" }}>
              <div className="stack" style={{ gap: 14 }}>
                <h2 style={{ margin: 0 }}>{t.packages}</h2>
                {l.packages.map(({ item: it, terms }) => {
                  const on = it.slug === chosen.item.slug;
                  const price = terms.monthlyEur || terms.priceEur;
                  return (
                    <div key={it.id} className="card stack" style={{ gap: 8, outline: on ? "2px solid var(--brand)" : undefined }}>
                      <div className="row" style={{ gap: 10 }}>
                        <span style={{ fontSize: 26 }} aria-hidden>{it.icon}</span>
                        <h3 className="grow" style={{ margin: 0 }}>{pickText(it.name, lang)}</h3>
                        <b>{eur(price)}</b><span className="muted small">{per(terms.monthlyEur)}</span>
                      </div>
                      {pickText(it.outcome, lang) && <div className="callout ai">{pickText(it.outcome, lang)}</div>}
                      {it.includes.length > 0 && <ul style={{ margin: 0 }}>{it.includes.map((x, i) => <li key={i}>{pickText(x, lang)}</li>)}</ul>}
                      <div className="row small" style={{ gap: 8 }}>
                        <span className="badge gray">⏱ {fill(t.days, { n: it.deliveryDays ?? 14 })}</span>
                        <span className="grow" />
                        {on ? <span className="badge ok">✓ {t.chosen}</span> : <a className="btn sm" href={`${q(it.slug)}#order`}>{t.choose}</a>}
                      </div>
                    </div>
                  );
                })}
                <div className="card stack" style={{ gap: 6 }}>
                  <ul className="small" style={{ margin: 0 }}>{t.how.map((x) => <li key={x}>{x}</li>)}</ul>
                </div>
              </div>
              <div id="order">
                <OrderBox
                  key={chosen.item.slug}
                  locale={lang}
                  link={l.link.slug}
                  industry="other"
                  country={l.supplier.country.toLowerCase()}
                  pkg={{ slug: chosen.item.slug, setupEur: chosen.terms.monthlyEur ? chosen.terms.priceEur : 0, monthlyEur: chosen.terms.monthlyEur }}
                  plans={[{ name: pickText(chosen.item.name, lang), price: chosen.terms.monthlyEur || chosen.terms.priceEur, per: per(chosen.terms.monthlyEur), features: [] }]}
                />
              </div>
            </div>
          )}
        </main>
        <footer className="wrap-site muted small" style={{ padding: "30px 20px" }}>
          {BRAND} · <a href={`/${locale}/legal`}>{t.legal}</a>
        </footer>
      </body>
    </html>
  );
}
