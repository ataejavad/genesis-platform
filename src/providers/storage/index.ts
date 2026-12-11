import type { Env } from "../registry";
import { randomUUID } from "node:crypto";
import { chosen } from "../registry";
import { databaseStore } from "./database";
import { localDisk } from "./local";
import { s3Store } from "./s3";

/*
 * File storage, provider-agnostic. STORAGE_PROVIDER = local (FILES_DIR), database (Vercel, small files) or s3
 * (Cloudflare R2 / Hetzner object storage, keeps files out of the free database). Files are only served
 * through /api/files/[id], which checks who may see them.
 */
export type FileStore = {
  provider: string;
  put: (key: string, bytes: Uint8Array) => Promise<void>;
  get: (key: string) => Promise<Uint8Array>;
  remove: (key: string) => Promise<void>;
};

export function storageFromEnv(env: Env = process.env): FileStore {
  switch (chosen("storage", env)) {
    case "database":
      return databaseStore();
    case "s3":
      return s3Store(env);
    default:
      return localDisk(env);
  }
}

const KEY = /^[0-9a-f-]{36}$/;

export async function putFile(bytes: Uint8Array) {
  const key = randomUUID();
  await storageFromEnv().put(key, bytes);
  return key;
}

export async function getFile(key: string) {
  if (!KEY.test(key)) throw new Error("bad file key");
  const store = storageFromEnv();
  try {
    return await store.get(key);
  } catch (err) {
    // files saved before the move to object storage stay readable from the database
    if (store.provider === "s3" && /\b404\b/.test(String(err))) return databaseStore().get(key);
    throw err;
  }
}

export async function removeFile(key: string) {
  if (!KEY.test(key)) return;
  await storageFromEnv().remove(key);
}
