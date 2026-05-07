/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    serverComponentsExternalPackages: ['better-sqlite3', 'yahoo-finance2'],
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 's.yimg.com' },
      { protocol: 'https', hostname: 'logo.clearbit.com' },
    ],
  },
};

module.exports = nextConfig;
