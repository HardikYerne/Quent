# Quant

Learn, visualize and build engineering projects: **Learn → Understand → Visualize → Implement → Build → Share.**

## Run

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
```

Deploy: import the repo in Vercel. No configuration needed.

## Features

- **Developer / Light mode**: toggle at the bottom of the sidebar, remembered per browser.
- **Command palette**: `Ctrl/Cmd + K` to create anything, jump to any page, project, workflow or roadmap, or switch theme.
- **Work**: unlimited projects, mini projects, topics and notes. List view or status board (drag cards between Planned / In progress / Done).
- **Workflows**: node-graph builder. Add trigger/step/check/deploy/note nodes, drag to move, drag a node's right handle onto another node to connect, pan/zoom, and **Run** to animate execution order. Templates: CI/CD pipeline, learning loop, blank.
- **Roadmaps**: phase boards with drag-and-drop items, check-offs and progress. Templates include the full Quant platform roadmap (8 phases).
- Workflows and roadmaps can be linked to a project and show up on its page.
- **Activity & streak**: GitHub-style heatmap, current/longest streak, history, manual logs (including back-dating), export/import backup.
- **Library**: 10 technology spaces with learning path, lab, source code, and your own work. Interactive CI/CD pipeline lab.

## What counts as a contribution

Creating or updating an item, editing a workflow or roadmap (once per day each), checking off a roadmap item, or logging something manually.
One contribution a day keeps the streak alive; if today is still empty the streak shows as at risk until midnight.

## Data

Phase 1 stores everything in the browser's `localStorage` (`lib/store.ts`). Use **Export** on the Activity page to back up.
Moving to a database later only requires replacing `lib/store.ts`.

## Structure

```
app/            /, /projects, /workflows, /roadmaps, /contributions, /technologies, /[tech], /labs
components/     AppShell, Sidebar, CommandPalette, dialogs, WorkflowEditor, RoadmapBoard, Heatmap, …
lib/            store.ts (data), ui.ts (dialogs/toasts/theme), templates.ts, technologies.ts, streak.ts, dates.ts
app/icon.svg    favicon / logo mark
```

## Accounts, storage & security

Quant is multi-user: each person signs in, their data is stored in **MongoDB**, and images/files go to **Vercel Blob**.

### Setup (`.env.local`, never committed — see `.env.example`)

| Variable | What it is |
| --- | --- |
| `MONGODB_URI`, `MONGODB_DB` | MongoDB Atlas connection string. In Atlas → **Network Access**, allow your IP (and `0.0.0.0/0` for Vercel). |
| `BLOB_READ_WRITE_TOKEN` | Vercel → Storage → Blob → your store → `.env.local` tab. Needed for cover images, profile photos and note attachments. |
| `ADMIN_EMAIL` | This account gets the `/admin` panel. |
| `GMAIL_USER`, `GMAIL_APP_PASSWORD` | Sends sign-in codes (Google Account → Security → App passwords). Without it, in development the code is printed in the `npm run dev` terminal. |
| `AUTH_SECRET` | Random secret used to hash sign-in codes. |
| `APP_URL` | `http://localhost:3000` locally, your domain in production. |
| `GOOGLE_CLIENT_ID/SECRET` | Google Cloud → Credentials → OAuth client (Web). Redirect URI: `APP_URL/api/auth/google/callback`. |
| `GITHUB_CLIENT_ID/SECRET` | GitHub → Settings → Developer settings → OAuth Apps. Callback: `APP_URL/api/auth/github/callback`. |
| `CODE_RUNNER_URL`, `CODE_RUNNER_TOKEN` | Optional. A self-hosted [Piston](https://github.com/engineer-man/piston) (`docker run --privileged -dit -p 2000:2000 --name piston_api ghcr.io/engineer-man/piston`, then install the languages you want with Piston's `ppman`, see its README; set `CODE_RUNNER_URL=http://<host>:2000`) so code rooms can run Java, C, C++, Go, Rust and more. Python, SQL, TypeScript and web projects run in the browser without it. |

On Vercel, add the same variables under Project → Settings → Environment Variables.

### What's protected

- **Sign-in:** Google / GitHub (OAuth with `state` + PKCE) or a 6-digit email code (hashed, 10-minute expiry, 5 tries, rate-limited). No passwords are stored.
- **Sessions:** random token in an `HttpOnly`, `SameSite=Lax` (and `Secure` in production) cookie; only its SHA-256 hash is stored. Signing out or suspension ends it.
- **Every API route** checks the session on the server, scopes data to its owner, rejects cross-site requests (Origin check) and validates every field (links must be `http(s)`, sizes capped). Rate limits on sign-in, sync, uploads, follows, notes and search.
- **Privacy:** private accounts, and per-item audiences (everyone / followers / only me) for projects and activity; who can send you notes; hide from search. Blocking hides both people from each other everywhere. Emails are never shown to other users.
- **Files:** checked by their real bytes (images, PDF, ZIP, MP4, MP3, text/code only; no HTML/SVG/scripts), max 4 MB. Note attachments are only served to the sender and recipient, through `/api/notes/item/[id]/file`, so their storage URL is never exposed.
- **Headers:** Content-Security-Policy, `X-Frame-Options: DENY`, `nosniff`, strict referrer, HSTS in production.
- **Admin** (`/admin`): checked on the server; everyone else gets a 404. Shows all users and data, can suspend or delete accounts and remove content. Note *contents* are not shown to the admin.
