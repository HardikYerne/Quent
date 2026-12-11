"use client";

import { BanIcon, CameraIcon, DownloadIcon, KeyRoundIcon, LockIcon, LogOutIcon, MonitorSmartphoneIcon, ShieldCheckIcon, Trash2Icon, UploadCloudIcon, UserIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { MatchHint, PasswordField, PasswordStrength } from "@/components/auth/fields";
import { PageBody, PageHeader } from "@/components/PageHeader";
import { Avatar, type Person } from "@/components/social";
import { api, uploadFile } from "@/lib/api";
import { compressImageBlob, dataUrlToBlob } from "@/lib/media";
import { setMe, signOut, useMe, type Me, type Privacy } from "@/lib/me";
import { exportData, LEGACY_KEY, mergeData, normalize } from "@/lib/store";
import { passwordProblem } from "@/lib/password-rules";
import { toast } from "@/lib/ui";

const SECTIONS = [
  { id: "profile", label: "Profile", icon: UserIcon },
  { id: "security", label: "Password & security", icon: KeyRoundIcon },
  { id: "privacy", label: "Privacy", icon: LockIcon },
  { id: "blocked", label: "Blocked", icon: BanIcon },
  { id: "account", label: "Account", icon: ShieldCheckIcon },
] as const;
type Section = (typeof SECTIONS)[number]["id"];

export default function SettingsPage() {
  const me = useMe();
  const [section, setSection] = useState<Section>("profile");
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    if (SECTIONS.some((s) => s.id === t)) setSection(t as Section);
  }, []);
  return (
    <>
      <PageHeader crumbs={[{ label: "Settings" }]} />
      <PageBody>
        <h1 className="text-[26px] font-bold tracking-tight">Settings</h1>
        <p className="mt-1 text-[14px] text-muted">Your profile, password, who can see what, and your account.</p>
        <div className="mt-6 grid gap-6 md:grid-cols-[200px_1fr]">
          <nav className="flex gap-1 overflow-x-auto md:flex-col">
            {SECTIONS.map((s) => (
              <button
                key={s.id}
                onClick={() => setSection(s.id)}
                className={`flex h-10 shrink-0 items-center gap-2.5 rounded-xl px-3 text-[13.5px] font-medium transition-colors ${
                  section === s.id ? "bg-accent text-accent-fg" : "text-muted hover:bg-hover hover:text-fg"
                }`}
              >
                <s.icon size={15} /> {s.label}
              </button>
            ))}
          </nav>
          <div className="min-w-0">
            {!me ? (
              <div className="panel h-64 animate-pulse" />
            ) : section === "profile" ? (
              <ProfileSection me={me} />
            ) : section === "security" ? (
              <SecuritySection me={me} />
            ) : section === "privacy" ? (
              <PrivacySection me={me} />
            ) : section === "blocked" ? (
              <BlockedSection />
            ) : (
              <AccountSection me={me} />
            )}
          </div>
        </div>
      </PageBody>
    </>
  );
}

function Card({ title, text, children }: { title: string; text?: string; children: React.ReactNode }) {
  return (
    <section className="panel p-6">
      <h2 className="text-[16px] font-semibold">{title}</h2>
      {text && <p className="mt-0.5 text-[13px] text-muted">{text}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function ProfileSection({ me }: { me: Me }) {
  const [form, setForm] = useState({ name: me.name, username: me.username, bio: me.bio });
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const dirty = form.name !== me.name || form.username !== me.username || form.bio !== me.bio;

  async function save() {
    setBusy(true);
    try {
      const r = await api<{ user: Me }>("/api/me", { method: "PATCH", body: form });
      setMe(r.user);
      toast("Profile saved");
    } catch (err) {
      toast((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function photo(file: File) {
    setPhotoBusy(true);
    try {
      const blob = await compressImageBlob(file, 512, 512, 0.88);
      const up = await uploadFile(blob, "avatar", "avatar.jpg");
      const r = await api<{ user: Me }>("/api/me", { method: "PATCH", body: { image: up.url } });
      setMe(r.user);
      toast("Photo updated");
    } catch (err) {
      toast((err as Error).message);
    } finally {
      setPhotoBusy(false);
    }
  }

  async function removePhoto() {
    const r = await api<{ user: Me }>("/api/me", { method: "PATCH", body: { image: "" } });
    setMe(r.user);
  }

  return (
    <Card title="Profile" text="This is what other people see on your profile.">
      <div className="flex items-center gap-5">
        <div className="relative">
          <Avatar user={me} size={88} />
          <button
            className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border-2 border-panel bg-accent text-accent-fg"
            onClick={() => fileRef.current?.click()}
            title="Change photo"
          >
            <CameraIcon size={14} />
          </button>
        </div>
        <div className="flex flex-col gap-1.5">
          <button className="btn h-9" disabled={photoBusy} onClick={() => fileRef.current?.click()}>
            <UploadCloudIcon size={15} /> {photoBusy ? "Uploading…" : "Upload photo"}
          </button>
          {me.image && (
            <button className="text-left text-[12.5px] text-err hover:underline" onClick={removePhoto}>
              Remove photo
            </button>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void photo(f);
              e.target.value = "";
            }}
          />
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="label">Name</span>
          <input className="input h-10" maxLength={60} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="label">Username</span>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[14px] text-faint">@</span>
            <input
              className="input h-10 pl-7"
              maxLength={20}
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "") })}
            />
          </div>
        </label>
        <label className="flex flex-col gap-1.5 sm:col-span-2">
          <span className="label">Bio</span>
          <textarea className="input min-h-24 py-2.5" maxLength={280} placeholder="What are you learning or building?" value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
          <span className="text-right text-[11.5px] text-faint">{form.bio.length}/280</span>
        </label>
      </div>
      <div className="mt-2 flex justify-end">
        <button className="btn-primary h-9" disabled={!dirty || busy || form.username.length < 3} onClick={save}>
          {busy ? "Saving…" : "Save changes"}
        </button>
      </div>
    </Card>
  );
}

const AUD = [
  { v: "everyone", l: "Everyone" },
  { v: "followers", l: "Followers only" },
  { v: "me", l: "Only me" },
];

function SecuritySection({ me }: { me: Me }) {
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [devices, setDevices] = useState<number | null>(null);
  const has = me.hasPassword;

  useEffect(() => {
    api<{ count: number }>("/api/me/sessions").then((r) => setDevices(r.count), () => {});
  }, []);

  const ready = (!has || current) && !passwordProblem(password, { email: me.email, username: me.username }) && password === confirm;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/api/me/password", { method: "PUT", body: { current, password, confirm } });
      setMe({ ...me, hasPassword: true, providers: me.providers.includes("password") ? me.providers : [...me.providers, "password"] });
      setCurrent("");
      setPassword("");
      setConfirm("");
      setDevices(1);
      toast(has ? "Password changed — other devices were signed out" : "Password set — you can now sign in with it");
    } catch (err) {
      toast((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function signOutOthers() {
    try {
      await api("/api/me/sessions", { method: "DELETE" });
      setDevices(1);
      toast("Signed out of all other devices");
    } catch (err) {
      toast((err as Error).message);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <Card
        title={has ? "Change password" : "Set a password"}
        text={
          has
            ? "Sign in with your email or username and this password. Changing it signs you out everywhere else."
            : `You sign in with ${me.providers.filter((p) => p !== "password").join(", ") || "a code"} today. Add a password to also sign in with @${me.username} or your email.`
        }
      >
        <form onSubmit={save} className="flex max-w-md flex-col gap-3">
          {/* lets password managers attach the new password to the right account */}
          <input type="text" autoComplete="username" value={me.username} readOnly hidden />
          {has && (
            <div>
              <label className="label" htmlFor="current-password">
                Current password
              </label>
              <div className="mt-1.5">
                <PasswordField id="current-password" value={current} onChange={setCurrent} placeholder="Current password" />
              </div>
            </div>
          )}
          <div>
            <label className="label" htmlFor="new-password">
              New password
            </label>
            <div className="mt-1.5">
              <PasswordField id="new-password" value={password} onChange={setPassword} autoComplete="new-password" placeholder="Create a password" />
            </div>
            <PasswordStrength password={password} email={me.email} username={me.username} />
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
          <div>
            <button className="btn-primary h-9" disabled={busy || !ready}>
              <KeyRoundIcon size={15} /> {busy ? "Saving…" : has ? "Change password" : "Set password"}
            </button>
          </div>
        </form>
      </Card>

      <Card title="Signed-in devices" text="Every browser where you're signed in. Sessions last 30 days.">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex items-center gap-2 text-[13.5px]">
            <MonitorSmartphoneIcon size={16} className="text-accent" />
            {devices === null ? "…" : devices === 1 ? "Only this device" : `${devices} devices, including this one`}
          </span>
          <button className="btn h-9" disabled={!devices || devices < 2} onClick={signOutOthers}>
            <LogOutIcon size={15} /> Sign out other devices
          </button>
        </div>
      </Card>
    </div>
  );
}

function Row({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-4 last:border-0">
      <div className="min-w-[220px] flex-1">
        <div className="text-[14px] font-medium">{title}</div>
        <div className="text-[12.5px] text-muted">{text}</div>
      </div>
      {children}
    </div>
  );
}

function PrivacySection({ me }: { me: Me }) {
  const [p, setP] = useState<Privacy>(me.privacy);
  async function update(patch: Partial<Privacy>) {
    const next = { ...p, ...patch };
    setP(next);
    try {
      const r = await api<{ user: Me }>("/api/me", { method: "PATCH", body: { privacy: next } });
      setMe(r.user);
      toast("Privacy updated");
    } catch (err) {
      toast((err as Error).message);
      setP(p);
    }
  }
  const select = (value: string, onChange: (v: string) => void, opts: { v: string; l: string }[]) => (
    <select className="input h-9 w-48" value={value} onChange={(e) => onChange(e.target.value)}>
      {opts.map((o) => (
        <option key={o.v} value={o.v}>
          {o.l}
        </option>
      ))}
    </select>
  );
  return (
    <Card title="Privacy" text="Choose who can see your work and who can contact you. Blocked people can never see anything.">
      <Row title="Private account" text="When on, only followers you approve can see your profile, projects and activity.">
        <Toggle on={p.profile === "private"} onChange={(on) => update({ profile: on ? "private" : "public" })} />
      </Row>
      <Row title="Who can see your projects" text="Projects, mini projects and topics. Your notes-type entries are always private.">
        {select(p.projects, (v) => update({ projects: v as Privacy["projects"] }), AUD)}
      </Row>
      <Row title="Who can see your activity" text="Your contribution calendar and streak.">
        {select(p.activity, (v) => update({ activity: v as Privacy["activity"] }), AUD)}
      </Row>
      <Row title="Who can message you" text="Applies to chat and notes. Connected = either of you follows the other.">
        {select(p.notes, (v) => update({ notes: v as Privacy["notes"] }), [
          { v: "everyone", l: "Everyone" },
          { v: "followers", l: "Connections only" },
          { v: "nobody", l: "Nobody" },
        ])}
      </Row>
      <Row title="Show me in People search" text="Turn off to be findable only by your exact profile link.">
        <Toggle on={p.searchable} onChange={(on) => update({ searchable: on })} />
      </Row>
    </Card>
  );
}

function Toggle({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${on ? "bg-accent" : "bg-line-strong"}`}
    >
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`} />
    </button>
  );
}

function BlockedSection() {
  const [people, setPeople] = useState<Person[] | null>(null);
  useEffect(() => {
    api<{ users: Person[] }>("/api/social/block").then((r) => setPeople(r.users), () => setPeople([]));
  }, []);
  async function unblock(p: Person) {
    await api("/api/social/block", { method: "DELETE", body: { userId: p.id } });
    setPeople((l) => l?.filter((x) => x.id !== p.id) ?? null);
    toast(`Unblocked ${p.name}`);
  }
  return (
    <Card title="Blocked people" text="They can't find you, see your profile, follow you or send you notes.">
      {people === null ? (
        <div className="h-16 animate-pulse rounded-xl bg-hover" />
      ) : people.length === 0 ? (
        <p className="text-[13.5px] text-muted">You haven&apos;t blocked anyone.</p>
      ) : (
        <div className="flex flex-col divide-y divide-line">
          {people.map((p) => (
            <div key={p.id} className="flex items-center gap-3 py-3">
              <Avatar user={p} size={36} />
              <span className="min-w-0 flex-1">
                <span className="block text-[13.5px] font-semibold">{p.name}</span>
                <span className="block text-[12px] text-muted">@{p.username}</span>
              </span>
              <button className="btn h-8 text-[12.5px]" onClick={() => unblock(p)}>
                Unblock
              </button>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function AccountSection({ me }: { me: Me }) {
  const [legacy, setLegacy] = useState<number>(0);
  const [importing, setImporting] = useState(false);
  const [confirmText, setConfirmText] = useState("");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(LEGACY_KEY);
      if (raw) {
        const d = normalize(JSON.parse(raw));
        setLegacy(d.entries.length + d.workflows.length + d.roadmaps.length + d.contributions.length);
      }
    } catch {}
  }, []);

  async function importLegacy() {
    setImporting(true);
    try {
      const d = normalize(JSON.parse(localStorage.getItem(LEGACY_KEY) ?? "{}"));
      // old covers were stored inline; move them to Blob storage first
      for (const e of d.entries) {
        if (e.cover.startsWith("data:")) {
          try {
            const up = await uploadFile(await dataUrlToBlob(e.cover), "cover", "cover.jpg");
            e.cover = up.url ?? "";
          } catch {
            e.cover = "";
          }
        }
      }
      mergeData(d);
      localStorage.removeItem(LEGACY_KEY);
      setLegacy(0);
      toast("Imported into your account");
    } catch (err) {
      toast((err as Error).message);
    } finally {
      setImporting(false);
    }
  }

  function download() {
    const blob = new Blob([exportData()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `quant-${me.username}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function deleteAccount() {
    try {
      await api("/api/me", { method: "DELETE", body: { confirm: confirmText } });
      await signOut();
    } catch (err) {
      toast((err as Error).message);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <Card title="Account">
        <div className="grid gap-3 text-[13.5px] sm:grid-cols-2">
          <div>
            <div className="label">Email</div>
            <div className="mt-1 font-medium">{me.email}</div>
          </div>
          <div>
            <div className="label">Signed in with</div>
            <div className="mt-1 flex gap-1.5">
              {me.providers.map((p) => (
                <span key={p} className="badge capitalize">
                  {p}
                </span>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <button className="btn h-9" onClick={download}>
            <DownloadIcon size={15} /> Download my data
          </button>
          <button className="btn h-9" onClick={() => signOut()}>
            <LogOutIcon size={15} /> Sign out
          </button>
        </div>
      </Card>

      {legacy > 0 && (
        <Card title="Data saved in this browser" text={`Found ${legacy} items saved here before accounts existed. Import them into your account so they're stored safely and available everywhere.`}>
          <button className="btn-primary h-9" disabled={importing} onClick={importLegacy}>
            <UploadCloudIcon size={15} /> {importing ? "Importing…" : "Import into my account"}
          </button>
        </Card>
      )}

      <section className="panel border-err/40 p-6">
        <h2 className="text-[16px] font-semibold text-err">Delete account</h2>
        <p className="mt-0.5 text-[13px] text-muted">
          Permanently deletes your profile, projects, workflows, roadmaps, activity, notes and uploaded files. This can&apos;t be undone.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <input className="input h-9 w-56" placeholder={`Type ${me.username} to confirm`} value={confirmText} onChange={(e) => setConfirmText(e.target.value)} />
          <button className="btn h-9 border-err text-err" disabled={confirmText !== me.username} onClick={deleteAccount}>
            <Trash2Icon size={15} /> Delete my account
          </button>
        </div>
      </section>
    </div>
  );
}
