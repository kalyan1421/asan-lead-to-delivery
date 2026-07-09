/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Static export for Firebase Hosting — no Node server, so no rewrites/middleware.
  // The browser calls the API directly via NEXT_PUBLIC_API_URL (see lib/api-client.ts).
  output: 'export',
};

export default nextConfig;
