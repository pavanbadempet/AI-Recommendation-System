import {
  getPageFromPath,
  getRouterBasename,
  isAppShellPage,
  pageToPath,
} from "../lib/routes";
import { JWT_STORAGE_KEY, USERNAME_STORAGE_KEY, useAppStore } from "../store/useAppStore";

describe("routes helpers", () => {
  it("normalizes Vite BASE_URL into a BrowserRouter basename", () => {
    expect(getRouterBasename(undefined)).toBeUndefined();
    expect(getRouterBasename("/")).toBeUndefined();
    expect(getRouterBasename("./")).toBeUndefined();
    expect(getRouterBasename("/AI-Recommendation-System/")).toBe("/AI-Recommendation-System");
    expect(getRouterBasename("AI-Recommendation-System")).toBe("/AI-Recommendation-System");
  });

  it("maps aliases bidirectionally between paths and AppPage values", () => {
    expect(getPageFromPath("/")).toBe("home");
    expect(getPageFromPath("/search/")).toBe("search");
    expect(getPageFromPath("/discover")).toBe("search");
    expect(getPageFromPath("/3d-galaxy")).toBe("vector-space");
    expect(getPageFromPath("/galaxy")).toBe("vector-space");
    expect(getPageFromPath("/platform")).toBe("data-platform");
    expect(getPageFromPath("/profile")).toBe("profile");
    expect(getPageFromPath("/eval")).toBe("evaluation");
    expect(getPageFromPath("/unknown")).toBe("home");

    expect(pageToPath("home")).toBe("/");
    expect(pageToPath("search", "title")).toBe("/search");
    expect(pageToPath("search", "semantic")).toBe("/discover");
    expect(pageToPath("profile")).toBe("/watchlist");
    expect(pageToPath("vector-space")).toBe("/3d-galaxy");
    expect(pageToPath("status")).toBe("/status");

    expect(isAppShellPage("home")).toBe(true);
    expect(isAppShellPage("dashboard")).toBe(true);
    expect(isAppShellPage("landing")).toBe(false);
    expect(isAppShellPage("status")).toBe(false);
  });
});

describe("useAppStore", () => {
  beforeEach(() => {
    window.localStorage.clear();
    useAppStore.getState().logout();
    useAppStore.setState({
      showAuthModal: false,
      showPalette: false,
      showMoreDrawer: false,
      dialogMovie: null,
      mode: "title",
    });
  });

  it("persists auth tokens on setAuth and clears them on logout", () => {
    useAppStore.getState().setShowAuthModal(true);
    useAppStore.getState().setAuth("jwt-123", "lo");

    expect(useAppStore.getState().token).toBe("jwt-123");
    expect(useAppStore.getState().username).toBe("lo");
    expect(useAppStore.getState().showAuthModal).toBe(false);
    expect(window.localStorage.getItem(JWT_STORAGE_KEY)).toBe("jwt-123");
    expect(window.localStorage.getItem(USERNAME_STORAGE_KEY)).toBe("lo");

    useAppStore.getState().setShowMoreDrawer(true);
    useAppStore.getState().logout();

    expect(useAppStore.getState().token).toBeNull();
    expect(useAppStore.getState().username).toBeNull();
    expect(useAppStore.getState().showMoreDrawer).toBe(false);
    expect(window.localStorage.getItem(JWT_STORAGE_KEY)).toBeNull();
    expect(window.localStorage.getItem(USERNAME_STORAGE_KEY)).toBeNull();
  });

  it("updates palette, dialog, and search mode state cleanly", () => {
    useAppStore.getState().togglePalette();
    expect(useAppStore.getState().showPalette).toBe(true);
    useAppStore.getState().togglePalette();
    expect(useAppStore.getState().showPalette).toBe(false);

    useAppStore.getState().setMode("semantic");
    expect(useAppStore.getState().mode).toBe("semantic");

    useAppStore.getState().setDialogMovie({ id: 550, title: "Fight Club" });
    expect(useAppStore.getState().dialogMovie?.id).toBe(550);
    useAppStore.getState().setDialogMovie(null);
    expect(useAppStore.getState().dialogMovie).toBeNull();
  });
});
