"use client";

import { CornerDownLeftIcon } from "lucide-react";
import { useState } from "react";
import { dateKey } from "@/lib/dates";
import { logContribution, useData } from "@/lib/store";
import { toast } from "@/lib/ui";

/** Log what you worked on today (or a past day you forgot to log). */
export function QuickLog({ allowDate = false, id }: { allowDate?: boolean; id?: string }) {
  const { entries } = useData();
  const [message, setMessage] = useState("");
  const [date, setDate] = useState(dateKey());
  const [entryId, setEntryId] = useState("");

  function submit(e: React.SyntheticEvent) {
    e.preventDefault();
    if (!message.trim()) return;
    logContribution(message, { date: allowDate ? date : undefined, entryId: entryId || undefined });
    setMessage("");
    toast("Contribution logged");
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <div className="relative">
        <input
          id={id}
          className="input h-9 pr-9"
          placeholder="What did you learn or build?"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
        <button
          className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded text-faint transition-colors hover:bg-hover hover:text-fg disabled:opacity-40"
          disabled={!message.trim()}
          aria-label="Log"
        >
          <CornerDownLeftIcon size={14} />
        </button>
      </div>
      {(allowDate || entries.length > 0) && (
        <div className="flex flex-wrap gap-2">
          {allowDate && (
            <input type="date" className="input w-auto" value={date} max={dateKey()} onChange={(e) => setDate(e.target.value || dateKey())} />
          )}
          {entries.length > 0 && (
            <select className="input w-auto max-w-full flex-1" value={entryId} onChange={(e) => setEntryId(e.target.value)}>
              <option value="">No linked project</option>
              {entries.map((en) => (
                <option key={en.id} value={en.id}>
                  {en.title}
                </option>
              ))}
            </select>
          )}
        </div>
      )}
    </form>
  );
}
