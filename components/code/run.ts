/**
 * Which file a code room runs, and where:
 *   web     → the sandboxed preview page (HTML/CSS/JS, or a plain .js file), as before
 *   browser → the sandboxed runner page (/runner.html): Python (Pyodide), SQL (SQLite) and TypeScript, no server needed
 *   server  → the code runner service (a self-hosted Piston, set with CODE_RUNNER_URL): Java, C, C++, Go, Rust, …
 * Shared by the code room page and the run API, so both agree on the language of every file.
 */

export type RunMode = "browser" | "server";
export type Lang = { name: string; mode: RunMode; /** Piston language or alias, for the server runner. */ piston: string };

const LANGS: Record<string, Lang> = {
  py: { name: "Python", mode: "browser", piston: "python" },
  sql: { name: "SQL", mode: "browser", piston: "sqlite3" },
  ts: { name: "TypeScript", mode: "browser", piston: "typescript" },
  java: { name: "Java", mode: "server", piston: "java" },
  c: { name: "C", mode: "server", piston: "c" },
  cpp: { name: "C++", mode: "server", piston: "c++" },
  cc: { name: "C++", mode: "server", piston: "c++" },
  cxx: { name: "C++", mode: "server", piston: "c++" },
  go: { name: "Go", mode: "server", piston: "go" },
  rs: { name: "Rust", mode: "server", piston: "rust" },
  cs: { name: "C#", mode: "server", piston: "csharp" },
  kt: { name: "Kotlin", mode: "server", piston: "kotlin" },
  rb: { name: "Ruby", mode: "server", piston: "ruby" },
  php: { name: "PHP", mode: "server", piston: "php" },
  swift: { name: "Swift", mode: "server", piston: "swift" },
  sh: { name: "Bash", mode: "server", piston: "bash" },
  dart: { name: "Dart", mode: "server", piston: "dart" },
  pl: { name: "Perl", mode: "server", piston: "perl" },
  lua: { name: "Lua", mode: "server", piston: "lua" },
  hs: { name: "Haskell", mode: "server", piston: "haskell" },
  ex: { name: "Elixir", mode: "server", piston: "elixir" },
  exs: { name: "Elixir", mode: "server", piston: "elixir" },
  scala: { name: "Scala", mode: "server", piston: "scala" },
  r: { name: "R", mode: "server", piston: "rscript" },
  jl: { name: "Julia", mode: "server", piston: "julia" },
  zig: { name: "Zig", mode: "server", piston: "zig" },
  nim: { name: "Nim", mode: "server", piston: "nim" },
};

const ext = (name: string) => name.slice(name.lastIndexOf(".") + 1).toLowerCase();
export const langOf = (name: string): Lang | null => (name.includes(".") ? (LANGS[ext(name)] ?? null) : null);

export type RunTarget = { kind: "web" } | { kind: "console"; entry: string; lang: Lang } | { kind: "none" };

const isWeb = (n: string) => /\.html?$/i.test(n) || /\.m?js$/i.test(n);

/**
 * The thing to run: a web project when it has an HTML page; otherwise the open file if it's runnable,
 * else a `main.*` file, else any runnable file; a plain .js project still uses the web preview.
 */
export function runTarget(names: string[], active: string | null): RunTarget {
  if (names.some((n) => /\.html?$/i.test(n))) return { kind: "web" };
  const pick = (n: string | null | undefined): RunTarget | null => {
    if (!n) return null;
    if (/\.m?js$/i.test(n)) return { kind: "web" };
    const lang = langOf(n);
    return lang ? { kind: "console", entry: n, lang } : null;
  };
  return (
    pick(active) ??
    pick(names.find((n) => /^main\./i.test(n) && (langOf(n) || isWeb(n)))) ??
    pick(names.find((n) => langOf(n) || isWeb(n))) ?? { kind: "none" }
  );
}

export type RunResult = { stdout: string; stderr: string; exitCode: number | null; ms: number };
