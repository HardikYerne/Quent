"use client";

import { useSyncExternalStore } from "react";
import type { Entry, EntryInput } from "./store";

/** App-wide UI state: which dialog is open, command palette, toasts. */

export type DialogState =
  | null
  | { type: "entry"; entry?: Entry; defaults?: Partial<EntryInput> }
  | { type: "workflow"; entryId?: string }
  | { type: "roadmap"; entryId?: string };

export type Toast = { id: number; message: string; href?: string };

/** `sidebar` = mobile navigation menu open. */
type UI = { dialog: DialogState; palette: boolean; sidebar: boolean; toasts: Toast[] };

let state: UI = { dialog: null, palette: false, sidebar: false, toasts: [] };
const listeners = new Set<() => void>();
const set = (patch: Partial<UI>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};

export function useUI(): UI {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}

export const openDialog = (dialog: DialogState) => set({ dialog, palette: false });
export const closeDialog = () => set({ dialog: null });
export const setPalette = (palette: boolean) => set({ palette });
export const setSidebar = (sidebar: boolean) => set({ sidebar });

let toastId = 0;
export function toast(message: string, href?: string) {
  const id = ++toastId;
  set({ toasts: [...state.toasts, { id, message, href }] });
  setTimeout(() => set({ toasts: state.toasts.filter((t) => t.id !== id) }), 3200);
}

export function setTheme(theme: "dev" | "light") {
  document.documentElement.dataset.theme = theme;
  document.cookie = `quant-theme=${theme}; path=/; max-age=31536000; samesite=lax`;
  try {
    localStorage.setItem("elh-theme", theme);
  } catch {}
  window.dispatchEvent(new Event("quant-theme"));
}

export function useTheme(): "dev" | "light" | null {
  return useSyncExternalStore(
    (l) => {
      window.addEventListener("quant-theme", l);
      return () => window.removeEventListener("quant-theme", l);
    },
    () => (document.documentElement.dataset.theme === "dev" ? "dev" : "light"),
    () => null,
  );
}
