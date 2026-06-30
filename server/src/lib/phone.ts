import { parsePhoneNumberFromString } from 'libphonenumber-js';

/**
 * Normalize a raw phone string to E.164 (e.g. "+13105551234") so the same
 * person from Aloware and HubSpot reconciles to one Contact. Returns null when
 * the input cannot be parsed into a valid number.
 *
 * Defaults to US ("US") when no country code is present, since ROA's Experience
 * Centers are US-based. Pass a different default region if that changes.
 */
export function normalizePhone(raw: string | null | undefined, defaultRegion = 'US'): string | null {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;
  const parsed = parsePhoneNumberFromString(trimmed, defaultRegion as never);
  if (!parsed || !parsed.isValid()) return null;
  return parsed.number; // E.164
}

/** Lowercase + trim an email for use as a fallback match key. */
export function normalizeEmail(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const e = String(raw).trim().toLowerCase();
  return e.length > 0 ? e : null;
}
