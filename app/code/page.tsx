"use client";

import { Code2Icon, PlusIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { NewRoomDialog } from "@/components/code/NewRoomDialog";
import { api } from "@/lib/api";
import { useMe } from "@/lib/me";
import { TEMPLATE_LABELS, type RoomListItem } from "@/lib/room";
import { timeAgo } from "@/lib/dates";

export default function CodeRoomsPage() {
  const me = useMe();
  const [rooms, setRooms] = useState<RoomListItem[] | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!me) return;
    api<{ rooms: RoomListItem[] }>("/api/rooms")
      .then((r) => setRooms(r.rooms))
      .catch(() => setRooms([]));
  }, [me]);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-6 lg:px-8">
      <div className="relative overflow-hidden rounded-3xl bg-accent p-7 text-accent-fg sm:p-9">
        <span className="absolute -right-16 -top-16 h-56 w-56 rounded-full" style={{ background: "color-mix(in srgb, var(--accent-fg) 10%, transparent)" }} />
        <h1 className="relative text-[26px] font-bold">Code rooms</h1>
        <p className="relative mt-1.5 max-w-xl text-[14px] opacity-85">
          Write code together in real time. See each other&apos;s cursors, run web projects instantly, and download everything to keep working in VS Code.
        </p>
        {me && (
          <button
            className="relative mt-5 inline-flex h-10 items-center gap-2 rounded-xl px-4 text-[13.5px] font-semibold"
            style={{ background: "var(--accent-fg)", color: "var(--accent)" }}
            onClick={() => setCreating(true)}
          >
            <PlusIcon size={16} /> New room
          </button>
        )}
      </div>

      {!me ? (
        <p className="mt-8 text-center text-[14px] text-muted">
          <Link href="/login?next=/code" className="font-semibold text-fg underline">
            Sign in
          </Link>{" "}
          to create and join code rooms.
        </p>
      ) : (
        <>
          <h2 className="mb-3 mt-8 text-[15px] font-semibold">Your rooms</h2>
          {rooms === null ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="panel h-[88px] animate-pulse" />
              ))}
            </div>
          ) : rooms.length === 0 ? (
            <div className="panel flex flex-col items-center px-6 py-10 text-center">
              <Code2Icon size={28} className="text-faint" />
              <p className="mt-3 text-[14px] font-semibold">No code rooms yet</p>
              <p className="mt-1 max-w-sm text-[13px] text-muted">Create one here, or start one from any chat or community to code with friends.</p>
              <button className="btn-primary mt-4 h-9" onClick={() => setCreating(true)}>
                <PlusIcon size={15} /> New room
              </button>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {rooms.map((r) => (
                <RoomCard key={r.id} room={r} mine={r.owner === me.id} />
              ))}
            </div>
          )}
        </>
      )}
      {creating && <NewRoomDialog onClose={() => setCreating(false)} />}
    </div>
  );
}

function RoomCard({ room, mine }: { room: RoomListItem; mine: boolean }) {
  return (
    <Link href={`/code/${room.id}`} className="panel flex gap-3 p-4 transition-colors hover:border-line-strong">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
        <Code2Icon size={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-semibold">{room.title}</span>
        <span className="mt-0.5 block text-[12px] text-muted">{TEMPLATE_LABELS[room.tech] ?? room.tech}</span>
        <span className="mt-1 block text-[11.5px] text-faint">
          {mine ? "Yours" : "Shared with you"} · edited {timeAgo(room.updatedAt)}
        </span>
      </span>
    </Link>
  );
}
