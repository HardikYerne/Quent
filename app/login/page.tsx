"use client";

import {
  ArrowLeftIcon,
  ArrowRightIcon,
  AtSignIcon,
  CheckCircle2Icon,
  ChevronDownIcon,
  FlameIcon,
  FlaskConicalIcon,
  FolderIcon,
  InfoIcon,
  KeyRoundIcon,
  LayoutDashboardIcon,
  LibraryIcon,
  LoaderIcon,
  LockIcon,
  MailIcon,
  MapIcon,
  MoonIcon,
  ShieldCheckIcon,
  SunIcon,
  UserIcon,
  UsersIcon,
  XCircleIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { CodeField, MatchHint, PasswordField, PasswordStrength } from "@/components/auth/fields";
import { GithubIcon } from "@/components/media";
import { LoginShowcase, ScreenShot, type ScreenId } from "@/components/LoginShowcase";
import { LogoMark } from "@/components/Logo";
import { api } from "@/lib/api";
import { cleanUsername, passwordProblem, USERNAME_HINT } from "@/lib/password-rules";
import { setTheme, useTheme } from "@/lib/ui";

const ERRORS: Record<string, string> = {
  google_not_configured: "Google sign-in isn't set up yet. Use your email instead.",
  github_not_configured: "GitHub sign-in isn't set up yet. Use your email instead.",
  cancelled: "Sign-in was cancelled.",
  expired: "That sign-in link expired. Try again.",
  state: "Sign-in check failed. Please try again.",
  token: "Couldn't finish signing in with that provider. Try again.",
  unverified: "That account's email isn't verified.",
  suspended: "This account has been suspended.",
  server: "Something went wrong. Try again in a moment.",
};

function GoogleIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

type Mode = "signin" | "signup" | "verify" | "code" | "code-sent" | "forgot" | "reset";
type NameCheck = { state: "idle" | "checking" | "ok" | "bad"; reason: string };

const safeNext = (n: string) => (n.startsWith("/") && !n.startsWith("//") ? n : "/");

function LoginForm() {
  const params = useSearchParams();
  const next = safeNext(params.get("next") ?? "/");
  const [providers, setProviders] = useState({ google: false, github: false });
  const [mode, setModeRaw] = useState<Mode>(params.get("mode") === "signup" ? "signup" : "signin");
  const [identifier, setIdentifier] = useState("");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(ERRORS[params.get("error") ?? ""] ?? "");
  const [notice, setNotice] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [nameCheck, setNameCheck] = useState<NameCheck>({ state: "idle", reason: "" });
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api<{ google: boolean; github: boolean }>("/api/auth/providers").then(setProviders, () => {});
  }, []);
  useEffect(() => {
    if (!cooldown) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  // live username availability (debounced)
  useEffect(() => {
    if (mode !== "signup") return;
    if (!username) return setNameCheck({ state: "idle", reason: "" });
    if (username.length < 3) return setNameCheck({ state: "bad", reason: USERNAME_HINT });
    setNameCheck({ state: "checking", reason: "" });
    const t = setTimeout(() => {
      api<{ available: boolean; reason: string }>(`/api/auth/username?u=${encodeURIComponent(username)}`).then(
        (r) => setNameCheck(r.available ? { state: "ok", reason: "" } : { state: "bad", reason: r.reason }),
        () => setNameCheck({ state: "idle", reason: "" }),
      );
    }, 350);
    return () => clearTimeout(t);
  }, [username, mode]);

  const setMode = (m: Mode) => {
    setModeRaw(m);
    setError("");
    setNotice("");
    setCode("");
    if (m === "signin" || m === "signup" || m === "forgot") {
      setPassword("");
      setConfirm("");
    }
  };

  const oauth = (p: "google" | "github") => {
    window.location.href = `/api/auth/${p}?next=${encodeURIComponent(next)}`;
  };
  const done = () => {
    window.location.href = next;
  };

  /** Run a request with the busy/error handling every step shares. */
  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const codeSent = (m: Mode) => {
    setModeRaw(m);
    setCode("");
    setCooldown(45);
    setTimeout(() => codeRef.current?.focus(), 50);
  };

  const signIn = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      await api("/api/auth/password/login", { body: { identifier, password } });
      done();
    });
  };
  const signUp = (e?: React.FormEvent) => {
    e?.preventDefault();
    void run(async () => {
      await api("/api/auth/signup/start", { body: { name, username, email, password, confirm } });
      codeSent("verify");
    });
  };
  const verifySignup = (value = code) =>
    value.length === 6 &&
    run(async () => {
      try {
        await api("/api/auth/signup/verify", { body: { email, code: value } });
        done();
      } catch (err) {
        setCode("");
        throw err;
      }
    });
  const sendLoginCode = (e?: React.FormEvent) => {
    e?.preventDefault();
    void run(async () => {
      await api("/api/auth/email/start", { body: { email } });
      codeSent("code-sent");
    });
  };
  const verifyLoginCode = (value = code) =>
    value.length === 6 &&
    run(async () => {
      try {
        await api("/api/auth/email/verify", { body: { email, code: value } });
        done();
      } catch (err) {
        setCode("");
        throw err;
      }
    });
  const forgot = (e?: React.FormEvent) => {
    e?.preventDefault();
    void run(async () => {
      await api("/api/auth/password/forgot", { body: { identifier } });
      codeSent("reset");
      setNotice("If an account matches, we've emailed it a 6-digit reset code.");
    });
  };
  const reset = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      await api("/api/auth/password/reset", { body: { identifier, code, password, confirm } });
      done();
    });
  };

  const signupReady =
    name.trim() && email.includes("@") && nameCheck.state !== "bad" && username.length >= 3 && !passwordProblem(password, { email, username }) && password === confirm;
  const resetReady = code.length === 6 && !passwordProblem(password) && password === confirm;

  const oauthRow = (verb: string) => (
    <>
      <div className={`${mode === "signup" ? "my-4" : "my-5"} flex items-center gap-3 text-[12px] text-faint`}>
        <span className="h-px flex-1 bg-line" /> or {verb} with <span className="h-px flex-1 bg-line" />
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <button type="button" className="btn h-11 justify-center text-[13.5px]" onClick={() => oauth("google")} title={providers.google ? "" : "Not configured yet"}>
          <GoogleIcon /> Google
        </button>
        <button type="button" className="btn h-11 justify-center text-[13.5px]" onClick={() => oauth("github")} title={providers.github ? "" : "Not configured yet"}>
          <GithubIcon size={17} /> GitHub
        </button>
      </div>
    </>
  );
  const back = (to: Mode, label: string) => (
    <button type="button" className="mb-6 flex items-center gap-1.5 text-[13px] text-muted hover:text-fg" onClick={() => setMode(to)}>
      <ArrowLeftIcon size={14} /> {label}
    </button>
  );

  return (
    <div className="my-auto w-full max-w-[440px]">
      {(mode === "signin" || mode === "signup") && (
        <>
          <h1 className={`${mode === "signup" ? "text-[24px]" : "text-[28px]"} font-bold tracking-tight`}>{mode === "signin" ? "Welcome back" : "Create your account"}</h1>
          <p className={`${mode === "signup" ? "mt-1 text-[13.5px]" : "mt-1.5 text-[14.5px]"} text-muted`}>
            {mode === "signin" ? "Sign in with your email or username." : "Join Quant to learn, build and collaborate."}
          </p>
          <div className={`${mode === "signup" ? "mt-4" : "mt-6"} grid grid-cols-2 rounded-xl bg-hover p-1 text-[13.5px] font-semibold`} role="tablist">
            {(["signin", "signup"] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                className={`h-9 rounded-lg transition-all ${mode === m ? "bg-panel text-fg shadow-sm" : "text-muted hover:text-fg"}`}
                onClick={() => setMode(m)}
              >
                {m === "signin" ? "Sign in" : "Create account"}
              </button>
            ))}
          </div>
        </>
      )}

      {mode === "signin" && (
        <>
          <form onSubmit={signIn} className="mt-6 flex flex-col gap-3">
            <div>
              <label className="label" htmlFor="identifier">
                Email or username
              </label>
              <div className="relative mt-1.5">
                <AtSignIcon size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" />
                <input
                  id="identifier"
                  required
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  className="input h-11 pl-10 text-[14px]"
                  placeholder="you@gmail.com or your_username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value.trim())}
                />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between">
                <label className="label" htmlFor="password">
                  Password
                </label>
                <button type="button" className="text-[12.5px] font-medium text-accent hover:underline" onClick={() => setMode("forgot")}>
                  Forgot password?
                </button>
              </div>
              <div className="mt-1.5">
                <PasswordField id="password" value={password} onChange={setPassword} />
              </div>
            </div>
            <button className="btn-primary auth-cta mt-1 h-11 justify-center text-[14px]" disabled={busy || !identifier || !password}>
              {busy ? "Signing in…" : "Sign in"} <ArrowRightIcon size={15} />
            </button>
          </form>
          {oauthRow("continue")}
          <button type="button" className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl py-2 text-[13px] text-muted transition-colors hover:bg-hover hover:text-fg" onClick={() => setMode("code")}>
            <MailIcon size={14} /> Email me a one-time sign-in code instead
          </button>
        </>
      )}

      {mode === "signup" && (
        <>
          <form onSubmit={signUp} className="mt-4 flex flex-col gap-2.5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="name">
                  Full name
                </label>
                <div className="relative mt-1.5">
                  <UserIcon size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" />
                  <input id="name" required autoComplete="name" maxLength={60} className="input h-11 pl-10 text-[14px]" placeholder="Ada Lovelace" value={name} onChange={(e) => setName(e.target.value)} />
                </div>
              </div>
              <div>
                <label className="label" htmlFor="username">
                  Username
                </label>
                <div className="relative mt-1.5">
                  <AtSignIcon size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" />
                  <input
                    id="username"
                    required
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    className={`input h-11 pl-10 pr-9 text-[14px] ${nameCheck.state === "bad" ? "border-err" : ""}`}
                    placeholder="ada_codes"
                    value={username}
                    onChange={(e) => setUsername(cleanUsername(e.target.value))}
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2">
                    {nameCheck.state === "checking" && <LoaderIcon size={15} className="animate-spin text-faint" />}
                    {nameCheck.state === "ok" && <CheckCircle2Icon size={16} className="text-ok" />}
                    {nameCheck.state === "bad" && <XCircleIcon size={16} className="text-err" />}
                  </span>
                </div>
              </div>
            </div>
            {nameCheck.state === "bad" ? (
              <p className="-mt-1.5 text-[11.5px] text-err">{nameCheck.reason}</p>
            ) : nameCheck.state === "ok" ? (
              <p className="-mt-1.5 text-[11.5px] text-ok">@{username} is available</p>
            ) : null}
            <div>
              <label className="label" htmlFor="email">
                Email address
              </label>
              <div className="relative mt-1.5">
                <MailIcon size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" />
                <input id="email" type="email" required autoComplete="email" className="input h-11 pl-10 text-[14px]" placeholder="you@gmail.com" value={email} onChange={(e) => setEmail(e.target.value.trim())} />
              </div>
            </div>
            <div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="new-password">
                    Password
                  </label>
                  <div className="mt-1.5">
                    <PasswordField id="new-password" value={password} onChange={setPassword} autoComplete="new-password" placeholder="Create a password" />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="confirm-password">
                    Confirm password
                  </label>
                  <div className="mt-1.5">
                    <PasswordField id="confirm-password" value={confirm} onChange={setConfirm} autoComplete="new-password" placeholder="Type it again" invalid={Boolean(confirm) && confirm !== password} />
                  </div>
                </div>
              </div>
              <PasswordStrength password={password} email={email} username={username} />
              <MatchHint password={password} confirm={confirm} />
            </div>
            <button className="btn-primary auth-cta mt-1 h-11 justify-center text-[14px]" disabled={busy || !signupReady}>
              {busy ? "Creating…" : "Create account"} <ArrowRightIcon size={15} />
            </button>
            <p className="text-center text-[11.5px] text-faint">We&apos;ll email you a code to verify your address.</p>
          </form>
          {oauthRow("sign up")}
        </>
      )}

      {mode === "verify" && (
        <>
          {back("signup", "Change details")}
          <h1 className="text-[28px] font-bold tracking-tight">Verify your email</h1>
          <p className="mt-1.5 text-[14.5px] text-muted">
            We sent a 6-digit code to <span className="font-semibold text-fg">{email}</span>. Enter it to finish creating <b className="text-fg">@{username}</b>.
          </p>
          <div className="mt-8">
            <CodeField ref={codeRef} value={code} onChange={setCode} onComplete={(v) => void verifySignup(v)} />
          </div>
          <button className="btn-primary auth-cta mt-3 h-11 w-full justify-center text-[14px]" disabled={busy || code.length !== 6} onClick={() => void verifySignup()}>
            {busy ? "Checking…" : "Verify & create account"}
          </button>
          <button className="mt-4 w-full text-center text-[13px] text-muted hover:text-fg disabled:opacity-50" disabled={cooldown > 0 || busy} onClick={() => signUp()}>
            {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
          </button>
        </>
      )}

      {mode === "code" && (
        <>
          {back("signin", "Back to sign in")}
          <h1 className="text-[28px] font-bold tracking-tight">Sign in with a code</h1>
          <p className="mt-1.5 text-[14.5px] text-muted">No password needed. New here? This creates your account too.</p>
          <form onSubmit={sendLoginCode} className="mt-8 flex flex-col gap-2.5">
            <label className="label" htmlFor="email">
              Email address
            </label>
            <div className="relative">
              <MailIcon size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" />
              <input id="email" type="email" required autoFocus autoComplete="email" className="input h-11 pl-10 text-[14px]" placeholder="you@gmail.com" value={email} onChange={(e) => setEmail(e.target.value.trim())} />
            </div>
            <button className="btn-primary auth-cta h-11 justify-center text-[14px]" disabled={busy || !email.includes("@")}>
              {busy ? "Sending…" : "Email me a sign-in code"} <ArrowRightIcon size={15} />
            </button>
          </form>
        </>
      )}

      {mode === "code-sent" && (
        <>
          {back("code", "Use a different email")}
          <h1 className="text-[28px] font-bold tracking-tight">Check your email</h1>
          <p className="mt-1.5 text-[14.5px] text-muted">
            We sent a 6-digit code to <span className="font-semibold text-fg">{email}</span>. It expires in 10 minutes.
          </p>
          <div className="mt-8">
            <CodeField ref={codeRef} value={code} onChange={setCode} onComplete={(v) => void verifyLoginCode(v)} />
          </div>
          <button className="btn-primary auth-cta mt-3 h-11 w-full justify-center text-[14px]" disabled={busy || code.length !== 6} onClick={() => void verifyLoginCode()}>
            {busy ? "Checking…" : "Sign in"}
          </button>
          <button className="mt-4 w-full text-center text-[13px] text-muted hover:text-fg disabled:opacity-50" disabled={cooldown > 0 || busy} onClick={() => sendLoginCode()}>
            {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
          </button>
        </>
      )}

      {mode === "forgot" && (
        <>
          {back("signin", "Back to sign in")}
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
            <KeyRoundIcon size={22} />
          </span>
          <h1 className="mt-4 text-[28px] font-bold tracking-tight">Forgot your password?</h1>
          <p className="mt-1.5 text-[14.5px] text-muted">
            Enter your email or username and we&apos;ll email you a code to set a new one. Signed up with Google, GitHub or a code? This adds a password to your account.
          </p>
          <form onSubmit={forgot} className="mt-8 flex flex-col gap-2.5">
            <label className="label" htmlFor="identifier">
              Email or username
            </label>
            <div className="relative">
              <AtSignIcon size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" />
              <input id="identifier" required autoFocus autoComplete="username" autoCapitalize="none" className="input h-11 pl-10 text-[14px]" placeholder="you@gmail.com or your_username" value={identifier} onChange={(e) => setIdentifier(e.target.value.trim())} />
            </div>
            <button className="btn-primary auth-cta h-11 justify-center text-[14px]" disabled={busy || !identifier}>
              {busy ? "Sending…" : "Send reset code"} <ArrowRightIcon size={15} />
            </button>
          </form>
        </>
      )}

      {mode === "reset" && (
        <>
          {back("forgot", "Back")}
          <h1 className="text-[28px] font-bold tracking-tight">Set a new password</h1>
          <p className="mt-1.5 text-[14.5px] text-muted">
            Enter the code we emailed for <span className="font-semibold text-fg">{identifier}</span>, then choose a new password. You&apos;ll be signed out on other devices.
          </p>
          <form onSubmit={reset} className="mt-6 flex flex-col gap-3">
            <CodeField ref={codeRef} value={code} onChange={setCode} />
            <div>
              <label className="label" htmlFor="new-password">
                New password
              </label>
              <div className="mt-1.5">
                <PasswordField id="new-password" value={password} onChange={setPassword} autoComplete="new-password" placeholder="Create a password" />
              </div>
              <PasswordStrength password={password} />
            </div>
            <div>
              <label className="label" htmlFor="confirm-password">
                Confirm new password
              </label>
              <div className="mt-1.5">
                <PasswordField id="confirm-password" value={confirm} onChange={setConfirm} autoComplete="new-password" placeholder="Type it again" invalid={Boolean(confirm) && confirm !== password} />
              </div>
              <MatchHint password={password} confirm={confirm} />
            </div>
            <button className="btn-primary auth-cta mt-1 h-11 justify-center text-[14px]" disabled={busy || !resetReady}>
              {busy ? "Saving…" : "Save password & sign in"}
            </button>
          </form>
          <button className="mt-4 w-full text-center text-[13px] text-muted hover:text-fg disabled:opacity-50" disabled={cooldown > 0 || busy} onClick={() => forgot()}>
            {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
          </button>
        </>
      )}

      {notice && !error && <p className="mt-4 rounded-lg border border-accent/25 bg-accent-soft px-3 py-2 text-[13px]">{notice}</p>}
      {error && (
        <p role="alert" className="mt-4 rounded-lg border border-err/30 bg-err/10 px-3 py-2 text-[13px] text-err">
          {error}
        </p>
      )}

      <p className={`${mode === "signup" ? "mt-5" : "mt-8"} flex items-center gap-1.5 text-[12px] text-faint`}>
        <ShieldCheckIcon size={13} /> Passwords are hashed with scrypt and never stored or shown in plain text.
      </p>
    </div>
  );
}

type MenuItem = { icon: LucideIcon; title: string; text: string; shot: ScreenId; href?: string };
type Menu = { label: string; items: MenuItem[] };

// Items without an href need an account: clicking them points the visitor at the sign-in form.
const MENUS: Menu[] = [
  {
    label: "Home",
    items: [
      { icon: LayoutDashboardIcon, title: "Your dashboard", text: "Counts, streak and what to pick up next", shot: "home" },
      { icon: FolderIcon, title: "Projects", text: "Video demo, GitHub repo and live link on one page", shot: "projects" },
      { icon: MapIcon, title: "Workflows & roadmaps", text: "Pipelines you can run, phases you can track", shot: "workflows" },
    ],
  },
  {
    label: "Activity",
    items: [
      { icon: FlameIcon, title: "Streak calendar", text: "Every contribution, coloured by day", shot: "streak" },
      { icon: UsersIcon, title: "People & chat", text: "Follow builders, chat and meet", shot: "people" },
    ],
  },
  {
    label: "Technology",
    items: [
      { icon: LibraryIcon, title: "Technology library", text: "549 technologies across 30 categories", shot: "technology", href: "/technologies" },
      { icon: FolderIcon, title: "Build on any topic", text: "Start a project from a single technology", shot: "projects", href: "/technologies" },
    ],
  },
  {
    label: "Learn",
    items: [
      { icon: FlaskConicalIcon, title: "Labs & spaces", text: "Hands-on modules for each technology", shot: "workflows", href: "/labs" },
      { icon: MapIcon, title: "Roadmaps", text: "Step-by-step paths with progress", shot: "workflows", href: "/labs" },
      { icon: InfoIcon, title: "About Quant", text: "What it is and how it works", shot: "about", href: "/about" },
    ],
  },
];

function askToSignIn() {
  const el = document.getElementById("identifier") ?? document.getElementById("email");
  el?.focus();
  el?.closest("form")?.animate([{ transform: "translateX(0)" }, { transform: "translateX(-6px)" }, { transform: "translateX(6px)" }, { transform: "translateX(0)" }], { duration: 260 });
}

function HeaderMenu({ menu, open, onOpen, onClose }: { menu: Menu; open: boolean; onOpen: () => void; onClose: () => void }) {
  const [hover, setHover] = useState(0);
  const item = menu.items[hover] ?? menu.items[0];
  useEffect(() => {
    if (open) setHover(0);
  }, [open]);

  return (
    <div onMouseEnter={onOpen}>
      <button
        onClick={() => (open ? onClose() : onOpen())}
        aria-expanded={open}
        className={`flex h-9 items-center gap-1 rounded-xl px-3.5 font-mono text-[12.5px] font-medium uppercase tracking-[0.04em] transition-colors ${
          open ? "bg-hover text-fg" : "text-fg/80 hover:bg-hover hover:text-fg"
        }`}
      >
        {menu.label}
        <ChevronDownIcon size={13} className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 pt-2">
          <div className="menu-enter flex w-[700px] gap-3 rounded-2xl border border-line-strong bg-panel p-3 shadow-pop">
            <div className="flex w-[290px] shrink-0 flex-col gap-1">
              <div className="px-3 pb-1 pt-1.5 font-mono text-[11px] uppercase tracking-wider text-faint">{menu.label}</div>
              {menu.items.map((it, n) => {
                const body = (
                  <>
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${n === hover ? "bg-accent text-accent-fg" : "bg-accent-soft text-accent"}`}>
                      <it.icon size={16} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 text-[13.5px] font-semibold text-fg">
                        {it.title}
                        {!it.href && <LockIcon size={11} className="text-faint" />}
                      </span>
                      <span className="block text-[12px] leading-snug text-muted">{it.text}</span>
                    </span>
                  </>
                );
                const cls = `flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${n === hover ? "bg-hover" : ""}`;
                return it.href ? (
                  <Link key={it.title} href={it.href} className={cls} onMouseEnter={() => setHover(n)} onFocus={() => setHover(n)}>
                    {body}
                  </Link>
                ) : (
                  <button key={it.title} className={cls} onMouseEnter={() => setHover(n)} onFocus={() => setHover(n)} onClick={() => (onClose(), askToSignIn())} title="Sign in to open">
                    {body}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-1 flex-col overflow-hidden rounded-xl border border-line bg-panel-2">
              <div key={item.title} className="art-swap flex-1">
                <ScreenShot id={item.shot} width={366} />
              </div>
              <div className="border-t border-line bg-panel px-3.5 py-2 text-[12px] text-muted">
                {item.href ? "Open without an account →" : "Sign in to use this"}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Top bar for visitors: each section opens a dropdown with a preview of that part of the app. */
function LoginHeader() {
  const theme = useTheme();
  const [open, setOpen] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(null);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-30 shrink-0 border-b border-line bg-panel">
      <div className="flex h-16 items-center gap-2 px-5 lg:px-10">
        <Link href="/login" className="mr-auto flex items-center gap-2">
          <LogoMark size={26} />
          <span className="text-[16px] font-semibold tracking-tight">quant</span>
        </Link>
        <nav
          ref={ref}
          className="relative hidden items-center gap-1 md:flex"
          onMouseEnter={() => clearTimeout(timer.current)}
          onMouseLeave={() => (timer.current = setTimeout(() => setOpen(null), 180))}
        >
          {MENUS.map((m) => (
            <HeaderMenu
              key={m.label}
              menu={m}
              open={open === m.label}
              onOpen={() => (clearTimeout(timer.current), setOpen(m.label))}
              onClose={() => setOpen(null)}
            />
          ))}
          <Link
            href="/about"
            onMouseEnter={() => setOpen(null)}
            className="flex h-9 items-center rounded-xl px-3.5 font-mono text-[12.5px] font-medium uppercase tracking-[0.04em] text-fg/80 transition-colors hover:bg-hover hover:text-fg"
          >
            About
          </Link>
        </nav>
        <button
          className="ml-2 flex h-9 w-9 items-center justify-center rounded-xl text-fg/80 transition-colors hover:bg-hover hover:text-fg"
          onClick={() => setTheme(theme === "dev" ? "light" : "dev")}
          title={theme === "dev" ? "Switch to Light mode" : "Switch to Developer mode"}
        >
          {theme === "dev" ? <SunIcon size={16} /> : <MoonIcon size={16} />}
        </button>
      </div>
    </header>
  );
}

export default function LoginPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <LoginHeader />
      <div className="grid flex-1 lg:grid-cols-[1.05fr_1fr]">
        <LoginShowcase />
        <main className="flex justify-center p-6">
          <Suspense>
            <LoginForm />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
