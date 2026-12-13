import { TECHNOLOGIES } from "./technologies";

/** Learning pages anyone can open without an account. Everything else needs sign-in. */
const SPACES = new Set(TECHNOLOGIES.map((t) => `/${t.slug}`));
const PREFIXES = ["/technologies", "/t/", "/labs", "/dsa", "/about", "/runner.html"];

export function isPublicPath(path: string): boolean {
  return SPACES.has(path) || PREFIXES.some((p) => path === p || path.startsWith(p.endsWith("/") ? p : `${p}/`));
}
