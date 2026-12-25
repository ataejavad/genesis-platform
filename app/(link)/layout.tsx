import "../ui.css";
import "../site.css";

export const metadata = { robots: { index: false, follow: true } };

// A supplier's own sales link (/l/<slug>, Javad 2026-12-25): a focused page for the supplier's customers, outside the
// public site's menus, so nothing distracts them from the supplier they came for.
export default function LinkRoot({ children }: { children: React.ReactNode }) {
  return children;
}
