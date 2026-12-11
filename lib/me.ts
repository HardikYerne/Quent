"use client";

import { useSyncExternalStore } from "react";
import { api } from "./api";

/** The signed-in user + unread badge counts, shared by the whole app. */

export type Audience = "everyone" | "followers" | "me";
export type Privacy = {
  profile: "public" | "private";
  projects: Audience;
  activity: Audience;
  notes: "everyone" | "followers" | "nobody";
  searchable: boolean;
};
export type Me = {
  id: string;
  email: string;
  username: string;
  name: string;
  bio: string;
  image: string;
  role: "user" | "admin";
  providers: string[];
  /** Whether a password is set (sign-in with email/username + password). */
  hasPassword: boolean;
  privacy: Privacy;
  /** Starred technology slugs, newest first. */
  favorites: string[];
  createdAt: string;
};
export type Badges = { notifications: number; requests: number; chat: number };

type State = { me: Me | null | undefined; badges: Badges };
let state: State = { me: undefined, badges: { notifications: 0, requests: 0, chat: 0 } };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const set = (patch: Partial<State>) => {
  state = { ...state, ...patch };
  emit();
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const SERVER: State = { me: undefined, badges: state.badges };

/** undefined = still loading, null = signed out */
export const useMe = () => useSyncExternalStore(subscribe, () => state.me, () => SERVER.me);
export const useBadges = () => useSyncExternalStore(subscribe, () => state.badges, () => SERVER.badges);

/**
 * The last known profile is kept in localStorage so pages can render (and start loading their data)
 * at once instead of waiting for /api/me. It's only for display: every API call is checked on the
 * server, and if the session is gone /api/me answers null and the app signs out.
 */
const ME_KEY = "quant:me";
function cachedMe(): Me | undefined {
  try {
    const raw = localStorage.getItem(ME_KEY);
    return raw ? (JSON.parse(raw) as Me) : undefined;
  } catch {
    return undefined;
  }
}
function rememberMe(me: Me | null) {
  try {
    if (me) localStorage.setItem(ME_KEY, JSON.stringify(me));
    else localStorage.removeItem(ME_KEY);
  } catch {}
}

let loading: Promise<Me | null> | null = null;
export function loadMe(force = false): Promise<Me | null> {
  if (loading && !force) return loading;
  if (state.me === undefined) {
    const cached = cachedMe();
    if (cached) set({ me: cached });
  }
  loading = api<{ user: Me | null }>("/api/me")
    .then((r) => {
      set({ me: r.user });
      rememberMe(r.user);
      return r.user;
    })
    .catch(() => {
      set({ me: null });
      return null;
    });
  return loading;
}

export const setMe = (me: Me) => {
  set({ me });
  rememberMe(me);
};

/* ---------- Favorite technologies ---------- */

const NO_FAVORITES: string[] = [];
/** The signed-in user's starred technologies (empty for guests). */
export const useFavorites = () =>
  useSyncExternalStore(
    subscribe,
    () => state.me?.favorites ?? NO_FAVORITES,
    () => NO_FAVORITES,
  );

/**
 * Star or unstar a technology. Updates the UI at once and saves in the background;
 * on failure the change is undone. Guests are sent to sign in.
 */
export async function toggleFavorite(slug: string): Promise<boolean | null> {
  const me = state.me;
  if (!me) {
    window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
    return null;
  }
  const before = me.favorites ?? [];
  const on = !before.includes(slug);
  set({ me: { ...me, favorites: on ? [slug, ...before] : before.filter((s) => s !== slug) } });
  try {
    const r = await api<{ favorites: string[] }>("/api/me/favorites", { method: "PUT", body: { slug, on } });
    if (state.me) set({ me: { ...state.me, favorites: r.favorites } });
    return on;
  } catch (err) {
    if (state.me) set({ me: { ...state.me, favorites: before } });
    throw err;
  }
}

export async function refreshBadges() {
  if (!state.me) return;
  try {
    set({ badges: await api<Badges>("/api/badges") });
  } catch {
    /* offline — keep old counts */
  }
}

export async function signOut() {
  try {
    await api("/api/auth/logout", { method: "POST", body: {} });
  } finally {
    try {
      for (const k of Object.keys(localStorage)) if (k.startsWith("quant:")) localStorage.removeItem(k);
    } catch {}
    window.location.href = "/login";
  }
}
