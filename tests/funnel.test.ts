import { describe, expect, it } from "vitest";
import { bumpFunnel, funnelInput, funnelReport } from "@/server/funnel";
import { useTestDb } from "./helpers";

const db = useTestDb();
const now = new Date("2026-12-31T12:00:00Z");

describe("free-check funnel (anonymous daily counts)", () => {
  it("counts opens and results per day and reports the rate", async () => {
    const before = await funnelReport(db, 30, now);
    await bumpFunnel(db, "check_open", now);
    await bumpFunnel(db, "check_open", now);
    await bumpFunnel(db, "check_open", new Date("2026-12-30T12:00:00Z"));
    await bumpFunnel(db, "check_result", now);
    const r = await funnelReport(db, 30, now);
    expect(r.opened - before.opened).toBe(3);
    expect(r.result - before.result).toBe(1);
    expect(r.resultRate).not.toBeNull();
  });

  it("refuses steps that are not listed", () => {
    expect(funnelInput.safeParse({ step: "anything" }).success).toBe(false);
    expect(funnelInput.safeParse({ step: "check_open" }).success).toBe(true);
  });
});
