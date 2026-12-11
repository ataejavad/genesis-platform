import { createHash, createHmac } from "node:crypto";
import type { Env } from "../registry";
import type { FileStore } from "./index";

/*
 * S3-compatible object storage (2026-12-11): Cloudflare R2 (10 GB free, EU jurisdiction bucket), Hetzner Object Storage,
 * or any S3 API. Moves files out of the free database, whose storage cap stops writes. Plain fetch + AWS Signature V4,
 * no SDK. STORAGE_PROVIDER=s3 with S3_ENDPOINT (e.g. https://<account>.eu.r2.cloudflarestorage.com), S3_BUCKET,
 * S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, optional S3_REGION (R2: auto). Path-style URLs.
 */
const sha = (b: string | Uint8Array) => createHash("sha256").update(b).digest("hex");
const hmac = (k: string | Buffer, s: string) => createHmac("sha256", k).update(s).digest();

export function signS3(method: string, url: URL, body: Uint8Array | null, env: Env, now = new Date()) {
  const region = env.S3_REGION || "auto";
  const amzDate = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const day = amzDate.slice(0, 8);
  const payload = sha(body ?? "");
  const headers: Record<string, string> = { host: url.host, "x-amz-content-sha256": payload, "x-amz-date": amzDate };
  const names = Object.keys(headers).sort();
  const canonical = [method, url.pathname.split("/").map((p) => encodeURIComponent(decodeURIComponent(p))).join("/"), url.searchParams.toString(), ...names.map((n) => `${n}:${headers[n]}`), "", names.join(";"), payload].join("\n");
  const scope = `${day}/${region}/s3/aws4_request`;
  const toSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha(canonical)].join("\n");
  const key = hmac(hmac(hmac(hmac(`AWS4${env.S3_SECRET_ACCESS_KEY ?? ""}`, day), region), "s3"), "aws4_request");
  const signature = createHmac("sha256", key).update(toSign).digest("hex");
  return { ...headers, authorization: `AWS4-HMAC-SHA256 Credential=${env.S3_ACCESS_KEY_ID}/${scope}, SignedHeaders=${names.join(";")}, Signature=${signature}` };
}

export function s3Store(env: Env = process.env, fetchImpl: typeof fetch = fetch): FileStore {
  const base = (env.S3_ENDPOINT ?? "").replace(/\/+$/, "");
  const url = (key: string) => new URL(`${base}/${env.S3_BUCKET}/files/${key}`);
  const call = async (method: string, key: string, body: Uint8Array | null = null) => {
    const u = url(key);
    const res = await fetchImpl(u, { method, headers: signS3(method, u, body, env), body: body ? Buffer.from(body) : undefined, signal: AbortSignal.timeout(30_000) });
    if (!res.ok && !(method === "DELETE" && res.status === 404)) throw new Error(`s3 ${method} ${res.status}: ${(await res.text().catch(() => "")).slice(0, 120)}`);
    return res;
  };
  return {
    provider: "s3",
    put: async (key, bytes) => void (await call("PUT", key, bytes)),
    get: async (key) => new Uint8Array(await (await call("GET", key)).arrayBuffer()),
    remove: async (key) => void (await call("DELETE", key)),
  };
}
