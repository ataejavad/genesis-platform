import { LOCALES, pickLocale } from "./locales";

/*
 * First messages to companies OUTSIDE our supplier list (outside sourcing, src/server/sourcing.ts), per language.
 * Drafts only: our team reads, edits and approves each one before anything reaches the company. The customer's name
 * never appears; the need is shown in the customer's own words with contacts and its name removed.
 * {need} the need · {limits} price limit / date line or "" · {link} where a supplier applies · {country} customer's country
 */

export type SourcingLang = "it" | "de" | "en";
type Copy = { marketplace: string; applicant: string; phone: string; limitPrice: string; limitDate: string };

export const SOURCING_COPY: Record<SourcingLang, Copy> = {
  it: {
    marketplace:
      "Buongiorno,\n\nun'azienda nostra cliente ({country}) cerca: «{need}».{limits}\n\nPotete offrirlo voi? Rispondete a questa richiesta: passiamo la vostra risposta all'azienda e, se interessa, vi invitiamo a fare un'offerta nella nostra piattaforma. Il nome del cliente resta riservato fino all'incarico.\n\nLegend Partner",
    applicant:
      "Buongiorno,\n\nqualche tempo fa vi siete candidati come partner. Ora un cliente cerca proprio questo: «{need}».{limits}\n\nSe vi interessa, ricandidatevi in due minuti e vi invitiamo a fare un'offerta:\n{link}\n\nLegend Partner",
    phone:
      "Traccia per la chiamata\n1. Presentarsi: Legend Partner, piattaforma che mette in contatto aziende e fornitori.\n2. Un'azienda cliente ({country}) cerca: «{need}».{limits}\n3. Domanda: lo fate? Con che tempi, a grandi linee con che prezzo?\n4. Se sì: candidatura in due minuti ({link}), poi l'invito a fare un'offerta. Il nome del cliente resta riservato fino all'incarico.\n5. Se no: chiedere chi lo fa e ringraziare.",
    limitPrice: " Budget fino a {price}.",
    limitDate: " Entro il {date}.",
  },
  de: {
    marketplace:
      "Guten Tag,\n\nein Kunde von uns ({country}) sucht: „{need}“.{limits}\n\nKönnen Sie das anbieten? Antworten Sie auf diese Anfrage: Wir geben Ihre Antwort an das Unternehmen weiter und laden Sie bei Interesse ein, auf unserer Plattform ein Angebot zu machen. Der Name des Kunden bleibt bis zum Auftrag vertraulich.\n\nLegend Partner",
    applicant:
      "Guten Tag,\n\nSie hatten sich vor einiger Zeit als Partner beworben. Jetzt sucht ein Kunde genau das: „{need}“.{limits}\n\nWenn Sie Interesse haben, bewerben Sie sich in zwei Minuten neu, dann laden wir Sie zum Angebot ein:\n{link}\n\nLegend Partner",
    phone:
      "Gesprächsleitfaden\n1. Vorstellen: Legend Partner, Plattform, die Unternehmen und Anbieter zusammenbringt.\n2. Ein Kunde ({country}) sucht: „{need}“.{limits}\n3. Frage: Machen Sie das? In welcher Zeit, ungefähr zu welchem Preis?\n4. Wenn ja: Bewerbung in zwei Minuten ({link}), danach die Einladung zum Angebot. Der Kundenname bleibt bis zum Auftrag vertraulich.\n5. Wenn nein: fragen, wer das macht, und danken.",
    limitPrice: " Budget bis {price}.",
    limitDate: " Bis {date}.",
  },
  en: {
    marketplace:
      "Hello,\n\na company we work for ({country}) is looking for: \"{need}\".{limits}\n\nCan you offer this? Reply to this request: we pass your answer on to the company and, if it fits, invite you to make an offer on our platform. The customer's name stays private until the order.\n\nLegend Partner",
    applicant:
      "Hello,\n\nyou applied to be a partner some time ago. A customer now needs exactly this: \"{need}\".{limits}\n\nIf you are interested, apply again in two minutes and we will invite you to make an offer:\n{link}\n\nLegend Partner",
    phone:
      "Call guide\n1. Introduce: Legend Partner, a platform that connects companies with suppliers.\n2. A company we work for ({country}) is looking for: \"{need}\".{limits}\n3. Ask: do you do this? How fast, roughly at what price?\n4. If yes: apply in two minutes ({link}), then we invite them to make an offer. The customer's name stays private until the order.\n5. If not: ask who does it, and thank them.",
    limitPrice: " Budget up to {price}.",
    limitDate: " By {date}.",
  },
};

/** The language we write to a company in, from its country (the site's country → locale map; unknown → English). */
export const sourcingLang = (country: string | null | undefined): SourcingLang => {
  const lang = LOCALES[pickLocale({ country })].lang;
  return lang === "it" || lang === "de" ? lang : "en";
};
