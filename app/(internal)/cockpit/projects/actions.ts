"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { sendContract, setAutoContract, setContractMode, startWithoutContract } from "@/server/contracts";
import { mailerFromEnv } from "@/server/mailer";
import { revealAccess } from "@/server/vault";
import { decideCancel } from "@/server/order-cancel";
import { addInput, approveVersion, createOrder, createProject, decideInput, draftVersion, humanReview, quoteChange, rejectOrder, setQaBy } from "@/server/projects";

// Cockpit actions for step 7 (orders, projects, protocols, QA). Each acts as the signed-in admin; audited in the module.
export type Result = { ok: boolean; message: string } | null;

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const lines = (f: FormData, k: string) => str(f, k).split("\n").map((x) => x.trim()).filter(Boolean);
const fail = (err: unknown): Result => ({ ok: false, message: err instanceof Error ? err.message.slice(0, 300) : "failed" });

async function act(fn: (actor: { type: "user"; id: string }) => Promise<string>, paths: string[]): Promise<Result> {
  const user = await requireAdmin();
  try {
    const message = await fn({ type: "user", id: user.id });
    for (const p of paths) revalidatePath(p);
    return { ok: true, message };
  } catch (err) {
    return fail(err);
  }
}

/**
 * Step 8: order → customer account (if new) → contract built from the package, sent to sign. The project starts
 * by itself once it is signed and the deposit is paid. Without a mailer the one-time password is shown once.
 */
export async function convert(_: Result, f: FormData): Promise<Result> {
  return act(async (a) => {
    const r = await sendContract(getDb(), a, str(f, "order"));
    const login = r.password && !mailerFromEnv() ? ` No email set up yet: give the customer this login yourself: ${str(f, "email")} · one-time password ${r.password} (shown once; copy it now) · /portal/login.` : r.password ? " The invite email with a set-password link is in Outbox." : "";
    return `Contract sent to sign (deposit €${r.contract.depositEur}; the project starts when it is paid).${login}`;
    // no revalidation: the one-time password must stay on screen until Javad has copied it
  }, []);
}

export async function reject(_: Result, f: FormData): Promise<Result> {
  return act(async (a) => (await rejectOrder(getDb(), a, str(f, "order"), str(f, "note") || "rejected", str(f, "reason") || "other"), "Rejected."), ["/cockpit/projects"]);
}

export async function newProject(_: Result, f: FormData): Promise<Result> {
  return act(async (a) => {
    const orgId = str(f, "customer");
    // a customer's project goes through the contract and deposit like every order (step 8 gate)
    if (orgId) return (await createOrder(getDb(), a, { orgId, packageSlug: str(f, "package"), source: "cockpit" }), "Order created: send its contract from the list above.");
    const p = await createProject(getDb(), a, { orgId: null, packageSlug: str(f, "package"), sensitiveData: f.get("sensitive") === "on" });
    return `${p.code} started; tasks offered to partners.`;
  }, ["/cockpit/projects"]);
}

export async function quote(_: Result, f: FormData): Promise<Result> {
  return act(async (a) => (await quoteChange(getDb(), a, str(f, "project"), str(f, "text"), Math.round(Number(str(f, "price") || 0)), Math.round(Number(str(f, "days") || 0))), "Sent to the customer for approval."), [`/cockpit/projects/${str(f, "project")}`]);
}

export async function approveProtocol(_: Result, f: FormData): Promise<Result> {
  return act(async (a) => (await approveVersion(getDb(), a, str(f, "version")), "Approved: new projects use this version."), ["/cockpit/protocols"]);
}

/** Criteria lines: "! judge Text" = mandatory, checked by the judge; "? human Text" = optional, checked by a person. */
export async function draftProtocol(_: Result, f: FormData): Promise<Result> {
  return act(async (a) => {
    const criteria = lines(f, "criteria").map((l) => {
      const m = l.match(/^([!?])\s*(auto|judge|human)\s+(.+)$/);
      if (!m) throw new Error(`criterion line not understood: "${l}" (use "! judge text" or "? human text")`);
      return { text: m[3], mandatory: m[1] === "!", weight: m[1] === "!" ? 2 : 1, method: m[2] as "auto" | "judge" | "human" };
    });
    const v = await draftVersion(getDb(), a, str(f, "protocol"), { goal: str(f, "goal"), inputs: lines(f, "inputs"), deliverables: lines(f, "deliverables"), criteria, guidance: str(f, "guidance") || undefined, standardDays: Number(str(f, "days")), changeNote: str(f, "note") });
    return `Draft v${v.version} saved. Approve it in the library to use it.`;
  }, ["/cockpit/protocols"]);
}

/** A person's QA: pass/fail per criterion. Any mandatory fail sends it back to the partner with the note. */
export async function qaDecide(_: Result, f: FormData): Promise<Result> {
  return act(async (a) => {
    const n = Number(str(f, "n"));
    const results = Array.from({ length: n }, (_, idx) => ({ idx, result: (f.get(`c${idx}`) === "fail" ? "fail" : "pass") as "pass" | "fail" }));
    const r = await humanReview(getDb(), a, str(f, "delivery"), results, Number(str(f, "quality") || 4), str(f, "note"));
    return r.payout ? "Accepted: payout due, milestone checked." : "Sent back to the partner with your note.";
  }, ["/cockpit/qa", "/cockpit/projects", "/cockpit/partners"]);
}

/** Material from a meeting, a call or an email, typed or as a file: cleaned for partners like the customer's own. */
export async function addMaterial(_: Result, f: FormData): Promise<Result> {
  const project = str(f, "project");
  return act(async (a) => {
    const file = f.get("file");
    const hasFile = file instanceof File && file.size > 0;
    const row = await addInput(getDb(), a, {
      projectId: project, label: str(f, "label") || "Other", source: hasFile && !str(f, "text") ? "file" : "meeting", text: str(f, "text") || undefined,
      file: hasFile ? { name: file.name.slice(0, 200), type: file.type, bytes: new Uint8Array(await file.arrayBuffer()) } : undefined,
    });
    return row.status === "check" ? "Saved. The file waits for your check below before partners see it." : `Saved and shared with the project's partners${row.removed.length ? ` (removed: ${row.removed.join(", ")})` : ""}.`;
  }, [`/cockpit/projects/${project}`]);
}

export async function shareMaterial(_: Result, f: FormData): Promise<Result> {
  return act(async (a) => {
    const share = str(f, "share") === "yes";
    await decideInput(getDb(), a, str(f, "input"), share);
    return share ? "Shared with the project's partners." : "Withheld: partners never see it.";
  }, [`/cockpit/projects/${str(f, "project")}`]);
}

export async function qaBy(_: Result, f: FormData): Promise<Result> {
  return act(async (a) => {
    const v = str(f, "qaBy");
    if (!["judge", "partner", "us"].includes(v)) throw new Error("unknown QA mode");
    await setQaBy(getDb(), a, str(f, "project"), v as "judge" | "partner" | "us");
    return "Saved. New deliveries follow it.";
  }, [`/cockpit/projects/${str(f, "project")}`]);
}

/** Javad's switch: standard package orders get their contract by themselves (turn on after contract text + prices are confirmed). */
export async function autoContractSwitch(f: FormData): Promise<void> {
  const user = await requireAdmin();
  await setAutoContract(getDb(), { type: "user", id: user.id }, f.get("on") === "1");
  revalidatePath("/cockpit/projects");
}

/** No contract with this one customer (Javad 2026-12-26): the order starts now and the first payment is requested. */
export async function noContract(_: Result, f: FormData): Promise<Result> {
  return act(async (a) => {
    const r = await startWithoutContract(getDb(), a, str(f, "order"), "person");
    return r.deposit > 0 ? `Started without a contract: payment request €${r.deposit} sent; the project starts when it is paid.` : "Started without a contract: nothing to pay first, the project is running.";
  }, ["/cockpit/projects"]);
}

/** Per package: bought like an ordinary service (no contract) or with a contract to sign first. */
export async function contractModeSwitch(f: FormData): Promise<void> {
  const user = await requireAdmin();
  await setContractMode(getDb(), { type: "user", id: user.id }, String(f.get("slug")), f.get("mode") === "direct" ? "direct" : "contract");
  revalidatePath("/cockpit/projects");
}

/** Secure access (vault.ts): the team opens a login the customer gave (e.g. to help the supplier). Logged as a team look. */
export async function revealVault(secretId: string) {
  const user = await requireAdmin();
  const h = await headers();
  try {
    const r = await revealAccess(getDb(), secretId, { kind: "team", userId: user.id }, { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null });
    return { ok: true as const, username: r.username, secret: r.secret, note: r.note };
  } catch (err) {
    return { ok: false as const, error: err instanceof Error ? err.message : "failed" };
  }
}

// order loop B (2026-12-26): Javad stops a running project with the refund he picks (0 allowed), or answers a cancel request and keeps going
export async function cancelDecide(_: Result, f: FormData): Promise<Result> {
  const id = str(f, "project");
  return act(async (a) => {
    const stop = str(f, "decision") === "stop";
    const r = await decideCancel(getDb(), a, id, { stop, refundEur: Number(str(f, "refund") || 0), note: str(f, "note") || null });
    return r.stopped ? `Stopped. Refund €${r.refundEur}: online payments go back at once, bank transfers wait in Finance.` : "Answered: the customer got your note and the work goes on.";
  }, [`/cockpit/projects/${id}`, "/cockpit/projects", "/cockpit/finance"]);
}
