/** The brand bar on top of every guest page. */
export function GuestBar({ children }: { children?: React.ReactNode }) {
  return (
    <header className="guest-bar">
      <img src="/icon.svg" alt="" />
      <b>Legend Partner</b>
      <span className="grow" />
      {children}
    </header>
  );
}
