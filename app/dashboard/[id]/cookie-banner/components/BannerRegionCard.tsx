"use client";
import { useMemo, useRef, useState } from "react";

/**
 * Banner region (General tab, Growth plan only since 2026-12-02), modelled on CookieYes
 * "Geo-target banner".
 * The banner TYPE (GDPR / CCPA / GDPR + CCPA) is chosen separately and works as before;
 * this card decides WHERE that banner is shown:
 *   GDPR banner   Worldwide (default) | Europe (EU, EEA, UK & Switzerland) | Select countries
 *   CCPA banner   Worldwide (default) | United States | Select countries
 * On GDPR + CCPA each banner has its own region. The visitor's location still routes the
 * banner (US → CCPA, everyone else → GDPR); there the CCPA default means "the US" and the
 * GDPR default means "everyone not shown the CCPA banner".
 * Visitors outside the region see no banner, nothing is blocked for them and Google
 * Consent Mode is granted (denied only for a GPC signal).
 * Saved as translations.config.bannerRegion (see serializeBannerRegion); applied by the
 * worker (cdnM.js "Banner region", which documents the exact rules). The worker only
 * applies it on the Growth plan; on other plans the card is shown locked (Worldwide) and
 * the saved value is kept, so upgrading restores it without a re-save.
 */

export type GdprRegion = "worldwide" | "europe" | "countries";
export type CcpaRegion = "worldwide" | "us" | "countries";
export type BannerRegion = {
  gdpr: GdprRegion;
  gdprCountries: string[];
  ccpa: CcpaRegion;
  ccpaCountries: string[];
};
export const DEFAULT_BANNER_REGION: BannerRegion = { gdpr: "worldwide", gdprCountries: [], ccpa: "worldwide", ccpaCountries: [] };

const CODE_RE = /^[A-Z]{2}(-[A-Z0-9]{1,3})?$/;
function cleanList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.map((c) => String(c).toUpperCase()).filter((c) => CODE_RE.test(c)))];
}

/** Saved value → state. Missing / junk = worldwide; the first version saved the string "europe". */
export function readBannerRegion(raw: unknown): BannerRegion {
  if (raw === "europe") return { ...DEFAULT_BANNER_REGION, gdpr: "europe" };
  if (!raw || typeof raw !== "object") return { ...DEFAULT_BANNER_REGION };
  const r = raw as Record<string, unknown>;
  const g = String(r.gdpr ?? "");
  const c = String(r.ccpa ?? "");
  return {
    gdpr: g === "europe" || g === "countries" ? g : "worldwide",
    gdprCountries: cleanList(r.gdprCountries),
    ccpa: c === "us" || c === "countries" ? c : "worldwide",
    ccpaCountries: cleanList(r.ccpaCountries),
  };
}

/** State → saved value (translations.config.bannerRegion). */
export function serializeBannerRegion(v: BannerRegion): BannerRegion {
  return {
    gdpr: v.gdpr,
    gdprCountries: cleanList(v.gdprCountries),
    ccpa: v.ccpa,
    ccpaCountries: cleanList(v.ccpaCountries),
  };
}

/** Stable string for unsaved-changes checks. */
export function bannerRegionKey(v: BannerRegion | null): string {
  return v ? JSON.stringify(serializeBannerRegion(v)) : "";
}

/** Quebec is a province; its code matches the worker's `${country}-${regionCode}` key. */
const QUEBEC = "CA-QC";

// ISO 3166-1 alpha-2. Names come from Intl.DisplayNames so they stay correct and short.
const COUNTRY_CODES = (
  "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ " +
  "CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR " +
  "GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP " +
  "KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT " +
  "MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW " +
  "SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG " +
  "UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW"
).split(" ");

function regionName(code: string, dn: Intl.DisplayNames | null): string {
  if (code === QUEBEC) return "Quebec (Canada)";
  try {
    return (dn && dn.of(code)) || code;
  } catch {
    return code;
  }
}

/** Short / common names people type, so the search finds them. */
const ALIASES: Record<string, string[]> = {
  GB: ["uk", "united kingdom", "britain", "great britain", "england", "scotland", "wales"],
  US: ["usa", "us", "america", "united states of america"],
  AE: ["uae", "emirates", "dubai"],
  NL: ["holland"],
  KR: ["korea", "south korea"],
  KP: ["north korea"],
  CZ: ["czech republic"],
  RU: ["russia"],
  CA: ["canada"],
  [QUEBEC]: ["quebec", "québec", "qc"],
  DE: ["germany", "deutschland"],
  CH: ["switzerland", "swiss"],
  SA: ["ksa", "saudi"],
  ZA: ["rsa", "south africa"],
  BR: ["brasil"],
};

type Option = { code: string; name: string };

function useCountryOptions(): Option[] {
  return useMemo(() => {
    let dn: Intl.DisplayNames | null = null;
    try {
      dn = new Intl.DisplayNames(["en"], { type: "region" });
    } catch {
      dn = null;
    }
    const list = [...COUNTRY_CODES, QUEBEC].map((code) => ({ code, name: regionName(code, dn) }));
    return list.sort((a, b) => a.name.localeCompare(b.name));
  }, []);
}

/* ---------- small icons (inline, currentColor) ---------- */

function GlobeIcon({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" />
    </svg>
  );
}
function LockIcon({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" strokeLinecap="round" />
    </svg>
  );
}
function InfoIcon({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 8h.01" strokeLinecap="round" />
    </svg>
  );
}
function WarnIcon({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M12 3l9.5 17h-19L12 3z" strokeLinejoin="round" />
      <path d="M12 10v4M12 17h.01" strokeLinecap="round" />
    </svg>
  );
}

/** Search + checkbox list + chips. Module-level so the search box keeps focus while typing. */
function CountryPicker({
  countries,
  onChange,
  options,
  inputRef,
  defaultLabel,
}: {
  countries: string[];
  onChange: (next: string[]) => void;
  options: Option[];
  inputRef: React.RefObject<HTMLInputElement | null>;
  defaultLabel: string;
}) {
  const [query, setQuery] = useState("");
  // After "Select all" there can be ~250 chips; show the first CHIP_LIMIT unless expanded.
  const [showAllChips, setShowAllChips] = useState(false);
  const CHIP_LIMIT = 24;
  const selected = new Set(countries);
  const q = query.trim().toLowerCase();
  // Matches the name, the code, or a common alias; names starting with the query first.
  // With no query, the selected countries are listed first.
  const filtered = useMemo(() => {
    const hits = q
      ? options.filter(
          (o) =>
            o.name.toLowerCase().includes(q) ||
            o.code.toLowerCase() === q ||
            (ALIASES[o.code] || []).some((a) => a.includes(q)),
        )
      : options;
    const rank = (o: Option) =>
      q
        ? o.name.toLowerCase().startsWith(q) || (ALIASES[o.code] || []).some((a) => a.startsWith(q)) ? 0 : 1
        : selected.has(o.code) ? 0 : 1;
    return [...hits].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, options, countries]);

  const toggle = (code: string) => {
    const next = new Set(countries);
    if (next.has(code)) next.delete(code);
    else next.add(code);
    onChange([...next]);
  };
  const nameOf = (c: string) => options.find((o) => o.code === c)?.name || c;

  return (
    <div className="mt-2 rounded-lg border border-[#e5e5e5] bg-white p-3">
      {/* Search */}
      <div className="relative">
        <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9ca3af]" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
          <circle cx="11" cy="11" r="7" strokeWidth="2" />
          <path d="M20 20l-3.5-3.5" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            // Enter ticks the top match, then clears the box for the next country.
            if (e.key === "Enter") {
              e.preventDefault();
              if (filtered[0]) {
                if (!selected.has(filtered[0].code)) toggle(filtered[0].code);
                setQuery("");
              }
            } else if (e.key === "Escape") {
              setQuery("");
            }
          }}
          placeholder="Search countries (e.g. France, UK, Quebec)"
          aria-label="Search countries"
          className="w-full h-9 pl-8 pr-8 rounded-md border border-[#d1d5db] bg-white text-xs text-black placeholder:text-[#9ca3af] focus:outline-none focus:border-[#007aff] focus:ring-2 focus:ring-[#007aff]/20"
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-[#9ca3af] hover:text-black text-base leading-none"
          >
            ×
          </button>
        )}
      </div>
      {q && filtered[0] && (
        <p className="text-[11px] text-[#6b7280] mt-1">
          Press <kbd className="rounded border border-[#e5e5e5] bg-[#f9f9fa] px-1 font-sans">Enter</kbd> to add {filtered[0].name}
        </p>
      )}

      {/* Toolbar */}
      <div className="flex items-center justify-between mt-2 mb-1">
        <span className="text-[11px] font-medium text-[#4b5563]">
          {countries.length === 0 ? "No countries selected" : `${countries.length} selected`}
        </span>
        <div className="flex items-center gap-3">
          {/* Select all = every country in the current search results (all countries when
              the search box is empty), added to what is already selected. */}
          {filtered.some((o) => !selected.has(o.code)) && (
            <button
              type="button"
              onClick={() => onChange([...new Set([...countries, ...filtered.map((o) => o.code)])])}
              className="text-[11px] font-medium text-[#007aff] hover:underline"
            >
              {q ? "Select all results" : "Select all"}
            </button>
          )}
          {countries.length > 0 && (
            <button type="button" onClick={() => onChange([])} className="text-[11px] font-medium text-[#6b7280] hover:text-[#b91c1c]">
              Clear all
            </button>
          )}
        </div>
      </div>

      {/* List */}
      <div className="max-h-[176px] overflow-y-auto rounded-md border border-[#eef0f2]">
        {filtered.map((o) => {
          const on = selected.has(o.code);
          return (
            <label
              key={o.code}
              className={`flex items-center gap-2 px-3 py-1.5 text-xs cursor-pointer border-b border-[#f3f4f6] last:border-b-0 ${
                on ? "bg-[#f5f9ff] text-black" : "text-[#374151] hover:bg-[#f9fafb]"
              }`}
            >
              <input type="checkbox" checked={on} onChange={() => toggle(o.code)} className="h-3.5 w-3.5 accent-[#007aff]" />
              <span className="flex-1 truncate">{o.name}</span>
              <span className="text-[10px] font-mono text-[#9ca3af]">{o.code}</span>
            </label>
          );
        })}
        {filtered.length === 0 && <p className="px-3 py-2 text-xs text-[#6b7280]">No country matches &ldquo;{query}&rdquo;</p>}
      </div>

      {/* Selected chips */}
      {countries.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-2.5">
          {(showAllChips ? countries : countries.slice(0, CHIP_LIMIT)).map((c) => (
            <span
              key={c}
              className="inline-flex items-center gap-1 rounded-full border border-[#cfe2ff] bg-[#eef5ff] pl-2 pr-1 py-0.5 text-[11px] text-[#0b4fa8]"
            >
              {nameOf(c)}
              <button
                type="button"
                aria-label={`Remove ${nameOf(c)}`}
                onClick={() => toggle(c)}
                className="h-4 w-4 rounded-full flex items-center justify-center text-[#0b4fa8]/70 hover:bg-[#d6e6ff] hover:text-[#0b4fa8]"
              >
                ×
              </button>
            </span>
          ))}
          {countries.length > CHIP_LIMIT && (
            <button type="button" onClick={() => setShowAllChips((v) => !v)} className="text-[11px] font-medium text-[#007aff] hover:underline px-1">
              {showAllChips ? "Show less" : `+${countries.length - CHIP_LIMIT} more`}
            </button>
          )}
        </div>
      )}

      {countries.length === 0 && (
        <p className="text-[11px] text-[#b91c1c] mt-2">
          Select at least one country. Until you do, this banner uses its default region ({defaultLabel}).
        </p>
      )}
    </div>
  );
}

type RegionChoice<M extends string> = { mode: M; label: string; hint: string };

/** One banner's region: option rows, plus the country picker for "Select countries". */
function RegionSection<M extends string>({
  name,
  title,
  subtitle,
  choices,
  mode,
  isChecked,
  countries,
  defaultLabel,
  onMode,
  onCountries,
  options,
  disabled,
}: {
  name: string;
  title: string | null;
  subtitle?: string;
  choices: RegionChoice<M>[];
  mode: M;
  isChecked: (choice: M) => boolean;
  countries: string[];
  defaultLabel: string;
  onMode: (m: M) => void;
  onCountries: (c: string[]) => void;
  options: Option[];
  disabled: boolean;
}) {
  const searchRef = useRef<HTMLInputElement>(null);
  return (
    <div>
      {title && (
        <div className="flex items-baseline gap-2 mb-2">
          <p className="text-[13px] font-semibold text-black">{title}</p>
          {subtitle && <p className="text-[11px] text-[#6b7280]">{subtitle}</p>}
        </div>
      )}
      <div className="space-y-1.5" role="radiogroup" aria-label={title || "Banner region"}>
        {choices.map((c) => {
          const checked = isChecked(c.mode);
          const showCount = c.mode === "countries" && checked && countries.length > 0;
          return (
            <label
              key={c.mode}
              className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 transition focus-within:ring-2 focus-within:ring-[#007aff]/25 ${
                disabled ? "cursor-not-allowed" : "cursor-pointer"
              } ${checked ? "border-[#007aff] bg-[#f5f9ff]" : "border-[#e5e5e5] bg-white hover:border-[#b9d3f7]"}`}
            >
              <input
                type="radio"
                name={name}
                checked={checked}
                disabled={disabled}
                onChange={() => {
                  onMode(c.mode);
                  if (c.mode === "countries") setTimeout(() => searchRef.current?.focus(), 0);
                }}
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className={`h-4 w-4 shrink-0 rounded-full border-[1.5px] flex items-center justify-center ${
                  checked ? "border-[#007aff]" : "border-[#c4c9d0] bg-white"
                }`}
              >
                {checked && <span className="h-2 w-2 rounded-full bg-[#007aff]" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-medium text-black">{c.label}</span>
                <span className="block text-[11px] text-[#6b7280] mt-0.5">{c.hint}</span>
              </span>
              {showCount && (
                <span className="shrink-0 rounded-full bg-[#007aff] px-2 py-0.5 text-[10px] font-semibold text-white">
                  {countries.length}
                </span>
              )}
            </label>
          );
        })}
      </div>
      {mode === "countries" && !disabled && (
        <CountryPicker
          countries={countries}
          onChange={onCountries}
          options={options}
          inputRef={searchRef}
          defaultLabel={defaultLabel}
        />
      )}
    </div>
  );
}

export default function BannerRegionCard({
  value,
  onChange,
  consentType,
  locked = false,
  onUpgrade,
}: {
  value: BannerRegion;
  onChange: (next: BannerRegion) => void;
  consentType: "gdpr" | "ccpa" | "both";
  /** Not on the Growth plan: show Worldwide, read-only, with an "Upgrade to Growth" prompt. */
  locked?: boolean;
  onUpgrade?: () => void;
}) {
  const options = useCountryOptions();
  const [showUpgrade, setShowUpgrade] = useState(false);
  const both = consentType === "both";
  const showGdpr = consentType !== "ccpa";
  const showCcpa = consentType !== "gdpr";

  // Locked: show what the worker serves (Worldwide) without touching the saved value, so
  // the unsaved-changes check stays clean and an upgrade brings the saved region back.
  const shown = locked ? DEFAULT_BANNER_REGION : value;

  const gdprChoices: RegionChoice<GdprRegion>[] = [
    both
      ? { mode: "worldwide", label: "Everyone not shown the CCPA banner", hint: "Default. All other countries see the GDPR banner." }
      : { mode: "worldwide", label: "Worldwide", hint: "Default. Every visitor sees the banner." },
    { mode: "europe", label: "Europe", hint: "EU, EEA, UK & Switzerland only." },
    { mode: "countries", label: "Select countries", hint: "Only visitors in the countries you pick." },
  ];
  // On GDPR + CCPA the CCPA banner already goes to US visitors only, so its default is the US
  // and a separate "Worldwide" choice would do the same thing.
  const ccpaChoices: RegionChoice<CcpaRegion>[] = both
    ? [
        { mode: "worldwide", label: "United States", hint: "Default. Visitors in the US see the CCPA banner." },
        { mode: "countries", label: "Select countries", hint: "Only visitors in the countries you pick." },
      ]
    : [
        { mode: "worldwide", label: "Worldwide", hint: "Default. Every visitor sees the banner." },
        { mode: "us", label: "United States", hint: "Visitors in the US only." },
        { mode: "countries", label: "Select countries", hint: "Only visitors in the countries you pick." },
      ];

  // Is any visitor left without a banner? (On GDPR + CCPA, only when the GDPR banner is limited.)
  const limited = both
    ? shown.gdpr !== "worldwide"
    : consentType === "ccpa"
      ? shown.ccpa !== "worldwide"
      : shown.gdpr !== "worldwide";

  const openUpgrade = () => locked && setShowUpgrade(true);
  const closeUpgrade = () => setShowUpgrade(false);

  return (
    <div
      className="relative bg-[#f9f9fa] border border-[#e5e5e5] rounded-lg p-4 mt-4 mb-4"
      onMouseEnter={openUpgrade}
      onMouseLeave={closeUpgrade}
      onClick={openUpgrade}
      onFocus={openUpgrade}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) closeUpgrade();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") closeUpgrade();
      }}
    >
      {/* Header */}
      <div className="flex items-start gap-3">
        <span className="mt-0.5 h-8 w-8 shrink-0 rounded-lg bg-[#eef5ff] text-[#007aff] flex items-center justify-center">
          <GlobeIcon className="h-[18px] w-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="font-semibold text-base text-black">Banner region</p>
            {locked ? (
              <button
                type="button"
                // Always opens (hover/focus already open it; a toggle would close it on tap).
                onClick={() => setShowUpgrade(true)}
                aria-expanded={showUpgrade}
                className="inline-flex items-center gap-1 rounded-full border border-[#cfe2ff] bg-[#eef5ff] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#007aff]"
              >
                <LockIcon className="h-3 w-3" />
                Growth
              </button>
            ) : (
              <span className="rounded-full border border-[#cfe2ff] bg-[#eef5ff] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#007aff]">
                Growth
              </span>
            )}
          </div>
          <p className="text-xs text-[#6b7280] mt-0.5">Choose where visitors see the banner, based on their location.</p>
        </div>
      </div>

      {/* Upgrade prompt (locked only): opens on hover, focus or click — same card as the IAB prompt. */}
      {locked && showUpgrade && (
        <div className="absolute right-3 top-14 z-30 w-[236px]" role="dialog" aria-label="Upgrade to Growth">
          <div className="bg-white rounded-xl shadow-xl border border-gray-200 p-3 pt-4">
            <p className="font-semibold mb-1">Upgrade to Growth</p>
            <p className="text-sm text-[#1A5EA1] leading-relaxed mb-3">
              Banner region is available on the Growth plan. Show the banner only in the countries you choose.
            </p>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowUpgrade(false);
                onUpgrade?.();
              }}
              className="w-full h-[40px] flex items-center justify-center gap-3 bg-[#007AFF] hover:bg-blue-700 text-white text-[15px] font-semibold rounded-md transition"
            >
              Upgrade to Growth
              <span>
                <svg width="9" height="9" viewBox="0 0 9 9" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                  <path d="M9.37879e-05 4.99166V3.88766H6.69609L3.34809 0.767663L4.10409 -0.000336647L8.40009 4.09166V4.75166L4.10409 8.85566L3.34809 8.08766L6.67209 4.99166H9.37879e-05Z" fill="white" />
                </svg>
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Body */}
      <div
        className={`mt-4 space-y-4 ${locked ? "opacity-60 pointer-events-none select-none" : ""}`}
        aria-disabled={locked || undefined}
      >
        {showGdpr && (
          <RegionSection<GdprRegion>
            name="banner-region-gdpr"
            title={both ? "GDPR banner" : null}
            subtitle={both ? "Opt-in" : undefined}
            choices={gdprChoices}
            mode={shown.gdpr}
            isChecked={(m) => shown.gdpr === m}
            countries={shown.gdprCountries}
            defaultLabel={both ? "everyone not shown the CCPA banner" : "Worldwide"}
            onMode={(m) => onChange({ ...value, gdpr: m })}
            onCountries={(c) => onChange({ ...value, gdpr: "countries", gdprCountries: c })}
            options={options}
            disabled={locked}
          />
        )}
        {both && <div className="border-t border-[#e5e5e5]" />}
        {showCcpa && (
          <RegionSection<CcpaRegion>
            name="banner-region-ccpa"
            title={both ? "CCPA banner" : null}
            subtitle={both ? "Opt-out" : undefined}
            choices={ccpaChoices}
            mode={shown.ccpa}
            // On GDPR + CCPA, a saved "United States" shows as the default choice (same behaviour).
            isChecked={(m) => shown.ccpa === m || (both && m === "worldwide" && shown.ccpa === "us")}
            countries={shown.ccpaCountries}
            defaultLabel={both ? "United States" : "Worldwide"}
            onMode={(m) => onChange({ ...value, ccpa: m })}
            onCountries={(c) => onChange({ ...value, ccpa: "countries", ccpaCountries: c })}
            options={options}
            disabled={locked}
          />
        )}

        {both && (
          <div className="flex gap-2 rounded-md border border-[#e5e5e5] bg-white px-3 py-2">
            <InfoIcon className="h-4 w-4 shrink-0 text-[#6b7280] mt-px" />
            <p className="text-[11px] leading-relaxed text-[#4b5563]">
              Each visitor sees one banner at most. A country inside one banner&apos;s region gets that banner. A
              country inside both gets the banner for its location: CCPA in the US, GDPR everywhere else.
            </p>
          </div>
        )}

        {limited && (
          <div className="space-y-2">
            <div className="flex gap-2 rounded-md border border-[#e5e5e5] bg-white px-3 py-2">
              <InfoIcon className="h-4 w-4 shrink-0 text-[#6b7280] mt-px" />
              <p className="text-[11px] leading-relaxed text-[#4b5563]">
                Visitors outside the region won&apos;t see a banner. Nothing is blocked for them, and Google Consent
                Mode is set to granted (unless their browser sends a Global Privacy Control signal).
              </p>
            </div>
            <div className="flex gap-2 rounded-md border border-[#fde68a] bg-[#fffbeb] px-3 py-2">
              <WarnIcon className="h-4 w-4 shrink-0 text-[#b45309] mt-px" />
              <p className="text-[11px] leading-relaxed text-[#92400e]">
                Many countries require a cookie banner (for example the EU, UK, Brazil, India and South Africa).
                Check the laws that apply to your visitors before limiting the region.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
