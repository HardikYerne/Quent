"use client";

import { ArrowLeftIcon, HashIcon, LockIcon, MegaphoneIcon, PlusIcon, SettingsIcon, UsersIcon } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { Thread } from "@/components/chat/Thread";
import { CommunityBadge, type CommunityCard } from "@/components/community/CommunityBadge";
import { CommunityExtras, MembersPanel, NewChannelDialog, SettingsPanel, type Channel } from "@/components/community/panels";
import { api } from "@/lib/api";
import { techName } from "@/lib/technologies";
import { toast } from "@/lib/ui";

type Detail = { community: CommunityCard; role: "owner" | "admin" | "moderator" | "member" | null; canJoin: boolean; channels: Channel[] };

function CommunityApp() {
  const { slug } = useParams<{ slug: string }>();
  const params = useSearchParams();
  const router = useRouter();
  const invite = params.get("invite") ?? "";
  const ch = params.get("ch");
  const [d, setD] = useState<Detail | null>(null);
  const [error, setError] = useState("");
  const [panel, setPanel] = useState<"members" | "settings" | null>(null);
  const [newChannel, setNewChannel] = useState(false);

  const load = useCallback(
    () =>
      api<Detail>(`/api/communities/${slug}${invite ? `?invite=${encodeURIComponent(invite)}` : ""}`).then(
        (r) => setD(r),
        (e: Error) => setError(e.message),
      ),
    [slug, invite],
  );
  useEffect(() => {
    void load();
    const t = setInterval(() => document.visibilityState === "visible" && load(), 8000);
    return () => clearInterval(t);
  }, [load]);

  async function join() {
    try {
      await api(`/api/communities/${slug}/join`, { body: { invite } });
      toast(`Welcome to ${d?.community.name}!`);
      router.replace(`/communities/${slug}`);
      void load();
    } catch (e) {
      toast((e as Error).message);
    }
  }

  if (error)
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <p className="text-[15px] font-semibold">{error}</p>
        <Link href="/communities" className="btn mt-4 h-9">
          All communities
        </Link>
      </div>
    );
  if (!d) return <div className="mx-auto mt-6 h-[70vh] max-w-7xl animate-pulse rounded-2xl bg-hover" />;

  const c = d.community;
  const isMember = Boolean(d.role);
  const isAdmin = d.role === "owner" || d.role === "admin";
  const active = d.channels.find((x) => x.id === ch) ?? d.channels[0];

  if (!isMember) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10">
        <Link href="/communities" className="mb-4 inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-fg">
          <ArrowLeftIcon size={14} /> Communities
        </Link>
        <div className="panel p-7 text-center">
          <div className="flex justify-center">
            <CommunityBadge c={c} size={72} />
          </div>
          <h1 className="mt-4 text-[22px] font-bold">{c.name}</h1>
          <p className="mt-1 flex items-center justify-center gap-2 text-[12.5px] text-muted">
            {c.visibility === "private" ? <LockIcon size={12} /> : null}
            {c.visibility === "private" ? "Private" : "Public"} · {c.memberCount} members{c.tech ? ` · ${techName(c.tech)}` : ""}
          </p>
          {c.description && <p className="mx-auto mt-4 max-w-md whitespace-pre-wrap text-[14px] text-muted">{c.description}</p>}
          <div className="mx-auto mt-5 flex max-w-sm flex-wrap justify-center gap-1.5">
            {d.channels.map((x) => (
              <span key={x.id} className="badge">
                # {x.name}
              </span>
            ))}
          </div>
          {d.canJoin ? (
            <button className="btn-primary mt-6 h-10 px-6" onClick={join}>
              Join community
            </button>
          ) : (
            <p className="mt-6 text-[13px] text-muted">This community is invite-only.</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="px-3 pb-3 pt-4 lg:px-8">
      <div className="mx-auto grid h-[calc(100dvh-104px)] max-w-7xl overflow-hidden rounded-2xl border border-line bg-panel shadow-pop md:grid-cols-[260px_1fr]">
        <aside className={`min-h-0 min-w-0 flex-col border-line bg-panel-2 md:border-r ${ch ? "hidden md:flex" : "flex"}`}>
          <div className="flex items-center gap-2.5 border-b border-line p-3">
            <CommunityBadge c={c} size={38} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-bold">{c.name}</p>
              <p className="flex items-center gap-1 text-[11.5px] text-muted">
                <UsersIcon size={11} /> {c.memberCount} · <span className="capitalize">{d.role}</span>
              </p>
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-2">
            <div className="flex items-center justify-between px-2 pb-1 pt-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-faint">Channels</span>
              {isAdmin && (
                <button className="icon-btn h-6 w-6" onClick={() => setNewChannel(true)} aria-label="New channel" title="New channel">
                  <PlusIcon size={13} />
                </button>
              )}
            </div>
            {d.channels.map((x) => (
              <Link
                key={x.id}
                href={`/communities/${slug}?ch=${x.id}`}
                className={`flex h-9 items-center gap-2 rounded-lg px-2.5 text-[13.5px] ${active?.id === x.id ? "bg-hover font-semibold text-fg" : x.unread ? "font-semibold text-fg hover:bg-hover" : "text-muted hover:bg-hover hover:text-fg"}`}
              >
                {x.readOnly ? <MegaphoneIcon size={14} className="shrink-0" /> : <HashIcon size={14} className="shrink-0" />}
                <span className="truncate">{x.name}</span>
                {x.unread > 0 && active?.id !== x.id && (
                  <span className="ml-auto flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-1 text-[10.5px] font-bold text-accent-fg">{x.unread}</span>
                )}
              </Link>
            ))}
            <CommunityExtras communityId={c.id} slug={slug} role={d.role!} />
          </div>
          <div className="flex gap-1 border-t border-line p-2">
            <button className={`btn h-8 flex-1 text-[12.5px] ${panel === "members" ? "bg-hover" : ""}`} onClick={() => setPanel(panel === "members" ? null : "members")}>
              <UsersIcon size={14} /> Members
            </button>
            <button className={`btn h-8 flex-1 text-[12.5px] ${panel === "settings" ? "bg-hover" : ""}`} onClick={() => setPanel(panel === "settings" ? null : "settings")}>
              <SettingsIcon size={14} /> {isAdmin ? "Settings" : "About"}
            </button>
          </div>
        </aside>

        <section className={`flex min-h-0 min-w-0 ${ch ? "flex" : "hidden md:flex"}`}>
          {active ? (
            <Thread key={active.id} id={active.id} onBack={() => router.push(`/communities/${slug}`)} onChanged={() => void load()} />
          ) : (
            <div className="flex flex-1 items-center justify-center text-[13.5px] text-muted">No channels yet.</div>
          )}
          {panel === "members" && <MembersPanel slug={slug} role={d.role!} onClose={() => setPanel(null)} onChanged={load} />}
          {panel === "settings" && (
            <SettingsPanel
              slug={slug}
              community={c}
              role={d.role!}
              channels={d.channels}
              onClose={() => setPanel(null)}
              onChanged={load}
              onGone={() => router.push("/communities")}
            />
          )}
        </section>
      </div>
      {newChannel && (
        <NewChannelDialog
          slug={slug}
          onClose={() => setNewChannel(false)}
          onCreated={(id) => {
            setNewChannel(false);
            void load();
            router.push(`/communities/${slug}?ch=${id}`);
          }}
        />
      )}
    </div>
  );
}

export default function CommunityPage() {
  return (
    <Suspense>
      <CommunityApp />
    </Suspense>
  );
}
