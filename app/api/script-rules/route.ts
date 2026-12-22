export const runtime = 'edge';

import { proxyWorkerResponse } from '@/lib/server-api';

// Script rules: never block / block until consent (see consent-manager handlers/scriptRules.js).

export async function GET(request: Request) {
  const url = new URL(request.url);
  const cookie = request.headers.get('cookie') || '';
  return proxyWorkerResponse(`/api/script-rules${url.search ?? ''}`, { method: 'GET', cookies: cookie });
}

export async function POST(request: Request) {
  const url = new URL(request.url);
  const body = await request.json();
  const cookie = request.headers.get('cookie') || '';
  return proxyWorkerResponse(`/api/script-rules${url.search ?? ''}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cookies: cookie,
    body: JSON.stringify(body),
  });
}
