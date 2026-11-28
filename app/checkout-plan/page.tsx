'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { loadStripe } from '@stripe/stripe-js';
import {
  Elements,
  CardNumberElement,
  CardExpiryElement,
  CardCvcElement,
  useStripe,
  useElements,
} from '@stripe/react-stripe-js';

// ─── Types ────────────────────────────────────────────────────────────────────

type PlanId = 'basic' | 'essential' | 'growth';
type Interval = 'monthly' | 'yearly';

interface AppliedCoupon {
  promotionCodeId: string;
  code: string;
  name: string;
  percentOff: number | null;
  amountOff: number | null; // cents
  currency: string;
  duration: 'once' | 'repeating' | 'forever';
  durationInMonths: number | null;
}

<<<<<<< HEAD
=======
/**
 * Black Friday offer, applied automatically from the selected plan (customers never enter a code).
 * promotionCodeId = the Stripe promotion code for that plan; the worker re-verifies it at checkout.
 * Offer ends with the Stripe coupons (Nov 17, 2026, 18:30 UTC).
 */
const BLACK_FRIDAY_OFFERS: Record<PlanId, { code: string; percentOff: number; promotionCodeId: string }> = {
  basic: { code: 'BF20OFF', percentOff: 20, promotionCodeId: 'promo_1UakZMJwcuG9163My19Z7s03' },
  essential: { code: 'BF20OFF', percentOff: 20, promotionCodeId: 'promo_1UakZMJwcuG9163My19Z7s03' },
  growth: { code: 'BF30OFF', percentOff: 30, promotionCodeId: 'promo_1UakbBJwcuG9163MHJ5xP4EW' },
};

import { BLACK_FRIDAY_CODE_PLANS, couponPlanMismatch, friendlyCouponError, isCouponScopeError } from '@/lib/blackFridayCoupons';

/** Human-readable discount line for a manually applied coupon, with the plans a Black Friday code covers. */
function couponSummary(c: AppliedCoupon): string {
  const amount =
    c.percentOff != null
      ? `${c.percentOff}% off`
      : c.amountOff != null
        ? `$${(c.amountOff / 100).toFixed(2)} off`
        : 'Discount applied';
  let line: string;
  if (c.duration === 'repeating' && c.durationInMonths) {
    line = `${amount} for your first ${c.durationInMonths} month${c.durationInMonths > 1 ? 's' : ''}.`;
  } else if (c.duration === 'forever') {
    line = `${amount}, forever.`;
  } else {
    line = `${amount} your first charge.`;
  }
  const scope = BLACK_FRIDAY_CODE_PLANS[String(c.code || '').toUpperCase()];
  if (!scope) return line;
  const names = scope.map((id) => id.charAt(0).toUpperCase() + id.slice(1));
  return `${line} Valid for ${names.join(' and ')} only.`;
}

>>>>>>> d844b4d56892b8801993be925ef7dbcfc5f1bac4
interface PlanConfig {
  name: string;
  monthly: number;
  yearly: number;
  yearlyTotal: number;
  domains: number;
  popular?: boolean;
  features: string[];
}

// ─── Plan config ──────────────────────────────────────────────────────────────

// Prices match app/dashboard/[id]/upgrade/page.tsx — monthly base; yearly = 20% off.
// Feature lists match the upgrade comparison grid (domains / scans / pageviews / IAB-TCF / compliance).
const PLANS: Record<PlanId, PlanConfig> = {
  basic: {
    name: 'Basic',
    monthly: 9,
    yearly: Math.round(9 * 0.8),
    yearlyTotal: Math.round(9 * 12 * 0.8),
    domains: 1,
    features: [
      '1 domain',
      '750 scans',
      '100,000 pageviews/month',
      'GDPR / CCPA compliance',
    ],
  },
  essential: {
    name: 'Essential',
    monthly: 20,
    yearly: Math.round(20 * 0.8),
    yearlyTotal: Math.round(20 * 12 * 0.8),
    domains: 1,
    popular: true,
    features: [
      '1 domain',
      '5,000 scans',
      '500,000 pageviews/month',
      '+ $0.49 / 10,000 extra pageviews',
      'IAB / TCF v2.2 included',
      'GDPR + CCPA compliance',
    ],
  },
  growth: {
    name: 'Growth',
    monthly: 56,
    yearly: Math.round(56 * 0.8),
    yearlyTotal: Math.round(56 * 12 * 0.8),
    domains: 1,
    features: [
      '1 domain',
      '10,000 scans (+ $0.49 / 10k extra)',
      '2,000,000 pageviews/month',
      '+ $0.39 / 10,000 extra pageviews',
      'IAB / TCF v2.2 included',
      'GDPR + CCPA compliance',
    ],
  },
};

const VALID_PLANS = new Set<PlanId>(['basic', 'essential', 'growth']);

// Worker that runs the Stripe charge. This page previously hardcoded
// `https://manager.consentbit.com` (production, LIVE Stripe keys) while the rest
// of this build — including the /api/checkout-token proxy that reads the token
// back — talks to the Test worker. The two workers have SEPARATE CHECKOUT_TOKENS
// KV namespaces and opposite Stripe key modes, so a checkout started on Test was
// charged for real. Same convention as app/dashboard/[id]/upgrade/page.tsx.
const WORKER_BASE =
  process.env.NEXT_PUBLIC_WORKER_URL || 'https://consent-webapp-manager.web-8fb.workers.dev';

// ─── Stripe setup ─────────────────────────────────────────────────────────────

const _pk = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
// console.log('[Stripe] publishable key:', _pk ? `${_pk.slice(0, 12)}... (${_pk.startsWith('pk_live') ? 'LIVE' : 'TEST'})` : 'NOT SET')
const stripePromise = _pk ? loadStripe(_pk) : null

const STRIPE_STYLE = {
  style: {
    base: {
      fontSize: '14px',
      fontFamily: 'Arial, Helvetica, sans-serif',
      color: '#111827',
      '::placeholder': { color: '#9ca3af' },
    },
    invalid: { color: '#dc2626' },
  },
};

// ─── Platform labels ──────────────────────────────────────────────────────────

const PLATFORM_LABELS: Record<string, string> = {
  framer: 'Framer',
  webflow: 'Webflow',
  wordpress: 'WordPress',
  shopify: 'Shopify',
  squarespace: 'Squarespace',
  wix: 'Wix',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function isValidEmail(v: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
}

function isValidDomain(v: string) {
  const d = cleanDomain(v);
  return /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z]{2,})+$/.test(d);
}

function cleanDomain(v: string) {
  return v.trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '').toLowerCase().trim();
}

/** Decode worker security-middleware envelope ({ d: "<base64 JSON>" }) — same as lib/client-api.ts. */
function decodeEnvelope(parsed: unknown): unknown {
  if (parsed && typeof parsed === 'object' && typeof (parsed as { d?: unknown }).d === 'string') {
    try {
      const binary = atob((parsed as { d: string }).d);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return JSON.parse(new TextDecoder().decode(bytes));
    } catch {
      /* fall through */
    }
  }
  return parsed;
}

async function parseApiResponse(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  try {
    return decodeEnvelope(JSON.parse(text)) as Record<string, unknown>;
  } catch {
    return {
      success: false,
      error: text.trimStart().startsWith('<') ? 'Something went wrong. Please try again.' : text,
    };
  }
}

function friendlyCardError(msg?: string): string {
  if (!msg) return 'Please check your card information and try again.';
  const lower = msg.toLowerCase();
  if (
    lower.includes('declined') ||
    lower.includes('test card') ||
    lower.includes('insufficient') ||
    lower.includes('card number') ||
    lower.includes('expir') ||
    lower.includes('cvc') ||
    lower.includes('invalid')
  ) {
    return 'Please check your card information and try again.';
  }
  return msg;
}

function trialEndLabel() {
  const d = new Date();
  d.setDate(d.getDate() + 14);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// ─── Shared UI helpers ────────────────────────────────────────────────────────

function inputCls(hasError: boolean, disabled = false) {
  return [
    'w-full rounded-lg border px-3 py-2.5 text-sm outline-none transition',
    'focus:border-[#262E84] focus:ring-2 focus:ring-[#262E84]/20',
    hasError ? 'border-red-400' : 'border-gray-300',
    disabled ? 'bg-gray-50 text-gray-400 cursor-not-allowed' : 'bg-white',
  ].join(' ');
}

const stripeFieldCls =
  'rounded-lg border border-gray-300 px-3 py-2.5 transition focus-within:border-[#262E84] focus-within:ring-2 focus-within:ring-[#262E84]/20';

function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-1 block text-sm text-gray-700">{label}</label>
      {children}
      {error ? (
        <p className="mt-1 text-xs text-red-500">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-xs text-gray-400">{hint}</p>
      ) : null}
    </div>
  );
}

function FormSection({
  n,
  title,
  children,
}: {
  n: number;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5">
      <div className="mb-4 flex items-center gap-3">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#262E84] text-sm font-bold text-white">
          {n}
        </div>
        <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
      </div>
      {children}
    </div>
  );
}

// ─── Black Friday offer card ──────────────────────────────────────────────────

/** Date shown on the offer card (design copy). Remove the card with the offer. */
const OFFER_ENDS_LABEL = 'Nov 30';

/**
 * Lime offer card at the top of the order summary. Code, percentage and prices all
 * follow the plan the customer selected (BF20OFF on Basic/Essential, BF30OFF on Growth);
 * a manually applied coupon shows its own code and discount instead.
 */
function OfferCard({
  planId,
  interval,
  appliedCoupon,
  isDefaultOffer,
}: {
  planId: PlanId;
  interval: Interval;
  appliedCoupon: AppliedCoupon;
  isDefaultOffer: boolean;
}) {
  const plan = PLANS[planId];
  const base = interval === 'yearly' ? plan.yearlyTotal : plan.monthly;
  const unit = interval === 'yearly' ? '/year' : '/month';
  let discounted = base;
  if (appliedCoupon.percentOff != null) {
    discounted = base - (base * appliedCoupon.percentOff) / 100;
  } else if (appliedCoupon.amountOff != null) {
    discounted = Math.max(0, base - appliedCoupon.amountOff / 100);
  }
  const fmt = (n: number) => (Number.isInteger(n) ? `$${n}` : `$${n.toFixed(2)}`);
  const badge =
    appliedCoupon.percentOff != null
      ? `${appliedCoupon.percentOff}% OFF`
      : appliedCoupon.amountOff != null
        ? `${fmt(appliedCoupon.amountOff / 100)} OFF`
        : 'OFFER';

  return (
    <div className="cb-offer-card mb-4" role="status">
      <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase leading-none tracking-[0.08em]">
        <span>{isDefaultOffer ? 'Black Friday offer' : 'Coupon applied'}</span>
        <span className="shrink-0 rounded-md bg-[#0B0B1A] px-2 py-1 text-[13px] tracking-[0.02em] text-[#E6FF7A]">
          {badge}
        </span>
      </div>
      <div className="mb-1 mt-2 text-[17px] font-bold leading-tight">
        {fmt(discounted)}
        {unit}
        <s className="ml-1 font-medium text-[#4B5563]">{fmt(base)}</s>
      </div>
      <p className="text-[12.5px] leading-snug text-[#1F2937]">
        Code <span className="font-semibold">{appliedCoupon.code}</span> applied to the {plan.name} plan.
        {isDefaultOffer ? ` Ends ${OFFER_ENDS_LABEL}.` : ''}
      </p>
    </div>
  );
}

// ─── Order summary ────────────────────────────────────────────────────────────

function OrderSummary({
  planId,
  interval,
  appliedCoupon,
<<<<<<< HEAD
=======
  isDefaultOffer,
>>>>>>> d844b4d56892b8801993be925ef7dbcfc5f1bac4
}: {
  planId: PlanId;
  interval: Interval;
  appliedCoupon: AppliedCoupon | null;
<<<<<<< HEAD
=======
  isDefaultOffer: boolean;
>>>>>>> d844b4d56892b8801993be925ef7dbcfc5f1bac4
}) {
  const plan = PLANS[planId];
  const price = interval === 'yearly' ? plan.yearly : plan.monthly;
  const firstCharge = trialEndLabel();

  // Preview only — Stripe applies the real promotion code when the trial converts.
<<<<<<< HEAD
  const firstChargeBase = plan.monthly;
=======
  // First invoice after the trial: the yearly total on yearly billing, else one month.
  const firstChargeBase = interval === 'yearly' ? plan.yearlyTotal : plan.monthly;
>>>>>>> d844b4d56892b8801993be925ef7dbcfc5f1bac4
  let discount = 0;
  if (appliedCoupon) {
    if (appliedCoupon.percentOff != null) {
      discount = (firstChargeBase * appliedCoupon.percentOff) / 100;
    } else if (appliedCoupon.amountOff != null) {
      discount = appliedCoupon.amountOff / 100;
    }
  }
  const firstChargeFinal = Math.max(0, firstChargeBase - discount);
  const fmt = (n: number) => (Number.isInteger(n) ? `$${n}` : `$${n.toFixed(2)}`);

  const rows: Array<{
    label: string;
    value: string;
    pill?: boolean;
    bold?: boolean;
    discount?: boolean;
  }> = [
<<<<<<< HEAD
    { label: plan.name, value: `$${price}/mo` },
=======
    { label: plan.name, value: interval === 'yearly' ? `$${plan.yearlyTotal}/yr` : `$${price}/mo` },
>>>>>>> d844b4d56892b8801993be925ef7dbcfc5f1bac4
    { label: 'Billing', value: interval === 'yearly' ? 'Yearly' : 'Monthly' },
    { label: 'Trial period', value: '14 days', pill: true },
    ...(appliedCoupon
      ? [
          {
            label: `Coupon ${appliedCoupon.code}`,
            value:
              appliedCoupon.percentOff != null
                ? `−${appliedCoupon.percentOff}%`
                : `−${fmt((appliedCoupon.amountOff ?? 0) / 100)}`,
            discount: true,
          },
        ]
      : []),
    { label: 'Due today', value: '$0.00', bold: true },
    { label: 'First charge', value: `${fmt(firstChargeFinal)} on ${firstCharge}` },
  ];

  return (
    <div className="sticky top-6 space-y-4">
      <div className="rounded-xl border border-gray-200 bg-white p-5">
        {appliedCoupon && (
          <OfferCard
            planId={planId}
            interval={interval}
            appliedCoupon={appliedCoupon}
            isDefaultOffer={isDefaultOffer}
          />
        )}
        <span className="inline-block rounded-full bg-[#262E84]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-[#262E84]">
          {plan.name} plan
        </span>

        <div className="mt-2 flex items-baseline gap-1">
          <span className="text-3xl font-bold text-gray-900">
            ${interval === 'yearly' ? plan.yearlyTotal : price}
          </span>
          <span className="text-sm text-gray-400">{interval === 'yearly' ? '/year' : '/month'}</span>
        </div>
        <p className="mt-0.5 text-xs text-gray-500">
          {interval === 'yearly'
            ? `Free for 14 days — then $${plan.yearlyTotal}/yr ($${plan.yearly}/mo)`
            : `Free for 14 days — then $${plan.monthly}/mo`}
        </p>

        <div className="mt-4 divide-y divide-gray-100">
          {rows.map(row => (
            <div key={row.label} className="flex items-center justify-between py-1.5 text-xs">
              <span className="text-gray-500">{row.label}</span>
              {row.pill ? (
                <span className="rounded bg-green-100 px-1.5 py-0.5 font-semibold text-green-700">
                  {row.value}
                </span>
              ) : row.discount ? (
                <span className="font-semibold text-green-600">{row.value}</span>
              ) : (
                <span className={row.bold ? 'font-bold text-gray-900' : 'text-gray-700'}>
                  {row.value}
                </span>
              )}
            </div>
          ))}
        </div>

        <div className="mt-4 border-t border-gray-100 pt-4">
          <p className="mb-2 text-xs font-semibold text-gray-700">What&apos;s included</p>
          <ul className="space-y-1.5">
            {plan.features.map(f => (
              <li key={f} className="flex items-start gap-2 text-xs text-gray-600">
                <svg
                  className="mt-px h-3.5 w-3.5 shrink-0 text-green-500"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                    clipRule="evenodd"
                  />
                </svg>
                {f}
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-4 space-y-1.5 border-t border-gray-100 pt-4">
          {[
            ['🛡️', '30-day money-back'],
            ['🔒', 'Your data is safe'],
            ['⚡', 'Load in under 3 seconds'],
          ].map(([icon, text]) => (
            <div key={text} className="flex items-center gap-2 text-xs text-gray-500">
              <span>{icon}</span>
              <span>{text}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white px-5 py-4">
        <p className="text-xs text-gray-500">Trusted by 4,200+ websites</p>
        <div className="mt-1 flex items-center gap-0.5">
          {Array.from({ length: 5 }).map((_, i) => (
            <svg key={i} className="h-4 w-4 text-yellow-400" fill="currentColor" viewBox="0 0 20 20">
              <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
            </svg>
          ))}
          <span className="ml-1 text-xs text-gray-500">340 reviews</span>
        </div>
      </div>
    </div>
  );
}

// ─── Countries ────────────────────────────────────────────────────────────────

const COUNTRIES = [
  'United States',
  'United Kingdom',
  'Canada',
  'Australia',
  'Germany',
  'France',
  'Netherlands',
  'Spain',
  'Italy',
  'Sweden',
  'Norway',
  'Denmark',
  'Finland',
  'Switzerland',
  'Austria',
  'Belgium',
  'Poland',
  'Portugal',
  'Ireland',
  'India',
  'Singapore',
  'Japan',
  'New Zealand',
  'South Africa',
  'Brazil',
  'Mexico',
  'Other',
];

// ─── Checkout form ────────────────────────────────────────────────────────────

interface CheckoutFormProps {
  email: string;
  domain: string;
  platform: string;
  wfSiteId?: string;
  version?: string;
  initBillingEmail?: string;
  planId: PlanId;
  interval: Interval;
<<<<<<< HEAD
  appliedCoupon: AppliedCoupon | null;
=======
  appliedCoupon: AppliedCoupon;
  /** true while the automatic Black Friday offer is in effect (no manual code applied). */
  isDefaultOffer: boolean;
  /** A code the customer validated manually; null reverts to the automatic offer. */
>>>>>>> d844b4d56892b8801993be925ef7dbcfc5f1bac4
  onCouponChange: (c: AppliedCoupon | null) => void;
}

function CheckoutForm({
  email: initEmail,
  domain: initDomain,
  platform,
  wfSiteId,
  version,
  initBillingEmail = '',
  planId,
  interval,
  appliedCoupon,
<<<<<<< HEAD
=======
  isDefaultOffer,
>>>>>>> d844b4d56892b8801993be925ef7dbcfc5f1bac4
  onCouponChange,
}: CheckoutFormProps) {
  const stripe = useStripe();
  const elements = useElements();
  const router = useRouter();

  const hasSeparateBilling = !!initBillingEmail && initBillingEmail !== initEmail;
  const [email, setEmail] = useState(initEmail);
  /** Account email starts read-only; toggled to an editable input via the Edit button. */
  const [editEmail, setEditEmail] = useState(false);
  // Domain is locked — derived from URL params, never editable from the UI.
  const domain = initDomain;
  const [billingEmail, setBillingEmail] = useState(hasSeparateBilling ? initBillingEmail : initEmail);
  const [separateBilling, setSeparateBilling] = useState(hasSeparateBilling);
  const [nameOnCard, setNameOnCard] = useState('');
  const [country, setCountry] = useState('United States');
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<string, string>>>({});
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  // Persists after payment succeeds — unlike showSuccess it is NOT cleared by
  // "Stay on this page", so the trial button stays disabled and can never charge
  // a second time once the account is set up.
  const [paid, setPaid] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState('');
<<<<<<< HEAD
  const [showCoupon, setShowCoupon] = useState(false);
=======
  // Manual coupon box is hidden until the customer asks for it; the offer applies by default.
  const [showCouponInput, setShowCouponInput] = useState(false);
>>>>>>> d844b4d56892b8801993be925ef7dbcfc5f1bac4

  function clearErr(field: string) {
    setFieldErrors(p => ({ ...p, [field]: '' }));
  }

<<<<<<< HEAD
=======
  /**
   * Fallback for when the automatic offer does not come through (or the customer has a
   * different code): validate a code server-side and let it override the default offer.
   * A rejected code leaves the automatic offer in place.
   */
>>>>>>> d844b4d56892b8801993be925ef7dbcfc5f1bac4
  async function applyCoupon() {
    const code = couponInput.trim();
    if (!code) {
      setCouponError('Enter a coupon code.');
      return;
    }
    setCouponError('');
    setCouponLoading(true);
    try {
      const res = await fetch(
        `/api/validate-coupon?code=${encodeURIComponent(code)}`
<<<<<<< HEAD
          // Email hint: this page is opened from the plugin without a session cookie,
          // and per-customer promo codes need to know who is asking. Advisory only —
          // the worker re-checks against the account that actually pays.
=======
          // Email hint: this page has no session cookie (guest checkout), and per-customer
          // promo codes need to know who is asking. Advisory only — the worker re-checks
          // against the account that actually pays.
>>>>>>> d844b4d56892b8801993be925ef7dbcfc5f1bac4
          + (email ? `&email=${encodeURIComponent(email)}` : ''),
        { credentials: 'include' },
      );
      const data = (await parseApiResponse(res)) as {
        valid: boolean;
        error?: string;
        promotionCodeId?: string;
        code?: string;
        name?: string;
        percentOff?: number | null;
        amountOff?: number | null;
        currency?: string;
        duration?: 'once' | 'repeating' | 'forever';
        durationInMonths?: number | null;
      };
      if (!data.valid || !data.promotionCodeId) {
        setCouponError(data.error || 'Invalid or expired code.');
<<<<<<< HEAD
        onCouponChange(null);
=======
        setCouponLoading(false);
        return;
      }
      // Known Black Friday code on a plan its coupon does not cover — Stripe would
      // reject it at payment; explain which code fits instead.
      const mismatch = couponPlanMismatch(data.code || code, planId);
      if (mismatch) {
        setCouponError(mismatch);
>>>>>>> d844b4d56892b8801993be925ef7dbcfc5f1bac4
        setCouponLoading(false);
        return;
      }
      onCouponChange({
        promotionCodeId: data.promotionCodeId,
        code: data.code || code,
        name: data.name || code,
        percentOff: data.percentOff ?? null,
        amountOff: data.amountOff ?? null,
        currency: data.currency || 'usd',
        duration: data.duration || 'once',
        durationInMonths: data.durationInMonths ?? null,
      });
<<<<<<< HEAD
=======
      setCouponInput('');
      setShowCouponInput(false);
>>>>>>> d844b4d56892b8801993be925ef7dbcfc5f1bac4
    } catch {
      setCouponError('Could not validate code. Please try again.');
    }
    setCouponLoading(false);
  }

<<<<<<< HEAD
=======
  /** Drop the manually entered code and fall back to the automatic Black Friday offer. */
>>>>>>> d844b4d56892b8801993be925ef7dbcfc5f1bac4
  function removeCoupon() {
    onCouponChange(null);
    setCouponInput('');
    setCouponError('');
<<<<<<< HEAD
=======
    setShowCouponInput(false);
  }

  function cancelCouponInput() {
    setShowCouponInput(false);
    setCouponInput('');
    setCouponError('');
>>>>>>> d844b4d56892b8801993be925ef7dbcfc5f1bac4
  }

  function handleEmailChange(v: string) {
    setEmail(v);
    clearErr('email');
    if (!separateBilling) setBillingEmail(v);
  }

  function handleSeparateBillingChange(checked: boolean) {
    setSeparateBilling(checked);
    if (!checked) setBillingEmail(email);
  }

  function validate() {
    const errs: Record<string, string> = {};
    if (!isValidEmail(email)) errs.email = 'Enter a valid email address.';
    if (!domain.trim()) errs.domain = 'Domain is required.';
    else if (!isValidDomain(domain)) errs.domain = 'Enter a valid domain, e.g. example.com';
    if (separateBilling && !isValidEmail(billingEmail))
      errs.billingEmail = 'Enter a valid billing email.';
    if (!nameOnCard.trim()) errs.nameOnCard = 'Name on card is required.';
    return errs;
  }

  async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    // Guard against a second charge: once a payment has succeeded (success modal
    // shown) or one is in flight, ignore further submits. The button is also
    // disabled in these states, but this backstops Enter-key / double submits.
    if (isSubmitting || paid) return;
    setError('');

    const errs = validate();
    if (Object.keys(errs).length) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});

    if (!stripe || !elements) {
      setError('Payment not ready. Please wait a moment and try again.');
      return;
    }

    const cardEl = elements.getElement(CardNumberElement);
    if (!cardEl) {
      setError('Card details are incomplete.');
      return;
    }

    // Never send a Black Friday code to Stripe for a plan it does not cover.
    const couponMismatch = !isDefaultOffer ? couponPlanMismatch(appliedCoupon.code, planId) : null;
    if (couponMismatch) {
      setError(couponMismatch);
      return;
    }

    setIsSubmitting(true);
    try {
      const { paymentMethod, error: pmErr } = await stripe.createPaymentMethod({
        type: 'card',
        card: cardEl,
        billing_details: {
          email: separateBilling ? billingEmail.trim() : email.trim(),
          name: nameOnCard.trim(),
        },
      });

      if (pmErr) {
        setError(friendlyCardError(pmErr.message));
        setIsSubmitting(false);
        return;
      }

      const cleanedDomain = cleanDomain(domain);

      // Phase 1 — create subscription. If the domain already has an active plan on
      // this account, retry as an upgrade (confirmUpgrade) — the backend creates the
      // new plan and cancels the old subscription so there's no double-billing.
      const postCheckout = async (confirmUpgrade: boolean) => {
        const r = await fetch(`${WORKER_BASE}/api/custom-checkout`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            paymentMethodId: paymentMethod!.id,
            email: email.trim().toLowerCase(),
            billingEmail: separateBilling ? billingEmail.trim().toLowerCase() : email.trim().toLowerCase(),
            domain: cleanedDomain,
            siteName: cleanedDomain,
            planId,
            interval,
            ...(appliedCoupon ? { promotionCodeId: appliedCoupon.promotionCodeId } : {}),
            ...(confirmUpgrade ? { confirmUpgrade: true } : {}),
            ...(wfSiteId ? { wfSiteId, platform: platform || 'webflow', version: version || 'v2' } : {}),
          }),
        });
        return (await parseApiResponse(r)) as {
          success: boolean;
          error?: string;
          code?: string;
          canUpgrade?: boolean;
          requiresAction?: boolean;
          clientSecret?: string;
          subscriptionId?: string;
        };
      };

      let data = await postCheckout(false);
      // Same-account domain already has a plan → treat this as an upgrade and confirm it.
      if (!data.success && data.code === 'DOMAIN_EXISTS' && data.canUpgrade) {
        data = await postCheckout(true);
      }
      if (!data.success) {
        setError(isCouponScopeError(data.error) ? friendlyCouponError(String(data.error), planId, isDefaultOffer ? null : appliedCoupon.code) : friendlyCardError(data.error));
        setIsSubmitting(false);
        return;
      }

      // Phase 2 — 3D Secure confirmation required
      if (data.requiresAction && data.clientSecret) {
        const { error: confirmErr } = await stripe.confirmCardPayment(data.clientSecret);
        if (confirmErr) {
          setError(friendlyCardError(confirmErr.message));
          setIsSubmitting(false);
          return;
        }

        const res2 = await fetch(`${WORKER_BASE}/api/custom-checkout`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            subscriptionId: data.subscriptionId,
            email: email.trim().toLowerCase(),
            billingEmail: separateBilling ? billingEmail.trim().toLowerCase() : email.trim().toLowerCase(),
            domain: cleanedDomain,
            siteName: cleanedDomain,
            planId,
            interval,
            ...(appliedCoupon ? { promotionCodeId: appliedCoupon.promotionCodeId } : {}),
            ...(wfSiteId ? { wfSiteId, platform: platform || 'webflow', version: version || 'v2' } : {}),
          }),
        });

        const d2 = (await parseApiResponse(res2)) as { success: boolean; error?: string };
        
        if (!d2.success) {
          setError(d2.error || 'Account setup failed after payment. Please contact support.');
          setIsSubmitting(false);
          return;
        }
      }

      setPaid(true);
      setShowSuccess(true);
      setIsSubmitting(false);
    } catch {
      setError('An unexpected error occurred. Please try again.');
      setIsSubmitting(false);
    }
  }

  const platformLabel =
    PLATFORM_LABELS[platform.toLowerCase()] || (platform ? platform : '');

  return (
    <>
    {showSuccess && (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 animate-fadeIn"
        role="dialog"
        aria-modal="true"
      >
        <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-green-100">
            <svg className="h-8 w-8 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-lg font-semibold text-gray-900">You&apos;re all set!</h2>
          <p className="mt-1.5 text-sm text-gray-600">
            Your 14-day free trial has started. No charge until {trialEndLabel()}.
          </p>
          {platform.toLowerCase() === 'webflow' || platform.toLowerCase() === 'framer' ? (
          <p className="mt-3 text-sm font-medium text-gray-900">
            Return to ConsentBit to continue.
          </p>
          ) : (
          <div className="mt-5 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => router.push('/dashboard?postSetup=1')}
              className="w-full rounded-[10px] bg-[#262E84] py-3 text-sm font-semibold text-white transition hover:bg-[#1e246c]"
            >
              Go to dashboard →
            </button>
            <button
              type="button"
              onClick={() => setShowSuccess(false)}
              className="w-full rounded-[10px] border border-gray-200 py-2.5 text-sm font-medium text-gray-600 transition hover:bg-gray-50"
            >
              Stay on this page
            </button>
          </div>
          )}
        </div>
      </div>
    )}
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Platform badge */}
      {/* {platformLabel && (
        <div className="flex items-center gap-3 rounded-xl border border-blue-100 bg-blue-50 p-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#262E84] text-sm font-bold text-white">
            {platformLabel[0]}
          </div>
          <div>
            <p className="text-sm font-semibold text-gray-900">
              Installing from {platformLabel}
            </p>
            <p className="text-xs text-gray-500">
              Create an account below to save your config instantly at your domain.
            </p>
          </div>
        </div>
      )} */}

      {/* 1 — Your account (locked, synced from URL params) */}
      <FormSection n={1} title="Your account">
        <div className="space-y-3">
          <p className="text-sm text-gray-600">
            {platformLabel
              ? `We've set up your account automatically using your ${platformLabel} identity and site.`
              : "We've set up your account automatically using your identity and site."}
          </p>

          {/* Account email — read-only by default with Edit toggle */}
          {!editEmail ? (
            <div className="flex items-center gap-3 rounded-xl border border-gray-100 bg-gray-50 p-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white border border-gray-200">
                <svg className="h-4 w-4 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l9 6 9-6M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-widest text-gray-400">Account email</p>
                <p className="text-sm font-semibold text-gray-900 truncate">{email || '—'}</p>
              </div>
              <span className="shrink-0 rounded-full bg-green-100 px-2.5 py-1 text-[11px] font-semibold text-green-700">
                Verified
              </span>
              <button
                type="button"
                onClick={() => setEditEmail(true)}
                className="shrink-0 inline-flex items-center gap-1 rounded-md border border-gray-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#262E84] hover:bg-gray-50"
              >
                <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
                Edit
              </button>
            </div>
          ) : (
            <Field label="Account email" error={fieldErrors.email}>
              <div className="flex items-center gap-2">
                <input
                  type="email"
                  value={email}
                  onChange={e => handleEmailChange(e.target.value)}
                  placeholder="you@example.com"
                  autoFocus
                  className={inputCls(!!fieldErrors.email)}
                />
                <button
                  type="button"
                  onClick={() => setEditEmail(false)}
                  className="shrink-0 rounded-md border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-50"
                >
                  Done
                </button>
              </div>
            </Field>
          )}

          {/* Domain card */}
          <div className="flex items-center gap-3 rounded-xl border border-gray-100 bg-gray-50 p-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white border border-gray-200">
              <svg className="h-4 w-4 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <circle cx="12" cy="12" r="9" />
                <path strokeLinecap="round" d="M3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18" />
              </svg>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-gray-400">Domain</p>
              <p className="text-sm font-semibold text-gray-900 truncate">{domain || '—'}</p>
            </div>
            {platformLabel && (
              <span className="shrink-0 flex items-center gap-1.5 rounded-full bg-white border border-gray-200 px-2.5 py-1 text-[11px] font-semibold text-[#262E84]">
                <span className="flex h-4 w-4 items-center justify-center rounded-sm bg-[#262E84] text-white text-[9px] font-bold">
                  {platformLabel[0]}
                </span>
                {platformLabel}
              </span>
            )}
          </div>

          <p className="text-xs text-gray-500">
            {platformLabel
              ? `Synced from your connected ${platformLabel} site.`
              : 'Loaded from your session.'}
          </p>
        </div>
      </FormSection>

      {/* 2 — Billing contact */}
      <FormSection n={2} title="Billing contact">
        <div className="space-y-3">
          <p className="text-sm text-gray-600">
            By default we send Stripe invoices to your account email. Uncheck to use a different address.
          </p>
          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={!separateBilling}
              onChange={e => handleSeparateBillingChange(!e.target.checked)}
              className="h-4 w-4 rounded border-gray-300 accent-[#262E84]"
            />
            <span className="font-medium">Use account email for billing as well</span>
          </label>
          <Field label="Billing email" error={fieldErrors.billingEmail}>
            <input
              type="email"
              value={billingEmail}
              disabled={!separateBilling}
              onChange={e => {
                setBillingEmail(e.target.value);
                clearErr('billingEmail');
              }}
              placeholder="billing@company.com"
              className={inputCls(!!fieldErrors.billingEmail, !separateBilling)}
            />
          </Field>
        </div>
      </FormSection>

      {/* 3 — Your plan (locked — chosen in the plugin, shown read-only) */}
      <FormSection n={3} title="Your plan">
        {(() => {
          const p = PLANS[planId];
          const price = interval === 'yearly' ? p.yearly : p.monthly;
          return (
            <div className="relative w-full rounded-xl border-2 border-[#262E84] bg-[#262E84]/5 p-4">
              {p.popular && (
                <span className="absolute -top-2.5 left-4 rounded-full bg-[#262E84] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                  Most popular
                </span>
              )}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#262E84]">
                    <svg className="h-3 w-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#262E84]">{p.name}</p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-gray-500">
                      {interval === 'yearly' ? 'Billed yearly' : 'Billed monthly'}
                      {interval === 'yearly' && (
                        <span className="rounded bg-green-100 px-1.5 py-0.5 text-[10px] font-semibold text-green-700">
                          SAVE 20%
                        </span>
                      )}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold text-[#262E84]">
                    ${price}
                    <span className="text-xs font-normal text-gray-400">/mo</span>
                  </p>
                  {interval === 'yearly' && (
                    <p className="text-[10px] text-gray-400">billed ${p.yearlyTotal}/yr</p>
                  )}
                </div>
              </div>
            </div>
          );
        })()}
        <p className="mt-3 text-xs text-gray-500">
          Selected in the Consentbit plugin. To change your plan, go back to the plugin.
        </p>
      </FormSection>

<<<<<<< HEAD
      {/* Coupon code ─────────────────────────────────────────────────────── */}
      <div className="rounded-xl border border-gray-200 bg-white p-4">
        <button
          type="button"
          onClick={() => setShowCoupon(s => !s)}
          className="flex w-full items-center justify-between text-sm font-medium text-[#262E84] hover:text-[#1e246c]"
        >
          <span className="flex items-center gap-2">
            {/* ticket icon */}
            <svg
              className="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.8}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z"
              />
            </svg>
            Have a coupon code?
            {appliedCoupon && (
              <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-semibold text-green-700">
                <svg
                  className="h-3 w-3"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2.5}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
                Applied
              </span>
            )}
          </span>
          {/* chevron */}
          <svg
            className={`h-4 w-4 transition-transform ${showCoupon ? 'rotate-180' : ''}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {showCoupon && (
          <div className="mt-3 space-y-2">
            {appliedCoupon ? (
              /* Applied state */
              <div className="flex items-center justify-between rounded-lg border border-green-200 bg-green-50 px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <svg
                    className="h-4 w-4 shrink-0 text-green-600"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2.5}
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                  <div>
                    <p className="text-sm font-semibold text-green-800">
                      {appliedCoupon.percentOff != null
                        ? `${appliedCoupon.percentOff}% discount applied`
                        : appliedCoupon.amountOff != null
                          ? `$${(appliedCoupon.amountOff / 100).toFixed(2)} discount applied`
                          : 'Discount applied'}
                    </p>
                    {appliedCoupon.duration === 'once' && (
                      <p className="text-xs text-green-600">Applied to first billing cycle</p>
                    )}
                    {appliedCoupon.duration === 'repeating' && appliedCoupon.durationInMonths && (
                      <p className="text-xs text-green-600">
                        Applied for {appliedCoupon.durationInMonths} month
                        {appliedCoupon.durationInMonths > 1 ? 's' : ''}
                      </p>
                    )}
                    {appliedCoupon.duration === 'forever' && (
                      <p className="text-xs text-green-600">Applied forever</p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={removeCoupon}
                  className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-green-700 hover:bg-green-100 transition-colors"
                >
                  Remove
                </button>
              </div>
            ) : (
              /* Input state */
              <>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={e => {
                      setCouponInput(e.target.value.toUpperCase());
                      if (couponError) setCouponError('');
                    }}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void applyCoupon();
                      }
                    }}
                    placeholder="Enter coupon code"
                    className={[
                      'flex-1 min-w-0 rounded-lg border px-3 py-2.5 text-sm font-mono tracking-wider outline-none transition uppercase',
                      'focus:border-[#262E84] focus:ring-2 focus:ring-[#262E84]/20',
                      couponError ? 'border-red-400 bg-red-50' : 'border-gray-300 bg-white',
                    ].join(' ')}
                    autoComplete="off"
                    spellCheck={false}
                  />
                  <button
                    type="button"
                    onClick={applyCoupon}
                    disabled={couponLoading || !couponInput.trim()}
                    className="shrink-0 rounded-lg bg-[#262E84] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1e246c] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {couponLoading ? (
                      <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        />
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                        />
                      </svg>
                    ) : (
                      'Apply'
                    )}
                  </button>
                </div>

                {couponError && (
                  <div className="flex items-center gap-1.5 text-xs text-red-500">
                    <svg
                      className="h-3.5 w-3.5 shrink-0"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2}
                    >
                      <circle cx="12" cy="12" r="9" />
                      <path strokeLinecap="round" d="M12 8v4m0 4h.01" />
                    </svg>
                    {couponError}
                  </div>
                )}
              </>
            )}
=======
      {/* Coupon. The Black Friday offer for the plan is applied automatically and its code is
          shown, so the customer can re-enter it (or another code) manually if the discount does
          not come through. A manual code overrides the automatic offer. */}
      <div className="rounded-xl border border-green-200 bg-green-50 p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-green-800">
              {isDefaultOffer
                ? `Black Friday ${appliedCoupon.percentOff}% offer applied`
                : `${appliedCoupon.code} applied`}
            </p>
            <p className="mt-0.5 text-xs text-green-700">
              {isDefaultOffer ? (
                <>
                  Coupon code <span className="font-mono font-semibold">{appliedCoupon.code}</span>
                  {' — '}{appliedCoupon.percentOff}% off for your first 3 months.
                </>
              ) : (
                couponSummary(appliedCoupon)
              )}
            </p>
          </div>
          {!isDefaultOffer && (
            <button
              type="button"
              onClick={removeCoupon}
              className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-green-700 hover:bg-green-100 transition-colors"
            >
              Remove
            </button>
          )}
        </div>

        {isDefaultOffer && !showCouponInput && (
          <button
            type="button"
            onClick={() => setShowCouponInput(true)}
            className="mt-2 text-xs font-medium text-[#262E84] underline underline-offset-2 hover:text-[#1e246c]"
          >
            Have a coupon code?
          </button>
        )}

        {isDefaultOffer && showCouponInput && (
          <div className="mt-3 space-y-2">
            <div className="flex gap-2">
              <input
                type="text"
                value={couponInput}
                onChange={e => {
                  setCouponInput(e.target.value.toUpperCase());
                  if (couponError) setCouponError('');
                }}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void applyCoupon();
                  }
                }}
                placeholder="Enter coupon code"
                disabled={couponLoading}
                className={[
                  'flex-1 min-w-0 rounded-lg border px-3 py-2.5 text-sm font-mono tracking-wider outline-none transition uppercase',
                  'focus:border-[#262E84] focus:ring-2 focus:ring-[#262E84]/20',
                  couponError ? 'border-red-400 bg-red-50' : 'border-gray-300 bg-white',
                ].join(' ')}
                autoComplete="off"
                spellCheck={false}
              />
              <button
                type="button"
                onClick={() => void applyCoupon()}
                disabled={couponLoading || !couponInput.trim()}
                className="shrink-0 rounded-lg bg-[#262E84] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1e246c] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {couponLoading ? 'Checking…' : 'Apply'}
              </button>
            </div>
            {couponError && (
              <div className="flex items-center gap-1.5 text-xs text-red-500">
                <svg className="h-3.5 w-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <circle cx="12" cy="12" r="9" />
                  <path strokeLinecap="round" d="M12 8v4m0 4h.01" />
                </svg>
                {couponError}
              </div>
            )}
            <button
              type="button"
              onClick={cancelCouponInput}
              className="text-xs text-gray-500 underline underline-offset-2 hover:text-gray-700"
            >
              Cancel
            </button>
>>>>>>> d844b4d56892b8801993be925ef7dbcfc5f1bac4
          </div>
        )}
      </div>

      {/* 4 — Payment details */}
      <FormSection n={4} title="Payment details">
        <div className="space-y-3">
          {/* Card logos */}
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-11 items-center justify-center rounded border border-gray-200 bg-white">
              <span className="text-[10px] font-bold italic tracking-tight text-[#1a1f71]">
                VISA
              </span>
            </div>
            <div className="relative flex h-7 w-11 items-center justify-center rounded border border-gray-200 bg-white overflow-hidden">
              <div className="absolute left-2 h-4 w-4 rounded-full bg-[#eb001b]" />
              <div className="absolute left-4 h-4 w-4 rounded-full bg-[#f79e1b] opacity-90" />
            </div>
            <div className="flex h-7 w-11 items-center justify-center rounded border border-gray-200 bg-white">
              <span className="text-[10px] font-semibold tracking-tight text-[#6772e5]">
                stripe
              </span>
            </div>
          </div>

          <Field label="Card number">
            <div className={stripeFieldCls}>
              <CardNumberElement options={STRIPE_STYLE} />
            </div>
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Expiry">
              <div className={stripeFieldCls}>
                <CardExpiryElement options={STRIPE_STYLE} />
              </div>
            </Field>
            <Field label="CVV">
              <div className={stripeFieldCls}>
                <CardCvcElement options={STRIPE_STYLE} />
              </div>
            </Field>
          </div>

          <Field label="Name on card" error={fieldErrors.nameOnCard}>
            <input
              type="text"
              value={nameOnCard}
              onChange={e => {
                setNameOnCard(e.target.value);
                clearErr('nameOnCard');
              }}
              placeholder="Jane Smith"
              className={inputCls(!!fieldErrors.nameOnCard)}
            />
          </Field>

          <Field label="Country">
            <select
              value={country}
              onChange={e => setCountry(e.target.value)}
              className={inputCls(false)}
            >
              {COUNTRIES.map(c => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
        </div>
      </FormSection>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600">
          {error}
        </div>
      )}

      <div className="space-y-2">
        <button
          type="submit"
          disabled={isSubmitting || !stripe || paid}
          className="flex w-full items-center justify-center gap-2 rounded-[10px] bg-[#262E84] py-3.5 text-base font-semibold text-white transition hover:bg-[#1e246c] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? (
            <>
              <svg className="h-5 w-5 animate-spin" viewBox="0 0 24 24" fill="none">
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                />
              </svg>
              Processing…
            </>
          ) : paid ? (
            'Trial started ✓'
          ) : (
            'Start 14-day free trial →'
          )}
        </button>
        <p className="text-center text-xs text-gray-400">
          No charge for 14 days · Cancel anytime · Free during the trial
        </p>
      </div>
    </form>
    </>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

function CheckoutPageInner() {
  const params = useSearchParams();

  const rawPlan = params.get('plan') ?? 'essential';
  const rawInterval = params.get('interval') ?? 'monthly';

  const [planId, setPlanId] = useState<PlanId>(
    VALID_PLANS.has(rawPlan as PlanId) ? (rawPlan as PlanId) : 'essential',
  );
  const [interval, setInterval] = useState<Interval>(
    rawInterval === 'yearly' ? 'yearly' : 'monthly',
  );
<<<<<<< HEAD
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null);
=======
  // The Black Friday offer for the selected plan is applied by default. A code the
  // customer validates manually overrides it; removing that code falls back to the offer.
  const offer = BLACK_FRIDAY_OFFERS[planId];
  const defaultCoupon: AppliedCoupon = {
    promotionCodeId: offer.promotionCodeId,
    code: offer.code,
    name: 'Black Friday',
    percentOff: offer.percentOff,
    amountOff: null,
    currency: 'usd',
    duration: 'repeating',
    durationInMonths: 3,
  };
  const [manualCoupon, setManualCoupon] = useState<AppliedCoupon | null>(null);
  const appliedCoupon: AppliedCoupon = manualCoupon ?? defaultCoupon;
>>>>>>> d844b4d56892b8801993be925ef7dbcfc5f1bac4

  const urlT = params.get('t') ?? '';
  // null = still resolving; object = resolved checkout context.
  const [tokenPayload, setTokenPayload] = useState<Record<string, string> | null>(null);
  const resolvedRef = useRef(false);

  useEffect(() => {
    // Resolve the checkout context exactly ONCE. The guard is essential: we strip the
    // ?t= token from the URL below, and Next.js patches history.replaceState so that
    // change updates useSearchParams — which would re-run this effect with an empty
    // token and overwrite the resolved context with {} (the "expired" screen). The ref
    // stops that second run.
    if (resolvedRef.current) return;
    resolvedRef.current = true;

    // Priority: URL token (?t=) → cookie token → raw cookie context.
    let handoff: Record<string, string> = {};
    if (typeof document !== 'undefined') {
      const m = document.cookie.match(/(?:^|;\s*)cb_checkout=([^;]+)/);
      if (m) {
        try { handoff = JSON.parse(decodeURIComponent(m[1])) || {}; } catch { handoff = {}; }
        document.cookie = 'cb_checkout=; Max-Age=0; path=/'; // consume once
      }
    }
    const token = urlT || handoff.t || '';

    // Strip the token from the address bar only AFTER the exchange resolves — never
    // before, or the resulting re-render races the in-flight fetch.
    const stripToken = () => {
      if (urlT && typeof window !== 'undefined') {
        const u = new URL(window.location.href);
        u.searchParams.delete('t');
        window.history.replaceState({}, '', u.pathname + u.search + u.hash);
      }
    };

    if (token) {
      // Abort a slow/hanging token exchange after 8s so the page never spins forever.
      const ctrl = new AbortController();
      const timeout = setTimeout(() => ctrl.abort(), 8000);
      fetch(`/api/checkout-token?t=${encodeURIComponent(token)}`, { signal: ctrl.signal })
        .then(r => r.json())
        .then((data: unknown) => setTokenPayload((data as Record<string, string>) || {}))
        .catch(() => setTokenPayload({}))
        .finally(() => { clearTimeout(timeout); stripToken(); });
    } else {
      // No token — use the raw context handed off in the cookie (or empty).
      setTokenPayload(handoff);
      stripToken();
    }
  }, [urlT]);

  // Plan + interval can arrive in the token body (sent as a POST body, not URL
  // params). Apply them once the token resolves; query params remain a fallback.
  useEffect(() => {
    if (!tokenPayload) return;
    const tp = tokenPayload.plan;
    if (tp && VALID_PLANS.has(tp as PlanId)) setPlanId(tp as PlanId);
    const ti = tokenPayload.interval;
    if (ti === 'yearly' || ti === 'monthly') setInterval(ti);
  }, [tokenPayload]);

  if (tokenPayload === null) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#262E84] border-t-transparent" />
      </div>
    );
  }

  const email = (tokenPayload.email ?? params.get('email') ?? '').trim().toLowerCase();
  const domain = cleanDomain(tokenPayload.domain ?? params.get('domain') ?? '');
  const platform = tokenPayload.platform ?? params.get('platform') ?? '';
  const wfSiteId = tokenPayload.platformId ?? params.get('platformId') ?? params.get('wfSiteId') ?? '';
  // App version (Webflow v2 onboarding passes version=v2). Defaults to v2 for
  // the Webflow flow when not explicitly provided.
  const version = tokenPayload.version ?? params.get('version') ?? '';
  const initBillingEmail = (tokenPayload.billingEmail ?? '').trim().toLowerCase();

  // The checkout context (plan/site) is handed off in a one-shot, ~5-minute cookie.
  // If it's gone — expired, already consumed (refresh/reopen), or the token expired —
  // we have no domain/site to bill. Show a clear "expired" screen up front instead of
  // an empty form that only fails after the user has entered their card details.
  if (!domain && !wfSiteId) {
    return (
      <div className="min-h-screen bg-[#f4f5f9] flex items-center justify-center px-4">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-sm">
          <img alt="Consentbit" className="mx-auto mb-6 w-[140px] h-auto" src="/images/ConsentBit-logo-Dark.png" />
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-50">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
          </div>
          <h1 className="mb-2 text-lg font-semibold text-[#231d4f]">Checkout link expired</h1>
          <p className="text-sm leading-relaxed text-[#6b7280]">
            This checkout session has expired or was already used. Please reopen checkout
            from the ConsentBit app in your Webflow Designer to continue.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f5f9] py-10 px-4">
      <div className="mx-auto max-w-5xl">
        {/* Logo */}
        <div className="mb-8 text-center">
          <img alt="Consentbit" className="mx-auto w-[100px] xl:w-[170px] h-auto" src="/images/ConsentBit-logo-Dark.png"></img>
        
       
        </div>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_340px]">
          {/* Form */}
          <div>
            {stripePromise ? (
              <Elements stripe={stripePromise}>
                <CheckoutForm
                  email={email}
                  domain={domain}
                  platform={platform}
                  wfSiteId={wfSiteId}
                  version={version}
                  initBillingEmail={initBillingEmail}
                  planId={planId}
                  interval={interval}
                  appliedCoupon={appliedCoupon}
<<<<<<< HEAD
                  onCouponChange={setAppliedCoupon}
=======
                  isDefaultOffer={!manualCoupon}
                  onCouponChange={setManualCoupon}
>>>>>>> d844b4d56892b8801993be925ef7dbcfc5f1bac4
                />
              </Elements>
            ) : (
              <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
                <p className="text-sm text-red-600">
                  Payment system misconfigured — set{' '}
                  <code className="rounded bg-red-100 px-1 font-mono text-xs">
                    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
                  </code>{' '}
                  in your environment.
                </p>
              </div>
            )}
          </div>

          {/* Summary — shows above form on mobile */}
          <div className="order-first lg:order-last">
<<<<<<< HEAD
            <OrderSummary planId={planId} interval={interval} appliedCoupon={appliedCoupon} />
=======
            <OrderSummary planId={planId} interval={interval} appliedCoupon={appliedCoupon} isDefaultOffer={!manualCoupon} />
>>>>>>> d844b4d56892b8801993be925ef7dbcfc5f1bac4
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#262E84] border-t-transparent" />
        </div>
      }
    >
      <CheckoutPageInner />
    </Suspense>
  );
}