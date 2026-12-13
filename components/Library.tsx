"use client";

import { ArrowRightIcon, ListChecksIcon, PlusIcon, SearchIcon, StarIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { AI_GROUP, ALL_TECH, CYBER_GROUP, QUANT_GROUP, SPECIALIZED_GROUP, CATEGORIES, getCatalogTech, getCategory, techSlug } from "@/lib/catalog";
import { useFavorites } from "@/lib/me";
import { useData, useHydrated } from "@/lib/store";
import { getTech, TECHNOLOGIES, techHref, techName } from "@/lib/technologies";
import { openDialog } from "@/lib/ui";
import { FavoriteButton, STAR } from "./FavoriteButton";
import { CategoryIcon, TechIcon } from "./icons";
import { ProjectCard } from "./media";

function useCounts() {
  const { entries } = useData();
  const m = new Map<string, number>();
  entries.forEach((e) => m.set(e.tech, (m.get(e.tech) ?? 0) + 1));
  return m;
}

/** One technology: opens its page; the + button starts a project on it right away. */
export function TechTile({ slug, name }: { slug: string; name: string }) {
  const counts = useCounts();
  const n = counts.get(slug) ?? 0;
  const fav = useFavorites().includes(slug);
  return (
    <div className="group relative">
      <Link
        href={techHref(slug)}
        className="flex h-12 items-center gap-2.5 rounded-xl border border-line bg-panel pl-3 text-[13px] transition-all hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-pop"
        style={{ paddingRight: 76 }}
      >
        <TechIcon slug={slug} size={15} className="shrink-0 text-muted group-hover:text-accent" />
        <span className="truncate font-medium">{name}</span>
        {n > 0 && <span className="shrink-0 rounded-full bg-accent-soft px-1.5 text-[10.5px] font-semibold text-accent">{n}</span>}
      </Link>
      <FavoriteButton
        slug={slug}
        className={`absolute top-1/2 -translate-y-1/2 transition-opacity ${fav ? "" : "opacity-0 focus:opacity-100 group-hover:opacity-100"}`}
        style={{ right: 38 }}
      />
      <button
        onClick={() => openDialog({ type: "entry", defaults: { tech: slug, kind: "project" } })}
        className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-faint opacity-0 transition-all hover:bg-accent hover:text-accent-fg group-hover:opacity-100"
        title={`Create a project on ${name}`}
      >
        <PlusIcon size={14} />
      </button>
    </div>
  );
}

/** The signed-in user's starred technologies, at the top of the Library. */
function FavoritesSection() {
  const favorites = useFavorites();
  if (!favorites.length) return null;
  return (
    <section className="mt-10">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold">
          <StarIcon size={15} style={{ color: STAR, fill: STAR }} /> Your favorites
        </h2>
        <span className="text-xs text-muted">
          {favorites.length} starred · click the star again to remove
        </span>
      </div>
      <div className="stagger grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {favorites.map((slug) => (
          <TechTile key={slug} slug={slug} name={techName(slug)} />
        ))}
      </div>
    </section>
  );
}

export function LibraryBrowser() {
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase();
  const results = query ? ALL_TECH.filter((t) => t.name.toLowerCase().includes(query)) : [];
  const categoryHits = query ? CATEGORIES.filter((c) => c.name.toLowerCase().includes(query)) : [];

  return (
    <>
      <div className="relative">
        <SearchIcon size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-faint" />
        <input
          className="h-12 w-full rounded-2xl border border-line bg-panel pl-11 pr-10 text-[14px] shadow-[0_1px_2px_rgb(0_0_0/0.03)] outline-none transition-colors placeholder:text-faint focus:border-accent"
          placeholder={`Search ${ALL_TECH.length} technologies across ${CATEGORIES.length} categories…`}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        {q && (
          <button className="icon-btn absolute right-3 top-1/2 -translate-y-1/2" onClick={() => setQ("")} aria-label="Clear">
            <XIcon size={15} />
          </button>
        )}
      </div>

      {query ? (
        <section className="mt-6">
          <div className="mb-3 text-[13px] text-muted">
            {results.length} technolog{results.length === 1 ? "y" : "ies"} matching “{q}”
          </div>
          {categoryHits.length > 0 && (
            <div className="mb-4 flex flex-wrap gap-2">
              {categoryHits.map((c) => (
                <Link key={c.slug} href={`/technologies/${c.slug}`} className="badge h-7 gap-1.5 px-2.5 hover:border-accent hover:text-fg">
                  <CategoryIcon slug={c.slug} size={13} /> {c.name}
                </Link>
              ))}
            </div>
          )}
          <div className="stagger grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {results.slice(0, 120).map((t) => (
              <TechTile key={t.slug} slug={t.slug} name={t.name} />
            ))}
          </div>
        </section>
      ) : (
        <>
          <FavoritesSection />
          <section className="mt-10">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-[15px] font-semibold">Learning spaces</h2>
              <span className="text-xs text-muted">Guided paths, labs and source code</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {TECHNOLOGIES.map((t) => (
                <Link
                  key={t.slug}
                  href={`/${t.slug}`}
                  className="group rounded-xl border border-line bg-panel p-4 transition-all hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-pop"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-soft text-accent">
                      <TechIcon slug={t.slug} size={17} />
                    </span>
                    {t.labReady && <span className="badge border-accent/40 text-accent">Lab</span>}
                  </div>
                  <div className="mt-3 text-[13.5px] font-semibold">{t.name}</div>
                  <div className="mt-0.5 line-clamp-2 text-xs text-muted">{t.summary}</div>
                </Link>
              ))}
            </div>
          </section>

          {GROUPS.map((g) => (
          <section key={g.name} id={g.id} className="mt-10 scroll-mt-24">
            <div className="relative overflow-hidden rounded-2xl bg-accent p-5 text-accent-fg md:p-6">
              <div
                aria-hidden
                className="pointer-events-none absolute rounded-full"
                style={{ width: 360, height: 360, right: -110, top: -190, background: "color-mix(in srgb, white 14%, transparent)" }}
              />
              <div className="relative mb-4 flex flex-wrap items-end justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span
                    className="flex h-10 w-10 items-center justify-center rounded-xl"
                    style={{ background: "color-mix(in srgb, var(--accent-fg) 16%, transparent)" }}
                  >
                    <CategoryIcon slug={g.icon} size={20} />
                  </span>
                  <div>
                    <h2 className="text-[17px] font-bold tracking-tight">{g.name}</h2>
                    <div className="text-[12.5px]" style={{ opacity: 0.85 }}>
                      {g.cats.length} subcategories · {g.techCount} technologies, {g.blurb}
                    </div>
                  </div>
                </div>
              </div>
              <div className="relative grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {g.cats.map((c) => (
                  <Link
                    key={c.slug}
                    href={`/technologies/${c.slug}`}
                    className="group flex items-center gap-3 rounded-xl bg-panel p-3 text-fg transition-all hover:-translate-y-0.5 hover:shadow-pop"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                      <CategoryIcon slug={c.slug} size={15} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 block text-[13px] font-semibold leading-snug">{c.name}</span>
                      <span className="text-[11.5px] text-muted">{c.items.length} technologies</span>
                    </span>
                    <ArrowRightIcon size={13} className="shrink-0 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-accent" />
                  </Link>
                ))}
              </div>
            </div>
          </section>
          ))}

          <section className="mt-10">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-[15px] font-semibold">All technologies</h2>
              <span className="text-xs text-muted">
                {ALL_TECH.length} technologies · {CATEGORIES.length} categories
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {otherCats.map((c) => (
                <Link
                  key={c.slug}
                  href={`/technologies/${c.slug}`}
                  className="group flex flex-col rounded-xl border border-line bg-panel p-4 transition-all hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-pop"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-panel-2 text-muted transition-colors group-hover:border-accent group-hover:bg-accent group-hover:text-accent-fg">
                      <CategoryIcon slug={c.slug} size={17} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-semibold">{c.name}</span>
                      <span className="text-xs text-muted">{c.items.length} technologies</span>
                    </span>
                    <ArrowRightIcon size={15} className="text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-accent" />
                  </div>
                  <div className="mt-3 line-clamp-2 text-xs leading-relaxed text-faint">{c.items.slice(0, 9).join(" · ")}</div>
                </Link>
              ))}
            </div>
          </section>
        </>
      )}
    </>
  );
}

/** Big topic areas shown as their own highlighted sections above the plain category list. */
const GROUPS = [
  { id: "ai", name: AI_GROUP, icon: "ai-ml", blurb: "from fundamentals to agents and MCP" },
  { id: "cyber", name: CYBER_GROUP, icon: "security", blurb: "from fundamentals and ethical hacking to forensics, cloud and certifications" },
  { id: "quant", name: QUANT_GROUP, icon: "quant-fundamentals", blurb: "from markets and stochastic calculus to pricing, trading and risk" },
  { id: "specialized", name: SPECIALIZED_GROUP, icon: "quantum-computing", blurb: "from quantum, robotics and XR to compilers, chips and FinTech" },
].map((g) => {
  const cats = CATEGORIES.filter((c) => c.group === g.name);
  return { ...g, cats, techCount: new Set(cats.flatMap((c) => c.items.map(techSlug))).size };
});
const otherCats = CATEGORIES.filter((c) => !c.group);

export function CategoryBody({ slug }: { slug: string }) {
  const cat = getCategory(slug)!;
  const [q, setQ] = useState("");
  const items = cat.items.filter((n) => n.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-60 flex-1">
          <SearchIcon size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
          <input className="input h-10 rounded-xl pl-9" placeholder={`Filter ${cat.name}…`} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {slug === "dsa" && (
          <Link href="/dsa" className="btn h-10 rounded-xl">
            <ListChecksIcon size={14} className="text-accent" /> Practice LeetCode by pattern
          </Link>
        )}
        {cat.space && getTech(cat.space) && (
          <Link href={`/${cat.space}`} className="btn h-10 rounded-xl">
            <TechIcon slug={cat.space} size={14} className="text-accent" /> Open the {getTech(cat.space)!.name} learning space
          </Link>
        )}
      </div>
      <div className="stagger mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((name) => {
          const t = getCatalogTech(techSlug(name));
          return t ? <TechTile key={t.slug} slug={t.slug} name={t.name} /> : null;
        })}
      </div>
    </>
  );
}

export function TechBody({ slug }: { slug: string }) {
  const tech = getCatalogTech(slug)!;
  const { entries } = useData();
  const hydrated = useHydrated();
  const mine = entries.filter((e) => e.tech === slug);
  const cats = tech.categories.map((c) => getCategory(c)!);
  const related = cats
    .flatMap((c) => c.items)
    .filter((n, i, a) => n !== tech.name && a.indexOf(n) === i)
    .slice(0, 18);
  const space = getTech(slug) ?? (cats[0].space ? getTech(cats[0].space) : undefined);

  return (
    <>
      <section className="relative overflow-hidden rounded-2xl border border-line bg-panel p-7 sm:p-9">
        <div className="absolute -right-20 -top-24 h-72 w-72 rounded-full bg-accent-soft blur-3xl" />
        <div className="relative flex flex-wrap items-start gap-6">
          <span className="art-float flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-accent text-accent-fg shadow-pop">
            <TechIcon slug={slug} size={30} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap gap-1.5">
              {cats.map((c) => (
                <Link key={c.slug} href={`/technologies/${c.slug}`} className="badge h-6 gap-1 bg-panel hover:border-accent hover:text-fg">
                  <CategoryIcon slug={c.slug} size={12} /> {c.name}
                </Link>
              ))}
            </div>
            <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{tech.name}</h1>
            <p className="mt-2 max-w-xl text-[14px] text-muted">
              Build a project on {tech.name}: add the main image, a video walkthrough, the GitHub repo and the live deploy link — then track it on
              your roadmap and streak.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <button className="btn-primary h-9 px-4" onClick={() => openDialog({ type: "entry", defaults: { tech: slug, kind: "project" } })}>
                <PlusIcon size={15} /> Create a project on {tech.name}
              </button>
              <button className="btn h-9" onClick={() => openDialog({ type: "entry", defaults: { tech: slug, kind: "mini-project" } })}>
                Mini project
              </button>
              <button className="btn h-9" onClick={() => openDialog({ type: "entry", defaults: { tech: slug, kind: "topic" } })}>
                Study as a topic
              </button>
              <FavoriteButton slug={slug} variant="button" />
              {space && (
                <Link href={`/${space.slug}`} className="btn h-9">
                  <TechIcon slug={space.slug} size={14} className="text-accent" /> {space.name} learning space
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="mt-10">
        <h2 className="mb-4 text-[15px] font-semibold">
          Your {tech.name} work {hydrated && <span className="font-normal text-muted">· {mine.length}</span>}
        </h2>
        {hydrated && mine.length === 0 ? (
          <button
            onClick={() => openDialog({ type: "entry", defaults: { tech: slug, kind: "project" } })}
            className="flex w-full flex-col items-center gap-2 rounded-2xl border border-dashed border-line-strong px-6 py-12 text-center transition-colors hover:border-accent"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <PlusIcon size={18} />
            </span>
            <span className="text-[14px] font-semibold">Start your first {tech.name} project</span>
            <span className="text-[13px] text-muted">It counts toward today&apos;s streak.</span>
          </button>
        ) : (
          <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {mine.map((e) => (
              <ProjectCard key={e.id} entry={e} />
            ))}
          </div>
        )}
      </section>

      {related.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-3 text-[15px] font-semibold">Related technologies</h2>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((name) => {
              const t = ALL_TECH.find((x) => x.name === name)!;
              return <TechTile key={t.slug} slug={t.slug} name={t.name} />;
            })}
          </div>
        </section>
      )}
    </>
  );
}
