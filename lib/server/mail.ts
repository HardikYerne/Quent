import "server-only";
import nodemailer from "nodemailer";
import { isProd } from "./auth";

/** Sends mail through Gmail SMTP with an App Password (GMAIL_USER + GMAIL_APP_PASSWORD). */

let transport: ReturnType<typeof nodemailer.createTransport> | null = null;

function getTransport() {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, "");
  if (!user || !pass) return null;
  transport ??= nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
  return transport;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

type CodeKind = "login" | "signup" | "reset";
const COPY: Record<CodeKind, { subject: string; title: string; text: string; ignore: string }> = {
  login: { subject: "is your Quant sign-in code", title: "Sign in to Quant", text: "Enter this code to finish signing in.", ignore: "If you didn't try to sign in, you can ignore this email." },
  signup: { subject: "is your Quant verification code", title: "Verify your email", text: "Enter this code to finish creating your Quant account.", ignore: "If you didn't sign up for Quant, you can ignore this email." },
  reset: { subject: "is your Quant password reset code", title: "Reset your password", text: "Enter this code to choose a new password. Signing in with it signs you out on your other devices.", ignore: "If you didn't ask to reset your password, ignore this email — your password stays the same." },
};

/** Email a 6-digit code (sign-in, sign-up verification or password reset). */
export async function sendCode(to: string, code: string, kind: CodeKind = "login") {
  const c = COPY[kind];
  const t = getTransport();
  if (!t) {
    if (isProd) throw new Error("Email is not configured (GMAIL_USER / GMAIL_APP_PASSWORD).");
    // Local development without SMTP: print the code to the server terminal.
    console.log(`\n[quant] ${c.title} — code for ${to}: ${code}\n`);
    return;
  }
  await t.sendMail({
    from: `"Quant" <${process.env.GMAIL_USER}>`,
    to,
    subject: `${code} ${c.subject}`,
    text: `${c.title}\n\nYour code is ${code}\n\n${c.text} It expires in 10 minutes.\n\n${c.ignore}`,
    html: `<div style="font-family:system-ui,sans-serif;max-width:420px;margin:auto;padding:24px">
      <h2 style="margin:0 0 8px;color:#1d1530">${esc(c.title)}</h2>
      <p style="color:#675f80;margin:0 0 20px">${esc(c.text)} It expires in 10 minutes.</p>
      <div style="font-size:32px;font-weight:700;letter-spacing:8px;background:#f3f0fa;color:#7c3aed;padding:16px;text-align:center;border-radius:12px">${esc(code)}</div>
      <p style="color:#a69fbd;font-size:12px;margin-top:20px">${esc(c.ignore)}</p>
    </div>`,
  });
}

export const sendLoginCode = (to: string, code: string) => sendCode(to, code, "login");
