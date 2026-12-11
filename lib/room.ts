"use client";

import { useEffect, useRef, useState } from "react";
import { Awareness, applyAwarenessUpdate, encodeAwarenessUpdate, removeAwarenessStates } from "y-protocols/awareness";
import * as Y from "yjs";
import { api, ApiError } from "./api";

/**
 * Live code room engine. The project is a Yjs document: a map of file name → shared text.
 * Local edits are collected and sent to `/api/rooms/[id]/sync`, which hands back everyone else's
 * edits and cursors. Yjs merges edits in any order to the same result, so polling is enough.
 *
 * Polling is ~0.4s while you type, ~1s otherwise and 5s in a background tab. To go lower,
 * swap the transport here for a WebSocket provider; nothing else needs to change.
 */

export type RoomInfo = {
  id: string;
  title: string;
  tech: string;
  owner: { id: string; name: string; username: string; image: string } | null;
  isOwner: boolean;
  conv: { id: string; type: string; name: string } | null;
  community: { id: string; slug: string; name: string } | null;
  createdAt: string;
  updatedAt: string;
};
export type RoomListItem = { id: string; title: string; tech: string; owner: string; updatedAt: string };

export const TEMPLATE_LABELS: Record<string, string> = {
  web: "HTML, CSS & JavaScript",
  javascript: "JavaScript",
  python: "Python",
  java: "Java",
  cpp: "C / C++",
  sql: "SQL",
  blank: "Blank",
};

const COLORS = ["#e5484d", "#f76b15", "#e2a336", "#30a46c", "#12a594", "#0090ff", "#3e63dd", "#8e4ec6", "#d6409f"];
export function colorFor(id: string) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return COLORS[Math.abs(h) % COLORS.length];
}

const toB64 = (u: Uint8Array) => {
  let s = "";
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
};
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

type SyncReply = { snapshot: string | null; updates: string[]; cursor: number; awareness: string[]; online: number };

export function useRoom(id: string, me: { id: string; name: string } | null) {
  const [doc] = useState(() => new Y.Doc());
  const [awareness] = useState(() => new Awareness(doc));
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<"connecting" | "live" | "offline">("connecting");
  const [online, setOnline] = useState(1);
  const kick = useRef<() => void>(() => {});

  useEffect(() => {
    if (!me) return;
    const color = colorFor(me.id);
    awareness.setLocalState({ user: { name: me.name || "Someone", color, colorLight: `${color}33`, id: me.id } });

    let pending: Uint8Array[] = [];
    let since = -1;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let inFlight = false;
    let lastLocal = 0;
    let failures = 0;

    const onUpdate = (u: Uint8Array, origin: unknown) => {
      if (origin === "remote") return;
      pending.push(u);
      lastLocal = Date.now();
      schedule(250);
    };
    doc.on("update", onUpdate);

    const schedule = (ms: number) => {
      if (stopped) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(tick, ms);
    };

    async function tick() {
      if (stopped || inFlight) return;
      inFlight = true;
      const sending = pending;
      pending = [];
      try {
        const res = await api<SyncReply>(`/api/rooms/${id}/sync`, {
          body: {
            since,
            updates: sending.length ? [toB64(Y.mergeUpdates(sending))] : [],
            awareness: toB64(encodeAwarenessUpdate(awareness, [doc.clientID])),
          },
        });
        Y.transact(
          doc,
          () => {
            if (res.snapshot) Y.applyUpdate(doc, fromB64(res.snapshot), "remote");
            for (const u of res.updates) Y.applyUpdate(doc, fromB64(u), "remote");
          },
          "remote",
        );
        for (const a of res.awareness) {
          try {
            applyAwarenessUpdate(awareness, fromB64(a), "remote");
          } catch {
            /* a malformed cursor from someone else shouldn't break the room */
          }
        }
        since = res.cursor;
        setOnline(res.online);
        setStatus("live");
        setReady(true);
        failures = 0;
      } catch (e) {
        pending = [...sending, ...pending];
        failures++;
        if (e instanceof ApiError && (e.status === 404 || e.status === 403)) {
          setError(e.message);
          stopped = true;
          return;
        }
        if (e instanceof ApiError && e.status === 413) setError(e.message);
        setStatus("offline");
      } finally {
        inFlight = false;
      }
      const busy = pending.length > 0 || Date.now() - lastLocal < 3000;
      schedule(failures ? Math.min(15000, 1000 * 2 ** failures) : document.hidden ? 5000 : busy ? 400 : 1000);
    }
    kick.current = () => schedule(0);

    const onAware = (_c: unknown, origin: unknown) => origin !== "remote" && schedule(400);
    awareness.on("update", onAware);
    const onVis = () => !document.hidden && schedule(0);
    document.addEventListener("visibilitychange", onVis);
    // tell others we left (best effort) and flush unsent edits
    const onHide = () => {
      const updates = pending.length ? [toB64(Y.mergeUpdates(pending))] : [];
      removeAwarenessStates(awareness, [doc.clientID], "local");
      void fetch(`/api/rooms/${id}/sync`, {
        method: "POST",
        keepalive: true,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ since, updates, awareness: toB64(encodeAwarenessUpdate(awareness, [doc.clientID])) }),
      }).catch(() => {});
      pending = [];
    };
    window.addEventListener("pagehide", onHide);
    void tick();

    return () => {
      onHide();
      stopped = true;
      if (timer) clearTimeout(timer);
      doc.off("update", onUpdate);
      awareness.off("update", onAware);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", onHide);
    };
  }, [id, me, doc, awareness]);

  useEffect(() => () => awareness.destroy(), [awareness]);

  return { doc, awareness, ready, error, status, online, syncNow: () => kick.current() };
}
