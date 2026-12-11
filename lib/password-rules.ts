/** Password rules, shared by the sign-up / reset forms (live checklist) and the server (enforcement). */

export const PASSWORD_RULES: { label: string; test: (p: string) => boolean }[] = [
  { label: "At least 8 characters", test: (p) => p.length >= 8 },
  { label: "Upper- and lower-case letters", test: (p) => /[a-z]/.test(p) && /[A-Z]/.test(p) },
  { label: "A number", test: (p) => /\d/.test(p) },
  { label: "A symbol, like ! ? # or @", test: (p) => /[^A-Za-z0-9]/.test(p) },
];

const COMMON = new Set([
  "password", "password1", "password123", "12345678", "123456789", "1234567890", "qwerty123", "qwertyuiop", "11111111",
  "iloveyou", "admin123", "welcome1", "letmein1", "abc12345", "passw0rd", "football1", "monkey123", "sunshine1", "princess1",
  "password1!", "password@123", "welcome@123", "admin@123", "qwerty@123",
]);

/** Returns the first problem with a password, or "" if it's fine. */
export function passwordProblem(password: string, ctx: { email?: string; username?: string } = {}): string {
  if (password.length < 8) return "Use at least 8 characters.";
  if (password.length > 128) return "Use at most 128 characters.";
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password)) return "Use both upper- and lower-case letters.";
  if (!/\d/.test(password)) return "Add at least one number.";
  if (!/[^A-Za-z0-9]/.test(password)) return "Add at least one symbol, like ! ? # or @.";
  const lower = password.toLowerCase();
  if (COMMON.has(lower)) return "That password is too common. Pick something harder to guess.";
  const local = ctx.email?.split("@")[0]?.toLowerCase();
  if ((ctx.username && ctx.username.length >= 3 && lower.includes(ctx.username.toLowerCase())) || (local && local.length >= 3 && lower.includes(local))) {
    return "Don't put your username or email in your password.";
  }
  return "";
}

/** 0–4 strength score for the meter: rules met, plus a point for length 12+. */
export function passwordScore(password: string): number {
  if (!password) return 0;
  const met = PASSWORD_RULES.filter((r) => r.test(password)).length;
  return Math.min(4, Math.max(1, met - 1 + (password.length >= 12 ? 1 : 0)));
}

export const USERNAME_HINT = "3–20 characters: lowercase letters, numbers or _";
export const cleanUsername = (u: string) => u.toLowerCase().replace(/^@/, "").replace(/[^a-z0-9_]/g, "").slice(0, 20);
