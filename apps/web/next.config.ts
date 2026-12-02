import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@snapscan/shared'],
  poweredByHeader: false,
};

export default nextConfig;
