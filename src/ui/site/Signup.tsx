"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { companies, pick, type L } from "@/mock/site";
import { type Industry, industryOfKey } from "@/lib/catalog";
import { rememberIndustry } from "@/ui/site/Remember";
import type { PersonaPublicCopy } from "@/config/persona-public-copy";
import { doorProgress, doorState } from "@/ui/door3d/Stack3D";

// Sign-up without an industry picker (doc 15 §6ه.2): the onboarding agent looks the company up in public
// registers and its website, proposes the NACE code, and the customer only confirms. Prototype: mock lookup.
type Found = { nace: string; name: L; industry?: string; city?: string; country: string };

// Free-text description → NACE: the server matches it against the full NACE Rev. 2.1 tree and our industries (rows in
// the database, src/server/catalog.ts#classifyText); no list of trades lives in this file.
type Lookup = { industries: Industry[]; sectors: { subs: { nace: string; name: L; industry?: string }[] }[] };

// The account step reuses "Start your Persona, free" (src/server/persona-start.ts): a real customer account + owner, the
// email with the set-your-password link (proves the address is theirs), the website read. Same answer for a known email.
export function Signup({ locale, country, catalog, start, brand }: { locale: string; country: string; catalog: Lookup; start: PersonaPublicCopy["start"]; brand: string }) {
  const { industries } = catalog;
  const t = (fa: string, en: string, it: string, de: string) => ({ fa, en, it, de } as Record<string, string>)[locale.slice(0, 2)] ?? en;
  const [step, setStep] = useState<"name" | "looking" | "confirm" | "describe" | "account" | "done">("name");
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [found, setFound] = useState<Found | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [consent, setConsent] = useState(false);
  const [sending, setSending] = useState<"idle" | "sending" | "error">("idle");
  const [hp, setHp] = useState(""); // honeypot
  // the 3D stack beside the form follows the steps: a name lifts L0, the lookup L1, a confirmed industry L2-L3, done = all
  useEffect(() => {
    if (step === "done") doorState("ok");
    else doorProgress({ name: name.trim() ? 1 / 6 : 0, looking: 2 / 6, describe: (text.trim() ? 3 : 2) / 6, confirm: 3 / 6, account: (/.+@.+\..+/.test(email) ? 5 : 4) / 6 }[step]);
  }, [step, name, text, email]);
  const countryName = (cc: string) => new Intl.DisplayNames([locale.slice(0, 2), "en"], { type: "region" }).of(cc);

  const lookup = () => {
    if (!name.trim()) return;
    setStep("looking");
    setTimeout(() => {
      const co = companies.find((c) => c.name.toLowerCase().includes(name.trim().toLowerCase()));
      const hit = co && industryOfKey({ industries, sectors: [] }, co.hub);
      if (co && hit) {
        const { industry, facts } = hit;
        setFound({ nace: industry.naceCodes[0], name: industry.name, industry: industry.slug, city: co.city, country: facts.country });
        setStep("confirm");
      } else {
        setNotFound(true);
        setStep("describe");
      }
    }, 1200);
  };
  const classify = async () => {
    const r = await fetch("/api/v1/catalog/classify", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, lang: locale.slice(0, 2) }) })
      .then((x) => (x.ok ? (x.json() as Promise<{ found: { nace: string; name: L; industry?: string } | null }>) : { found: null }))
      .catch(() => ({ found: null }));
    const sub = r.found;
    setFound(sub ? { nace: sub.nace, name: sub.name, industry: sub.industry, country } : { nace: "?", name: { fa: "در حال بررسی توسط تیم ما", en: "Being classified by our team" }, country });
    setStep("confirm");
  };
  const confirm = () => {
    const ind = industries.find((i) => i.slug === found?.industry);
    if (ind?.live) rememberIndustry(ind.slug);
    setStep("account");
  };
  const create = async () => {
    setSending("sending");
    const res = await fetch("/api/v1/persona/start", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ company: name.trim() || text.trim().slice(0, 120), website, industry: found?.industry ?? null, email, country: found?.country ?? country, locale, consent: true, consentText: start.consent.replace("{brand}", brand), phone: hp }),
    }).catch(() => null);
    if (res?.ok) { setSending("idle"); setStep("done"); } else setSending("error");
  };
  const hub = found && industries.find((i) => i.slug === found.industry && i.live && i.countries.some((f) => f.country === found.country));

  return (
    <div className="card stack" style={{ gap: 14, maxWidth: 640 }}>
      {step === "name" && (
        <form className="stack" style={{ gap: 10 }} onSubmit={(e) => { e.preventDefault(); lookup(); }}>
          <label htmlFor="su-name"><b>{t("نام شرکت شما", "Your company name", "Il nome della vostra azienda", "Name Ihres Unternehmens")}</b></label>
          <input id="su-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Glas Becker GmbH" autoComplete="organization" />
          <div className="muted small">{t("لازم نیست صنعت را از فهرست پیدا کنید؛ ما آن را از ثبت شرکت‌ها و وب‌سایت شما پیدا می‌کنیم.", "No need to find your industry in a list: we look it up in company registers and on your website.", "Non serve cercare il settore in un elenco: lo troviamo nel registro delle imprese e sul vostro sito.", "Sie müssen Ihre Branche nicht in einer Liste suchen: Wir finden sie im Handelsregister und auf Ihrer Website.")}</div>
          <button className="btn primary">{t("پیدا کردن شرکت من", "Find my company", "Trova la mia azienda", "Mein Unternehmen finden")}</button>
        </form>
      )}
      {step === "looking" && (
        <div className="stack" aria-live="polite">
          <b>✦ {t("در حال جستجو…", "Looking you up…", "Vi stiamo cercando…", "Wir suchen Sie…")}</b>
          <div className="muted small">{t("ثبت شرکت‌ها · وب‌سایت شرکت · نقشه گوگل", "Company register · company website · Google Business profile", "Registro imprese · sito aziendale · profilo Google Business", "Handelsregister · Firmenwebsite · Google-Unternehmensprofil")}</div>
        </div>
      )}
      {step === "describe" && (
        <form className="stack" style={{ gap: 10 }} onSubmit={(e) => { e.preventDefault(); void classify(); }}>
          {notFound && <div className="callout small">{t("این شرکت را در منابع عمومی پیدا نکردیم.", "We could not find this company in public sources.", "Non abbiamo trovato questa azienda nelle fonti pubbliche.", "Wir haben dieses Unternehmen in öffentlichen Quellen nicht gefunden.")}</div>}
          <label htmlFor="su-text"><b>{t("با زبان خودتان بگویید شرکتتان چه کار می‌کند", "Describe in your own words what your company does", "Descrivete con parole vostre cosa fa la vostra azienda", "Beschreiben Sie mit eigenen Worten, was Ihr Unternehmen macht")}</b></label>
          <textarea id="su-text" rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder={t("مثلاً: پنجره دوجداره می‌سازیم و نصب می‌کنیم", "e.g. we make and fit double-glazed windows", "es. produciamo e installiamo finestre con doppio vetro", "z. B. wir fertigen und montieren Fenster mit Doppelverglasung")} />
          <button className="btn primary">{t("ادامه", "Continue", "Continua", "Weiter")}</button>
        </form>
      )}
      {step === "confirm" && found && (
        <div className="stack" style={{ gap: 12 }} aria-live="polite">
          <div className="callout ai">
            ✦ {found.nace === "?" ? t("صنعت شما را تیم ما ظرف یک روز دسته‌بندی می‌کند. می‌توانید همین حالا ادامه دهید.", "Our team will classify your industry within a day. You can continue now.", "Il nostro team classificherà il vostro settore entro un giorno. Potete continuare subito.", "Unser Team ordnet Ihre Branche innerhalb eines Tages ein. Sie können gleich weitermachen.") : (
              <>{t("شما", "You are", "Siete", "Sie sind")} <b>{pick(found.name, locale)}</b> <span className="badge gray ltr">NACE {found.nace}</span> {t("در", "in", "a", "in")} <b>{found.city ? `${found.city}, ` : ""}{countryName(found.country)}</b> {t("هستید، درست است؟", "— right?", "— giusto?", "— richtig?")}</>
            )}
          </div>
          <div className="row">
            <button className="btn primary" onClick={confirm}>{found.nace === "?" ? t("ادامه", "Continue", "Continua", "Weiter") : t("بله، درست است", "Yes, that's right", "Sì, è giusto", "Ja, das stimmt")}</button>
            {found.nace !== "?" && <button className="btn" onClick={() => { setNotFound(false); setStep("describe"); }}>{t("نه، چیز دیگری است", "No, something else", "No, è un'altra cosa", "Nein, etwas anderes")}</button>}
          </div>
        </div>
      )}
      {step === "account" && (
        <form className="stack" style={{ gap: 12 }} onSubmit={(e) => { e.preventDefault(); void create(); }}>
          <label className="field">{t("ایمیل کاری شما", "Your work email", "La vostra email di lavoro", "Ihre geschäftliche E-Mail")}<input type="email" required autoFocus autoComplete="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <label className="field">{t("وب‌سایت شرکت (اختیاری)", "Company website (optional)", "Sito aziendale (facoltativo)", "Firmenwebsite (optional)")}<input type="text" inputMode="url" autoComplete="url" dir="ltr" placeholder="www.example.com" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
          <input type="text" name="phone" tabIndex={-1} autoComplete="off" aria-hidden="true" value={hp} onChange={(e) => setHp(e.target.value)} style={{ position: "absolute", left: -9999, width: 1, height: 1, opacity: 0 }} />
          <label className="row small" style={{ alignItems: "flex-start", gap: 8, flexWrap: "nowrap" }}><input type="checkbox" required checked={consent} onChange={(e) => setConsent(e.target.checked)} style={{ width: "auto", marginTop: 4 }} /><span>{start.consent.replace("{brand}", brand)}</span></label>
          <button className="btn primary" disabled={!consent || sending === "sending"}>{sending === "sending" ? "…" : t("ساخت حساب", "Create my account", "Crea il mio account", "Konto anlegen")}</button>
          {sending === "error" && <p role="alert" style={{ margin: 0 }}>{start.error}</p>}
          <div className="muted small">{t("یک لینک برای انتخاب رمز به این ایمیل می‌فرستیم. با آن وارد داشبورد خود می‌شوید.", "We email you a link to choose your password. It takes you straight into your dashboard.", "Vi inviamo via email un link per scegliere la password. Vi porta direttamente nella vostra area.", "Wir senden Ihnen einen Link, mit dem Sie Ihr Passwort wählen. Er führt Sie direkt in Ihren Bereich.")}</div>
        </form>
      )}
      {step === "done" && (
        <div className="stack" style={{ gap: 12 }} aria-live="polite">
          <div className="callout ok" role="status"><b>✓ {start.sent}</b></div>
          {!found ? null : hub ? (
            <div className="callout ai">✓ {t("داشبورد شما برای این صنعت آماده شد:", "Your dashboard is set up for", "La vostra area è pronta per", "Ihr Bereich ist eingerichtet für")} <b>{hub.icon} {pick(hub.name, locale)} · {countryName(found.country)}</b>. {t("محتوا، راه‌حل‌ها و مشاور شما تخصصی همین صنعت است.", "Content, solutions and your advisor are specialised for it.", "Contenuti, soluzioni e il vostro consulente sono specializzati per questo settore.", "Inhalte, Lösungen und Ihr Berater sind darauf spezialisiert.")}</div>
          ) : (
            <div className="callout">✓ {t("هنوز هاب تخصصی برای این صنعت نداریم. همین حالا می‌توانید از همه چیز با محتوای عمومی استفاده کنید. صنعت شما به‌عنوان تقاضا ثبت شد و وقتی هابش باز شود اول به شما خبر می‌دهیم.", "We don't have a specialist hub for this industry yet. You can use everything now with general content. Your industry is logged as demand, and you'll be the first to know when its hub opens.", "Non abbiamo ancora un hub dedicato a questo settore. Potete usare subito tutto con contenuti generali. Il vostro settore è registrato come richiesta e sarete i primi a sapere quando apre il suo hub.", "Für diese Branche haben wir noch keinen eigenen Hub. Sie können schon jetzt alles mit allgemeinen Inhalten nutzen. Ihre Branche ist als Bedarf vermerkt, und Sie erfahren als Erste, wenn ihr Hub startet.")}</div>
          )}
          <div className="row">
            {/* no password yet at this point: the next step is the email, not the sign-in page (Javad 2027-01-01) */}
            <p className="signup-mail" style={{ margin: 0, fontWeight: 700 }}>✉ {t("ایمیلتان را باز کنید: با لینک آن رمز می‌گذارید و مستقیم وارد داشبورد می‌شوید.", "Open your email: the link in it sets your password and takes you straight to your dashboard.", "Aprite la vostra email: il link vi fa scegliere la password e vi porta direttamente nella vostra area.", "Öffnen Sie Ihre E-Mail: Über den Link wählen Sie Ihr Passwort und gelangen direkt in Ihren Bereich.")}</p>
            {hub && found && <Link className="btn" href={`/${locale}/hub/${hub.slug}/${found.country.toLowerCase()}`}>{t("هاب صنعت من", "My industry hub", "L'hub del mio settore", "Hub meiner Branche")}</Link>}
          </div>
        </div>
      )}
    </div>
  );
}
