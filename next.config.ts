import type {NextConfig} from 'next';

const dev = process.env.NODE_ENV === 'development';
const vercelPreview = process.env.VERCEL_ENV === 'preview' ? ' https://vercel.live' : '';
const authDomain = process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim();
const firebaseFrame = authDomain && /^[a-z0-9.-]+$/i.test(authDomain) ? ` https://${authDomain}` : '';

// Statyczne strony App Routera korzystają ze skryptów startowych osadzonych w HTML.
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''} https://apis.google.com https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/${vercelPreview}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://picsum.photos https://fastly.picsum.photos https://*.googleusercontent.com https://firebasestorage.googleapis.com https://*.firebasestorage.app",
  "font-src 'self' data:",
  `connect-src 'self' https://firestore.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firebaseinstallations.googleapis.com https://firebaseremoteconfig.googleapis.com https://firebaseremoteconfigrealtime.googleapis.com https://content-firebaseappcheck.googleapis.com https://firebasestorage.googleapis.com https://*.firebasestorage.app https://www.google.com/recaptcha/ https://recaptchaenterprise.googleapis.com${vercelPreview}${dev ? ' ws: wss:' : ''}`,
  `frame-src 'self' https://*.firebaseapp.com https://accounts.google.com https://www.google.com/recaptcha/${firebaseFrame}${vercelPreview}`,
  "worker-src 'self' blob:",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

const nextConfig: NextConfig = {
  reactStrictMode: true,
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  // Allow access to remote image placeholder.
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'picsum.photos',
        port: '',
        pathname: '/**', // This allows any path under the hostname
      },
    ],
  },
  output: 'standalone',
  serverExternalPackages: ['firebase-admin', '@google-cloud/firestore', 'nodemailer'],
  // Middleware stosuje blokadę również wtedy, gdy żądanie ma końcowy ukośnik.
  skipTrailingSlashRedirect: true,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'Content-Security-Policy', value: contentSecurityPolicy },
        ],
      },
      ...['/waitlist/potwierdz', '/api/waitlist/confirm', '/api/waitlist/status'].map((source) => ({
        source,
        headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }],
      })),
    ];
  },
  transpilePackages: ['motion'],
  webpack: (config, {dev}) => {
    // HMR is disabled in AI Studio via DISABLE_HMR env var.
    // Do not modify—file watching is disabled to prevent flickering during agent edits.
    if (dev && process.env.DISABLE_HMR === 'true') {
      config.watchOptions = {
        ignored: /.*/,
      };
    }
    return config;
  },
};

export default nextConfig;
