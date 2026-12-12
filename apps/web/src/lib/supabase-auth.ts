/**
 * Lean Supabase GoTrue Auth-Only Client (DEC-003, DEC-013):
 * Calls ONLY `/auth/v1/*` endpoints via native fetch — NEVER includes PostgREST/Data API code.
 */
import { getWebPublicEnv } from './env';

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  expiresAt: number; // unix epoch seconds
  user: {
    id: string;
    email: string;
    displayName: string | null;
  };
}

export class AuthClientError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
  ) {
    super(message);
    this.name = 'AuthClientError';
  }
}

const SESSION_STORAGE_KEY = 'zenqua.auth.session.v1';

interface GoTrueTokenPayload {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  expires_at?: number;
  user?: {
    id?: string;
    email?: string;
    user_metadata?: { display_name?: string; full_name?: string };
  };
  error_description?: string;
  msg?: string;
  message?: string;
  error_code?: string;
}

function parseSessionPayload(data: GoTrueTokenPayload): AuthSession | null {
  if (!data.access_token || !data.user?.id) return null;
  const nowSec = Math.floor(Date.now() / 1000);
  const expiresAt =
    typeof data.expires_at === 'number'
      ? data.expires_at
      : nowSec + (typeof data.expires_in === 'number' ? data.expires_in : 3600);
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token ?? '',
    expiresAt,
    user: {
      id: data.user.id,
      email: data.user.email ?? '',
      displayName:
        data.user.user_metadata?.display_name ?? data.user.user_metadata?.full_name ?? null,
    },
  };
}

function mapFriendlyAuthError(
  status: number,
  rawMsg: string,
  context: 'signin' | 'signup' | 'reset',
): string {
  const lower = rawMsg.toLowerCase();
  if (status === 429 || lower.includes('rate limit')) {
    return 'Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.';
  }
  if (context === 'signin') {
    if (lower.includes('email not confirmed')) {
      return 'Email akun Anda belum dikonfirmasi. Periksa kotak masuk atau folder spam Anda.';
    }
    return 'Email atau kata sandi belum cocok. Cek kembali lalu coba lagi.';
  }
  if (context === 'signup') {
    if (lower.includes('already registered') || lower.includes('exists')) {
      return 'Pendaftaran tidak dapat diproses. Jika sudah punya akun, silakan masuk.';
    }
    if (lower.includes('password')) {
      return 'Kata sandi belum memenuhi syarat keamanan minimal 8 karakter.';
    }
    return 'Pendaftaran belum bisa diproses saat ini. Coba lagi sebentar.';
  }
  return 'Permintaan pemulihan belum bisa diproses saat ini. Periksa koneksi Anda lalu coba lagi.';
}

async function authFetch(
  path: string,
  options: {
    method: 'POST' | 'PUT';
    body?: Record<string, unknown>;
    bearerToken?: string;
  },
): Promise<{ status: number; data: GoTrueTokenPayload }> {
  const env = getWebPublicEnv();
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    accept: 'application/json',
  };
  if (env.supabaseAnonKey) {
    headers.apikey = env.supabaseAnonKey;
  }
  if (options.bearerToken) {
    headers.authorization = `Bearer ${options.bearerToken}`;
  }

  let res: Response;
  try {
    res = await fetch(`${env.supabaseUrl}/auth/v1${path}`, {
      method: options.method,
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: AbortSignal.timeout(12_000),
    });
  } catch {
    throw new AuthClientError(
      'Tidak dapat terhubung ke layanan autentikasi. Periksa koneksi internet Anda.',
      0,
      'NETWORK_ERROR',
    );
  }

  let data: GoTrueTokenPayload = {};
  try {
    data = (await res.json()) as GoTrueTokenPayload;
  } catch {
    data = {};
  }
  return { status: res.status, data };
}

export function loadStoredSession(): AuthSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed?.accessToken || !parsed?.user?.id) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveStoredSession(session: AuthSession | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!session) {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
    } else {
      window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export async function signInWithPassword(email: string, password: string): Promise<AuthSession> {
  const { status, data } = await authFetch('/token?grant_type=password', {
    method: 'POST',
    body: { email: email.trim(), password },
  });
  if (status < 200 || status >= 300) {
    const raw = data.error_description ?? data.msg ?? data.message ?? '';
    throw new AuthClientError(mapFriendlyAuthError(status, raw, 'signin'), status, data.error_code);
  }
  const session = parseSessionPayload(data);
  if (!session) {
    throw new AuthClientError('Sesi masuk tidak valid. Coba masuk kembali.', status);
  }
  saveStoredSession(session);
  return session;
}

export async function signUpWithEmail(params: {
  email: string;
  password: string;
  displayName: string;
}): Promise<{ session: AuthSession | null; confirmationRequired: boolean }> {
  const { status, data } = await authFetch('/signup', {
    method: 'POST',
    body: {
      email: params.email.trim(),
      password: params.password,
      data: { display_name: params.displayName.trim() },
    },
  });
  if (status < 200 || status >= 300) {
    const raw = data.error_description ?? data.msg ?? data.message ?? '';
    throw new AuthClientError(mapFriendlyAuthError(status, raw, 'signup'), status, data.error_code);
  }
  const session = parseSessionPayload(data);
  if (session) {
    saveStoredSession(session);
    return { session, confirmationRequired: false };
  }
  return { session: null, confirmationRequired: true };
}

export async function refreshAuthSession(refreshToken: string): Promise<AuthSession | null> {
  if (!refreshToken) return null;
  try {
    const { status, data } = await authFetch('/token?grant_type=refresh_token', {
      method: 'POST',
      body: { refresh_token: refreshToken },
    });
    if (status < 200 || status >= 300) return null;
    const session = parseSessionPayload(data);
    if (session) saveStoredSession(session);
    return session;
  } catch {
    return null;
  }
}

export async function requestPasswordRecovery(email: string, redirectTo?: string): Promise<void> {
  const { status, data } = await authFetch('/recover', {
    method: 'POST',
    body: {
      email: email.trim(),
      ...(redirectTo ? { redirect_to: redirectTo } : {}),
    },
  });
  if (status === 429) {
    const raw = data.error_description ?? data.msg ?? data.message ?? '';
    throw new AuthClientError(mapFriendlyAuthError(status, raw, 'reset'), status, data.error_code);
  }
  // Intentionally non-enumerating on 2xx/400/404 per UX security rules
}

export async function updatePasswordWithToken(
  recoveryAccessToken: string,
  newPassword: string,
): Promise<void> {
  const { status, data } = await authFetch('/user', {
    method: 'PUT',
    bearerToken: recoveryAccessToken,
    body: { password: newPassword },
  });
  if (status < 200 || status >= 300) {
    const raw = data.error_description ?? data.msg ?? data.message ?? '';
    throw new AuthClientError(
      status === 401
        ? 'Tautan pemulihan sudah kedaluwarsa atau tidak valid. Minta tautan baru.'
        : mapFriendlyAuthError(status, raw, 'reset'),
      status,
      data.error_code,
    );
  }
}

export async function signOutAuth(accessToken?: string): Promise<void> {
  saveStoredSession(null);
  if (!accessToken) return;
  try {
    await authFetch('/logout', {
      method: 'POST',
      bearerToken: accessToken,
    });
  } catch {
    // Local session is already cleared
  }
}
