"use client";

import {
  BellIcon,
  BellOffIcon,
  CheckIcon,
  CrownIcon,
  LockIcon,
  LogOutIcon,
  PencilIcon,
  SearchIcon,
  ShieldIcon,
  UserMinusIcon,
  UserPlusIcon,
  UsersIcon,
  XIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Avatar, type Person } from "@/components/social";
import { api } from "@/lib/api";
import { presence, type ChatMember, type Conversation } from "@/lib/chat";
import { adoptThisDevice, ensureKeys, safetyCode } from "@/lib/e2ee";
import { toast } from "@/lib/ui";

const HUES = [262, 200, 150, 25, 330, 280, 180, 45];

/** Person photo with an online dot, or a coloured group badge. */
export function ChatAvatar({ conv, size = 42 }: { conv: Pick<Conversation, "type" | "name" | "other" | "id">; size?: number }) {
  if (conv.type === "dm" && conv.other) {
    return (
      <span className="relative shrink-0">
        <Avatar user={conv.other} size={size} />
        {conv.other.online && (
          <span
            className="absolute bottom-0 right-0 rounded-full bg-ok ring-2 ring-panel"
            style={{ width: Math.max(9, size * 0.26), height: Math.max(9, size * 0.26) }}
            title="Online"
          />
        )}
      </span>
    );
  }
  const hue = HUES[[...conv.id].reduce((a, c) => a + c.charCodeAt(0), 0) % HUES.length];
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-2xl font-bold"
      style={{ width: size, height: size, fontSize: size * 0.36, background: `hsl(${hue} 70% 92%)`, color: `hsl(${hue} 55% 35%)` }}
    >
      {conv.type === "channel" ? (
        "#"
      ) : conv.type === "group" ? (
        conv.name
          .split(/\s+/)
          .map((w) => w[0])
          .join("")
          .slice(0, 2)
          .toUpperCase() || <UsersIcon size={size * 0.45} />
      ) : (
        "?"
      )}
    </span>
  );
}

/* ------------------------------------------------------------------ */

/** Search your connections; single pick (direct chat) or multi-select (groups). */
function ContactList({ selected, onToggle, exclude = [], multi }: { selected: string[]; onToggle: (p: Person) => void; exclude?: string[]; multi: boolean }) {
  const [q, setQ] = useState("");
  const [people, setPeople] = useState<Person[] | null>(null);
  useEffect(() => {
    const t = setTimeout(
      () => api<{ users: Person[] }>(`/api/chat/contacts?q=${encodeURIComponent(q)}`).then((r) => setPeople(r.users), () => setPeople([])),
      q ? 200 : 0,
    );
    return () => clearTimeout(t);
  }, [q]);
  const list = people?.filter((p) => !exclude.includes(p.id));
  return (
    <>
      <div className="flex items-center gap-2 border-b border-line px-4">
        <SearchIcon size={16} className="text-faint" />
        <input autoFocus className="h-11 flex-1 bg-transparent text-[14px] outline-none" placeholder="Search your connections…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="max-h-[46vh] min-h-40 overflow-y-auto p-2">
        {list === undefined ? (
          <p className="p-4 text-center text-[13px] text-muted">Loading…</p>
        ) : list.length === 0 ? (
          <div className="p-5 text-center text-[13px] text-muted">
            {q ? "No connections match." : "You can chat with people you follow or who follow you."}
            {!q && (
              <Link href="/people" className="mt-2 block font-semibold text-accent hover:underline">
                Find people →
              </Link>
            )}
          </div>
        ) : (
          list.map((p) => {
            const on = selected.includes(p.id);
            return (
              <button key={p.id} className={`flex w-full items-center gap-3 rounded-xl p-2 text-left ${on ? "bg-accent-soft" : "hover:bg-hover"}`} onClick={() => onToggle(p)}>
                <Avatar user={p} size={36} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-semibold">{p.name}</span>
                  <span className="block truncate text-[12px] text-muted">@{p.username}</span>
                </span>
                {multi && (
                  <span className={`flex h-5 w-5 items-center justify-center rounded-md border ${on ? "border-accent bg-accent text-accent-fg" : "border-line-strong"}`}>
                    {on && <CheckIcon size={13} />}
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>
    </>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center bg-overlay p-4 pt-[10vh]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="menu-enter w-full max-w-md overflow-hidden rounded-2xl border border-line-strong bg-panel shadow-pop" role="dialog" aria-label={title}>
        <div className="flex h-12 items-center justify-between border-b border-line px-4">
          <h2 className="text-[14.5px] font-semibold">{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <XIcon size={15} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** New direct chat or new group. */
export function NewChatDialog({ onClose, onOpen }: { onClose: () => void; onOpen: (id: string) => void }) {
  const [mode, setMode] = useState<"dm" | "group">("dm");
  const [picked, setPicked] = useState<Person[]>([]);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  async function start(body: Record<string, unknown>) {
    setBusy(true);
    try {
      const r = await api<{ id: string }>("/api/chat", { body });
      onOpen(r.id);
    } catch (e) {
      toast((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <Modal title="New chat" onClose={onClose}>
      <div className="flex gap-1 border-b border-line p-2">
        {(["dm", "group"] as const).map((m) => (
          <button key={m} className={`h-8 flex-1 rounded-lg text-[13px] font-medium ${mode === m ? "bg-accent text-accent-fg" : "hover:bg-hover"}`} onClick={() => setMode(m)}>
            {m === "dm" ? "Direct message" : "New group"}
          </button>
        ))}
      </div>
      {mode === "group" && (
        <div className="space-y-2 border-b border-line p-3">
          <input className="input h-10 w-full" placeholder="Group name (e.g. DevOps study group)" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
          {picked.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {picked.map((p) => (
                <button key={p.id} className="badge gap-1" onClick={() => setPicked((x) => x.filter((y) => y.id !== p.id))}>
                  {p.name} <XIcon size={11} />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <ContactList
        multi={mode === "group"}
        selected={picked.map((p) => p.id)}
        onToggle={(p) => {
          if (mode === "dm") return void (busy || start({ type: "dm", userId: p.id }));
          setPicked((x) => (x.some((y) => y.id === p.id) ? x.filter((y) => y.id !== p.id) : [...x, p]));
        }}
      />
      {mode === "group" && (
        <div className="flex items-center justify-between border-t border-line p-3">
          <span className="text-[12px] text-muted">{picked.length} selected</span>
          <button
            className="btn-primary h-9"
            disabled={busy || !name.trim() || !picked.length}
            onClick={() => start({ type: "group", name: name.trim(), userIds: picked.map((p) => p.id) })}
          >
            Create group
          </button>
        </div>
      )}
    </Modal>
  );
}

/* ------------------------------------------------------------------ */

const ROLE_LABEL = { owner: "Owner", admin: "Admin", member: "" } as const;

/** Side panel: who's in the chat, group settings, mute, leave. */
export function InfoPanel({ conv, me, onClose, onChanged, onLeft }: { conv: Conversation; me: string; onClose: () => void; onChanged: () => void; onLeft: () => void }) {
  const [adding, setAdding] = useState(false);
  const [editName, setEditName] = useState(false);
  const [name, setName] = useState(conv.name);
  const [desc, setDesc] = useState(conv.description);
  const isAdmin = conv.myRole === "owner" || conv.myRole === "admin";

  async function call(path: string, method: string, body: unknown, ok?: string) {
    try {
      await api(path, { method, body });
      if (ok) toast(ok);
      onChanged();
      return true;
    } catch (e) {
      toast((e as Error).message);
      return false;
    }
  }

  const sorted = [...conv.members].sort((a, b) => "oam".indexOf(a.role[0]) - "oam".indexOf(b.role[0]) || a.user.name.localeCompare(b.user.name));

  return (
    <aside className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-panel lg:static lg:z-auto lg:w-[300px] lg:shrink-0 lg:border-l lg:border-line">
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-line px-4">
        <h2 className="text-[14px] font-semibold">{conv.type === "group" ? "Group info" : "Chat info"}</h2>
        <button className="icon-btn" onClick={onClose} aria-label="Close info">
          <XIcon size={15} />
        </button>
      </div>

      <div className="flex flex-col items-center border-b border-line px-4 py-5 text-center">
        <ChatAvatar conv={conv} size={72} />
        {editName ? (
          <div className="mt-3 w-full space-y-2">
            <input className="input h-9 w-full" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
            <textarea className="input w-full resize-none py-2 text-[13px]" rows={2} placeholder="Description (optional)" value={desc} maxLength={300} onChange={(e) => setDesc(e.target.value)} />
            <div className="flex justify-end gap-2">
              <button className="btn h-8 text-[12.5px]" onClick={() => setEditName(false)}>
                Cancel
              </button>
              <button
                className="btn-primary h-8 text-[12.5px]"
                onClick={async () => (await call(`/api/chat/${conv.id}`, "PATCH", { name, description: desc })) && setEditName(false)}
              >
                Save
              </button>
            </div>
          </div>
        ) : (
          <>
            <p className="mt-3 flex items-center gap-1.5 text-[16px] font-semibold">
              {conv.name}
              {conv.type === "group" && isAdmin && (
                <button className="icon-btn h-7 w-7" onClick={() => setEditName(true)} aria-label="Edit group">
                  <PencilIcon size={13} />
                </button>
              )}
            </p>
            {conv.type === "dm" && conv.other ? (
              <>
                <p className="text-[12.5px] text-muted">
                  @{conv.other.username} · {presence(conv.other)}
                </p>
                <Link href={`/u/${conv.other.username}`} className="btn mt-3 h-8 text-[12.5px]">
                  View profile
                </Link>
              </>
            ) : (
              <p className="mt-1 text-[12.5px] text-muted">{conv.description || `${conv.members.length} members`}</p>
            )}
          </>
        )}
      </div>

      <div className="border-b border-line p-2">
        <button className="flex h-10 w-full items-center gap-3 rounded-lg px-3 text-[13.5px] hover:bg-hover" onClick={() => call(`/api/chat/${conv.id}`, "PATCH", { muted: !conv.muted }, conv.muted ? "Unmuted" : "Muted")}>
          {conv.muted ? <BellIcon size={16} /> : <BellOffIcon size={16} />}
          {conv.muted ? "Unmute notifications" : "Mute notifications"}
        </button>
      </div>

      {conv.type === "dm" && conv.other && <SecretSection conv={conv} me={me} />}

      {conv.type === "group" && (
        <div className="p-2">
          <div className="flex items-center justify-between px-3 py-2">
            <span className="text-[12px] font-semibold uppercase tracking-wide text-muted">{conv.members.length} members</span>
            {isAdmin && (
              <button className="flex items-center gap-1 text-[12.5px] font-semibold text-accent hover:underline" onClick={() => setAdding(true)}>
                <UserPlusIcon size={14} /> Add
              </button>
            )}
          </div>
          {sorted.map((m) => (
            <MemberRow key={m.user.id} m={m} conv={conv} me={me} onCall={call} />
          ))}
          <button
            className="mt-2 flex h-10 w-full items-center gap-3 rounded-lg px-3 text-[13.5px] text-err hover:bg-hover"
            onClick={async () => {
              if (confirm(`Leave “${conv.name}”?`) && (await call(`/api/chat/${conv.id}`, "DELETE", {}, "You left the group"))) onLeft();
            }}
          >
            <LogOutIcon size={16} /> Leave group
          </button>
        </div>
      )}

      {adding && (
        <AddMembers
          exclude={conv.members.map((m) => m.user.id)}
          onClose={() => setAdding(false)}
          onAdd={async (ids) => (await call(`/api/chat/${conv.id}/members`, "POST", { userIds: ids }, "Added to the group")) && setAdding(false)}
        />
      )}
    </aside>
  );
}

function MemberRow({ m, conv, me, onCall }: { m: ChatMember; conv: Conversation; me: string; onCall: (p: string, method: string, body: unknown, ok?: string) => Promise<boolean> }) {
  const [menu, setMenu] = useState(false);
  const self = m.user.id === me;
  const canRemove = !self && (conv.myRole === "owner" ? m.role !== "owner" : conv.myRole === "admin" && m.role === "member");
  const canRole = !self && conv.myRole === "owner";
  return (
    <div className="relative flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-hover">
      <span className="relative">
        <Avatar user={m.user} size={32} />
        {m.user.online && <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-ok ring-2 ring-panel" />}
      </span>
      <Link href={`/u/${m.user.username}`} className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-medium">
          {m.user.name}
          {self && <span className="text-muted"> (you)</span>}
        </span>
        <span className="block truncate text-[11.5px] text-muted">{m.hidden ? "Blocked" : presence(m.user)}</span>
      </Link>
      {m.role !== "member" && (
        <span className="badge gap-1 text-[10.5px]">
          {m.role === "owner" ? <CrownIcon size={10} /> : <ShieldIcon size={10} />}
          {ROLE_LABEL[m.role]}
        </span>
      )}
      {(canRemove || canRole) && (
        <button className="icon-btn h-7 w-7" onClick={() => setMenu((v) => !v)} aria-label="Member options">
          ⋯
        </button>
      )}
      {menu && (
        <div className="menu-enter absolute right-2 top-full z-10 w-48 rounded-xl border border-line-strong bg-panel p-1 shadow-pop" onMouseLeave={() => setMenu(false)}>
          {canRole && (
            <button
              className="flex h-9 w-full items-center gap-2 rounded-lg px-2.5 text-[13px] hover:bg-hover"
              onClick={() => (setMenu(false), onCall(`/api/chat/${conv.id}/members`, "PATCH", { userId: m.user.id, role: m.role === "admin" ? "member" : "admin" }))}
            >
              <ShieldIcon size={14} /> {m.role === "admin" ? "Remove admin" : "Make admin"}
            </button>
          )}
          {canRemove && (
            <button
              className="flex h-9 w-full items-center gap-2 rounded-lg px-2.5 text-[13px] text-err hover:bg-hover"
              onClick={() => {
                setMenu(false);
                if (confirm(`Remove ${m.user.name} from the group?`)) void onCall(`/api/chat/${conv.id}/members`, "DELETE", { userId: m.user.id });
              }}
            >
              <UserMinusIcon size={14} /> Remove from group
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function AddMembers({ exclude, onClose, onAdd }: { exclude: string[]; onClose: () => void; onAdd: (ids: string[]) => void }) {
  const [picked, setPicked] = useState<string[]>([]);
  return (
    <Modal title="Add people" onClose={onClose}>
      <ContactList multi exclude={exclude} selected={picked} onToggle={(p) => setPicked((x) => (x.includes(p.id) ? x.filter((y) => y !== p.id) : [...x, p.id]))} />
      <div className="flex items-center justify-between border-t border-line p-3">
        <span className="text-[12px] text-muted">{picked.length} selected</span>
        <button className="btn-primary h-9" disabled={!picked.length} onClick={() => onAdd(picked)}>
          Add to group
        </button>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */

/** In a DM: start a secret (end-to-end encrypted) chat; in a secret chat: the safety code. */
function SecretSection({ conv, me }: { conv: Conversation; me: string }) {
  const router = useRouter();
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const other = conv.other!;

  useEffect(() => {
    if (!conv.e2ee) return;
    Promise.all([api<{ pub: string | null }>("/api/e2ee/key"), api<{ pub: string | null }>(`/api/e2ee/key?user=${other.id}`)])
      .then(([a, b]) => (a.pub && b.pub ? safetyCode(a.pub, b.pub).then(setCode) : setCode(null)))
      .catch(() => setCode(null));
  }, [conv.e2ee, other.id]);

  if (conv.e2ee) {
    return (
      <div className="border-b border-line p-4">
        <p className="flex items-center gap-1.5 text-[13px] font-semibold">
          <LockIcon size={14} className="text-ok" /> End-to-end encrypted
        </p>
        <p className="mt-1 text-[12px] text-muted">
          Messages are locked on your device and only {other.name.split(" ")[0]}&apos;s device can open them. Quant&apos;s servers and the AI assistant only ever see scrambled data.
        </p>
        {code && (
          <>
            <p className="mt-3 text-[11.5px] font-semibold uppercase tracking-wide text-faint">Safety code</p>
            <p className="mt-1 font-mono text-[14px] tracking-wider">{code}</p>
            <p className="mt-1 text-[11.5px] text-muted">Compare it with {other.name.split(" ")[0]} in person or on a call. If it matches, nobody is in between.</p>
          </>
        )}
        <p className="mt-3 text-[11.5px] text-muted">Keys stay in this browser. On a new device, older secret messages can&apos;t be opened.</p>
      </div>
    );
  }

  return (
    <div className="border-b border-line p-2">
      <button
        className="flex h-10 w-full items-center gap-3 rounded-lg px-3 text-[13.5px] hover:bg-hover disabled:opacity-60"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            const s = await ensureKeys(me);
            if (s === "unsupported") throw new Error("This browser can't do end-to-end encryption.");
            if (s === "other-device") {
              if (!confirm("Secret chats are set up on another device. Use this device instead? The other device won't be able to read new secret messages.")) return;
              await adoptThisDevice(me);
            }
            const r = await api<{ id: string }>("/api/chat", { body: { userId: other.id, secret: true } });
            router.push(`/chat?c=${r.id}`);
          } catch (e) {
            toast((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <LockIcon size={16} /> {busy ? "Setting up…" : "Start secret chat"}
      </button>
    </div>
  );
}
