"use client";

import {
  ArrowLeftIcon,
  BanIcon,
  DatabaseIcon,
  FileIcon,
  FolderIcon,
  LayoutDashboardIcon,
  MapIcon,
  MessageSquareIcon,
  RefreshCwIcon,
  SearchIcon,
  ShieldIcon,
  Trash2Icon,
  UndoIcon,
  UsersIcon,
  WorkflowIcon,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { LogoMark } from "@/components/Logo";
import { Avatar } from "@/components/social";
import { api, formatBytes } from "@/lib/api";
import { timeAgo } from "@/lib/dates";
import { toast } from "@/lib/ui";

type View = "overview" | "users" | "content";
type Overview = {
  counts: Record<"users" | "active7" | "banned" | "entries" | "workflows" | "roadmaps" | "contributions" | "notes" | "follows" | "pending" | "blocks", number>;
  uploads: { purpose: string; count: number; bytes: number }[];
  signups: { date: string; count: number }[];
  topUsers: { _id: string; count: number; username: string; name: string }[];
  kinds: { kind: string; count: number }[];
};
type AdminUser = {
  id: string;
  email: string;
  username: string;
  name: string;
  image: string;
  role: string;
  banned: boolean;
  providers: string[];
  privacy: { profile: string };
  createdAt: string;
  lastLoginAt: string;
  entries: number;
  contributions: number;
};

const NAV: { id: View; label: string; icon: typeof UsersIcon }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboardIcon },
  { id: "users", label: "Users", icon: UsersIcon },
  { id: "content", label: "All data", icon: DatabaseIcon },
];

export function AdminApp({ admin }: { admin: { name: string; email: string; image: string; username: string } }) {
  const [view, setView] = useState<View>("overview");
  return (
    <div className="grid min-h-dvh bg-bg md:grid-cols-[240px_1fr]">
      <aside className="flex flex-col border-line bg-panel md:border-r">
        <div className="flex h-16 items-center gap-2.5 border-b border-line px-5">
          <LogoMark size={26} />
          <span className="font-semibold">quant</span>
          <span className="ml-1 flex items-center gap-1 rounded-md bg-accent px-1.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-accent-fg">
            <ShieldIcon size={10} /> Admin
          </span>
        </div>
        <nav className="flex gap-1 overflow-x-auto p-3 md:flex-col">
          {NAV.map((n) => (
            <button
              key={n.id}
              onClick={() => setView(n.id)}
              className={`flex h-10 shrink-0 items-center gap-2.5 rounded-xl px-3 text-[13.5px] font-medium transition-colors ${
                view === n.id ? "bg-accent text-accent-fg" : "text-muted hover:bg-hover hover:text-fg"
              }`}
            >
              <n.icon size={16} /> {n.label}
            </button>
          ))}
        </nav>
        <div className="mt-auto hidden border-t border-line p-3 md:block">
          <div className="flex items-center gap-2.5 rounded-xl p-2">
            <Avatar user={admin} size={32} />
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-semibold">{admin.name}</span>
              <span className="block truncate text-[11.5px] text-muted">{admin.email}</span>
            </span>
          </div>
          <Link href="/" className="mt-1 flex h-9 items-center gap-2 rounded-lg px-2 text-[13px] text-muted hover:bg-hover hover:text-fg">
            <ArrowLeftIcon size={14} /> Back to app
          </Link>
        </div>
      </aside>
      <main className="min-w-0 p-5 md:p-8">
        {view === "overview" ? <OverviewView /> : view === "users" ? <UsersView /> : <ContentView />}
      </main>
    </div>
  );
}

/* ---------------------------------------------------------------- */

function OverviewView() {
  const [o, setO] = useState<Overview | null>(null);
  const load = useCallback(() => {
    api<Overview>("/api/admin/overview").then(setO, (e) => toast(e.message));
  }, []);
  useEffect(load, [load]);

  if (!o) return <div className="grid gap-4 sm:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="panel h-24 animate-pulse" />)}</div>;
  const c = o.counts;
  const bytes = o.uploads.reduce((a, u) => a + u.bytes, 0);
  // always 30 slots (oldest → today), so a single busy day doesn't fill the whole chart
  const byDay = new Map(o.signups.map((s) => [s.date, s.count]));
  const days = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(Date.now() - (29 - i) * 864e5).toISOString().slice(0, 10);
    return { date: d, count: byDay.get(d) ?? 0 };
  });
  const maxSignup = Math.max(1, ...days.map((s) => s.count));
  const tiles = [
    { label: "Users", value: c.users, sub: `${c.active7} active this week`, icon: UsersIcon },
    { label: "Projects & topics", value: c.entries, sub: o.kinds.map((k) => `${k.count} ${k.kind}`).join(" · ") || "—", icon: FolderIcon },
    { label: "Workflows", value: c.workflows, sub: `${c.roadmaps} roadmaps`, icon: WorkflowIcon },
    { label: "Contributions", value: c.contributions, sub: "all time", icon: MapIcon },
    { label: "Notes sent", value: c.notes, sub: "between users", icon: MessageSquareIcon },
    { label: "Connections", value: c.follows, sub: `${c.pending} pending · ${c.blocks} blocks`, icon: UsersIcon },
    { label: "Blob storage", value: formatBytes(bytes), sub: o.uploads.map((u) => `${u.count} ${u.purpose}`).join(" · ") || "no files", icon: FileIcon },
    { label: "Suspended", value: c.banned, sub: "accounts", icon: BanIcon },
  ];

  return (
    <>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight">Overview</h1>
          <p className="text-[13.5px] text-muted">Everything happening on Quant.</p>
        </div>
        <button className="btn h-9" onClick={load}>
          <RefreshCwIcon size={14} /> Refresh
        </button>
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="panel p-4">
            <div className="flex items-center justify-between text-[12.5px] font-medium text-muted">
              {t.label}
              <t.icon size={15} className="text-accent" />
            </div>
            <div className="mt-2 text-[28px] font-bold leading-none tracking-tight">{t.value}</div>
            <div className="mt-1.5 truncate text-[12px] text-muted">{t.sub}</div>
          </div>
        ))}
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <div className="panel p-5">
          <h2 className="section-title">
            New sign-ups · last 30 days <span className="font-normal text-muted">({days.reduce((a, d) => a + d.count, 0)})</span>
          </h2>
          <div className="mt-5 flex h-40 items-end gap-1">
            {days.map((s) => (
              <div key={s.date} className="group relative flex-1" title={`${s.date}: ${s.count} sign-up${s.count === 1 ? "" : "s"}`}>
                <div
                  className={`rounded-t-[3px] transition-opacity group-hover:opacity-80 ${s.count ? "bg-accent" : "bg-line"}`}
                  style={{ height: s.count ? `${(s.count / maxSignup) * 150}px` : 3 }}
                />
              </div>
            ))}
          </div>
        </div>
        <div className="panel p-5">
          <h2 className="section-title">Most active builders</h2>
          <div className="mt-3 flex flex-col">
            {o.topUsers.length === 0 && <p className="text-[13px] text-muted">No projects yet.</p>}
            {o.topUsers.map((u, i) => (
              <Link key={u._id} href={`/u/${u.username}`} className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-hover">
                <span className="w-4 font-mono text-[12px] text-faint">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium">{u.name}</span>
                <span className="text-[12.5px] text-muted">{u.count} items</span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

/* ---------------------------------------------------------------- */

function UsersView() {
  const [q, setQ] = useState("");
  const [data, setData] = useState<{ users: AdminUser[]; total: number } | null>(null);

  const load = useCallback(() => {
    api<{ users: AdminUser[]; total: number }>(`/api/admin/users?q=${encodeURIComponent(q)}`).then(setData, (e) => toast(e.message));
  }, [q]);
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  async function setBanned(u: AdminUser, banned: boolean) {
    if (banned && !confirm(`Suspend ${u.email}? They'll be signed out and can't sign in until restored.`)) return;
    try {
      await api("/api/admin/users", { method: "PATCH", body: { userId: u.id, banned } });
      toast(banned ? "User suspended" : "User restored");
      load();
    } catch (e) {
      toast((e as Error).message);
    }
  }
  async function remove(u: AdminUser) {
    if (prompt(`Permanently delete ${u.email} and ALL their data? Type their username (${u.username}) to confirm.`) !== u.username) return;
    try {
      await api("/api/admin/users", { method: "DELETE", body: { userId: u.id } });
      toast("User deleted");
      load();
    } catch (e) {
      toast((e as Error).message);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight">Users</h1>
          <p className="text-[13.5px] text-muted">{data ? `${data.total} accounts` : "Loading…"}</p>
        </div>
        <div className="relative w-72">
          <SearchIcon size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
          <input className="input h-10 pl-9" placeholder="Search email, name, username…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      <div className="panel mt-5 overflow-x-auto">
        <table className="w-full min-w-[860px] text-left text-[13px]">
          <thead className="border-b border-line bg-panel-2 text-[11.5px] uppercase tracking-wider text-muted">
            <tr>
              <th className="px-4 py-3 font-medium">User</th>
              <th className="px-4 py-3 font-medium">Email</th>
              <th className="px-4 py-3 font-medium">Sign-in</th>
              <th className="px-4 py-3 font-medium">Items</th>
              <th className="px-4 py-3 font-medium">Joined</th>
              <th className="px-4 py-3 font-medium">Last seen</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {data?.users.map((u) => (
              <tr key={u.id} className={u.banned ? "opacity-60" : ""}>
                <td className="px-4 py-3">
                  <Link href={`/u/${u.username}`} className="flex items-center gap-2.5 hover:underline">
                    <Avatar user={u} size={30} />
                    <span>
                      <span className="block font-semibold">{u.name}</span>
                      <span className="block text-[11.5px] text-muted">@{u.username}</span>
                    </span>
                  </Link>
                </td>
                <td className="px-4 py-3">{u.email}</td>
                <td className="px-4 py-3 capitalize text-muted">{u.providers.join(", ")}</td>
                <td className="px-4 py-3 text-muted">
                  {u.entries} · {u.contributions} contrib.
                </td>
                <td className="px-4 py-3 text-muted">{new Date(u.createdAt).toLocaleDateString()}</td>
                <td className="px-4 py-3 text-muted">{timeAgo(u.lastLoginAt)}</td>
                <td className="px-4 py-3">
                  {u.role === "admin" ? (
                    <span className="badge text-accent">Admin</span>
                  ) : u.banned ? (
                    <span className="badge text-err">Suspended</span>
                  ) : (
                    <span className="badge text-ok">Active</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  {u.role !== "admin" && (
                    <div className="flex justify-end gap-1">
                      <button className="icon-btn" title={u.banned ? "Restore" : "Suspend"} onClick={() => setBanned(u, !u.banned)}>
                        {u.banned ? <UndoIcon size={15} /> : <BanIcon size={15} />}
                      </button>
                      <button className="icon-btn hover:text-err" title="Delete user and data" onClick={() => remove(u)}>
                        <Trash2Icon size={15} />
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {data?.users.length === 0 && <p className="p-8 text-center text-[13px] text-muted">No users match.</p>}
      </div>
    </>
  );
}

/* ---------------------------------------------------------------- */

type ContentType = "entries" | "workflows" | "roadmaps" | "uploads" | "notes";
const TYPES: { id: ContentType; label: string }[] = [
  { id: "entries", label: "Projects & topics" },
  { id: "workflows", label: "Workflows" },
  { id: "roadmaps", label: "Roadmaps" },
  { id: "uploads", label: "Files (Blob)" },
  { id: "notes", label: "Notes" },
];
type Row = Record<string, unknown> & { ownerUser?: { username: string; email: string } };

function ContentView() {
  const [type, setType] = useState<ContentType>("entries");
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);

  const load = useCallback(() => {
    setRows(null);
    api<{ rows: Row[] }>(`/api/admin/content?type=${type}&q=${encodeURIComponent(q)}`).then((r) => setRows(r.rows), (e) => toast(e.message));
  }, [type, q]);
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  async function remove(r: Row) {
    if (!confirm("Delete this item permanently?")) return;
    try {
      await api("/api/admin/content", {
        method: "DELETE",
        body: { type, id: type === "uploads" || type === "notes" ? (r._id ?? r.id) : r.id, owner: r.owner },
      });
      toast("Deleted");
      load();
    } catch (e) {
      toast((e as Error).message);
    }
  }

  const str = (v: unknown) => (v == null ? "" : String(v));
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight">All data</h1>
          <p className="text-[13.5px] text-muted">Everything stored, newest first. Note contents stay private — only who, what kind and when.</p>
        </div>
        {type !== "notes" && (
          <div className="relative w-72">
            <SearchIcon size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
            <input className="input h-10 pl-9" placeholder="Search titles / file names…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        )}
      </div>
      <div className="mt-5 flex flex-wrap gap-1 rounded-xl border border-line bg-panel p-1">
        {TYPES.map((t) => (
          <button
            key={t.id}
            onClick={() => setType(t.id)}
            className={`h-8 rounded-lg px-3.5 text-[13px] font-medium ${type === t.id ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="panel mt-4 overflow-x-auto">
        {rows === null ? (
          <div className="h-40 animate-pulse" />
        ) : rows.length === 0 ? (
          <p className="p-8 text-center text-[13px] text-muted">Nothing here yet.</p>
        ) : (
          <table className="w-full min-w-[760px] text-left text-[13px]">
            <thead className="border-b border-line bg-panel-2 text-[11.5px] uppercase tracking-wider text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">{type === "uploads" ? "File" : type === "notes" ? "From → To" : "Title"}</th>
                <th className="px-4 py-3 font-medium">{type === "notes" ? "Kind" : "Owner"}</th>
                <th className="px-4 py-3 font-medium">Details</th>
                <th className="px-4 py-3 font-medium">Created</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r, i) => (
                <tr key={str(r._id ?? r.id) + i}>
                  <td className="max-w-[340px] px-4 py-3">
                    {type === "uploads" ? (
                      <a href={str(r.url)} target="_blank" rel="noreferrer" className="flex items-center gap-2 hover:underline">
                        {str(r.type).startsWith("image/") ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={str(r.url)} alt="" className="h-9 w-12 rounded object-cover" />
                        ) : (
                          <FileIcon size={16} />
                        )}
                        <span className="truncate">{str(r.name)}</span>
                      </a>
                    ) : type === "notes" ? (
                      <span>
                        @{str(r.from)} → @{str(r.to)}
                      </span>
                    ) : (
                      <span className="block truncate font-medium">{str(r.title)}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-muted">{type === "notes" ? str(r.kind) : r.ownerUser ? `@${r.ownerUser.username}` : "—"}</td>
                  <td className="px-4 py-3 text-muted">
                    {type === "entries"
                      ? `${str(r.kind)} · ${str(r.status)} · ${str(r.tech)}`
                      : type === "uploads"
                        ? `${str(r.purpose)} · ${formatBytes(Number(r.size) || 0)}`
                        : type === "notes"
                          ? `${r.read ? "read" : "unread"}${r.size ? ` · ${formatBytes(Number(r.size))}` : ""}`
                          : str(r.description).slice(0, 60)}
                  </td>
                  <td className="px-4 py-3 text-muted">{r.createdAt ? timeAgo(str(r.createdAt)) : ""}</td>
                  <td className="px-4 py-3 text-right">
                    <button className="icon-btn hover:text-err" title="Delete" onClick={() => remove(r)}>
                      <Trash2Icon size={15} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
