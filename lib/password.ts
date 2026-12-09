/** Passwortregeln der App: mind. 12 Zeichen, Groß- und Kleinbuchstabe, eine Zahl, ein Sonderzeichen
 * (entspricht der Supabase-Einstellung „Lowercase, uppercase letters, digits and symbols“). */

export const PASSWORD_MIN = 12;
export const PASSWORD_MAX = 72; // Grenze von bcrypt (Supabase Auth)

export type PasswordIssue = "min" | "max" | "upper" | "lower" | "digit" | "special";

export function passwordIssues(pw: string): PasswordIssue[] {
  const issues: PasswordIssue[] = [];
  if (pw.length < PASSWORD_MIN) issues.push("min");
  if (pw.length > PASSWORD_MAX) issues.push("max");
  if (!/\p{Lu}/u.test(pw)) issues.push("upper");
  if (!/\p{Ll}/u.test(pw)) issues.push("lower");
  if (!/\p{Nd}/u.test(pw)) issues.push("digit");
  if (!/[^\p{L}\p{Nd}\s]/u.test(pw)) issues.push("special");
  return issues;
}
