"use client";

import {
  ArrowUpIcon,
  CalendarPlusIcon,
  CheckIcon,
  HistoryIcon,
  LockIcon,
  MapIcon,
  MenuIcon,
  PlusIcon,
  SearchIcon,
  SendIcon,
  ShieldCheckIcon,
  SparklesIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Markdown } from "@/components/assistant/Markdown";
import { api } from "@/lib/api";
import { timeAgo } from "@/lib/dates";
import { useMe } from "@/lib/me";
import { createRoadmap, uid } from "@/lib/store";
import { toast } from "@/lib/ui";

type Settings = { readChats: boolean; readMeetings: boolean; readRooms: boolean; autoPlan: boolean };
type ThreadLite = { id: string; title: string; updatedAt: string };
type Action = {
  id: string;
  kind: "create_roadmap" | "send_message" | "schedule_meeting";
  title: string;
  summary: string;
  payload: Record<string, unknown>;
  status: "proposed" | "done" | "rejected" | "failed";
  result: string | null;
  createdAt: string;
  decidedAt: string | null;
  thread: string;
};
type Item = { type: "user"; text: string } | { type: "assistant"; text: string } | { type: "tool"; name: string } | { type: "action"; action: Action };
type Thread = { id: string; title: string; items: Item[]; updatedAt: string };

const TOOL_LABEL: Record<string, string> = {
  get_overview: "Looked at your progress",
  search_my_work: "Searched your work",
  get_item: "Opened an item",
  list_meetings: "Checked your meetings",
  get_meeting: "Read meeting notes",
  list_chats: "Checked your chats",
  read_chat: "Read a chat",
  list_code_rooms: "Checked your code rooms",
  read_code_room: "Read code",
  find_technologies: "Searched the library",
};

const SUGGESTIONS = [
  "What should I focus on this week?",
  "Make me a 4-week roadmap to learn Kubernetes",
  "Summarize my last meeting and its action items",
  "Review the code in my latest code room",
];

export default function AssistantPage() {
  return (
    <Suspense>
      <Assistant />
    </Suspense>
  );
}

function Assistant() {
  const me = useMe();
  const router = useRouter();
  const sp = useSearchParams();
  const threadId = sp.get("t");
  const [threads, setThreads] = useState<ThreadLite[] | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [configured, setConfigured] = useState(true);
  const [thread, setThread] = useState<Thread | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [panel, setPanel] = useState<"privacy" | "log" | null>(null);
  const [menu, setMenu] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  const loadList = useCallback(() => {
    api<{ threads: ThreadLite[]; settings: Settings; configured: boolean }>("/api/agent")
      .then((r) => {
        setThreads(r.threads);
        setSettings(r.settings);
        setConfigured(r.configured);
      })
      .catch(() => setThreads([]));
  }, []);
  useEffect(() => {
    if (me) loadList();
  }, [me, loadList]);

  useEffect(() => {
    if (thread?.id === threadId && threadId) return;
    setNotice(null);
    if (!threadId) return setThread(null);
    api<{ thread: Thread }>(`/api/agent/${threadId}`)
      .then((r) => setThread(r.thread))
      .catch(() => router.replace("/assistant"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [threadId]);

  useEffect(() => {
    // braces matter: newer browsers return a Promise from scroll methods, which an effect must not return
    end.current?.scrollIntoView({ block: "end" });
  }, [thread?.items.length, pending]);

  async function send(text: string) {
    if (!text.trim() || pending) return;
    setPending(text);
    setNotice(null);
    try {
      const r = await api<{ thread: Thread; notice: string | null }>("/api/agent", {
        body: { thread: thread?.id, message: text, tz: Intl.DateTimeFormat().resolvedOptions().timeZone },
      });
      setThread(r.thread);
      setNotice(r.notice);
      if (r.thread.id !== threadId) router.replace(`/assistant?t=${r.thread.id}`);
      loadList();
    } catch (e) {
      setPending(null);
      setNotice((e as Error).message);
      // the question is saved even when the answer failed: show it so it can be retried
      if (thread) api<{ thread: Thread }>(`/api/agent/${thread.id}`).then((r) => setThread(r.thread)).catch(() => {});
      else {
        const list = await api<{ threads: ThreadLite[] }>("/api/agent").catch(() => null);
        if (list) setThreads(list.threads);
        const created = list?.threads[0];
        if (created && created.title === text.trim().slice(0, 80)) {
          const t = await api<{ thread: Thread }>(`/api/agent/${created.id}`).catch(() => null);
          if (t) {
            setThread(t.thread);
            router.replace(`/assistant?t=${created.id}`);
          }
        }
      }
    } finally {
      setPending(null);
    }
  }

  const updateAction = (a: Action) =>
    setThread((t) => (t ? { ...t, items: t.items.map((i) => (i.type === "action" && i.action.id === a.id ? { ...i, action: a } : i)) } : t));

  if (!me) return null;

  return (
    <div className="px-3 pb-3 pt-4 lg:px-8">
      <div className="mx-auto grid h-[calc(100dvh-104px)] max-w-7xl overflow-hidden rounded-2xl border border-line bg-panel shadow-pop md:grid-cols-[270px_1fr]">
        {/* sidebar */}
        <aside className={`${menu ? "flex" : "hidden"} min-h-0 flex-col border-line max-md:absolute max-md:inset-x-3 max-md:bottom-3 max-md:top-[88px] max-md:z-30 max-md:rounded-2xl max-md:border max-md:bg-panel max-md:shadow-pop md:flex md:border-r`}>
          <div className="flex items-center gap-2 p-3">
            <button
              className="btn-primary h-9 flex-1"
              onClick={() => {
                setMenu(false);
                setThread(null);
                router.push("/assistant");
              }}
            >
              <PlusIcon size={15} /> New conversation
            </button>
            <button className="icon-btn md:hidden" onClick={() => setMenu(false)} aria-label="Close">
              <XIcon size={15} />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-2">
            {threads?.length === 0 && <p className="px-3 py-2 text-[12.5px] text-faint">Your conversations appear here.</p>}
            {threads?.map((t) => (
              <div key={t.id} className={`group flex items-center rounded-lg ${t.id === threadId ? "bg-hover" : "hover:bg-hover"}`}>
                <Link href={`/assistant?t=${t.id}`} onClick={() => setMenu(false)} className="min-w-0 flex-1 px-2.5 py-2">
                  <span className={`block truncate text-[13px] ${t.id === threadId ? "font-semibold" : ""}`}>{t.title}</span>
                  <span className="block text-[11px] text-faint">{timeAgo(t.updatedAt)}</span>
                </Link>
                <button
                  className="icon-btn mr-1 h-7 w-7 opacity-0 group-hover:opacity-100 focus:opacity-100"
                  aria-label="Delete conversation"
                  onClick={async () => {
                    if (!confirm("Delete this conversation?")) return;
                    await api(`/api/agent/${t.id}`, { method: "DELETE" }).catch(() => {});
                    if (t.id === threadId) router.push("/assistant");
                    loadList();
                  }}
                >
                  <Trash2Icon size={13} />
                </button>
              </div>
            ))}
          </div>
          <div className="flex gap-1 border-t border-line p-2">
            <button className={`btn h-8 flex-1 text-[12.5px] ${panel === "privacy" ? "bg-hover" : ""}`} onClick={() => setPanel(panel === "privacy" ? null : "privacy")}>
              <ShieldCheckIcon size={14} /> Privacy
            </button>
            <button className={`btn h-8 flex-1 text-[12.5px] ${panel === "log" ? "bg-hover" : ""}`} onClick={() => setPanel(panel === "log" ? null : "log")}>
              <HistoryIcon size={14} /> Activity
            </button>
          </div>
        </aside>

        {/* conversation */}
        <section className="relative flex min-h-0 min-w-0 flex-col">
          <div className="flex h-12 shrink-0 items-center gap-2 border-b border-line px-3">
            <button className="icon-btn md:hidden" onClick={() => setMenu(true)} aria-label="Conversations">
              <MenuIcon size={16} />
            </button>
            <SparklesIcon size={16} className="text-accent" />
            <h1 className="truncate text-[14.5px] font-semibold">{thread?.title ?? "Assistant"}</h1>
            <span className="ml-auto flex items-center gap-1 text-[11.5px] text-faint max-sm:hidden">
              <LockIcon size={11} /> Private to you · asks before acting
            </span>
          </div>

          {!configured && (
            <p className="border-b border-line bg-hover px-4 py-2 text-[12.5px] text-muted">
              The assistant isn&apos;t connected yet: the server needs an <code className="font-mono">ANTHROPIC_API_KEY</code>.
            </p>
          )}

          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-8">
            <div className="mx-auto max-w-3xl space-y-4">
              {!thread && !pending && (
                <div className="pt-[6vh] text-center">
                  <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-accent-soft text-accent">
                    <SparklesIcon size={26} />
                  </span>
                  <h2 className="mt-4 text-[20px] font-bold">Hi {me.name.split(" ")[0] || me.username}, how can I help?</h2>
                  <p className="mx-auto mt-1.5 max-w-md text-[13.5px] text-muted">
                    I know your projects, roadmaps and meetings, and I can draft roadmaps, messages and meetings for you. I always ask before doing anything.
                  </p>
                  <div className="mx-auto mt-6 grid max-w-xl gap-2 sm:grid-cols-2">
                    {SUGGESTIONS.map((s) => (
                      <button key={s} className="panel p-3 text-left text-[13px] transition-colors hover:border-line-strong" onClick={() => void send(s)}>
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {thread && <Items items={thread.items} onAction={updateAction} />}
              {pending && (
                <>
                  <UserBubble text={pending} />
                  <div className="flex items-center gap-2 text-[13px] text-muted">
                    <SparklesIcon size={15} className="text-accent" />
                    <span className="flex gap-1">
                      {[0, 1, 2].map((i) => (
                        <span key={i} className="typing-dot h-1.5 w-1.5 rounded-full bg-current" style={{ animationDelay: `${i * 0.15}s` }} />
                      ))}
                    </span>
                    Thinking…
                  </div>
                </>
              )}
              {notice && <p className="rounded-lg border border-line bg-hover px-3 py-2 text-[12.5px] text-muted">{notice}</p>}
              <div ref={end} />
            </div>
          </div>

          <Composer onSend={send} busy={Boolean(pending)} />

          {panel && (
            <div className="absolute inset-0 z-20 flex justify-end bg-overlay" onMouseDown={(e) => e.target === e.currentTarget && setPanel(null)}>
              <div className="flex h-full w-full max-w-[380px] flex-col border-l border-line bg-panel">
                <div className="flex h-12 shrink-0 items-center justify-between border-b border-line px-4">
                  <h2 className="text-[14px] font-semibold">{panel === "privacy" ? "What the assistant can see" : "Activity log"}</h2>
                  <button className="icon-btn" onClick={() => setPanel(null)} aria-label="Close">
                    <XIcon size={15} />
                  </button>
                </div>
                {panel === "privacy" && settings ? <PrivacyPanel settings={settings} onChange={setSettings} /> : <ActivityLog />}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function UserBubble({ text }: { text: string }) {
  return (
    <div className="flex justify-end">
      <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-accent px-3.5 py-2 text-[14px] text-accent-fg">{text}</p>
    </div>
  );
}

function Items({ items, onAction }: { items: Item[]; onAction: (a: Action) => void }) {
  const out: React.ReactNode[] = [];
  let tools: string[] = [];
  const flush = (k: number) => {
    if (!tools.length) return;
    const names = [...new Set(tools.map((t) => TOOL_LABEL[t] ?? "Looked something up"))];
    out.push(
      <div key={`t${k}`} className="flex flex-wrap gap-1.5">
        {names.map((n) => (
          <span key={n} className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5 text-[11.5px] text-muted">
            <SearchIcon size={10} /> {n}
          </span>
        ))}
      </div>,
    );
    tools = [];
  };
  items.forEach((it, k) => {
    if (it.type === "tool") return void tools.push(it.name);
    flush(k);
    if (it.type === "user") out.push(<UserBubble key={k} text={it.text} />);
    else if (it.type === "assistant")
      out.push(
        <div key={k} className="flex gap-2.5">
          <SparklesIcon size={16} className="mt-1 shrink-0 text-accent" />
          <div className="min-w-0 flex-1">
            <Markdown text={it.text} />
          </div>
        </div>,
      );
    else out.push(<ActionCard key={k} action={it.action} onChange={onAction} />);
  });
  flush(items.length);
  return <>{out}</>;
}

const KIND_ICON = { create_roadmap: MapIcon, send_message: SendIcon, schedule_meeting: CalendarPlusIcon };

/** An approval card. Approving runs the action in this browser, with your own permissions. */
function ActionCard({ action, onChange }: { action: Action; onChange: (a: Action) => void }) {
  const Icon = KIND_ICON[action.kind];
  const p = action.payload as {
    title?: string;
    description?: string;
    phases?: { title: string; items: string[] }[];
    conversation_id?: string;
    text?: string;
    scheduled_for?: string;
  };
  const [text, setText] = useState(p.text ?? "");
  const [busy, setBusy] = useState(false);

  async function decide(status: "done" | "rejected" | "failed", result = "") {
    const r = await api<{ action: Action }>(`/api/agent/actions/${action.id}`, { method: "PATCH", body: { status, result } });
    onChange(r.action);
  }

  async function approve() {
    setBusy(true);
    try {
      let result = "";
      if (action.kind === "create_roadmap") {
        const phases = (p.phases ?? []).map((ph) => ({ id: uid(), title: ph.title, items: ph.items }));
        const rm = createRoadmap({
          title: p.title ?? "Roadmap",
          description: p.description ?? "",
          phases: phases.map(({ id, title }) => ({ id, title })),
          items: phases.flatMap((ph) => ph.items.map((title) => ({ id: uid(), phaseId: ph.id, title, done: false }))),
        });
        result = `/roadmaps/${rm.id}`;
      } else if (action.kind === "send_message") {
        if (!text.trim()) throw new Error("The message is empty.");
        await api(`/api/chat/${p.conversation_id}/messages`, { body: { kind: "text", text } });
        result = `/chat?c=${p.conversation_id}`;
      } else {
        const r = await api<{ id: string }>("/api/meetings", { body: { conv: p.conversation_id, title: p.title, description: p.description, scheduledFor: p.scheduled_for } });
        result = `/meet/${r.id}`;
      }
      await decide("done", result);
      toast("Done");
    } catch (e) {
      toast((e as Error).message);
      await decide("failed", (e as Error).message).catch(() => {});
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ml-6 rounded-xl border border-line-strong bg-panel p-3.5">
      <div className="flex items-start gap-2.5">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent">
          <Icon size={15} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13.5px] font-semibold">{action.title}</p>
          {action.summary && <p className="mt-0.5 text-[12.5px] text-muted">{action.summary}</p>}
        </div>
        <StatusPill status={action.status} />
      </div>

      {action.kind === "create_roadmap" && p.phases && (
        <div className="mt-3 space-y-2 rounded-lg bg-panel-2 p-3 text-[12.5px]">
          <p className="font-semibold">{p.title}</p>
          {p.phases.map((ph, i) => (
            <div key={i}>
              <p className="font-medium text-muted">{ph.title}</p>
              <ul className="list-disc pl-5">
                {ph.items.map((t, j) => (
                  <li key={j}>{t}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
      {action.kind === "send_message" &&
        (action.status === "proposed" ? (
          <textarea className="input mt-3 w-full resize-y py-2 text-[13px]" rows={3} value={text} onChange={(e) => setText(e.target.value)} aria-label="Message to send" />
        ) : (
          <p className="mt-3 whitespace-pre-wrap rounded-lg bg-panel-2 p-3 text-[13px]">{p.text}</p>
        ))}
      {action.kind === "schedule_meeting" && p.scheduled_for && (
        <p className="mt-3 rounded-lg bg-panel-2 p-3 text-[12.5px]">
          <b>{p.title}</b> · {new Date(p.scheduled_for).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
          {p.description && <span className="mt-1 block text-muted">{p.description}</span>}
        </p>
      )}

      {action.status === "proposed" ? (
        <div className="mt-3 flex justify-end gap-2">
          <button className="btn h-8 text-[12.5px]" disabled={busy} onClick={() => void decide("rejected").catch((e: Error) => toast(e.message))}>
            Decline
          </button>
          <button className="btn-primary h-8 text-[12.5px]" disabled={busy} onClick={() => void approve()}>
            <CheckIcon size={14} /> {busy ? "Working…" : action.kind === "send_message" ? "Approve and send" : "Approve"}
          </button>
        </div>
      ) : action.status === "done" && action.result?.startsWith("/") ? (
        <Link href={action.result} className="mt-2 inline-block text-[12.5px] font-medium text-accent underline">
          Open
        </Link>
      ) : action.status === "failed" && action.result ? (
        <p className="mt-2 text-[12px] text-err">{action.result}</p>
      ) : null}
    </div>
  );
}

function StatusPill({ status }: { status: Action["status"] }) {
  const map = { proposed: ["Needs approval", "text-warn"], done: ["Done", "text-ok"], rejected: ["Declined", "text-muted"], failed: ["Failed", "text-err"] } as const;
  const [label, cls] = map[status];
  return <span className={`shrink-0 rounded-full border border-line px-2 py-0.5 text-[11px] font-medium ${cls}`}>{label}</span>;
}

function Composer({ onSend, busy }: { onSend: (t: string) => Promise<void>; busy: boolean }) {
  const [text, setText] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [text]);
  const submit = () => {
    if (!text.trim() || busy) return;
    const t = text;
    setText("");
    void onSend(t);
  };
  return (
    <div className="shrink-0 border-t border-line p-3">
      <div className="mx-auto flex max-w-3xl items-end gap-2 rounded-2xl border border-line-strong bg-panel px-3 py-2 focus-within:border-accent">
        <textarea
          ref={ref}
          rows={1}
          className="max-h-[200px] min-h-[24px] flex-1 resize-none bg-transparent py-1 text-[14px] outline-none placeholder:text-faint"
          placeholder="Ask your assistant…"
          value={text}
          maxLength={8000}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
        />
        <button className="btn-primary h-8 w-8 shrink-0 justify-center rounded-full p-0" disabled={busy || !text.trim()} onClick={submit} aria-label="Send">
          <ArrowUpIcon size={16} />
        </button>
      </div>
      <p className="mx-auto mt-1.5 max-w-3xl text-center text-[11px] text-faint">AI can make mistakes. Check important details. It never reads secret chats.</p>
    </div>
  );
}

function PrivacyPanel({ settings, onChange }: { settings: Settings; onChange: (s: Settings) => void }) {
  const rows: { key: keyof Settings; label: string; hint: string }[] = [
    { key: "readMeetings", label: "Meetings", hint: "Details, AI notes and captions people chose to share." },
    { key: "readRooms", label: "Code rooms", hint: "Files in rooms you can open, to explain or review code." },
    { key: "readChats", label: "Chats and channels", hint: "Regular messages, to summarize or draft replies. Off by default." },
    {
      key: "autoPlan",
      label: "Plan my schedule from meeting recordings",
      hint: "When you stop recording a meeting (or leave while recording), your agent builds your schedule from it. It's saved only when you approve it.",
    },
  ];
  async function set(key: keyof Settings, value: boolean) {
    const prev = settings;
    onChange({ ...settings, [key]: value });
    try {
      const r = await api<{ settings: Settings }>("/api/agent/settings", { method: "PATCH", body: { [key]: value } });
      onChange(r.settings);
    } catch (e) {
      onChange(prev);
      toast((e as Error).message);
    }
  }
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-4">
      <p className="text-[12.5px] text-muted">Your assistant always sees your own projects, topics, notes, roadmaps and workflows. Choose what else it may read:</p>
      <div className="mt-3 space-y-2">
        {rows.map((r) => (
          <label key={r.key} className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-3">
            <input type="checkbox" className="mt-0.5" checked={settings[r.key]} onChange={(e) => void set(r.key, e.target.checked)} />
            <span>
              <span className="block text-[13px] font-semibold">{r.label}</span>
              <span className="block text-[12px] text-muted">{r.hint}</span>
            </span>
          </label>
        ))}
      </div>
      <div className="mt-4 space-y-2 rounded-xl bg-panel-2 p-3 text-[12px] text-muted">
        <p className="flex gap-2">
          <LockIcon size={13} className="mt-0.5 shrink-0" /> Secret chats are end-to-end encrypted. Nobody but the people in them can read them, including the assistant and Quant&apos;s servers.
        </p>
        <p className="flex gap-2">
          <CheckIcon size={13} className="mt-0.5 shrink-0" /> It can&apos;t change anything on its own: roadmaps, messages and meetings it suggests need your approval, and every proposal is in the Activity log.
        </p>
      </div>
    </div>
  );
}

function ActivityLog() {
  const [rows, setRows] = useState<Action[] | null>(null);
  useEffect(() => {
    api<{ actions: Action[] }>("/api/agent/actions")
      .then((r) => setRows(r.actions))
      .catch(() => setRows([]));
  }, []);
  if (!rows) return <div className="m-4 h-20 animate-pulse rounded-xl bg-hover" />;
  if (!rows.length) return <p className="p-4 text-[12.5px] text-muted">Nothing yet. Everything the assistant proposes, and what you decided, is listed here.</p>;
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-2">
      {rows.map((a) => {
        const Icon = KIND_ICON[a.kind];
        return (
          <Link key={a.id} href={a.thread.startsWith("meeting:") ? `/meet/${a.thread.slice(8)}` : `/assistant?t=${a.thread}`} className="flex gap-2.5 rounded-lg p-2.5 hover:bg-hover">
            <Icon size={14} className="mt-0.5 shrink-0 text-muted" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-medium">{a.title}</span>
              <span className="block text-[11.5px] text-faint">
                Proposed {timeAgo(a.createdAt)}
                {a.decidedAt ? ` · decided ${timeAgo(a.decidedAt)}` : ""}
              </span>
            </span>
            <StatusPill status={a.status} />
          </Link>
        );
      })}
    </div>
  );
}
