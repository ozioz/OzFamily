import { describe, expect, it } from 'vitest';
import {
  computeGramGoldFromSpot,
  isRatesFresh,
  parseFallbackSpotRates,
  parseRateNumber,
  parseTruncgilRates,
  RATES_TTL_MS,
} from '@/lib/rates';

describe('parseRateNumber', () => {
  it('parses Turkish formatted strings and standard JSON numbers', () => {
    expect(parseRateNumber('3.412,50')).toBe(3412.5);
    expect(parseRateNumber('35,48')).toBe(35.48);
    expect(parseRateNumber('38.25')).toBe(38.25);
    expect(parseRateNumber(3105.75)).toBe(3105.75);
  });

  it('rejects non-positive or malformed inputs', () => {
    expect(parseRateNumber(0)).toBeNull();
    expect(parseRateNumber(-5)).toBeNull();
    expect(parseRateNumber('abc')).toBeNull();
    expect(parseRateNumber(null)).toBeNull();
  });
});

describe('parseTruncgilRates', () => {
  it('parses Turkish today.json format with Satış and gram-altin', () => {
    const payload = {
      Update_Date: '2026-12-17 18:45:00',
      USD: { Alış: '35,10', Satış: '35,25' },
      EUR: { Alış: '37,80', Satış: '38,05' },
      'gram-altin': { Alış: '3.390,00', Satış: '3.412,50' },
    };

    expect(parseTruncgilRates(payload)).toEqual({
      USD_TRY: 35.25,
      EUR_TRY: 38.05,
      XAU_GRAM_TRY: 3412.5,
    });
  });

  it('parses v4 Rates wrapper format with GRA and Selling', () => {
    const payload = {
      Rates: {
        USD: { Buying: 35.1, Selling: 35.3 },
        EUR: { Buying: 37.9, Selling: 38.15 },
        GRA: { Buying: 3380, Selling: 3405.5 },
      },
    };

    expect(parseTruncgilRates(payload)).toEqual({
      USD_TRY: 35.3,
      EUR_TRY: 38.15,
      XAU_GRAM_TRY: 3405.5,
    });
  });

  it('returns null for incomplete or out-of-bounds payloads', () => {
    expect(parseTruncgilRates({})).toBeNull();
    expect(
      parseTruncgilRates({
        USD: { Satış: '0.5' },
        EUR: { Satış: '38,00' },
        'gram-altin': { Satış: '3.400,00' },
      })
    ).toBeNull();
  });
});

describe('parseFallbackSpotRates', () => {
  it('computes EUR_TRY cross rate and gram gold price from spot XAU/USD', () => {
    const erPayload = {
      result: 'success',
      rates: {
        TRY: 35.0,
        EUR: 0.92,
      },
    };
    const goldPayload = {
      symbol: 'XAU',
      price: 2650.0,
    };

    const parsed = parseFallbackSpotRates(erPayload, goldPayload);
    expect(parsed).not.toBeNull();
    expect(parsed?.USD_TRY).toBe(35);
    expect(parsed?.EUR_TRY).toBeCloseTo(38.0435, 3);
    expect(parsed?.XAU_GRAM_TRY).toBe(computeGramGoldFromSpot(2650, 35));
  });

  it('returns null when upstream fields are missing', () => {
    expect(parseFallbackSpotRates({ rates: {} }, { price: 2650 })).toBeNull();
  });
});

describe('isRatesFresh', () => {
  it('checks TTL boundaries accurately', () => {
    const now = 1_700_000_000_000;
    expect(isRatesFresh(now - RATES_TTL_MS + 1000, RATES_TTL_MS, now)).toBe(true);
    expect(isRatesFresh(now - RATES_TTL_MS, RATES_TTL_MS, now)).toBe(false);
    expect(isRatesFresh(0, RATES_TTL_MS, now)).toBe(false);
  });
});
