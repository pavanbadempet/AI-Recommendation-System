import { create } from "zustand";
import { safeGetLocalStorage, safeRemoveLocalStorage, safeSetLocalStorage } from "../storage";
import type { SearchMode } from "../lib/routes";
import type { Movie } from "../types";

export const JWT_STORAGE_KEY = "nova_jwt_token";
export const USERNAME_STORAGE_KEY = "nova_username";

export interface AppState {
  token: string | null;
  username: string | null;
  showAuthModal: boolean;
  showPalette: boolean;
  showMoreDrawer: boolean;
  dialogMovie: Movie | null;
  mode: SearchMode;
  setAuth: (token: string, username: string) => void;
  logout: () => void;
  setShowAuthModal: (open: boolean) => void;
  setShowPalette: (open: boolean) => void;
  togglePalette: () => void;
  setShowMoreDrawer: (open: boolean) => void;
  setDialogMovie: (movie: Movie | null) => void;
  setMode: (mode: SearchMode) => void;
}

export const useAppStore = create<AppState>((set) => ({
  token: safeGetLocalStorage(JWT_STORAGE_KEY),
  username: safeGetLocalStorage(USERNAME_STORAGE_KEY),
  showAuthModal: false,
  showPalette: false,
  showMoreDrawer: false,
  dialogMovie: null,
  mode: "title",
  setAuth: (token, username) => {
    safeSetLocalStorage(JWT_STORAGE_KEY, token);
    safeSetLocalStorage(USERNAME_STORAGE_KEY, username);
    set({ token, username, showAuthModal: false });
  },
  logout: () => {
    safeRemoveLocalStorage(JWT_STORAGE_KEY);
    safeRemoveLocalStorage(USERNAME_STORAGE_KEY);
    set({ token: null, username: null, showMoreDrawer: false });
  },
  setShowAuthModal: (showAuthModal) => set({ showAuthModal }),
  setShowPalette: (showPalette) => set({ showPalette }),
  togglePalette: () => set((state) => ({ showPalette: !state.showPalette })),
  setShowMoreDrawer: (showMoreDrawer) => set({ showMoreDrawer }),
  setDialogMovie: (dialogMovie) => set({ dialogMovie }),
  setMode: (mode) => set({ mode }),
}));
