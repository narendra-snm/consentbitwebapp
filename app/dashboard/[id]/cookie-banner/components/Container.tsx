"use client";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Sidebar, SHOW_BANNER_SETTINGS } from "./SideBar";
import ConsentPreview from "./ConsentPreview";
import BannerControl from "./BannerControl";
import ColorPickerPanel from "./ColorPickerPanel";
import FontPickerPanel from "./FontPickerPanel";
import RegionalLanguagesCard, { DEFAULT_REGIONAL_LANGUAGES, type RegionalLanguages } from "./RegionalLanguagesCard";
import PageLanguagesCard, { DEFAULT_PAGE_LANGUAGES, readPageLanguagesConfig, pageLanguagePreviewText, type PageLanguages } from "./PageLanguagesCard";
import { BANNER_LANGUAGES_LIVE, BANNER_REGION_LIVE, GCM_CARD_LIVE } from "./bannerLanguagesSwitch";
import GoogleConsentModeCard from "./GoogleConsentModeCard";
import BannerRegionCard, { DEFAULT_BANNER_REGION, bannerRegionKey, readBannerRegion, serializeBannerRegion, type BannerRegion } from "./BannerRegionCard";
import { fixCcpaLinkLabel, fixCcpaLinkLabelInText } from "./ccpaLinkTitle";
import { CookieNoticeAccordion2 } from "./CookieNoticeAccordion2";
import GoogleConsentModeTemplate from "./GoogleConsentModeTemplate";
import PreferenceBannerAccordion from "./PreferenceBannerAccordion";
import CookieCategoriesAccordion, { type CookieCategoryContent } from "./CookieCategoriesAccordion";
import { useAppContext } from "@/app/context/AppProvider";

// import CookieListAccordion from "./CookieListAccordion";
import {
  FloatingButtonSettings,
  type FloatingButtonState,
} from "./FloatingButtonSettings";
import { RegulationSelector } from "./RegulationSelector";
import { BannerLinkSection } from "./BannerLinkSection";
import { getBannerCustomization, saveBannerCustomization, updateSiteBannerSettings } from "@/lib/client-api";
import {
  DEFAULT_APPEARANCE,
  type AppearanceState,
  appearanceFromCustomization,
  pxBorderRadiusToRem,
  weightLabelToNumeric,
} from "./bannerAppearance";
import { TRANSLATIONS, LANGUAGE_OPTIONS } from "./translations";
import { useRouter } from "next/navigation";
import { useDashboardSession } from "../../../DashboardSessionProvider";
import { siteSubscriptionHasEnded } from "@/lib/subscription-state";
import InstallConsentModal from "../../../components/InstallConsentModal";
import ErrorPopup from "../../../components/ErrorPopup";
import { resolveInstallScriptUrl } from "@/lib/consentbit-script";
import { analytics } from "@/lib/analytics";
import { CrossDomainConsentPanel } from "../../../components/CrossDomainConsentModal";
import { BannerPagesPanel } from "../../../components/BannerPagesModal";
import { ScriptRulesPanel } from "../../../components/ScriptRulesPanel";

/** Settings tab: Cross-domain consent | Disable banner on pages (remembered for the session). */
const SETTINGS_SUB_KEY = "cb_banner_settings_sub";
function SettingsSubPages({ siteId, siteUrl }: { siteId: string; siteUrl: string }) {
  const [sub, setSub] = useState<"cross" | "pages" | "scripts">("cross");
  useEffect(() => {
    try { const saved = window.sessionStorage.getItem(SETTINGS_SUB_KEY); if (saved === "pages" || saved === "scripts") setSub(saved); } catch { /* storage blocked */ }
  }, []);
  const pick = (v: "cross" | "pages" | "scripts") => {
    setSub(v);
    try { window.sessionStorage.setItem(SETTINGS_SUB_KEY, v); } catch { /* storage blocked */ }
  };
  const host = String(siteUrl || "").replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  const icon = (v: "cross" | "pages" | "scripts") =>
    v === "scripts" ? (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M5 4L1.5 8 5 12M11 4l3.5 4-3.5 4" />
      </svg>
    ) : v === "cross" ? (
      <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M8.3 11.7a3.5 3.5 0 0 0 5 0l2.6-2.6a3.5 3.5 0 0 0-5-5l-.8.8" />
        <path d="M11.7 8.3a3.5 3.5 0 0 0-5 0l-2.6 2.6a3.5 3.5 0 0 0 5 5l.8-.8" />
      </svg>
    ) : (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M2.5 2.5l11 11M6.6 4.1A6.8 6.8 0 0 1 8 4c3.6 0 6 4 6 4a10.6 10.6 0 0 1-1.6 2.1M4.3 5.2A10.8 10.8 0 0 0 2 8s2.4 4 6 4a5.9 5.9 0 0 0 2.6-.6M6.6 6.6a2 2 0 0 0 2.8 2.8" />
      </svg>
    );
  // Hover / keyboard-focus tooltip under a tab (same look as the other dashboard tooltips).
  const TAB_TIPS: Partial<Record<"cross" | "pages" | "scripts", string>> = {
    scripts: "Let needed scripts, like chat, run before consent.",
  };
  const tab = (v: "cross" | "pages" | "scripts", label: string) => (
    <span key={v} className="relative group inline-flex">
    <button
      type="button"
      role="tab"
      aria-describedby={TAB_TIPS[v] ? `cb-tab-tip-${v}` : undefined}
      aria-selected={sub === v}
      onClick={() => pick(v)}
      className={`inline-flex items-center gap-[10px] h-[52px] px-5 -mb-px text-[16px] whitespace-nowrap rounded-t-[8px] box-border border-b-[3px] ${
        sub === v ? "font-semibold text-[#007AFF] bg-[#E8F3FF] border-[#007AFF]" : "font-medium text-[#4B5563] border-transparent hover:text-[#111827]"
      }`}
    >
      {icon(v)}
      {label}
    </button>
    {TAB_TIPS[v] && (
      <span id={`cb-tab-tip-${v}`} role="tooltip" className="pointer-events-none absolute left-1/2 top-full z-50 mt-2 w-max max-w-[260px] -translate-x-1/2 rounded-lg border border-[#e5e7eb] bg-white px-3 py-1.5 text-xs font-normal text-[#374151] shadow-md whitespace-normal opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
        {TAB_TIPS[v]}
      </span>
    )}
    </span>
  );
  // Shared page header (design: "Settings" + tabs); each panel renders it above its own title.
  const header = (
    <>
      <div>
        <h1 className="m-0 text-[25px] font-semibold tracking-[-1px] text-black">Settings</h1>
        <p className="m-0 mt-[6px] text-[14px] text-[#4B5563]">How the banner behaves on {host}.</p>
      </div>
      <div role="tablist" aria-label="Settings sections" className="flex flex-wrap gap-1 border-b border-[#D9D9D9] mb-1">
        {tab("cross", "Cross-domain consent")}
        {tab("pages", "Disable banner on pages")}
        {tab("scripts", "Whitelist scripts")}
      </div>
    </>
  );
  return sub === "scripts" ? (
    <ScriptRulesPanel siteId={siteId} header={header} />
  ) : sub === "cross" ? (
    <CrossDomainConsentPanel siteId={siteId} siteUrl={siteUrl} header={header} />
  ) : (
    <BannerPagesPanel siteId={siteId} header={header} />
  );
}

function makeDefaultContentSettings(langCode = 'en') {
  const T = TRANSLATIONS[langCode] || TRANSLATIONS.en;
  return {
    title: T.title,
    acceptAll: T.acceptAll,
    preferencesLabel: T.customise,
    preferenceTitle: T.cookiePreferences,
    preferenceMessage: T.managePreferences,
    closeButton: true,
    rejectButton: true,
    customizeButton: true,
    cookiePolicyLink: true,
    // Google's "How Google uses data…" link in the Marketing row (translations.config
    // googlePrivacyLink). Off by default so existing banners are unchanged; the Google
    // Consent Mode template turns it on.
    googlePrivacyLink: false,
    cookiePolicyLabel: T.privacyPolicy,
    privacyPolicyUrl: "",
    gdpr: {
      message: T.description,
      rejectAll: T.rejectAll,
      saveMyPreferencesLabel: T.saveMyPreferences,
    },
    ccpa: {
      message: T.ccpaDescription || T.description,
      doNotSellLabel: T.doNotSell,
      optOutTitle: T.optOutPreference,
      optOutMessage: T.ccpaOptOutPreferenceIntro,
      saveMyPreferencesLabel: T.saveMyPreferences,
      cancelLabel: T.cancel,
    },
    categories: makeDefaultCategories(langCode),
  };
}

/**
 * Fields of `contentSettings` that are settings rather than copy. A language switch
 * rewrites everything except these, and they are excluded from the "has the user edited
 * anything?" comparison that decides whether to warn before switching.
 */
const NON_LINGUISTIC_CONTENT_KEYS = [
  "privacyPolicyUrl",
  "closeButton",
  "rejectButton",
  "customizeButton",
  "cookiePolicyLink",
  "googlePrivacyLink",
] as const;

function makeDefaultCategories(langCode = 'en'): CookieCategoryContent {
  const T = TRANSLATIONS[langCode] || TRANSLATIONS.en;
  return {
    necessary: { name: T.essential, description: T.essentialDescription },
    analytics: { name: T.analytics, description: T.analyticsDescription },
    marketing: { name: T.marketing, description: T.marketingDescription },
    preferences: { name: T.preferences, description: T.preferencesDescription },
    alwaysActiveLabel: T.alwaysActive,
  };
}

const ResetIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" stroke="#374151" strokeWidth="2" strokeLinecap="round"/>
    <polyline points="3 3 3 8 8 8" stroke="#374151" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

/** Snapshot of General-tab regulation dropdown (banner_type + region_mode) for Publish dirty state. */
type RegulationSnapshot = {
  bannerType: "gdpr" | "ccpa" | "iab";
  regionMode: "gdpr" | "ccpa" | "both";
};

export default function page({ siteId }: { siteId: string }) {
  const [active, setActive] = useState("General");
  /** Collapsible editor panel — only toggleable at lg (1024-1279px); always open at xl+. */
  const [editorOpen, setEditorOpen] = useState(true);
  /** True only when viewport is in [1024, 1280) — drives overlay/slide behavior. */
  const [isOverlayMode, setIsOverlayMode] = useState(false);
  useEffect(() => {
    const check = () => {
      const w = window.innerWidth;
      setIsOverlayMode(w >= 1024 && w < 1280);
    };
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);
  /** When a sidebar item changes `active`, ensure the editor panel is open. */
  useEffect(() => {
    setEditorOpen(true);
  }, [active]);
  const router = useRouter();
  const [savingContent, setSavingContent] = useState(false);
  /** Which action triggered the in-flight persist (for button labels). */
  const [persistKind, setPersistKind] = useState<"save" | "publish" | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [publishSuccess, setPublishSuccess] = useState(false);
  const dismissPublishSuccess = useCallback(() => setPublishSuccess(false), []);
  const [saveSuccess, setSaveSuccess] = useState(false);
  /** Hoisted above `applyPersistSuccessState` so it can be a dep without a TDZ error. */
  const [iabEnabled, setIabEnabled] = useState(false);
  const [iabHydrated, setIabHydrated] = useState(false);
  /** Google Additional Consent (AC) — only meaningful when IAB is enabled. */
  const [googleAcEnabled, setGoogleAcEnabled] = useState(false);

  // Dismissal is ErrorPopup's job now. Keeping a 3s timer here as well would clear the
  // message out from under it and cap every error at 3 seconds — too short to read
  // something like "Your plan has ended, so the banner can no longer be edited."

  /** Bump after successful publish so the preview remounts with latest `content` (avoids stale UI). */
  const [previewRevision, setPreviewRevision] = useState(0);
  const [openAccordionKey, setOpenAccordionKey] = useState<
    "cookieNotice" | "preferenceBanner" | "cookieCategories" | null
  >("cookieNotice");
  /** Content sub-tab: "Cookie Notice" vs "Preference Banner" (categories live under Preference). */
  const [contentTab, setContentTab] = useState<"notice" | "preference">("notice");
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [contentSettings, setContentSettings] = useState(makeDefaultContentSettings);
  const [selectedLangCode, setSelectedLangCode] = useState<string>('en');
  /** Baseline for the Publish/Save dirty check — null until the site's saved language loads. */
  const [lastSavedLangCode, setLastSavedLangCode] = useState<string | null>(null);
  /** Language the user picked while edited content is on screen, pending confirmation. */
  const [pendingLangCode, setPendingLangCode] = useState<string | null>(null);
  const [customizationBase, setCustomizationBase] = useState<any>(null);
  const [customizationLoading, setCustomizationLoading] = useState(true);
  // True only when the settings request itself FAILED (5xx / network / 401). A site with no saved banner
  // returns success with customization:null and is NOT an error. While true, Save/Publish are blocked so
  // the default form can never overwrite the live banner. Retry bumps the reload key.
  const [customizationLoadError, setCustomizationLoadError] = useState(false);
  const [customizationReloadKey, setCustomizationReloadKey] = useState(0);
  const [lastSavedContentSettings, setLastSavedContentSettings] = useState<any>(null);
  const [lastSavedFloatingButton, setLastSavedFloatingButton] =
    useState<FloatingButtonState | null>(null);
  /** Regional requirements (General tab): translations.config.regionalLanguages. */
  const [regionalLanguages, setRegionalLanguages] = useState<RegionalLanguages>(DEFAULT_REGIONAL_LANGUAGES);
  const [lastSavedRegionalLanguages, setLastSavedRegionalLanguages] = useState<RegionalLanguages | null>(null);
  /** Banner languages (General tab): translations.config.pageLanguages. Dirty state rides on
   *  regionalDirty. Switched off by BANNER_LANGUAGES_LIVE (bannerLanguagesSwitch.ts). */
  const [pageLanguages, setPageLanguages] = useState<PageLanguages>(DEFAULT_PAGE_LANGUAGES);
  const [lastSavedPageLanguages, setLastSavedPageLanguages] = useState<PageLanguages | null>(null);
  /** Banner languages "Preview" button: the page language the preview shows; null = main language. */
  const [previewPageLang, setPreviewPageLang] = useState<string | null>(null);
  /** Banner region (General tab): translations.config.bannerRegion. Worldwide by default.
   *  Switched off by BANNER_REGION_LIVE (bannerLanguagesSwitch.ts). */
  const [bannerRegion, setBannerRegion] = useState<BannerRegion>(DEFAULT_BANNER_REGION);
  const [lastSavedBannerRegion, setLastSavedBannerRegion] = useState<BannerRegion | null>(null);
  /** Google Consent Mode card (General tab), switched off by GCM_CARD_LIVE (bannerLanguagesSwitch.ts).
   *  gcmDebug: translations.config.gcmDebug, off by default.
   *  gcmSupport / gcmTagsBeforeConsent: "1" unless switched off (both on = Advanced). Read by cdnM.js. */
  const [gcmDebug, setGcmDebug] = useState<boolean>(false);
  const [lastSavedGcmDebug, setLastSavedGcmDebug] = useState<boolean | null>(null);
  const [gcmSupport, setGcmSupport] = useState<boolean>(true);
  const [gcmTagsBeforeConsent, setGcmTagsBeforeConsent] = useState<boolean>(true);
  const [lastSavedGcmMode, setLastSavedGcmMode] = useState<string | null>(null);
  /** Draft + baseline for Layout / Colors / Type — published with content in one action. */
  const [appearance, setAppearance] = useState<AppearanceState>(DEFAULT_APPEARANCE);
  const [lastSavedAppearance, setLastSavedAppearance] = useState<AppearanceState | null>(null);
  /**
   * Growth-plan entitlement: removes the "Powered by ConsentBit" strip from the bottom
   * of the preference banner. Mirrors BannerCustomization.hideBranding in D1; the worker
   * re-checks the plan on save and again when it serves the script.
   */
  const [hideBranding, setHideBranding] = useState(false);
  const [lastSavedHideBranding, setLastSavedHideBranding] = useState<boolean | null>(null);
  const {
    setColors: setPreviewColors,
    setFontFamily: setPreviewFontFamily,
    setWeight: setPreviewWeight,
    setAlignment: setPreviewAlignment,
    setBannerLayout: setPreviewBannerLayout,
  } = useAppContext();

  /** Single source of truth is `appearance`; mirror into preview context so ConsentPreview matches publish. */
  useEffect(() => {
    setPreviewColors({ ...appearance.colors });
    setPreviewFontFamily(appearance.type.font);
    setPreviewWeight(appearance.type.weight);
    setPreviewAlignment(appearance.type.alignment);
    setPreviewBannerLayout({
      position: appearance.layout.position,
      alignment: appearance.layout.alignment,
      borderRadius: appearance.layout.borderRadius,
      buttonRadius: appearance.layout.buttonRadius,
    });
  }, [
    appearance,
    setPreviewColors,
    setPreviewFontFamily,
    setPreviewWeight,
    setPreviewAlignment,
    setPreviewBannerLayout,
  ]);

  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  const { loading, authenticated, activeSiteId, sites, effectivePlanId, activeOrganizationId, updateSiteInState, refresh } =
    useDashboardSession();
  const site = sites.find((s: any) => String(s?.id) === String(siteId)) || null;
  const currentScriptUrl = useMemo(() => {
    if (!site?.id) return "";
    return resolveInstallScriptUrl(site?.scriptUrl, site.id, site?.cdnScriptId);
  }, [site]);

  const siteRef = useRef(site);
  siteRef.current = site;

  const isLegacySite = !!(site as any)?.isLegacy;
  const legacySource: string = (site as any)?.legacySource ?? "";
  const sitePlatform: string = (site as any)?.platform ?? "";
  // Hide install code for any Webflow site (Webflow app or legacy Webflow)
  const isWebflowSite = sitePlatform === "webflow" || (isLegacySite && legacySource === "webflow");

  const isFreePlan = useMemo(() => {
    const v = String(effectivePlanId ?? "").toLowerCase();
    return v === "free" && !isLegacySite;
  }, [effectivePlanId, isLegacySite]);

  const consentType = useMemo<'gdpr' | 'ccpa' | 'both'>(() => {
    const bannerType = site?.banner_type || 'gdpr';
    const regionMode = site?.region_mode || 'gdpr';
    if (regionMode === 'both') return 'both';
    if (bannerType === 'ccpa' || regionMode === 'ccpa') return 'ccpa';
    return 'gdpr';
  }, [site]);

  // Free-plan preview should follow the dropdown selection immediately.
  // (Sometimes site state updates lag, so relying only on `site` can make preview look stale.)
  const [freePreviewBannerType, setFreePreviewBannerType] = useState<'gdpr' | 'ccpa'>('gdpr');
  // Sync freePreviewBannerType from site data once it loads (avoids SSR/client hydration mismatch)
  useEffect(() => {
    if (site?.banner_type === 'ccpa' || site?.region_mode === 'ccpa') {
      setFreePreviewBannerType('ccpa');
    }
  }, [site?.banner_type, site?.region_mode]);

  // For the free plan we always force the preview to match the single selected banner.
  const previewBannerType = useMemo<'gdpr' | 'ccpa' | undefined>(() => {
    if (!isFreePlan) return undefined;
    return freePreviewBannerType;
  }, [isFreePlan, freePreviewBannerType]);

  /** When site is GDPR + CCPA, pick which framework's copy to edit in Content (General sets the template). */
  const [bothContentFocus, setBothContentFocus] = useState<'gdpr' | 'ccpa'>('gdpr');
  /** Last GDPR/CCPA focus that was included in a successful Publish (for "both" template). */
  const [lastPublishedBothFocus, setLastPublishedBothFocus] = useState<'gdpr' | 'ccpa'>('gdpr');
  /** Last regulation template (dropdown) included in a successful Publish / initial load baseline. */
  const [lastPublishedRegulation, setLastPublishedRegulation] =
    useState<RegulationSnapshot | null>(null);
  const bothContentFocusRef = useRef(bothContentFocus);
  bothContentFocusRef.current = bothContentFocus;

  // Which banner content should the editor show right now — always aligned with General / regulation:
  // - Free: same as regulation dropdown (GDPR or CCPA only).
  // - Paid, GDPR-only or CCPA-only: that framework only.
  // - Paid, GDPR + CCPA: user picks GDPR vs CCPA copy via bothContentFocus.
  const activeContentBannerType = useMemo<'gdpr' | 'ccpa'>(() => {
    if (isFreePlan && previewBannerType) return previewBannerType;
    if (consentType === 'both') return bothContentFocus;
    return consentType === 'ccpa' ? 'ccpa' : 'gdpr';
  }, [isFreePlan, previewBannerType, consentType, bothContentFocus]);

  /** Current General-tab regulation selection (free plan uses preview state so Publish activates before API catches up). */
  const currentRegulationSnapshot = useMemo((): RegulationSnapshot | null => {
    if (!site) return null;
    if (isFreePlan) {
      return {
        bannerType: freePreviewBannerType,
        regionMode: freePreviewBannerType === "ccpa" ? "ccpa" : "gdpr",
      };
    }
    return {
      bannerType: site.banner_type === "iab" ? "iab" : site.banner_type === "ccpa" ? "ccpa" : "gdpr",
      regionMode: (site.region_mode || "gdpr") as "gdpr" | "ccpa" | "both",
    };
  }, [site, isFreePlan, freePreviewBannerType]);

  const [floatingButton, setFloatingButton] = useState<FloatingButtonState>({
    enabled: true,
    position: 'left',
  });

  const contentForPreview = useMemo(() => {
    // Banner languages "Preview": same switches and links, text from the chosen page
    // language (our defaults + the owner's edits), as the worker builds it.
    const P =
      previewPageLang && pageLanguages.languages.includes(previewPageLang)
        ? pageLanguagePreviewText(pageLanguages, previewPageLang)
        : null;
    const src = !P
      ? contentSettings
      : {
          ...contentSettings,
          title: P.title,
          acceptAll: P.acceptAll,
          preferencesLabel: P.customise,
          preferenceTitle: P.cookiePreferences,
          preferenceMessage: P.managePreferences,
          cookiePolicyLabel: P.privacyPolicy,
          gdpr: {
            ...contentSettings.gdpr,
            message: P.description,
            rejectAll: P.rejectAll,
            saveMyPreferencesLabel: P.saveMyPreferences,
          },
          ccpa: {
            ...contentSettings.ccpa,
            message: P.ccpaDescription || P.description,
            doNotSellLabel: P.doNotSell,
            optOutTitle: P.optOutPreference,
            optOutMessage: P.ccpaOptOutPreferenceIntro,
            saveMyPreferencesLabel: P.saveMyPreferences,
            cancelLabel: P.cancel,
          },
          categories: {
            ...contentSettings.categories,
            necessary: { name: P.essential, description: P.essentialDescription },
            analytics: { name: P.analytics, description: P.analyticsDescription },
            marketing: { name: P.marketing, description: P.marketingDescription },
            preferences: { name: P.preferences, description: P.preferencesDescription },
            alwaysActiveLabel: P.alwaysActive,
          },
        };
    if (activeContentBannerType === 'ccpa') {
      return {
        title: src.title,
        message: src.ccpa.message,
        acceptAll: src.acceptAll,
        doNotSellLabel: src.ccpa.doNotSellLabel,
        preferencesLabel: src.preferencesLabel,
        preferenceTitle: src.preferenceTitle,
        preferenceMessage: src.preferenceMessage,
        ccpaOptOutTitle: src.ccpa.optOutTitle,
        ccpaOptOutMessage: src.ccpa.optOutMessage,
        ccpaCancelLabel: src.ccpa.cancelLabel,
        saveMyPreferencesLabel: src.ccpa.saveMyPreferencesLabel,
        closeButton: src.closeButton,
        rejectButton: src.rejectButton,
        customizeButton: src.customizeButton,
        cookiePolicyLink: src.cookiePolicyLink,
        cookiePolicyLabel: src.cookiePolicyLabel,
        privacyPolicyUrl: src.privacyPolicyUrl,
      };
    }

    return {
      title: src.title,
      message: src.gdpr.message,
      acceptAll: src.acceptAll,
      rejectAll: src.gdpr.rejectAll,
      preferencesLabel: src.preferencesLabel,
      preferenceTitle: src.preferenceTitle,
      preferenceMessage: src.preferenceMessage,
      saveMyPreferencesLabel: src.gdpr.saveMyPreferencesLabel,
      closeButton: src.closeButton,
      rejectButton: src.rejectButton,
      customizeButton: src.customizeButton,
      cookiePolicyLink: src.cookiePolicyLink,
      cookiePolicyLabel: src.cookiePolicyLabel,
      privacyPolicyUrl: src.privacyPolicyUrl,
      googlePrivacyLink: src.googlePrivacyLink,
      categories: src.categories,
    };
  }, [activeContentBannerType, contentSettings, previewPageLang, pageLanguages]);
  // The preview shows a slightly delayed copy so typing in a text field is never held up by re-rendering
  // the preview. Display only: Save / Publish read the real editor state (contentSettings), not this.
  const deferredContentForPreview = useDeferredValue(contentForPreview);

  // IMPORTANT: do not continuously sync this from `site` after mount.
  // Otherwise, there are race/timing cases where `site` lags behind the dropdown selection
  // and the preview reverts back to the old banner.

  useEffect(() => {
    if (loading) return;
    if (!authenticated) router.replace("/login");
  }, [authenticated, loading, router]);

  const handleRegulationChange = async (next: {
    bannerType: 'gdpr' | 'ccpa';
    regionMode: 'gdpr' | 'ccpa' | 'both';
  }) => {
    if (!site) return;
    if (!activeOrganizationId) {
      return;
    }

    // Update local state immediately — preview is driven by local state, not backend.
    setFreePreviewBannerType(next.bannerType);
    updateSiteInState({
      id: String(site.id),
      banner_type: next.bannerType,
      region_mode: next.regionMode,
    });

    if (iabEnabled) {
      setIabEnabled(false);
      // IAB drives Google AC — turning IAB off must turn Google AC off too.
      setGoogleAcEnabled(false);
      // Clear sessionStorage immediately so it doesn't re-hydrate IAB on the next render.
      try {
        if (typeof window !== "undefined" && iabSessionKey) {
          window.sessionStorage.setItem(iabSessionKey, "0");
        }
      } catch { /* ignore */ }
    }
    // Persist to backend in the background; UI doesn't wait or revert on failure.
    updateSiteBannerSettings({
      name: String(site.name || site.domain || ''),
      domain: String(site.domain || ''),
      organizationId: String(activeOrganizationId),
      bannerType: next.bannerType,
      regionMode: next.regionMode,
    }).catch((e) => {
    });
  };

  useEffect(() => {
    if (!site?.id) return;
    let cancelled = false;
    setCustomizationLoadError(false);
    setCustomizationLoading(true);
    (async () => {
      // Fetch is separate from applying the result: only a failed REQUEST counts as a load error.
      let res: Awaited<ReturnType<typeof getBannerCustomization>>;
      try {
        res = await getBannerCustomization(String(site.id));
      } catch {
        if (!cancelled) {
          setCustomizationLoadError(true);
          setCustomizationLoading(false);
        }
        return;
      }
      try {
        const customization = res?.customization || null;
        if (cancelled) return;
        setCustomizationBase(customization);
        setCustomizationLoading(false);
        const en = customization?.translations?.en || {};
        // Repopulate IAB toggle from saved translation value (round-trip).
        if (typeof en.isIab === 'boolean') {
          setIabEnabled(en.isIab);
          setIabHydrated(true);
        }
        // Repopulate Google Additional Consent toggle (only valid when IAB on).
        if (typeof en.isGoogleAc === 'boolean') {
          setGoogleAcEnabled(en.isGoogleAc && en.isIab === true);
        }
        const cfgTr = customization?.translations?.config || {};
        const langCode = (en.languageSelected as string) || 'en';
        setSelectedLangCode(langCode);
        // Baseline for langDirty — without it the freshly-loaded language would read as
        // an unsaved change and light up Publish on every visit.
        setLastSavedLangCode(langCode);
        const T = TRANSLATIONS[langCode] || TRANSLATIONS.en;
        // For toggle flags: prefer translations.config (written by both webapp and Webflow app), fall back to translations.en.
        const _flagVal = (key: string, def: string) => { const v = cfgTr[key] ?? en[key]; return typeof v === "boolean" ? v : String(v ?? def) !== "0"; };
        const nextSettings = {
          title: en.title || "We value your privacy",
          acceptAll: en.acceptAll || "Accept",
          preferencesLabel: en.customise || "Preference",
          preferenceTitle: en.cookiePreferences || T.cookiePreferences,
          preferenceMessage: en.managePreferences || T.managePreferences,
          closeButton: _flagVal("closeButtonEnabled", "1"),
          rejectButton: _flagVal("rejectButtonEnabled", "1"),
          customizeButton: _flagVal("customizeButtonEnabled", "1"),
          cookiePolicyLink: (() => { const v = cfgTr.cookiePolicyLinkEnabled ?? en.cookiePolicyLinkEnabled; if (v != null) return typeof v === "boolean" ? v : String(v) !== "0"; return Boolean(customization?.privacyPolicyUrl); })(),
          googlePrivacyLink: _flagVal("googlePrivacyLink", "0"),
          cookiePolicyLabel: T.moreInfo || en.privacyPolicy || "Privacy Policy",
          privacyPolicyUrl: customization?.privacyPolicyUrl || "",
          gdpr: {
            message:
              en.description ||
              "We use cookies to provide you with the best possible experience. They also allow us to analyze user behavior in order to constantly improve the website for you.",
            rejectAll: en.rejectAll || "Reject",
            saveMyPreferencesLabel: en.saveMyPreferences || T.saveMyPreferences,
          },
          ccpa: {
            message:
              en.ccpaDescription ||
              en.description ||
              "We use cookies to provide you with the best possible experience. They also allow us to analyze user behavior in order to constantly improve the website for you.",
            doNotSellLabel: fixCcpaLinkLabel(en.doNotSell) || T.doNotSell,
            optOutTitle: en.optOutPreference || T.optOutPreference,
            optOutMessage: fixCcpaLinkLabelInText(en.ccpaOptOutPreferenceIntro) || T.ccpaOptOutPreferenceIntro,
            // CCPA keeps its own key so it no longer collides with the GDPR save label.
            // Falls back to the shared key for records saved before the split.
            saveMyPreferencesLabel:
              en.ccpaSaveMyPreferences || en.saveMyPreferences || T.saveMyPreferences,
            cancelLabel: en.cancel || T.cancel,
          },
          categories: {
            necessary: {
              name: en.essential || T.essential,
              description: en.essentialDescription || T.essentialDescription,
            },
            analytics: {
              name: en.analytics || T.analytics,
              description: en.analyticsDescription || T.analyticsDescription,
            },
            marketing: {
              name: en.marketing || T.marketing,
              description: en.marketingDescription || T.marketingDescription,
            },
            preferences: {
              name: en.preferences || T.preferences,
              description: en.preferencesDescription || T.preferencesDescription,
            },
            alwaysActiveLabel: en.alwaysActive || T.alwaysActive,
          },
        };
        setContentSettings(nextSettings);
        setLastSavedContentSettings(nextSettings);
        setLastPublishedBothFocus(bothContentFocusRef.current);

        const fbEnabled = _flagVal("floatingButtonEnabled", "1");
        const fbPosRaw = cfgTr.floatingButtonPosition ?? en.floatingButtonPosition;
        const fbPos = fbPosRaw === "right" ? "right" : "left";
        const fbState: FloatingButtonState = {
          enabled: fbEnabled,
          position: fbPos,
        };
        setFloatingButton(fbState);
        setLastSavedFloatingButton(fbState);

        const rlRaw = cfgTr.regionalLanguages;
        const rlState: RegionalLanguages =
          rlRaw && typeof rlRaw === "object"
            ? { quebec: rlRaw.quebec === true, brazil: rlRaw.brazil === true }
            : DEFAULT_REGIONAL_LANGUAGES;
        setRegionalLanguages(rlState);
        setLastSavedRegionalLanguages(rlState);

        const plState = readPageLanguagesConfig(cfgTr.pageLanguages);
        setPageLanguages(plState);
        setLastSavedPageLanguages(plState);

        // Google Consent Mode card. Debug: missing / anything but "1" = off. Mode: on unless "0".
        const gdState = String(cfgTr.gcmDebug ?? "") === "1";
        setGcmDebug(gdState);
        setLastSavedGcmDebug(gdState);
        const gsState = String(cfgTr.gcmSupport ?? "") !== "0";
        const gtState = String(cfgTr.gcmTagsBeforeConsent ?? "") !== "0";
        setGcmSupport(gsState);
        setGcmTagsBeforeConsent(gtState);
        setLastSavedGcmMode(`${gsState ? 1 : 0}${gtState ? 1 : 0}`);

        const brState = readBannerRegion(cfgTr.bannerRegion);
        setBannerRegion(brState);
        setLastSavedBannerRegion(brState);

        const app = appearanceFromCustomization(customization);
        setAppearance(app);
        setLastSavedAppearance(app);

        const hb =
          customization?.hideBranding === 1 || customization?.hideBranding === true;
        setHideBranding(hb);
        setLastSavedHideBranding(hb);

        // Reconcile IAB toggle with fresh DB state (res.iabActivated is read live from DB,
        // not from the session-cached site object which may lag behind Webflow app changes).
        const freshIabActivated = res?.iabActivated === true;
        setIabEnabled(freshIabActivated);
        // Google AC depends on IAB — force it off whenever IAB is not active.
        if (!freshIabActivated) setGoogleAcEnabled(false);
        try {
          if (typeof window !== "undefined" && iabSessionKey) {
            window.sessionStorage.setItem(iabSessionKey, freshIabActivated ? "1" : "0");
          }
        } catch { /* ignore */ }

        // Reconcile region_mode / banner_type from fresh compliance (res.compliance is read live
        // from DB). The session-cached site.region_mode lags behind when the Webflow app changes it.
        if (!freshIabActivated && Array.isArray(res?.compliance) && res.compliance.length) {
          const fc: string[] = res.compliance;
          const hasGdpr = fc.includes('gdpr');
          const hasUs = fc.includes('us') || fc.includes('ccpa');
          const freshRegionMode = hasGdpr && hasUs ? 'both' : hasUs ? 'ccpa' : 'gdpr';
          const freshBannerType = hasUs && !hasGdpr ? 'ccpa' : 'gdpr';
          const s = siteRef.current;
          if (s && s.banner_type !== 'iab') {
            const curRegion = (s.region_mode || 'gdpr') as string;
            const curBanner = (s.banner_type || 'gdpr') as string;
            if (freshRegionMode !== curRegion || freshBannerType !== curBanner) {
              updateSiteInState({
                id: String(s.id),
                banner_type: freshBannerType,
                region_mode: freshRegionMode,
              });
            }
          }
        }

        const s = siteRef.current;
        if (s) {
          setLastPublishedRegulation({
            bannerType: s.banner_type === "iab" ? "iab" : s.banner_type === "ccpa" ? "ccpa" : "gdpr",
            regionMode: (s.region_mode || "gdpr") as "gdpr" | "ccpa" | "both",
          });
        }
      } catch (e) {
        if (!cancelled) setCustomizationLoading(false);
        // Keep defaults if customization does not exist yet.
        const app = appearanceFromCustomization(null);
        setAppearance(app);
        setLastSavedAppearance(app);
        // No saved customization yet, so English is the baseline the defaults below match.
        setLastSavedLangCode('en');
        setLastSavedContentSettings({
          title: "We value your privacy",
          acceptAll: "Accept",
          preferencesLabel: "Preference",
          preferenceTitle: "Cookie Preferences",
          preferenceMessage:
            "By clicking, you agree to store cookies on your device to enhance navigation, analyze usage, and support marketing.",
          closeButton: true,
          rejectButton: true,
          customizeButton: true,
          cookiePolicyLink: true,
          googlePrivacyLink: false,
          cookiePolicyLabel: "Privacy Policy",
          privacyPolicyUrl: "",
          gdpr: {
            message:
              "We use cookies to provide you with the best possible experience. They also allow us to analyze user behavior in order to constantly improve the website for you.",
            rejectAll: "Reject",
            saveMyPreferencesLabel: TRANSLATIONS.en.saveMyPreferences,
          },
          ccpa: {
            message:
              "We use cookies to provide you with the best possible experience. They also allow us to analyze user behavior in order to constantly improve the website for you.",
            doNotSellLabel: "Do Not Sell or Share My Personal Information",
            optOutTitle: TRANSLATIONS.en.optOutPreference,
            optOutMessage: TRANSLATIONS.en.ccpaOptOutPreferenceIntro,
            saveMyPreferencesLabel: TRANSLATIONS.en.saveMyPreferences,
            cancelLabel: TRANSLATIONS.en.cancel,
          },
          categories: makeDefaultCategories('en'),
        });
        const fbDefault: FloatingButtonState = {
          enabled: true,
          position: "left",
        };
        setFloatingButton(fbDefault);
        setLastSavedFloatingButton(fbDefault);
        setRegionalLanguages(DEFAULT_REGIONAL_LANGUAGES);
        setLastSavedRegionalLanguages(DEFAULT_REGIONAL_LANGUAGES);
        setBannerRegion(DEFAULT_BANNER_REGION);
        setLastSavedBannerRegion(DEFAULT_BANNER_REGION);
        setGcmSupport(true);
        setGcmTagsBeforeConsent(true);
        setLastSavedGcmMode("11");
        setHideBranding(false);
        setLastSavedHideBranding(false);
        setLastPublishedBothFocus(bothContentFocusRef.current);
        const s = siteRef.current;
        if (s) {
          setLastPublishedRegulation({
            bannerType: s.banner_type === "iab" ? "iab" : s.banner_type === "ccpa" ? "ccpa" : "gdpr",
            regionMode: (s.region_mode || "gdpr") as "gdpr" | "ccpa" | "both",
          });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [site?.id, customizationReloadKey]);

  useEffect(() => {
    if (!publishSuccess) return;
    const id = window.setTimeout(() => setPublishSuccess(false), 8000);
    return () => window.clearTimeout(id);
  }, [publishSuccess]);

  const contentDirty = useMemo(
    () => {
      if (!lastSavedContentSettings) return false;
      return JSON.stringify(contentSettings) !== JSON.stringify(lastSavedContentSettings);
    },
    [contentSettings, lastSavedContentSettings],
  );

  /**
   * Swap every banner + preference-banner string to the picked language's defaults.
   *
   * All of the TEXT is replaced rather than merged: a half-translated banner (a German
   * heading over English category descriptions) is worse than either language on its own,
   * so switching is all-or-nothing. The non-linguistic settings in `contentSettings` are
   * carried over untouched — the privacy-policy URL and the four element toggles are
   * choices about the banner, not about its language, and resetting them on a language
   * switch would be a silent data loss the user never asked for.
   *
   * `applyLanguage` is the unguarded version; `handleLanguageChange` is what the dropdown
   * calls, and it asks first when the user has typed their own copy.
   */
  const applyLanguage = useCallback((code: string) => {
    setSelectedLangCode(code);
    setContentSettings((prev) => ({
      ...makeDefaultContentSettings(code),
      privacyPolicyUrl: prev.privacyPolicyUrl,
      closeButton: prev.closeButton,
      rejectButton: prev.rejectButton,
      customizeButton: prev.customizeButton,
      cookiePolicyLink: prev.cookiePolicyLink,
      googlePrivacyLink: prev.googlePrivacyLink,
    }));
  }, []);

  /**
   * True when the on-screen copy is still the untouched defaults of the current language.
   * Compared against freshly-built defaults rather than a stored flag so it stays right
   * after a reload, where nothing remembers whether the text was ever hand-edited.
   *
   * Only the fields a language switch would actually overwrite are compared — a set
   * privacy-policy URL or a flipped toggle survives the switch, so letting either of them
   * count as "edited" would pop the confirm dialog with nothing at stake.
   */
  const contentIsPristineForLang = useMemo(() => {
    const stripNonLinguistic = (c: typeof contentSettings) => {
      const text: Record<string, unknown> = { ...c };
      for (const k of NON_LINGUISTIC_CONTENT_KEYS) delete text[k];
      return text;
    };
    return (
      JSON.stringify(stripNonLinguistic(contentSettings)) ===
      JSON.stringify(stripNonLinguistic(makeDefaultContentSettings(selectedLangCode)))
    );
  }, [contentSettings, selectedLangCode]);

  const handleLanguageChange = useCallback(
    (code: string) => {
      if (code === selectedLangCode) return;
      // An IAB banner has no editable copy — its text comes from the IAB string
      // table and the GVL — so the language is the only thing that changes.
      // Deliberately NOT routed through applyLanguage(): that rewrites the
      // GDPR/CCPA copy in `contentSettings`, which is not on screen in IAB mode
      // and must not be silently retranslated and then persisted on Publish.
      if (iabEnabled) {
        setSelectedLangCode(code);
        return;
      }
      // Nothing of the user's would be lost, so skip the prompt.
      if (contentIsPristineForLang) {
        applyLanguage(code);
        return;
      }
      setPendingLangCode(code);
    },
    [applyLanguage, contentIsPristineForLang, iabEnabled, selectedLangCode],
  );

  /**
   * Google Consent Mode template: the default heading, purpose statement and Accept label of
   * the current language, plus the Google privacy link. Customize is forced on because the
   * link lives in the preferences panel. Only the GDPR notice copy is replaced — the
   * privacy-policy URL, other toggles and category text are left as the user set them.
   */
  const applyGoogleConsentModeTemplate = useCallback(() => {
    const T = TRANSLATIONS[selectedLangCode] || TRANSLATIONS.en;
    const copyEdited =
      contentSettings.title !== T.title ||
      contentSettings.acceptAll !== T.acceptAll ||
      contentSettings.gdpr.message !== T.description;
    if (
      copyEdited &&
      typeof window !== "undefined" &&
      !window.confirm(
        "Applying the Google Consent Mode template replaces your banner title, message and Accept button text with the template text. Continue?",
      )
    ) {
      return;
    }
    setContentSettings((prev) => ({
      ...prev,
      title: T.title,
      acceptAll: T.acceptAll,
      customizeButton: true,
      googlePrivacyLink: true,
      gdpr: { ...prev.gdpr, message: T.description },
    }));
  }, [contentSettings, selectedLangCode]);

  const confirmLanguageChange = useCallback(() => {
    if (pendingLangCode) applyLanguage(pendingLangCode);
    setPendingLangCode(null);
  }, [applyLanguage, pendingLangCode]);

  const langDirty = useMemo(() => {
    if (lastSavedLangCode === null) return false;
    return selectedLangCode !== lastSavedLangCode;
  }, [selectedLangCode, lastSavedLangCode]);

  const floatingDirty = useMemo(() => {
    if (!lastSavedFloatingButton) return false;
    return JSON.stringify(floatingButton) !== JSON.stringify(lastSavedFloatingButton);
  }, [floatingButton, lastSavedFloatingButton]);

  const regionalDirty = useMemo(() => {
    if (!lastSavedRegionalLanguages) return false;
    if (JSON.stringify(regionalLanguages) !== JSON.stringify(lastSavedRegionalLanguages)) return true;
    if (BANNER_REGION_LIVE && lastSavedBannerRegion !== null && bannerRegionKey(bannerRegion) !== bannerRegionKey(lastSavedBannerRegion)) return true;
    if (GCM_CARD_LIVE && lastSavedGcmDebug !== null && gcmDebug !== lastSavedGcmDebug) return true;
    if (GCM_CARD_LIVE && lastSavedGcmMode !== null && `${gcmSupport ? 1 : 0}${gcmTagsBeforeConsent ? 1 : 0}` !== lastSavedGcmMode) return true;
    if (!BANNER_LANGUAGES_LIVE) return false;
    return !!lastSavedPageLanguages && JSON.stringify(pageLanguages) !== JSON.stringify(lastSavedPageLanguages);
  }, [regionalLanguages, lastSavedRegionalLanguages, pageLanguages, lastSavedPageLanguages, bannerRegion, lastSavedBannerRegion, gcmDebug, lastSavedGcmDebug, gcmSupport, gcmTagsBeforeConsent, lastSavedGcmMode]);


  const appearanceDirty = useMemo(() => {
    if (!lastSavedAppearance) return false;
    return JSON.stringify(appearance) !== JSON.stringify(lastSavedAppearance);
  }, [appearance, lastSavedAppearance]);

  const brandingDirty = useMemo(() => {
    if (lastSavedHideBranding === null) return false;
    return hideBranding !== lastSavedHideBranding;
  }, [hideBranding, lastSavedHideBranding]);

  /** GDPR+CCPA: switching preview/content tab should allow Publish (CDN gets full translations; user may publish to refresh). */
  const bothFocusDirty = useMemo(
    () =>
      consentType === "both" && bothContentFocus !== lastPublishedBothFocus,
    [consentType, bothContentFocus, lastPublishedBothFocus],
  );

  /** General tab: user picked a different banner template than what was last published. */
  const regulationDirty = useMemo(() => {
    if (!lastPublishedRegulation || !currentRegulationSnapshot) return false;
    return (
      currentRegulationSnapshot.bannerType !== lastPublishedRegulation.bannerType ||
      currentRegulationSnapshot.regionMode !== lastPublishedRegulation.regionMode
    );
  }, [currentRegulationSnapshot, lastPublishedRegulation]);

  useEffect(() => {
    if (
      publishSuccess &&
      (contentDirty || floatingDirty || regionalDirty || appearanceDirty || brandingDirty || bothFocusDirty || regulationDirty || langDirty)
    ) {
      setPublishSuccess(false);
    }
  }, [
    contentDirty,
    floatingDirty,
    regionalDirty,
    appearanceDirty,
    brandingDirty,
    bothFocusDirty,
    regulationDirty,
    langDirty,
    publishSuccess,
  ]);

  useEffect(() => {
    if (
      saveSuccess &&
      (contentDirty || floatingDirty || regionalDirty || appearanceDirty || brandingDirty || bothFocusDirty || regulationDirty || langDirty)
    ) {
      setSaveSuccess(false);
    }
  }, [
    contentDirty,
    floatingDirty,
    regionalDirty,
    appearanceDirty,
    brandingDirty,
    bothFocusDirty,
    regulationDirty,
    langDirty,
    saveSuccess,
  ]);

  const hasUnsavedChanges =
    contentDirty ||
    floatingDirty ||
    regionalDirty ||
    appearanceDirty ||
    brandingDirty ||
    bothFocusDirty ||
    regulationDirty ||
    langDirty;

  const applyPersistSuccessState = useCallback(() => {
    setLastSavedContentSettings(contentSettings);
    setLastSavedLangCode(selectedLangCode);
    setLastSavedFloatingButton(floatingButton);
    setLastSavedRegionalLanguages(regionalLanguages);
    setLastSavedPageLanguages(pageLanguages);
    setLastSavedGcmDebug(gcmDebug);
    setLastSavedGcmMode(`${gcmSupport ? 1 : 0}${gcmTagsBeforeConsent ? 1 : 0}`);
    setLastSavedBannerRegion(bannerRegion);
    setLastSavedAppearance(appearance);
    setLastSavedHideBranding(hideBranding);
    setLastPublishedBothFocus(bothContentFocus);
    if (currentRegulationSnapshot) {
      setLastPublishedRegulation(currentRegulationSnapshot);
    }
    setCustomizationBase((prev: any) => ({
      ...(prev || {}),
      position: appearance.layout.alignment,
      backgroundColor: appearance.colors.bannerBg,
      textColor: appearance.colors.textColor,
      headingColor: appearance.colors.headingColor,
      acceptButtonBg: appearance.colors.buttonColor,
      acceptButtonText: appearance.colors.buttonTextColor,
      rejectButtonBg: (prev as any)?.rejectButtonBg || appearance.colors.buttonColor,
      rejectButtonText: (prev as any)?.rejectButtonText || appearance.colors.buttonTextColor,
      customiseButtonBg: appearance.colors.preferencesButtonBg,
      customiseButtonText: appearance.colors.preferencesButtonText,
      saveButtonBg: appearance.colors.savePreferencesButtonBg,
      saveButtonText: appearance.colors.savePreferencesButtonText,
      contentEditedFromWebapp: true,
      bannerBorderRadius: pxBorderRadiusToRem(appearance.layout.borderRadius),
      hideBranding: hideBranding ? 1 : 0,
      buttonBorderRadius: pxBorderRadiusToRem(appearance.layout.buttonRadius),
      privacyPolicyUrl: contentSettings.privacyPolicyUrl || "",
      translations: {
        ...((prev && prev.translations) || {}),
        config: {
          ...((prev && prev.translations && prev.translations.config) || {}),
          bannerLayoutVisual: appearance.layout.position,
          googlePrivacyLink: contentSettings.googlePrivacyLink ? "1" : "0",
            // Quebec / Brazil local language (RegionalLanguagesCard); the worker applies it + the plan.
            regionalLanguages,
            // Banner languages (PageLanguagesCard); the worker applies it + the plan. Not sent
            // while the card is switched off, so stored values are left untouched.
            ...(BANNER_LANGUAGES_LIVE ? { pageLanguages } : {}),
            // Banner region (BannerRegionCard): where the GDPR / CCPA banner is shown. Read by
            // cdnM.js. Not sent while the card is switched off.
            ...(BANNER_REGION_LIVE ? { bannerRegion: serializeBannerRegion(bannerRegion) } : {}),
            // Google Consent Mode card: debug "1" = on; support / tags-before-consent "0"/"1"
            // (both "1" = Advanced, tags "0" = Basic, support "0" = Off). Read by cdnM.js.
            // Not sent while the card is switched off, so stored values are left untouched.
            ...(GCM_CARD_LIVE
              ? {
                  gcmDebug: gcmDebug ? "1" : "0",
                  gcmSupport: gcmSupport ? "1" : "0",
                  gcmTagsBeforeConsent: gcmTagsBeforeConsent ? "1" : "0",
                }
              : {}),
        },
        en: {
          ...(((prev && prev.translations && prev.translations.en) || {})),
          // The banner's language. The runtime reads translations.en.languageSelected
          // (cdnM.js) to pick its section labels, so it has to be written back here or a
          // language switch would be lost on reload and never reach the live banner.
          languageSelected: selectedLangCode,
          title: contentSettings.title,
          acceptAll: contentSettings.acceptAll,
          description: contentSettings.gdpr.message,
          ccpaDescription: contentSettings.ccpa.message,
          rejectAll: contentSettings.gdpr.rejectAll,
          customise: contentSettings.preferencesLabel,
          doNotSell: contentSettings.ccpa.doNotSellLabel,
          cookiePreferences: contentSettings.preferenceTitle,
          managePreferences: contentSettings.preferenceMessage,
          optOutPreference: contentSettings.ccpa.optOutTitle,
          ccpaOptOutPreferenceIntro: contentSettings.ccpa.optOutMessage,
          cancel: contentSettings.ccpa.cancelLabel,
          saveMyPreferences: contentSettings.gdpr.saveMyPreferencesLabel || contentSettings.ccpa.saveMyPreferencesLabel,
          ccpaSaveMyPreferences: contentSettings.ccpa.saveMyPreferencesLabel,
          privacyPolicy: contentSettings.cookiePolicyLabel || "Privacy Policy",
          closeButtonEnabled: contentSettings.closeButton ? "1" : "0",
          rejectButtonEnabled: contentSettings.rejectButton ? "1" : "0",
          customizeButtonEnabled: contentSettings.customizeButton ? "1" : "0",
          cookiePolicyLinkEnabled: contentSettings.cookiePolicyLink ? "1" : "0",
          floatingButtonEnabled: floatingButton.enabled ? "1" : "0",
          floatingButtonPosition: floatingButton.position,
          bannerFontFamily: appearance.type.font,
          bannerFontWeight: weightLabelToNumeric(appearance.type.weight),
          bannerTextAlign: appearance.type.alignment,
          bannerLayoutVisual: appearance.layout.position,
          bannerEntranceAnimation: appearance.layout.animation,
          compliance: consentType === 'both' ? 'BOTH' : consentType === 'ccpa' ? 'CCPA' : 'GDPR',
          isIab: iabEnabled,
          isGoogleAc: iabEnabled && googleAcEnabled,
          essential: contentSettings.categories.necessary.name,
          essentialDescription: contentSettings.categories.necessary.description,
          analytics: contentSettings.categories.analytics.name,
          analyticsDescription: contentSettings.categories.analytics.description,
          marketing: contentSettings.categories.marketing.name,
          marketingDescription: contentSettings.categories.marketing.description,
          preferences: contentSettings.categories.preferences.name,
          preferencesDescription: contentSettings.categories.preferences.description,
          alwaysActive: contentSettings.categories.alwaysActiveLabel,
        },
      },
    }));
    setPreviewRevision((r) => r + 1);
    void refresh({ showLoading: false });
  }, [
    appearance,
    bothContentFocus,
    consentType,
    contentSettings,
    currentRegulationSnapshot,
    floatingButton,
    regionalLanguages,
    pageLanguages,
    gcmDebug,
    gcmSupport,
    gcmTagsBeforeConsent,
    bannerRegion,
    hideBranding,
    iabEnabled,
    googleAcEnabled,
    selectedLangCode,
    refresh,
  ]);

  /**
   * Prefer what the server actually said.
   *
   * saveBannerCustomization() throws `new Error(data.error || ...)` (lib/client-api.ts),
   * so a refusal arrives here carrying its own explanation — but both handlers used to
   * discard it for "Something went wrong, please try again". For the one refusal a
   * customer is most likely to hit, an ended plan (HTTP 402, SUBSCRIPTION_ENDED), that
   * advice is actively wrong: retrying can never succeed, and the real message tells them
   * exactly what to do instead. Fall back to the generic line only for a genuinely
   * unexplained failure, e.g. the network dropping.
   */
  const messageFor = (e: unknown, action: "saving" | "publishing") => {
    const msg = e instanceof Error ? e.message?.trim() : "";
    // A bare "…failed: 500" is the client's own fallback, not something worth showing.
    if (msg && !/failed:\s*\d+$/i.test(msg)) return msg;
    return `Something went wrong while ${action}. Please try again.`;
  };

  const persistBannerCustomization = async () => {
    if (!site?.id) return;
    // Never save while the saved banner failed to load (the form would be defaults) or is still loading.
    if (customizationLoadError || customizationLoading) {
      throw new Error("Your saved banner settings haven't loaded, so nothing was saved. Reload the settings and try again.");
    }
    const snap = currentRegulationSnapshot;
    const isIab = iabEnabled;
    const rm = snap?.regionMode ?? 'gdpr';
    const compliance = isIab || rm === 'both' ? ['gdpr', 'us'] : rm === 'ccpa' ? ['us'] : ['gdpr'];
    await saveBannerCustomization({
      siteId: String(site.id),
      compliance,
      customization: {
        ...(customizationBase || {}),
        position: appearance.layout.alignment,
        backgroundColor: appearance.colors.bannerBg,
        textColor: appearance.colors.textColor,
        headingColor: appearance.colors.headingColor,
        acceptButtonBg: appearance.colors.buttonColor,
        acceptButtonText: appearance.colors.buttonTextColor,
        rejectButtonBg: (customizationBase as any)?.rejectButtonBg || appearance.colors.buttonColor,
        rejectButtonText: (customizationBase as any)?.rejectButtonText || appearance.colors.buttonTextColor,
        customiseButtonBg: appearance.colors.preferencesButtonBg,
        customiseButtonText: appearance.colors.preferencesButtonText,
        saveButtonBg: appearance.colors.savePreferencesButtonBg,
        saveButtonText: appearance.colors.savePreferencesButtonText,
        contentEditedFromWebapp: true,
        bannerBorderRadius: pxBorderRadiusToRem(appearance.layout.borderRadius),
          buttonBorderRadius: pxBorderRadiusToRem(appearance.layout.buttonRadius),
        bannerLogoPosition: floatingButton.position,
        showBannerLogo: floatingButton.enabled ? 1 : 0,
        hideBranding: hideBranding ? 1 : 0,
        centerAnimationDirection: appearance.layout.animation,
        privacyPolicyUrl: contentSettings.privacyPolicyUrl || "",
        translations: {
          ...((customizationBase && customizationBase.translations) || {}),
          config: {
            ...((customizationBase && customizationBase.translations && customizationBase.translations.config) || {}),
            bannerLayoutVisual: appearance.layout.position,
            bannerFontFamily: appearance.type.font,
            bannerFontWeight: weightLabelToNumeric(appearance.type.weight),
            bannerTextAlign: appearance.type.alignment,
            bannerEntranceAnimation: appearance.layout.animation,
            closeButtonEnabled: contentSettings.closeButton ? "1" : "0",
            rejectButtonEnabled: contentSettings.rejectButton ? "1" : "0",
            customizeButtonEnabled: contentSettings.customizeButton ? "1" : "0",
            cookiePolicyLinkEnabled: contentSettings.cookiePolicyLink ? "1" : "0",
            // Read by the runtime (cdnM.js gPL()) — config only, never translations.en.
            googlePrivacyLink: contentSettings.googlePrivacyLink ? "1" : "0",
            // Quebec / Brazil local language (RegionalLanguagesCard); the worker applies it + the plan.
            regionalLanguages,
            // Banner languages (PageLanguagesCard); the worker applies it + the plan. Not sent
            // while the card is switched off, so stored values are left untouched.
            ...(BANNER_LANGUAGES_LIVE ? { pageLanguages } : {}),
            // Banner region (BannerRegionCard): where the GDPR / CCPA banner is shown. Read by
            // cdnM.js. Not sent while the card is switched off.
            ...(BANNER_REGION_LIVE ? { bannerRegion: serializeBannerRegion(bannerRegion) } : {}),
            // Google Consent Mode card: debug "1" = on; support / tags-before-consent "0"/"1"
            // (both "1" = Advanced, tags "0" = Basic, support "0" = Off). Read by cdnM.js.
            // Not sent while the card is switched off, so stored values are left untouched.
            ...(GCM_CARD_LIVE
              ? {
                  gcmDebug: gcmDebug ? "1" : "0",
                  gcmSupport: gcmSupport ? "1" : "0",
                  gcmTagsBeforeConsent: gcmTagsBeforeConsent ? "1" : "0",
                }
              : {}),
            floatingButtonEnabled: floatingButton.enabled ? "1" : "0",
            floatingButtonPosition: floatingButton.position,
          },
          en: {
            ...(((customizationBase && customizationBase.translations && customizationBase.translations.en) || {})),
            // See the note on the other payload: the runtime keys its section labels off
            // this, so it must be persisted alongside the translated strings.
            languageSelected: selectedLangCode,
            title: contentSettings.title,
            acceptAll: contentSettings.acceptAll,
            description: contentSettings.gdpr.message,
            ccpaDescription: contentSettings.ccpa.message,
            rejectAll: contentSettings.gdpr.rejectAll,
            customise: contentSettings.preferencesLabel,
            doNotSell: contentSettings.ccpa.doNotSellLabel,
            cookiePreferences: contentSettings.preferenceTitle,
            managePreferences: contentSettings.preferenceMessage,
            optOutPreference: contentSettings.ccpa.optOutTitle,
            ccpaOptOutPreferenceIntro: contentSettings.ccpa.optOutMessage,
            cancel: contentSettings.ccpa.cancelLabel,
            saveMyPreferences: contentSettings.gdpr.saveMyPreferencesLabel || contentSettings.ccpa.saveMyPreferencesLabel,
            ccpaSaveMyPreferences: contentSettings.ccpa.saveMyPreferencesLabel,
            privacyPolicy: contentSettings.cookiePolicyLabel || "Privacy Policy",
            closeButtonEnabled: contentSettings.closeButton ? "1" : "0",
            rejectButtonEnabled: contentSettings.rejectButton ? "1" : "0",
            customizeButtonEnabled: contentSettings.customizeButton ? "1" : "0",
            cookiePolicyLinkEnabled: contentSettings.cookiePolicyLink ? "1" : "0",
            floatingButtonEnabled: floatingButton.enabled ? "1" : "0",
            floatingButtonPosition: floatingButton.position,
            bannerFontFamily: appearance.type.font,
            bannerFontWeight: weightLabelToNumeric(appearance.type.weight),
            bannerTextAlign: appearance.type.alignment,
            bannerLayoutVisual: appearance.layout.position,
            bannerEntranceAnimation: appearance.layout.animation,
            compliance: consentType === 'both' ? 'BOTH' : consentType === 'ccpa' ? 'CCPA' : 'GDPR',
            isIab: iabEnabled,
            ...(iabEnabled ? { iab_enabled: true } : { iab_enabled: false }),
            isGoogleAc: iabEnabled && googleAcEnabled,
            googleAdditionalConsent: iabEnabled && googleAcEnabled,
            essential: contentSettings.categories.necessary.name,
            essentialDescription: contentSettings.categories.necessary.description,
            analytics: contentSettings.categories.analytics.name,
            analyticsDescription: contentSettings.categories.analytics.description,
            marketing: contentSettings.categories.marketing.name,
            marketingDescription: contentSettings.categories.marketing.description,
            preferences: contentSettings.categories.preferences.name,
            preferencesDescription: contentSettings.categories.preferences.description,
            alwaysActive: contentSettings.categories.alwaysActiveLabel,
          },
        },
      },
    });
    applyPersistSuccessState();
  };

  // A site whose own plan has ended is read-only: its banner is no longer served, so
  // there is nothing for an edit to take effect on. The worker enforces this and returns
  // 402 SUBSCRIPTION_ENDED; checking here too means the customer is told why up front
  // instead of losing their edits to a generic "something went wrong".
  const subEnded = siteSubscriptionHasEnded(site);

  const handleSaveChanges = async () => {
    if (!site?.id || !hasUnsavedChanges) return;
    if (subEnded) {
      setPublishError("Your plan has ended, so the banner can no longer be edited. Choose a plan to start again.");
      return;
    }
    try {
      setPersistKind("save");
      setSavingContent(true);
      setPublishError(null);
      setSaveSuccess(false);
      setPublishSuccess(false);
      await persistBannerCustomization();
      setSaveSuccess(true);
    } catch (e) {
      setPublishError(messageFor(e, "saving"));
    } finally {
      setSavingContent(false);
      setPersistKind(null);
    }
  };

  const handlePublishChanges = async () => {
    if (!site?.id) return;
    try {
      setPersistKind("publish");
      setSavingContent(true);
      setPublishError(null);
      setPublishSuccess(false);
      setSaveSuccess(false);
      await persistBannerCustomization();
      setPublishSuccess(true);
      // PostHog: banner went live from the webapp (lifecycle: install_verified → published).
      // Mirrors the Webflow backend handler, which fires both events on save.
      try {
        const phBannerType = iabEnabled ? "iab" : consentType;
        analytics.bannerCustomized(String(site.id), site.domain ?? undefined, phBannerType);
        analytics.bannerPublished(String(site.id), site.domain ?? undefined, phBannerType);
      } catch { /* analytics must never block publish */ }
    } catch (e) {
      setPublishError(messageFor(e, "publishing"));
    } finally {
      setSavingContent(false);
      setPersistKind(null);
    }
  };

  // Stable callbacks for the memoised <ConsentPreview>. handleSaveChanges / handlePublishChanges are
  // recreated every render (they close over editor state), which would defeat React.memo. The ref is
  // refreshed after every render, so a click always runs the LATEST handler: never a stale closure.
  const previewActionsRef = useRef({ save: handleSaveChanges, publish: handlePublishChanges });
  useEffect(() => {
    previewActionsRef.current = { save: handleSaveChanges, publish: handlePublishChanges };
  });
  const stableSaveChanges = useCallback(() => previewActionsRef.current.save(), []);
  const stablePublishChanges = useCallback(() => previewActionsRef.current.publish(), []);
  const openInstallModal = useCallback(() => setShowInstallModal(true), []);

  useEffect(() => {
    if (!saveSuccess) return;
    const id = window.setTimeout(() => setSaveSuccess(false), 4000);
    return () => window.clearTimeout(id);
  }, [saveSuccess]);

  const [showIabUpgrade, setShowIabUpgrade] = useState(false);
  const iabUpgradeRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!showIabUpgrade) return;
    function handleClick(e: MouseEvent) {
      if (iabUpgradeRef.current && !iabUpgradeRef.current.contains(e.target as Node)) {
        setShowIabUpgrade(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [showIabUpgrade]);

  const iabSessionKey = useMemo(() => {
    const sid = String(site?.id || siteId || "").trim();
    return sid ? `cb_iab_enabled:${sid}` : "";
  }, [site?.id, siteId]);

  // Clear this site's IAB sessionStorage key when leaving the page so switching
  // back always re-derives the toggle from the backend banner_type, not stale storage.
  useEffect(() => {
    return () => {
      try {
        if (typeof window !== "undefined" && iabSessionKey) {
          window.sessionStorage.removeItem(iabSessionKey);
        }
      } catch { /* ignore */ }
    };
  }, [iabSessionKey]);

  // Preserve IAB toggle state per-site across dashboard navigation (sessionStorage).
  // This is intentionally "session" scope (not permanent) so it survives tab changes but resets on browser close.
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!iabSessionKey) return;

    const stored = window.sessionStorage.getItem(iabSessionKey);
    const fromSite = String((site as any)?.banner_type || (site as any)?.bannerType || "").toLowerCase();

    // DB is source of truth when it disagrees with sessionStorage.
    // If the Webflow app reset IAB (banner_type → 'gdpr'/'ccpa'), clear the stale "1" in session.
    if (fromSite !== 'iab' && stored === "1") {
      setIabEnabled(false);
      setIabHydrated(true);
      return;
    }

    if (stored === "1" || stored === "0") {
      setIabEnabled(stored === "1");
      setIabHydrated(true);
      return;
    }

    // Fallback to backend site state when there is no session override yet.
    if (fromSite === "iab") {
      setIabEnabled(true);
    }
    setIabHydrated(true);
  }, [iabSessionKey, site]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!iabSessionKey) return;
    if (!iabHydrated) return;
    window.sessionStorage.setItem(iabSessionKey, iabEnabled ? "1" : "0");
  }, [iabEnabled, iabSessionKey, iabHydrated]);
  const isToggleEnabled =site?.planId==="growth" || site?.planId==="essential";
  // Banner languages (extra page languages): Growth only. Every plan keeps the 9-language
  // "Select Language" dropdown in the Content tab. Off entirely until BANNER_LANGUAGES_LIVE.
  const canUsePageLanguages = BANNER_LANGUAGES_LIVE && site?.planId === "growth" && !subEnded;
  // The language preview belongs to the Banner languages card: drop it when the user
  // leaves the General tab, switches to IAB, or the language is no longer selected.
  useEffect(() => {
    if (!previewPageLang) return;
    if (
      active !== "General" ||
      iabEnabled ||
      !canUsePageLanguages ||
      !pageLanguages.languages.includes(previewPageLang)
    ) {
      setPreviewPageLang(null);
    }
  }, [previewPageLang, active, iabEnabled, canUsePageLanguages, pageLanguages]);
  // Free plan should not have access to Content/Layout/Type sections.
  useEffect(() => {
    if (!isFreePlan) return;
    if (active === "Content" || active === "Layout" || active === "Colors" || active === "Type") {
      setActive("General");
    }
  }, [active, isFreePlan]);
  const sitePlanId = sites.find((s: any) => String(s?.id) === String(activeSiteId))?.planId;
  const resolvedPlanId = sitePlanId || effectivePlanId || "";
  /** Removing ConsentBit branding is a Growth-plan feature. */
  /** Banner region is Growth only. The site's own live plan, as the worker sees it
   *  (an ended subscription is served as free), not the account fallback. */
  const canUseBannerRegion = String(site?.planId || "").toLowerCase() === "growth" && !subEnded;
  const canRemoveBranding = String(resolvedPlanId).toLowerCase() === "growth";
  /** What the CDN will actually serve: the flag only takes effect on Growth. */
  const brandingHiddenInPreview = canRemoveBranding && hideBranding;
  // A downgrade leaves hideBranding=1 on the row while the worker has already gone back
  // to serving the footer. Follow the worker so the editor never claims an entitlement
  // the site no longer has, and clear the baseline too so this does not read as an edit.
  useEffect(() => {
    if (canRemoveBranding) return;
    setHideBranding(false);
    setLastSavedHideBranding((prev) => (prev === true ? false : prev));
  }, [canRemoveBranding, hideBranding]);

  return (
    <div className="relative border-t overflow-x-hidden border-[#00000010] mt-0.25 grid xl:grid-cols-[172px_minmax(420px,454px)_minmax(0,1fr)]   grid-cols-[172px_minmax(0,1fr)]">
      {/* Save/publish failures use the dashboard's standard error toast, the same one the
          scan page and domain list already use. They previously rendered in a 260px inline
          box beside the Publish button, which was fine for a short line but wrapped a real
          message like "Your plan has ended…" to three lines and crowded the Next button.
          Top-centre, 600px, auto-dismissing — consistent with the rest of the dashboard. */}
      {publishError && (
        <ErrorPopup
          message={publishError}
          onClose={() => setPublishError(null)}
          // Longer than the 3s default: these are sentences to act on, not confirmations.
          duration={6000}
        />
      )}
      <Sidebar
        active={active}
        setActive={setActive}
        effectivePlanId={resolvedPlanId}
        isLegacy={isLegacySite}
        iabEnabled={iabEnabled}
      />
      {/* Settings tab: full-width page (cross-domain consent), no editor column or preview. */}
      {SHOW_BANNER_SETTINGS && active === "Settings" && (
        // No inner scroll box: the page itself scrolls (an h-screen box under the header gave two scrollbars).
        <div className="xl:col-span-2 min-w-0 bg-white">
          <SettingsSubPages siteId={String(site?.id || siteId || "")} siteUrl={String(site?.domain || "")} />
        </div>
      )}
      {/* Panel toggle — only visible at lg (1024-1279px) */}
      <button
        type="button"
        onClick={() => setEditorOpen((o) => !o)}
        aria-label={editorOpen ? 'Hide editor panel' : 'Show editor panel'}
        className={`${
          isOverlayMode && active !== "Settings" ? 'flex' : 'hidden'
        } absolute z-40 top-24 items-center justify-center h-12 w-5 bg-white border border-[#e5e5e5] rounded-r-md hover:bg-gray-50 shadow-sm transition-[left] duration-300`}
        style={{ left: editorOpen ? '620px' : '172px' }}
      >
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#374151" strokeWidth="2">
          <path
            d={editorOpen ? 'M15 18l-6-6 6-6' : 'M9 6l6 6-6 6'}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      <div
        className={`${active === "Settings" ? "!hidden " : ""}w-full h-screen overflow-y-auto px-5.5 py-10 space-y-5 border-r border-[#00000010]`}
        style={
          isOverlayMode
            ? {
                position: 'absolute',
                top: 0,
                left: '172px',
                width: '454px',
                zIndex: 30,
                background: '#fff',
                boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1), 0 4px 6px -2px rgba(0,0,0,0.05)',
                transform: editorOpen ? 'translateX(0)' : 'translateX(calc(-100% - 172px))',
                transition: 'transform 300ms',
                pointerEvents: editorOpen ? 'auto' : 'none',
              }
            : undefined
        }
      >
        {/* Consent Template Card */}
        {active === "General" && (
          <div>
            <div className="bg-[#f9f9fa] border border-[#e5e5e5] rounded-lg p-4 mb-4.25">
              <p className="font-semibold text-base text-black mb-3">
                Consent template
              </p>

              <div className="relative mb-5">
                <RegulationSelector
                  site={site}
                  // Only disable dropdown while we're actively saving banner settings.
                  // Session-level loading can cause the whole dropdown to appear "stuck disabled".
                  loading={false}
                  disabled={iabEnabled}
                  // The site's own live plan (same rule as the header's "Upgrade to Pro"): the session
                  // plan falls back to the account's paid plan, and an ended plan keeps its planId.
                  effectivePlanId={isToggleEnabled && !subEnded ? String(site?.planId) : "free"}
                  onChange={handleRegulationChange}
                />
              </div>

              <p className="text-[15px] leading-[22px] text-black tracking-tight">
                {mounted && iabEnabled
                  ? "The selected template supports IAB TCF v2.3 — a standardised framework for managing vendor consent across the EU/EEA."
                  : mounted && consentType === "ccpa"
                  ? "The selected template (opt-out banner) supports CCPA/CPRA (California), VCDPA (Virginia), CPA (Colorado), CTDPA (Connecticut), & UCPA (Utah)."
                  : mounted && consentType === "both"
                  ? "The selected template shows an opt-in banner for GDPR (EU/EEA), UK GDPR, ePrivacy Directive, LGPD (Brazil), PDPA (Thailand), & POPIA (South Africa), and an opt-out banner for CCPA/CPRA (California), VCDPA (Virginia), CPA (Colorado), CTDPA (Connecticut), & UCPA (Utah)."
                  : "The selected template (opt-in banner) supports GDPR (EU/EEA), UK GDPR, ePrivacy Directive, LGPD (Brazil), PDPA (Thailand), & POPIA (South Africa)."}
              </p>
            </div>

            {/* Banner region: Growth plan only (locked with an upgrade prompt otherwise);
                GDPR, CCPA and GDPR + CCPA (not IAB). Same rule as the worker (cdnM.js).
                NOT LIVE: off until BANNER_REGION_LIVE is true (bannerLanguagesSwitch.ts). */}
            {BANNER_REGION_LIVE && !iabEnabled && (
              <BannerRegionCard
                value={bannerRegion}
                onChange={setBannerRegion}
                consentType={consentType}
                locked={!canUseBannerRegion}
                onUpgrade={() => {
                  analytics.upgradeCtaClicked("cookie_banner_region", String(siteId), resolvedPlanId);
                  router.push(`/dashboard/${siteId}/upgrade`);
                }}
              />
            )}

            {/* Essential/Growth only, and hidden while the IAB TCF banner is selected. */}
            {isToggleEnabled && !iabEnabled && (
              <RegionalLanguagesCard
                value={regionalLanguages}
                onChange={setRegionalLanguages}
                isPaidPlan={isToggleEnabled}
                iabActive={iabEnabled}
                onUpgrade={() => router.push(`/dashboard/${siteId}/upgrade`)}
              />
            )}

            {/* Banner languages: main language (all plans) + extra page languages (Growth,
                max 10). Hidden under IAB. NOT LIVE: off until BANNER_LANGUAGES_LIVE is true
                (bannerLanguagesSwitch.ts). */}
            {BANNER_LANGUAGES_LIVE && !iabEnabled && (
              <PageLanguagesCard
                value={pageLanguages}
                onChange={setPageLanguages}
                publishedLang={selectedLangCode}
                isPaidPlan={canUsePageLanguages}
                onUpgrade={() => router.push(`/dashboard/${siteId}/upgrade`)}
                mainLanguageOptions={LANGUAGE_OPTIONS}
                onMainLanguageChange={handleLanguageChange}
                previewLang={previewPageLang}
                onPreview={setPreviewPageLang}
              />
            )}

            {/* IAB Support Card */}
       

<div className="bg-[#f9f9fa] border border-[#e5e5e5] rounded-lg p-4">
  <p className="font-semibold text-base text-black mb-4">
    Support IAB TCF v2.3
  </p>

  <div className="flex items-center justify-between">
    <p className="text-xs text-black tracking-tight">
      Enable IAB TCF Support
    </p>

    {/* Toggle + Upgrade card Wrapper */}
    <div ref={iabUpgradeRef} className="relative">

      {/* Toggle */}
      <div
        className={`relative ${
          !isToggleEnabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"
        }`}
        onClick={async () => {
          if (!isToggleEnabled) { setShowIabUpgrade(true); return; }
          // Persist immediately on user action (don't wait for effects),
          // so switching pages/tabs right after toggling keeps the state.
          try {
            if (typeof window !== "undefined" && iabSessionKey) {
              window.sessionStorage.setItem(iabSessionKey, iabEnabled ? "0" : "1");
            }
          } catch {
            // ignore
          }
          setIabHydrated(true);

          // Google AC is only valid while IAB is on — clear it when turning IAB off.
          if (iabEnabled) setGoogleAcEnabled(false);

          setIabEnabled((prev) =>{

             !prev && updateSiteBannerSettings({
      name: String(site.name || site.domain || ''),
      domain: String(site.domain || ''),
      organizationId: String(activeOrganizationId),
      bannerType: "iab",
      regionMode: "gdpr",
    }).catch((e) => {
    });

    prev && updateSiteBannerSettings({
      name: String(site.name || site.domain || ''),
      domain: String(site.domain || ''),
      organizationId: String(activeOrganizationId),
      bannerType: freePreviewBannerType,
      regionMode: freePreviewBannerType,
    }).catch((e) => {
    });
    
            
            return !prev
          });

        }}
      >
        <div
          className={`h-[22px] w-[42px] rounded-full transition ${
            iabEnabled ? "bg-[#007aff]" : "bg-[#d8d8d8]"
          }`}
        ></div>

        <div
          className={`absolute top-[2px] rounded-full w-[18px] h-[18px] bg-white transition ${
            iabEnabled ? "left-[21px]" : "left-[3px]"
          }`}
        ></div>
      </div>

      {/* Tooltip (only when disabled) */}
     {!isToggleEnabled && showIabUpgrade && (
  <div className="absolute right-0 top-[calc(100%+8px)] z-50">
    <div className="w-[222px] bg-white rounded-xl shadow-xl border border-gray-200 p-2 pt-4">
      <p className="font-semibold mb-1">Upgrade to Pro</p>
      <p className="text-sm text-[#1A5EA1] leading-relaxed mb-3">
        To enable this feature, please switch to the Essential or Growth plan.
      </p>
      <button
        onClick={() => { analytics.upgradeCtaClicked("cookie_banner_iab", String(siteId), resolvedPlanId); setShowIabUpgrade(false); router.push(`/dashboard/${siteId}/upgrade`); }}
        className="w-full h-[40px] flex items-center justify-center gap-3 bg-[#007AFF] hover:bg-blue-700 text-white text-[15px] font-semibold py-3.75 rounded-md transition"
      >
        Get Pro Plan
        <span><svg width="9" height="9" viewBox="0 0 9 9" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M9.37879e-05 4.99166V3.88766H6.69609L3.34809 0.767663L4.10409 -0.000336647L8.40009 4.09166V4.75166L4.10409 8.85566L3.34809 8.08766L6.67209 4.99166H9.37879e-05Z" fill="white"/></svg></span>
      </button>
    </div>
  </div>
)}
    </div>
  </div>
</div>

{/* Google Additional Consent Card — visible to all users; toggleable only when IAB is on. */}
<div className="bg-[#f9f9fa] border border-[#e5e5e5] rounded-lg p-4 mt-4">
  <p className="font-semibold text-base text-black mb-4">
    Google Additional Consent
  </p>

  <div className="flex items-center justify-between">
    <p className="text-xs text-black tracking-tight">
      {iabEnabled
        ? "Enable Google Additional Consent (AC) alongside IAB TCF"
        : "Enable IAB TCF Support first to use Google Additional Consent"}
    </p>

    {/* Toggle — locked unless IAB is enabled */}
    <div
      className={`relative ${
        iabEnabled ? "cursor-pointer" : "opacity-50 cursor-not-allowed"
      }`}
      onClick={() => {
        if (!iabEnabled) return;
        setGoogleAcEnabled((prev) => !prev);
      }}
    >
      <div
        className={`h-[22px] w-[42px] rounded-full transition ${
          iabEnabled && googleAcEnabled ? "bg-[#007aff]" : "bg-[#d8d8d8]"
        }`}
      ></div>

      <div
        className={`absolute top-[2px] rounded-full w-[18px] h-[18px] bg-white transition ${
          iabEnabled && googleAcEnabled ? "left-[21px]" : "left-[3px]"
        }`}
      ></div>
    </div>
  </div>
</div>

{/* Google Consent Mode — mode, status check + console debug toggle. NOT LIVE: off until
    GCM_CARD_LIVE is true (bannerLanguagesSwitch.ts). */}
{GCM_CARD_LIVE && (
<GoogleConsentModeCard
  siteId={String(site?.id || siteId || "")}
  debugEnabled={gcmDebug}
  onToggleDebug={() => setGcmDebug((v) => !v)}
  gcmSupport={gcmSupport}
  onToggleGcmSupport={() => setGcmSupport((v) => !v)}
  tagsBeforeConsent={gcmTagsBeforeConsent}
  onToggleTagsBeforeConsent={() => setGcmTagsBeforeConsent((v) => !v)}
  iabEnabled={iabEnabled}
/>
)}

          </div>
        )}
         {active === "Content" && (
          <>
            <div className="flex justify-end mb-3">
              <button
                type="button"
                // Reset goes back to the ENGLISH defaults and puts the dropdown back on
                // English — "reset" means the out-of-the-box banner, and the shipped
                // banner is English. Resetting into whatever language happened to be
                // selected would leave the user with no way back to the original.
                onClick={() => {
                  setSelectedLangCode("en");
                  // In IAB mode the GDPR/CCPA copy is neither shown nor editable,
                  // so Reset means "back to English" and nothing else — rewriting
                  // contentSettings here would discard edits the user made under a
                  // different template.
                  if (!iabEnabled) setContentSettings(makeDefaultContentSettings("en"));
                }}
                className="flex items-center gap-1.5 rounded-md border border-[#e5e5e5] bg-white px-3 py-1.5 text-xs text-[#374151] hover:bg-gray-50 hover:border-gray-300 transition"
              >
                <ResetIcon />
                Reset updates
              </button>
            </div>

            {/* Its own row above the two tabs: the language governs BOTH the Cookie Notice
                and the Preference Banner, so putting it inside either tab would imply it
                only applies to that half. Label + control styling is copied from the
                Title/Message fields in CookieNoticeAccordion2 so this reads as one of the
                same form controls.
                2026-12-02: once the Banner languages card is live (BANNER_LANGUAGES_LIVE),
                the language is picked in General → Banner languages → Main language (same
                handler) and this dropdown is hidden. It stays under IAB, where that card is
                hidden, and for as long as the card is switched off. */}
            {(iabEnabled || !BANNER_LANGUAGES_LIVE) && (
            <div className="space-y-2 mb-6">
              <label
                htmlFor="banner-language"
                className="block text-sm text-[#111827]"
                style={{ fontVariationSettings: "'opsz' 14" }}
              >
                Select Language
              </label>
              <div className="relative">
                <select
                  id="banner-language"
                  value={selectedLangCode}
                  onChange={(e) => handleLanguageChange(e.target.value)}
                  // pr-10 rather than px-4: the chevron sits in that gap, so a long
                  // language name can't run underneath it.
                  className="w-full h-12 pl-4 pr-10 appearance-none cursor-pointer bg-white border-[3px] rounded-lg focus:outline-none text-sm text-[#111827] border-[rgba(0,122,255,0.1)] focus:border-[#007aff]"
                  style={{ fontVariationSettings: "'opsz' 14" }}
                >
                  {LANGUAGE_OPTIONS.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.label}
                    </option>
                  ))}
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-4 flex items-center">
                  <svg className="w-4 h-4 text-[#111827]" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clipRule="evenodd" />
                  </svg>
                </div>
              </div>
            </div>
            )}

            {/* Everything below edits GDPR/CCPA copy. An IAB banner's wording is
                fixed by the framework — our IAB string table plus IAB's own Global
                Vendor List — so there is nothing here to type. The tab narrows to
                Reset and the language picker above, and the rest is hidden rather
                than disabled: a column of dead inputs reads as a bug. */}
            {!iabEnabled && (
            <>
            {/* Google Consent Mode template — GDPR copy only. The CCPA opt-out banner has no
                Marketing consent row, and IAB (hidden above) carries its own Google disclosure. */}
            {activeContentBannerType === "gdpr" && (
              <GoogleConsentModeTemplate
                enabled={contentSettings.googlePrivacyLink}
                customizeButton={contentSettings.customizeButton}
                onToggle={() =>
                  setContentSettings((prev) => ({ ...prev, googlePrivacyLink: !prev.googlePrivacyLink }))
                }
                onApplyTemplate={applyGoogleConsentModeTemplate}
              />
            )}

            {/* Cookie Notice / Preference Banner tabs */}
            <div className="w-full max-w-[409px] mx-auto">
              <div className="flex gap-1 p-1 bg-[#f1f1f3] rounded-lg">
                {([
                  { key: "notice", label: "Cookie Notice" },
                  { key: "preference", label: "Preference Banner" },
                ] as const).map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setContentTab(t.key)}
                    className={`flex-1 py-2 text-sm rounded-md transition ${
                      contentTab === t.key
                        ? "bg-white text-[#111827] shadow-sm font-medium"
                        : "text-[#6B7280] hover:text-[#111827]"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {contentTab === "notice" && (
            <CookieNoticeAccordion2
              regionalLanguages={isToggleEnabled ? regionalLanguages : undefined}
              key={activeContentBannerType}
              bannerType={activeContentBannerType}
              plain
              isOpen={openAccordionKey === "cookieNotice"}
              onToggle={(nextOpen) => setOpenAccordionKey(nextOpen ? "cookieNotice" : null)}
              value={{
                title: contentSettings.title,
                message:
                  activeContentBannerType === "ccpa"
                    ? contentSettings.ccpa.message
                    : contentSettings.gdpr.message,
                acceptAll: contentSettings.acceptAll,
                customizeLabel: contentSettings.preferencesLabel,
                closeButton: contentSettings.closeButton,
                rejectButton: contentSettings.rejectButton,
                customizeButton: contentSettings.customizeButton,
                cookiePolicyLink: contentSettings.cookiePolicyLink,
                cookiePolicyLabel: contentSettings.cookiePolicyLabel,
                url: contentSettings.privacyPolicyUrl,
                rejectAll:
                  activeContentBannerType === "gdpr"
                    ? contentSettings.gdpr.rejectAll
                    : undefined,
                doNotSellLabel:
                  activeContentBannerType === "ccpa"
                    ? contentSettings.ccpa.doNotSellLabel
                    : undefined,
              }}
              onChange={(next) =>
                setContentSettings((prev) => {
                  if (activeContentBannerType === "gdpr") {
                    return {
                      ...prev,
                      title: next.title,
                      acceptAll: next.acceptAll,
                      preferencesLabel: next.customizeLabel,
                      closeButton: next.closeButton,
                      rejectButton: next.rejectButton,
                      customizeButton: next.customizeButton,
                      cookiePolicyLink: next.cookiePolicyLink,
                      cookiePolicyLabel: next.cookiePolicyLabel,
                      privacyPolicyUrl: next.url,
                      gdpr: {
                        ...prev.gdpr,
                        message: next.message,
                        rejectAll: next.rejectAll ?? '',
                      },
                    };
                  }
                  return {
                    ...prev,
                    title: next.title,
                    acceptAll: next.acceptAll,
                    preferencesLabel: next.customizeLabel,
                    closeButton: next.closeButton,
                    rejectButton: next.rejectButton,
                    customizeButton: next.customizeButton,
                    cookiePolicyLink: next.cookiePolicyLink,
                    cookiePolicyLabel: next.cookiePolicyLabel,
                    privacyPolicyUrl: next.url,
                    ccpa: {
                      ...prev.ccpa,
                      message: next.message,
                      doNotSellLabel: next.doNotSellLabel || prev.ccpa.doNotSellLabel,
                    },
                  };
                })
              }
            />
            )}

            {contentTab === "preference" && (
            <div className="w-full max-w-[409px] mx-auto bg-[#f9f9fa] border border-[#e5e5e5] rounded-lg overflow-hidden">
            <div className="px-[18px] pt-5 pb-6 space-y-6">
            <PreferenceBannerAccordion
              variant={activeContentBannerType}
              bare
              isOpen={openAccordionKey === "preferenceBanner"}
              onToggle={(nextOpen) =>
                setOpenAccordionKey(nextOpen ? "preferenceBanner" : null)
              }
              value={
                activeContentBannerType === "gdpr"
                  ? {
                      title: contentSettings.preferenceTitle,
                      message: contentSettings.preferenceMessage,
                      saveButtonLabel: contentSettings.gdpr.saveMyPreferencesLabel,
                    }
                  : {
                      title: contentSettings.ccpa.optOutTitle,
                      message: contentSettings.ccpa.optOutMessage,
                      saveButtonLabel:
                        contentSettings.ccpa.saveMyPreferencesLabel,
                      cancelLabel: contentSettings.ccpa.cancelLabel,
                    }
              }
              onChange={(next) =>
                setContentSettings((prev) => {
                  // GDPR and CCPA share a single `saveMyPreferences` key (the live banner has
                  // only one), so an edit in either editor must update both. Without this the
                  // write at publish time — `gdpr.save… || ccpa.save…` — always resolves to the
                  // GDPR value and silently discards a CCPA-only edit.
                  const saveLabel =
                    next.saveButtonLabel ??
                    (activeContentBannerType === "gdpr"
                      ? prev.gdpr.saveMyPreferencesLabel
                      : prev.ccpa.saveMyPreferencesLabel);
                  return activeContentBannerType === "gdpr"
                    ? {
                        ...prev,
                        preferenceTitle: next.title,
                        preferenceMessage: next.message,
                        gdpr: { ...prev.gdpr, saveMyPreferencesLabel: saveLabel },
                        ccpa: { ...prev.ccpa, saveMyPreferencesLabel: saveLabel },
                      }
                    : {
                        ...prev,
                        gdpr: { ...prev.gdpr, saveMyPreferencesLabel: saveLabel },
                        ccpa: {
                          ...prev.ccpa,
                          optOutTitle: next.title,
                          optOutMessage: next.message,
                          saveMyPreferencesLabel: saveLabel,
                          cancelLabel:
                            next.cancelLabel ?? prev.ccpa.cancelLabel,
                        },
                      };
                })
              }
            />
            {activeContentBannerType === "gdpr" && (
              <div className="pt-5 border-t border-[#ededed]">
                               <CookieCategoriesAccordion
                  bare
                  value={contentSettings.categories}
                  onChange={(categories) =>
                    setContentSettings((prev) => ({ ...prev, categories }))
                  }
                />
              </div>
            )}
            </div>
            </div>
            )}
            {/* Cookie List section hidden
            <CookieListAccordion
              isOpen={openAccordionKey === "cookieList"}
              onToggle={(nextOpen) =>
                setOpenAccordionKey(nextOpen ? "cookieList" : null)
              }
            />
            */}
            <FloatingButtonSettings
              value={floatingButton}
              onChange={setFloatingButton}
            />

            {/* ConsentBit Branding — removing the preference-banner footer is Growth-only. */}
            <div className="bg-[#f9f9fa] border border-[#e5e5e5] rounded-lg p-4 mt-4">
              <p className="font-semibold text-base text-black mb-4">ConsentBit Branding</p>

              <label
                className={`flex items-start gap-2.5 ${
                  canRemoveBranding ? "cursor-pointer" : "cursor-not-allowed"
                }`}
              >
                <input
                  type="checkbox"
                  className="mt-[1px] h-4 w-4 shrink-0 accent-[#007aff] disabled:opacity-50"
                  checked={brandingHiddenInPreview}
                  disabled={!canRemoveBranding}
                  onChange={(e) => setHideBranding(e.target.checked)}
                />
                <span
                  className={`text-xs tracking-tight ${
                    canRemoveBranding ? "text-black" : "text-[#6b7280]"
                  }`}
                >
                  Remove ConsentBit branding
                  <span className="block text-[11px] text-[#6b7280] mt-1 leading-relaxed">
                    Hides the &ldquo;Powered by ConsentBit&rdquo; logo at the bottom of the
                    preference banner.
                  </span>
                </span>
              </label>

              {!canRemoveBranding && (
                <div className="mt-3 flex items-center justify-between gap-3 border-t border-[#e5e5e5] pt-3">
                  <p className="text-[11px] text-[#6b7280]">
                    Available on the Growth plan.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      analytics.upgradeCtaClicked("cookie_banner_branding", String(siteId), resolvedPlanId);
                      router.push(`/dashboard/${siteId}/upgrade`);
                    }}
                    className="h-[32px] px-3 flex items-center justify-center gap-2 bg-[#007AFF] hover:bg-blue-700 text-white text-[13px] font-semibold rounded-md transition"
                  >
                    Upgrade
                  </button>
                </div>
              )}
            </div>

            <BannerLinkSection />
            </>
            )}

</>
        )}
        {active === "Layout" && (
          <BannerControl value={appearance.layout} onChange={(layout) => setAppearance((a) => ({ ...a, layout }))} />
        )}
        {active === "Colors" && (
          <>
            <div className="flex justify-end mb-3">
              <button
                type="button"
                onClick={() => {
                  setAppearance((a) => ({ ...a, colors: DEFAULT_APPEARANCE.colors }));
                  setCustomizationBase((prev: any) => {
                    if (!prev) return prev;
                    const { rejectButtonBg, rejectButtonText, ...rest } = prev;
                    return rest;
                  });
                }}
                className="flex items-center gap-1.5 rounded-md border border-[#e5e5e5] bg-white px-3 py-1.5 text-xs text-[#374151] hover:bg-gray-50 hover:border-gray-300 transition"
              >
                <ResetIcon />
                Reset to default
              </button>
            </div>
            <ColorPickerPanel
              value={appearance.colors}
              onChange={(colors) => setAppearance((a) => ({ ...a, colors }))}
            />
          </>
        )}
        {active === "Type" && (
          <FontPickerPanel
            value={appearance.type}
            onChange={(type) => setAppearance((a) => ({ ...a, type }))}
          />
        )}
      </div>
      {/* Skeleton shown while customization loads from the API */}
      {customizationLoading && (
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-xl bg-slate-100 p-5 flex flex-col gap-3 animate-pulse">
            <div className="h-4 w-2/5 rounded bg-slate-200" />
            <div className="h-3 w-full rounded bg-slate-200" />
            <div className="h-3 w-4/5 rounded bg-slate-200" />
            <div className="flex gap-2 pt-2 justify-end">
              <div className="h-8 w-24 rounded-md bg-slate-200" />
              <div className="h-8 w-24 rounded-md bg-slate-200" />
              <div className="h-8 w-24 rounded-md bg-slate-200" />
            </div>
          </div>
        </div>
      )}
      {/* The saved banner could not be loaded: block editing/publishing instead of showing defaults. */}
      {customizationLoadError && !customizationLoading && active !== "Settings" && (
        <div className="flex-1 flex items-center justify-center p-6" role="alert">
          <div className="w-full max-w-md rounded-xl border border-red-200 bg-red-50 p-5 flex flex-col gap-3">
            <p className="text-sm font-semibold text-red-800">We couldn&apos;t load your saved banner settings.</p>
            <p className="text-sm text-red-700">
              Nothing has been changed and your live banner is unaffected. Saving and publishing are turned off until the settings load, so a default banner can&apos;t overwrite it.
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                className="rounded-md bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-800"
                onClick={() => setCustomizationReloadKey((k) => k + 1)}
              >
                Try again
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Save persists draft edits only; Publish can be used anytime to push live (including re-publish). */}
      {!customizationLoading && !customizationLoadError && active !== "Settings" && <ConsentPreview
      iabEnabled={iabEnabled}
      googleAcEnabled={iabEnabled && googleAcEnabled}
        key={previewRevision}
        langCode={selectedLangCode}
        previewBannerType={previewBannerType}
        siteDomain={site?.domain ?? null}
        consentType={consentType}
        initialLayout={appearance.layout}
        hideBranding={brandingHiddenInPreview}
        content={deferredContentForPreview}
        floatingButton={floatingButton}
        onSaveChanges={stableSaveChanges}
        saveDisabled={
          !site?.id || savingContent || !hasUnsavedChanges
        }
        saveBusy={savingContent && persistKind === "save"}
        saveSuccess={saveSuccess}
        onPublishChanges={stablePublishChanges}
        publishBusy={savingContent && persistKind === "publish"}
        publishDisabled={!mounted || !site?.id || savingContent}
        // publishError is deliberately NOT passed: it now renders as the dashboard's
        // standard ErrorPopup above. Passing it as well would show the same message twice,
        // once in the toast and once in ConsentPreview's own inline box.
        publishSuccess={publishSuccess}
        onDismissPublishSuccess={dismissPublishSuccess}
        onNext={isWebflowSite ? undefined : openInstallModal}
        bothModeBannerType={
          consentType === "both" ? bothContentFocus : undefined
        }
        onBothModeBannerTypeChange={
          consentType === "both" ? setBothContentFocus : undefined
        }
        forceModalView={
          // In Content, the tab itself decides what the preview shows: the Preference
          // Banner tab renders its editor `bare` (always expanded), so openAccordionKey
          // never moves to "preferenceBanner" and the preview would stay on the notice.
          active === "Content"
            ? contentTab === "preference"
              ? (activeContentBannerType === "ccpa" ? "ccpa-optout" : "gdpr-preferences")
              : "main"
            : openAccordionKey === "preferenceBanner"
            ? (activeContentBannerType === "ccpa" ? "ccpa-optout" : "gdpr-preferences")
            : openAccordionKey === "cookieCategories"
            ? "gdpr-preferences"
            : openAccordionKey === "cookieNotice" || openAccordionKey === null
            ? "main"
            : undefined
        }
      />}
      <InstallConsentModal
        key={String(siteId)}
        open={showInstallModal}
        scriptUrl={currentScriptUrl}
        siteDomain={site?.domain}
        siteId={siteId}
        cdnScriptId={site?.cdnScriptId ? String(site.cdnScriptId) : undefined}
        onClose={() => setShowInstallModal(false)}
      />

      {/* Switching language replaces every string, so edited copy gets an explicit
          confirm — the same guard the Webflow app uses. Only shown when there is
          actually something of the user's to lose. */}
      {pendingLangCode && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => setPendingLangCode(null)}
            aria-hidden
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="lang-switch-title"
            className="relative w-full max-w-[420px] rounded-[10px] bg-white p-6 shadow-xl"
          >
            <h2 id="lang-switch-title" className="text-base font-semibold text-[#111827]">
              Change banner language?
            </h2>
            <p className="mt-2 text-sm text-[#6B7280]">
              Switching to{" "}
              <strong className="text-[#111827]">
                {LANGUAGE_OPTIONS.find((l) => l.code === pendingLangCode)?.label ?? pendingLangCode}
              </strong>{" "}
              replaces the text on the cookie notice and the preference banner with that
              language&apos;s defaults. Your edits to the current text will be lost.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingLangCode(null)}
                className="rounded-md border border-[#e5e5e5] bg-white px-4 py-2 text-sm text-[#374151] hover:bg-gray-50 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmLanguageChange}
                className="rounded-md bg-[#007AFF] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition"
              >
                Change language
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}