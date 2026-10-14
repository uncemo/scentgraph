// Username rules shared by sign-up, the post-OAuth picker and the profile editor.
// Mirrors the API validator (apps/api/app/schemas/users.py) and the DB check constraint.

export const USERNAME_RE = /^[a-z0-9_]{3,20}$/;

// The profile trigger assigns user_<8 hex chars of the id> to OAuth sign-ups that
// arrive without a username. Those users are asked to pick one before using the app.
const PLACEHOLDER_RE = /^user_[0-9a-f]{8}$/;

export function isPlaceholderUsername(username: string | null | undefined): boolean {
  return !!username && PLACEHOLDER_RE.test(username);
}

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

/** Human-readable reason the username is not allowed, or null if it's fine. */
export function usernameProblem(username: string): string | null {
  if (!USERNAME_RE.test(username)) {
    return 'Username must be 3–20 characters: lowercase letters, numbers, underscores.';
  }
  if (PLACEHOLDER_RE.test(username)) return 'Pick a username other than the default one.';
  return null;
}

/** Best-effort suggestion from the OAuth profile: "Doruk Yıldız" -> "dorukyildiz". */
export function suggestUsername(parts: Array<string | null | undefined>): string {
  for (const part of parts) {
    if (!part) continue;
    const base = part.includes('@') ? part.split('@')[0] : part;
    const cleaned = base
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '')
      .slice(0, 20);
    if (cleaned.length >= 3 && !PLACEHOLDER_RE.test(cleaned)) return cleaned;
  }
  return '';
}
