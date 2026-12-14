const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');

export const isApiConfigured = API_BASE_URL.length > 0;

/** Build API URLs for web and Capacitor builds. Android builds require VITE_API_BASE_URL. */
export function apiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : '/' + path;
  return API_BASE_URL + normalizedPath;
}
