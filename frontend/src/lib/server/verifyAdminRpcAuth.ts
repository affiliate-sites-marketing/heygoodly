import { NextRequest } from 'next/server';

const BACKEND_BASE = (
  process.env.BACKEND_INTERNAL_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://127.0.0.1:8080'
).replace(/\/api\/v1\/?$/, '');

/**
 * Verifies that an incoming /internal-rpc/* request carries a valid Admin JWT
 * by checking against the Quarkus backend /api/v1/auth/me endpoint.
 */
export async function verifyAdminRpcAuth(request: NextRequest): Promise<boolean> {
  const authHeader = request.headers.get('authorization')?.trim() || '';
  if (!authHeader.toLowerCase().startsWith('bearer ') || authHeader.length < 20) {
    return false;
  }
  try {
    const res = await fetch(`${BACKEND_BASE}/api/v1/auth/me`, {
      method: 'GET',
      headers: { Authorization: authHeader },
      cache: 'no-store',
      signal: AbortSignal.timeout(4000),
    });
    return res.ok;
  } catch {
    return false;
  }
}
