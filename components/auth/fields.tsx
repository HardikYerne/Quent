"use client";

import { CheckIcon, EyeIcon, EyeOffIcon, LockIcon, XIcon } from "lucide-react";
import { forwardRef, useState } from "react";
import { PASSWORD_RULES, passwordProblem, passwordScore } from "@/lib/password-rules";

/** Password input with a show/hide toggle. */
export function PasswordField({
  id,
  value,
  onChange,
  placeholder = "Password",
  autoComplete = "current-password",
  autoFocus,
  invalid,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  autoComplete?: string;
  autoFocus?: boolean;
  invalid?: boolean;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <LockIcon size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" />
      <input
        id={id}
        type={show ? "text" : "password"}
        autoComplete={autoComplete}
        autoFocus={autoFocus}
        maxLength={128}
        className={`input h-11 pl-10 pr-11 text-[14px] ${invalid ? "border-err focus:border-err" : ""}`}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={invalid || undefined}
      />
      <button
        type="button"
        className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-faint transition-colors hover:bg-hover hover:text-fg"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? "Hide password" : "Show password"}
        title={show ? "Hide password" : "Show password"}
      >
        {show ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
      </button>
    </div>
  );
}

const LEVELS = [
  { label: "", bar: "bg-line" },
  { label: "Weak", bar: "bg-err" },
  { label: "Fair", bar: "bg-warn" },
  { label: "Good", bar: "bg-[#8b6cff]" },
  { label: "Strong", bar: "bg-ok" },
];

/** Strength meter plus the live checklist of rules. */
export function PasswordStrength({ password, email, username }: { password: string; email?: string; username?: string }) {
  const problem = password ? passwordProblem(password, { email, username }) : "";
  const score = problem ? Math.min(passwordScore(password), 2) : passwordScore(password);
  const level = LEVELS[score];
  return (
    <div className="mt-1">
      <div className="flex items-center gap-2">
        <div className="grid flex-1 grid-cols-4 gap-1">
          {[1, 2, 3, 4].map((i) => (
            <span key={i} className={`h-1.5 rounded-full transition-colors ${i <= score ? level.bar : "bg-line"}`} />
          ))}
        </div>
        <span className="w-12 text-right text-[11.5px] font-medium text-muted">{password ? level.label : ""}</span>
      </div>
      <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1">
        {PASSWORD_RULES.map((r) => {
          const ok = r.test(password);
          return (
            <li key={r.label} className={`flex items-center gap-1.5 text-[11.5px] ${ok ? "text-ok" : "text-faint"}`}>
              <span className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full ${ok ? "bg-ok text-panel" : "border border-line-strong"}`}>
                {ok && <CheckIcon size={9} strokeWidth={3.5} />}
              </span>
              {r.label}
            </li>
          );
        })}
      </ul>
      {password && problem && PASSWORD_RULES.every((r) => r.test(password)) && <p className="mt-1.5 text-[11.5px] text-err">{problem}</p>}
    </div>
  );
}

/** "Passwords match" indicator for the confirm field. */
export function MatchHint({ password, confirm }: { password: string; confirm: string }) {
  if (!confirm) return null;
  const ok = password === confirm;
  return (
    <p className={`mt-1 flex items-center gap-1 text-[11.5px] ${ok ? "text-ok" : "text-err"}`}>
      {ok ? <CheckIcon size={12} /> : <XIcon size={12} />} {ok ? "Passwords match" : "Passwords don't match"}
    </p>
  );
}

/** Six-digit code input. Calls onComplete when all six digits are in. */
export const CodeField = forwardRef<HTMLInputElement, { value: string; onChange: (v: string) => void; onComplete?: (v: string) => void }>(function CodeField(
  { value, onChange, onComplete },
  ref,
) {
  return (
    <input
      ref={ref}
      inputMode="numeric"
      autoComplete="one-time-code"
      maxLength={6}
      aria-label="6-digit code"
      className="input h-14 text-center font-mono text-[26px] tracking-[0.6em]"
      placeholder="••••••"
      value={value}
      onChange={(e) => {
        const v = e.target.value.replace(/\D/g, "").slice(0, 6);
        onChange(v);
        if (v.length === 6) onComplete?.(v);
      }}
    />
  );
});
