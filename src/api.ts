const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');

/** Build API URLs for web and Capacitor builds. Set VITE_API_BASE_URL for Android. */
export function apiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : \`/\${path}\`;
  return \`\${API_BASE_URL}\${normalizedPath}\`;
}
