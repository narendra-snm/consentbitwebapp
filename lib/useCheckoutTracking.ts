"use client";

import { useEffect, useRef } from "react";
import posthog from "posthog-js";

/**
 * PostHog journey events for the custom checkout pages (/checkout, /checkout-plan,
 * /checkoutplan), where Webflow and Framer app users pay. Tracking only: it never
 * changes what the page does, and every send is wrapped so it cannot throw into
 * the payment flow.
 *
 * The person is identified by email only. No `platform` person property is set, so a
 * plugin user's signup origin is never overwritten.
 */
export function useCheckoutTracking(opts: {
  page: "checkout" | "checkout-plan" | "checkoutplan";
  /** Email the page was opened with. */
  email: string;
  /** Email in the form, which the buyer can edit. Trusted only at submit. */
  typedEmail: string;
  platform: string;
  planId: string;
  interval: string;
  couponCode?: string;
  couponError: string;
  error: string;
  success: boolean;
}) {
  const { couponCode, couponError, error, success } = opts;
  const latest = useRef(opts);
  latest.current = opts;
  const viewed = useRef(false);

  function send(event: string, extra: Record<string, unknown> = {}) {
    // PostHogProvider initialises in a parent effect, which runs after this page's effects.
    const attempt = (tries: number) => {
      try {
        if (!posthog.__loaded) {
          if (tries < 20) window.setTimeout(() => attempt(tries + 1), 250);
          return;
        }
        const o = latest.current;
        // A half-edited email must not switch the person, so the typed one counts only at submit.
        const email = (event === "checkout_initiated" ? o.typedEmail : o.email).trim().toLowerCase();
        if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && posthog.get_distinct_id() !== email) {
          posthog.identify(email, { email });
        }
        posthog.capture(event, {
          checkout_page: o.page,
          platform: (o.platform || "direct").toLowerCase(),
          plan_tier: o.planId,
          billing_cycle: o.interval === "yearly" ? "annual" : "monthly",
          coupon_applied: Boolean(o.couponCode),
          ...(o.couponCode ? { coupon_code: o.couponCode, is_eoy_code: /^EOY-[0-9A-F]{8}$/i.test(o.couponCode) } : {}),
          ...extra,
        });
      } catch {
        /* analytics must never affect checkout */
      }
    };
    attempt(0);
  }

  useEffect(() => {
    if (viewed.current) return;
    viewed.current = true;
    send("checkout_page_viewed");
  }, []);

  useEffect(() => {
    if (couponCode) send("coupon_applied_at_checkout");
  }, [couponCode]);

  useEffect(() => {
    if (couponError) send("coupon_rejected", { reason: couponError.slice(0, 200) });
  }, [couponError]);

  useEffect(() => {
    if (error) send("checkout_error", { reason: error.slice(0, 200) });
  }, [error]);

  useEffect(() => {
    if (success) send("checkout_success");
  }, [success]);

  return {
    /** Call once the card form has passed validation and payment is being submitted. */
    paymentSubmitted: () => send("checkout_initiated"),
  };
}
