"use client";

import { BellOffIcon, CheckCheckIcon, LockIcon, MessagesSquareIcon, PenSquareIcon, SearchIcon, UsersIcon, XIcon, ZapIcon } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ChatAvatar, NewChatDialog } from "@/components/chat/parts";
import { Thread } from "@/components/chat/Thread";
import { openDirect, useInbox, type Conversation } from "@/lib/chat";
import { timeAgo } from "@/lib/dates";
import { useMe } from "@/lib/me";
import { toast } from "@/lib/ui";

type Filter = "all" | "unread" | "groups" | "secret";

function preview(c: Conversation, me: string) {
  if (c.typing.length) return { text: c.type === "dm" ? "typing…" : `${c.members.find((m) => m.user.id === c.typing[0])?.user.name.split(" ")[0] ?? "Someone"} is typing…`, typing: true };
  if (!c.last) return { text: c.type === "group" ? "Group created" : "No messages yet", typing: false };
  const who = c.last.from === me ? "You: " : c.type === "group" ? `${c.members.find((m) => m.user.id === c.last!.from)?.user.name.split(" ")[0] ?? "Someone"}: ` : "";
  return { text: `${c.last.system ? "" : who}${c.last.preview}`, typing: false };
}

function ChatApp() {
  const params = useSearchParams();
  const router = useRouter();
  const me = useMe();
  const open = params.get("c");
  const withUser = params.get("with");
  const { list, reload } = useInbox(Boolean(me));
  const [creating, setCreating] = useState(params.get("new") === "1");
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  // /chat?with=username → open (or start) the direct chat with that person
  useEffect(() => {
    if (!withUser || !me) return;
    openDirect({ username: withUser }).then(
      (r) => router.replace(`/chat?c=${r.id}`),
      (e: Error) => {
        toast(e.message);
        router.replace("/chat");
      },
    );
  }, [withUser, me, router]);

  const shown = (list ?? []).filter((c) => {
    if (filter === "unread" && !c.unread) return false;
    if (filter === "groups" && c.type !== "group") return false;
    if (filter === "secret" && !c.e2ee) return false;
    if (!q.trim()) return true;
    const s = q.trim().toLowerCase();
    return c.name.toLowerCase().includes(s) || c.members.some((m) => m.user.username.includes(s) || m.user.name.toLowerCase().includes(s));
  });
  const unreadTotal = (list ?? []).filter((c) => c.unread && !c.muted).length;
  const filters: Filter[] = (list ?? []).some((c) => c.e2ee) ? ["all", "unread", "groups", "secret"] : ["all", "unread", "groups"];

  return (
    <div className="px-3 pb-3 pt-4 lg:px-8">
      <div className="mx-auto grid h-[calc(100dvh-104px)] max-w-7xl overflow-hidden rounded-2xl border border-line bg-panel shadow-pop md:grid-cols-[340px_1fr]">
        <aside className={`min-w-0 min-h-0 flex-col border-line md:border-r ${open ? "hidden md:flex" : "flex"}`}>
          <div className="chat-hero-glow shrink-0 border-b border-line px-4 pb-3 pt-4">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-[19px] font-bold tracking-tight">Messages</h1>
                <p className="text-[12px] text-muted">{unreadTotal ? `${unreadTotal} unread ${unreadTotal === 1 ? "chat" : "chats"}` : "You're all caught up"}</p>
              </div>
              <button
                className="btn-primary h-10 w-10 justify-center rounded-full p-0 shadow-[0_6px_16px_-8px_var(--accent)] transition-transform hover:scale-105"
                onClick={() => setCreating(true)}
                title="New chat"
                aria-label="New chat"
              >
                <PenSquareIcon size={16} />
              </button>
            </div>
            <label className="mt-3 flex h-10 items-center gap-2 rounded-full border border-line bg-panel px-3.5 transition-shadow focus-within:border-accent focus-within:shadow-[0_0_0_4px_color-mix(in_srgb,var(--accent)_14%,transparent)]">
              <SearchIcon size={15} className="text-faint" />
              <input className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-faint" placeholder="Search people and groups" value={q} onChange={(e) => setQ(e.target.value)} />
              {q && (
                <button className="text-faint hover:text-fg" onClick={() => setQ("")} aria-label="Clear search">
                  <XIcon size={14} />
                </button>
              )}
            </label>
            <div className="mt-3 flex gap-1 rounded-full bg-hover p-1">
              {filters.map((f) => (
                <button
                  key={f}
                  className={`h-7 flex-1 rounded-full text-[12px] font-semibold capitalize transition-all ${filter === f ? "bg-panel text-fg shadow-sm" : "text-muted hover:text-fg"}`}
                  onClick={() => setFilter(f)}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-2">
            {list === null ? (
              Array.from({ length: 6 }).map((_, i) => <div key={i} className="mb-1 h-16 animate-pulse rounded-xl bg-hover" />)
            ) : shown.length === 0 ? (
              <div className="px-4 py-12 text-center">
                <MessagesSquareIcon size={24} className="mx-auto text-faint" />
                <p className="mt-2 text-[13.5px] font-medium">{list.length ? "Nothing here" : "No chats yet"}</p>
                <p className="mt-1 text-[12.5px] text-muted">Message the people you follow, or start a group.</p>
                {!list.length && (
                  <button className="btn mt-4 h-8 text-[12.5px]" onClick={() => setCreating(true)}>
                    Start a chat
                  </button>
                )}
              </div>
            ) : (
              shown.map((c) => {
                const p = preview(c, me?.id ?? "");
                return (
                  <Link
                    key={c.id}
                    href={`/chat?c=${c.id}`}
                    className={`relative mb-0.5 flex items-center gap-3 rounded-2xl p-2.5 transition-colors ${
                      open === c.id ? "bg-accent-soft ring-1 ring-inset ring-[color-mix(in_srgb,var(--accent)_25%,transparent)]" : "hover:bg-hover"
                    }`}
                  >
                    {open === c.id && <span className="absolute left-0 top-3 bottom-3 w-[3px] rounded-r-full bg-accent" />}
                    <ChatAvatar conv={c} size={48} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className={`flex min-w-0 items-center gap-1 truncate text-[13.5px] ${c.unread ? "font-bold" : "font-semibold"}`}>
                          {c.type === "group" && <UsersIcon size={12} className="shrink-0 text-faint" />}
                          {c.e2ee && <LockIcon size={12} className="shrink-0 text-ok" aria-label="Secret chat" />}
                          <span className="truncate">{c.name}</span>
                          {c.muted && <BellOffIcon size={11} className="shrink-0 text-faint" />}
                        </span>
                        <span className={`shrink-0 text-[11px] ${c.unread && !c.muted ? "font-semibold text-accent" : "text-faint"}`}>{timeAgo(c.last?.createdAt ?? c.updatedAt)}</span>
                      </span>
                      <span className="mt-0.5 flex items-center gap-2">
                        <span className={`truncate text-[12.5px] ${p.typing ? "font-medium text-accent" : c.unread ? "font-medium text-fg" : "text-muted"}`}>{p.text}</span>
                        {c.unread > 0 && (
                          <span
                            className={`ml-auto flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-[10.5px] font-bold ${c.muted ? "bg-hover text-muted" : "bubble-mine text-accent-fg"}`}
                          >
                            {c.unread > 99 ? "99+" : c.unread}
                          </span>
                        )}
                      </span>
                    </span>
                  </Link>
                );
              })
            )}
          </div>
        </aside>

        <section className={`min-w-0 min-h-0 flex-col ${open ? "flex" : "hidden md:flex"}`}>
          {open ? (
            <Thread key={open} id={open} onBack={() => router.push("/chat")} onChanged={() => void reload()} />
          ) : (
            <div className="chat-wall relative flex flex-1 flex-col items-center justify-center overflow-hidden p-8 text-center">
              <div className="chat-hero-glow pointer-events-none absolute inset-0" />
              {/* a little conversation, drawn with the app's own bubbles */}
              <div className="chat-float relative mb-6 w-[260px] space-y-2 text-left text-[13px]">
                <div className="bubble-theirs w-fit rounded-[18px] rounded-bl-md border border-line bg-panel px-3.5 py-2">Pushed the fix 🚀 can you review?</div>
                <div className="bubble-mine ml-auto w-fit rounded-[18px] rounded-br-md px-3.5 py-2 text-accent-fg">On it! Opening a code room</div>
                <div className="bubble-theirs flex w-fit items-center gap-1 rounded-full rounded-bl-md border border-line bg-panel px-3.5 py-2.5">
                  {[0, 1, 2].map((d) => (
                    <span key={d} className="typing-dot h-1.5 w-1.5 rounded-full bg-faint" style={{ animationDelay: `${d * 160}ms` }} />
                  ))}
                </div>
              </div>
              <h2 className="relative text-[20px] font-bold tracking-tight">Pick up where you left off</h2>
              <p className="relative mt-1.5 max-w-sm text-[13.5px] text-muted">Choose a chat on the left, or start a new conversation with the people you learn and build with.</p>
              <div className="relative mt-5 grid w-full max-w-md grid-cols-3 gap-2">
                {[
                  { icon: ZapIcon, label: "Real-time" },
                  { icon: CheckCheckIcon, label: "Read receipts" },
                  { icon: LockIcon, label: "Secret chats" },
                ].map((f) => (
                  <span key={f.label} className="flex flex-col items-center gap-1.5 rounded-2xl border border-line bg-panel px-2 py-3 text-[12px] font-medium shadow-sm">
                    <f.icon size={16} className="text-accent" />
                    {f.label}
                  </span>
                ))}
              </div>
              <button className="btn-primary relative mt-5 h-10 rounded-full px-5" onClick={() => setCreating(true)}>
                <PenSquareIcon size={15} /> New chat
              </button>
            </div>
          )}
        </section>
      </div>
      {creating && (
        <NewChatDialog
          onClose={() => setCreating(false)}
          onOpen={(id) => {
            setCreating(false);
            void reload();
            router.push(`/chat?c=${id}`);
          }}
        />
      )}
    </div>
  );
}

export default function ChatPage() {
  return (
    <Suspense>
      <ChatApp />
    </Suspense>
  );
}
