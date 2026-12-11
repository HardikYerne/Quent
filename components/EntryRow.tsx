import Link from "next/link";
import { timeAgo } from "@/lib/dates";
import { KINDS, type Entry } from "@/lib/store";
import { techName } from "@/lib/technologies";
import { KindIcon, StatusIcon, TechIcon } from "./icons";

/** One line in a list of work items, Linear-style. */
export function EntryRow({ entry, first }: { entry: Entry; first?: boolean }) {
  return (
    <Link
      href={`/projects/${entry.id}`}
      className={`group flex h-11 items-center gap-3 px-4 text-[13px] transition-colors hover:bg-hover ${first ? "" : "border-t border-line"}`}
    >
      <StatusIcon status={entry.status} />
      <span className="min-w-0 flex-1 truncate">
        <span className="font-medium">{entry.title}</span>
        {entry.description && <span className="ml-2 text-muted">{entry.description}</span>}
      </span>
      {entry.tags.slice(0, 2).map((t) => (
        <span key={t} className="badge hidden md:inline-flex">
          {t}
        </span>
      ))}
      <span className="hidden w-28 items-center gap-1.5 text-xs text-muted sm:flex">
        <KindIcon kind={entry.kind} size={13} />
        {KINDS[entry.kind]}
      </span>
      <span className="hidden w-32 items-center gap-1.5 truncate text-xs text-muted lg:flex">
        <TechIcon slug={entry.tech} size={13} />
        {techName(entry.tech)}
      </span>
      <span className="w-14 text-right text-xs text-faint">{timeAgo(entry.updatedAt)}</span>
    </Link>
  );
}
