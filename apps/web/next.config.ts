import type { NextConfig } from 'next';

function extractOrigin(rawUrl: string | undefined): string | null {
  if (!rawUrl) return null;
  try {
    return new URL(rawUrl).origin;
  } catch {
    return null;
  }
}

function buildContentSecurityPolicy(): string {
  const connectOrigins = new Set<string>(["'self'"]);
  const apiOrigin = extractOrigin(process.env.NEXT_PUBLIC_API_BASE_URL);
  const supabaseOrigin = extractOrigin(process.env.NEXT_PUBLIC_SUPABASE_URL);
  if (apiOrigin) connectOrigins.add(apiOrigin);
  if (supabaseOrigin) connectOrigins.add(supabaseOrigin);
  if (process.env.NODE_ENV !== 'production') {
    connectOrigins.add('http://localhost:4000');
    connectOrigins.add('http://127.0.0.1:4000');
    connectOrigins.add('http://127.0.0.1:4545');
  }

  return [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src ${Array.from(connectOrigins).join(' ')}`,
  ].join('; ');
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ['@zenqua/design-tokens', '@zenqua/api-contract', '@zenqua/copy-catalog'],
  async headers() {
    const securityHeaders = [
      { key: 'Content-Security-Policy', value: buildContentSecurityPolicy() },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      {
        key: 'Permissions-Policy',
        value: 'camera=(), microphone=(), geolocation=()',
      },
      ...(process.env.NODE_ENV === 'production'
        ? [
            {
              key: 'Strict-Transport-Security',
              value: 'max-age=31536000; includeSubDomains',
            },
          ]
        : []),
    ];

    return [
      {
        source: '/:path*',
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
