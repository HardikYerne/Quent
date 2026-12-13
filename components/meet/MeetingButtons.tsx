"use client";

import { CalendarPlusIcon, CodeXmlIcon, VideoIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { NewRoomDialog } from "@/components/code/NewRoomDialog";
import { api } from "@/lib/api";
import { TEMPLATE_LABELS } from "@/lib/room";
import { toast } from "@/lib/ui";

/** "Start call", "Schedule" and "Code together" buttons for a chat, group or channel header. */
export function MeetingButtons({ convId, title }: { convId: string; title: string }) {
  const [scheduling, setScheduling] = useState(false);
  const [coding, setCoding] = useState(false);
  const router = useRouter();
  async function start() {
    try {
      const r = await api<{ id: string }>("/api/meetings", { body: { conv: convId, title } });
      router.push(`/meet/${r.id}`);
    } catch (e) {
      toast((e as Error).message);
    }
  }
  return (
    <>
      <button className="icon-btn" onClick={start} title="Start a call" aria-label="Start a call">
        <VideoIcon size={16} />
      </button>
      <button className="icon-btn" onClick={() => setScheduling(true)} title="Schedule a meeting" aria-label="Schedule a meeting">
        <CalendarPlusIcon size={16} />
      </button>
      <button className="icon-btn" onClick={() => setCoding(true)} title="Code together" aria-label="Code together">
        <CodeXmlIcon size={16} />
      </button>
      {scheduling && <ScheduleDialog convId={convId} onClose={() => setScheduling(false)} />}
      {coding && <NewRoomDialog conv={convId} onClose={() => setCoding(false)} />}
    </>
  );
}

function localInput(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function ScheduleDialog({ convId, onClose }: { convId: string; onClose: () => void }) {
  const soon = new Date(Date.now() + 60 * 60_000);
  soon.setMinutes(0, 0, 0);
  const [title, setTitle] = useState("");
  const [when, setWhen] = useState(localInput(soon));
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center bg-overlay p-4 pt-[12vh]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="menu-enter w-full max-w-md rounded-2xl border border-line-strong bg-panel shadow-pop" role="dialog" aria-label="Schedule a meeting">
        <div className="flex h-12 items-center justify-between border-b border-line px-5">
          <h2 className="text-[15px] font-semibold">Schedule a meeting</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <XIcon size={15} />
          </button>
        </div>
        <div className="space-y-3 p-5">
          <input autoFocus className="input h-10 w-full" placeholder="Title (e.g. Weekly study session)" maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} />
          <input type="datetime-local" className="input h-10 w-full" value={when} onChange={(e) => setWhen(e.target.value)} />
          <textarea className="input w-full resize-none py-2" rows={3} placeholder="Agenda (optional)" maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} />
          <p className="text-[12px] text-muted">An invitation card is posted in this chat. Everyone in it can join with audio, video and screen sharing.</p>
        </div>
        <div className="flex justify-end gap-2 border-t border-line p-4">
          <button className="btn h-9" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn-primary h-9"
            disabled={busy || !title.trim() || !when}
            onClick={async () => {
              setBusy(true);
              try {
                await api("/api/meetings", { body: { conv: convId, title, description, scheduledFor: new Date(when).toISOString() } });
                toast("Meeting scheduled");
                onClose();
              } catch (e) {
                toast((e as Error).message);
                setBusy(false);
              }
            }}
          >
            Schedule
          </button>
        </div>
      </div>
    </div>
  );
}

/** The invitation card shown in the chat. */
export function MeetingCard({ meeting, mine }: { meeting: { id: string; title: string; scheduledFor: string | null }; mine: boolean }) {
  const when = meeting.scheduledFor ? new Date(meeting.scheduledFor) : null;
  return (
    <div className="m-1.5 w-[280px] max-w-full rounded-xl bg-panel p-3 text-fg">
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
          <VideoIcon size={17} />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[13.5px] font-semibold">{meeting.title}</span>
          <span className="block text-[12px] text-muted">
            {when ? when.toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : mine ? "You started a call" : "Call started"}
          </span>
        </span>
      </div>
      <Link href={`/meet/${meeting.id}`} className="btn-primary mt-3 h-8 w-full justify-center text-[12.5px]">
        Join meeting
      </Link>
    </div>
  );
}

/** A shared code room, shown in the chat. */
export function RoomCard({ room }: { room: { id: string; title: string; tech: string | null } }) {
  return (
    <div className="m-1.5 w-[280px] max-w-full rounded-xl bg-panel p-3 text-fg">
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
          <CodeXmlIcon size={17} />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[13.5px] font-semibold">{room.title}</span>
          <span className="block text-[12px] text-muted">Code room · {TEMPLATE_LABELS[room.tech ?? ""] ?? "Project"}</span>
        </span>
      </div>
      <Link href={`/code/${room.id}`} className="btn-primary mt-3 h-8 w-full justify-center text-[12.5px]">
        Open and code together
      </Link>
    </div>
  );
}
