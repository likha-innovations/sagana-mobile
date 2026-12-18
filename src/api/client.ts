import Constants from 'expo-constants';
import { ApiError, ApiResponse, ApiErrorResponse } from '@/types';
import { getAuthToken } from '@/lib/auth-token';
import { createLogger } from '@/lib/logger';

const logger = createLogger('APIClient');

// Dynamically resolves backend API URL: Production URL -> Custom IP -> LAN IP (Metro) -> Localhost
export function getApiBaseUrl(): string {
  // 1. Production / Remote URL from .env (if set with actual content)
  const prodUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
  if (prodUrl) {
    return prodUrl.replace(/\/$/, '');
  }

  // 2. Explicit custom IP override from .env
  const customIp = process.env.EXPO_PUBLIC_IP_ADDRESS?.trim();
  if (customIp) {
    return `http://${customIp}:3000`;
  }

  // 3. Dynamic LAN IP auto-detected from Expo Metro hostUri
  const debuggerHost =
    Constants.expoConfig?.hostUri ||
    (Constants as any).manifest?.debuggerHost ||
    (Constants as any).manifest2?.extra?.expoGo?.debuggerHost;

  if (debuggerHost) {
    const ip = debuggerHost.split(':')[0];
    if (ip) {
      return `http://${ip}:3000`;
    }
  }

  // 4. Default Localhost Fallback (for Web / Simulators)
  return 'http://localhost:3000';
}

export const API_BASE_URL = getApiBaseUrl();

export interface FetchOptions extends RequestInit {
  withAuth?: boolean;
  timeoutMs?: number;
}

export type UnauthorizedHandler = () => void | Promise<void>;
let onUnauthorizedCallback: UnauthorizedHandler | null = null;
let onForbiddenCallback: UnauthorizedHandler | null = null;

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  onUnauthorizedCallback = handler;
}

export function setForbiddenHandler(handler: UnauthorizedHandler | null): void {
  onForbiddenCallback = handler;
}

// Typed Native Fetch Wrapper for Sagana Backend with auto JWT injection
export async function apiFetch<T>(
  endpoint: string,
  options: FetchOptions = {}
): Promise<T> {
  const { withAuth = true, headers, signal, timeoutMs, ...restOptions } = options;

  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `${API_BASE_URL}${normalizedEndpoint}`;

  const requestHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...(headers as Record<string, string>),
  };

  if (withAuth) {
    const token = await getAuthToken();

    if (!token) {
      logger.warn(`Missing token for protected endpoint: ${normalizedEndpoint}`);
      void onUnauthorizedCallback?.();
      throw new ApiError(401, 'Authentication required. Please sign in.');
    }

    requestHeaders['Authorization'] = `Bearer ${token}`;
  }

  logger.debug(`${options.method || 'GET'} -> ${url}`);

  const timeout = timeoutMs || 10000;
  const controller = new AbortController();
  const abortRequest = () => controller.abort();
  if (signal?.aborted) abortRequest();
  else signal?.addEventListener('abort', abortRequest, { once: true });
  const id = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(url, {
      ...restOptions,
      headers: requestHeaders,
      signal: controller.signal,
    });

    const json = await response.json().catch(() => null);

    if (!response.ok) {
      if (response.status === 401 && withAuth) {
        logger.warn(`401 Unauthorized -> ${url}. Session is invalid or revoked.`);
        void onUnauthorizedCallback?.();
      } else if (response.status === 403 && withAuth) {
        logger.warn(`403 Forbidden -> ${url}. Checking if account is suspended.`);
        void onForbiddenCallback?.();
      }

      const errorData = json as ApiErrorResponse | null;
      let message = `Request failed with status code ${response.status}`;

      if (errorData?.message) {
        if (Array.isArray(errorData.message)) {
          message = (errorData.message as any[])
            .map((m) => (typeof m === 'object' && m !== null ? m.message || JSON.stringify(m) : String(m)))
            .join(', ');
        } else if (typeof errorData.message === 'object') {
          message = (errorData.message as any).message || JSON.stringify(errorData.message);
        } else {
          message = String(errorData.message);
        }
      }

      logger.error(`${response.status} -> ${url}`, json);
      throw new ApiError(response.status, message);
    }

    if (json && typeof json === 'object' && 'data' in json) {
      const unwrapped = (json as ApiResponse<T>).data;
      logger.debug(`${options.method || 'GET'} <- ${url} [${response.status}]`, unwrapped);
      return unwrapped;
    }

    logger.debug(`${options.method || 'GET'} <- ${url} [${response.status}]`, json);
    return json as T;
  } catch (error: any) {
    if (error.name === 'AbortError') {
      if (signal?.aborted) throw error;
      logger.error(`Request timed out after ${timeout}ms: ${url}`);
      throw new ApiError(408, 'Request timed out. Please check your connection.');
    }

    if (error instanceof ApiError) {
      throw error;
    }

    logger.error(`Network error -> ${url}`, error);
    throw new ApiError(0, error?.message || 'Network connection failed.');
  } finally {
    clearTimeout(id);
    signal?.removeEventListener('abort', abortRequest);
  }
}

// Dedicated HTTP Method Helpers for Clean Endpoint Definitions
export const api = {
  get: <T>(endpoint: string, options?: FetchOptions) =>
    apiFetch<T>(endpoint, { ...options, method: 'GET' }),

  post: <T>(endpoint: string, body?: unknown, options?: FetchOptions) =>
    apiFetch<T>(endpoint, {
      ...options,
      method: 'POST',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),

  patch: <T>(endpoint: string, body?: unknown, options?: FetchOptions) =>
    apiFetch<T>(endpoint, {
      ...options,
      method: 'PATCH',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),

  put: <T>(endpoint: string, body?: unknown, options?: FetchOptions) =>
    apiFetch<T>(endpoint, {
      ...options,
      method: 'PUT',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),

  delete: <T>(endpoint: string, options?: FetchOptions) =>
    apiFetch<T>(endpoint, { ...options, method: 'DELETE' }),
};
