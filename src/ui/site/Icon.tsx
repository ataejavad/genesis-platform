// Brand line icons for the public site template (design audit 2026-12-10): one stroke style instead of emoji, which look
// different on every phone and read as unfinished. Keyed by solution slug; unknown slugs get a neutral dot.
const PATHS: Record<string, string> = {
  "quote-agent": "M6 3h12v18H6z M9 7h6 M9 11h1 M14 11h1 M9 15h1 M14 15h1",
  "drawing-quote": "M4 20 20 4v16z M9 15h4v-4",
  "followup-agent": "M4 9a7 7 0 0 1 12-3l3 3 M20 15a7 7 0 0 1-12 3l-3-3 M19 4v5h-5 M5 20v-5h5",
  "phone-agent": "M5 4h4l2 5-3 2a11 11 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2",
  "field-reports": "M9 4h6v3H9z M7 5H5v16h14V5h-2 M8 12h8 M8 16h5",
  "incentive-docs": "M7 3h8l4 4v14H7z M15 3v4h4 M10 12h6 M10 16h6",
  "compliance-pack": "M12 3 4 6v6c0 5 4 8 8 9 4-1 8-4 8-9V6z M9 12l2 2 4-4",
  "buy-sell": "M4 17l6-6 4 4 6-6 M15 9h5v5",
};
const DOT = "M12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0";

export function SolutionIcon({ slug, size = 18 }: { slug: string; size?: number }) {
  return (
    <svg className="lp-icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={PATHS[slug] ?? DOT} />
    </svg>
  );
}
