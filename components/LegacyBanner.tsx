"use client";

import { UploadCloudIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LEGACY_KEY } from "@/lib/store";

/** Shown when work saved in this browser (before accounts) hasn't been imported yet. */
export function LegacyBanner() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    try {
      setShow(Boolean(localStorage.getItem(LEGACY_KEY)) && !sessionStorage.getItem("quant:legacy-dismissed"));
    } catch {}
  }, []);
  if (!show) return null;
  return (
    <div className="mb-5 flex items-center gap-3 rounded-2xl border border-accent bg-accent-soft px-4 py-3">
      <UploadCloudIcon size={18} className="shrink-0 text-accent" />
      <p className="flex-1 text-[13.5px]">
        <b>You have work saved in this browser.</b> Import it into your account so it&apos;s stored safely and shows on your profile.
      </p>
      <Link href="/settings?tab=account" className="btn-primary h-8 shrink-0 px-3 text-[12.5px]">
        Import now
      </Link>
      <button
        className="icon-btn"
        aria-label="Dismiss"
        onClick={() => {
          sessionStorage.setItem("quant:legacy-dismissed", "1");
          setShow(false);
        }}
      >
        <XIcon size={15} />
      </button>
    </div>
  );
}
