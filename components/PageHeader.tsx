"use client";

import { ChevronRightIcon } from "lucide-react";
import Link from "next/link";

export type Crumb = { label: string; href?: string };

/** Breadcrumbs on the left, page actions on the right. `wide` spans the full width (editors). */
export function PageHeader({ crumbs, children, wide }: { crumbs: Crumb[]; children?: React.ReactNode; wide?: boolean }) {
  return (
    <header className="shrink-0 px-4 lg:px-8">
      <div className={`mx-auto flex h-14 items-center gap-2 ${wide ? "" : "max-w-6xl"}`}>
        <nav className="flex min-w-0 items-center gap-1.5 font-mono text-[12px] uppercase tracking-[0.04em]">
          {crumbs.map((c, i) => (
            <span key={i} className="flex min-w-0 items-center gap-1.5">
              {i > 0 && <ChevronRightIcon size={12} className="shrink-0 text-faint" />}
              {c.href ? (
                <Link href={c.href} className="truncate text-muted hover:text-fg">
                  {c.label}
                </Link>
              ) : (
                <span className="truncate font-medium text-fg">{c.label}</span>
              )}
            </span>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">{children}</div>
      </div>
    </header>
  );
}

export function PageBody({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className="px-4 lg:px-8">
      <div className={`mx-auto w-full max-w-6xl pb-12 pt-2 ${className}`}>{children}</div>
    </div>
  );
}
