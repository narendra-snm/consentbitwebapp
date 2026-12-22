"use client";

// Cookie Banner → Settings → Script rules. The site owner enters a script and chooses:
// run before consent but block it if rejected, or never block it. A known tracker is refused
// both and can only be blocked until consent; a tool (chat, form, video...) is allowed after a warning (consent-manager handlers/scriptRules.js).

import React, { useCallback, useEffect, useRef, useState } from "react";
import { parseApiResponse } from "@/lib/client-api";

type Mode = "always" | "reject" | "consent";
type Analysis = { kind: "url" | "inline"; rule: string | null; tracker: boolean; vendor: string | null; category: string | null; level: "known" | "tool" | "possible" | "none"; toolType?: string; source: string | null; reasons: string[]; unchecked: string[] };
type Rule = { id: string; url: string; mode: Mode; category: string | null; tracker: number; vendor: string | null; acknowledgedAt: string | null };

const TrashIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2.8 4.3h10.4M6.3 4.3V2.8h3.4v1.5M4.2 4.3l.6 8.9h6.4l.6-8.9" />
  </svg>
);
const PencilIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M10.8 2.7a1.6 1.6 0 0 1 2.3 2.3L5.6 12.5l-3 .8.8-3z" />
    <path d="M8.5 13.3h5" />
  </svg>
);

const describe = (r: Rule) => {
  if (r.mode === "always") return "Never blocked";
  if (r.mode === "reject") return "Runs before consent, blocked if rejected";
  return `Blocked until ${r.category} consent`;
};

// Curly quotes, from copying out of a chat or document. They break a tag on a real page.
const CURLY = /[\u201C\u201D\u2018\u2019]/;

// The worker's request filter deletes <script> tags, so send what is inside: the src address,
// or the inline code.
function scriptToSend(raw: string): string {
  const text = raw.trim().replace(/[\u201C\u201D]/g, '"').replace(/[\u2018\u2019]/g, "'");
  if (!/<script/i.test(text)) return text;
  if ((text.match(/<script[\s>]/gi) || []).length > 1) {
    if (/<script\b[^>]*\ssrc\s*=/i.test(text)) throw new Error("Paste one script at a time.");
    return text.replace(/<!--[\s\S]*?-->/g, "").replace(/<\/?script\b[^>]*>/gi, "\n").trim(); // one snippet in several inline tags
  }
  const open = text.match(/<script\b[^>]*>/i)?.[0] || "";
  const src = open.match(/\ssrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
  if (src) return src[1] || src[2] || src[3] || "";
  return text.replace(/<script\b[^>]*>/i, "").replace(/<\/script\s*>/i, "").trim();
}

async function call(siteId: string, body?: Record<string, unknown>) {
  const res = await fetch(`/api/script-rules?siteId=${encodeURIComponent(siteId)}`, {
    method: body ? "POST" : "GET",
    credentials: "include",
    headers: body ? { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  // The worker wraps replies as { d: base64 }; parseApiResponse decodes that.
  const data = (await parseApiResponse(res)) as { success?: boolean; error?: string; rules?: Rule[]; analysis?: Analysis; plan?: string; planOk?: boolean } | null;
  if (!res.ok || !data?.success) throw new Error(data?.error || "Something went wrong. Please try again.");
  return data;
}

export function ScriptRulesPanel({ siteId, header }: { siteId: string; header?: React.ReactNode }) {
  const [rules, setRules] = useState<Rule[]>([]);
  const [script, setScript] = useState("");
  const [mode, setMode] = useState<Mode>("reject");
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [acknowledged, setAcknowledged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [plan, setPlan] = useState<{ ok: boolean; name: string } | null>(null); // null until loaded
  const latest = useRef("");
  const [editing, setEditing] = useState<Rule | null>(null); // rule loaded into the box
  const box = useRef<HTMLTextAreaElement>(null);
  const [removing, setRemoving] = useState<string[]>([]); // rule ids being deleted
  const locked = plan?.ok === false;

  const load = useCallback(async () => {
    if (!siteId) return;
    try {
      const data = await call(siteId);
      setRules(data.rules || []);
      setPlan({ ok: data.planOk !== false, name: data.plan || "" });
    } catch (e) {
      setError((e as Error).message);
    }
  }, [siteId]);

  useEffect(() => { void load(); }, [load]);

  // Check the script shortly after typing stops.
  useEffect(() => {
    const value = script.trim();
    latest.current = value;
    setAnalysis(null);
    setAcknowledged(false);
    setError("");
    if (!value || !siteId) return;
    const t = setTimeout(async () => {
      try {
        const data = await call(siteId, { action: "analyze", script: scriptToSend(value) });
        if (latest.current !== value) return;
        const found = data.analysis;
        if (!found) throw new Error("We could not analyse this script. Please try again.");
        setAnalysis(found);
      } catch (e) {
        if (latest.current === value) setError((e as Error).message);
      }
    }, 500);
    return () => clearTimeout(t);
  }, [script, siteId]);

  // From the first keystroke until the check answers (or fails).
  const analysing = !!script.trim() && !analysis && !error;
  const nonCompliant = !!analysis?.tracker;
  const inline = analysis?.kind === "inline";
  const notAllowed = analysis?.level === "known";
  const canSave = !!analysis && !inline && !notAllowed && !busy && (!nonCompliant || acknowledged);

  const save = async (as: Mode = mode) => {
    setBusy(true);
    setError("");
    try {
      const data = await call(siteId, { action: "save", script: scriptToSend(script), mode: as, category: analysis?.category || "marketing", acknowledge: nonCompliant && acknowledged });
      // Edited to a different script: the new rule is saved, so take the old one away.
      const savedAs = data.analysis?.rule;
      if (editing && savedAs && savedAs !== editing.url) await call(siteId, { action: "delete", id: editing.id });
      setEditing(null);
      setScript("");
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (r: Rule) => {
    setEditing(r);
    setScript(`https://${r.url}`);
    setMode(r.mode === "always" ? "always" : "reject");
    box.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    box.current?.focus();
  };
  const cancelEdit = () => { setEditing(null); setScript(""); };

  const remove = async (id: string) => {
    setError("");
    if (editing?.id === id) cancelEdit();
    setRemoving((x) => [...x, id]);
    try {
      await call(siteId, { action: "delete", id });
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRemoving((x) => x.filter((y) => y !== id));
    }
  };

  const radio = (value: Mode, title: string, text: string) => (
    <label className={`flex flex-1 min-w-[240px] gap-3 p-4 rounded-[8px] border ${locked ? "cursor-not-allowed opacity-60" : "cursor-pointer"} ${mode === value ? "border-[#007AFF] bg-[#E8F3FF]" : "border-[#D9D9D9]"}`}>
      <input type="radio" name="cb-script-mode" checked={mode === value} disabled={locked} onChange={() => { setMode(value); setAcknowledged(false); }} />
      <span>
        <span className="block text-[14px] font-semibold text-[#111827]">{title}</span>
        <span className="block text-[13px] text-[#4B5563]">{text}</span>
      </span>
    </label>
  );

  return (
    <main className="w-full max-w-[1228px] mx-auto box-border px-4 sm:px-10 pt-8 pb-20 flex flex-col gap-5 text-[#111827] tracking-[-0.02em] antialiased">
      {header}
      <div>
        <h2 className="m-0 text-[20px] font-semibold tracking-[-0.5px] text-black">Whitelist scripts</h2>
        <p className="m-0 mt-[6px] text-[15px] leading-[22px] max-w-[760px] text-[#4B5563]">
          ConsentBit blocks scripts that may track visitors until they accept cookies. If a script your site needs is blocked, such as a chat
          widget or a booking form, whitelist it here so it can run before the visitor makes a choice. Changes apply on the next page load.
        </p>
      </div>

      {locked && (
        <div className="box-border max-w-[1074px] rounded-[8px] bg-[#F5F3FF] shadow-[inset_0_0_0_1px_#DDD6FE] px-4 py-3 text-[13px] text-[#5B21B6]">
          Whitelisting scripts is available on the <b>Growth</b> plan (this site is on {plan?.name || "a lower plan"}).
          {rules.length ? " Your saved rules are kept but not applied. They apply again on Growth." : ""}{" "}
          <a href={`/dashboard/${encodeURIComponent(siteId)}/upgrade`} className="font-medium underline">Upgrade to Growth</a>
        </div>
      )}

      <div className="flex flex-col gap-4 rounded-[10px] shadow-[inset_0_0_0_1px_#E5E5E5] bg-white max-w-[1074px] box-border px-6 py-[22px]">
        <label className="text-[14px] font-medium text-[#111827]" htmlFor="cb-script-input">{editing ? "Edit script" : "Script to whitelist"}</label>
        <p className="m-0 -mt-2 text-[13px] text-[#4B5563]">Paste the script&apos;s address or the full script tag from your site. We check it before you save.</p>
        <textarea
          id="cb-script-input"
          ref={box}
          value={script}
          disabled={!plan?.ok}
          onChange={(e) => setScript(e.target.value)}
          rows={3}
          spellCheck={false}
          placeholder='https://example.com/widget.js  or  <script src="..."></script>'
          className="box-border w-full resize-y rounded-[8px] border border-[#D9D9D9] p-3 font-mono text-[13px] disabled:bg-[#F9F9FA] disabled:cursor-not-allowed"
        />

        <div className="flex flex-wrap gap-3">
          {radio("reject", "Run before consent, block if rejected", "Runs as soon as the page loads. Once the visitor rejects analytics or marketing cookies, it is blocked from the next page load.")}
          {radio("always", "Never block", "Runs before consent and also after the visitor rejects. For essential scripts only.")}
        </div>


        {CURLY.test(script) && (
          <p className="m-0 text-[13px] text-[#8A5A00]">
            This tag has curly quotes (“ ”). We can read it here, but it will not work on your site. Use straight quotes (&quot; &quot;) there.
          </p>
        )}
        <div role="status" className={analysing ? "flex items-center gap-2 text-[13px] text-[#4B5563]" : "sr-only"}>
          {analysing && (
            <>
              <span aria-hidden="true" className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-[#CFE4FF] border-t-[#007AFF]" />
              Analysing script…
            </>
          )}
        </div>

        {analysis?.tracker && (
          <div role="alert" className="rounded-[8px] border border-[#F5C2C0] bg-[#FDECEC] p-4 text-[13px] text-[#8A1C16]">
            <p className="m-0 font-semibold">
              {analysis.level === "tool"
                ? `This is a ${analysis.toolType} tool (${analysis.vendor}). It can set cookies, so running it before consent may not be compliant.`
                : analysis.level === "possible"
                ? `This script may track visitors: it ${analysis.reasons.join(", ")}. Running it before consent may not be compliant.`
                : `This is a tracking script${analysis.vendor ? ` (${analysis.vendor})` : ""}${analysis.source && analysis.source !== "ConsentBit" ? `, listed by ${analysis.source}` : ""}. It cannot be unblocked before consent.`}
            </p>
            <p className="m-0 mt-1">
              {analysis.level === "tool"
                ? "This rule allows only this tool. Analytics and marketing scripts on your site stay blocked until the visitor consents."
                : `Privacy laws such as GDPR and the ePrivacy Directive require consent before trackers run. ${notAllowed ? "It must stay blocked until the visitor consents." : "Only continue if you are certain this script sets no tracking cookies."}`}
            </p>
            {notAllowed && !inline && (
              <button type="button" onClick={() => void save("consent")} disabled={busy} className="mt-2 h-9 rounded-[8px] border border-[#8A1C16] bg-white px-4 text-[13px] font-semibold text-[#8A1C16] disabled:opacity-50">
                Block it until consent
              </button>
            )}
            {!inline && !notAllowed && (
              <label className="mt-3 flex items-start gap-2 cursor-pointer leading-[20px]">
                <input type="checkbox" className="mt-[2px] h-4 w-4 shrink-0 cursor-pointer" checked={acknowledged} onChange={(e) => setAcknowledged(e.target.checked)} />
                <span>I understand this may not be compliant and I want to run it without consent.</span>
              </label>
            )}
          </div>
        )}
        {analysis && !analysis.tracker && (
          <p className="m-0 text-[13px] text-[#4B5563]">{analysis.unchecked.length ? `We could not check ${analysis.unchecked.join(" or ")}, so we cannot tell whether this script tracks visitors.` : "We couldn't identify this script as a tracker."} Please make sure it doesn't collect visitor data before letting it run without consent.</p>
        )}
        {inline && !notAllowed && (
          <p className="m-0 text-[13px] text-[#8A5A00]">
            Inline code cannot be saved as a rule. To stop it being blocked, add <code>data-category=&quot;essential&quot;</code> to its script tag on your site.
          </p>
        )}
        {error && <p role="alert" className="m-0 text-[13px] text-[#B42318]">{error}</p>}

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => void save()}
            disabled={!canSave}
            className="h-10 rounded-[8px] bg-[#007AFF] px-5 text-[14px] font-semibold text-white disabled:opacity-50"
          >
            {busy ? "Saving..." : editing ? "Update rule" : "Save rule"}
          </button>
          {editing && (
            <button type="button" onClick={cancelEdit} disabled={busy} className="h-10 rounded-[8px] border border-[#D9D9D9] bg-white px-5 text-[14px] font-medium text-[#111827] disabled:opacity-50">
              Cancel
            </button>
          )}
        </div>
      </div>

      {rules.length > 0 && (
        <ul className="m-0 list-none rounded-[10px] shadow-[inset_0_0_0_1px_#E5E5E5] bg-white max-w-[1074px] p-0">
          {rules.map((r) => { const gone = removing.includes(r.id); return (
            <li key={r.id} aria-busy={gone} className={`flex flex-wrap items-center gap-3 border-b border-[#EEEEEE] px-6 py-4 last:border-b-0 ${editing?.id === r.id ? "bg-[#E8F3FF]" : ""} ${gone ? "bg-[#F9F9FA]" : ""}`}>
              <span className={`min-w-0 flex-1 break-all font-mono text-[13px] ${gone ? "text-[#9CA3AF] line-through" : "text-[#111827]"}`}>{r.url}</span>
              <span className="text-[13px] text-[#4B5563]">
                {describe(r)}
              </span>
              {r.mode !== "consent" && !!r.tracker && (
                <span className="rounded-full bg-[#FDECEC] px-2 py-[2px] text-[12px] font-semibold text-[#B42318]">{Number(r.tracker) === 3 ? "Sets cookies" : Number(r.tracker) === 2 ? "Possible tracker" : "Not compliant"}</span>
              )}
              {locked && <span className="rounded-full bg-[#F1F5F9] px-2 py-[2px] text-[12px] font-medium text-[#4B5563]">Not applied · needs Growth</span>}
              {gone ? (
                <span role="status" className="flex h-8 items-center gap-2 text-[13px] text-[#4B5563]">
                  <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-[#FDD8D5] border-t-[#AC2734]" />
                  Removing…
                </span>
              ) : (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => startEdit(r)}
                  disabled={locked}
                  aria-label={`Edit ${r.url}`}
                  title={locked ? "Available on the Growth plan" : "Edit"}
                  className="grid h-8 w-8 place-items-center rounded-[6px] text-[#4B5563] hover:bg-[#E8F3FF] hover:text-[#007AFF] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <PencilIcon />
                </button>
                <button
                  type="button"
                  onClick={() => void remove(r.id)}
                  aria-label={`Remove ${r.url}`}
                  title="Remove"
                  className="grid h-8 w-8 place-items-center rounded-[6px] text-[#4B5563] hover:bg-[#FEF2F2] hover:text-[#AC2734]"
                >
                  <TrashIcon />
                </button>
              </div>
              )}
            </li>
          ); })}
        </ul>
      )}
    </main>
  );
}
