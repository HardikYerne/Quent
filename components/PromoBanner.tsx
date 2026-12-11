"use client";

import { XIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { techSlug } from "@/lib/catalog";

const KEY = "quant:promo:ai-library";

/** Technology names the banner cycles through (all from the AI & ML library). */
const NAMES = [
  "LangChain",
  "RAG",
  "MCP",
  "PyTorch",
  "AI Agents",
  "Stable Diffusion",
  "Vector Databases",
  "Fine-Tuning",
  "Object Detection",
  "Whisper",
  "LangGraph",
  "Transformer Architecture",
];
const WORD_MS = 2200;
/** The two highlight colours the names alternate between. */
const WORD_COLORS = ["#ffd166", "#9ff3ff"];

/** Wide announcement strip for the home page. Dismissing it hides it on this browser. */
export function PromoBanner() {
  const [hidden, setHidden] = useState(true);
  const [w, setW] = useState(0);
  useEffect(() => setHidden(localStorage.getItem(KEY) === "1"), []);
  useEffect(() => {
    if (hidden) return;
    const t = setInterval(() => setW((n) => (n + 1) % NAMES.length), WORD_MS);
    return () => clearInterval(t);
  }, [hidden]);
  if (hidden) return null;
  const name = NAMES[w];

  return (
    <section
      className="relative mb-6 overflow-hidden rounded-2xl text-white"
      style={{ background: "linear-gradient(100deg, var(--promo-a) 0%, var(--promo-b) 100%)" }}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute rounded-full"
        style={{ width: 260, height: 260, right: 120, top: -170, background: "rgb(255 255 255 / 0.07)" }}
      />
      <div className="relative flex flex-wrap items-center gap-x-6 gap-y-3 py-3 pl-3 pr-12 sm:flex-nowrap">
        <ChecklistArt />
        <div className="min-w-0 flex-1 py-2">
          <div className="flex flex-wrap items-baseline gap-x-1.5 text-[17px] font-semibold tracking-tight">
            <span>New in the library · Learn</span>
            <Link
              key={name}
              href={`/t/${techSlug(name)}`}
              className="promo-word inline-block hover:underline"
              style={{ color: WORD_COLORS[w % 2] }}
              aria-live="polite"
            >
              {name}
            </Link>
          </div>
          <div className="mt-0.5 text-[13.5px]" style={{ color: "rgb(255 255 255 / 0.85)" }}>
            433 AI technologies in 21 subcategories, from fundamentals and deep learning to RAG, agents and MCP.
          </div>
        </div>
        <Link
          href="/technologies"
          className="shrink-0 rounded-full px-5 py-2.5 text-[13px] font-medium transition-colors"
          style={{ border: "1px solid rgb(255 255 255 / 0.55)" }}
          onMouseEnter={(e) => (e.currentTarget.style.background = "rgb(255 255 255 / 0.14)")}
          onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
        >
          Get Started
        </Link>
      </div>
      <button
        aria-label="Dismiss"
        className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full transition-colors hover:bg-white/15"
        style={{ color: "rgb(255 255 255 / 0.8)" }}
        onClick={() => {
          localStorage.setItem(KEY, "1");
          setHidden(true);
        }}
      >
        <XIcon size={15} />
      </button>
    </section>
  );
}

/** Clipboard with a checklist, a pencil and a couple of leaves. */
function ChecklistArt() {
  return (
    <svg width="132" height="78" viewBox="0 0 132 78" fill="none" aria-hidden className="hidden shrink-0 sm:block">
      {/* leaves */}
      <path d="M104 78c-2-14 2-26 12-34-1 12-4 24-12 34Z" fill="#f4b740" opacity=".9" />
      <path d="M112 78c4-10 11-16 20-18-4 9-11 15-20 18Z" fill="#f7d070" opacity=".85" />
      <path d="M8 78c-4-10-3-20 4-28 2 10 1 20-4 28Z" fill="#f4b740" opacity=".8" />
      {/* board */}
      <rect x="22" y="8" width="62" height="72" rx="6" fill="#eaf1ff" />
      <rect x="22" y="8" width="62" height="72" rx="6" stroke="#9db7ff" strokeWidth="2" />
      <rect x="40" y="3" width="26" height="11" rx="3" fill="#5b7cfa" />
      {/* checklist rows */}
      {[22, 38, 54].map((y, i) => (
        <g key={y}>
          <rect x="30" y={y} width="11" height="11" rx="2.5" fill="#fff" stroke="#e2556b" strokeWidth="1.6" />
          <path d={`M32.5 ${y + 5.8} l2.4 2.4 l4.2 -5`} stroke="#e2556b" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" opacity={i < 2 ? 1 : 0} />
          <rect x="46" y={y + 2} width="28" height="3" rx="1.5" fill="#5b7cfa" opacity=".8" />
          <rect x="46" y={y + 7} width="18" height="2.5" rx="1.25" fill="#9db7ff" />
        </g>
      ))}
      {/* pencil */}
      <g transform="rotate(-38 92 30)">
        <rect x="70" y="27" width="38" height="7" rx="1.5" fill="#f4b740" />
        <rect x="104" y="27" width="6" height="7" rx="1.5" fill="#ff8fa0" />
        <path d="M70 27l-7 3.5 7 3.5Z" fill="#f7e2c0" />
        <path d="M63 30.5l2.4-1.2v2.4Z" fill="#333" />
      </g>
    </svg>
  );
}
