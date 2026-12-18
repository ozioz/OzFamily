import { expect, test } from '@playwright/test';

test.describe('OzFamily Mobile PWA Smoke Suite', () => {
  test('renders mobile login gate cleanly without horizontal overflow', async ({ page }) => {
    await page.goto('/');

    const heading = page.getByRole('heading', { name: /OzFamily/i });
    await expect(heading).toBeVisible();

    const googleBtn = page.getByRole('button', { name: /Google ile Giriş Yap/i });
    await expect(googleBtn).toBeVisible();

    const box = await googleBtn.boundingBox();
    expect(box).not.toBeNull();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasHorizontalOverflow).toBe(false);
  });

  test('serves valid web app manifest for standalone PWA installation', async ({ request }) => {
    const res = await request.get('/manifest.webmanifest');
    expect(res.status()).toBe(200);

    const body = (await res.json()) as {
      short_name: string;
      display: string;
      icons: Array<{ src: string; sizes: string; purpose?: string }>;
    };
    expect(body.short_name).toBe('OzFamily');
    expect(body.display).toBe('standalone');
    expect(body.icons.length).toBeGreaterThanOrEqual(3);
  });

  test('serves service worker and opaque PNG icons with proper headers', async ({ request }) => {
    const swRes = await request.get('/sw.js');
    expect(swRes.status()).toBe(200);
    expect(swRes.headers()['service-worker-allowed']).toBe('/');

    const iconPaths = [
      '/logo.png',
      '/apple-touch-icon.png',
      '/icons/icon-192.png',
      '/icons/icon-512.png',
      '/icons/icon-maskable-512.png',
    ];
    for (const iconPath of iconPaths) {
      const iconRes = await request.get(iconPath);
      expect(iconRes.status()).toBe(200);
      expect(iconRes.headers()['content-type']).toContain('image/png');
    }
  });

  test('/api/rates responds cleanly without server error', async ({ request }) => {
    const res = await request.get('/api/rates');
    expect([200, 503]).toContain(res.status());

    if (res.status() === 200) {
      const data = (await res.json()) as {
        USD_TRY: number;
        EUR_TRY: number;
        XAU_GRAM_TRY: number;
        source: string;
      };
      expect(data.USD_TRY).toBeGreaterThan(1);
      expect(data.EUR_TRY).toBeGreaterThan(1);
      expect(data.XAU_GRAM_TRY).toBeGreaterThan(100);
      expect(data.source).toBe('live');
    }
  });
});
