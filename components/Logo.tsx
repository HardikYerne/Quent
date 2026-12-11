/**
 * Quant mark: an open "Q" ring whose tail is a single block — a unit of work
 * breaking out of the loop. Colors follow the active theme.
 */
export function LogoMark({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="8" fill="var(--accent)" />
      <path
        d="M17.56 23.34A7.5 7.5 0 1 1 23.34 17.56"
        fill="none"
        stroke="var(--accent-fg)"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <rect x="20.4" y="20.4" width="5.6" height="5.6" rx="1.3" fill="var(--accent-fg)" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-2">
      <LogoMark size={22} />
      <span className="text-[15px] font-semibold tracking-[-0.02em]">quant</span>
    </span>
  );
}
