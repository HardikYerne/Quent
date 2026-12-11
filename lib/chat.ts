"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, uploadFile } from "./api";
import { refreshBadges } from "./me";

/**
 * Client side of chat. Live updates come from polling `/api/chat/[id]/sync` (≈1.5s while the
 * conversation is on screen, slower in the background). Everything that talks to the server for
 * live updates is in this file, so swapping in a push service (Ably / Pusher / WebSockets) later
 * only means replacing `startSync`.
 */

export type ChatPerson = { id: string; username: string; name: string; bio: string; image: string; online: boolean; lastSeenAt?: string };
export type ChatRole = "owner" | "admin" | "member";
export type ChatMember = { user: ChatPerson; role: ChatRole; lastRead: string; lastDelivered: string; hidden: boolean };
export type Conversation = {
  id: string;
  type: "dm" | "group" | "channel";
  community: string | null;
  readOnly: boolean;
  e2ee: boolean;
  name: string;
  description: string;
  other: ChatPerson | null;
  members: ChatMember[];
  myRole: ChatRole;
  muted: boolean;
  unread: number;
  last?: { id: string; from: string; preview: string; createdAt: string; system?: boolean };
  typing: string[];
  createdAt: string;
  updatedAt: string;
};
export type MessageKind = "text" | "code" | "image" | "file" | "system" | "meeting" | "room";
export type Message = {
  id: string;
  from: string;
  mine: boolean;
  kind: MessageKind;
  text: string;
  code?: { lang: string; source: string };
  file?: { name: string; size: number; type: string; url: string };
  replyTo?: { id: string; from: string; preview: string };
  meeting?: { id: string; title: string; scheduledFor: string | null };
  room?: { id: string; title: string; tech: string | null };
  enc?: { ct: string; iv: string; spub: string; rpub: string };
  edited: boolean;
  deleted: boolean;
  createdAt: string;
  updatedAt: string;
  /** client-only: still sending / failed to send */
  pending?: boolean;
  failed?: boolean;
};
export type Draft =
  | { kind: "text"; text: string; replyTo?: string }
  | { kind: "code"; text: string; code: { lang: string; source: string }; replyTo?: string }
  | { kind: "upload"; file: File; text: string; replyTo?: string }
  /** Secret chats: `enc` is what's sent; `text` is only shown locally while sending. */
  | { kind: "secret"; text: string; enc: { ct: string; iv: string; spub: string; rpub: string }; replyTo?: string };

const FAST = 1500;
const SLOW = 10_000;

function merge(list: Message[], incoming: Message[]): Message[] {
  if (!incoming.length) return list;
  const byId = new Map(list.map((m) => [m.id, m]));
  for (const m of incoming) byId.set(m.id, m);
  return [...byId.values()].sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt));
}

/** Delivery state of one of my messages, from the other members' receipts. */
export function receipt(m: Message, conv: Conversation, me: string): "sending" | "failed" | "sent" | "delivered" | "read" {
  if (m.failed) return "failed";
  if (m.pending) return "sending";
  const others = conv.members.filter((x) => x.user.id !== me && !x.hidden);
  if (!others.length) return "sent";
  const t = +new Date(m.createdAt);
  if (others.every((x) => +new Date(x.lastRead) >= t)) return "read";
  if (others.every((x) => +new Date(x.lastDelivered) >= t || +new Date(x.lastRead) >= t)) return "delivered";
  return "sent";
}

/** Everything one open conversation needs: messages, live sync, sending, editing. */
export function useConversation(id: string) {
  const [conv, setConv] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [more, setMore] = useState(false);
  const [canSend, setCanSend] = useState(true);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const since = useRef<string>("");
  const lastTyping = useRef(0);

  const load = useCallback(async () => {
    const r = await api<{ conversation: Conversation; messages: Message[]; more: boolean; canSend: boolean; reason: string; now: string }>(`/api/chat/${id}`);
    setConv(r.conversation);
    setMessages(r.messages);
    setMore(r.more);
    setCanSend(r.canSend);
    setReason(r.reason);
    since.current = r.now;
    void refreshBadges();
  }, [id]);

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    setConv(null);
    setMessages([]);
    setError("");
    since.current = "";

    async function tick() {
      if (stop) return;
      const visible = document.visibilityState === "visible";
      try {
        const r = await api<{ conversation: Conversation; messages: Message[]; now: string }>(
          `/api/chat/${id}/sync?since=${encodeURIComponent(since.current)}&read=${visible ? 1 : 0}`,
        );
        if (stop) return;
        since.current = r.now;
        setConv(r.conversation);
        if (r.messages.length) {
          setMessages((list) => merge(list, r.messages));
          if (visible) void refreshBadges();
        }
      } catch {
        /* offline: keep trying */
      }
      timer = setTimeout(tick, document.visibilityState === "visible" ? FAST : SLOW);
    }

    load().then(
      () => (timer = setTimeout(tick, FAST)),
      (e: Error) => setError(e.message),
    );
    const wake = () => {
      if (document.visibilityState === "visible" && since.current) {
        clearTimeout(timer);
        void tick();
      }
    };
    document.addEventListener("visibilitychange", wake);
    return () => {
      stop = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [id, load]);

  const loadOlder = useCallback(async () => {
    const first = messages[0];
    if (!first) return;
    const r = await api<{ messages: Message[]; more: boolean }>(`/api/chat/${id}?before=${encodeURIComponent(first.createdAt)}`);
    setMessages((list) => merge(list, r.messages));
    setMore(r.more);
  }, [id, messages]);

  const send = useCallback(
    async (d: Draft, me: string) => {
      const tempId = `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const now = new Date().toISOString();
      const temp: Message = {
        id: tempId,
        from: me,
        mine: true,
        kind: d.kind === "upload" ? (d.file.type.startsWith("image/") ? "image" : "file") : d.kind === "secret" ? "text" : d.kind,
        text: d.text,
        code: d.kind === "code" ? d.code : undefined,
        file: d.kind === "upload" ? { name: d.file.name, size: d.file.size, type: d.file.type, url: "" } : undefined,
        edited: false,
        deleted: false,
        createdAt: now,
        updatedAt: now,
        pending: true,
      };
      const quoted = d.replyTo ? messages.find((m) => m.id === d.replyTo) : undefined;
      if (quoted) temp.replyTo = { id: quoted.id, from: quoted.from, preview: quoted.text || quoted.file?.name || "Message" };
      setMessages((list) => [...list, temp]);
      try {
        let body: Record<string, unknown>;
        if (d.kind === "upload") {
          const up = await uploadFile(d.file, "chat", d.file.name);
          body = { kind: up.kind, uploadId: up.id, text: d.text, replyTo: d.replyTo };
        } else if (d.kind === "secret") body = { enc: d.enc, replyTo: d.replyTo };
        else if (d.kind === "code") body = { kind: "code", code: d.code, text: d.text, replyTo: d.replyTo };
        else body = { kind: "text", text: d.text, replyTo: d.replyTo };
        const r = await api<{ message: Message }>(`/api/chat/${id}/messages`, { body });
        setMessages((list) => merge(list.filter((m) => m.id !== tempId), [r.message]));
        lastTyping.current = 0;
        return true;
      } catch (e) {
        setMessages((list) => list.map((m) => (m.id === tempId ? { ...m, pending: false, failed: true } : m)));
        throw e;
      }
    },
    [id, messages],
  );

  const discard = useCallback((mid: string) => setMessages((list) => list.filter((m) => m.id !== mid)), []);

  const edit = useCallback(
    async (mid: string, text: string) => {
      const r = await api<{ message: Message }>(`/api/chat/${id}/messages/${mid}`, { method: "PATCH", body: { text } });
      setMessages((list) => merge(list, [r.message]));
    },
    [id],
  );

  const remove = useCallback(
    async (mid: string) => {
      await api(`/api/chat/${id}/messages/${mid}`, { method: "DELETE", body: {} });
      setMessages((list) => list.map((m) => (m.id === mid ? { ...m, deleted: true, text: "", code: undefined, file: undefined, replyTo: undefined } : m)));
    },
    [id],
  );

  /** Call on every keystroke; sends at most one "typing" signal per 3s. */
  const typing = useCallback(() => {
    if (Date.now() - lastTyping.current < 3000) return;
    lastTyping.current = Date.now();
    void api(`/api/chat/${id}/sync`, { body: {} }).catch(() => {});
  }, [id]);

  return { conv, messages, more, canSend, reason, error, reload: load, loadOlder, send, discard, edit, remove, typing };
}

/** The inbox, refreshed every few seconds while the page is open. */
export function useInbox(enabled: boolean) {
  const [list, setList] = useState<Conversation[] | null>(null);
  const load = useCallback(() => api<{ conversations: Conversation[] }>("/api/chat").then((r) => setList(r.conversations), () => setList((l) => l ?? [])), []);
  useEffect(() => {
    if (!enabled) return;
    void load();
    const t = setInterval(() => document.visibilityState === "visible" && load(), 5000);
    return () => clearInterval(t);
  }, [enabled, load]);
  return { list, reload: load };
}

export async function openDirect(target: { userId?: string; username?: string }) {
  return api<{ id: string }>("/api/chat", { body: { type: "dm", ...target } });
}

export function presence(p: ChatPerson | null | undefined): string {
  if (!p) return "";
  if (p.online) return "Online";
  if (!p.lastSeenAt) return "Offline";
  const s = Math.floor((Date.now() - new Date(p.lastSeenAt).getTime()) / 1000);
  if (s < 3600) return `Last seen ${Math.max(1, Math.floor(s / 60))}m ago`;
  if (s < 86400) return `Last seen ${Math.floor(s / 3600)}h ago`;
  return `Last seen ${new Date(p.lastSeenAt).toLocaleDateString()}`;
}
