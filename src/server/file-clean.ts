import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { PDFDocument, PDFName } from "pdf-lib";

/*
 * White-label file cleaning (order loop 2026-12-26): files that cross between a customer and a supplier lose the
 * hidden details that name their maker (author, company, software, camera, GPS). Our team still checks every file
 * by eye before the other side gets it (rooms.ts#postFile); this removes what the eye cannot see.
 *   PDF: document info + XMP metadata · JPEG: EXIF/XMP/IPTC/comment segments · PNG: text and EXIF chunks
 *   Office (docx, xlsx, pptx): author, last editor, company and manager in docProps
 * Anything else, or a file we cannot read, passes unchanged (the person check still applies).
 */

export type Cleaned = { bytes: Uint8Array; cleaned: boolean };

const isPdf = (b: Uint8Array) => b.length > 4 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46;
const isJpeg = (b: Uint8Array) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8;
const isPng = (b: Uint8Array) => b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
const isZip = (b: Uint8Array) => b.length > 4 && b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04;

export async function cleanFile(bytes: Uint8Array, name = ""): Promise<Cleaned> {
  try {
    if (isPdf(bytes)) return await cleanPdf(bytes);
    if (isJpeg(bytes)) return cleanJpeg(bytes);
    if (isPng(bytes)) return cleanPng(bytes);
    if (isZip(bytes) && /\.(docx|xlsx|pptx|docm|xlsm|pptm)$/i.test(name)) return cleanOffice(bytes);
  } catch {
    // unreadable or unusual: keep the original, the person check still sees it
  }
  return { bytes, cleaned: false };
}

async function cleanPdf(bytes: Uint8Array): Promise<Cleaned> {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false, ignoreEncryption: false });
  doc.setTitle("");
  doc.setAuthor("");
  doc.setSubject("");
  doc.setKeywords([]);
  doc.setCreator("");
  doc.setProducer("");
  doc.catalog.delete(PDFName.of("Metadata"));
  return { bytes: await doc.save({ updateFieldAppearances: false }), cleaned: true };
}

/** JPEG: keep image segments, drop APP1 (EXIF/XMP), APP13 (IPTC) and comments. */
export function cleanJpeg(b: Uint8Array): Cleaned {
  const out: Uint8Array[] = [b.subarray(0, 2)];
  let i = 2;
  let dropped = false;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff) return { bytes: b, cleaned: false };
    const marker = b[i + 1];
    // start of scan: the rest is image data
    if (marker === 0xda) {
      out.push(b.subarray(i));
      break;
    }
    const len = (b[i + 2] << 8) | b[i + 3];
    const end = i + 2 + len;
    if (end > b.length) return { bytes: b, cleaned: false };
    if (marker === 0xe1 || marker === 0xed || marker === 0xfe) dropped = true;
    else out.push(b.subarray(i, end));
    i = end;
  }
  if (!dropped) return { bytes: b, cleaned: false };
  const total = out.reduce((s, x) => s + x.length, 0);
  const res = new Uint8Array(total);
  let o = 0;
  for (const x of out) {
    res.set(x, o);
    o += x.length;
  }
  return { bytes: res, cleaned: true };
}

/** PNG: drop tEXt, zTXt, iTXt and eXIf chunks. */
export function cleanPng(b: Uint8Array): Cleaned {
  const out: Uint8Array[] = [b.subarray(0, 8)];
  let i = 8;
  let dropped = false;
  while (i + 12 <= b.length) {
    const len = ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
    const type = String.fromCharCode(b[i + 4], b[i + 5], b[i + 6], b[i + 7]);
    const end = i + 12 + len;
    if (end > b.length) return { bytes: b, cleaned: false };
    if (["tEXt", "zTXt", "iTXt", "eXIf"].includes(type)) dropped = true;
    else out.push(b.subarray(i, end));
    i = end;
    if (type === "IEND") break;
  }
  if (!dropped) return { bytes: b, cleaned: false };
  const res = new Uint8Array(out.reduce((s, x) => s + x.length, 0));
  let o = 0;
  for (const x of out) {
    res.set(x, o);
    o += x.length;
  }
  return { bytes: res, cleaned: true };
}

const blank = (xml: string, tags: string[]) => tags.reduce((x, t) => x.replace(new RegExp(`<${t}(\\s[^>]*)?>[\\s\\S]*?</${t}>`, "g"), (_m, attrs?: string) => `<${t}${attrs ?? ""}></${t}>`), xml);

/** Office files: empty the author, last editor, company and manager fields. */
export function cleanOffice(b: Uint8Array): Cleaned {
  const files = unzipSync(b);
  let touched = false;
  for (const [path, tags] of [
    ["docProps/core.xml", ["dc:creator", "cp:lastModifiedBy"]],
    ["docProps/app.xml", ["Company", "Manager"]],
  ] as const) {
    const f = files[path];
    if (!f) continue;
    const xml = strFromU8(f);
    const next = blank(xml, [...tags]);
    if (next !== xml) {
      files[path] = strToU8(next);
      touched = true;
    }
  }
  if (!touched) return { bytes: b, cleaned: false };
  return { bytes: zipSync(files), cleaned: true };
}
