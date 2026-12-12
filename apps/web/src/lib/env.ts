import { type AppEnvironment } from '@zenqua/api-contract';

export interface WebPublicEnv {
  appEnv: AppEnvironment;
  apiBaseUrl: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
  supabaseConfigured: boolean;
}

const VALID_ENVS: ReadonlySet<string> = new Set(['local', 'test', 'staging', 'production']);

function normalizeHttpUrl(raw: string, varName: string): string {
  const trimmed = raw.trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error(`${varName} must use http or https`);
    }
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    throw new Error(`Invalid ${varName} configuration`);
  }
}

export function getWebPublicEnv(
  source: Record<string, string | undefined> = {
    NEXT_PUBLIC_APP_ENV: process.env.NEXT_PUBLIC_APP_ENV,
    NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  },
): WebPublicEnv {
  const rawEnv = source.NEXT_PUBLIC_APP_ENV ?? 'local';
  const appEnv: AppEnvironment = VALID_ENVS.has(rawEnv) ? (rawEnv as AppEnvironment) : 'local';

  const apiBaseUrl = normalizeHttpUrl(
    source.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:4000/api/v1',
    'NEXT_PUBLIC_API_BASE_URL',
  );

  const rawSupaUrl = (
    source.NEXT_PUBLIC_SUPABASE_URL ?? 'https://replace-with-your-project.supabase.co'
  ).trim();
  const supabaseUrl = normalizeHttpUrl(rawSupaUrl, 'NEXT_PUBLIC_SUPABASE_URL');
  const supabaseAnonKey = (source.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '').trim();

  const supabaseConfigured =
    !supabaseUrl.includes('replace-with-') &&
    supabaseAnonKey.length > 0 &&
    !supabaseAnonKey.includes('replace-with-');

  return {
    appEnv,
    apiBaseUrl,
    supabaseUrl,
    supabaseAnonKey,
    supabaseConfigured,
  };
}
