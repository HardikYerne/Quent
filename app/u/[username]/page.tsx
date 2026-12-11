"use client";

import { BanIcon, CalendarIcon, LockIcon, StarIcon, MessagesSquareIcon, MoreHorizontalIcon, PencilIcon, UserMinusIcon } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { STAR } from "@/components/FavoriteButton";
import { Heatmap } from "@/components/Heatmap";
import { TechIcon } from "@/components/icons";
import { ProjectCard } from "@/components/media";
import { PageBody, PageHeader } from "@/components/PageHeader";
import { Avatar, FollowButton, type FollowState } from "@/components/social";
import { api } from "@/lib/api";
import { useFavorites, useMe } from "@/lib/me";
import { techHref, techName } from "@/lib/technologies";
import { useData, type Contribution, type Entry } from "@/lib/store";
import { streakStats } from "@/lib/streak";
import { toast } from "@/lib/ui";

type Relation = { self: boolean; following: FollowState; followedBy: FollowState; blocked: boolean; blockedBy: boolean };
type Profile = {
  user: { id: string; username: string; name: string; bio: string; image: string; createdAt: string };
  relation: Relation;
  counts: { followers: number; following: number; projects: number | null };
  visible: boolean;
  privateProfile: boolean;
  canNote: boolean;
  entries: Entry[] | null;
  activity: { date: string; count: number; manual: number }[] | null;
  favorites: string[];
};

/** Turn per-day counts back into contribution rows so the shared Heatmap can draw them. */
function toContributions(days: { date: string; count: number; manual: number }[]): Contribution[] {
  const out: Contribution[] = [];
  for (const d of days) {
    for (let i = 0; i < d.count; i++) {
      out.push({ id: `${d.date}-${i}`, date: d.date, type: i < d.manual ? "manual" : "updated", message: "", createdAt: d.date });
    }
  }
  return out;
}

function Stat({ n, label, href }: { n: number | null; label: string; href?: string }) {
  const body = (
    <>
      <span className="text-[17px] font-bold">{n ?? "—"}</span> <span className="text-[13px] text-muted">{label}</span>
    </>
  );
  return href ? (
    <Link href={href} className="hover:underline">
      {body}
    </Link>
  ) : (
    <span>{body}</span>
  );
}

export default function ProfilePage() {
  const { username } = useParams<{ username: string }>();
  const myFavorites = useFavorites();
  const me = useMe();
  const own = useData();
  const [p, setP] = useState<Profile | null>(null);
  const [error, setError] = useState("");
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const load = () =>
    api<Profile>(`/api/users/${encodeURIComponent(username)}`).then(
      (r) => (setP(r), setError("")),
      (e) => setError(e.message),
    );

  useEffect(() => {
    if (me) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [username, me?.id]);

  useEffect(() => {
    if (!menu) return;
    const down = (e: MouseEvent) => !menuRef.current?.contains(e.target as Node) && setMenu(false);
    window.addEventListener("mousedown", down);
    return () => window.removeEventListener("mousedown", down);
  }, [menu]);

  // Your own profile uses your live data, so it updates as you work.
  const self = p?.relation.self;
  const entries = self ? own.entries.filter((e) => e.kind !== "note") : p?.entries;
  const contributions = useMemo(() => (self ? own.contributions : p?.activity ? toContributions(p.activity) : null), [self, own.contributions, p?.activity]);
  const stats = contributions ? streakStats(contributions) : null;

  async function block() {
    if (!p) return;
    if (!confirm(`Block ${p.user.name}? You'll unfollow each other, and they won't be able to find you, see your profile or message you.`)) return;
    await api("/api/social/block", { body: { userId: p.user.id } });
    toast(`Blocked ${p.user.name}`);
    setMenu(false);
    void load();
  }
  async function unblock() {
    if (!p) return;
    await api("/api/social/block", { method: "DELETE", body: { userId: p.user.id } });
    toast(`Unblocked ${p.user.name}`);
    void load();
  }
  async function removeFollower() {
    if (!p) return;
    await api("/api/social/followers", { method: "DELETE", body: { userId: p.user.id } });
    setMenu(false);
    void load();
  }

  if (error)
    return (
      <>
        <PageHeader crumbs={[{ label: "People", href: "/people" }, { label: "Not found" }]} />
        <PageBody>
          <div className="panel py-16 text-center">
            <p className="text-[15px] font-semibold">This account isn&apos;t available.</p>
            <p className="mt-1 text-[13px] text-muted">The link may be wrong, or the account was removed.</p>
            <Link href="/people" className="btn mt-4 h-9">
              Find people
            </Link>
          </div>
        </PageBody>
      </>
    );

  if (!p)
    return (
      <>
        <PageHeader crumbs={[{ label: "People", href: "/people" }, { label: `@${username}` }]} />
        <PageBody>
          <div className="panel h-48 animate-pulse" />
        </PageBody>
      </>
    );

  const { user, relation: rel } = p;
  // your own profile follows your stars live; other people's come from the server
  const favs = rel.self ? myFavorites : (p.favorites ?? []);
  return (
    <>
      <PageHeader crumbs={[{ label: "People", href: "/people" }, { label: `@${user.username}` }]} />
      <PageBody>
        {/* Header */}
        <section className="panel overflow-hidden">
          <div className="h-28 bg-accent" style={{ background: "linear-gradient(120deg, var(--accent), color-mix(in srgb, var(--accent) 55%, var(--day-blue)))" }} />
          <div className="flex flex-wrap items-end gap-4 px-6 pb-6">
            <div className="-mt-12 rounded-full bg-panel p-1">
              <Avatar user={user} size={104} />
            </div>
            <div className="min-w-0 flex-1 pt-3">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-[24px] font-bold tracking-tight">{user.name}</h1>
                {p.privateProfile && (
                  <span className="badge gap-1">
                    <LockIcon size={11} /> Private
                  </span>
                )}
                {rel.followedBy === "accepted" && !rel.self && <span className="badge">Follows you</span>}
              </div>
              <div className="text-[14px] text-muted">@{user.username}</div>
            </div>
            <div className="flex items-center gap-2">
              {rel.self ? (
                <Link href="/settings" className="btn h-9">
                  <PencilIcon size={14} /> Edit profile
                </Link>
              ) : rel.blocked ? (
                <button className="btn h-9" onClick={unblock}>
                  Unblock
                </button>
              ) : (
                <>
                  {p.canNote && (
                    <>
                      <Link href={`/chat?with=${user.username}`} className="btn h-9">
                        <MessagesSquareIcon size={14} /> Message
                      </Link>
                    </>
                  )}
                  <FollowButton
                    person={{ id: user.id, name: user.name, following: rel.following, followedBy: rel.followedBy }}
                    onChange={() => void load()}
                  />
                  <div ref={menuRef} className="relative">
                    <button className="btn h-9 w-9 justify-center px-0" onClick={() => setMenu((m) => !m)} aria-label="More">
                      <MoreHorizontalIcon size={16} />
                    </button>
                    {menu && (
                      <div className="menu-enter absolute right-0 top-full z-30 mt-2 w-52 rounded-xl border border-line-strong bg-panel p-1.5 shadow-pop">
                        {rel.followedBy === "accepted" && (
                          <button className="flex h-9 w-full items-center gap-2 rounded-lg px-2.5 text-[13px] hover:bg-hover" onClick={removeFollower}>
                            <UserMinusIcon size={14} /> Remove follower
                          </button>
                        )}
                        <button className="flex h-9 w-full items-center gap-2 rounded-lg px-2.5 text-[13px] text-err hover:bg-hover" onClick={block}>
                          <BanIcon size={14} /> Block @{user.username}
                        </button>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line px-6 py-3.5">
            <Stat n={p.counts.followers} label="followers" href={p.visible ? `/u/${user.username}/connections?type=followers` : undefined} />
            <Stat n={p.counts.following} label="following" href={p.visible ? `/u/${user.username}/connections?type=following` : undefined} />
            <Stat n={entries ? entries.length : null} label="projects" />
            {stats && <Stat n={stats.current} label="day streak" />}
            <span className="ml-auto flex items-center gap-1.5 text-[12.5px] text-muted">
              <CalendarIcon size={13} /> Joined {new Date(user.createdAt).toLocaleDateString(undefined, { month: "long", year: "numeric" })}
            </span>
          </div>
          {user.bio && <p className="whitespace-pre-wrap border-t border-line px-6 py-4 text-[14px] leading-relaxed">{user.bio}</p>}
        </section>

        {rel.blocked ? (
          <Locked title={`You blocked @${user.username}`} text="Unblock them to see their profile again." />
        ) : !p.visible ? (
          <Locked
            title="This account is private"
            text={rel.following === "pending" ? "Your follow request is waiting for approval." : "Follow this account to see their projects and activity."}
          />
        ) : (
          <>
            {favs.length > 0 && (
              <section className="mt-6">
                <h2 className="section-title mb-3 flex items-center gap-1.5">
                  <StarIcon size={13} style={{ color: STAR, fill: STAR }} /> Favorite technologies
                </h2>
                <div className="flex flex-wrap gap-2">
                  {favs.map((slug) => (
                    <Link
                      key={slug}
                      href={techHref(slug)}
                      className="flex h-8 items-center gap-1.5 rounded-full border border-line bg-panel px-3 text-[12.5px] font-medium transition-colors hover:border-accent hover:text-accent"
                    >
                      <TechIcon slug={slug} size={13} className="text-accent" />
                      {techName(slug)}
                    </Link>
                  ))}
                </div>
              </section>
            )}
            <section className="mt-6">
              <h2 className="section-title mb-3">Activity</h2>
              {contributions ? (
                <div className="panel p-4">
                  <Heatmap contributions={contributions} />
                  {stats && (
                    <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 border-t border-line pt-3 text-[13px] text-muted">
                      <span>
                        <b className="text-fg">{stats.total}</b> contributions
                      </span>
                      <span>
                        <b className="text-fg">{stats.activeDays}</b> active days
                      </span>
                      <span>
                        Longest streak <b className="text-fg">{stats.longest}</b> days
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <HiddenNote what="activity" />
              )}
            </section>

            <section className="mt-8">
              <h2 className="section-title mb-3">Projects & topics</h2>
              {entries ? (
                entries.length ? (
                  <div className="grid gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
                    {entries.map((e) => (
                      <ProjectCard key={e.id} entry={e} href={rel.self ? `/projects/${e.id}` : `/u/${user.username}/p/${e.id}`} />
                    ))}
                  </div>
                ) : (
                  <div className="panel py-12 text-center text-[13.5px] text-muted">No projects yet.</div>
                )
              ) : (
                <HiddenNote what="projects" />
              )}
            </section>
          </>
        )}
      </PageBody>
    </>
  );
}

function Locked({ title, text }: { title: string; text: string }) {
  return (
    <div className="panel mt-6 flex flex-col items-center gap-2 py-16 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-accent">
        <LockIcon size={20} />
      </span>
      <p className="text-[15px] font-semibold">{title}</p>
      <p className="max-w-sm text-[13.5px] text-muted">{text}</p>
    </div>
  );
}

function HiddenNote({ what }: { what: string }) {
  return (
    <div className="panel flex items-center gap-2.5 px-4 py-5 text-[13.5px] text-muted">
      <LockIcon size={15} /> This person isn&apos;t sharing their {what} with you.
    </div>
  );
}
