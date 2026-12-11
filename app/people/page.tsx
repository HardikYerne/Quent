"use client";

import { SearchIcon, UserMinusIcon, UsersIcon } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { PageBody, PageHeader } from "@/components/PageHeader";
import { PersonCard, type Person } from "@/components/social";
import { api } from "@/lib/api";
import { refreshBadges, useBadges, useMe } from "@/lib/me";
import { toast } from "@/lib/ui";

type Tab = "discover" | "requests" | "followers" | "following";
const TABS: { id: Tab; label: string }[] = [
  { id: "discover", label: "Discover" },
  { id: "requests", label: "Requests" },
  { id: "followers", label: "Followers" },
  { id: "following", label: "Following" },
];

function People() {
  const params = useSearchParams();
  const router = useRouter();
  const me = useMe();
  const badges = useBadges();
  const tab = (TABS.find((t) => t.id === params.get("tab"))?.id ?? "discover") as Tab;
  const [q, setQ] = useState("");
  const [people, setPeople] = useState<Person[] | null>(null);

  useEffect(() => {
    if (!me) return;
    setPeople(null);
    const url =
      tab === "discover"
        ? `/api/users?q=${encodeURIComponent(q)}`
        : tab === "requests"
          ? "/api/social/requests"
          : `/api/social/followers?type=${tab}`;
    const t = setTimeout(
      () =>
        api<{ users: Person[] }>(url).then(
          (r) => setPeople(r.users),
          (e) => (toast(e.message), setPeople([])),
        ),
      tab === "discover" ? 250 : 0,
    );
    return () => clearTimeout(t);
  }, [tab, q, me]);

  const update = (p: Person) => {
    setPeople((list) => list?.map((x) => (x.id === p.id ? p : x)) ?? null);
    if (tab === "requests") void refreshBadges();
  };

  async function removeFollower(p: Person) {
    if (!confirm(`Remove ${p.name} from your followers? They won't be told.`)) return;
    await api("/api/social/followers", { method: "DELETE", body: { userId: p.id } });
    setPeople((list) => list?.filter((x) => x.id !== p.id) ?? null);
  }

  return (
    <>
      <PageHeader crumbs={[{ label: "People" }]} />
      <PageBody>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[26px] font-bold tracking-tight">People</h1>
            <p className="mt-1 text-[14px] text-muted">Find people, follow their work, and send them notes.</p>
          </div>
          {me && (
            <Link href={`/u/${me.username}`} className="btn h-9">
              View your profile
            </Link>
          )}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <div className="flex rounded-xl border border-line bg-panel p-1">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => router.replace(t.id === "discover" ? "/people" : `/people?tab=${t.id}`)}
                className={`flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-[13px] font-medium transition-colors ${
                  tab === t.id ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"
                }`}
              >
                {t.label}
                {t.id === "requests" && badges.requests > 0 && (
                  <span className={`rounded-full px-1.5 text-[11px] ${tab === t.id ? "bg-accent-fg/20" : "bg-accent text-accent-fg"}`}>{badges.requests}</span>
                )}
              </button>
            ))}
          </div>
          {tab === "discover" && (
            <div className="relative min-w-[240px] flex-1">
              <SearchIcon size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
              <input className="input h-10 pl-9" placeholder="Search by name or @username…" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
            </div>
          )}
        </div>

        <div className="mt-5 grid gap-3 md:grid-cols-2">
          {people === null ? (
            Array.from({ length: 4 }).map((_, i) => <div key={i} className="panel h-[74px] animate-pulse" />)
          ) : people.length === 0 ? (
            <div className="panel col-span-full flex flex-col items-center gap-2 py-14 text-center">
              <UsersIcon size={26} className="text-faint" />
              <p className="text-[14px] font-medium">
                {tab === "discover" ? (q ? "No one matches that search." : "No one else is here yet.") : tab === "requests" ? "No follow requests." : tab === "followers" ? "No followers yet." : "You're not following anyone yet."}
              </p>
              {tab !== "discover" && (
                <button className="text-[13px] text-accent hover:underline" onClick={() => router.replace("/people")}>
                  Discover people →
                </button>
              )}
            </div>
          ) : (
            people.map((p) => (
              <PersonCard
                key={p.id}
                person={p}
                onChange={update}
                extra={
                  tab === "followers" ? (
                    <button className="icon-btn" title="Remove follower" onClick={() => removeFollower(p)}>
                      <UserMinusIcon size={15} />
                    </button>
                  ) : null
                }
              />
            ))
          )}
        </div>
      </PageBody>
    </>
  );
}

export default function PeoplePage() {
  return (
    <Suspense>
      <People />
    </Suspense>
  );
}
