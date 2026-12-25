import { type InboundEmail, type InboundMail, stripQuoted } from ".";

type Box = { Address?: string; Name?: string } | null | undefined;
type Item = { From?: Box; To?: Box[]; Cc?: Box[]; Recipients?: string[]; Subject?: string; RawTextBody?: string; ExtractedMarkdownMessage?: string; Spam?: { Score?: number }; SpamScore?: number };

/** Brevo inbound parsing: {"items": [{ From, To, Cc, Recipients, Subject, RawTextBody, ExtractedMarkdownMessage, Spam }]}. */
export function brevoInbound(domain: string, secret: string, apiKey?: string): InboundEmail {
  return {
    provider: "brevo",
    domain: domain.toLowerCase(),
    secret,
    // Brevo has no screen for inbound parsing: the webhook is created once through its API (needs the MX records first)
    async setup(url) {
      if (!apiKey) throw new Error("BREVO_API_KEY is not set");
      const headers = { "api-key": apiKey, "content-type": "application/json", accept: "application/json" };
      const list = await fetch("https://api.brevo.com/v3/webhooks?type=inbound", { headers });
      if (list.ok) {
        const { webhooks = [] } = (await list.json()) as { webhooks?: { id: number; url: string; domain?: string }[] };
        const same = webhooks.find((w) => w.domain?.toLowerCase() === domain.toLowerCase());
        if (same && same.url === url) return `already on (Brevo webhook ${same.id})`;
        if (same) await fetch(`https://api.brevo.com/v3/webhooks/${same.id}`, { method: "DELETE", headers });
      }
      const res = await fetch("https://api.brevo.com/v3/webhooks", { method: "POST", headers, body: JSON.stringify({ type: "inbound", events: ["inboundEmailProcessed"], url, domain, description: "Legend Partner: replies by email into rooms" }) });
      if (!res.ok) throw new Error(`Brevo ${res.status}: ${(await res.text()).slice(0, 200)}`);
      const { id } = (await res.json()) as { id?: number };
      return `on (Brevo webhook ${id ?? "created"})`;
    },
    parse(payload) {
      const items = ((payload as { items?: Item[] } | null)?.items ?? []).slice(0, 20);
      return items.map((i): InboundMail => {
        const boxes = [...(i.To ?? []), ...(i.Cc ?? [])].map((b) => b?.Address ?? "");
        const to = [...new Set([...boxes, ...(i.Recipients ?? [])].map((a) => a.trim().toLowerCase()).filter(Boolean))];
        const score = i.Spam?.Score ?? i.SpamScore ?? 0;
        return { to, from: (i.From?.Address ?? "").trim().toLowerCase(), subject: i.Subject ?? "", text: (i.ExtractedMarkdownMessage?.trim() || stripQuoted(i.RawTextBody ?? "")).slice(0, 8000), spam: score >= 5 };
      });
    },
  };
}
