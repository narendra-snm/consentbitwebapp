"use client";
import { useState } from "react";
import Accordion from "./ui/Accordion";
import { PAGE_LANGUAGE_DEFAULTS, PAGE_LANGUAGE_MAX } from "./pageLanguageDefaults";
import { PAGE_LANGUAGE_PREVIEW_EXTRAS } from "./pageLanguagePreviewExtras";

/**
 * Banner languages (General tab). CookieYes-style, 2026-11-18.
 * Growth only since 2026-12-02 (was Essential + Growth), at most PAGE_LANGUAGE_LIMIT
 * languages per site. Every plan keeps the 9-language "Select Language" dropdown in the
 * Content tab; this card is the extra languages on top of it.
 * The banner follows the language of the PAGE: the runtime reads <html lang> (or
 * window.CONSENTBIT_LANGUAGE) and, if the owner ticked that language here, shows it.
 * Any other page shows the selected (published) language.
 * Saved as translations.config.pageLanguages = { languages: [...], text: { code: {...} } };
 * applied by the worker (consent-manager services/pageLanguages.js + cdnM.js), which
 * re-checks the plan and the limit at serve time. Not used for the IAB TCF banner.
 * Quebec / Brazil "Regional requirements" win over this for visitors there.
 */

export type PageLanguages = { languages: string[]; text: Record<string, Record<string, string>> };
export const DEFAULT_PAGE_LANGUAGES: PageLanguages = { languages: [], text: {} };

/** Keep equal to PAGE_LANGUAGE_LIMIT in consent-manager services/pageLanguages.js. */
export const PAGE_LANGUAGE_LIMIT = 10;

export const PAGE_LANGUAGE_OPTIONS: { code: string; label: string }[] = [
  { code: "en", label: "English" },
  { code: "nl", label: "Dutch" },
  { code: "fr", label: "French" },
  { code: "de", label: "German" },
  { code: "it", label: "Italian" },
  { code: "pl", label: "Polish" },
  { code: "pt", label: "Portuguese (Portugal)" },
  { code: "pt-br", label: "Portuguese (Brazil)" },
  { code: "es", label: "Spanish" },
  { code: "sv", label: "Swedish" },
  // 2026-11-18: page-only languages (not in the main language dropdown).
  { code: "bg", label: "Bulgarian" },
  { code: "ca", label: "Catalan" },
  { code: "zh", label: "Chinese (Simplified)" },
  { code: "zh-tw", label: "Chinese (Traditional)" },
  { code: "hr", label: "Croatian" },
  { code: "cs", label: "Czech" },
  { code: "da", label: "Danish" },
  { code: "et", label: "Estonian" },
  { code: "eu", label: "Basque" },
  { code: "fi", label: "Finnish" },
  { code: "gl", label: "Galician" },
  { code: "el", label: "Greek" },
  { code: "hi", label: "Hindi" },
  { code: "hu", label: "Hungarian" },
  { code: "is", label: "Icelandic" },
  { code: "id", label: "Indonesian" },
  { code: "ja", label: "Japanese" },
  { code: "ko", label: "Korean" },
  { code: "lv", label: "Latvian" },
  { code: "lt", label: "Lithuanian" },
  { code: "ms", label: "Malay" },
  { code: "no", label: "Norwegian" },
  { code: "ro", label: "Romanian" },
  { code: "ru", label: "Russian" },
  { code: "sr", label: "Serbian" },
  { code: "sk", label: "Slovak" },
  { code: "sl", label: "Slovenian" },
  { code: "th", label: "Thai" },
  { code: "tr", label: "Turkish" },
  { code: "uk", label: "Ukrainian" },
  { code: "vi", label: "Vietnamese" },
]
  // Only languages the worker has text for (pageLanguageDefaults.ts is generated from it).
  .filter((o) => !!PAGE_LANGUAGE_DEFAULTS[o.code])
  .sort((a, b) => a.label.localeCompare(b.label));

export function pageLanguageLabel(code: string): string {
  return PAGE_LANGUAGE_OPTIONS.find((o) => o.code === code)?.label ?? code;
}

const FIELDS: { key: string; label: string; long?: boolean }[] = [
  { key: "title", label: "Title" },
  { key: "description", label: "Banner message", long: true },
  { key: "acceptAll", label: "Accept button" },
  { key: "rejectAll", label: "Reject button" },
  { key: "customise", label: "Preferences button" },
  { key: "privacyPolicy", label: "Privacy policy link" },
  { key: "cookiePreferences", label: "Preference center title" },
  { key: "managePreferences", label: "Preference center message", long: true },
  { key: "saveMyPreferences", label: "Save button" },
  { key: "essential", label: "Strictly necessary (name)" },
  { key: "essentialDescription", label: "Strictly necessary (description)", long: true },
  { key: "analytics", label: "Analytics (name)" },
  { key: "analyticsDescription", label: "Analytics (description)", long: true },
  { key: "marketing", label: "Marketing (name)" },
  { key: "marketingDescription", label: "Marketing (description)", long: true },
  { key: "preferences", label: "Preferences (name)" },
  { key: "preferencesDescription", label: "Preferences (description)", long: true },
  { key: "ccpaDescription", label: "Opt-out banner message (US)", long: true },
  { key: "doNotSell", label: "Do not sell / share link" },
];

/** Normalise whatever is saved in translations.config.pageLanguages. */
export function readPageLanguagesConfig(raw: any): PageLanguages {
  if (!raw || typeof raw !== "object") return DEFAULT_PAGE_LANGUAGES;
  const known = PAGE_LANGUAGE_OPTIONS.map((o) => o.code);
  const languages = Array.isArray(raw.languages)
    ? raw.languages.map((l: any) => String(l || "").toLowerCase()).filter((l: string) => known.includes(l))
    : [];
  const text: Record<string, Record<string, string>> = {};
  if (raw.text && typeof raw.text === "object") {
    for (const code of languages) {
      const t = raw.text[code];
      if (!t || typeof t !== "object") continue;
      const clean: Record<string, string> = {};
      for (const f of FIELDS) if (typeof t[f.key] === "string" && t[f.key].trim()) clean[f.key] = t[f.key];
      if (Object.keys(clean).length) text[code] = clean;
    }
  }
  return { languages: Array.from(new Set(languages)), text };
}

/**
 * The text the live banner shows in one page language: our defaults for that language
 * with the owner's edits on top. Same order as the worker's buildPageLanguageSets.
 * Used by the editor preview only.
 */
export function pageLanguagePreviewText(value: PageLanguages, code: string): Record<string, string> {
  const own: Record<string, string> = {};
  for (const [k, v] of Object.entries(value.text[code] || {})) if (v && v.trim()) own[k] = v;
  return {
    ...(PAGE_LANGUAGE_PREVIEW_EXTRAS[code] || {}),
    ...(PAGE_LANGUAGE_DEFAULTS[code] || {}),
    ...own,
  };
}

export default function PageLanguagesCard({
  value,
  onChange,
  publishedLang,
  isPaidPlan,
  onUpgrade,
  previewLang,
  onPreview,
  mainLanguageOptions,
  onMainLanguageChange,
}: {
  value: PageLanguages;
  onChange: (next: PageLanguages) => void;
  /** The banner's selected language (translations.en.languageSelected). */
  publishedLang: string;
  /** True on the Growth plan (with a subscription that hasn't ended). */
  isPaidPlan: boolean;
  onUpgrade: () => void;
  /** Language the banner preview is showing right now; null = the main language. */
  previewLang: string | null;
  onPreview: (code: string | null) => void;
  /** The languages every plan may use as the banner's main language (the 9). */
  mainLanguageOptions: { code: string; label: string }[];
  /** Same handler as the Content tab's Select Language dropdown (asks before replacing edited text). */
  onMainLanguageChange: (code: string) => void;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [limitHit, setLimitHit] = useState(false);
  const published = String(publishedLang || "en").toLowerCase();
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  // Alphabetical; the search box filters by name or code. (No re-sort on tick: the row would jump.)
  const options = PAGE_LANGUAGE_OPTIONS.filter((o) => o.code !== published)
    .filter((o) => !q || o.label.toLowerCase().includes(q) || o.code.includes(q));

  // The main language is hidden from the list and never served from here, so it doesn't count.
  const selectedCount = value.languages.filter((l) => l !== published).length;
  const atLimit = selectedCount >= PAGE_LANGUAGE_LIMIT;

  const toggleLang = (code: string) => {
    if (!isPaidPlan) return;
    const on = value.languages.includes(code);
    // On Growth the list never looks disabled; at the limit a tick is refused and the
    // counter line above the list says why.
    if (!on && atLimit) {
      setLimitHit(true);
      return;
    }
    setLimitHit(false);
    const languages = on ? value.languages.filter((l) => l !== code) : [...value.languages, code];
    const text = { ...value.text };
    if (on) delete text[code];
    if (on && editing === code) setEditing(null);
    if (on && previewLang === code) onPreview(null);
    onChange({ languages, text });
  };

  // The boxes show the real text (our translation, or the owner's wording) and are edited
  // in place. Only wording that differs from our translation is stored, so untouched
  // fields keep following our defaults. An empty string is kept only while the box is
  // being typed in; leaving it empty puts our translation back (see onBlur).
  const setField = (code: string, key: string, v: string) => {
    const cur = { ...(value.text[code] || {}) };
    const def = (PAGE_LANGUAGE_DEFAULTS[code] || {})[key] || "";
    if (v === def) delete cur[key];
    else cur[key] = v;
    const text = { ...value.text };
    if (Object.keys(cur).length) text[code] = cur;
    else delete text[code];
    onChange({ ...value, text });
  };

  const resetLang = (code: string) => {
    const text = { ...value.text };
    delete text[code];
    onChange({ ...value, text });
  };

  return (
    <div className="mt-4 mb-4">
      <Accordion title="Banner languages" defaultOpen={false}>
        {/* Main language: one of the 9, every plan. Same setting as Content → Select Language. */}
        <p className="text-sm font-semibold text-black mb-1">Main language</p>
        <p className="text-xs text-[#6b7280] mb-2">
          Included in every plan. Choose one. Visitors see this language unless an extra language below
          matches the page.
        </p>
        <div role="radiogroup" aria-label="Main language" className="grid grid-cols-2 gap-x-3 mb-4">
          {mainLanguageOptions.map((o) => (
            <label key={o.code} className="flex items-center gap-2 py-1.5 cursor-pointer">
              <input
                type="radio"
                name="cb-main-language"
                checked={published === o.code}
                onChange={() => onMainLanguageChange(o.code)}
                className="accent-[#007aff]"
              />
              <span className="text-sm text-black">{o.label}</span>
            </label>
          ))}
        </div>

        <div className="border-t border-gray-200 pt-3 mb-1 flex items-center gap-2">
          <p className="text-sm font-semibold text-black">Extra languages</p>
          <span className="rounded bg-[#E8F3FF] px-1.5 py-0.5 text-[10px] font-semibold text-[#007aff]">Growth</span>
        </div>
        <p className="text-xs text-[#6b7280] mb-3">
          Show the banner in the language of the page. We read the page&apos;s <code>lang</code> attribute (for
          example <code>&lt;html lang=&quot;fr&quot;&gt;</code>). Pages in any other language show your main
          language. Choose up to {PAGE_LANGUAGE_LIMIT}.
        </p>

        {!isPaidPlan && (
          <div className="mb-3 rounded-lg border border-gray-200 bg-white p-3">
            <p className="text-sm font-semibold mb-1">Available on the Growth plan</p>
            <p className="text-xs text-[#1A5EA1] mb-2">
              Upgrade to Growth to add up to {PAGE_LANGUAGE_LIMIT} of the languages below.
            </p>
            <button
              type="button"
              onClick={onUpgrade}
              className="h-8 px-3 rounded-md bg-[#007AFF] text-white text-xs font-semibold"
            >
              Upgrade plan
            </button>
          </div>
        )}

        {previewLang && (
          <div className="mb-2 flex items-center justify-between gap-2 rounded-md bg-[#E8F3FF] px-2 py-1.5">
            <span className="text-xs text-[#111827]">
              Preview is showing <strong>{pageLanguageLabel(previewLang)}</strong>
            </span>
            <button type="button" onClick={() => onPreview(null)} className="text-xs text-[#007aff] font-medium">
              Back to main language
            </button>
          </div>
        )}

        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search languages"
          className="w-full mb-2 rounded-md border border-gray-200 px-2 py-1 text-xs text-black"
        />
        {isPaidPlan && (
          <p
            role={atLimit && limitHit ? "alert" : undefined}
            className={`text-[11px] mb-1 ${atLimit ? (limitHit ? "text-[#b91c1c] font-semibold" : "text-[#b45309]") : "text-[#6b7280]"}`}
          >
            {selectedCount} of {PAGE_LANGUAGE_LIMIT} selected
            {atLimit ? ". Untick a language to add a different one." : ""}
          </p>
        )}
        <div className="max-h-80 overflow-y-auto pl-1 pr-1">
        {options.map((o) => {
          const on = isPaidPlan && value.languages.includes(o.code);
          const edited = !!value.text[o.code];
          return (
            <div key={o.code} className="py-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  className={`flex items-center gap-2 ${
                    !isPaidPlan ? "opacity-50 cursor-not-allowed" : "cursor-pointer"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={on}
                    disabled={!isPaidPlan}
                    onChange={() => toggleLang(o.code)}
                    className="accent-[#007aff]"
                  />
                  <span className="text-sm text-black">{o.label}</span>
                  {edited && <span className="text-[10px] text-[#007aff]">edited</span>}
                </label>
                {on && (
                  <span className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => onPreview(previewLang === o.code ? null : o.code)}
                      aria-pressed={previewLang === o.code}
                      className={`text-xs font-medium ${
                        previewLang === o.code ? "text-[#111827] underline" : "text-[#007aff]"
                      }`}
                    >
                      {previewLang === o.code ? "Stop preview" : "Preview"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditing(editing === o.code ? null : o.code)}
                      className="text-xs text-[#007aff] font-medium"
                    >
                      {editing === o.code ? "Close" : "Edit text"}
                    </button>
                  </span>
                )}
              </div>

              {on && editing === o.code && (
                <div className="mt-2 rounded-lg border border-gray-200 bg-white p-3 space-y-2">
                  <p className="text-xs text-[#6b7280]">
                    Edit any text below. Clear a box to get our translation back.
                  </p>
                  {FIELDS.map((f) => {
                    const def = (PAGE_LANGUAGE_DEFAULTS[o.code] || {})[f.key] || "";
                    const own = value.text[o.code] || {};
                    const val = f.key in own ? own[f.key] : def;
                    const max = PAGE_LANGUAGE_MAX[f.key] || 300;
                    const common = {
                      value: val,
                      maxLength: max,
                      onChange: (e: any) => setField(o.code, f.key, e.target.value),
                      // Left empty: put our translation back.
                      onBlur: (e: any) => {
                        if (!String(e.target.value).trim()) setField(o.code, f.key, def);
                      },
                      className:
                        "w-full rounded-md border border-gray-200 px-2 py-1 text-xs text-black",
                    };
                    return (
                      <label key={f.key} className="block">
                        <span className="block text-[11px] text-[#4b5563] mb-0.5">{f.label}</span>
                        {f.long ? <textarea rows={3} {...common} /> : <input type="text" {...common} />}
                      </label>
                    );
                  })}
                  {edited && (
                    <button
                      type="button"
                      onClick={() => resetLang(o.code)}
                      className="text-xs text-[#b91c1c] font-medium"
                    >
                      Reset to default text
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
        </div>

        <p className="text-xs text-[#4b5563] mt-3 leading-relaxed">
          Page has no <code>lang</code> attribute? Add this line above the ConsentBit script on that page:
        </p>
        <pre className="mt-1 rounded-md bg-[#f3f4f6] px-2 py-1.5 text-[11px] text-black overflow-x-auto">
          {'<script>window.CONSENTBIT_LANGUAGE = "fr";</script>'}
        </pre>
      </Accordion>
    </div>
  );
}
