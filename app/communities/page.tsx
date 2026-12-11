"use client";

import { GlobeIcon, LockIcon, PlusIcon, SearchIcon, UsersIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CommunityBadge, type CommunityCard } from "@/components/community/CommunityBadge";
import { TechPicker } from "@/components/TechPicker";
import { api } from "@/lib/api";
import { techName } from "@/lib/technologies";
import { toast } from "@/lib/ui";

function Card({ c }: { c: CommunityCard }) {
  return (
    <Link href={`/communities/${c.slug}`} className="panel flex gap-3.5 p-4 transition-colors hover:border-line-strong">
      <CommunityBadge c={c} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-[14.5px] font-semibold">
          <span className="truncate">{c.name}</span>
          {c.visibility === "private" && <LockIcon size={12} className="shrink-0 text-faint" />}
        </span>
        <span className="mt-0.5 line-clamp-2 text-[12.5px] text-muted">{c.description || "No description yet."}</span>
        <span className="mt-2 flex flex-wrap items-center gap-2 text-[11.5px] text-faint">
          <span className="flex items-center gap-1">
            <UsersIcon size={12} /> {c.memberCount} {c.memberCount === 1 ? "member" : "members"}
          </span>
          {c.tech && <span className="badge">{techName(c.tech)}</span>}
          {c.role && c.role !== "member" && <span className="badge capitalize">{c.role}</span>}
        </span>
      </span>
    </Link>
  );
}

export default function CommunitiesPage() {
  const [data, setData] = useState<{ mine: CommunityCard[]; discover: CommunityCard[] } | null>(null);
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => api<{ mine: CommunityCard[]; discover: CommunityCard[] }>(`/api/communities?q=${encodeURIComponent(q)}`).then(setData, (e) => toast(e.message)), q ? 250 : 0);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-6 lg:px-8">
      <div className="relative overflow-hidden rounded-3xl bg-accent p-7 text-accent-fg sm:p-9">
        <span className="absolute -right-16 -top-16 h-56 w-56 rounded-full" style={{ background: "color-mix(in srgb, var(--accent-fg) 10%, transparent)" }} />
        <span className="absolute -bottom-24 right-40 h-48 w-48 rounded-full" style={{ background: "color-mix(in srgb, var(--accent-fg) 7%, transparent)" }} />
        <h1 className="relative text-[26px] font-bold">Communities</h1>
        <p className="relative mt-1.5 max-w-xl text-[14px] opacity-85">
          Learn together. Join spaces around the technologies you love — with channels, study groups, live meetings and shared code rooms.
        </p>
        <button
          className="relative mt-5 inline-flex h-10 items-center gap-2 rounded-xl px-4 text-[13.5px] font-semibold"
          style={{ background: "var(--accent-fg)", color: "var(--accent)" }}
          onClick={() => setCreating(true)}
        >
          <PlusIcon size={16} /> Create a community
        </button>
      </div>

      {data && data.mine.length > 0 && (
        <section className="mt-8">
          <h2 className="section-title">Your communities</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.mine.map((c) => (
              <Card key={c.id} c={c} />
            ))}
          </div>
        </section>
      )}

      <section className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="section-title">Discover</h2>
          <label className="flex h-9 w-full items-center gap-2 rounded-xl border border-line bg-panel px-3 sm:w-72">
            <SearchIcon size={14} className="text-faint" />
            <input className="flex-1 bg-transparent text-[13px] outline-none" placeholder="Search communities" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data === null ? (
            Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-28 animate-pulse rounded-2xl bg-hover" />)
          ) : data.discover.length === 0 ? (
            <p className="col-span-full rounded-2xl border border-dashed border-line p-8 text-center text-[13.5px] text-muted">
              {q ? "No public communities match." : "No other public communities yet — create the first one!"}
            </p>
          ) : (
            data.discover.map((c) => <Card key={c.id} c={c} />)
          )}
        </div>
      </section>
      {creating && <CreateCommunity onClose={() => setCreating(false)} />}
    </div>
  );
}

function CreateCommunity({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<"public" | "private">("public");
  const [tech, setTech] = useState("");
  const [busy, setBusy] = useState(false);
  async function create() {
    setBusy(true);
    try {
      const r = await api<{ slug: string }>("/api/communities", { body: { name, description, visibility, tech } });
      router.push(`/communities/${r.slug}`);
    } catch (e) {
      toast((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center bg-overlay p-4 pt-[8vh]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="menu-enter w-full max-w-lg rounded-2xl border border-line-strong bg-panel shadow-pop" role="dialog" aria-label="Create a community">
        <div className="flex h-12 items-center justify-between border-b border-line px-5">
          <h2 className="text-[15px] font-semibold">Create a community</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <XIcon size={15} />
          </button>
        </div>
        <div className="space-y-4 p-5">
          <div>
            <label className="label">Name</label>
            <input autoFocus className="input mt-1 h-10 w-full" maxLength={60} placeholder="e.g. Kubernetes Learners" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label className="label">Description</label>
            <textarea className="input mt-1 w-full resize-none py-2" rows={3} maxLength={500} placeholder="What is this community about?" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div>
            <label className="label">Technology (optional)</label>
            <div className="mt-1">
              <TechPicker value={tech} onChange={setTech} placeholder="Pick the main technology" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["public", GlobeIcon, "Public", "Anyone can find and join"],
                ["private", LockIcon, "Private", "Invite link only"],
              ] as const
            ).map(([v, Icon, title, text]) => (
              <button key={v} className={`rounded-xl border p-3 text-left ${visibility === v ? "border-accent bg-accent-soft" : "border-line hover:bg-hover"}`} onClick={() => setVisibility(v)}>
                <Icon size={16} className={visibility === v ? "text-accent" : "text-muted"} />
                <span className="mt-1.5 block text-[13px] font-semibold">{title}</span>
                <span className="block text-[12px] text-muted">{text}</span>
              </button>
            ))}
          </div>
          <p className="text-[12px] text-muted">
            You&apos;ll start with <b>#general</b> and <b>#announcements</b> channels. Add more any time.
          </p>
        </div>
        <div className="flex justify-end gap-2 border-t border-line p-4">
          <button className="btn h-9" onClick={onClose}>
            Cancel
          </button>
          <button className="btn-primary h-9" disabled={busy || name.trim().length < 3} onClick={create}>
            Create community
          </button>
        </div>
      </div>
    </div>
  );
}
