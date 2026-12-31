import { PAGES3D, type Page3DName } from "@/site3d";
import { renderPage } from "@/site3d/render";
import { Boot3D } from "./Boot3D";

/**
 * One 3D scroll page (Javad 2026-12-31: the 3D sample replaces the live design). The page's own CSS and script come inline,
 * as in the sample; the browser runs the script while it reads the page. Live sections (chat, data, forms) go in `children`,
 * after the story.
 */
export function Page3D({ name, locale, data, children }: { name: Page3DName; locale: string; data?: unknown; children?: React.ReactNode }) {
  const p = renderPage(PAGES3D[name], name, locale);
  // marks the page as started; Boot3D reloads the page when React swapped it in without running the script
  // `data`: live content the page script reads as window.__P3D (real articles, listings) instead of its built-in examples
  const json = data === undefined ? "null" : JSON.stringify(data).replace(/</g, "\\u003c");
  const mark = `<script>document.currentScript.parentElement.dataset.ran='1';window.__P3D=${json}</script>`;
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: p.css }} />
      <div data-p3d={name} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: mark + p.html }} />
      {children && <div className="p3d-live">{children}</div>}
      <Boot3D />
    </>
  );
}
