"use client";

import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { PageBody, PageHeader } from "@/components/PageHeader";
import { PersonCard, type Person } from "@/components/social";
import { api } from "@/lib/api";

function Connections() {
  const { username } = useParams<{ username: string }>();
  const params = useSearchParams();
  const router = useRouter();
  const type = params.get("type") === "following" ? "following" : "followers";
  const [people, setPeople] = useState<Person[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setPeople(null);
    api<{ users: Person[] }>(`/api/social/followers?type=${type}&user=${encodeURIComponent(username)}`).then(
      (r) => setPeople(r.users),
      (e) => setError(e.message),
    );
  }, [type, username]);

  return (
    <>
      <PageHeader crumbs={[{ label: "People", href: "/people" }, { label: `@${username}`, href: `/u/${username}` }, { label: type }]} />
      <PageBody>
        <div className="flex rounded-xl border border-line bg-panel p-1 w-fit">
          {(["followers", "following"] as const).map((t) => (
            <button
              key={t}
              onClick={() => router.replace(`/u/${username}/connections?type=${t}`)}
              className={`h-8 rounded-lg px-4 text-[13px] font-medium capitalize ${type === t ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="mt-5 grid gap-3 md:grid-cols-2">
          {error ? (
            <p className="text-[13.5px] text-muted">{error}</p>
          ) : people === null ? (
            Array.from({ length: 4 }).map((_, i) => <div key={i} className="panel h-[74px] animate-pulse" />)
          ) : people.length === 0 ? (
            <p className="text-[13.5px] text-muted">Nobody here yet.</p>
          ) : (
            people.map((p) => <PersonCard key={p.id} person={p} onChange={(n) => setPeople((l) => l?.map((x) => (x.id === n.id ? n : x)) ?? null)} />)
          )}
        </div>
      </PageBody>
    </>
  );
}

export default function ConnectionsPage() {
  return (
    <Suspense>
      <Connections />
    </Suspense>
  );
}
