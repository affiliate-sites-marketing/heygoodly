import { STORAGE_KEYS } from '@/constants/ui-constants';

/**
 * Fire-and-forget client helper to notify IndexNow when Admin publishes or updates
 * a public Post or Store URL. Never blocks navigation or surfaces errors on localhost.
 */
export function notifyIndexNowPaths(paths: string[]): void {
  const cleanPaths = paths.map((p) => p.trim()).filter(Boolean);
  if (cleanPaths.length === 0 || typeof window === 'undefined') return;

  const token = localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  fetch('/internal-rpc/seo/indexnow', {
    method: 'POST',
    headers,
    body: JSON.stringify({ paths: cleanPaths }),
    keepalive: true,
  }).catch(() => {
    // Ignore errors silently (e.g. localhost or offline)
  });
}
