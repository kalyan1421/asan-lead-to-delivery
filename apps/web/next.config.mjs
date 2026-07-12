/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Static export for Firebase Hosting (production build only) — no Node server,
  // so no rewrites/middleware; the browser calls the API directly via
  // NEXT_PUBLIC_API_URL (see lib/api-client.ts). We skip `output: 'export'` in
  // `next dev` so dynamic routes like /clients/[id] render with the real id from
  // the URL instead of erroring on the static-export placeholder param.
  ...(process.env.NODE_ENV === 'production' ? { output: 'export' } : {}),
};

export default nextConfig;
