import "server-only";
import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { appUrl, createSession, handler, HttpError, isProd, randomToken, safeEqual, upsertUser } from "./auth";
import { getDb } from "./db";

/** Google + GitHub sign-in: authorization-code flow with `state` (CSRF) and PKCE. */

type Provider = "google" | "github";
const STATE_COOKIE = "quant_oauth";

const CONFIG = {
  google: {
    id: () => process.env.GOOGLE_CLIENT_ID,
    secret: () => process.env.GOOGLE_CLIENT_SECRET,
    authorize: "https://accounts.google.com/o/oauth2/v2/auth",
    token: "https://oauth2.googleapis.com/token",
    scope: "openid email profile",
  },
  github: {
    id: () => process.env.GITHUB_CLIENT_ID,
    secret: () => process.env.GITHUB_CLIENT_SECRET,
    authorize: "https://github.com/login/oauth/authorize",
    token: "https://github.com/login/oauth/access_token",
    scope: "read:user user:email",
  },
} as const;

export const providerEnabled = (p: Provider) => Boolean(CONFIG[p].id() && CONFIG[p].secret());

/** Only allow redirects back into this app. */
export function safeNext(next: string | null | undefined): string {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next.slice(0, 300) : "/";
}

const callbackUrl = (req: Request, p: Provider) => `${appUrl(req)}/api/auth/${p}/callback`;

export function startHandler(p: Provider) {
  return handler(async (req: Request) => {
    const cfg = CONFIG[p];
    if (!providerEnabled(p)) {
      return Response.redirect(`${appUrl(req)}/login?error=${p}_not_configured`, 302);
    }
    // Google sends you back to APP_URL. Start there too, or the sign-in cookie set here (say on 127.0.0.1 or
    // another port) isn't sent back to the callback and sign-in fails as "expired".
    const here = new URL(req.url);
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    if (!isProd && host && host !== new URL(appUrl(req)).host) {
      return Response.redirect(`${appUrl(req)}${here.pathname}${here.search}`, 302);
    }
    const state = randomToken(24);
    const verifier = randomToken(48);
    const challenge = createHash("sha256").update(verifier).digest("base64url");
    const next = safeNext(new URL(req.url).searchParams.get("next"));
    (await cookies()).set(STATE_COOKIE, JSON.stringify({ p, state, verifier, next }), {
      httpOnly: true,
      secure: isProd,
      sameSite: "lax",
      path: "/api/auth",
      maxAge: 600,
    });
    const url = new URL(cfg.authorize);
    url.searchParams.set("client_id", cfg.id()!);
    url.searchParams.set("redirect_uri", callbackUrl(req, p));
    url.searchParams.set("response_type", "code");
    url.searchParams.set("scope", cfg.scope);
    url.searchParams.set("state", state);
    url.searchParams.set("code_challenge", challenge);
    url.searchParams.set("code_challenge_method", "S256");
    if (p === "google") url.searchParams.set("prompt", "select_account");
    return Response.redirect(url.toString(), 302);
  });
}

async function profileFor(p: Provider, accessToken: string) {
  if (p === "google") {
    const r = await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { Authorization: `Bearer ${accessToken}` } });
    if (!r.ok) throw new HttpError(502, "Google sign-in failed");
    const u = await r.json();
    if (!u.email || u.email_verified !== true) throw new HttpError(403, "Your Google email isn't verified.");
    return { email: String(u.email), name: String(u.name ?? ""), image: String(u.picture ?? ""), usernameHint: String(u.email).split("@")[0] };
  }
  const h = { Authorization: `Bearer ${accessToken}`, Accept: "application/vnd.github+json", "User-Agent": "quant-app" };
  const [ur, er] = await Promise.all([fetch("https://api.github.com/user", { headers: h }), fetch("https://api.github.com/user/emails", { headers: h })]);
  if (!ur.ok || !er.ok) throw new HttpError(502, "GitHub sign-in failed");
  const u = await ur.json();
  const emails: { email: string; primary: boolean; verified: boolean }[] = await er.json();
  const primary = emails.find((e) => e.primary && e.verified) ?? emails.find((e) => e.verified);
  if (!primary) throw new HttpError(403, "Your GitHub account has no verified email.");
  return { email: primary.email, name: String(u.name ?? u.login ?? ""), image: String(u.avatar_url ?? ""), usernameHint: String(u.login ?? "") };
}

export function callbackHandler(p: Provider) {
  return async (req: Request): Promise<Response> => {
    const base = appUrl(req);
    const fail = (code: string, why = "") => {
      console.warn(`[auth:${p}] sign-in failed: ${code}${why ? ` (${why})` : ""}`);
      return Response.redirect(`${base}/login?error=${code}`, 302);
    };
    try {
      const cfg = CONFIG[p];
      const params = new URL(req.url).searchParams;
      const jar = await cookies();
      const raw = jar.get(STATE_COOKIE)?.value;
      jar.delete({ name: STATE_COOKIE, path: "/api/auth" });
      if (params.get("error")) return fail("cancelled", params.get("error") ?? "");
      let saved: { p: string; state: string; verifier: string; next: string };
      try {
        saved = JSON.parse(raw ?? "");
      } catch {
        return fail("expired", "no sign-in cookie: started on another address than APP_URL, took over 10 minutes, or the callback page was reloaded");
      }
      const state = params.get("state") ?? "";
      const code = params.get("code") ?? "";
      if (saved.p !== p || !state || !safeEqual(state, saved.state) || !code) return fail("state", "state doesn't match the sign-in that was started");

      const tr = await fetch(cfg.token, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
        body: new URLSearchParams({
          client_id: cfg.id()!,
          client_secret: cfg.secret()!,
          code,
          code_verifier: saved.verifier,
          grant_type: "authorization_code",
          redirect_uri: callbackUrl(req, p),
        }),
      });
      const tok = await tr.json().catch(() => ({}));
      if (!tr.ok || !tok.access_token) {
        return fail("token", `${tok.error ?? tr.status}${tok.error_description ? `: ${tok.error_description}` : ""}${tok.error === "invalid_grant" ? " — the code was already used (page reloaded?) or expired" : ""}`);
      }

      const prof = await profileFor(p, tok.access_token);
      const db = await getDb();
      const user = await upsertUser(db, { ...prof, provider: p });
      await createSession(db, user._id, req);
      return Response.redirect(`${base}${safeNext(saved.next)}`, 302);
    } catch (err) {
      if (err instanceof HttpError && err.status === 403) return fail(err.message.includes("suspended") ? "suspended" : "unverified");
      console.error(`[auth:${p}]`, err);
      return fail("server");
    }
  };
}
