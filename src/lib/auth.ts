import type { PartnerRole } from '@/types/budget';

const PLACEHOLDER_EMAILS = new Set(['spouse1@gmail.com', 'spouse2@gmail.com']);

/**
 * Parses a comma-separated list of whitelisted emails into normalized lowercase entries.
 */
export function parseAllowedEmails(raw: string | undefined): string[] {
  if (!raw) {
    return [];
  }

  return raw
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter((entry) => entry.length > 0 && entry.includes('@'));
}

/**
 * Checks if the whitelist is empty or still contains the default placeholder emails.
 */
export function hasPlaceholderAllowedEmails(raw: string | undefined): boolean {
  const parsed = parseAllowedEmails(raw);
  if (parsed.length === 0) {
    return true;
  }
  return parsed.some((email) => PLACEHOLDER_EMAILS.has(email));
}

/**
 * Fail-closed email whitelist check. Returns false when whitelist or email is missing.
 */
export function isEmailAllowed(
  email: string | null | undefined,
  allowedEmails: readonly string[]
): boolean {
  if (!email || allowedEmails.length === 0) {
    return false;
  }

  const normalizedEmail = email.trim().toLowerCase();
  return allowedEmails.some((allowed) => allowed.trim().toLowerCase() === normalizedEmail);
}

/**
 * Maps the 1st whitelisted spouse to partner_1 and the 2nd to partner_2.
 */
export function resolvePartnerRoleForEmail(
  email: string | null | undefined,
  allowedEmails: readonly string[]
): PartnerRole {
  if (!email || allowedEmails.length < 2) {
    return 'partner_1';
  }

  const normalizedEmail = email.trim().toLowerCase();
  const secondSpouse = allowedEmails[1]?.trim().toLowerCase();
  return normalizedEmail === secondSpouse ? 'partner_2' : 'partner_1';
}
