"use client";

import { CheckIcon, Clock3Icon, UserCheckIcon, UserPlusIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import { refreshBadges } from "@/lib/me";
import { toast } from "@/lib/ui";

export type FollowState = "none" | "pending" | "accepted";
export type Person = {
  id: string;
  username: string;
  name: string;
  bio: string;
  image: string;
  createdAt?: string;
  following: FollowState;
  followedBy: FollowState;
};

const HUES = [262, 200, 150, 25, 330, 280, 180, 45];

/** Profile photo, or coloured initials. */
export function Avatar({ user, size = 36, className = "" }: { user: { name: string; image?: string; username?: string }; size?: number; className?: string }) {
  const initials =
    user.name
      .split(/\s+/)
      .map((w) => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "?";
  if (user.image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={user.image}
        alt=""
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        className={`shrink-0 rounded-full border border-line object-cover ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }
  const seed = [...(user.username ?? user.name)].reduce((a, c) => a + c.charCodeAt(0), 0);
  const hue = HUES[seed % HUES.length];
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full font-semibold ${className}`}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.38,
        background: `hsl(${hue} 70% 92%)`,
        color: `hsl(${hue} 60% 35%)`,
      }}
    >
      {initials}
    </span>
  );
}

/** Follow / Requested / Following / Follow back / Accept — one button for every relationship state. */
export function FollowButton({
  person,
  onChange,
  size = "md",
}: {
  person: Pick<Person, "id" | "name" | "following" | "followedBy">;
  onChange?: (patch: Partial<Person>) => void;
  size?: "sm" | "md";
}) {
  const [busy, setBusy] = useState(false);
  const h = size === "sm" ? "h-8 px-3 text-[12.5px]" : "h-9 px-4";

  async function run(fn: () => Promise<Partial<Person>>) {
    setBusy(true);
    try {
      onChange?.(await fn());
      void refreshBadges();
    } catch (err) {
      toast((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const follow = () =>
    run(async () => {
      const r = await api<{ status: FollowState }>("/api/social/follow", { body: { userId: person.id } });
      toast(r.status === "accepted" ? `You follow ${person.name} now` : `Request sent to ${person.name}`);
      return { following: r.status };
    });
  const unfollow = () =>
    run(async () => {
      await api("/api/social/follow", { method: "DELETE", body: { userId: person.id } });
      return { following: "none" };
    });
  const respond = (action: "accept" | "decline") =>
    run(async () => {
      await api("/api/social/requests", { body: { userId: person.id, action } });
      return { followedBy: action === "accept" ? "accepted" : "none" };
    });

  if (person.followedBy === "pending") {
    return (
      <div className="flex items-center gap-1.5">
        <button className={`btn-primary ${h}`} disabled={busy} onClick={() => respond("accept")}>
          <CheckIcon size={14} /> Accept
        </button>
        <button className={`btn ${h}`} disabled={busy} onClick={() => respond("decline")} title="Decline">
          <XIcon size={14} />
        </button>
      </div>
    );
  }
  if (person.following === "accepted") {
    return (
      <button className={`btn group/f ${h}`} disabled={busy} onClick={unfollow}>
        <UserCheckIcon size={14} className="group-hover/f:hidden" />
        <span className="group-hover/f:hidden">Following</span>
        <span className="hidden text-err group-hover/f:inline">Unfollow</span>
      </button>
    );
  }
  if (person.following === "pending") {
    return (
      <button className={`btn group/f ${h}`} disabled={busy} onClick={unfollow} title="Cancel request">
        <Clock3Icon size={14} />
        <span className="group-hover/f:hidden">Requested</span>
        <span className="hidden group-hover/f:inline">Cancel</span>
      </button>
    );
  }
  return (
    <button className={`btn-primary ${h}`} disabled={busy} onClick={follow}>
      <UserPlusIcon size={14} />
      {person.followedBy === "accepted" ? "Follow back" : "Follow"}
    </button>
  );
}

export function PersonCard({ person, onChange, extra }: { person: Person; onChange?: (p: Person) => void; extra?: React.ReactNode }) {
  return (
    <div className="panel flex items-center gap-3 p-3.5">
      <Link href={`/u/${person.username}`} className="flex min-w-0 flex-1 items-center gap-3">
        <Avatar user={person} size={44} />
        <span className="min-w-0">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-[14px] font-semibold">{person.name}</span>
            {person.followedBy === "accepted" && <span className="badge shrink-0 text-[10.5px]">Follows you</span>}
          </span>
          <span className="block truncate text-[12.5px] text-muted">@{person.username}</span>
          {person.bio && <span className="mt-0.5 block truncate text-[12.5px] text-muted">{person.bio}</span>}
        </span>
      </Link>
      {extra}
      <FollowButton person={person} size="sm" onChange={(patch) => onChange?.({ ...person, ...patch })} />
    </div>
  );
}
