/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Everything runs client-side; no server actions, no image optimisation calls.
  images: { unoptimized: true },
  webpack: (config) => {
    // pdfjs-dist tries to resolve node-canvas for server-side rendering paths
    // we never use. Stubbing it keeps the browser bundle clean.
    config.resolve.alias = { ...config.resolve.alias, canvas: false };
    return config;
  },
};

export default nextConfig;
