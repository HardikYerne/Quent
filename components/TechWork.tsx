"use client";

import { PlusIcon } from "lucide-react";
import { KINDS, useData, type EntryKind } from "@/lib/store";
import { openDialog } from "@/lib/ui";
import { EntryRow } from "./EntryRow";
import { KindIcon } from "./icons";

/** The user's own projects / topics / notes for one technology. */
export function TechWork({ slug }: { slug: string }) {
  const { entries } = useData();
  const mine = entries.filter((e) => e.tech === slug);

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {(Object.keys(KINDS) as EntryKind[]).map((k) => (
          <button key={k} className="btn h-7 text-xs" onClick={() => openDialog({ type: "entry", defaults: { tech: slug, kind: k } })}>
            <KindIcon kind={k} size={13} /> {KINDS[k]}
          </button>
        ))}
      </div>
      {mine.length === 0 ? (
        <button
          className="flex w-full items-center gap-2 rounded-lg border border-dashed border-line-strong p-4 text-[13px] text-muted hover:text-fg"
          onClick={() => openDialog({ type: "entry", defaults: { tech: slug, kind: "topic" } })}
        >
          <PlusIcon size={14} /> Add a topic you are studying or a mini project you built
        </button>
      ) : (
        <div className="panel overflow-hidden">
          {mine.map((e, i) => (
            <EntryRow key={e.id} entry={e} first={i === 0} />
          ))}
        </div>
      )}
    </div>
  );
}
