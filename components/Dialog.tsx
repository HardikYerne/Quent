"use client";

import { XIcon } from "lucide-react";
import { useEffect } from "react";

export function Dialog({
  open,
  onClose,
  title,
  width = "max-w-lg",
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  width?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-overlay p-4 pb-16 pt-[6vh]" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
        className={`menu-enter w-full ${width} rounded-xl border border-line bg-panel shadow-pop`}
      >
        <div className="flex h-11 items-center justify-between border-b border-line px-4">
          <h2 className="text-[13px] font-semibold">{title}</h2>
          <button className="icon-btn -mr-1.5" onClick={onClose} aria-label="Close">
            <XIcon size={15} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
