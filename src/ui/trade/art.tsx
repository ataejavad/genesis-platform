/* Drawn pictograms for the moments of the day (trade pack `art`). Generic shapes, no trade in them; photos come
   through the pack's licensed media. */
const PATHS: Record<string, React.ReactNode> = {
  drawing: <><rect x="10" y="10" width="60" height="60" /><path className="o" d="M20 55 L40 25 L60 55 Z" /><path d="M78 40 H104 M96 32 L104 40 L96 48" /></>,
  mail: <><rect x="10" y="20" width="56" height="40" /><path d="M10 20 L38 44 L66 20" /><circle className="o" cx="86" cy="22" r="10" /></>,
  price: <><path d="M8 60 L30 46 L46 52 L70 26 L100 18" /><path className="o" d="M90 12 L102 18 L94 28" /></>,
  file: <><rect x="14" y="8" width="48" height="64" /><path d="M22 24 H54 M22 34 H54 M22 44 H44" /><circle className="o" cx="80" cy="54" r="14" /><path className="o" d="M73 54 L78 59 L88 49" /></>,
  site: <><path d="M10 70 H100 M30 70 V20 H80 M30 20 L80 20 L80 34" /><path className="o" d="M74 34 h12 v12 h-12 z" /></>,
  machine: <><rect x="8" y="30" width="70" height="36" /><path d="M20 30 V16 H66 V30" /><path className="o" d="M43 16 V8 M86 48 H104" /></>,
  map: <><path d="M6 66 L36 22 L54 46 L72 18 L104 66 Z" /><circle className="o" cx="88" cy="16" r="6" /></>,
  phone: <><rect x="34" y="6" width="34" height="66" rx="6" /><path d="M46 62 H56" /><path className="o" d="M78 20 a14 14 0 0 1 0 22 M86 14 a24 24 0 0 1 0 34" /></>,
  calendar: <><rect x="12" y="14" width="64" height="56" /><path d="M12 28 H76 M28 8 V20 M60 8 V20" /><path className="o" d="M84 46 L92 54 L106 38" /></>,
  people: <><circle cx="30" cy="26" r="10" /><path d="M12 66 C12 46 48 46 48 66" /><circle className="o" cx="72" cy="30" r="9" /><path className="o" d="M56 66 C56 50 88 50 88 66" /></>,
  tools: <><path d="M20 66 L56 30 M48 22 a12 12 0 1 0 16 16" /><path className="o" d="M64 66 L92 38 M86 32 L98 44" /></>,
  chart: <><path d="M10 70 H100 M10 70 V10" /><path d="M24 60 V44 M44 60 V30 M64 60 V38" /><path className="o" d="M84 60 V16" /></>,
};

export function Art({ k }: { k: string }) {
  return (
    <svg className="art" viewBox="0 0 110 80" aria-hidden="true">
      {PATHS[k] ?? PATHS.tools}
    </svg>
  );
}
