import { langOf } from "@/components/code/run";
import { handler, HttpError, rateLimit, requireUser } from "@/lib/server/auth";
import { loadRoom } from "@/lib/server/rooms";
import { readJson, str } from "@/lib/server/sanitize";

/**
 * Runs code-room files on the code runner: a self-hosted Piston instance (https://github.com/engineer-man/piston),
 * set with CODE_RUNNER_URL (e.g. http://runner.internal:2000) and, if it needs one, CODE_RUNNER_TOKEN.
 * Piston runs each job in an isolated sandbox with time and memory limits; this route only checks who may run
 * what and passes the files through. Python, SQL and TypeScript run in the browser instead and never come here.
 */

export const maxDuration = 60;
type Ctx = { params: Promise<{ id: string }> };

const runnerUrl = () => {
  const base = (process.env.CODE_RUNNER_URL ?? "").trim().replace(/\/+$/, "");
  if (!base) return null;
  return /\/execute$/.test(base) ? base : `${base}/api/v2/execute`;
};

/** Whether this server has a code runner, so the room can say so before you press Run. */
export const GET = handler(async (_req: Request, ctx: Ctx) => {
  const { user, db } = await requireUser();
  await loadRoom(db, user._id, (await ctx.params).id);
  return Response.json({ server: Boolean(runnerUrl()) }, { headers: { "Cache-Control": "no-store" } });
});

const MAX_FILES = 40;
const MAX_TOTAL = 400_000;

/** { entry, files: { name: text }, stdin? } → { stdout, stderr, exitCode, ms } */
export const POST = handler(async (req: Request, ctx: Ctx) => {
  const { user, db } = await requireUser(req);
  await loadRoom(db, user._id, (await ctx.params).id);
  const url = runnerUrl();
  if (!url) throw new HttpError(501, "This server has no code runner yet. An admin can set one up with CODE_RUNNER_URL (a self-hosted Piston).");
  await rateLimit(`run:${user._id}`, 60, 600);

  const body = await readJson(req, MAX_TOTAL + 20_000);
  const entry = str(body.entry, 80);
  const lang = langOf(entry);
  if (!lang || lang.mode !== "server") throw new HttpError(400, "This file type can't run on the code runner.");
  const raw = (body.files ?? {}) as Record<string, unknown>;
  const names = Object.keys(raw).slice(0, MAX_FILES);
  if (!names.includes(entry)) throw new HttpError(400, "The file to run is missing.");
  let total = 0;
  const files = names.map((name) => {
    const content = typeof raw[name] === "string" ? (raw[name] as string) : "";
    total += content.length;
    return { name: str(name, 80), content };
  });
  if (total > MAX_TOTAL) throw new HttpError(413, "The project is too large to run (400 KB at most).");
  // Piston runs the first file; the others are available next to it
  files.sort((a, b) => (a.name === entry ? -1 : b.name === entry ? 1 : 0));

  const started = Date.now();
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(process.env.CODE_RUNNER_TOKEN ? { Authorization: process.env.CODE_RUNNER_TOKEN } : {}),
      },
      body: JSON.stringify({
        language: lang.piston,
        version: "*",
        files,
        stdin: str(body.stdin, 20_000),
        compile_timeout: 15_000,
        run_timeout: 8_000,
        compile_memory_limit: 512_000_000,
        run_memory_limit: 256_000_000,
      }),
      signal: AbortSignal.timeout(45_000),
    });
  } catch {
    throw new HttpError(502, "The code runner didn't answer. Try again in a moment.");
  }
  const data = (await res.json().catch(() => ({}))) as {
    message?: string;
    compile?: { stdout?: string; stderr?: string; code?: number | null };
    run?: { stdout?: string; stderr?: string; code?: number | null; signal?: string | null };
  };
  if (!res.ok) {
    const msg = String(data.message ?? "");
    throw new HttpError(502, /runtime is unknown|not found/i.test(msg) ? `${lang.name} isn't installed on the code runner. An admin can install it with Piston's ppman (package: ${lang.piston})` : `The code runner failed: ${msg.slice(0, 200) || res.status}`);
  }
  const compileFailed = data.compile && data.compile.code !== 0 && data.compile.code != null;
  const signal = data.run?.signal ? `\nStopped (${data.run.signal}): the program ran too long or used too much memory.` : "";
  return Response.json({
    stdout: compileFailed ? str(data.compile?.stdout, 100_000) : str(data.run?.stdout, 100_000),
    stderr: (compileFailed ? str(data.compile?.stderr, 100_000) : str(data.run?.stderr, 100_000)) + signal,
    exitCode: compileFailed ? (data.compile?.code ?? 1) : (data.run?.code ?? null),
    ms: Date.now() - started,
  });
});
