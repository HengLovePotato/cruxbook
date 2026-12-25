/** Typed, validated runtime configuration read from environment variables. */
export interface AppConfig {
  port: number;
  databaseUrl: string;
  corsOrigins: string[];
  cookieSecure: boolean;
  sessionTtlDays: number;
  authRateLimit: number;
}

function int(name: string, raw: string | undefined, fallback: number, min: number): number {
  if (raw === undefined || raw === '') return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min) {
    throw new Error(`${name} must be an integer >= ${min} (got "${raw}")`);
  }
  return n;
}

function bool(name: string, raw: string | undefined, fallback: boolean): boolean {
  if (raw === undefined || raw === '') return fallback;
  if (raw === 'true' || raw === '1') return true;
  if (raw === 'false' || raw === '0') return false;
  throw new Error(`${name} must be "true" or "false" (got "${raw}")`);
}

export function loadConfig(env: Record<string, string | undefined> = process.env): AppConfig {
  const databaseUrl = env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is required (see apps/api/.env.example)');
  return {
    port: int('PORT', env.PORT, 3000, 0),
    databaseUrl,
    corsOrigins: (env.CORS_ORIGINS ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    cookieSecure: bool('COOKIE_SECURE', env.COOKIE_SECURE, false),
    sessionTtlDays: int('SESSION_TTL_DAYS', env.SESSION_TTL_DAYS, 30, 1),
    authRateLimit: int('AUTH_RATE_LIMIT', env.AUTH_RATE_LIMIT, 10, 1),
  };
}
