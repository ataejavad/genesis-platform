"use client";

import { useEffect, useRef, useState } from "react";
import { isEmail } from "@/lib/chat-match";
import { track } from "@/ui/site/track";
import { checkoutCopy } from "@/config/checkout-terms";
import { payCopy } from "@/config/pay-copy";

type Pkg = { slug: string; setupEur: number; monthlyEur: number; direct?: boolean } | null;
type Step = "pick" | "company" | "email" | "vat" | "consent" | "busy" | "done";

const C = {
  en: { sentDirect: "Ordered. We have emailed you the confirmation, the link to your area and the payment request; work starts once it is paid.", login: "Client login", plans: "Plans & pricing", setup: "one-off setup", order: "Start", ask: "Ask the chat", noLock: "No long-term contract · cancel monthly", interest: "Tell me when it is available", hello: "Great choice. Three short questions and you are done. Your company name?", email: "Where do we send the confirmation? (email)", badEmail: "That email looks incomplete. Again?", vat: "Your VAT number, for the invoice? (or skip)", skip: "Skip", sent: "Ordered. We have emailed you the confirmation and the link to your area; within one working day the contract to sign is waiting there.", error: "Something went wrong. Please try again.", placeholder: "Write here…", notYet: "This one is not orderable online yet: ask the chat and we set it up with you." },
  it: { sentDirect: "Ordinato. Vi abbiamo inviato per email la conferma, il link alla vostra area e la richiesta di pagamento; i lavori partono a pagamento ricevuto.", login: "Area clienti", plans: "Piani e prezzi", setup: "attivazione una tantum", order: "Avvia", ask: "Chiedi in chat", noLock: "Nessun vincolo · disdetta mensile", interest: "Avvisatemi quando è disponibile", hello: "Ottima scelta. Tre domande brevi e avete finito. Nome dell'azienda?", email: "Dove inviamo la conferma? (email)", badEmail: "L'email sembra incompleta. Di nuovo?", vat: "Partita IVA per la fattura? (o salta)", skip: "Salta", sent: "Ordinato. Vi abbiamo inviato per email la conferma e il link alla vostra area; entro un giorno lavorativo lì trovate il contratto da firmare.", error: "Qualcosa è andato storto. Riprovate.", placeholder: "Scrivete qui…", notYet: "Questo non si ordina ancora online: chiedete in chat e lo impostiamo con voi." },
  de: { sentDirect: "Bestellt. Wir haben Ihnen die Bestätigung, den Link zu Ihrem Bereich und die Zahlungsanforderung gemailt; die Arbeit beginnt nach Zahlungseingang.", login: "Kundenlogin", plans: "Pakete & Preise", setup: "einmalige Einrichtung", order: "Starten", ask: "Im Chat fragen", noLock: "Keine Mindestlaufzeit · monatlich kündbar", interest: "Sagen Sie mir, wenn es verfügbar ist", hello: "Gute Wahl. Drei kurze Fragen, dann sind Sie fertig. Name Ihrer Firma?", email: "Wohin schicken wir die Bestätigung? (E-Mail)", badEmail: "Die E-Mail wirkt unvollständig. Noch einmal?", vat: "Ihre USt-IdNr. für die Rechnung? (oder überspringen)", skip: "Überspringen", sent: "Bestellt. Wir haben Ihnen die Bestätigung und den Link zu Ihrem Bereich gemailt; innerhalb eines Werktags liegt dort der Vertrag zur Unterschrift.", error: "Etwas ist schiefgelaufen. Bitte erneut versuchen.", placeholder: "Hier schreiben…", notYet: "Das ist noch nicht online bestellbar: fragen Sie im Chat, wir richten es mit Ihnen ein." },
  fa: { sentDirect: "سفارش ثبت شد. تأیید، لینک فضای شما و درخواست پرداخت را ایمیل کردیم؛ کار بعد از پرداخت شروع می‌شود.", login: "ورود مشتریان", plans: "پلن‌ها و قیمت", setup: "راه‌اندازی یک‌باره", order: "شروع", ask: "از چت بپرسید", noLock: "بدون قرارداد بلندمدت · لغو ماهانه", interest: "وقتی آماده شد خبرم کنید", hello: "انتخاب خوبی است. سه سؤال کوتاه و تمام. نام شرکت؟", email: "تأیید را به کجا بفرستیم؟ (ایمیل)", badEmail: "ایمیل ناقص به نظر می‌رسد. دوباره؟", vat: "شماره مالیاتی برای فاکتور؟ (یا رد شوید)", skip: "رد شو", sent: "سفارش ثبت شد. تأیید و لینک فضای شما را ایمیل کردیم؛ تا یک روز کاری قرارداد برای امضا آنجا منتظر شماست.", error: "مشکلی پیش آمد. دوباره امتحان کنید.", placeholder: "اینجا بنویسید…", notYet: "این هنوز آنلاین سفارش داده نمی‌شود: از چت بپرسید تا با شما راه بیندازیم." },
};

/**
 * Ordering is a short conversation too (no forms, Javad 2026-10-23). Only catalogue packages can be ordered
 * (no protocol, no sale); the order lands in Cockpit › Projects and becomes a project with one click. On a
 * supplier's own sales link (`link`) the order carries that link: the supplier's own price, our lower share.
 */
export function OrderBox({ locale, plans, pkg, industry, country, link }: { locale: string; plans: { name: string; price: number; per: string; features: string[] }[]; pkg: Pkg; industry: string; country: string; link?: string }) {
  const lang = locale.slice(0, 2) as keyof typeof C;
  const t = C[lang] ?? C.en;
  const tc = checkoutCopy(lang);
  const consent = tc.intro;
  // the terms box starts unticked; the order cannot be sent until it is ticked (Javad 2026-12-26)
  const [agreed, setAgreed] = useState(false);
  const [payUrl, setPayUrl] = useState<string | null>(null);
  const [step, setStep] = useState<Step>("pick");
  const [msgs, setMsgs] = useState<{ role: "user" | "assistant"; text: string }[]>([]);
  const [a, setA] = useState<{ company?: string; email?: string; vat?: string }>({});
  const [input, setInput] = useState("");
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight, behavior: "smooth" }); }, [msgs]);
  // order funnel in PostHog (only after "Accept all", see track.ts): view → start → company → email → vat → consent → placed
  const ev = (name: string, props: Record<string, unknown> = {}) => track(name, { product: pkg?.slug ?? null, country, industry, salesLink: !!link, ...props });
  const viewed = useRef(false);
  useEffect(() => {
    if (viewed.current) return;
    viewed.current = true;
    ev("order_view", { orderable: !!pkg });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const say = (user: string, bot?: string) => setMsgs((m) => [...m, { role: "user", text: user }, ...(bot ? [{ role: "assistant" as const, text: bot }] : [])]);

  async function submit() {
    setStep("busy");
    const res: Response | null = await fetch("/api/v1/orders", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ packageSlug: pkg!.slug, company: a.company, email: a.email, vat: a.vat, country: country.toUpperCase(), industry, locale: lang, link, termsAccepted: agreed }) }).catch(() => null);
    // direct purchase with online payment on: the answer carries the pay link, so the customer pays right here
    const body = res?.ok ? ((await res.json().catch(() => ({}))) as { payUrl?: string | null }) : {};
    if (body.payUrl) setPayUrl(`${body.payUrl}&lang=${lang}`);
    setMsgs((m) => [...m, { role: "assistant", text: res?.ok ? (pkg?.direct ? t.sentDirect : t.sent) : t.error }]);
    ev(res?.ok ? "order_placed" : "order_failed", res?.ok ? {} : { status: res?.status ?? 0 });
    setStep(res?.ok ? "done" : "consent");
  }

  function typed(text: string) {
    const v = text.trim();
    if (!v) return;
    setInput("");
    if (step === "company") { setA((x) => ({ ...x, company: v })); say(v, t.email); setStep("email"); ev("order_company"); }
    else if (step === "email") {
      if (!isEmail(v)) return say(v, t.badEmail);
      setA((x) => ({ ...x, email: v })); say(v, t.vat); setStep("vat"); ev("order_email");
    } else if (step === "vat") { setA((x) => ({ ...x, vat: v.slice(0, 40) })); say(v, consent); setStep("consent"); ev("order_vat", { skipped: false }); }
  }

  if (step === "pick")
    return (
      <aside className="card stack" style={{ position: "sticky", top: 90 }}>
        <h3>{t.plans}</h3>
        {plans.map((p) => (
          <div key={p.name} className="choice" style={{ alignItems: "flex-start" }}>
            <div><b>{p.name} · €{p.price}</b> <span className="muted small">{p.per}</span>{pkg && pkg.setupEur > 0 && <div className="muted small">+ €{pkg.setupEur} {t.setup}</div>}<ul className="small" style={{ margin: "4px 0 0", paddingInlineStart: 18 }}>{p.features.map((f) => <li key={f}>{f}</li>)}</ul></div>
          </div>
        ))}
        {pkg ? <button className="btn primary lg" onClick={() => { setMsgs([{ role: "assistant", text: t.hello }]); setStep("company"); ev("order_start"); }}>{t.order}</button> : <p className="muted small" style={{ margin: 0 }}>{t.notYet}</p>}
        {!link && <a className="btn" href={`/${locale}#chat`} onClick={() => ev("order_ask_chat")}>{t.ask}</a>}
        <p className="muted small" style={{ margin: 0 }}>{t.noLock}</p>
      </aside>
    );

  const typing = ["company", "email", "vat"].includes(step);
  return (
    <aside className="card chatbox conversation stack" style={{ position: "sticky", top: 90 }}>
      <div className="chatlog" ref={log} aria-live="polite">
        {msgs.map((m, i) => <div key={i} className={`msg ${m.role === "user" ? "me" : "them"} fade-in`}>{m.text}</div>)}
        {step === "busy" && <div className="msg them muted">…</div>}
      </div>
      <div className="row chips" style={{ flexWrap: "wrap", gap: 6 }}>
        {step === "vat" && <button type="button" className="chip" onClick={() => { say(t.skip, consent); setStep("consent"); ev("order_vat", { skipped: true }); }}>{t.skip}</button>}

      </div>
      {step === "consent" && (
        <div className="stack" style={{ gap: 8 }}>
          <label className="row small" style={{ alignItems: "flex-start", gap: 8 }}>
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} style={{ width: "auto", marginTop: 3 }} />
            <span>{tc.label} <a href={`/${locale}/legal#terms`} target="_blank" rel="noopener">{tc.terms}</a> · <a href={`/${locale}/legal#dpa`} target="_blank" rel="noopener">{tc.dpa}</a></span>
          </label>
          <button type="button" className="btn primary" disabled={!agreed} onClick={() => { if (!agreed) return; say(`✓ ${tc.label}`); ev("order_consent"); void submit(); }}>{tc.confirm}</button>
        </div>
      )}
      {typing && (
        <form className="row" onSubmit={(e) => { e.preventDefault(); typed(input); }}>
          <label className="sr-only" htmlFor="order-input">{t.placeholder}</label>
          <input id="order-input" value={input} onChange={(e) => setInput(e.target.value)} placeholder={t.placeholder} type={step === "email" ? "email" : "text"} autoComplete={step === "email" ? "email" : step === "company" ? "organization" : "off"} />
          <button className="btn primary">→</button>
        </form>
      )}
      {step === "done" && payUrl && <a className="btn primary" href={payUrl}>💳 {payCopy(lang).orderPay}</a>}
      {step === "done" && <a className={payUrl ? "btn" : "btn primary"} href="/portal/services">→ {t.login}</a>}
    </aside>
  );
}
