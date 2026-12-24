import { describe, expect, it } from "vitest";
import { BACKUP_MAX_HOURS, backupProblem, recordBackup } from "@/server/backup";
import { opsWatch } from "@/server/ops-watch";
import { useTestDb } from "./helpers";

const db = useTestDb();
const night = new Date("2026-12-03T01:50:00Z");

describe("backup + restore test (process map backup)", () => {
  it("stays quiet until set up, then flags a failed or missing night", async () => {
    expect(await backupProblem(db, night)).toBeNull(); // not set up yet: nothing to flag
    expect(await recordBackup(db, { ok: true, tables: 71, rows: 5200, bytes: 2_400_000, run: "https://github.com/x/y/actions/runs/1" }, night)).toEqual({ ok: true });
    expect(await backupProblem(db, new Date(night.getTime() + 20 * 36e5))).toBeNull();
    expect(await backupProblem(db, new Date(night.getTime() + (BACKUP_MAX_HOURS + 1) * 36e5))).toContain("No backup for");

    // a restored table with fewer rows is a failed test
    expect(await recordBackup(db, { ok: true, tables: 71, rows: 5100, bytes: 2_400_000, mismatched: ["prospects(120→0)"] }, new Date(night.getTime() + 864e5))).toEqual({ ok: false });
    const later = new Date(night.getTime() + 864e5 + 36e5);
    expect(await backupProblem(db, later)).toContain("prospects(120→0)");
    expect((await opsWatch(db, later)).items.find((i) => i.kind === "backup")?.text).toContain("restore test failed");
  });
});
