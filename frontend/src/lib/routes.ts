import type { AppPage } from "../types";

export type SearchMode = "title" | "semantic";

export const APP_INNER_PAGES: readonly AppPage[] = [
  "vector-space",
  "data-platform",
  "dashboard",
  "knowledge-graph",
  "evaluation",
  "profile",
  "admin",
];

export function isAppShellPage(page: AppPage): boolean {
  return page === "home" || page === "search" || APP_INNER_PAGES.includes(page);
}

export function getRouterBasename(baseUrl?: string): string | undefined {
  if (!baseUrl || baseUrl === "/" || baseUrl === "./" || baseUrl === ".") {
    return undefined;
  }
  const normalized = `/${baseUrl.replace(/^\/+|\/+$/g, "")}`;
  return normalized === "/" ? undefined : normalized;
}

export function getPageFromPath(pathname: string): AppPage {
  const clean = pathname.toLowerCase().replace(/\/+$/, "") || "/";
  if (clean === "/search") return "search";
  if (clean === "/discover") return "search";
  if (clean === "/3d-galaxy" || clean === "/vector-space" || clean === "/galaxy") return "vector-space";
  if (clean === "/data-platform" || clean === "/platform" || clean === "/pipeline") return "data-platform";
  if (clean === "/watchlist" || clean === "/profile") return "profile";
  if (clean === "/dashboard") return "dashboard";
  if (clean === "/knowledge-graph" || clean === "/graph") return "knowledge-graph";
  if (clean === "/evaluation" || clean === "/eval") return "evaluation";
  if (clean === "/admin") return "admin";
  if (clean === "/landing") return "landing";
  if (clean === "/signup") return "signup";
  if (clean === "/pricing") return "pricing";
  if (clean === "/getting-started") return "getting-started";
  if (clean === "/status") return "status";
  return "home";
}

export function pageToPath(targetPage: AppPage, searchMode?: SearchMode): string {
  switch (targetPage) {
    case "home": return "/";
    case "search": return searchMode === "semantic" ? "/discover" : "/search";
    case "vector-space": return "/3d-galaxy";
    case "data-platform": return "/data-platform";
    case "profile": return "/watchlist";
    case "dashboard": return "/dashboard";
    case "knowledge-graph": return "/knowledge-graph";
    case "evaluation": return "/evaluation";
    case "admin": return "/admin";
    case "landing": return "/landing";
    case "signup": return "/signup";
    case "pricing": return "/pricing";
    case "getting-started": return "/getting-started";
    case "status": return "/status";
    default: return "/";
  }
}
