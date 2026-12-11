"use client";

import { XIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import { TEMPLATE_LABELS } from "@/lib/room";
import { toast } from "@/lib/ui";

const HINTS: Record<string, string> = {
  web: "Live preview in the browser",
  javascript: "Runs in the browser with a console",
  python: "Edit together, run locally",
  java: "Edit together, run locally",
  cpp: "Edit together, run locally",
  sql: "Schemas and queries",
  blank: "Notes or any language",
};

/**
 * Create a code room. With `conv`, a card is posted in that chat; with `community`, every member
 * of the community can open it. Without either, it's private until you share it.
 */
export function NewRoomDialog({ conv, community, onClose, newTab }: { conv?: string; community?: string; onClose: () => void; newTab?: boolean }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [tech, setTech] = useState("web");
  const [busy, setBusy] = useState(false);
  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center bg-overlay p-4 pt-[8vh]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="menu-enter w-full max-w-lg rounded-2xl border border-line-strong bg-panel shadow-pop" role="dialog" aria-label="New code room">
        <div className="flex h-12 items-center justify-between border-b border-line px-5">
          <h2 className="text-[15px] font-semibold">New code room</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <XIcon size={15} />
          </button>
        </div>
        <div className="space-y-4 p-5">
          <input autoFocus className="input h-10 w-full" placeholder="Project name" maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} />
          <div>
            <p className="mb-2 text-[12.5px] font-medium text-muted">Start from</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {Object.entries(TEMPLATE_LABELS).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTech(key)}
                  className={`rounded-xl border p-2.5 text-left transition-colors ${tech === key ? "border-accent bg-accent-soft" : "border-line hover:border-line-strong"}`}
                >
                  <span className="block text-[13px] font-semibold">{label}</span>
                  <span className="mt-0.5 block text-[11.5px] text-muted">{HINTS[key]}</span>
                </button>
              ))}
            </div>
          </div>
          <p className="text-[12px] text-muted">
            {conv
              ? "A card is posted in this chat. Everyone in it can edit together."
              : community
                ? "Every member of this community can open and edit it."
                : "Only you can open it until you share it in a chat or community."}
          </p>
        </div>
        <div className="flex justify-end gap-2 border-t border-line p-4">
          <button className="btn h-9" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn-primary h-9"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const r = await api<{ id: string }>("/api/rooms", { body: { title, tech, conv, community } });
                onClose();
                if (newTab) window.open(`/code/${r.id}`, "_blank", "noopener");
                else router.push(`/code/${r.id}`);
              } catch (e) {
                toast((e as Error).message);
                setBusy(false);
              }
            }}
          >
            {busy ? "Creating…" : "Create room"}
          </button>
        </div>
      </div>
    </div>
  );
}
