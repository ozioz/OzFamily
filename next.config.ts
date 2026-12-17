import type { NextConfig } from 'next';

const authProxyTarget = process.env.NEXT_PUBLIC_FIREBASE_AUTH_PROXY_TARGET;

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async rewrites() {
    if (!authProxyTarget) {
      return [];
    }
    const normalizedTarget = authProxyTarget.replace(/\/+$/, '');
    return [
      {
        source: '/__/auth/:path*',
        destination: `${normalizedTarget}/__/auth/:path*`,
      },
    ];
  },
  async headers() {
    return [
      {
        source: '/sw.js',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-cache, no-store, must-revalidate',
          },
          {
            key: 'Service-Worker-Allowed',
            value: '/',
          },
        ],
      },
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
