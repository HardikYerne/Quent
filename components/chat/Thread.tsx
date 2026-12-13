"use client";

import {
  AlertCircleIcon,
  ArrowLeftIcon,
  CheckCheckIcon,
  CheckIcon,
  ClockIcon,
  CodeIcon,
  CopyIcon,
  DownloadIcon,
  FileIcon,
  InfoIcon,
  LockIcon,
  PaperclipIcon,
  PencilIcon,
  ReplyIcon,
  SendIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Avatar } from "@/components/social";
import { formatBytes } from "@/lib/api";
import { presence, receipt, useConversation, type Conversation, type Draft, type Message } from "@/lib/chat";
import { decrypt, encrypt, plainFor, rememberPlain, useDeviceKeys, usePeerKey, WrongDeviceError, type DeviceKeys, type Enc } from "@/lib/e2ee";
import { useMe } from "@/lib/me";
import { toast } from "@/lib/ui";
import { MeetingButtons, MeetingCard, RoomCard } from "@/components/meet/MeetingButtons";
import { ChatAvatar, InfoPanel } from "./parts";

const LANGS = ["text", "js", "ts", "tsx", "py", "java", "c", "cpp", "go", "rust", "sql", "bash", "yaml", "json", "html", "css"];
const GROUP_GAP_MS = 5 * 60_000;

function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const y = new Date();
  y.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === y.toDateString()) return "Yesterday";
  return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: d.getFullYear() === today.getFullYear() ? undefined : "numeric" });
}
const clock = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

/** Plain text with http(s) links made clickable. Nothing else is interpreted. */
function Linkified({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s<>"']+)/g);
  return (
    <>
      {parts.map((p, i) =>
        /^https?:\/\//.test(p) ? (
          <a key={i} href={p} target="_blank" rel="noreferrer noopener nofollow" className="break-all underline underline-offset-2">
            {p}
          </a>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </>
  );
}

export function Thread({
  id,
  onBack,
  onChanged,
  headerExtra,
  embedded,
}: {
  id: string;
  onBack: () => void;
  onChanged: () => void;
  headerExtra?: React.ReactNode;
  /** Shown inside a narrow side panel (e.g. a meeting): no back, call or info buttons. */
  embedded?: boolean;
}) {
  const me = useMe();
  const c = useConversation(id);
  // secret chats: this device's keys and the other person's public key
  const secretConv = c.conv?.e2ee ? c.conv : null;
  const device = useDeviceKeys(secretConv ? me?.id : undefined);
  const peerKey = usePeerKey(secretConv ? (secretConv.other?.id ?? undefined) : undefined);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [editing, setEditing] = useState<Message | null>(null);
  const [info, setInfo] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const lastCount = useRef(0);
  const firstId = useRef<string | undefined>(undefined);
  const prevHeight = useRef(0);

  // Keep the view pinned to the newest message unless the user scrolled up to read history.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const first = c.messages[0]?.id;
    if (firstId.current && first !== firstId.current && c.messages.length > lastCount.current && prevHeight.current) {
      // older messages were prepended: keep the reading position
      el.scrollTop += el.scrollHeight - prevHeight.current;
    } else if (stick.current || (c.messages.at(-1)?.mine && c.messages.length > lastCount.current)) {
      el.scrollTop = el.scrollHeight;
    }
    firstId.current = first;
    lastCount.current = c.messages.length;
    prevHeight.current = el.scrollHeight;
  }, [c.messages, c.conv?.typing.length]);

  useEffect(() => {
    if (c.messages.length) onChanged();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.messages.length]);

  if (c.error) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center text-[14px] text-muted">
        {c.error}
        <button className="btn h-8 text-[12.5px]" onClick={onBack}>
          Back to chats
        </button>
      </div>
    );
  }
  if (!c.conv || !me) return <div className="flex-1 animate-pulse bg-panel-2" />;

  const conv = c.conv;
  const people = new Map(conv.members.map((m) => [m.user.id, m.user]));
  const typingNames = conv.typing.map((t) => people.get(t)?.name.split(" ")[0]).filter(Boolean) as string[];
  const online = conv.members.filter((m) => m.user.id !== me.id && m.user.online).length;
  const subtitle = typingNames.length
    ? `${typingNames.join(", ")} ${typingNames.length > 1 ? "are" : "is"} typing…`
    : conv.type === "dm"
      ? presence(conv.other)
      : conv.type === "channel"
        ? conv.description || `${conv.members.length} members${online ? ` · ${online} online` : ""}`
        : `${conv.members.length} members${online ? ` · ${online} online` : ""}`;
  const isChannel = conv.type === "channel";
  const isAdmin = conv.myRole === "owner" || conv.myRole === "admin";
  const lastMine = [...c.messages].reverse().find((m) => m.mine && !m.deleted && m.kind !== "system");

  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      <div className="flex min-w-0 flex-1 flex-col">
        <header className={`relative z-10 flex shrink-0 items-center gap-3 border-b border-line bg-panel px-3 sm:px-4 ${embedded ? "h-14" : "h-16"}`}>
          {!embedded && (
            <button className="icon-btn md:hidden" onClick={onBack} aria-label="Back">
              <ArrowLeftIcon size={16} />
            </button>
          )}
          <button className="flex min-w-0 flex-1 items-center gap-2.5 text-left" onClick={() => !isChannel && !embedded && setInfo((v) => !v)}>
            <ChatAvatar conv={conv} size={embedded ? 34 : 42} />
            <span className="min-w-0">
              <span className="flex items-center gap-1 truncate text-[15px] font-bold">
                {isChannel && "# "}
                {conv.e2ee && <LockIcon size={13} className="shrink-0 text-ok" aria-label="End-to-end encrypted" />}
                <span className="truncate">{conv.name}</span>
              </span>
              <span className={`flex items-center gap-1.5 truncate text-[12px] ${typingNames.length ? "font-medium text-accent" : conv.other?.online ? "text-ok" : "text-muted"}`}>
                {!typingNames.length && conv.other?.online && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-ok" />}
                <span className="truncate">{subtitle}</span>
              </span>
            </span>
          </button>
          {headerExtra}
          {!embedded && c.canSend && !conv.e2ee && <MeetingButtons convId={conv.id} title={conv.type === "dm" ? `Call with ${me.name.split(" ")[0]} & ${conv.name.split(" ")[0]}` : conv.type === "channel" ? `#${conv.name} call` : `${conv.name} call`} />}
          {!isChannel && !embedded && (
            <button className={`icon-btn ${info ? "bg-hover" : ""}`} onClick={() => setInfo((v) => !v)} aria-label="Conversation info" title="Info">
              <InfoIcon size={16} />
            </button>
          )}
        </header>

        <div
          ref={scroller}
          className={`chat-wall min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-3 py-4 ${embedded ? "" : "sm:px-6"}`}
          onScroll={(e) => {
            const el = e.currentTarget;
            stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
          }}
        >
          {c.more && (
            <div className="mb-4 text-center">
              <button className="btn h-7 text-[12px]" onClick={() => c.loadOlder().catch((e) => toast(e.message))}>
                Load earlier messages
              </button>
            </div>
          )}
          {c.messages.length === 0 && (
            <div className="mx-auto mt-10 flex max-w-sm flex-col items-center rounded-3xl border border-line bg-panel px-6 py-8 text-center shadow-pop">
              <ChatAvatar conv={conv} size={72} />
              <p className="mt-3 text-[15px] font-semibold">{conv.name}</p>
              <p className="mt-1 text-[13px] text-muted">{conv.e2ee ? "Secret chat. Messages are end-to-end encrypted: only you two can read them." : conv.type === "dm" ? "Say hi 👋 — messages arrive instantly." : isChannel ? `This is the start of #${conv.name}.` : "No messages yet. Start the conversation."}</p>
            </div>
          )}
          {c.messages.map((m, i) => {
            const prev = c.messages[i - 1];
            const newDay = !prev || new Date(prev.createdAt).toDateString() !== new Date(m.createdAt).toDateString();
            const run = !newDay && prev && prev.kind !== "system" && prev.from === m.from && +new Date(m.createdAt) - +new Date(prev.createdAt) < GROUP_GAP_MS;
            return (
              <Fragment key={m.id}>
                {newDay && (
                  <div className="sticky top-0 z-[1] my-4 flex justify-center">
                    <span className="rounded-full border border-line bg-panel/95 px-3 py-1 text-[11px] font-semibold text-muted shadow-sm backdrop-blur">{dayLabel(m.createdAt)}</span>
                  </div>
                )}
                {m.kind === "system" ? (
                  <p className="my-2 flex justify-center">
                    <span className="rounded-full bg-hover px-3 py-1 text-center text-[11.5px] text-muted">{m.text}</span>
                  </p>
                ) : (
                  <Bubble
                    m={m}
                    conv={conv}
                    me={me.id}
                    secretKeys={conv.e2ee ? device.keys : undefined}
                    sender={people.get(m.from)}
                    showSender={conv.type !== "dm" && !m.mine && !run}
                    tight={Boolean(run)}
                    showReceipt={m.mine && (m.id === lastMine?.id || m.pending || m.failed)}
                    canDelete={m.mine || (conv.type !== "dm" && isAdmin)}
                    onReply={() => (setEditing(null), setReplyTo(m))}
                    onEdit={() => (setReplyTo(null), setEditing(m))}
                    onDelete={() => {
                      if (confirm(m.mine ? "Delete this message for everyone?" : "Delete this message for everyone in the group?")) c.remove(m.id).catch((e) => toast(e.message));
                    }}
                    onDiscard={() => c.discard(m.id)}
                  />
                )}
              </Fragment>
            );
          })}
          {typingNames.length > 0 && (
            <div className="mt-2 flex items-center gap-2 text-[12px] text-muted">
              <span className="bubble-theirs flex h-8 items-center gap-1 rounded-full rounded-bl-md border border-line bg-panel px-3.5">
                {[0, 1, 2].map((d) => (
                  <span key={d} className="typing-dot h-1.5 w-1.5 rounded-full bg-faint" style={{ animationDelay: `${d * 160}ms` }} />
                ))}
              </span>
              {conv.type === "group" && typingNames.join(", ")}
            </div>
          )}
        </div>

        {c.canSend && conv.e2ee && device.state !== "ready" ? (
          <SecretNotice state={device.state} onTakeOver={() => device.takeOver().catch((e: Error) => toast(e.message))} />
        ) : c.canSend && conv.e2ee && peerKey === null ? (
          <div className="flex items-center gap-2 border-t border-line px-4 py-3.5 text-[13px] text-muted">
            <LockIcon size={14} className="shrink-0" /> Waiting for {conv.other?.name.split(" ")[0] ?? "them"} to open Quant, so their device can set up encryption.
          </div>
        ) : c.canSend ? (
          <Composer
            secret={Boolean(conv.e2ee)}
            key={editing?.id ?? "new"}
            replyTo={replyTo}
            editing={editing}
            people={people}
            onCancel={() => (setReplyTo(null), setEditing(null))}
            onTyping={c.typing}
            onSend={async (d) => {
              stick.current = true;
              setReplyTo(null);
              if (conv.e2ee) {
                if (d.kind !== "text") throw new Error("Secret chats support text messages only.");
                if (!device.keys || !peerKey) throw new Error("Encryption isn't ready yet.");
                const enc = await encrypt(device.keys, peerKey, conv.id, d.text);
                rememberPlain(enc.ct, d.text);
                await c.send({ kind: "secret", text: d.text, enc, replyTo: d.replyTo }, me.id);
              } else await c.send(d, me.id);
              onChanged();
            }}
            onEdit={async (text) => {
              await c.edit(editing!.id, text);
              setEditing(null);
            }}
          />
        ) : (
          <div className="border-t border-line px-4 py-3.5 text-[13px] text-muted">{c.reason || "You can't send messages here."}</div>
        )}
      </div>

      {info && !embedded && (
        <InfoPanel
          conv={conv}
          me={me.id}
          onClose={() => setInfo(false)}
          onChanged={() => {
            void c.reload();
            onChanged();
          }}
          onLeft={() => {
            onChanged();
            onBack();
          }}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */

function Receipt({ m, conv, me }: { m: Message; conv: Conversation; me: string }) {
  const r = receipt(m, conv, me);
  const others = conv.members.filter((x) => x.user.id !== me && !x.hidden);
  const readers = others.filter((x) => +new Date(x.lastRead) >= +new Date(m.createdAt)).map((x) => x.user.name);
  const label =
    r === "read"
      ? conv.type === "group"
        ? "Seen by everyone"
        : "Seen"
      : r === "delivered"
        ? conv.type === "group" && readers.length
          ? `Seen by ${readers.length} of ${others.length}`
          : "Delivered"
        : r === "sending"
          ? "Sending…"
          : r === "failed"
            ? "Not sent"
            : "Sent";
  const Icon = r === "read" || r === "delivered" ? CheckCheckIcon : r === "sending" ? ClockIcon : r === "failed" ? AlertCircleIcon : CheckIcon;
  return (
    <span
      className={`inline-flex items-center gap-1 text-[10.5px] ${r === "read" ? "text-accent" : r === "failed" ? "text-err" : "text-faint"}`}
      title={readers.length ? `Seen by ${readers.join(", ")}` : label}
    >
      <Icon size={12} /> {label}
    </span>
  );
}

function Bubble({
  m,
  conv,
  me,
  sender,
  showSender,
  tight,
  showReceipt,
  canDelete,
  onReply,
  onEdit,
  onDelete,
  onDiscard,
  secretKeys,
}: {
  m: Message;
  conv: Conversation;
  me: string;
  secretKeys?: DeviceKeys | null;
  sender?: { name: string; image: string; username: string };
  showSender: boolean;
  tight: boolean;
  showReceipt: boolean | undefined;
  canDelete: boolean;
  onReply: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onDiscard: () => void;
}) {
  const mine = m.mine;
  const shell = `relative max-w-[min(560px,82%)] rounded-[20px] border text-[14px] leading-relaxed ${
    mine ? "bubble-mine rounded-br-md border-transparent text-accent-fg" : "bubble-theirs rounded-bl-md border-line bg-panel"
  } ${m.pending ? "opacity-70" : ""}`;
  const sub = mine ? "text-accent-fg/70" : "text-faint";
  const replyName = m.replyTo ? (m.replyTo.from === me ? "You" : (conv.members.find((x) => x.user.id === m.replyTo!.from)?.user.name ?? "Someone")) : "";

  let body: React.ReactNode;
  if (m.deleted) {
    body = <p className={`px-3.5 py-2 italic ${sub}`}>This message was deleted</p>;
  } else if (m.enc) {
    body = <SecretText enc={m.enc} keys={secretKeys} convId={conv.id} sub={sub} />;
  } else if (m.kind === "meeting" && m.meeting) {
    body = (
      <>
        <MeetingCard meeting={m.meeting} mine={mine} />
        {m.text && <p className="whitespace-pre-wrap break-words px-3.5 pb-2">{m.text}</p>}
      </>
    );
  } else if (m.kind === "room" && m.room) {
    body = <RoomCard room={m.room} />;
  } else if (m.kind === "code") {
    body = (
      <div>
        <div className={`flex items-center justify-between px-3.5 pt-2 font-mono text-[11px] uppercase ${sub}`}>
          {m.code?.lang}
          <button className="flex items-center gap-1 normal-case hover:underline" onClick={() => navigator.clipboard.writeText(m.code?.source ?? "").then(() => toast("Code copied"))}>
            <CopyIcon size={11} /> Copy
          </button>
        </div>
        <pre className="m-2 max-h-96 overflow-auto rounded-lg bg-[#0d0d10] p-3 font-mono text-[12.5px] leading-relaxed text-[#e6e6ea]">{m.code?.source}</pre>
        {m.text && <p className="whitespace-pre-wrap break-words px-3.5 pb-2">{m.text}</p>}
      </div>
    );
  } else if (m.kind === "image") {
    body = (
      <div className="p-1.5">
        {m.file?.url ? (
          <a href={m.file.url} target="_blank" rel="noreferrer">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={m.file.url} alt={m.file.name} className="max-h-80 rounded-xl object-contain" />
          </a>
        ) : (
          <div className="flex h-40 w-56 items-center justify-center rounded-xl bg-black/10 text-[12px]">Uploading…</div>
        )}
        {m.text && <p className="whitespace-pre-wrap break-words px-2 pb-1 pt-1.5">{m.text}</p>}
      </div>
    );
  } else if (m.kind === "file" && m.file) {
    const f = m.file;
    body = (
      <div className="p-1.5">
        {f.url && f.type.startsWith("video/") && <video src={f.url} controls className="mb-1.5 max-h-72 w-full rounded-xl bg-black" />}
        {f.url && f.type.startsWith("audio/") && <audio src={f.url} controls className="mb-1.5 w-full" />}
        <a href={f.url ? `${f.url}?download=1` : undefined} className="flex items-center gap-3 rounded-xl bg-panel p-3 text-fg hover:opacity-90">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
            <FileIcon size={16} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13.5px] font-semibold">{f.name}</span>
            <span className="block text-[12px] text-muted">{f.url ? formatBytes(f.size) : "Uploading…"}</span>
          </span>
          {f.url && <DownloadIcon size={16} className="text-muted" />}
        </a>
        {m.text && <p className="whitespace-pre-wrap break-words px-2 pb-1 pt-1.5">{m.text}</p>}
      </div>
    );
  } else {
    body = (
      <p className="whitespace-pre-wrap break-words px-3.5 py-2">
        <Linkified text={m.text} />
      </p>
    );
  }

  return (
    <div className={`group flex items-end gap-2 ${mine ? "justify-end" : ""} ${tight ? "mt-0.5" : "mt-3"}`}>
      {conv.type !== "dm" && !mine && (
        <span className="w-7 shrink-0">{!tight && sender && <Avatar user={sender} size={28} />}</span>
      )}
      <div className={`flex min-w-0 flex-col ${mine ? "items-end" : "items-start"}`}>
        {showSender && sender && <span className="mb-0.5 ml-1 text-[11.5px] font-semibold text-muted">{sender.name}</span>}
        <div className={`flex items-center gap-1 ${mine ? "flex-row-reverse" : ""}`}>
          <div className={shell}>
            {m.replyTo && (
              <div className={`mx-2 mt-2 rounded-lg border-l-2 px-2.5 py-1.5 text-[12px] ${mine ? "border-accent-fg/60 bg-accent-fg/10" : "border-accent bg-accent-soft"}`}>
                <span className="block font-semibold">{replyName}</span>
                <span className={`line-clamp-2 ${mine ? "text-accent-fg/80" : "text-muted"}`}>{m.replyTo.preview}</span>
              </div>
            )}
            {body}
          </div>
          {!m.deleted && !m.pending && !m.failed && (
            <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
              <button className="icon-btn h-7 w-7" onClick={onReply} title="Reply" aria-label="Reply">
                <ReplyIcon size={13} />
              </button>
              {m.kind === "text" && (
                <button className="icon-btn h-7 w-7" onClick={() => navigator.clipboard.writeText(m.enc ? (plainFor(m.enc.ct) ?? "") : m.text).then(() => toast("Copied"))} title="Copy" aria-label="Copy">
                  <CopyIcon size={13} />
                </button>
              )}
              {mine && m.kind === "text" && !m.enc && !conv.e2ee && (
                <button className="icon-btn h-7 w-7" onClick={onEdit} title="Edit" aria-label="Edit">
                  <PencilIcon size={13} />
                </button>
              )}
              {canDelete && (
                <button className="icon-btn h-7 w-7 hover:text-err" onClick={onDelete} title="Delete" aria-label="Delete">
                  <Trash2Icon size={13} />
                </button>
              )}
            </div>
          )}
        </div>
        <span className={`mt-0.5 flex items-center gap-2 px-1 text-[10.5px] text-faint ${tight && !showReceipt ? "hidden group-hover:flex" : ""}`}>
          {clock(m.createdAt)}
          {m.edited && !m.deleted && <span>· edited</span>}
          {showReceipt && <Receipt m={m} conv={conv} me={me} />}
          {m.failed && (
            <button className="font-medium text-err hover:underline" onClick={onDiscard}>
              Dismiss
            </button>
          )}
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function Composer({
  secret,
  replyTo,
  editing,
  people,
  onCancel,
  onTyping,
  onSend,
  onEdit,
}: {
  secret?: boolean;
  replyTo: Message | null;
  editing: Message | null;
  people: Map<string, { name: string }>;
  onCancel: () => void;
  onTyping: () => void;
  onSend: (d: Draft) => Promise<void>;
  onEdit: (text: string) => Promise<void>;
}) {
  const [text, setText] = useState(editing?.text ?? "");
  const [code, setCode] = useState<{ lang: string; source: string } | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const ta = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (replyTo || editing) ta.current?.focus();
  }, [replyTo, editing]);

  useLayoutEffect(() => {
    const el = ta.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [text]);

  const ready = editing ? text.trim().length > 0 : Boolean(text.trim() || code?.source.trim() || file);

  async function submit() {
    if (!ready || busy) return;
    if (editing) {
      setBusy(true);
      try {
        await onEdit(text.trim());
      } catch (e) {
        toast((e as Error).message);
      } finally {
        setBusy(false);
      }
      return;
    }
    const draft: Draft = file
      ? { kind: "upload", file, text: text.trim(), replyTo: replyTo?.id }
      : code?.source.trim()
        ? { kind: "code", code, text: text.trim(), replyTo: replyTo?.id }
        : { kind: "text", text: text.trim(), replyTo: replyTo?.id };
    setText("");
    setCode(null);
    setFile(null);
    ta.current?.focus();
    try {
      await onSend(draft);
    } catch (e) {
      toast((e as Error).message);
    }
  }

  function pick(f: File | undefined | null) {
    if (!f) return;
    if (f.size > 4 * 1024 * 1024) return toast("Files can be up to 4 MB.");
    setCode(null);
    setFile(f);
  }

  const banner = editing ? (
    <Banner icon={<PencilIcon size={13} />} title="Editing message" text={editing.text} onClose={onCancel} />
  ) : replyTo ? (
    <Banner
      icon={<ReplyIcon size={13} />}
      title={`Replying to ${replyTo.mine ? "yourself" : (people.get(replyTo.from)?.name ?? "message")}`}
      text={replyTo.text || replyTo.code?.source || replyTo.file?.name || ""}
      onClose={onCancel}
    />
  ) : null;

  return (
    <div
      className="shrink-0 border-t border-line bg-panel px-3 pb-3 pt-3 sm:px-4"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (!editing && !secret) pick(e.dataTransfer.files?.[0]);
      }}
    >
      {banner}
      {file && (
        <div className="mb-2 flex items-center gap-3 rounded-xl border border-line bg-panel-2 p-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-soft text-accent">
            <FileIcon size={16} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-semibold">{file.name}</span>
            <span className="block text-[11.5px] text-muted">{formatBytes(file.size)} · add a caption below (optional)</span>
          </span>
          <button className="icon-btn" onClick={() => setFile(null)} aria-label="Remove file">
            <XIcon size={14} />
          </button>
        </div>
      )}
      {code && (
        <div className="mb-2 overflow-hidden rounded-xl border border-line">
          <div className="flex items-center gap-2 border-b border-line bg-panel-2 px-2 py-1.5">
            <CodeIcon size={13} className="text-muted" />
            <select className="h-7 rounded-md border border-line bg-panel px-1.5 text-[12px]" value={code.lang} onChange={(e) => setCode({ ...code, lang: e.target.value })}>
              {LANGS.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
            <span className="flex-1 text-[11.5px] text-muted">Code snippet · message below is optional</span>
            <button className="icon-btn h-7 w-7" onClick={() => setCode(null)} aria-label="Remove code">
              <XIcon size={13} />
            </button>
          </div>
          <textarea
            autoFocus
            spellCheck={false}
            className="block h-36 w-full resize-y bg-[#0d0d10] p-3 font-mono text-[12.5px] text-[#e6e6ea] outline-none"
            placeholder="Paste or write code…"
            value={code.source}
            onChange={(e) => setCode({ ...code, source: e.target.value })}
          />
        </div>
      )}
      <div className="flex items-end gap-1 rounded-[22px] border border-line bg-panel-2 p-1 transition-shadow focus-within:border-accent focus-within:shadow-[0_0_0_4px_color-mix(in_srgb,var(--accent)_14%,transparent)]">
        {secret && (
          <span className="grid h-10 w-8 shrink-0 place-items-center text-ok" title="End-to-end encrypted">
            <LockIcon size={15} />
          </span>
        )}
        {!editing && !secret && (
          <>
            <button className="icon-btn h-10 w-10 shrink-0 rounded-full" onClick={() => fileInput.current?.click()} title="Attach image or file" aria-label="Attach">
              <PaperclipIcon size={17} />
            </button>
            <button
              className={`icon-btn h-10 w-10 shrink-0 rounded-full ${code ? "bg-hover text-accent" : ""}`}
              onClick={() => (code ? setCode(null) : (setFile(null), setCode({ lang: "ts", source: "" })))}
              title="Code snippet"
              aria-label="Code snippet"
            >
              <CodeIcon size={17} />
            </button>
            <input
              ref={fileInput}
              type="file"
              hidden
              onChange={(e) => {
                pick(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </>
        )}
        <textarea
          ref={ta}
          rows={1}
          className="min-h-10 flex-1 resize-none bg-transparent px-2 py-2.5 text-[14px] leading-snug outline-none placeholder:text-faint"
          placeholder={editing ? "Edit message…" : "Write a message…"}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (!editing && e.target.value) onTyping();
          }}
          onPaste={(e) => {
            const f = e.clipboardData.files?.[0];
            if (f && !editing && !secret) {
              e.preventDefault();
              pick(f);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void submit();
            }
            if (e.key === "Escape" && (replyTo || editing)) onCancel();
          }}
        />
        <button
          className="btn-primary h-10 w-10 shrink-0 justify-center rounded-full p-0 shadow-[0_6px_16px_-8px_var(--accent)] transition-transform enabled:hover:scale-105 enabled:active:scale-95"
          disabled={!ready || busy}
          onClick={() => void submit()}
          aria-label={editing ? "Save" : "Send"}
        >
          {editing ? <CheckIcon size={17} /> : <SendIcon size={16} />}
        </button>
      </div>
      <p className="mt-1.5 hidden px-1 text-[11px] text-faint sm:block">
        {secret ? "End-to-end encrypted · text only · Enter to send" : "Enter to send · Shift+Enter for a new line · paste or drop a file to attach"}
      </p>
    </div>
  );
}

function Banner({ icon, title, text, onClose }: { icon: React.ReactNode; title: string; text: string; onClose: () => void }) {
  return (
    <div className="mb-2 flex items-center gap-2.5 rounded-xl border-l-2 border-accent bg-accent-soft px-3 py-1.5">
      <span className="text-accent">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[12px] font-semibold">{title}</span>
        <span className="block truncate text-[12px] text-muted">{text}</span>
      </span>
      <button className="icon-btn h-7 w-7" onClick={onClose} aria-label="Cancel">
        <XIcon size={13} />
      </button>
    </div>
  );
}


/* ------------------------------------------------------------------ */

/** Decrypts one secret message on this device. */
function SecretText({ enc, keys, convId, sub }: { enc: Enc; keys?: DeviceKeys | null; convId: string; sub: string }) {
  const [text, setText] = useState<string | null>(() => plainFor(enc.ct) ?? null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (text !== null || !keys) return;
    let live = true;
    decrypt(keys, convId, enc)
      .then((t) => {
        rememberPlain(enc.ct, t);
        if (live) setText(t);
      })
      .catch((e) => live && setError(e instanceof WrongDeviceError ? "Encrypted for another device" : "Couldn't decrypt this message"));
    return () => {
      live = false;
    };
  }, [enc, keys, convId, text]);
  if (text !== null)
    return (
      <p className="whitespace-pre-wrap break-words px-3.5 py-2">
        <Linkified text={text} />
      </p>
    );
  return (
    <p className={`flex items-center gap-1.5 px-3.5 py-2 italic ${sub}`}>
      <LockIcon size={12} /> {error ?? "Decrypting…"}
    </p>
  );
}

function SecretNotice({ state, onTakeOver }: { state: "unsupported" | "loading" | "other-device"; onTakeOver: () => void }) {
  if (state === "loading") return <div className="h-[61px] animate-pulse border-t border-line bg-panel-2" />;
  return (
    <div className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3 text-[13px] text-muted">
      <LockIcon size={14} className="shrink-0" />
      <span className="min-w-0 flex-1">
        {state === "unsupported"
          ? "This browser can't open secret chats. Try a recent Chrome, Edge, Firefox or Safari."
          : "Secret chats are set up on another device. Use this device instead? The other device won't be able to read new secret messages."}
      </span>
      {state === "other-device" && (
        <button className="btn h-8 text-[12.5px]" onClick={onTakeOver}>
          Use this device
        </button>
      )}
    </div>
  );
}
