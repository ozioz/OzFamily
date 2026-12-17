export const TROY_OUNCE_IN_GRAMS = 31.1034768;
export const RATES_TTL_MS = 15 * 60 * 1000;

export interface ParsedRates {
  USD_TRY: number;
  EUR_TRY: number;
  XAU_GRAM_TRY: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Parses a positive number from raw JSON numbers or localized strings
 * such as "3.412,50", "35,18", "35.18", or 3412.5.
 */
export function parseRateNumber(val: unknown): number | null {
  if (typeof val === 'number') {
    if (!Number.isFinite(val) || val <= 0) {
      return null;
    }
    return Math.round(val * 10000) / 10000;
  }

  if (typeof val !== 'string') {
    return null;
  }

  const cleaned = val.trim().replace(/\s+/g, '').replace(/[₺$€]/g, '');
  if (!cleaned || !/^[0-9.,]+$/.test(cleaned)) {
    return null;
  }

  let normalized = cleaned;
  const hasDot = cleaned.includes('.');
  const hasComma = cleaned.includes(',');

  if (hasDot && hasComma) {
    const lastDot = cleaned.lastIndexOf('.');
    const lastComma = cleaned.lastIndexOf(',');
    if (lastComma > lastDot) {
      // Turkish format: 3.412,50 -> 3412.50
      normalized = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      // US format: 3,412.50 -> 3412.50
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (hasComma) {
    const commaCount = (cleaned.match(/,/g) ?? []).length;
    if (commaCount === 1) {
      normalized = cleaned.replace(',', '.');
    } else {
      return null;
    }
  } else if (hasDot) {
    const dotCount = (cleaned.match(/\./g) ?? []).length;
    if (dotCount > 1) {
      if (/^\d{1,3}(\.\d{3})+$/.test(cleaned)) {
        normalized = cleaned.replace(/\./g, '');
      } else {
        return null;
      }
    }
  }

  if (!/^\d+(\.\d+)?$/.test(normalized)) {
    return null;
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return null;
  }

  return Math.round(parsed * 10000) / 10000;
}

export function computeGramGoldFromSpot(
  xauUsdPerTroyOunce: number,
  usdTry: number
): number {
  const gramPrice = (xauUsdPerTroyOunce * usdTry) / TROY_OUNCE_IN_GRAMS;
  return Math.round(gramPrice * 100) / 100;
}

export function isValidRates(rates: ParsedRates): boolean {
  return (
    Number.isFinite(rates.USD_TRY) &&
    rates.USD_TRY > 1 &&
    rates.USD_TRY < 10000 &&
    Number.isFinite(rates.EUR_TRY) &&
    rates.EUR_TRY > 1 &&
    rates.EUR_TRY < 10000 &&
    Number.isFinite(rates.XAU_GRAM_TRY) &&
    rates.XAU_GRAM_TRY > 100 &&
    rates.XAU_GRAM_TRY < 1000000
  );
}

function extractTruncgilEntryPrice(entry: unknown): number | null {
  if (!isRecord(entry)) {
    return null;
  }
  const candidate =
    entry['Satış'] ??
    entry['Selling'] ??
    entry['Alış'] ??
    entry['Buying'] ??
    entry['selling'] ??
    entry['buying'];
  return parseRateNumber(candidate);
}

/**
 * Parses Trunçgil finance JSON (supports both Turkish keys like "gram-altin"/"Satış"
 * and v4 English keys like "GRA"/"Selling", with or without "Rates" wrapper).
 */
export function parseTruncgilRates(payload: unknown): ParsedRates | null {
  if (!isRecord(payload)) {
    return null;
  }

  const root = isRecord(payload['Rates']) ? payload['Rates'] : payload;

  const usd = extractTruncgilEntryPrice(root['USD']);
  const eur = extractTruncgilEntryPrice(root['EUR']);
  const gold =
    extractTruncgilEntryPrice(root['gram-altin']) ??
    extractTruncgilEntryPrice(root['GRA']);

  if (usd === null || eur === null || gold === null) {
    return null;
  }

  const parsed: ParsedRates = {
    USD_TRY: usd,
    EUR_TRY: eur,
    XAU_GRAM_TRY: gold,
  };

  return isValidRates(parsed) ? parsed : null;
}

/**
 * Parses secondary fallback APIs:
 * 1) open.er-api.com/v6/latest/USD -> { rates: { TRY, EUR } }
 * 2) api.gold-api.com/price/XAU -> { price }
 */
export function parseFallbackSpotRates(
  erPayload: unknown,
  goldPayload: unknown
): ParsedRates | null {
  if (!isRecord(erPayload) || !isRecord(goldPayload)) {
    return null;
  }

  const ratesMap = erPayload['rates'];
  if (!isRecord(ratesMap)) {
    return null;
  }

  const usdTry = parseRateNumber(ratesMap['TRY']);
  const usdEur = parseRateNumber(ratesMap['EUR']);
  const xauUsd = parseRateNumber(goldPayload['price']);

  if (usdTry === null || usdEur === null || xauUsd === null) {
    return null;
  }

  const eurTry = Math.round((usdTry / usdEur) * 10000) / 10000;
  const xauGramTry = computeGramGoldFromSpot(xauUsd, usdTry);

  const parsed: ParsedRates = {
    USD_TRY: usdTry,
    EUR_TRY: eurTry,
    XAU_GRAM_TRY: xauGramTry,
  };

  return isValidRates(parsed) ? parsed : null;
}

export function isRatesFresh(
  updatedAt: number,
  ttlMs: number = RATES_TTL_MS,
  now: number = Date.now()
): boolean {
  if (!Number.isFinite(updatedAt) || updatedAt <= 0) {
    return false;
  }
  return now - updatedAt < ttlMs;
}
