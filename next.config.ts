import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Ensure consistent URL structure without trailing slashes
  trailingSlash: false,

  // The site and the 3D print shop have separate layouts, so unknown addresses need a page of their own.
  experimental: { globalNotFound: true },

  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'via.placeholder.com',
      },
      {
        protocol: 'https',
        hostname: 'cdn.sanity.io',
      },
      {
        protocol: 'https',
        hostname: 'pspipes.net',
      },
    ],
  },
};

export default nextConfig;