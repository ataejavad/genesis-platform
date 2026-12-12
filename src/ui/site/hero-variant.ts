import { cookies } from "next/headers";

export type HeroVariant = "smart" | "check";

/**
 * Home hero A/B test (Javad 2026-12-11): "smart" = one box for a problem or a company, "check" = the 60-second check
 * only. HERO_VARIANT=smart|check ends the test for everyone. A visitor keeps their variant through the lp_hero cookie,
 * which is set only after "Accept all"; without consent each visit is drawn again.
 */
export async function heroVariant(): Promise<HeroVariant> {
  const forced = process.env.HERO_VARIANT;
  if (forced === "smart" || forced === "check") return forced;
  const saved = (await cookies()).get("lp_hero")?.value;
  if (saved === "smart" || saved === "check") return saved;
  return Math.random() < 0.5 ? "smart" : "check";
}
