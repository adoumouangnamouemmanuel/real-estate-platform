import type { NextConfig } from "next";

const mediaOrigin = new URL(
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1",
);
const storageOrigin = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL)
  : null;
const nextConfig: NextConfig = {
  output: "standalone",
  images: {
    unoptimized: ["localhost", "127.0.0.1", "[::1]"].includes(
      mediaOrigin.hostname,
    ),
    remotePatterns: [
      {
        protocol: mediaOrigin.protocol === "https:" ? "https" : "http",
        hostname: mediaOrigin.hostname,
        port: mediaOrigin.port,
        pathname: "/demo/property-photos/**",
      },
      ...(storageOrigin
        ? [
            {
              protocol: "https" as const,
              hostname: storageOrigin.hostname,
              pathname: "/storage/v1/object/public/uploads/**",
            },
          ]
        : []),
      {
        protocol: mediaOrigin.protocol === "https:" ? "https" : "http",
        hostname: mediaOrigin.hostname,
        port: mediaOrigin.port,
        pathname: "/uploads/**",
      },
      // Property and developer media is served from Cloudinary in production — see docs/ARCHITECTURE.md §7.
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
        pathname: "/**",
      },
      // Demo/mock property photography only (services/mocks/properties.mock.ts) —
      // real, licensed Unsplash photography standing in for real listings until
      // real developer-uploaded media exists. Never a production image source.
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        pathname: "/**",
      },
    ],
  },

  // Baseline security headers, applied regardless of backend readiness — see
  // the Platform Readiness Review (docs/ARCHITECTURE.md) for the full context.
  // A real Content-Security-Policy is deliberately deferred: it needs to be
  // scoped against the real backend's origin and Cloudinary's asset domains
  // to avoid shipping either a broken or a meaninglessly permissive policy.
  async redirects() {
    return [
      // The (dashboard) route group in Next.js doesn't add /dashboard to the URL.
      // These redirects let users navigate to /dashboard/listings, /dashboard/appointments, etc.
      // and land on the correct pages at /listings, /appointments, etc.
      {
        source: "/dashboard/listings",
        destination: "/listings",
        permanent: false,
      },
      {
        source: "/dashboard/listings/:path*",
        destination: "/listings/:path*",
        permanent: false,
      },
      {
        source: "/dashboard/appointments",
        destination: "/appointments",
        permanent: false,
      },
      {
        source: "/dashboard/appointments/:path*",
        destination: "/appointments/:path*",
        permanent: false,
      },
      {
        source: "/dashboard/analytics",
        destination: "/analytics",
        permanent: false,
      },
      {
        source: "/dashboard/notifications",
        destination: "/notifications",
        permanent: false,
      },
    ];
  },

  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Referrer-Policy",
            value: "no-referrer",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
