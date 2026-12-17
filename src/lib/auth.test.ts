import { describe, expect, it } from 'vitest';
import {
  hasPlaceholderAllowedEmails,
  isEmailAllowed,
  parseAllowedEmails,
  resolvePartnerRoleForEmail,
} from '@/lib/auth';

describe('parseAllowedEmails', () => {
  it('normalizes whitespace and case for comma-separated emails', () => {
    expect(parseAllowedEmails(' Ali@Gmail.com ,  ayse@gmail.com ')).toEqual([
      'ali@gmail.com',
      'ayse@gmail.com',
    ]);
  });

  it('returns an empty list when undefined or empty', () => {
    expect(parseAllowedEmails(undefined)).toEqual([]);
    expect(parseAllowedEmails('  ')).toEqual([]);
  });
});

describe('hasPlaceholderAllowedEmails', () => {
  it('detects empty or placeholder whitelists', () => {
    expect(hasPlaceholderAllowedEmails(undefined)).toBe(true);
    expect(hasPlaceholderAllowedEmails('spouse1@gmail.com,spouse2@gmail.com')).toBe(true);
    expect(hasPlaceholderAllowedEmails('ali@gmail.com,ayse@gmail.com')).toBe(false);
  });
});

describe('isEmailAllowed', () => {
  const allowed = ['ali@gmail.com', 'ayse@gmail.com'];

  it('fails closed when email or whitelist is missing', () => {
    expect(isEmailAllowed(null, allowed)).toBe(false);
    expect(isEmailAllowed(undefined, allowed)).toBe(false);
    expect(isEmailAllowed('ali@gmail.com', [])).toBe(false);
  });

  it('allows exact matches regardless of casing or surrounding whitespace', () => {
    expect(isEmailAllowed('ALI@GMAIL.COM', allowed)).toBe(true);
    expect(isEmailAllowed(' ayse@gmail.com ', allowed)).toBe(true);
  });

  it('rejects unauthorized emails', () => {
    expect(isEmailAllowed('stranger@gmail.com', allowed)).toBe(false);
    expect(isEmailAllowed('ali@gmail.com.evil.com', allowed)).toBe(false);
  });
});

describe('resolvePartnerRoleForEmail', () => {
  const allowed = ['ali@gmail.com', 'ayse@gmail.com'];

  it('maps first email to partner_1 and second email to partner_2', () => {
    expect(resolvePartnerRoleForEmail('ali@gmail.com', allowed)).toBe('partner_1');
    expect(resolvePartnerRoleForEmail('AYSE@GMAIL.COM', allowed)).toBe('partner_2');
  });
});
