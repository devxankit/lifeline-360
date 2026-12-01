import AsyncStorage from '@/modules/app-kit/native/async-storage';
import { API_URL } from './config';

/**
 * Minimal fetch client for the Lifeline 360 API.
 * - Keeps the session (access + refresh token) in AsyncStorage.
 * - On an expired access token it refreshes once (shared by parallel calls) and retries.
 * - Errors come back as ApiError with the server's message and field errors.
 *
 * Same file in the User, Driver and Partner apps; only config.ts and SESSION_KEY differ.
 */

// Each web app keeps its own session: one browser can be signed in to /app, /driver and /partner at once.
const SESSION_KEY = 'll.partner.session.v1';

export type Session = { accessToken: string; refreshToken: string };

export class ApiError extends Error {
  status: number;
  code?: string;
  fieldErrors?: Record<string, string>;
  constructor(message: string, status: number, code?: string, fieldErrors?: Record<string, string>) {
    super(message);
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

let session: Session | null = null;
let loaded = false;
let refreshing: Promise<boolean> | null = null;
let onExpired: () => void = () => {};

/** The store registers this so a dead session sends the person back to sign-in. */
export function setSessionExpiredHandler(fn: () => void) {
  onExpired = fn;
}

export async function loadSession(): Promise<Session | null> {
  if (!loaded) {
    try {
      const raw = await AsyncStorage.getItem(SESSION_KEY);
      session = raw ? JSON.parse(raw) : null;
    } catch {
      session = null;
    }
    loaded = true;
  }
  return session;
}

export async function saveSession(next: Session | null) {
  session = next;
  loaded = true;
  if (next) await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(next));
  else await AsyncStorage.removeItem(SESSION_KEY);
}

async function send(method: string, path: string, body?: unknown, token?: string) {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Cannot reach Lifeline 360. Check your internet connection and try again.', 0, 'NETWORK');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) {
    throw new ApiError(data.message || 'Something went wrong. Please try again.', res.status, data.code, data.fieldErrors);
  }
  return data;
}

async function refreshSession(): Promise<boolean> {
  const current = await loadSession();
  if (!current?.refreshToken) return false;
  try {
    const { data } = await send('POST', '/auth/refresh', { refreshToken: current.refreshToken });
    await saveSession({ accessToken: data.accessToken, refreshToken: data.refreshToken });
    return true;
  } catch (err) {
    // Only a definite "no" from the server ends the session; a network blip keeps it.
    if (err instanceof ApiError && err.status === 401) {
      await saveSession(null);
      onExpired();
    }
    return false;
  }
}

/** Call the API. `auth` adds the access token and handles silent refresh. */
export async function api<T = any>(method: string, path: string, body?: unknown, auth = true): Promise<T> {
  if (!auth) return send(method, path, body);

  const current = await loadSession();
  if (!current) throw new ApiError('Please sign in again.', 401, 'NO_SESSION');
  try {
    return await send(method, path, body, current.accessToken);
  } catch (err) {
    if (!(err instanceof ApiError) || err.status !== 401 || err.code !== 'TOKEN_EXPIRED') {
      if (err instanceof ApiError && err.status === 403 && err.code === 'ACCOUNT_BLOCKED') {
        await saveSession(null);
        onExpired();
      }
      throw err;
    }
    refreshing ??= refreshSession().finally(() => {
      refreshing = null;
    });
    if (!(await refreshing)) throw err;
    return send(method, path, body, session!.accessToken);
  }
}
