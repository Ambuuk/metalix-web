import type { ZodType } from 'zod';
import { getFirebaseAuth } from './firebase';

/** An API failure, in the backend's `{ error: { code, message } }` shape. status 0 means no response. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const BASE_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');
const TIMEOUT_MS = 15_000;

export interface ApiRequest<T> {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** Sent as JSON, or as-is (with its own type) when it is a Blob/File, e.g. an image upload. */
  body?: unknown;
  /** Default 15 s; raise it for uploads. */
  timeoutMs?: number;
  /** Validates the response; the result is typed by it. */
  schema: ZodType<T>;
  /** Send the signed-in user's Firebase ID token (default true). */
  auth?: boolean;
  signal?: AbortSignal;
}

async function idToken(forceRefresh: boolean): Promise<string> {
  const user = getFirebaseAuth().currentUser;
  if (!user) throw new ApiError(401, 'unauthenticated', 'Not signed in');
  // Firebase caches the token and refreshes it itself shortly before it expires (tokens live 1 hour).
  return user.getIdToken(forceRefresh);
}

async function send<T>(path: string, req: ApiRequest<T>, forceRefresh: boolean): Promise<Response> {
  if (!BASE_URL) throw new ApiError(0, 'config_error', 'VITE_API_URL is not set');
  const headers = new Headers({ Accept: 'application/json' });
  const raw = req.body instanceof Blob;
  if (raw) headers.set('Content-Type', (req.body as Blob).type || 'application/octet-stream');
  else if (req.body !== undefined) headers.set('Content-Type', 'application/json');
  if (req.auth !== false) headers.set('Authorization', `Bearer ${await idToken(forceRefresh)}`);

  const timeout = AbortSignal.timeout(req.timeoutMs ?? TIMEOUT_MS);
  try {
    return await fetch(`${BASE_URL}${path}`, {
      method: req.method ?? 'GET',
      headers,
      body: req.body === undefined ? undefined : raw ? (req.body as Blob) : JSON.stringify(req.body),
      signal: req.signal ? AbortSignal.any([req.signal, timeout]) : timeout,
    });
  } catch (err) {
    if (req.signal?.aborted) throw err; // the caller cancelled: let them see their AbortError
    const timedOut = timeout.aborted;
    throw new ApiError(0, timedOut ? 'timeout' : 'network_error', timedOut ? 'Request timed out' : 'Network error');
  }
}

async function readError(res: Response): Promise<ApiError> {
  try {
    const body = (await res.json()) as { error?: { code?: string; message?: string; details?: unknown } };
    if (body.error?.code) return new ApiError(res.status, body.error.code, body.error.message ?? '', body.error.details);
  } catch {
    /* not JSON */
  }
  return new ApiError(res.status, 'http_error', res.statusText || `HTTP ${res.status}`);
}

/** Calls the metalix-be REST API with the user's ID token and returns the validated JSON response. */
export async function api<T>(path: string, req: ApiRequest<T>): Promise<T> {
  let res = await send(path, req, false);
  // A token can be rejected right at its expiry or after the user's session was revoked: get a fresh one, once.
  if (res.status === 401 && req.auth !== false) res = await send(path, req, true);
  if (!res.ok) throw await readError(res);

  if (res.status === 204) return req.schema.parse(null);
  let json: unknown;
  try {
    json = await res.json();
  } catch {
    throw new ApiError(res.status, 'invalid_response', 'Response was not JSON');
  }
  const parsed = req.schema.safeParse(json);
  if (!parsed.success) {
    console.error(`Unexpected response shape from ${path}`, parsed.error.issues);
    throw new ApiError(res.status, 'invalid_response', 'Unexpected response from server');
  }
  return parsed.data;
}
