/**
 * Menu icons (2026-12-25, Javad: professional, industrial look): the menus still name an icon by its emoji, and this
 * draws a matching line icon instead, one stroke weight, so every menu (customer, supplier, cockpit) looks the same.
 * An emoji with no drawing falls back to a small square.
 */
const P: Record<string, string> = {
  "💬": "M4 5h16v11H9l-5 4z",
  "⇄": "M4 8h14l-3-3M20 16H6l3 3",
  "🤝": "M3 12l4-4 5 3 5-3 4 4M7 8v5l5 4 5-4V8",
  "🎯": "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 11.5v1",
  "🧠": "M12 4v16M8 4a3 3 0 0 0-3 3v1a3 3 0 0 0 0 6v1a3 3 0 0 0 3 3h4M16 4a3 3 0 0 1 3 3v1a3 3 0 0 1 0 6v1a3 3 0 0 1-3 3h-4",
  "🛡️": "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
  "📈": "M4 20h16M5 16l5-5 3 3 6-7M15 7h4v4",
  "📊": "M4 20h16M7 17V10M12 17V5M17 17v-4",
  "🧩": "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  "🔗": "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  "✅": "M4 4h16v16H4zM8 12l3 3 5-6",
  "📨": "M3 6h18v12H3zM3 6l9 7 9-7",
  "✉️": "M3 6h18v12H3zM3 6l9 7 9-7",
  "🧾": "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6",
  "🗂️": "M3 6h7l2 2h9v11H3z",
  "📁": "M3 6h7l2 2h9v11H3z",
  "⚙️": "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1",
  "📥": "M4 14v6h16v-6M12 4v10M8 10l4 4 4-4",
  "📤": "M4 14v6h16v-6M12 14V4M8 8l4-4 4 4",
  "🛠️": "M14 6a4 4 0 0 0 5 5l-9 9-3-3 9-9a4 4 0 0 0-2-2zM5 5l4 4",
  "🧰": "M3 8h18v12H3zM9 8V5h6v3M3 13h18",
  "💶": "M3 6h18v12H3zM15 9.5a3 3 0 1 0 0 5M8 11h5M8 13h5",
  "🏅": "M8 3h8l-2 6h-4zM12 9a6 6 0 1 0 0 12 6 6 0 0 0 0-12z",
  "🏢": "M4 21V4h10v17M14 9h6v12M7 8h4M7 12h4M7 16h4M3 21h18",
  "👣": "M4 4h4v4H4zM10 10h4v4h-4zM16 16h4v4h-4z",
  "📰": "M4 5h13v14H4zM17 9h3v10H6M7 9h7M7 13h7M7 16h4",
  "📡": "M4 20l5-9M12 3a9 9 0 0 1 9 9M12 7a5 5 0 0 1 5 5M10 12a1 1 0 1 0 2 0 1 1 0 1 0-2 0",
  "📇": "M3 5h18v14H3zM9 9a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM6 16c1-2 5-2 6 0M14 10h4M14 14h4",
  "📎": "M8 12l6-6a3 3 0 0 1 4 4l-8 8a5 5 0 0 1-7-7l7-7",
  "🛒": "M3 4h3l2 11h11l2-8H7M9 20h1M17 20h1",
  "📣": "M3 10v4h4l8 5V5L7 10zM18 9a4 4 0 0 1 0 6",
  "✋": "M7 12V6a1.5 1.5 0 0 1 3 0v5M10 11V4a1.5 1.5 0 0 1 3 0v7M13 11V5a1.5 1.5 0 0 1 3 0v8M16 9a1.5 1.5 0 0 1 3 0v5a7 7 0 0 1-12 3l-3-4a1.5 1.5 0 0 1 2-2l1 1",
  "🧭": "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15 9l-2 5-4 1 2-5z",
  "🌐": "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
  "💼": "M3 8h18v12H3zM9 8V5h6v3",
  "📐": "M4 20V4l16 16zM8 16h3",
  "📝": "M5 4h10l4 4v12H5zM8 12h8M8 16h5",
  "📦": "M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8",
  "🔌": "M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4",
  "🔍": "M10.5 4.5a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM15 15l5 5",
  "🤖": "M5 8h14v11H5zM12 4v4M9 13h1M14 13h1M9 16h6",
  "🧪": "M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M8 15h8",
  "🗺️": "M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14",
};

export function NavIcon({ icon }: { icon: string }) {
  const d = P[icon] ?? P[icon.replace(/\uFE0F/g, "")] ?? "M8 8h8v8H8z";
  return (
    <svg className="nav-ico" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden focusable="false">
      <path d={d} />
    </svg>
  );
}
