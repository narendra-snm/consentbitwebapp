
"use client";




import { useParams, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"; // useRef kept for proceedRef
import { createCheckoutSession, getBillingSummary, resumeSubscription, switchBillingInterval, previewSwitchInterval, previewChangeTier, changeTier, type BillingSummary, type SwitchIntervalPreview, type ChangeTierPreview } from "@/lib/client-api";
import { resolvePlanTierForSiteContext } from "@/lib/dashboard-plan-tier";
import { isLapsedInContext, readSubscriptionStatus, activeUntil, subscriptionHasEnded } from "@/lib/subscription-state";
import { useDashboardSession } from "../../DashboardSessionProvider";
import { accountOrgIdFor, siteTeamRole } from "@/lib/team-role";
import { analytics } from "@/lib/analytics";
import LoadingScreen from "@/components/animations/LoadingScreen";
import PaymentDone from "@/components/animations//PaymentDone";
import { safeInvoiceUrl } from "@/lib/safe-redirect";
<<<<<<< HEAD
=======
// Black Friday pricing design (remove with the offer).
import { BlackFridayPromoPill, BillingToggle, PlanPrice, TrialPill, bfStyles } from "@/components/pricing/BlackFridayPricing";
import { isBlackFridayActive } from "@/lib/blackFridayOffer";
>>>>>>> d844b4d56892b8801993be925ef7dbcfc5f1bac4
/* NEW WORKFLOW (prorated in-place tier change) — Stripe Elements card entry, kept for later.
import { loadStripe } from "@stripe/stripe-js";
import { Elements, CardNumberElement, CardExpiryElement, CardCvcElement, useStripe, useElements } from "@stripe/react-stripe-js";

// Same publishable-key source and Elements setup as app/checkout/page.tsx.
const _pk = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
const stripePromise = _pk ? loadStripe(_pk) : null;
const STRIPE_FIELD_STYLE = {
  style: {
    base: { fontSize: "14px", fontFamily: "Arial, Helvetica, sans-serif", color: "#111827", "::placeholder": { color: "#9ca3af" } },
    invalid: { color: "#dc2626" },
  },
};
*/

type Plan = "basic" | "essential" | "growth" | "free" | null;

type AppliedCoupon = {
  promotionCodeId: string;
  code: string;
  name: string;
  percentOff: number | null;
  amountOff: number | null;
  currency: string;
  duration: 'once' | 'repeating' | 'forever';
  durationInMonths: number | null;
};

/**
 * Black Friday offer, applied automatically from the selected plan (customers never enter a code).
 * promotionCodeId = the promotion code created in Stripe for that plan. The worker re-verifies
 * it on every checkout / tier change, so a changed or expired code is rejected server-side.
<<<<<<< HEAD
 * TODO: replace the placeholder IDs with the promo_… IDs created in Stripe.
 */
const BLACK_FRIDAY_OFFERS: Record<"basic" | "essential" | "growth", { percentOff: number; promotionCodeId: string }> = {
  basic: { percentOff: 20, promotionCodeId: "promo_1UahXrJwcuG9163MWExvF8MS" }, // BF20OFF
  essential: { percentOff: 20, promotionCodeId: "promo_1UahXrJwcuG9163MWExvF8MS" }, // BF20OFF
  growth: { percentOff: 30, promotionCodeId: "promo_1UahKUJwcuG9163MXTgBqwLZ" }, // BF30OFF
};

=======
 */
const BLACK_FRIDAY_OFFERS: Record<"basic" | "essential" | "growth", { code: string; percentOff: number; promotionCodeId: string }> = {
  basic: { code: "BF20OFF", percentOff: 20, promotionCodeId: "promo_1UakZMJwcuG9163My19Z7s03" },
  essential: { code: "BF20OFF", percentOff: 20, promotionCodeId: "promo_1UakZMJwcuG9163My19Z7s03" },
  growth: { code: "BF30OFF", percentOff: 30, promotionCodeId: "promo_1UakbBJwcuG9163MHJ5xP4EW" },
};

import { BLACK_FRIDAY_CODE_PLANS, couponPlanMismatch, friendlyCouponError, isCouponScopeError } from "@/lib/blackFridayCoupons";

>>>>>>> d844b4d56892b8801993be925ef7dbcfc5f1bac4
/** Decode worker security-middleware envelope ({ d: "<base64 JSON>" }). */
function decodeEnvelope(parsed: unknown): unknown {
  if (parsed && typeof parsed === 'object' && typeof (parsed as { d?: unknown }).d === 'string') {
    try {
      const binary = atob((parsed as { d: string }).d);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return JSON.parse(new TextDecoder().decode(bytes));
    } catch { /* fall through */ }
  }
  return parsed;
}


/** Mail success animation shown after payment */
function MailSuccessAnimation() {
  return (
    <div className="relative flex items-center justify-center w-[160px] h-[160px]">
      {/* Outer pulsing ring */}
      <div className="absolute inset-0 rounded-full bg-[#6366f1]/10"
        style={{ animation: "mailPulse 1.8s ease-out infinite" }} />
      {/* Circle bg */}
      <div className="w-[140px] h-[140px] rounded-full flex items-center justify-center"
        style={{ background: "linear-gradient(135deg,#6366f1 0%,#4338ca 100%)" }}>
        {/* Envelope SVG */}
        <svg width="64" height="64" viewBox="0 0 64 64" fill="none"
          style={{ animation: "mailBounce 0.6s cubic-bezier(0.34,1.56,0.64,1) both" }}>
          {/* Envelope body */}
          <rect x="8" y="18" width="48" height="34" rx="4" fill="white" fillOpacity="0.95"/>
          {/* Envelope flap */}
          <path d="M8 22l24 16 24-16" stroke="#6366f1" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
          {/* Checkmark badge */}
          <circle cx="46" cy="44" r="10" fill="#22c55e"/>
          <path d="M41 44l3.5 3.5L51 40" stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
        </svg>
      </div>
      <style>{`
        @keyframes mailPulse {
          0%   { transform: scale(1);   opacity: 0.6; }
          70%  { transform: scale(1.25); opacity: 0; }
          100% { transform: scale(1.25); opacity: 0; }
        }
        @keyframes mailBounce {
          0%   { transform: scale(0.4) translateY(20px); opacity: 0; }
          100% { transform: scale(1)   translateY(0);    opacity: 1; }
        }
      `}</style>
    </div>
  );
}

export default function PricingTable() {
  const params = useParams();
  const siteId = params?.id != null ? String(params.id) : "";
  const router = useRouter();
  const { activeOrganizationId: sessionOrganizationId, loading: sessionLoading, refresh, effectivePlanId, effectivePlanStatus, sites } =
    useDashboardSession();

  /** Same rules as the dashboard header: per-site plan from dashboard-init, with org fallback only when appropriate. */
  const activeSite = useMemo(
    () => (Array.isArray(sites) ? sites : []).find((s: { id?: string }) => String(s?.id) === siteId) ?? null,
    [sites, siteId],
  );
  // On a site this user is team Admin of, every billing call here acts on the owner's
  // account (the site's org). Owners get the session org exactly as before.
  const isAdminSite = siteTeamRole(activeSite) === "admin";
  const activeOrganizationId = accountOrgIdFor(activeSite, sessionOrganizationId);

  /**
   * LAPSED = the site still carries its old planId, but the Stripe subscription behind
   * it is terminal (cancelled after dunning). Stripe cannot resume such a subscription,
   * so these customers must go through checkout to create a NEW one.
   * See consent-manager/docs/SUBSCRIPTION_SYNC_WORKFLOW.md §3b.
   */
  /**
   * Tier the customer *had* for this site. Used for display only — never for routing.
   * Computed first: whether the site is lapsed depends on whether this tier was its own
   * or inherited from the org.
   */
  const previousTier = useMemo(() => {
    const raw = resolvePlanTierForSiteContext({
      activeSite,
      sites: Array.isArray(sites) ? sites : [],
      effectivePlanId,
    });
    return (raw || "free") as "free" | "basic" | "essential" | "growth";
  }, [activeSite, sites, effectivePlanId]);

  // Per-site: this site's own subscription decides; the org is consulted only when the
  // tier was inherited. Another site's active subscription never affects this one.
  const lapsed = useMemo(
    () => isLapsedInContext(activeSite, previousTier, effectivePlanStatus),
    [activeSite, previousTier, effectivePlanStatus],
  );
  const lapsedStatus = useMemo(
    () => readSubscriptionStatus(activeSite) ?? effectivePlanStatus ?? null,
    [activeSite, effectivePlanStatus],
  );
  /** Cancelled but still inside the paid period → the plan (and banner) run until this date. */
  const planActiveUntil = useMemo(() => activeUntil(activeSite), [activeSite]);

  /**
   * Tier used for every routing decision. A lapsed account resolves to "free" so the
   * checkout path runs; otherwise `changeTier` would POST to a cancelled Stripe
   * subscription and fail with a raw Stripe error, leaving the customer unable to pay.
   */
  const currentTier = useMemo(
    () => (lapsed ? "free" : previousTier),
    [lapsed, previousTier],
  );

  // Current billing interval of the active subscription (monthly/yearly). Needed so the grid
  // can tell "Basic monthly" apart from "Basic yearly" — otherwise both show as "Current Plan".
  const [currentInterval, setCurrentInterval] = useState<"monthly" | "yearly" | null>(null);
  const [switching, setSwitching] = useState(false);
  const billingInitialized = useRef(false);

  // Full billing summary for this site — the only place that carries cancelAtPeriodEnd
  // and the Stripe subscription id, both of which the Resume action needs.
  const [billingSummary, setBillingSummary] = useState<BillingSummary | null>(null);
  // Resume = undo a scheduled cancellation on the SAME subscription (no new checkout).
  const [showResumeModal, setShowResumeModal] = useState(false);
  const [resumeLoading, setResumeLoading] = useState(false);
  const [resumeError, setResumeError] = useState<string | null>(null);
  // A definite refusal, so the grid stops offering a button that can only fail again.
  const [resumeOutcome, setResumeOutcome] = useState<"ended" | "notFound" | null>(null);

  // Switch-interval confirm dialog (shows the prorated balance before charging the card on file)
  const [showSwitchConfirm, setShowSwitchConfirm] = useState(false);
  const [switchTarget, setSwitchTarget] = useState<"monthly" | "yearly" | null>(null);
  const [preview, setPreview] = useState<SwitchIntervalPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);

  // Tier-change confirm dialog (upgrade/downgrade an existing paid sub in-place,
  // charging the card on file for the prorated difference — no checkout redirect).
  const [showTierConfirm, setShowTierConfirm] = useState(false);
  const [tierTarget, setTierTarget] = useState<"basic" | "essential" | "growth" | null>(null);
  const [tierPreview, setTierPreview] = useState<ChangeTierPreview | null>(null);
  const [tierPreviewLoading, setTierPreviewLoading] = useState(false);
  const [tierError, setTierError] = useState<string | null>(null);
  const [changingTier, setChangingTier] = useState(false);

  useEffect(() => {
    if (!activeOrganizationId || currentTier === "free") return;
    let cancelled = false;
    (async () => {
      try {
        const summary = await getBillingSummary(activeOrganizationId, siteId || null);
        if (!cancelled) setBillingSummary(summary);
        const iv = String(summary?.interval || "").toLowerCase();
        if (!cancelled && (iv === "monthly" || iv === "yearly")) {
          setCurrentInterval(iv);
          // Open the toggle on the site's actual interval (once) so a yearly site
          // doesn't land on the Monthly tab. Later manual toggles are preserved.
          if (!billingInitialized.current) {
            setBilling(iv);
            billingInitialized.current = true;
          }
        }
      } catch {
        /* ignore — falls back to tier-only behavior */
      }
    })();
    return () => { cancelled = true; };
  }, [activeOrganizationId, siteId, currentTier]);

  /**
   * PENDING CANCELLATION — scheduled, but the paid period is still running.
   *
   * Distinct from `lapsed`: cancelSubscription writes status 'active' + cancelAtPeriodEnd=1,
   * so the site is not terminal and the grid still marks this tier as current. The way back
   * is Resume on the SAME subscription, never a new checkout — subscribing during the paid
   * period starts a SECOND subscription and bills the overlap twice (the checkout's
   * double-billing guard only catches an *active* plan, not a cancelled one).
   */
  const siteRow = activeSite as Record<string, unknown> | null;
  const cancelPending =
    Boolean(billingSummary?.cancelAtPeriodEnd) ||
    Boolean(billingSummary?.cancel_at_period_end) ||
    Number(siteRow?.subscriptionCancelAtPeriodEnd) === 1 ||
    Number(siteRow?.subscription_cancel_at_period_end) === 1;

  /** Best available "runs until" date for the pending cancellation. */
  const cancelUntil =
    billingSummary?.nextBillingDate ||
    billingSummary?.currentPeriodEnd ||
    (siteRow?.subscriptionCurrentPeriodEnd as string | undefined) ||
    (siteRow?.subscription_current_period_end as string | undefined) ||
    null;

  /**
   * Ended, not merely ending. `cancelAtPeriodEnd` alone can't tell "ends on X" from
   * "ended on X" — same rule as BillingPage and the worker, see lib/subscription-state.
   * `|| resumeOutcome === "ended"` because Stripe can know the plan is over while our
   * stored end date is still in the future.
   */
  const cancelPeriodEnded =
    subscriptionHasEnded({
      status: readSubscriptionStatus(activeSite),
      cancelAtPeriodEnd: cancelPending,
      currentPeriodEnd: cancelUntil,
    }) || resumeOutcome === "ended";

  /**
   * Show Resume in place of "Current Plan". Owner only — the worker refuses a team Admin
   * with OWNER_ONLY, same gate as cancel. A definite refusal (`resumeOutcome`) drops the
   * button so it can't be retried into the same failure.
   */
  const canResume =
    cancelPending && !cancelPeriodEnded && !lapsed && !isAdminSite && !resumeOutcome;

  // Undo the scheduled cancellation. Same call and the same two definite failures
  // (409 ended / 404 notFound) as the billing page's Resume button.
  async function handleResume() {
    if (resumeLoading) return;
    const subId = billingSummary?.stripeSubscriptionId ?? billingSummary?.subscriptionId ?? null;
    if (!subId) {
      setResumeError("Could not identify your subscription. Please refresh and try again.");
      return;
    }
    setResumeLoading(true);
    setResumeError(null);
    try {
      const res = await resumeSubscription({ stripeSubscriptionId: subId });
      if (res?.success) {
        // Clear the cancellation locally, then re-read so every other view agrees.
        setBillingSummary(prev =>
          prev ? { ...prev, cancelAtPeriodEnd: false, cancel_at_period_end: false } : prev,
        );
        await refresh({ showLoading: false });
        setShowResumeModal(false);
      } else {
        setResumeError(res?.error || "Couldn't resume the subscription.");
        if (res?.ended) {
          // The worker has just reconciled D1 with Stripe — re-read so the grid moves on
          // to the checkout path instead of offering a resume that can never work.
          setResumeOutcome("ended");
          await refresh({ showLoading: false });
          setShowResumeModal(false);
        } else if (res?.notFound) {
          setResumeOutcome("notFound");
          setShowResumeModal(false);
        }
      }
    } catch (e) {
      setResumeError(e instanceof Error ? e.message : "Failed to resume subscription. Please try again.");
    } finally {
      setResumeLoading(false);
    }
  }

  const [paymentProcessing, setPaymentProcessing] = useState(false);

  const [paymentDetails, setPaymentDetails] = useState<Record<string, string>>({});

  // Step 11 — fire thank_you_page_viewed once when the success/confirmation view mounts
  // (covers both the Stripe return and the in-place upgrade receipt).
  const thankYouFiredRef = useRef(false);
  useEffect(() => {
    if (!paymentProcessing || thankYouFiredRef.current) return;
    thankYouFiredRef.current = true;
    analytics.thankYouPageViewed({
      site_id: siteId ? String(siteId) : undefined,
      plan_tier: paymentDetails.plan_id || paymentDetails.plan_type || undefined,
      billing_cycle:
        paymentDetails.interval === "yearly"
          ? "annual"
          : paymentDetails.interval || undefined,
    });
  }, [paymentProcessing, siteId, paymentDetails]);

  // After Stripe redirects back to this page with ?upgraded=1, poll until plan updates then go to dashboard.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("upgraded") !== "1") return;
    // Clean URL so refresh doesn't re-trigger; also clear the stripe-redirect flag.
    window.history.replaceState({}, "", window.location.pathname);
    sessionStorage.removeItem(`cb_stripe_redirect_${siteId}`);
    // Read the target plan (keep in sessionStorage so DashboardSessionProvider polling can use it after redirect).
    const targetPlan = (sessionStorage.getItem(`cb_target_plan_${siteId}`) || "").trim().toLowerCase();
    // Clear session cache so polls fetch fresh plan data from the server.
    try {
      sessionStorage.removeItem("cbSessionCache");
    } catch {
      // ignore
    }
    // Capture and log payment details passed as URL params from the redirect handler
    const details = {
      amount:          params.get("amount")         ?? "",
      currency:        params.get("currency")        ?? "",
      transaction_id:  params.get("transaction_id") ?? "",
      plan_id:         params.get("plan_id")         ?? "",
      plan_type:       params.get("plan_type")       ?? "",
      interval:        params.get("interval")        ?? "",
      invoice_id:      params.get("invoice_id")      ?? "",
      // From the address bar, so untrusted — Stripe invoice links only.
      invoice_url:     safeInvoiceUrl(params.get("invoice_url")) ?? "",
      customer_email:  params.get("email")           ?? "",
      payment_status:  params.get("payment_status")  ?? "",
      date_of_purchase: params.get("date")           ?? "",
    };
    setPaymentDetails(details);
    setPaymentProcessing(true);
    let attempts = 0;
    let t: ReturnType<typeof setTimeout> | null = null;
    const poll = async () => {
      const planNow = String(await refresh({ showLoading: false }) ?? "").toLowerCase();
      attempts += 1;
      if (planNow !== targetPlan && attempts < 20) {
        t = setTimeout(poll, 1500);
      } else {
        // Use router.push so DashboardSessionProvider stays mounted and the updated
        // plan in React state is immediately visible in the header — no cache needed.
        // router.push(`/dashboard/${siteId}`);
      }
    };
    void poll();
    return () => { if (t) clearTimeout(t); };
  }, [refresh, siteId]); // eslint-disable-line react-hooks/exhaustive-deps

  /**
   * The cell for the tier this site is already on. Normally a disabled "Current Plan",
   * but while a cancellation is scheduled and still running the only useful action is to
   * undo it — so it becomes Resume Subscription instead.
   */
  const CurrentPlanButton = () =>
    canResume ? (
      // No max-width here: "Resume Subscription" is wider than "Switch plan", and a
      // capped width wrapped it onto two lines, making this cell taller than every other
      // button in the row. Classes below are kept identical to PlanButton's so the two
      // read as the same control.
      <div>
        <button
          type="button"
          onClick={() => { setResumeError(null); setShowResumeModal(true); }}
          disabled={resumeLoading}
          title={
            cancelUntil
              ? `Cancels ${new Date(String(cancelUntil).replace(" ", "T")).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} — resume to keep it running`
              : "Resume this subscription"
          }
          className="whitespace-nowrap bg-[#007aff] px-6 py-2 rounded-lg text-white text-sm font-medium transition-opacity hover:opacity-85 disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {resumeLoading ? "Resuming…" : "Resume Subscription"}
        </button>
        {cancelUntil && (
          // Muted, not red: this is the state the button acts on, not an error.
          <p className="mt-1.5 text-[11px] text-[#6b7280] whitespace-nowrap">
            Cancels{" "}
            {new Date(String(cancelUntil).replace(" ", "T")).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </p>
        )}
      </div>
    ) : (
      <button
        type="button"
        disabled
        className="bg-gray-400 text-[15px] text-white px-6 py-2 rounded-lg cursor-default  max-w-[200px]"
      >
        Current Plan
      </button>
    );

  const prices = {free: 0, basic: 9, essential: 20, growth: 56 };

  const proceedRef = useRef<HTMLDivElement>(null);
  const [billing, setBilling] = useState<"monthly" | "yearly">("monthly");
  const [selected, setSelected] = useState<Plan>(null);
<<<<<<< HEAD
  // Offer is derived from the selected plan — no code entry, no apply step.
  // Black Friday promo ids exist in LIVE Stripe only; with a test key (this Test app) skip the offer.
  const stripeTestMode = (process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || "").startsWith("pk_test_");
  const offer = !stripeTestMode && selected && selected !== "free" ? BLACK_FRIDAY_OFFERS[selected] : undefined;
  const appliedCoupon: AppliedCoupon | null = offer
    ? {
        promotionCodeId: offer.promotionCodeId,
        code: "BLACK_FRIDAY",
=======
  // The Black Friday offer for the selected plan is applied by default. A promo code the
  // customer validates manually overrides it; clearing that code falls back to the offer.
  const offer = selected && selected !== "free" ? BLACK_FRIDAY_OFFERS[selected] : undefined;
  const defaultCoupon: AppliedCoupon | null = offer
    ? {
        promotionCodeId: offer.promotionCodeId,
        code: offer.code,
>>>>>>> d844b4d56892b8801993be925ef7dbcfc5f1bac4
        name: "Black Friday",
        percentOff: offer.percentOff,
        amountOff: null,
        currency: "usd",
        duration: "repeating",
        durationInMonths: 3,
      }
    : null;
<<<<<<< HEAD
=======
  const [promoInput, setPromoInput] = useState("");
  const [manualCoupon, setManualCoupon] = useState<AppliedCoupon | null>(null);
  // false = no error; true = generic "invalid or expired"; string = specific message to show.
  const [promoError, setPromoError] = useState<boolean | string>(false);
  const [promoLoading, setPromoLoading] = useState(false);
  // Manual promo box is hidden until the customer asks for it; the offer applies by default.
  const [showPromoInput, setShowPromoInput] = useState(false);
  const appliedCoupon: AppliedCoupon | null =
    selected && selected !== "free" ? (manualCoupon ?? defaultCoupon) : null;
  const isDefaultOffer = !manualCoupon;
  // Black Friday price display: struck list price + discounted price + stamp, only while
  // the offer runs and no manual code replaced it. Column order for the stagger.
  const bfActive = isBlackFridayActive();
  const BF_PLAN_INDEX = { free: 0, basic: 1, essential: 2, growth: 3 } as const;
  // A manual Black Friday code only covers certain plans. If the customer picks a plan
  // it does not cover, drop it (back to that plan's automatic offer) and say why.
  useEffect(() => {
    if (!manualCoupon || !selected) return;
    const mismatch = couponPlanMismatch(manualCoupon.code, selected);
    if (mismatch) { setManualCoupon(null); setPromoError(mismatch); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);
>>>>>>> d844b4d56892b8801993be925ef7dbcfc5f1bac4
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [returnedFromStripe, setReturnedFromStripe] = useState(false);
  const [autoCloseCountdown, setAutoCloseCountdown] = useState(5);
  const [mounted, setMounted] = useState(false);


  // useLayoutEffect fires before the browser paints — check sessionStorage here so the
  // correct screen (cancel or upgrade) is shown on the very first paint with no flash.
  useLayoutEffect(() => {
    const key = `cb_stripe_redirect_${siteId}`;
    const params = new URLSearchParams(window.location.search);
    const isSuccess = params.get('upgraded') === '1' || params.get('canceled') === '1';
    const handleReturn = () => {
      setCheckoutLoading(false);
      setReturnedFromStripe(true);
      window.history.pushState(null, '', window.location.href);
    };
    if (sessionStorage.getItem(key) === '1') {
      sessionStorage.removeItem(key);
      // Only show cancel screen if NOT a successful/cancelled Stripe redirect.
      if (!isSuccess) handleReturn();
    }
    setMounted(true);
    function onPageShow(e: PageTransitionEvent) {
      if (e.persisted) {
        setCheckoutLoading(false);
        if (sessionStorage.getItem(key) === '1') {
          sessionStorage.removeItem(key);
          handleReturn();
        }
      }
    }
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, [siteId]);

  // Auto-dismiss "Payment not completed" screen after 5 seconds.
  useEffect(() => {
    if (!returnedFromStripe) return;
    setAutoCloseCountdown(5);
    const interval = setInterval(() => {
      setAutoCloseCountdown((n) => {
        if (n <= 1) {
          clearInterval(interval);
          setReturnedFromStripe(false);
          return 0;
        }
        return n - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [returnedFromStripe]);

  /* NEW WORKFLOW (prorated in-place tier change) — live "due now" fetch, kept for later.
  // When an existing paid customer selects a plan (or flips the interval / applies a coupon),
  // fetch the real prorated amount due now so the Total box reflects their current-plan credit.
  useEffect(() => {
    if (!selected || selected === "free" || currentTier === "free" || !activeOrganizationId) {
      setSelProration(null);
      setSelProrationLoading(false);
      return;
    }
    let cancelled = false;
    setSelProrationLoading(true);
    setSelProration(null);
    (async () => {
      try {
        const p = await previewChangeTier({
          organizationId: activeOrganizationId,
          siteId: siteId || null,
          planId: selected as "basic" | "essential" | "growth",
          interval: billing === "yearly" ? "yearly" : "monthly",
          promotionCodeId: appliedPromo?.promotionCodeId ?? null,
        });
        if (!cancelled) setSelProration({ amountDueCents: p.amountDueCents ?? null, currency: p.currency || "usd", direction: p.direction });
      } catch {
        if (!cancelled) setSelProration(null);
      } finally {
        if (!cancelled) setSelProrationLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [selected, billing, currentTier, activeOrganizationId, siteId, appliedPromo?.promotionCodeId]);
  */

  if (!mounted) return <div className="fixed inset-0 z-[9999] bg-white" />;


  const getPrice = (plan: keyof typeof prices) => {
    const mp = prices[plan];
    return billing === "yearly" ? Math.round(mp * 0.8) : mp;
  };

  const getYearlyText = (plan: keyof typeof prices) => {
    const mp = prices[plan];
    const yearly = Math.round(mp * 12 * 0.8);
    return `$${yearly} billed yearly`;
  };

  const calculateTotal = () => {
    if (!selected) return 0;
    // Start from the SAME per-month figure the plan table shows (getPrice: list price, or the
    // rounded yearly equivalent), times 12 for yearly, then apply the coupon — so the Total box
    // can never disagree with the discounted price in the table (e.g. $7.20, not $7).
    let total = getPrice(selected) * (billing === "yearly" ? 12 : 1);

    if (appliedCoupon) {
      if (appliedCoupon.percentOff != null) {
        total = total * (1 - appliedCoupon.percentOff / 100);
      } else if (appliedCoupon.amountOff != null) {
        total = Math.max(0, total - appliedCoupon.amountOff / 100);
      }
    }

    // Keep cents; whole dollars still print without a decimal part (fmtMoney).
    return Math.round(total * 100) / 100;
  };

<<<<<<< HEAD
  const total = calculateTotal();
  const listTotal = selected && selected !== "free"
    ? Math.round(billing === "yearly" ? prices[selected] * 12 * 0.8 : prices[selected])
=======
  /** "$7.20" / "$16" style — whole dollars without ".00", otherwise two decimals. */
  const fmtMoney = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(2));

  /**
   * Fallback for when the automatic offer does not come through (or the customer has a
   * different code): validate a promo code server-side and let it override the default offer.
   * A rejected code leaves the automatic offer in place.
   */
  const applyPromo = async () => {
    const code = promoInput.trim();
    if (!code) {
      setPromoError(true);
      return;
    }
    setPromoError(false);
    setPromoLoading(true);
    try {
      const res = await fetch(
        `/api/validate-coupon?code=${encodeURIComponent(code)}`,
        { credentials: 'include' },
      );
      const text = await res.text();
      type CouponResponse = {
        valid?: boolean;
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
      let data: CouponResponse | null = null;
      try { data = decodeEnvelope(JSON.parse(text)) as CouponResponse; } catch { data = null; }
      if (!data || !data.valid || !data.promotionCodeId) {
        setPromoError(true);
      } else if (couponPlanMismatch(data.code || code, selected)) {
        // Known Black Friday code on a plan its coupon does not cover — Stripe would
        // reject it at checkout; explain which code fits instead.
        setPromoError(couponPlanMismatch(data.code || code, selected) as string);
      } else {
        setManualCoupon({
          promotionCodeId: data.promotionCodeId,
          code: data.code || code,
          name: data.name || code,
          percentOff: data.percentOff ?? null,
          amountOff: data.amountOff ?? null,
          currency: data.currency || 'usd',
          duration: data.duration || 'once',
          durationInMonths: data.durationInMonths ?? null,
        });
        setPromoError(false);
      }
    } catch {
      setPromoError(true);
    }
    setPromoLoading(false);
  };

  /** Clear the manual code and fall back to the automatic Black Friday offer. */
  const clearPromo = () => {
    setManualCoupon(null);
    setPromoInput('');
    setPromoError(false);
    setShowPromoInput(false);
  };

  const total = calculateTotal();
  // Same base as calculateTotal, before the coupon — the struck-through figure.
  const listTotal = selected && selected !== "free"
    ? getPrice(selected) * (billing === "yearly" ? 12 : 1)
>>>>>>> d844b4d56892b8801993be925ef7dbcfc5f1bac4
    : 0;

  /* NEW WORKFLOW (prorated in-place tier change) — Total-box "due now" derivation, kept for later.
  // Show the prorated "due now" figure (instead of the plan sticker price) once an
  // existing paid customer has selected a plan.
  const showProrated = currentTier !== "free" && !!selected && selected !== "free";
  const proratedStr = selProration?.amountDueCents != null
    ? new Intl.NumberFormat(undefined, { style: "currency", currency: (selProration.currency || "usd").toUpperCase() }).format(selProration.amountDueCents / 100)
    : null;
  */

  async function checkoutWithPlan(plan: "basic" | "essential" | "growth" | "free") {
    if (sessionLoading) {
      alert("Please wait — loading your account.");
      return;
    }
    if (!activeOrganizationId) {
      alert("We could not load your organization. Refresh the page or sign in again.");
      return;
    }
    if (!siteId) {
      alert("Missing site. Open Upgrade from a site in the dashboard.");
      return;
    }
    if (plan === "free") return;

    // Never send a Black Friday code to Stripe for a plan it does not cover: drop the
    // manual code (back to this plan's automatic offer) and say why in the promo box.
    if (manualCoupon) {
      const mismatch = couponPlanMismatch(manualCoupon.code, plan);
      if (mismatch) {
        setManualCoupon(null);
        setPromoError(mismatch);
        return;
      }
    }

    // Existing paid subscription → change tier in place. Opens a confirm dialog that
    // previews the prorated amount, then charges the card already on file (no redirect,
    // no re-entering card details). Downgrades are scheduled for period end.
    if (currentTier !== "free") {
      await openTierConfirm(plan);
      return;
    }

    // No existing subscription → hosted Stripe Checkout to collect the first card.
    setCheckoutLoading(true);
    try {
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const finalUrl = `${origin}/dashboard/${siteId}/upgrade?upgraded=1`;
      const workerBase = process.env.NEXT_PUBLIC_WORKER_URL || "https://manager.consentbit.com";
      const successUrl = `${workerBase}/api/checkout-success-redirect?redirect=${encodeURIComponent(finalUrl)}`;
      const cancelUrl  = origin ? `${origin}/dashboard/${siteId}/upgrade?canceled=1` : undefined;
      const intervalVal = billing === "yearly" ? "yearly" : "monthly";

      const { url } = await createCheckoutSession({
        organizationId: activeOrganizationId,
        planId: plan,
        interval: intervalVal,
        siteId,
        ...(appliedCoupon ? { promotionCodeId: appliedCoupon.promotionCodeId } : {}),
        successUrl,
        cancelUrl,
      });

      sessionStorage.setItem(`cb_stripe_redirect_${siteId}`, '1');
      // Store the target plan so the post-redirect poll can wait for the right plan.
      sessionStorage.setItem(`cb_target_plan_${siteId}`, plan);
      window.location.href = url;
      // Do NOT reset checkoutLoading here — keep overlay visible until browser navigates away.
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Could not start checkout.";
      // A coupon-scope rejection is explained in the promo box; anything else keeps the alert.
      if (isCouponScopeError(msg)) setPromoError(friendlyCouponError(msg, plan, appliedCoupon?.code));
      else alert(msg);
      setCheckoutLoading(false);
    }
  }

  // Existing paid sub, tier upgrade/downgrade → preview the prorated charge, then confirm.
  async function openTierConfirm(plan: "basic" | "essential" | "growth") {
    if (!activeOrganizationId) return;
    setTierTarget(plan);
    setTierPreview(null);
    setTierError(null);
    setShowTierConfirm(true);
    setTierPreviewLoading(true);
    try {
      const p = await previewChangeTier({
        organizationId: activeOrganizationId,
        siteId: siteId || null,
        planId: plan,
        interval: billing === "yearly" ? "yearly" : "monthly",
        ...(appliedCoupon ? { promotionCodeId: appliedCoupon.promotionCodeId } : {}),
      });
      setTierPreview(p);
    } catch (e) {
      setTierError(friendlyCouponError(e instanceof Error ? e.message : "Could not load the charge details.", tierTarget, appliedCoupon?.code));
    } finally {
      setTierPreviewLoading(false);
    }
  }

  // Confirmed → apply the tier change in-place, charging the card on file (no redirect).
  async function confirmTierChange() {
    if (!activeOrganizationId || !tierTarget || changingTier) return;
    // Same plan/code check right before the charge, in case the code changed after preview.
    if (manualCoupon) {
      const mismatch = couponPlanMismatch(manualCoupon.code, tierTarget);
      if (mismatch) {
        setTierError(mismatch);
        return;
      }
    }
    setChangingTier(true);
    setTierError(null);
    try {
      await changeTier({
        organizationId: activeOrganizationId,
        siteId: siteId || null,
        planId: tierTarget,
        interval: billing === "yearly" ? "yearly" : "monthly",
        ...(appliedCoupon ? { promotionCodeId: appliedCoupon.promotionCodeId } : {}),
      });
      await refresh({ showLoading: false });
      setShowTierConfirm(false);
      setChangingTier(false);
      router.push(`/dashboard/${siteId}?upgraded=1`);
    } catch (e) {
      setTierError(friendlyCouponError(e instanceof Error ? e.message : "Could not change your plan. Please try again.", tierTarget, appliedCoupon?.code));
      setChangingTier(false);
    }
  }

  const PlanHeader = ({
    name,
    plan,
    recommended,
  }: {
    name: string;
    plan?: keyof typeof prices;
    recommended?: boolean;
  }) => (
    <div
      className={`p-6 pt-8 ${
        recommended
          ? "bg-[#f0fff1] border border-[rgba(164,191,166,0.3)] rounded-t-[20px] relative"
          : ""
      }`}
    >
      {recommended && (
        <div className={`absolute -top-3 left-4 ${bfStyles.rtag}`}>Recommended</div>
      )}

      <h3 className={bfStyles.pn}>{name}</h3>

      {plan && (() => {
        // Black Friday: list price struck through, discounted price counts in, "% OFF" stamp.
        const percentOff = bfActive && isDefaultOffer && plan !== "free" ? BLACK_FRIDAY_OFFERS[plan].percentOff : 0;
        return (
          <>
            <PlanPrice base={getPrice(plan)} percentOff={percentOff} index={BF_PLAN_INDEX[plan]} animKey={billing} />
            {/* The yearly total is the undiscounted list total, so it only shows when no
                discount is displayed (it would contradict the struck price otherwise). */}
            {billing === "yearly" && percentOff === 0 && (
              <div className="text-xs text-[#848199] -mt-4 mb-2">
                {getYearlyText(plan)}
              </div>
            )}
          </>
        );
      })()}
    </div>
  );

  const PlanButton = ({
    plan,
    recommended,
  }: {
    plan: keyof typeof prices;
    recommended?: boolean;
  }) => {
    const isSelected = selected === plan;

    // Basic has no team feature: a team Admin can't move the site there (it would
    // suspend them and the rest of the team). The server refuses it too.
    if (isAdminSite && plan === "basic") {
      return (
        <button
          type="button"
          disabled
          title="Only the account owner can move a site to Basic. Team members lose access on this plan."
          className="px-6 py-2 rounded-lg bg-gray-300 text-[#4b5563] text-sm font-medium cursor-not-allowed"
        >
          Owner only
        </button>
      );
    }

    return (
      <button
        type="button"
        disabled={checkoutLoading}
        onClick={() => {
          setSelected(plan);
          // Step 8 — plan card selected in the pricing menu.
          analytics.planSelected(
            plan,
            billing === "yearly" ? "annual" : "monthly",
            getPrice(plan),
            siteId ? String(siteId) : undefined
          );
          setTimeout(() => {
            proceedRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 50);
        }}
        className={`whitespace-nowrap px-6 py-2 rounded-lg text-white text-sm font-medium transition-opacity hover:opacity-85 disabled:opacity-60 disabled:cursor-not-allowed
        ${
          isSelected
            ? "bg-green-500"
            : recommended
            ? "bg-green-500"
            : "bg-[#007aff]"
        }`}
      >
        {/* A lapsed site is starting a NEW subscription, not switching an existing one —
            and it genuinely gets the 14-day trial again: isSiteTrialIneligible returns
            false unless TRIAL_RESTRICT_RETURNING_SITES is "on", which it is not in either
            environment (decided 2026-09-18). So the label is a promise checkout keeps.
            If that var is ever switched on, this text must change with it. */}
        {isSelected ? "Selected" : lapsed ? "14 days free trial" : "Switch plan"}
      </button>
    );
  };

  // Same tier, different interval → open a confirm dialog showing the prorated balance first.
  async function openSwitchConfirm(target: "monthly" | "yearly") {
    if (!activeOrganizationId) return;
    setSwitchTarget(target);
    setPreview(null);
    setSwitchError(null);
    setShowSwitchConfirm(true);
    setPreviewLoading(true);
    try {
      const p = await previewSwitchInterval(activeOrganizationId, target, siteId || null);
      setPreview(p);
    } catch (e) {
      setSwitchError(e instanceof Error ? e.message : "Could not load the charge details.");
    } finally {
      setPreviewLoading(false);
    }
  }

  // Confirmed → charge the card on file in-place (no checkout redirect).
  async function confirmSwitch() {
    if (!activeOrganizationId || !switchTarget || switching) return;
    setSwitching(true);
    setSwitchError(null);
    try {
      // Admins can only switch their own site's subscription, so name it.
      await switchBillingInterval(activeOrganizationId, switchTarget, isAdminSite ? siteId || null : undefined);
      setCurrentInterval(switchTarget);
      await refresh({ showLoading: false });
      setShowSwitchConfirm(false);
      router.push(`/dashboard/${siteId}?upgraded=1`);
    } catch (e) {
      setSwitchError(e instanceof Error ? e.message : "Could not switch billing periods. Please try again.");
      setSwitching(false);
    }
  }

  // Shown when the user is already on this tier but the grid is toggled to the other interval.
  const SwitchIntervalButton = ({ target }: { target: "monthly" | "yearly" }) => (
    <button
      type="button"
      disabled={switching || previewLoading}
      onClick={() => openSwitchConfirm(target)}
      className="bg-[#007aff] text-white text-[15px] font-medium px-6 py-2 rounded-lg transition-opacity hover:opacity-85 disabled:opacity-60 disabled:cursor-not-allowed max-w-[200px]"
    >
      {target === "yearly" ? "Upgrade to Yearly" : "Switch to Monthly"}
    </button>
  );

function redirectToDashboard() {
  router.push(`/dashboard/${siteId}?upgraded=1`);
}
  if (returnedFromStripe) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-white gap-3">
        <div className="w-14 h-14 rounded-full bg-[#FEF2F2] flex items-center justify-center mb-2">
          <svg className="w-7 h-7 text-[#EF4444]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </div>
        <p className="text-[18px] font-semibold text-[#111827]">Payment not completed</p>
        <p className="text-sm text-[#6b7280]">You returned without completing the payment.</p>
        <p className="text-xs text-[#9CA3AF]">Returning to upgrade page in {autoCloseCountdown}s…</p>
        <button
          type="button"
          onClick={() => setReturnedFromStripe(false)}
          className="mt-3 px-6 py-2.5 rounded-lg bg-[#007aff] text-white text-sm font-medium hover:bg-[#0066d6] transition-colors"
        >
          Cancel Payment
        </button>
      </div>
    );
  }

  if (checkoutLoading) {
    return (
      <LoadingScreen/>
    );
  }

  if (paymentProcessing) {
    const fmt = (v: string) => v || "—";
    const planLabel = paymentDetails.plan_id
      ? paymentDetails.plan_id.charAt(0).toUpperCase() + paymentDetails.plan_id.slice(1)
      : paymentDetails.plan_type || "—";
    const amountLabel = paymentDetails.amount
      ? `${paymentDetails.currency || "USD"} $${paymentDetails.amount}`
      : "—";
    const dateLabel = paymentDetails.date_of_purchase
      ? new Date(paymentDetails.date_of_purchase).toLocaleString()
      : "—";

    // return (
    //   <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#E6F1FD] gap-6 px-4">
    //     <MailSuccessAnimation />
    //     <div className="text-center">
    //       <p className="text-[18px] font-semibold text-[#111827]">Payment processed!</p>
    //       <p className="text-sm text-[#6b7280] mt-1">Updating your plan — redirecting to dashboard shortly…</p>
    //     </div>
    //     {paymentDetails.amount && (
    //       <div className="bg-white rounded-2xl shadow-sm border border-[#e5e7eb] w-full max-w-sm px-6 py-5 flex flex-col gap-3 text-sm">
    //         <Row label="Plan"           value={planLabel} />
    //         <Row label="Amount"         value={amountLabel} />
    //         <Row label="Billing"        value={fmt(paymentDetails.interval)} />
    //         <Row label="Status"         value={fmt(paymentDetails.payment_status)} />
    //         <Row label="Transaction ID" value={fmt(paymentDetails.transaction_id)} mono />
    //         {paymentDetails.invoice_id && (
    //           <Row label="Invoice ID"   value={paymentDetails.invoice_id} mono />
    //         )}
    //         <Row label="Email"          value={fmt(paymentDetails.customer_email)} />
    //         <Row label="Date"           value={dateLabel} />
    //         {paymentDetails.invoice_url && (
    //           <a
    //             href={paymentDetails.invoice_url}
    //             target="_blank"
    //             rel="noopener noreferrer"
    //             className="mt-1 text-center text-[#007aff] text-xs font-medium hover:underline"
    //           >
    //             View Invoice ↗
    //           </a>
    //         )}
    //       </div>
    //     )}
    //   </div>
    // );
 return <PaymentDone details={paymentDetails} OnClick={redirectToDashboard}/>
 
  }

  return (
    <div className="flex justify-center w-full border-t border-[#000000]/10">
      {/* Resume confirm dialog — undo a scheduled cancellation on the same subscription */}
      {showResumeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => { if (!resumeLoading) setShowResumeModal(false); }}
          />
          <div className="relative z-10 w-[420px] bg-white rounded-[18px] shadow-xl p-7 mx-4">
            <div className="flex justify-center mb-4">
              <div className="w-14 h-14 rounded-full bg-[#ecfdf5] flex items-center justify-center">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
                  <path d="M20 12a8 8 0 1 1-2.34-5.66" stroke="#16a34a" strokeWidth="2" strokeLinecap="round" />
                  <path d="M20 4v4h-4" stroke="#16a34a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
            </div>
            <h3 className="text-[18px] font-bold text-black text-center mb-2">Resume Subscription?</h3>

            <div className="text-[13px] text-[#6b7280] text-center leading-relaxed mb-5">
              {cancelUntil
                ? `Your plan is set to end on ${new Date(String(cancelUntil).replace(" ", "T")).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}. Resuming keeps it running on the same billing date and the same card — nothing is charged now.`
                : "Resuming keeps your plan running on the same billing date and the same card — nothing is charged now."}
            </div>

            {resumeError && (
              <div className="mb-4 rounded-[8px] bg-[#fef2f2] border border-[#fecaca] px-3 py-2.5 text-[12px] text-[#dc2626] text-center">
                {resumeError}
              </div>
            )}

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => { if (!resumeLoading) { setShowResumeModal(false); setResumeError(null); } }}
                disabled={resumeLoading}
                className="flex-1 h-[42px] rounded-[10px] border border-[#e5e7eb] bg-white text-[14px] font-medium text-[#374151] hover:bg-[#f9fafb] disabled:opacity-50 transition-colors"
              >
                Keep Cancelling
              </button>
              <button
                type="button"
                onClick={handleResume}
                disabled={resumeLoading}
                className="flex-1 h-[42px] rounded-[10px] bg-[#16a34a] text-white text-[14px] font-semibold hover:opacity-90 disabled:opacity-60 transition-opacity flex items-center justify-center gap-2"
              >
                {resumeLoading ? (
                  <>
                    <div className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                    Resuming...
                  </>
                ) : (
                  "Yes, Resume"
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Switch-interval confirm dialog */}
      {showSwitchConfirm && switchTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => { if (!switching) setShowSwitchConfirm(false); }}
          />
          <div className="relative z-10 w-[420px] bg-white rounded-[18px] shadow-xl p-7 mx-4">
            <div className="flex justify-center mb-4">
              <div className="w-14 h-14 rounded-full bg-[#eff6ff] flex items-center justify-center">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
                  <path d="M12 2v10M12 17h.01" stroke="#007AFF" strokeWidth="2.5" strokeLinecap="round"/>
                  <circle cx="12" cy="12" r="10" stroke="#007AFF" strokeWidth="2"/>
                </svg>
              </div>
            </div>
            <h3 className="text-[18px] font-bold text-black text-center mb-2">
              Switch to {switchTarget === "yearly" ? "Yearly" : "Monthly"} Billing?
            </h3>

            <div className="text-[13px] text-[#6b7280] text-center leading-relaxed mb-5 min-h-[40px]">
              {previewLoading ? (
                "Calculating your balance..."
              ) : preview ? (
                (() => {
                  const fmt = (cents: number) =>
                    new Intl.NumberFormat(undefined, { style: "currency", currency: (preview.currency || "usd").toUpperCase() })
                      .format(cents / 100);
                  const amount = preview.amountDueCents ?? 0;
                  const per = switchTarget === "yearly" ? "year" : "month";
                  if (preview.isTrialing) {
                    const when = preview.trialEnd ? new Date(preview.trialEnd).toLocaleDateString() : "your trial ends";
                    return `You're on a free trial, so nothing will be charged now. When your trial ends (${when}), you'll be billed ${fmt(amount)}/${per}.`;
                  }
                  if (amount <= 0) {
                    return `No payment is due now. Any unused balance will be credited toward future invoices. Your plan will renew ${per === "year" ? "yearly" : "monthly"}.`;
                  }
                  return `You'll be charged ${fmt(amount)} now, the prorated balance for switching to the card on file. Your plan will then renew ${per === "year" ? "yearly" : "monthly"}.`;
                })()
              ) : switchTarget === "yearly" ? (
                "You'll be charged for a full year at a 20% discount. The difference will be prorated from your current billing cycle."
              ) : (
                "You'll be switched to monthly billing. Unused yearly credit will be prorated on your next invoice."
              )}
            </div>

            {switchError && (
              <div className="mb-4 rounded-[8px] bg-[#fef2f2] border border-[#fecaca] px-3 py-2.5 text-[12px] text-[#dc2626] text-center">
                {switchError}
              </div>
            )}

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => { if (!switching) { setShowSwitchConfirm(false); setSwitchError(null); } }}
                disabled={switching}
                className="flex-1 h-[42px] rounded-[10px] border border-[#e5e7eb] bg-white text-[14px] font-medium text-[#374151] hover:bg-[#f9fafb] disabled:opacity-50 transition-colors"
              >
                Keep Current
              </button>
              <button
                type="button"
                onClick={confirmSwitch}
                disabled={switching || previewLoading}
                className="flex-1 h-[42px] rounded-[10px] bg-[#007AFF] text-white text-[14px] font-semibold hover:bg-blue-700 disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
              >
                {switching ? (
                  <>
                    <div className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                    Switching...
                  </>
                ) : (
                  `Switch to ${switchTarget === "yearly" ? "Yearly" : "Monthly"}`
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tier-change confirm dialog — prorated upgrade/downgrade on the card on file */}
      {showTierConfirm && tierTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => { if (!changingTier) setShowTierConfirm(false); }}
          />
          <div className="relative z-10 w-[420px] bg-white rounded-[18px] shadow-xl p-7 mx-4">
            <div className="flex justify-center mb-4">
              <div className="w-14 h-14 rounded-full bg-[#eff6ff] flex items-center justify-center">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
                  <path d="M12 2v10M12 17h.01" stroke="#007AFF" strokeWidth="2.5" strokeLinecap="round"/>
                  <circle cx="12" cy="12" r="10" stroke="#007AFF" strokeWidth="2"/>
                </svg>
              </div>
            </div>
            <h3 className="text-[18px] font-bold text-black text-center mb-2">
              {tierPreview?.direction === "downgrade" ? "Change to" : "Upgrade to"}{" "}
              {tierTarget.charAt(0).toUpperCase() + tierTarget.slice(1)}?
            </h3>

            <div className="text-[13px] text-[#6b7280] text-center leading-relaxed mb-5 min-h-[40px]">
              {tierPreviewLoading ? (
                "Calculating your balance..."
              ) : tierPreview ? (
                (() => {
                  const fmt = (cents: number) =>
                    new Intl.NumberFormat(undefined, { style: "currency", currency: (tierPreview.currency || "usd").toUpperCase() })
                      .format(cents / 100);
                  const amount = tierPreview.amountDueCents ?? 0;
                  const planName = tierTarget.charAt(0).toUpperCase() + tierTarget.slice(1);
                  if (tierPreview.isTrialing) {
                    const when = tierPreview.trialEnd ? new Date(tierPreview.trialEnd).toLocaleDateString() : "your trial ends";
                    return `You're on a free trial, so nothing is charged now. Your plan changes to ${planName} immediately, and when your trial ends (${when}) you'll be billed ${fmt(amount)}.`;
                  }
                  if (tierPreview.direction === "downgrade") {
                    const when = tierPreview.effectiveAt ? new Date(tierPreview.effectiveAt).toLocaleDateString() : "the end of your billing period";
                    return `No payment is due now. You'll keep your current features until ${when}, when your plan changes to ${planName}.`;
                  }
                  if (amount <= 0) {
                    return `No payment is due now. Any unused balance will be credited toward future invoices. Your plan changes to ${planName} immediately.`;
                  }
                  return `You'll be charged ${fmt(amount)} now — the prorated difference — to the card already on file. Your plan changes to ${planName} immediately.`;
                })()
              ) : (
                "Review the prorated amount for this change."
              )}
            </div>

            {tierError && (
              <div className="mb-4 rounded-[8px] bg-[#fef2f2] border border-[#fecaca] px-3 py-2.5 text-[12px] text-[#dc2626] text-center">
                {tierError}
              </div>
            )}

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => { if (!changingTier) { setShowTierConfirm(false); setTierError(null); } }}
                disabled={changingTier}
                className="flex-1 h-[42px] rounded-[10px] border border-[#e5e7eb] bg-white text-[14px] font-medium text-[#374151] hover:bg-[#f9fafb] disabled:opacity-50 transition-colors"
              >
                Keep Current
              </button>
              <button
                type="button"
                onClick={confirmTierChange}
                disabled={changingTier || tierPreviewLoading}
                className="flex-1 h-[42px] rounded-[10px] bg-[#007AFF] text-white text-[14px] font-semibold hover:bg-blue-700 disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
              >
                {changingTier ? (
                  <>
                    <div className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                    Processing...
                  </>
                ) : tierPreview?.direction === "downgrade" ? (
                  "Confirm Change"
                ) : (
                  "Confirm & Pay"
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-[1292px] w-full bg-white  overflow-hidden">

        {/* LAPSED NOTICE — shown ONLY while the plan is still running out
            (`planActiveUntil`), i.e. a scheduled cancellation with time left: "stays active
            until <date>" is information the customer acts on.
            Once the plan has actually ended the notice is suppressed: the grid already says
            it by showing no current plan and offering every tier, so the banner only
            restated it in alarming language. */}
        {lapsed && planActiveUntil && (
          <div className="mx-9 mt-6 rounded-[14px] border border-[#f59e0b]/30 bg-[#fffbeb] px-5 py-4">
            <div className="text-[15px] font-semibold text-[#92400e]">
              {(() => {
                const planName = previousTier !== "free"
                  ? `Your ${previousTier.charAt(0).toUpperCase() + previousTier.slice(1)} plan`
                  : "Your subscription";
                // Cancelled but still inside the paid period: it hasn't ended yet, and the
                // banner keeps serving until this date — don't tell the customer otherwise.
                return planActiveUntil
                  ? `${planName} was cancelled and stays active until ${planActiveUntil.toLocaleDateString()}`
                  : `${planName} has ended`;
              })()}
            </div>
            <div className="mt-1 text-[13px] leading-relaxed text-[#92400e]/80">
              {planActiveUntil
                ? "Your cookie banner keeps working until then. To continue after that date, choose a plan below. "
                : lapsedStatus === "unpaid"
                  ? "We couldn't collect payment, so the subscription was closed. "
                  : "This subscription was closed and can't be restarted. "}
              {planActiveUntil
                ? "Your settings and installed script carry over, so there's nothing to re-install."
                : "Choose a plan below to reactivate — your cookie banner, settings and installed script stay exactly as they are, so there's nothing to re-install on your site."}
            </div>
          </div>
        )}

<<<<<<< HEAD
        {/* FREE-SLOT NOTICE — the plan has ENDED and the site did NOT move to the Free plan,
            because another site on this account already uses the one Free site included.
            The worker says which one (`freeBlockedBy`, dashboard-init). A site that WAS
            moved arrives as plain Free (no subscription status), so nothing shows here. */}
        {lapsed && !planActiveUntil && (() => {
          const blockedBy = (activeSite as { freeBlockedBy?: { domain?: string | null; name?: string | null } | null } | null)?.freeBlockedBy;
          if (!blockedBy) return null;
          const who = blockedBy.domain || blockedBy.name || "another site on your account";
          return (
            <div className="mx-9 mt-6 rounded-[14px] border border-[#f59e0b]/30 bg-[#fffbeb] px-5 py-4">
              <div className="text-[15px] font-semibold text-[#92400e]">
                This site stayed inactive after its plan ended
              </div>
              <div className="mt-1 text-[13px] leading-relaxed text-[#92400e]/80">
                {`${who} already uses the one Free site included with your account, so this site could not move to the Free plan. `}
                Choose a plan below to turn the banner back on — your settings and installed script are kept, so there&apos;s nothing to re-install.
              </div>
            </div>
          );
        })()}

=======
>>>>>>> d844b4d56892b8801993be925ef7dbcfc5f1bac4
        {/* A resume that failed for good takes its button away with it, so the reason has
            to live here instead — otherwise the grid silently goes back to "Current Plan". */}
        {resumeError && !showResumeModal && (
          <div className="mx-9 mt-6 rounded-[14px] border border-[#fecaca] bg-[#fef2f2] px-5 py-4 text-[13px] leading-relaxed text-[#dc2626]">
            {resumeError}
            {resumeOutcome === "notFound" && " Please contact support so we can look it up for you."}
          </div>
        )}

<<<<<<< HEAD
        {/* HEADER */}
        <div className="flex gap-8 items-center  px-9 py-3.5 pt-7 mt-2 ">
=======
        {/* HEADER — Black Friday pricing design: title, offer pill with countdown, then the
            box header with the MONTHLY / YEARLY toggle and the trial pill. */}
        <div className="px-9 pt-7 mt-2 flex flex-col gap-5">
>>>>>>> d844b4d56892b8801993be925ef7dbcfc5f1bac4
          <div className="text-xl font-semibold ">
            Chose your Payment Plan
          </div>
          <div className="flex justify-center">
            <BlackFridayPromoPill />
          </div>
        </div>
        <div className="mx-6 mt-5 flex flex-wrap items-center justify-between gap-4 rounded-[24px] bg-[#E8F3FF] py-[14px] pr-[22px] pl-[30px]">
          <BillingToggle value={billing} onChange={setBilling} />
          <TrialPill />
        </div>

        {/* PLANS GRID */}
        <div className="overflow-x-auto pb-2">
        <div className="grid grid-cols-[160px_repeat(4,minmax(0,1fr))] mt-5 px-6 min-w-[1244px]">

          <div></div>

          <PlanHeader name="Free" plan="free" />

          <PlanHeader name="Basic" plan="basic" />

          <PlanHeader name="Essential" plan="essential" recommended />

          <PlanHeader name="Growth" plan="growth" />

          {/* ROW */}
          <Feature label="No of Domains" values={["01", "01", "01", "01"]} />

          <Feature
            label="No of Scans"
            values={[
              "100 scans",
              "750 scans",
              "5000 scans",
              "10000 scans",
            ]}
          />

          <Feature
            label="No of Page Views"
            values={[
              "7500",
              "100,000 pageviews/m",
              "500,000 pageviews/m ",
              "2 Million pageviews/m ",
            ]}
          />

          <Feature
            label="IAB / TCF"
            values={["NIL", "NIL", "Yes", "Yes"]}
          />

          <Feature
            label="Compliance"
            values={[
              "GDPR/CCPA",
              "GDPR/CCPA",
              "GDPR+CCPA",
              "GDPR+CCPA",
            ]}
          />

          {/* BUTTONS — "Current Plan" matches resolvePlanTierForSiteContext for this site (same as header). */}
          <div className="p-4 border-t border-[#000000]/10"></div>

          <div className="p-4 border-t border-[#000000]/10">
            {/* `!lapsed`: a site whose subscription ended is routed as "free" so checkout
                runs, but it is NOT on the Free plan — marking this column "Current Plan"
                told a customer whose Growth plan had just ended that Free was what they
                had. When the plan is gone, no column is current; every paid tier offers
                Switch plan, which is the action they need. */}
            {currentTier === "free" && !lapsed ? (
              <CurrentPlanButton />
            ) : null}
          </div>

          <div className="p-4 border-t border-[#000000]/10">
            {currentTier === "basic" ? (
              !canResume && currentInterval && currentInterval !== billing ? (
                <SwitchIntervalButton target={billing} />
              ) : (
                <CurrentPlanButton />
              )
            ) : (
              <PlanButton plan="basic" />
            )}
          </div>

          <div className="p-4 px-8 pb-8 bg-[#f0fff1] border-x border-[rgba(164,191,166,0.3)] border-b rounded-b-[20px] border-t border-t-[#000000]/10">
            {currentTier === "essential" ? (
              !canResume && currentInterval && currentInterval !== billing ? (
                <SwitchIntervalButton target={billing} />
              ) : (
                <CurrentPlanButton />
              )
            ) : (
              <PlanButton plan="essential" recommended />
            )}
          </div>

          <div className="p-4 border-t border-[#000000]/10">
            {currentTier === "growth" ? (
              !canResume && currentInterval && currentInterval !== billing ? (
                <SwitchIntervalButton target={billing} />
              ) : (
                <CurrentPlanButton />
              )
            ) : (
              <PlanButton plan="growth" />
            )}
          </div>

        </div>
</div>
        {/* BOTTOM */}
        <div className="grid grid-cols-[430px_1fr] gap-4 p-6 pt-15.5">

<<<<<<< HEAD
          {/* OFFER — applied automatically from the selected plan. No code entry. */}
          <div className={` rounded-[15px] p-7 relative border-white ${!selected ? 'opacity-50' : ''}`}>
<img src="/images/smallbox.png" alt="offer" className="absolute inset-0 w-full h-full  rounded-[15px] pointer-events-none" />
            <div className="relative z-10 text-lg font-semibold mb-1">Black Friday offer</div>
=======
          {/* OFFER / PROMO — the Black Friday offer is applied automatically from the selected
              plan and its code is shown; a manual promo input is available as a fallback and a
              manually applied code overrides the offer. */}
          <div className={` rounded-[15px] p-7 relative border-white ${!selected ? 'opacity-50' : ''}`}>
<img src="/images/smallbox.png" alt="offer" className="absolute inset-0 w-full h-full  rounded-[15px] pointer-events-none" />
            <div className="relative z-10 text-lg font-semibold mb-1">{isDefaultOffer ? "Black Friday offer" : "Promo code"}</div>
>>>>>>> d844b4d56892b8801993be925ef7dbcfc5f1bac4
            {!selected && (
              <p className="relative z-10 text-xs text-[#6b7280] mb-3">Select a plan to see your offer.</p>
            )}

<<<<<<< HEAD
            {appliedCoupon && (
              <div className="relative z-10 mt-3 text-[17px] font-medium text-[#15803d]">
                Black Friday {appliedCoupon.percentOff}% offer applied
              </div>
            )}

            {appliedCoupon && (
              <div className="relative z-10 mt-2 text-sm text-[#374151]">
                <span className="line-through text-[#9ca3af] mr-2">${listTotal}</span>
                <span className="font-semibold">${total}</span>
                {" "}{billing === "yearly" ? "billed yearly" : "billed monthly"} for your first 3 months
=======
            {appliedCoupon && isDefaultOffer && (
              <>
                <div className="relative z-10 mt-3 text-[17px] font-medium text-[#15803d]">
                  Black Friday {appliedCoupon.percentOff}% offer applied
                </div>
                <div className="relative z-10 mt-1 text-sm text-[#374151]">
                  Coupon code <span className="font-mono font-semibold">{appliedCoupon.code}</span>
                </div>
                <div className="relative z-10 mt-2 text-sm text-[#374151]">
                  <span className="line-through text-[#9ca3af] mr-2">${fmtMoney(listTotal)}</span>
                  <span className="font-semibold">${fmtMoney(total)}</span>
                  {" "}{billing === "yearly" ? "billed yearly" : "billed monthly"} for your first 3 months
                </div>
              </>
            )}

            {appliedCoupon && !isDefaultOffer && (
              <div className="relative z-10 mt-3 text-[17px] font-medium text-[#15803d]">
                {appliedCoupon.code} applied. You pay ${fmtMoney(total)}
                {(() => {
                  const scope = BLACK_FRIDAY_CODE_PLANS[appliedCoupon.code.toUpperCase()];
                  if (!scope) return null;
                  const names = scope.map((id) => id.charAt(0).toUpperCase() + id.slice(1));
                  return <div className="mt-1 text-sm font-normal text-[#374151]">Valid for {names.join(" and ")} only.</div>;
                })()}
              </div>
            )}

            {selected && isDefaultOffer && !showPromoInput && (
              <button
                type="button"
                onClick={() => setShowPromoInput(true)}
                className="relative z-10 mt-3 text-sm font-medium text-[#007aff] underline underline-offset-2"
              >
                Have a coupon code?
              </button>
            )}

            {selected && (showPromoInput || !isDefaultOffer) && (
              <div className="relative z-10 mt-3 flex border border-[#E5E5E5] bg-white pr-1.5 items-center rounded-lg">
                <input
                  value={promoInput}
                  onChange={(e) => { setPromoInput(e.target.value.toUpperCase()); setPromoError(false); }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void applyPromo();
                    }
                  }}
                  disabled={!selected || promoLoading || !isDefaultOffer}
                  className="flex-1 min-w-0 px-4 py-3 outline-none disabled:cursor-not-allowed bg-white rounded-lg"
                  placeholder="Enter promo code"
                  autoComplete="off"
                  spellCheck={false}
                />

                {(promoInput || !isDefaultOffer) && (
                  <button
                    type="button"
                    onClick={clearPromo}
                    aria-label="Remove promo code"
                    title="Remove promo code"
                    className="shrink-0 px-1 text-gray-400 hover:text-gray-600 text-lg leading-none"
                  >
                    ×
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => void applyPromo()}
                  disabled={!selected || !promoInput.trim() || promoLoading || !isDefaultOffer}
                  className="shrink-0 bg-[#007aff] rounded-[5px] text-white px-4 py-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <svg className="inline mr-1" width="15" height="10" viewBox="0 0 15 10" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M1 4.76471L5.15732 8.67748C5.34984 8.85868 5.65016 8.85868 5.84268 8.67748L14 1" stroke="white" strokeWidth="2" strokeLinecap="round"/>
                  </svg>
                  {promoLoading ? 'Checking…' : !isDefaultOffer ? 'Applied' : 'Apply'}
                </button>
              </div>
            )}

            {selected && isDefaultOffer && showPromoInput && (
              <button
                type="button"
                onClick={clearPromo}
                className="relative z-10 mt-2 text-xs text-[#6b7280] underline underline-offset-2"
              >
                Cancel
              </button>
            )}

            {promoError && isDefaultOffer && (
              <div className="relative z-10 mt-3 flex items-center gap-1.5 text-sm text-[#ef4444]">
                <svg width="15" height="15" viewBox="0 0 15 15" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <circle cx="7.5" cy="7.5" r="6.5" stroke="#ef4444" strokeWidth="1.5"/>
                  <path d="M7.5 4.5V8" stroke="#ef4444" strokeWidth="1.5" strokeLinecap="round"/>
                  <circle cx="7.5" cy="10.5" r="0.75" fill="#ef4444"/>
                </svg>
                {typeof promoError === "string" ? promoError : "Invalid or expired promo code."}
>>>>>>> d844b4d56892b8801993be925ef7dbcfc5f1bac4
              </div>
            )}

          </div>

          {/* TOTAL */}
          <div  ref={proceedRef} className=" relative rounded-[15px] p-7  border-white">
<img src="/images/bigbox.png" alt="promo" className="absolute z-[10] inset-0 w-full h-full  rounded-[15px] pointer-events-none" />

            <div className="flex justify-between items-start relative z-10">

              <div>

                {/* OLD WORKFLOW — plain plan-price total (no proration calculation).
                    The NEW WORKFLOW showed a live "Due now (prorated)" figure here; see the
                    commented showProrated/proratedStr/selProration code above to re-enable. */}
                <div className="text-gray-500">Total</div>

                <div className="text-[40px] text-[#007aff] font-semibold tracking-[-2px]">
                  ${fmtMoney(total)}
                </div>

                <div>
                  {billing === "yearly"
                    ? "(Billed annually)"
                    : "(Billed monthly)"}
                </div>

              </div>

              <button
                type="button"
                disabled={checkoutLoading || !selected}
                onClick={() => {
                  if (!selected) {
                    alert("Select Basic, Essential, or Growth first.");
                    return;
                  }
                  void checkoutWithPlan(selected);
                }}
                className="bg-[#2ec04f]  border-2 border-white outline-1 outline-[#2ec04f] text-white px-6 py-3 rounded-lg disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {checkoutLoading ? "Redirecting…" : "Proceed to pay"}
              </button>

            </div>

          </div>

        </div>

      </div>
    </div>
  );
}
function Feature({
  label,
  values,
}: {
  label: string;
  values: string[];
}) {
  return (
    <>
      <div className="p- py-5.5 border-t border-[#000000]/10 text-[17px] flex items-center ">
        {label}
      </div>

      {values.map((v, i) => (
        <div
          key={i}
          className={`p-4 border-t flex flex-col justify-center border-[#000000]/10  text-[17px] font-bold text-[#5243c2] ${
            i === 2
              ? "bg-[#F0FFF1] border-l border-r border-[#A4BFA64D] px-8"
              : "text-[#5243c2] "
          }
          
          `}
        >
         <p><span className={`${v==="NIL" ? "text-[#8E8E8E]" : ""}  ${(i===0 || i===1) && label==="Compliance" ? "text-[#8E8E8E]" : ""}`}>{v}</span></p> 
        </div>
      ))}
    </>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex justify-between items-start gap-4">
      <span className="text-[#6b7280] shrink-0">{label}</span>
      <span className={`text-[#111827] text-right break-all ${mono ? "font-mono text-xs" : "font-medium"}`}>
        {value}
      </span>
    </div>
  );
}

/* NEW WORKFLOW (prorated in-place tier change) — card-entry step, kept for later.
// Card-entry step for a prorated upgrade (option 3): collects a new card via Stripe Elements,
// charges the prorated amount to it, and handles 3D Secure — mirrors app/checkout/page.tsx.
function TierCardForm({
  amountLabel,
  organizationId,
  siteId,
  planId,
  interval,
  promotionCodeId,
  onSuccess,
  onBack,
}: {
  amountLabel: string;
  organizationId: string;
  siteId: string | null;
  planId: "basic" | "essential" | "growth";
  interval: "monthly" | "yearly";
  promotionCodeId: string | null;
  onSuccess: (result: ChangeTierResult) => void | Promise<void>;
  onBack: () => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState("");

  async function submit(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!stripe || !elements) { setErr("Payment not ready. Please wait a moment and try again."); return; }
    const cardEl = elements.getElement(CardNumberElement);
    if (!cardEl) { setErr("Enter your card details."); return; }
    setErr("");
    setSubmitting(true);
    try {
      const { paymentMethod, error: pmErr } = await stripe.createPaymentMethod({
        type: "card",
        card: cardEl,
        billing_details: { name: name.trim() || undefined },
      });
      if (pmErr || !paymentMethod) { setErr(pmErr?.message || "Card error. Please check your details."); setSubmitting(false); return; }

      const result = await changeTier({
        organizationId,
        siteId,
        planId,
        interval,
        promotionCodeId,
        paymentMethodId: paymentMethod.id,
      });

      // 3D Secure required → complete it, then success.
      if (result.requiresAction && result.clientSecret) {
        const { error: confErr } = await stripe.confirmCardPayment(result.clientSecret);
        if (confErr) { setErr(confErr.message || "Card authentication failed. Please try another card."); setSubmitting(false); return; }
      }

      await onSuccess(result);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Payment failed. Please try again.");
      setSubmitting(false);
    }
  }

  const fieldCls = "rounded-lg border border-gray-300 px-3 py-2.5 transition focus-within:border-[#007AFF] focus-within:ring-2 focus-within:ring-[#007AFF]/20";

  return (
    <form onSubmit={submit} className="space-y-3">
      <p className="text-[13px] text-[#374151]">
        {amountLabel
          ? <>You&apos;ll be charged <span className="font-semibold text-[#0a091f]">{amountLabel}</span> now — the prorated amount.</>
          : "Enter your card to complete the upgrade."}
      </p>

      <div>
        <label className="mb-1 block text-[13px] text-gray-700">Card number</label>
        <div className={fieldCls}><CardNumberElement options={STRIPE_FIELD_STYLE} /></div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-[13px] text-gray-700">Expiry</label>
          <div className={fieldCls}><CardExpiryElement options={STRIPE_FIELD_STYLE} /></div>
        </div>
        <div>
          <label className="mb-1 block text-[13px] text-gray-700">CVC</label>
          <div className={fieldCls}><CardCvcElement options={STRIPE_FIELD_STYLE} /></div>
        </div>
      </div>

      <div>
        <label className="mb-1 block text-[13px] text-gray-700">Name on card</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Jane Smith"
          className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-[#007AFF] focus:ring-2 focus:ring-[#007AFF]/20"
        />
      </div>

      {err && <div className="rounded-[8px] bg-[#fef2f2] border border-[#fecaca] px-3 py-2.5 text-[12px] text-[#dc2626]">{err}</div>}

      <div className="flex gap-3 pt-1">
        <button
          type="button"
          onClick={onBack}
          disabled={submitting}
          className="flex-1 h-[44px] rounded-[10px] border border-[#e5e7eb] bg-white text-[14px] font-medium text-[#374151] hover:bg-[#f9fafb] disabled:opacity-50 transition-colors"
        >
          Back
        </button>
        <button
          type="submit"
          disabled={submitting || !stripe}
          className="flex-1 h-[44px] rounded-[10px] bg-[#007AFF] text-white text-[14px] font-semibold hover:bg-blue-700 disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
        >
          {submitting ? (
            <>
              <div className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
              Processing…
            </>
          ) : amountLabel ? `Pay ${amountLabel}` : "Confirm & pay"}
        </button>
      </div>
    </form>
  );
}
*/