import "../ui.css";
import "./guest.css";

export const metadata = { title: "Legend Partner", robots: { index: false, follow: false } };

// Guest entry (Javad 2026-12-25): an outside person opens a company's request by a private link, without an account.
// Each page sets its own language and direction (the invitation's language, not the browser's).
export default function GuestRoot({ children }: { children: React.ReactNode }) {
  return children;
}
