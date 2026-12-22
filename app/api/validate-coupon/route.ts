export const runtime = 'edge';

import { NextRequest } from 'next/server';
import { proxyWorkerResponse } from '@/lib/server-api';

// ─── Handler ─────────────────────────────────────────────────────────────────
//
// Thin proxy to the Worker's GET /api/validate-coupon.
//
// This route exists for one reason: the `sid` session cookie is host-only for the
// worker's origin and SameSite=Lax, so a browser fetch straight to
// manager.consentbit.com arrives WITHOUT it. The worker then can't identify the
// caller, and per-customer restricted promo codes are refused for everyone.
// Proxying server-side lets us forward the cookie explicitly, exactly as the other
// authenticated routes (billing, subscriptions, create-checkout-session) already do.
//
// The base64 envelope is passed through untouched — callers decode it client-side.

export async function GET(request: NextRequest) {
  const cookie = request.headers.get('cookie') || '';
  const { searchParams } = new URL(request.url);
  const code = (searchParams.get('code') || '').trim();
  // Advisory identity hint for guest checkout, which has no session cookie.
  // The worker prefers the session and re-checks at payment time.
  const email = (searchParams.get('email') || '').trim();

  const interval = (searchParams.get('interval') || '').trim().toLowerCase();

  const qs = new URLSearchParams({ code });
  if (email) qs.set('email', email);
  // Billing interval being viewed — lets the worker reject a monthly-only code on yearly (and vice-versa).
  if (interval === 'monthly' || interval === 'yearly') qs.set('interval', interval);
  // Site being upgraded — a site-bound code (pageview-limit offer) is refused on any other site.
  const siteId = (searchParams.get('site_id') || '').trim();
  if (siteId) qs.set('site_id', siteId);

  return proxyWorkerResponse(`/api/validate-coupon?${qs.toString()}`, {
    method: 'GET',
    // The worker prefers the logged-in session over the ?email= hint. The Webflow/Framer checkout pages send
    // the email on the form (editable); a leftover dashboard session in the same browser must not override it,
    // or the code is judged against the wrong person. Callers that send no email (dashboard) keep the session.
    cookies: email ? '' : cookie,
  });
}