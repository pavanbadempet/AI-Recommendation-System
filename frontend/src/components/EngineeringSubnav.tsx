import { Activity, BarChart3, Database, Network, Sparkles } from "lucide-react";
import type { AppPage } from "../types";

export const ENGINEERING_SHOWCASE_PAGES: readonly AppPage[] = [
  "data-platform",
  "dashboard",
  "evaluation",
  "knowledge-graph",
  "vector-space",
];

export function isEngineeringShowcasePage(page: AppPage): boolean {
  return ENGINEERING_SHOWCASE_PAGES.includes(page);
}

const SUBNAV_ITEMS: readonly { page: AppPage; label: string; icon: typeof Database }[] = [
  { page: "data-platform", label: "Architecture & Delta Lake", icon: Database },
  { page: "dashboard", label: "System Telemetry", icon: Activity },
  { page: "evaluation", label: "Model Evaluation", icon: BarChart3 },
  { page: "knowledge-graph", label: "Knowledge Graph", icon: Network },
  { page: "vector-space", label: "3D Galaxy", icon: Sparkles },
];

export function EngineeringSubnav({
  activePage,
  onNavigate,
}: {
  activePage: AppPage;
  onNavigate: (page: AppPage) => void;
}) {
  return (
    <nav className="showcase-subnav-strip" aria-label="Engineering Showcase Sub-navigation">
      <span className="showcase-subnav-label">Engineering Suite</span>
      {SUBNAV_ITEMS.map(({ page, label, icon: Icon }) => (
        <button
          key={page}
          className={`showcase-subnav-tab ${activePage === page ? "active" : ""}`}
          type="button"
          onClick={() => onNavigate(page)}
        >
          <Icon size={14} />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}
