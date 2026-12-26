import { describe, expect, it } from "vitest";
import { mockMailer } from "@/providers/email";
import { brevoMailer } from "@/providers/email/brevo";
import { render } from "@/config/notify-copy";
import { renderEmailHtml, withBrandedLayout } from "@/server/email-layout";

describe("branded email frame", () => {
  const { subject, body } = render("orderReceived", "en", { company: "Legend Partner", name: "Anna", title: "Energy check", next: "We start tomorrow.", link: "https://app.example.com/portal/orders/1" });

  it("turns a template into one framed letter: button, sign-off with slogan, footer", () => {
    const html = renderEmailHtml({ subject, text: body, locale: "en", unsubscribeUrl: "https://app.example.com/optout?t=x" });
    expect(html).toContain('dir="ltr"');
    expect(html).toContain("/brand/email-logo.png");
    expect(html).toMatch(/<a href="https:\/\/app\.example\.com\/portal\/orders\/1"[^>]*>View your order/); // link alone on its line = button named after its action
    expect(html).toContain("Call your Legend Partner."); // slogan in the sign-off
    expect(html).toContain("Unsubscribe");
    expect(html).not.toContain("— Legend Partner"); // the dash line became the signature block
  });

  it("escapes text and writes Persian right to left", () => {
    const fa = render("orderReceived", "fa", { company: "Legend Partner", name: "<b>علی</b>", title: "x", next: "", link: "https://a.b/c" });
    const html = renderEmailHtml({ subject: fa.subject, text: fa.body, locale: "fa" });
    expect(html).toContain('dir="rtl"');
    expect(html).toContain("&lt;b&gt;");
    expect(html).toContain("باز کردن"); // a link with no known action keeps the general label
  });

  it("shows key facts in a box, the subject as headline, and our legal details when given", () => {
    const inv = render("invoiceOnline", "it", { company: "Legend Partner", name: "Marco", title: "Gennaio", amount: "€ 290,00", due: "15 gen", pay: "https://a.b/pay/1", holder: "LP S.r.l.", iban: "IT60X", reference: "LP-1" });
    const html = renderEmailHtml({ subject: inv.subject, text: inv.body, locale: "it", audience: "customer", legal: "Legend Partner S.r.l. · Milano · P.IVA IT0123" });
    expect(html).toMatch(/<h1[^>]*>Richiesta di pagamento/);
    expect(html).toMatch(/Importo<\/td><td[^>]*>€ 290,00/);
    expect(html).toContain("Paga ora");
    expect(html).toContain("siete clienti");
    expect(html).toContain("P.IVA IT0123");
  });

  it("adds a sign-off when the text has none, and keeps lists", () => {
    const html = renderEmailHtml({ subject: "s", text: "Hello,\n\n• one\n• two" });
    expect(html).toContain("<li");
    expect(html).toContain("Legend Partner");
  });

  it("wraps every email except plain ones; Brevo sends the HTML next to the text", async () => {
    const inner = mockMailer();
    const m = withBrandedLayout(inner);
    await m.send({ to: "a@b.c", subject, text: body });
    await m.send({ to: "a@b.c", subject: "cold", text: "Hi", layout: "plain" });
    expect(inner.sent[0].html).toContain("<!DOCTYPE html>");
    expect(inner.sent[1].html).toBeUndefined();

    let sent: Record<string, unknown> = {};
    const fake = (async (_u: string, init: RequestInit) => ((sent = JSON.parse(String(init.body))), new Response(JSON.stringify({ messageId: "1" }), { status: 201 }))) as unknown as typeof fetch;
    await brevoMailer({ BREVO_API_KEY: "k", MAIL_FROM: "f@x.y" }, fake).send({ to: "a@b.c", subject: "s", text: "t", html: "<p>t</p>" });
    expect(sent.htmlContent).toBe("<p>t</p>");
    expect(sent.textContent).toBe("t");
  });
});
