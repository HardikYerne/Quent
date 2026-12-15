/**
 * Language runtimes for the browser code runner, downloaded by the room page (not by the runner).
 *
 * Why: the runner lives in an iframe sandboxed without allow-same-origin, so code typed into a room can't act
 * as you. Browsers give such opaque-origin frames a throwaway HTTP cache, so if the runner fetched Python
 * itself it would download ~14 MB again on every visit. The room page fetches the same pinned files with the
 * normal, long-lived cache and hands copies to the runner. Files are cached once per page session too.
 * Keep these URLs in step with public/runner.html.
 */

const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v0.27.7/full/";
const SQLJS = "https://cdn.jsdelivr.net/npm/sql.js@1.13.0/dist/";
const TYPESCRIPT = "https://cdn.jsdelivr.net/npm/typescript@5.8.3/lib/typescript.js";

const FILES: Record<string, string[]> = {
  Python: ["pyodide.js", "pyodide.asm.js", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json"].map((f) => PYODIDE + f),
  SQL: ["sql-wasm.js", "sql-wasm.wasm"].map((f) => SQLJS + f),
  TypeScript: [TYPESCRIPT],
};

const memo = new Map<string, Promise<ArrayBuffer>>();
function get(url: string) {
  let p = memo.get(url);
  if (!p) {
    p = fetch(url, { cache: "force-cache", mode: "cors", credentials: "omit" }).then((r) => {
      if (!r.ok) throw new Error(`${r.status}`);
      return r.arrayBuffer();
    });
    p.catch(() => memo.delete(url));
    memo.set(url, p);
  }
  return p;
}

/** The runtime files for a language (url → bytes), or null if they couldn't be downloaded (the runner then fetches them itself). */
export async function runtimeAssets(lang: string): Promise<Record<string, ArrayBuffer> | null> {
  const urls = FILES[lang];
  if (!urls) return null;
  try {
    const bufs = await Promise.all(urls.map(get));
    return Object.fromEntries(urls.map((u, i) => [u, bufs[i]]));
  } catch {
    return null;
  }
}
