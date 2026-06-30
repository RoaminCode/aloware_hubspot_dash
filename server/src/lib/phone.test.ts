import { describe, expect, it } from 'vitest';
import { normalizeEmail, normalizePhone } from './phone.js';

describe('normalizePhone', () => {
  it('normalizes US numbers in various formats to the same E.164 value', () => {
    const variants = ['(310) 555-1234', '310-555-1234', '3105551234', '+13105551234'];
    const normalized = variants.map((v) => normalizePhone(v));
    expect(new Set(normalized)).toEqual(new Set(['+13105551234']));
  });

  it('respects an explicit country code over the default region', () => {
    expect(normalizePhone('+44 20 7946 0958')).toBe('+442079460958');
  });

  it('returns null for empty, nullish, or invalid input', () => {
    expect(normalizePhone(null)).toBeNull();
    expect(normalizePhone(undefined)).toBeNull();
    expect(normalizePhone('')).toBeNull();
    expect(normalizePhone('   ')).toBeNull();
    expect(normalizePhone('not-a-phone')).toBeNull();
  });
});

describe('normalizeEmail', () => {
  it('lowercases and trims', () => {
    expect(normalizeEmail('  Shane@RVsofAmerica.com ')).toBe('shane@rvsofamerica.com');
  });

  it('returns null for empty/nullish', () => {
    expect(normalizeEmail(null)).toBeNull();
    expect(normalizeEmail('')).toBeNull();
  });
});
