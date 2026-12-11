"use client";

import { CodeXmlIcon, CopyIcon, CrownIcon, HashIcon, LinkIcon, LogOutIcon, MegaphoneIcon, PlusIcon, ShieldIcon, Trash2Icon, VideoIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { NewRoomDialog } from "@/components/code/NewRoomDialog";
import { Avatar } from "@/components/social";
import { TechPicker } from "@/components/TechPicker";
import { api } from "@/lib/api";
import { presence, type ChatPerson } from "@/lib/chat";
import { useMe } from "@/lib/me";
import { toast } from "@/lib/ui";
import type { CommunityCard } from "./CommunityBadge";

export type Role = "owner" | "admin" | "moderator" | "member";
export type Channel = { id: string; name: string; topic: string; readOnly: boolean; unread: number; lastAt: string | null };
const RANK: Record<Role, number> = { owner: 3, admin: 2, moderator: 1, member: 0 };

function Side({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <aside className="fixed inset-0 z-50 flex flex-col bg-panel lg:static lg:z-auto lg:w-[300px] lg:shrink-0 lg:border-l lg:border-line">
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-line px-4">
        <h2 className="text-[14px] font-semibold">{title}</h2>
        <button className="icon-btn" onClick={onClose} aria-label="Close">
          <XIcon size={15} />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
    </aside>
  );
}

/* ------------------------------------------------------------------ */

type Member = { user: ChatPerson; role: Role; joinedAt: string };

export function MembersPanel({ slug, role, onClose, onChanged }: { slug: string; role: Role; onClose: () => void; onChanged: () => void }) {
  const me = useMe();
  const [list, setList] = useState<Member[] | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const load = () => api<{ members: Member[] }>(`/api/communities/${slug}/members`).then((r) => setList(r.members), (e) => toast(e.message));
  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  async function call(method: string, body: unknown, ok: string) {
    setMenu(null);
    try {
      await api(`/api/communities/${slug}/members`, { method, body });
      toast(ok);
      void load();
      onChanged();
    } catch (e) {
      toast((e as Error).message);
    }
  }

  const groups: [string, Member[]][] = list
    ? (["owner", "admin", "moderator", "member"] as Role[])
        .map((r) => [r === "owner" ? "Owner" : `${r[0].toUpperCase()}${r.slice(1)}s`, list.filter((m) => m.role === r)] as [string, Member[]])
        .filter(([, l]) => l.length)
    : [];

  return (
    <Side title={`Members${list ? ` · ${list.length}` : ""}`} onClose={onClose}>
      {!list ? (
        <p className="p-4 text-[13px] text-muted">Loading…</p>
      ) : (
        groups.map(([label, l]) => (
          <div key={label} className="px-2 pt-3">
            <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-faint">
              {label} — {l.length}
            </p>
            {l.map((m) => {
              const self = m.user.id === me?.id;
              const canManage = !self && RANK[role] > RANK[m.role];
              return (
                <div key={m.user.id} className="relative flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-hover">
                  <span className="relative">
                    <Avatar user={m.user} size={32} />
                    {m.user.online && <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-ok ring-2 ring-panel" />}
                  </span>
                  <Link href={`/u/${m.user.username}`} className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium">
                      {m.user.name}
                      {self && <span className="text-muted"> (you)</span>}
                    </span>
                    <span className="block truncate text-[11.5px] text-muted">{presence(m.user)}</span>
                  </Link>
                  {m.role === "owner" && <CrownIcon size={13} className="text-warn" />}
                  {(m.role === "admin" || m.role === "moderator") && <ShieldIcon size={13} className={m.role === "admin" ? "text-accent" : "text-muted"} />}
                  {canManage && (
                    <button className="icon-btn h-7 w-7" onClick={() => setMenu(menu === m.user.id ? null : m.user.id)} aria-label="Member options">
                      ⋯
                    </button>
                  )}
                  {menu === m.user.id && (
                    <div className="menu-enter absolute right-2 top-full z-10 w-52 rounded-xl border border-line-strong bg-panel p-1 shadow-pop" onMouseLeave={() => setMenu(null)}>
                      {(["admin", "moderator", "member"] as Role[])
                        .filter((r) => r !== m.role && RANK[role] > RANK[r])
                        .map((r) => (
                          <button key={r} className="flex h-9 w-full items-center gap-2 rounded-lg px-2.5 text-[13px] capitalize hover:bg-hover" onClick={() => call("PATCH", { userId: m.user.id, role: r }, `${m.user.name} is now ${r === "admin" ? "an" : "a"} ${r}`)}>
                            <ShieldIcon size={14} /> Make {r}
                          </button>
                        ))}
                      {role === "owner" && (
                        <button
                          className="flex h-9 w-full items-center gap-2 rounded-lg px-2.5 text-[13px] hover:bg-hover"
                          onClick={() => confirm(`Make ${m.user.name} the owner? You'll become an admin.`) && call("PATCH", { userId: m.user.id, role: "owner" }, "Ownership transferred")}
                        >
                          <CrownIcon size={14} /> Transfer ownership
                        </button>
                      )}
                      <button
                        className="flex h-9 w-full items-center gap-2 rounded-lg px-2.5 text-[13px] text-err hover:bg-hover"
                        onClick={() => confirm(`Remove ${m.user.name} from the community?`) && call("DELETE", { userId: m.user.id }, "Member removed")}
                      >
                        <Trash2Icon size={14} /> Remove
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))
      )}
    </Side>
  );
}

/* ------------------------------------------------------------------ */

export function SettingsPanel({
  slug,
  community: c,
  role,
  channels,
  onClose,
  onChanged,
  onGone,
}: {
  slug: string;
  community: CommunityCard;
  role: Role;
  channels: Channel[];
  onClose: () => void;
  onChanged: () => void;
  onGone: () => void;
}) {
  const isAdmin = RANK[role] >= RANK.admin;
  const [name, setName] = useState(c.name);
  const [description, setDescription] = useState(c.description);
  const [visibility, setVisibility] = useState(c.visibility);
  const [tech, setTech] = useState(c.tech ?? "");
  const [invite, setInvite] = useState("");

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

  return (
    <Side title={isAdmin ? "Community settings" : "About"} onClose={onClose}>
      {isAdmin ? (
        <div className="space-y-3 border-b border-line p-4">
          <div>
            <label className="label">Name</label>
            <input className="input mt-1 h-9 w-full" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label className="label">Description</label>
            <textarea className="input mt-1 w-full resize-none py-2 text-[13px]" rows={3} maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div>
            <label className="label">Technology</label>
            <div className="mt-1">
              <TechPicker value={tech} onChange={setTech} />
            </div>
          </div>
          <div>
            <label className="label">Visibility</label>
            <select className="input mt-1 h-9 w-full" value={visibility} onChange={(e) => setVisibility(e.target.value as "public" | "private")}>
              <option value="public">Public — anyone can join</option>
              <option value="private">Private — invite link only</option>
            </select>
          </div>
          <button className="btn-primary h-9 w-full" onClick={() => call(`/api/communities/${slug}`, "PATCH", { name, description, visibility, tech }, "Saved")}>
            Save changes
          </button>
        </div>
      ) : (
        <div className="border-b border-line p-4">
          <p className="text-[15px] font-semibold">{c.name}</p>
          <p className="mt-1 whitespace-pre-wrap text-[13px] text-muted">{c.description || "No description."}</p>
          <p className="mt-3 text-[12px] text-faint">
            Your role: <span className="capitalize">{role}</span>
          </p>
        </div>
      )}

      {isAdmin && (
        <div className="border-b border-line p-4">
          <p className="text-[13px] font-semibold">Invite people</p>
          <p className="mt-0.5 text-[12px] text-muted">Links work for 7 days, up to 50 people.</p>
          {invite ? (
            <div className="mt-2 flex gap-1.5">
              <input readOnly className="input h-9 flex-1 text-[12px]" value={invite} onFocus={(e) => e.currentTarget.select()} />
              <button className="btn h-9 w-9 justify-center px-0" onClick={() => navigator.clipboard.writeText(invite).then(() => toast("Invite link copied"))} aria-label="Copy">
                <CopyIcon size={14} />
              </button>
            </div>
          ) : (
            <button
              className="btn mt-2 h-9 w-full"
              onClick={async () => {
                try {
                  const r = await api<{ url: string }>(`/api/communities/${slug}/invites`, { body: { days: 7, maxUses: 50 } });
                  setInvite(`${location.origin}${r.url}`);
                } catch (e) {
                  toast((e as Error).message);
                }
              }}
            >
              <LinkIcon size={14} /> Create invite link
            </button>
          )}
        </div>
      )}

      {isAdmin && (
        <div className="border-b border-line p-2">
          <p className="px-2 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-faint">Channels</p>
          {channels.map((ch) => (
            <div key={ch.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-hover">
              {ch.readOnly ? <MegaphoneIcon size={14} className="text-muted" /> : <HashIcon size={14} className="text-muted" />}
              <span className="min-w-0 flex-1 truncate text-[13px]">{ch.name}</span>
              <button
                className="text-[11.5px] font-medium text-accent hover:underline"
                title={ch.readOnly ? "Let everyone post" : "Only moderators can post"}
                onClick={() => call(`/api/communities/${slug}/channels/${ch.id}`, "PATCH", { readOnly: !ch.readOnly }, ch.readOnly ? "Everyone can post now" : "Announcement-only now")}
              >
                {ch.readOnly ? "Open" : "Lock"}
              </button>
              <button
                className="icon-btn h-7 w-7 hover:text-err"
                aria-label={`Delete #${ch.name}`}
                onClick={() => confirm(`Delete #${ch.name} and all its messages?`) && call(`/api/communities/${slug}/channels/${ch.id}`, "DELETE", {}, "Channel deleted")}
              >
                <Trash2Icon size={13} />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="p-2">
        {role !== "owner" && (
          <button
            className="flex h-10 w-full items-center gap-3 rounded-lg px-3 text-[13.5px] text-err hover:bg-hover"
            onClick={async () => confirm(`Leave ${c.name}?`) && (await call(`/api/communities/${slug}/join`, "DELETE", {}, "You left the community")) && onGone()}
          >
            <LogOutIcon size={16} /> Leave community
          </button>
        )}
        {role === "owner" && (
          <button
            className="flex h-10 w-full items-center gap-3 rounded-lg px-3 text-[13.5px] text-err hover:bg-hover"
            onClick={async () =>
              prompt(`This deletes ${c.name}, all channels and messages. Type the community name to confirm.`) === c.name &&
              (await call(`/api/communities/${slug}`, "DELETE", {}, "Community deleted")) &&
              onGone()
            }
          >
            <Trash2Icon size={16} /> Delete community
          </button>
        )}
      </div>
    </Side>
  );
}

/* ------------------------------------------------------------------ */

export function NewChannelDialog({ slug, onClose, onCreated }: { slug: string; onClose: () => void; onCreated: (id: string) => void }) {
  const [name, setName] = useState("");
  const [topic, setTopic] = useState("");
  const [readOnly, setReadOnly] = useState(false);
  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center bg-overlay p-4 pt-[12vh]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="menu-enter w-full max-w-md rounded-2xl border border-line-strong bg-panel p-5 shadow-pop" role="dialog" aria-label="New channel">
        <h2 className="text-[15px] font-semibold">New channel</h2>
        <label className="mt-4 flex h-10 items-center gap-2 rounded-xl border border-line px-3">
          <HashIcon size={14} className="text-faint" />
          <input
            autoFocus
            className="flex-1 bg-transparent text-[14px] outline-none"
            placeholder="study-sessions"
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value.toLowerCase().replace(/\s+/g, "-"))}
          />
        </label>
        <input className="input mt-2 h-10 w-full" placeholder="Topic (optional)" maxLength={200} value={topic} onChange={(e) => setTopic(e.target.value)} />
        <label className="mt-3 flex items-center gap-2 text-[13px]">
          <input type="checkbox" checked={readOnly} onChange={(e) => setReadOnly(e.target.checked)} /> Announcement channel (only moderators can post)
        </label>
        <div className="mt-5 flex justify-end gap-2">
          <button className="btn h-9" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn-primary h-9"
            disabled={!name.trim()}
            onClick={async () => {
              try {
                const r = await api<{ id: string }>(`/api/communities/${slug}/channels`, { body: { name, topic, readOnly } });
                onCreated(r.id);
              } catch (e) {
                toast((e as Error).message);
              }
            }}
          >
            Create channel
          </button>
        </div>
      </div>
    </div>
  );
}

type MeetingItem = { id: string; title: string; scheduledFor: string | null; status: "scheduled" | "live" | "ended"; live: number };
type RoomItem = { id: string; title: string; tech: string };

/** Live and upcoming meetings, and code rooms, in this community's sidebar. */
export function CommunityExtras({ communityId }: { communityId: string; slug: string; role: Role }) {
  const [meetings, setMeetings] = useState<MeetingItem[]>([]);
  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [newRoom, setNewRoom] = useState(false);
  useEffect(() => {
    let stop = false;
    const load = () => {
      api<{ meetings: MeetingItem[] }>(`/api/meetings?community=${communityId}`)
        .then((r) => !stop && setMeetings(r.meetings.filter((m) => m.status !== "ended" && (m.status === "live" || !m.scheduledFor || +new Date(m.scheduledFor) > Date.now() - 3600e3)).slice(0, 6)))
        .catch(() => {});
      api<{ rooms: RoomItem[] }>(`/api/rooms?community=${communityId}`)
        .then((r) => !stop && setRooms(r.rooms.slice(0, 8)))
        .catch(() => {});
    };
    load();
    const t = setInterval(() => !document.hidden && load(), 30_000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [communityId]);

  return (
    <>
      {meetings.length > 0 && (
        <>
          <div className="px-2 pb-1 pt-4">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-faint">Meetings</span>
          </div>
          {meetings.map((m) => (
            <Link key={m.id} href={`/meet/${m.id}`} target="_blank" className="flex min-h-9 items-center gap-2 rounded-lg px-2.5 py-1 text-[13px] text-muted hover:bg-hover hover:text-fg">
              <VideoIcon size={14} className={`shrink-0 ${m.live ? "text-ok" : ""}`} />
              <span className="min-w-0 flex-1">
                <span className="block truncate">{m.title}</span>
                <span className="block text-[11px] text-faint">
                  {m.live
                    ? `Live · ${m.live} in call`
                    : m.scheduledFor
                      ? new Date(m.scheduledFor).toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" })
                      : "Not started"}
                </span>
              </span>
            </Link>
          ))}
        </>
      )}
      <div className="flex items-center justify-between px-2 pb-1 pt-4">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-faint">Code rooms</span>
        <button className="icon-btn h-6 w-6" onClick={() => setNewRoom(true)} aria-label="New code room" title="New code room">
          <PlusIcon size={13} />
        </button>
      </div>
      {rooms.length === 0 ? (
        <p className="px-2.5 py-1 text-[12px] text-faint">Code together with the community.</p>
      ) : (
        rooms.map((r) => (
          <Link key={r.id} href={`/code/${r.id}`} className="flex h-9 items-center gap-2 rounded-lg px-2.5 text-[13px] text-muted hover:bg-hover hover:text-fg">
            <CodeXmlIcon size={14} className="shrink-0" />
            <span className="truncate">{r.title}</span>
          </Link>
        ))
      )}
      {newRoom && <NewRoomDialog community={communityId} onClose={() => setNewRoom(false)} />}
    </>
  );
}
