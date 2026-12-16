import { describe, expect, it } from "vitest";
import { SLOGAN, sloganFor } from "@/config/brand";
import { render } from "@/config/notify-copy";

describe("company slogan (Javad 2026-12-16)", () => {
  it("exists in every site language with its descriptor, and keeps the name in English", () => {
    for (const lang of ["en", "it", "de", "fa"]) {
      expect(SLOGAN[lang].line).toContain(lang === "fa" ? "لجند پارتنر" : "Legend Partner");
      expect(SLOGAN[lang].descriptor.length).toBeGreaterThan(10);
    }
    expect(sloganFor("pt-BR")).toBe(SLOGAN.en);
  });

  it("signs every email with our name, the slogan and the descriptor in the reader's language", () => {
    for (const lang of ["en", "it", "de", "fa"]) {
      const { body } = render("invite", lang, { company: "Legend Partner", name: "Ada", link: "https://x" });
      expect(body.endsWith(`— Legend Partner\n${SLOGAN[lang].line}\n${SLOGAN[lang].descriptor}`)).toBe(true);
    }
  });
});
