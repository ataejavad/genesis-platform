// The 3D pages (Javad 2026-12-31: the 3D sample site replaces the live design). One module per page.
import * as about from "./pages/about";
import * as areas from "./pages/areas";
import * as consulting from "./pages/consulting";
import * as customerFinding from "./pages/customer-finding";
import * as dedicated from "./pages/dedicated";
import * as home from "./pages/home";
import * as industries from "./pages/industries";
import * as insights from "./pages/insights";
import * as marketplace from "./pages/marketplace";
import * as packages from "./pages/packages";
import * as path from "./pages/path";
import * as persona from "./pages/persona";

export const PAGES3D = { about, areas, consulting, "customer-finding": customerFinding, dedicated, home, industries, insights, marketplace, packages, path, persona } as const;
export type Page3DName = keyof typeof PAGES3D;
