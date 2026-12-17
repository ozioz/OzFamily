import { NextResponse } from 'next/server';
import {
  parseFallbackSpotRates,
  parseTruncgilRates,
  type ParsedRates,
} from '@/lib/rates';

export const revalidate = 900;

const TRUNCGIL_URL = 'https://finance.truncgil.com/today.json';
const ER_API_URL = 'https://open.er-api.com/v6/latest/USD';
const GOLD_API_URL = 'https://api.gold-api.com/price/XAU';

async function fetchJsonWithTimeout(url: string, timeoutMs = 4000): Promise<unknown> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
      },
      next: { revalidate: 900 },
    });

    if (!response.ok) {
      return null;
    }

    return (await response.json()) as unknown;
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

async function fetchPrimaryRates(): Promise<ParsedRates | null> {
  const payload = await fetchJsonWithTimeout(TRUNCGIL_URL);
  return parseTruncgilRates(payload);
}

async function fetchFallbackRates(): Promise<ParsedRates | null> {
  const [erPayload, goldPayload] = await Promise.all([
    fetchJsonWithTimeout(ER_API_URL),
    fetchJsonWithTimeout(GOLD_API_URL),
  ]);
  return parseFallbackSpotRates(erPayload, goldPayload);
}

export async function GET() {
  const primary = await fetchPrimaryRates();
  const resolved = primary ?? (await fetchFallbackRates());

  if (!resolved) {
    return NextResponse.json(
      { error: 'UPSTREAM_UNAVAILABLE' },
      {
        status: 503,
        headers: {
          'Cache-Control': 'no-store',
        },
      }
    );
  }

  return NextResponse.json(
    {
      USD_TRY: resolved.USD_TRY,
      EUR_TRY: resolved.EUR_TRY,
      XAU_GRAM_TRY: resolved.XAU_GRAM_TRY,
      updatedAt: Date.now(),
      source: 'live' as const,
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'public, s-maxage=900, stale-while-revalidate=3600',
      },
    }
  );
}
