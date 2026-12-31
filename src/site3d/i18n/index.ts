// Per-page dictionaries (EN source text → translation) for the 3D pages. A missing entry stays in English.
// Italian copy must be checked by a native reader from the trade before it goes public (project rule).
import { de } from "./de";
import { fa } from "./fa";
import { it } from "./it";

const DICTS: Record<string, Record<string, Record<string, string>>> = { it, de, fa };

export function dictFor(page: string, locale: string): Record<string, string> {
  const d = DICTS[locale.split("-")[0]];
  return d ? { ...(d.common ?? {}), ...(d[page] ?? {}) } : {};
}
