"use client";

import { CheckIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { loadMe, refreshBadges, useMe } from "@/lib/me";
import { isPublicPath } from "@/lib/public-routes";
import { loadUserData, resetData } from "@/lib/store";
import { closeDialog, setTheme, useUI } from "@/lib/ui";
import { CommandPalette } from "./CommandPalette";
import { GlobalDialogs } from "./dialogs";
import { TopNav } from "./TopNav";

/** Pages that render without the app chrome (their own layout). */
const BARE = (path: string) => path === "/login" || path.startsWith("/admin");

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const me = useMe();
  const bare = BARE(path);

  useEffect(() => {
    void loadMe();
    // one-time move of a theme saved before it lived in a cookie
    try {
      if (!document.cookie.includes("quant-theme=") && localStorage.getItem("elh-theme") === "dev") setTheme("dev");
    } catch {}
  }, []);

  useEffect(() => {
    if (me) {
      void loadUserData(me.id);
      void refreshBadges();
      const t = setInterval(() => document.visibilityState === "visible" && refreshBadges(), 30_000);
      const onFocus = () => refreshBadges();
      window.addEventListener("focus", onFocus);
      return () => {
        clearInterval(t);
        window.removeEventListener("focus", onFocus);
      };
    }
    if (me === null) {
      resetData();
      if (!bare && !isPublicPath(path)) router.replace(`/login${path === "/" ? "" : `?next=${encodeURIComponent(path)}`}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.id, me === null]);

  // Guests browsing public pages: anything that creates something asks them to sign in first.
  const { dialog } = useUI();
  useEffect(() => {
    if (me === null && dialog) {
      closeDialog();
      router.push(`/login?next=${encodeURIComponent(path)}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me, dialog]);

  if (bare) {
    return (
      <>
        {children}
        <Toaster />
      </>
    );
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-bg">
      <TopNav />
      <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">{children}</main>
      <GlobalDialogs />
      <CommandPalette />
      <Toaster />
    </div>
  );
}

function Toaster() {
  const { toasts } = useUI();
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[80] flex flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="animate-pop pointer-events-auto flex items-center gap-2.5 rounded-lg border border-line bg-panel px-3.5 py-2.5 text-[13px] shadow-pop"
        >
          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-ok text-panel">
            <CheckIcon size={11} strokeWidth={3} />
          </span>
          {t.message}
          {t.href && (
            <Link href={t.href} className="ml-2 font-medium text-accent hover:underline">
              View
            </Link>
          )}
        </div>
      ))}
    </div>
  );
}
