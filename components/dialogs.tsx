"use client";

import { useRouter } from "next/navigation";
import { GlobeIcon, ImagePlusIcon, LinkIcon, PlayIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  addEntry,
  createRoadmap,
  createWorkflow,
  KINDS,
  STATUSES,
  updateEntry,
  useData,
  type Entry,
  type EntryInput,
  type EntryKind,
  type EntryStatus,
} from "@/lib/store";
import { compressImageBlob, githubRepo, isUrl, youtubeId } from "@/lib/media";
import { uploadFile } from "@/lib/api";
import { ROADMAP_TEMPLATES, WORKFLOW_TEMPLATES } from "@/lib/templates";
import { closeDialog, toast, useUI } from "@/lib/ui";
import { Dialog } from "./Dialog";
import { KindIcon } from "./icons";
import { GithubIcon, ProjectCover } from "./media";
import { TechPicker } from "./TechPicker";

/** Renders whichever create/edit dialog is open in the global UI state. */
export function GlobalDialogs() {
  const { dialog } = useUI();
  return (
    <>
      <EntryDialog
        key={dialog?.type === "entry" ? (dialog.entry?.id ?? "new") : "closed"}
        open={dialog?.type === "entry"}
        entry={dialog?.type === "entry" ? dialog.entry : undefined}
        defaults={dialog?.type === "entry" ? dialog.defaults : undefined}
      />
      <WorkflowDialog open={dialog?.type === "workflow"} entryId={dialog?.type === "workflow" ? dialog.entryId : undefined} />
      <RoadmapDialog open={dialog?.type === "roadmap"} entryId={dialog?.type === "roadmap" ? dialog.entryId : undefined} />
    </>
  );
}

/* ---------- Project / topic / note ---------- */

const BLANK: EntryInput = {
  kind: "project",
  title: "",
  tech: "cicd",
  status: "in-progress",
  description: "",
  content: "",
  tags: [],
  repoUrl: "",
  videoUrl: "",
  deployUrl: "",
  demoUrl: "",
  cover: "",
};

function IconInput({
  icon,
  value,
  onChange,
  placeholder,
  invalid,
}: {
  icon: React.ReactNode;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  invalid?: string | false;
}) {
  return (
    <div>
      <div className="relative">
        <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted">{icon}</span>
        <input
          className={`input pl-8 ${invalid ? "border-err focus:border-err" : ""}`}
          type="url"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
        />
      </div>
      {invalid && <p className="mt-1 text-[11px] text-err">{invalid}</p>}
    </div>
  );
}

function EntryDialog({ open, entry, defaults }: { open: boolean; entry?: Entry; defaults?: Partial<EntryInput> }) {
  const router = useRouter();
  const [form, setForm] = useState<EntryInput>(BLANK);
  const [tags, setTags] = useState("");
  const [coverUrl, setCoverUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const init = entry ? { ...BLANK, ...entry } : { ...BLANK, ...defaults };
    setForm(init);
    setTags(init.tags.join(", "));
    setCoverUrl(init.cover.includes(".blob.vercel-storage.com/") ? "" : init.cover);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const set = <K extends keyof EntryInput>(k: K, v: EntryInput[K]) => setForm((f) => ({ ...f, [k]: v }));

  const videoBad = form.videoUrl.trim() && !youtubeId(form.videoUrl) && "Paste a YouTube link (youtube.com/watch?v=… or youtu.be/…)";
  const repoBad = form.repoUrl.trim() && !githubRepo(form.repoUrl) && "Paste a GitHub repository link (github.com/owner/repo)";
  const deployBad = form.deployUrl.trim() && !isUrl(form.deployUrl.trim()) && "Paste a full link starting with https://";

  async function upload(file: File) {
    setBusy(true);
    try {
      const blob = await compressImageBlob(file);
      const saved = await uploadFile(blob, "cover", "cover.jpg");
      set("cover", saved.url ?? "");
      setCoverUrl("");
    } catch (err) {
      alert((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function submit(e: React.SyntheticEvent) {
    e.preventDefault();
    if (!form.title.trim() || videoBad || repoBad || deployBad) return;
    const data = {
      ...form,
      title: form.title.trim(),
      videoUrl: form.videoUrl.trim(),
      repoUrl: form.repoUrl.trim(),
      deployUrl: form.deployUrl.trim(),
      demoUrl: form.demoUrl.trim(),
      tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
    };
    if (entry) {
      updateEntry(entry.id, data);
      toast("Changes saved");
    } else {
      const created = addEntry(data);
      toast(`${KINDS[created.kind]} created`, `/projects/${created.id}`);
      router.push(`/projects/${created.id}`);
    }
    closeDialog();
  }

  const previewEntry: Entry = { ...form, id: "preview", createdAt: "", updatedAt: "", title: form.title || "Untitled project" };

  return (
    <Dialog open={open} onClose={closeDialog} title={entry ? "Edit" : `New ${KINDS[form.kind].toLowerCase()}`} width="max-w-3xl">
      <form onSubmit={submit}>
        <div className="flex flex-col gap-5 p-5">
          <div className="flex flex-wrap gap-1 rounded-lg bg-panel-2 p-1">
            {(Object.keys(KINDS) as EntryKind[]).map((k) => (
              <button
                type="button"
                key={k}
                onClick={() => set("kind", k)}
                className={`flex h-7 flex-1 items-center justify-center gap-1.5 rounded-md text-xs transition-colors ${
                  form.kind === k ? "bg-panel font-medium text-fg shadow-sm" : "text-muted hover:text-fg"
                }`}
              >
                <KindIcon kind={k} size={13} />
                {KINDS[k]}
              </button>
            ))}
          </div>

          <div className="grid gap-5 sm:grid-cols-[220px_1fr]">
            {/* Cover */}
            <div>
              <div className="label">Main image</div>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const f = e.dataTransfer.files?.[0];
                  if (f) upload(f);
                }}
                className="group relative block w-full overflow-hidden rounded-xl text-left"
                title="Upload or drop an image"
              >
                <ProjectCover entry={previewEntry} className="aspect-[16/10]" />
                <span className="absolute inset-0 flex items-center justify-center gap-1.5 bg-overlay text-xs font-medium text-white opacity-0 transition-opacity group-hover:opacity-100">
                  <ImagePlusIcon size={15} /> {busy ? "Uploading…" : "Upload image"}
                </span>
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) upload(f);
                  e.target.value = "";
                }}
              />
              <input
                className="input mt-2 h-7 text-xs"
                placeholder="…or paste an image link (https://)"
                value={coverUrl}
                onChange={(e) => {
                  setCoverUrl(e.target.value);
                  set("cover", e.target.value.trim().startsWith("https://") && isUrl(e.target.value.trim()) ? e.target.value.trim() : "");
                }}
              />
              <p className="mt-1.5 text-[11px] leading-snug text-faint">
                {form.cover ? (
                  <button type="button" className="text-err hover:underline" onClick={() => (set("cover", ""), setCoverUrl(""))}>
                    Remove image
                  </button>
                ) : youtubeId(form.videoUrl) ? (
                  "Using the video thumbnail."
                ) : (
                  "No image yet — a cover is generated."
                )}
              </p>
            </div>

            <div className="flex min-w-0 flex-col gap-3">
              <input
                className="w-full bg-transparent text-xl font-bold tracking-tight outline-none placeholder:text-faint"
                autoFocus
                value={form.title}
                onChange={(e) => set("title", e.target.value)}
                placeholder="Project title"
              />
              <textarea
                className="w-full resize-none bg-transparent text-[13.5px] leading-relaxed text-muted outline-none placeholder:text-faint"
                rows={2}
                value={form.description}
                onChange={(e) => set("description", e.target.value)}
                placeholder="Short description — what it does and what you learned"
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label">Technology</label>
                  <TechPicker value={form.tech} onChange={(v) => set("tech", v)} />
                </div>
                <div>
                  <label className="label">Status</label>
                  <select className="input" value={form.status} onChange={(e) => set("status", e.target.value as EntryStatus)}>
                    {(Object.keys(STATUSES) as EntryStatus[]).map((s) => (
                      <option key={s} value={s}>
                        {STATUSES[s]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="label">Tags</label>
                <input className="input" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="docker, node, ci" />
              </div>
            </div>
          </div>

          <div className="grid gap-3 rounded-xl border border-line bg-panel-2 p-4 sm:grid-cols-2">
            <div className="sm:col-span-2 text-[12px] font-semibold">Video & links</div>
            <div className="sm:col-span-2">
              <IconInput
                icon={<PlayIcon size={14} />}
                value={form.videoUrl}
                onChange={(v) => set("videoUrl", v)}
                placeholder="YouTube video link — shown as a clean video"
                invalid={videoBad}
              />
            </div>
            <IconInput
              icon={<GithubIcon size={14} />}
              value={form.repoUrl}
              onChange={(v) => set("repoUrl", v)}
              placeholder="GitHub repository"
              invalid={repoBad}
            />
            <IconInput
              icon={<GlobeIcon size={14} />}
              value={form.deployUrl}
              onChange={(v) => set("deployUrl", v)}
              placeholder="Deploy link (live site)"
              invalid={deployBad}
            />
            <div className="sm:col-span-2">
              <IconInput
                icon={<LinkIcon size={14} />}
                value={form.demoUrl}
                onChange={(v) => set("demoUrl", v)}
                placeholder="Other link — Figma, docs, slides (optional)"
              />
            </div>
          </div>

          <div>
            <label className="label">Notes, steps & learnings</label>
            <textarea
              className="input min-h-28 font-mono text-[12.5px] leading-relaxed"
              value={form.content}
              onChange={(e) => set("content", e.target.value)}
              placeholder="Problem, steps, commands, errors you hit and how you fixed them…"
            />
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-line px-5 py-3">
          <button type="button" className="btn" onClick={closeDialog}>
            Cancel
          </button>
          <button className="btn-primary" disabled={!form.title.trim() || !!videoBad || !!repoBad || !!deployBad || busy}>
            {entry ? "Save" : "Create"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

/* ---------- Shared: template picker + project link ---------- */

function TemplatePicker({
  templates,
  value,
  onChange,
}: {
  templates: { id: string; name: string; description: string }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="grid gap-2">
      {templates.map((t) => (
        <button
          type="button"
          key={t.id}
          onClick={() => onChange(t.id)}
          className={`flex items-start gap-3 rounded-lg border p-3 text-left transition-colors ${
            value === t.id ? "border-accent bg-accent-soft" : "border-line hover:bg-hover"
          }`}
        >
          <span
            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
              value === t.id ? "border-accent" : "border-line-strong"
            }`}
          >
            {value === t.id && <span className="h-2 w-2 rounded-full bg-accent" />}
          </span>
          <span>
            <span className="block text-[13px] font-medium">{t.name}</span>
            <span className="block text-xs text-muted">{t.description}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

function ProjectSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { entries } = useData();
  return (
    <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Not linked</option>
      {entries.map((e) => (
        <option key={e.id} value={e.id}>
          {e.title}
        </option>
      ))}
    </select>
  );
}

function CreateDialog({
  open,
  kind,
  entryId,
  templates,
  onCreate,
}: {
  open: boolean;
  kind: "workflow" | "roadmap";
  entryId?: string;
  templates: { id: string; name: string; description: string }[];
  onCreate: (v: { title: string; description: string; entryId?: string; template: string }) => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [link, setLink] = useState("");
  const [template, setTemplate] = useState(templates[1]?.id ?? templates[0].id);

  useEffect(() => {
    if (!open) return;
    setTitle("");
    setDescription("");
    setLink(entryId ?? "");
    setTemplate(templates[kind === "roadmap" && !entryId ? 0 : 1]?.id ?? templates[0].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const chosen = templates.find((t) => t.id === template);

  function submit(e: React.SyntheticEvent) {
    e.preventDefault();
    onCreate({ title: title.trim() || chosen?.name || `Untitled ${kind}`, description, entryId: link || undefined, template });
  }

  return (
    <Dialog open={open} onClose={closeDialog} title={`New ${kind}`}>
      <form onSubmit={submit}>
        <div className="flex flex-col gap-4 p-4">
          <input
            className="w-full bg-transparent text-lg font-semibold outline-none placeholder:text-faint"
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={chosen?.name ?? "Title"}
          />
          <input
            className="-mt-2 w-full bg-transparent text-[13px] text-muted outline-none placeholder:text-faint"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What is it for?"
          />
          <div>
            <label className="label">Start from</label>
            <TemplatePicker templates={templates} value={template} onChange={setTemplate} />
          </div>
          <div>
            <label className="label">Link to project</label>
            <ProjectSelect value={link} onChange={setLink} />
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-line px-4 py-3">
          <button type="button" className="btn" onClick={closeDialog}>
            Cancel
          </button>
          <button className="btn-primary">Create {kind}</button>
        </div>
      </form>
    </Dialog>
  );
}

function WorkflowDialog({ open, entryId }: { open: boolean; entryId?: string }) {
  const router = useRouter();
  return (
    <CreateDialog
      open={open}
      kind="workflow"
      entryId={entryId}
      templates={WORKFLOW_TEMPLATES}
      onCreate={({ title, description, entryId, template }) => {
        const t = WORKFLOW_TEMPLATES.find((x) => x.id === template) ?? WORKFLOW_TEMPLATES[0];
        const wf = createWorkflow({ title, description, entryId, ...t.build() });
        closeDialog();
        router.push(`/workflows/${wf.id}`);
      }}
    />
  );
}

function RoadmapDialog({ open, entryId }: { open: boolean; entryId?: string }) {
  const router = useRouter();
  return (
    <CreateDialog
      open={open}
      kind="roadmap"
      entryId={entryId}
      templates={ROADMAP_TEMPLATES}
      onCreate={({ title, description, entryId, template }) => {
        const t = ROADMAP_TEMPLATES.find((x) => x.id === template) ?? ROADMAP_TEMPLATES[0];
        const rm = createRoadmap({ title, description, entryId, ...t.build() });
        closeDialog();
        router.push(`/roadmaps/${rm.id}`);
      }}
    />
  );
}
