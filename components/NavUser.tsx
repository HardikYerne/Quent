"use client";

import {
  BellIcon,
  CloudIcon,
  CloudOffIcon,
  InfoIcon,
  LogOutIcon,
  MessagesSquareIcon,
  SettingsIcon,
  ShieldIcon,
  UserIcon,
  UsersIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { timeAgo } from "@/lib/dates";
import { refreshBadges, signOut, useBadges, useMe } from "@/lib/me";
import { useSyncState } from "@/lib/store";
import { GithubIcon } from "./media";
import { Avatar, FollowButton, type Person } from "./social";

const REPO_URL = "https://github.com/HardikYerne/CICD-Pipeline";
const ICON_BTN = "relative flex h-9 w-9 items-center justify-center rounded-xl text-fg/80 transition-colors hover:bg-hover hover:text-fg";

function Count({ n }: { n: number }) {
  if (!n) return null;
  return (
    <span className="absolute -right-0.5 -top-0.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-accent-fg ring-2 ring-panel">
      {n > 99 ? "99+" : n}
    </span>
  );
}

/** Click-to-open popover anchored under its trigger. */
function Popover({ trigger, children, width = 340 }: { trigger: (open: boolean) => React.ReactNode; children: (close: () => void) => React.ReactNode; width?: number }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("mousedown", down);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("mousedown", down);
      window.removeEventListener("keydown", key);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative" onClick={(e) => (e.target as HTMLElement).closest("[data-trigger]") && setOpen((o) => !o)}>
      {trigger(open)}
      {open && (
        <div className="menu-enter absolute right-0 top-full z-50 mt-3 rounded-2xl border border-line-strong bg-panel p-2 shadow-pop" style={{ width }}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

export function SyncDot() {
  const s = useSyncState();
  if (s === "idle") return null;
  const label = { loading: "Loading your data…", saving: "Saving…", saved: "All changes saved", offline: "Offline — changes will sync when you're back", error: "Couldn't save — retrying" }[s];
  const bad = s === "offline" || s === "error";
  return (
    <span className={`hidden h-9 w-7 items-center justify-center sm:flex ${bad ? "text-err" : "text-faint"}`} title={label}>
      {bad ? <CloudOffIcon size={15} /> : <CloudIcon size={15} className={s === "saving" || s === "loading" ? "animate-pulse text-accent" : ""} />}
    </span>
  );
}

export function ChatLink() {
  const b = useBadges();
  if (useMe() === null) return null;
  return (
    <Link href="/chat" className={ICON_BTN} title="Chat">
      <MessagesSquareIcon size={16} />
      <Count n={b.chat} />
    </Link>
  );
}

type Notification = { id: string; type: "follow_request" | "follow_accepted" | "new_follower" | "note"; read: boolean; createdAt: string; from: Person };

const TEXT: Record<Notification["type"], string> = {
  follow_request: "wants to follow you",
  follow_accepted: "accepted your follow request",
  new_follower: "followed you back",
  note: "sent you a message",
};

export function NotificationBell() {
  const b = useBadges();
  const signedOut = useMe() === null;
  const [items, setItems] = useState<Notification[] | null>(null);

  async function load() {
    try {
      const r = await api<{ notifications: Notification[] }>("/api/notifications");
      setItems(r.notifications);
      if (r.notifications.some((n) => !n.read)) {
        await api("/api/notifications", { body: {} });
        void refreshBadges();
      }
    } catch {
      setItems([]);
    }
  }

  if (signedOut) return null;
  return (
    <Popover
      width={380}
      trigger={(open) => (
        <button data-trigger className={`${ICON_BTN} ${open ? "bg-hover text-fg" : ""}`} title="Notifications" onClick={() => !open && load()}>
          <BellIcon size={16} />
          <Count n={b.notifications + b.requests} />
        </button>
      )}
    >
      {(close) => (
        <div>
          <div className="flex items-center justify-between px-2 pb-2 pt-1">
            <span className="text-[14px] font-semibold">Notifications</span>
            <Link href="/people?tab=requests" onClick={close} className="text-[12px] font-medium text-accent hover:underline">
              Follow requests{b.requests ? ` (${b.requests})` : ""}
            </Link>
          </div>
          <div className="max-h-[60vh] overflow-y-auto">
            {items === null ? (
              <p className="px-2 py-6 text-center text-[13px] text-muted">Loading…</p>
            ) : items.length === 0 ? (
              <p className="px-2 py-8 text-center text-[13px] text-muted">You&apos;re all caught up.</p>
            ) : (
              items.map((n) => (
                <div key={n.id} className={`flex items-start gap-2.5 rounded-xl p-2 ${n.read ? "" : "bg-accent-soft"}`}>
                  <Link href={n.type === "note" ? `/chat?with=${n.from.username}` : `/u/${n.from.username}`} onClick={close}>
                    <Avatar user={n.from} size={36} />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={n.type === "note" ? `/chat?with=${n.from.username}` : `/u/${n.from.username}`}
                      onClick={close}
                      className="block text-[13px] leading-snug"
                    >
                      <span className="font-semibold">{n.from.name}</span> <span className="text-muted">{TEXT[n.type]}</span>
                    </Link>
                    <div className="text-[11.5px] text-faint">{timeAgo(n.createdAt)}</div>
                    {(n.type === "follow_request" || (n.type === "follow_accepted" && n.from.following === "none")) && (
                      <div className="mt-1.5">
                        <FollowButton
                          person={n.from}
                          size="sm"
                          onChange={(patch) => setItems((all) => all?.map((x) => (x.id === n.id ? { ...x, from: { ...x.from, ...patch } } : x)) ?? null)}
                        />
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </Popover>
  );
}

export function UserMenu() {
  const me = useMe();
  const path = usePathname();
  if (me === null)
    return (
      <Link href={`/login?next=${encodeURIComponent(path)}`} className="btn-primary ml-1 h-9 px-4">
        Sign in
      </Link>
    );
  if (!me) return <span className="h-8 w-8 animate-pulse rounded-full bg-hover" />;
  const item = "flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] hover:bg-hover";
  return (
    <Popover
      width={250}
      trigger={(open) => (
        <button data-trigger className={`ml-1 rounded-full ring-2 transition ${open ? "ring-accent" : "ring-transparent hover:ring-line-strong"}`} title="Account">
          <Avatar user={me} size={32} />
        </button>
      )}
    >
      {(close) => (
        <div onClick={close}>
          <Link href={`/u/${me.username}`} className="flex items-center gap-2.5 rounded-xl p-2 hover:bg-hover">
            <Avatar user={me} size={40} />
            <span className="min-w-0">
              <span className="block truncate text-[14px] font-semibold">{me.name}</span>
              <span className="block truncate text-[12px] text-muted">@{me.username}</span>
            </span>
          </Link>
          <div className="my-1.5 h-px bg-line" />
          <Link href={`/u/${me.username}`} className={item}>
            <UserIcon size={15} className="text-muted" /> Your profile
          </Link>
          <Link href="/people" className={item}>
            <UsersIcon size={15} className="text-muted" /> People
          </Link>
          <Link href="/settings" className={item}>
            <SettingsIcon size={15} className="text-muted" /> Settings & privacy
          </Link>
          {me.role === "admin" && (
            <Link href="/admin" className={`${item} text-accent`}>
              <ShieldIcon size={15} /> Admin panel
            </Link>
          )}
          <div className="my-1.5 h-px bg-line" />
          <Link href="/about" className={item}>
            <InfoIcon size={15} className="text-muted" /> About Quant
          </Link>
          <a href={REPO_URL} target="_blank" rel="noreferrer" className={item}>
            <GithubIcon size={15} className="text-muted" /> Source code
          </a>
          <button className={`${item} w-full text-err`} onClick={() => signOut()}>
            <LogOutIcon size={15} /> Sign out
          </button>
        </div>
      )}
    </Popover>
  );
}
