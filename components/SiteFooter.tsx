import { ArrowUpRightIcon, InfoIcon, LifeBuoyIcon, MailIcon } from "lucide-react";
import Link from "next/link";
import { Logo } from "./Logo";

const SUPPORT_EMAIL = "midsoftglobal@gmail.com";

const EXPLORE = [
  { href: "/technologies", label: "Library" },
  { href: "/communities", label: "Communities" },
  { href: "/code", label: "Code rooms" },
  { href: "/chat", label: "Chat" },
  { href: "/assistant", label: "Assistant" },
];

/** Bottom of the home page: about, support contact and credits. */
export function SiteFooter() {
  return (
    <footer className="mt-14 overflow-hidden rounded-3xl border border-line bg-panel shadow-pop">
      <div className="grid gap-8 p-6 sm:p-8 md:grid-cols-[1.4fr_1fr_0.8fr]">
        <div>
          <Logo />
          <p className="mt-3 max-w-sm text-[13.5px] leading-relaxed text-muted">
            Quant is a learning platform for engineers: explore technologies, build projects, plan roadmaps, and learn together with chat, meetings and live code rooms.
          </p>
          <Link href="/about" className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-accent hover:underline">
            <InfoIcon size={14} /> About Quant
          </Link>
        </div>

        <div>
          <h2 className="flex items-center gap-2 text-[13px] font-semibold">
            <LifeBuoyIcon size={15} className="text-accent" /> Contact support
          </h2>
          <p className="mt-2 text-[13px] text-muted">Questions, feedback or found a bug? Write to us and we&apos;ll get back to you.</p>
          <a
            href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Quant support")}`}
            className="mt-3 inline-flex max-w-full items-center gap-2 rounded-xl border border-line bg-panel-2 px-3 py-2 text-[13px] font-medium transition-colors hover:border-accent hover:text-accent"
          >
            <MailIcon size={15} className="shrink-0" />
            <span className="truncate">{SUPPORT_EMAIL}</span>
          </a>
        </div>

        <nav aria-label="Explore">
          <h2 className="text-[13px] font-semibold">Explore</h2>
          <ul className="mt-2 space-y-1.5">
            {EXPLORE.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="group inline-flex items-center gap-1 text-[13px] text-muted hover:text-fg">
                  {l.label}
                  <ArrowUpRightIcon size={12} className="opacity-0 transition-opacity group-hover:opacity-100" />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="flex flex-col items-center justify-between gap-3 border-t border-line bg-panel-2 px-6 py-4 text-[12.5px] text-muted sm:flex-row sm:px-8">
        <span>© {new Date().getFullYear()} Quant. All rights reserved.</span>
        <span className="flex items-center gap-2">
          Powered by
          <span className="flex items-center gap-1.5 font-semibold text-fg">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/midsoft-logo.svg" alt="" width={26} height={26} className="h-[26px] w-[26px]" />
            Midsoft
          </span>
        </span>
      </div>
    </footer>
  );
}
