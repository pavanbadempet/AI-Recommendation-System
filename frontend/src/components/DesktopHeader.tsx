import React from "react";
import { LogOut, Search, Sparkles, User, X } from "lucide-react";
import type { SearchMode } from "../lib/routes";
import { cn } from "../lib/utils";
import type { AppPage } from "../types";
import { isEngineeringShowcasePage } from "./EngineeringSubnav";

export interface DesktopHeaderProps {
  page: AppPage;
  mode: SearchMode;
  titleQuery: string;
  username: string | null;
  onOpenHome: () => void;
  onOpenSearch: (searchMode?: SearchMode) => void;
  onNavigate: (page: AppPage) => void;
  onQueryChange: (value: string) => void;
  onQueryFocus: () => void;
  onQueryEscape: () => void;
  onSubmitSearch: () => void;
  onClearQuery: () => void;
  onToggleMode: () => void;
  onOpenPalette: () => void;
  onRequestLogin: () => void;
  onLogout: () => void;
}

export function DesktopHeader({
  page,
  mode,
  titleQuery,
  username,
  onOpenHome,
  onOpenSearch,
  onNavigate,
  onQueryChange,
  onQueryFocus,
  onQueryEscape,
  onSubmitSearch,
  onClearQuery,
  onToggleMode,
  onOpenPalette,
  onRequestLogin,
  onLogout,
}: DesktopHeaderProps) {
  const isEngineeringShowcase = isEngineeringShowcasePage(page);
  const cinemaLinks: { id: AppPage; label: string; action: () => void }[] = [
    { id: "home", label: "Discover", action: onOpenHome },
    { id: "search", label: "Search", action: () => onOpenSearch() },
    { id: "profile", label: "Watchlist", action: () => onNavigate("profile") },
  ];

  return (
    <header className="topbar">
      <div className="topbar-left">
        <div className="flex items-center">
          <button className="brand-logo" type="button" onClick={onOpenHome} aria-label="NOVA Home">NOVA</button>
        </div>
        <nav className="topbar-links" aria-label="Main navigation">
          {cinemaLinks.map((link) => (
            <button
              key={link.id}
              className={`topbar-link ${page === link.id ? "active" : ""}`}
              type="button"
              onClick={link.action}
            >
              {link.label}
            </button>
          ))}
          <span className="topbar-nav-divider" aria-hidden="true" />
          <button
            className={`topbar-link ${isEngineeringShowcase ? "active" : ""}`}
            type="button"
            onClick={() => onNavigate("data-platform")}
          >
            Lakehouse & MLOps
          </button>
        </nav>
      </div>
      <div className="topbar-right">
        {/* Header Search Box */}
        <div className="topbar-search">
          {mode === "semantic" ? <Sparkles size={14} className="mode-icon-semantic" /> : <Search size={14} />}
          <input
            type="text"
            aria-label="Quick movie search"
            placeholder={mode === "title" ? "Search..." : "Describe mood..."}
            value={titleQuery}
            onChange={(event) => onQueryChange(event.target.value)}
            onFocus={onQueryFocus}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                onQueryEscape();
                return;
              }
              if (event.key === "Enter") {
                event.preventDefault();
                onSubmitSearch();
              }
            }}
          />
          <button
            className="topbar-kbd-trigger"
            type="button"
            aria-label="Open Spotlight command palette (Ctrl+K)"
            title="Quick jump (⌘K / Ctrl+K)"
            onClick={onOpenPalette}
          >
            ⌘K
          </button>
          <button
            className={cn(
              "header-mode-toggle flex cursor-pointer items-center rounded-full border-0 bg-transparent p-1 transition-all duration-200",
              mode === "semantic" ? "semantic-active text-[var(--cinema-cyan)]" : "text-[var(--quiet)]",
            )}
            type="button"
            title={mode === "title" ? "Switch to AI/Plot search" : "Switch to Title search"}
            onClick={onToggleMode}
          >
            <Sparkles size={14} />
          </button>
          {titleQuery && (
            <button
              className="clear-search-btn flex cursor-pointer items-center border-0 bg-transparent p-0.5 text-[var(--quiet)]"
              type="button"
              aria-label="Clear search query"
              onClick={onClearQuery}
            >
              <X size={14} />
            </button>
          )}
        </div>
        {username ? (
          <div className="user-profile-menu">
            <button className="profile-btn" type="button" onClick={() => onNavigate("profile")}>
              <User size={14} aria-hidden="true" /> <span className="profile-greet">Hi, </span><strong>{username}</strong>
            </button>
            <button
              className="logout-btn"
              type="button"
              onClick={onLogout}
              title="Logout"
              aria-label="Logout"
            >
              <LogOut size={14} aria-hidden="true" />
            </button>
          </div>
        ) : (
          <button className="signin-nav-btn" type="button" onClick={onRequestLogin}>
            Sign In
          </button>
        )}
      </div>
    </header>
  );
}
