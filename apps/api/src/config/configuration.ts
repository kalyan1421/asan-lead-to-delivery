export interface AppConfig {
  env: string;
  port: number;
  corsOrigins: string[];
  supabase: {
    url?: string;
    jwksUrl?: string;
    jwtSecret?: string;
    jwtAud: string;
    serviceRoleKey?: string;
    sowBucket: string;
  };
}

export default (): AppConfig => ({
  env: process.env.NODE_ENV ?? 'development',
  port: parseInt(process.env.API_PORT ?? '4000', 10),
  corsOrigins: (process.env.CORS_ORIGINS ?? 'http://localhost:3000')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  supabase: {
    url: process.env.SUPABASE_URL,
    jwksUrl:
      process.env.SUPABASE_JWKS_URL ??
      (process.env.SUPABASE_URL
        ? `${process.env.SUPABASE_URL}/auth/v1/.well-known/jwks.json`
        : undefined),
    jwtSecret: process.env.SUPABASE_JWT_SECRET || undefined,
    jwtAud: process.env.SUPABASE_JWT_AUD ?? 'authenticated',
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || undefined,
    sowBucket: process.env.SUPABASE_SOW_BUCKET ?? 'sow-docs',
  },
});
