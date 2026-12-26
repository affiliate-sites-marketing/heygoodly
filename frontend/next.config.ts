import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  cacheMaxMemorySize: 10 * 1024 * 1024,
  experimental: {
    proxyTimeout: 120_000,
    staleTimes: {
      dynamic: 300,
      static: 300,
    },
    turbopackPluginRuntimeStrategy: "forceWorkerThreads",
  },
  images: {
    unoptimized: process.env.NEXT_DISABLE_IMAGE_OPTIMIZATION === 'true',
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 2592000,
    dangerouslyAllowLocalIP: true,
    localPatterns: [
      {
        pathname: '/**',
      },
    ],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
        pathname: '/**',
      },
      {
        protocol: 'http',
        hostname: '**',
        pathname: '/**',
      },
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    const backendOrigin = (
      process.env.BACKEND_INTERNAL_URL ||
      process.env.NEXT_PUBLIC_API_URL ||
      'http://127.0.0.1:8080'
    ).replace(/\/api\/v1\/?$/, '');

    const minioOrigin = (
      process.env.MINIO_INTERNAL_URL ||
      process.env.MINIO_ENDPOINT ||
      'http://shared-minio:9000'
    ).replace(/\/+$/, '');

    return [
      {
        source: '/api/:path*',
        destination: `${backendOrigin}/api/:path*`,
      },
      {
        source: '/media/:path*',
        destination: `${minioOrigin}/:path*`,
      },
    ];
  },
};

export default nextConfig;
