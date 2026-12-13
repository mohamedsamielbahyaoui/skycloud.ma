"use client";

import { useState } from "react";
import { Check, ChevronDown, Globe } from "lucide-react";
import { LANG_COOKIE, LANG_LABELS, LANGS, type Lang } from "@/lib/i18n-core";
import { useLang } from "@/lib/i18n-client";

/** Choix de la langue : enregistré dans un cookie, la page est rechargée dans la langue choisie. */
/** `compact` : version resserrée (sans flèche) sur les petits téléphones, pour tenir dans l'en-tête. */
export function LangSwitch({ dark, up, compact }: { dark?: boolean; up?: boolean; compact?: boolean }) {
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const pick = (l: Lang) => {
    document.cookie = `${LANG_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
    location.reload();
  };
  return (
    <div className="relative" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="listbox" aria-label="Langue / Language / اللغة" className={`flex h-9 items-center gap-1.5 rounded-full px-2.5 text-[12.5px] ${compact ? "max-[399px]:gap-1 max-[399px]:px-1.5" : ""} font-semibold uppercase transition ${dark ? "text-white hover:bg-white/10" : "text-ink hover:bg-surface"}`}>
        <Globe className="size-4" /> {lang} <ChevronDown className={`size-3.5 transition-transform ${open ? "rotate-180" : ""} ${compact ? "max-[399px]:hidden" : ""}`} />
      </button>
      {open && (
        <ul role="listbox" className={`absolute end-0 z-[70] w-40 overflow-hidden rounded-[16px] bg-white p-1.5 text-ink shadow-pop ${up ? "bottom-full mb-1.5" : "top-full mt-1.5"}`}>
          {LANGS.map((l) => (
            <li key={l}>
              <button type="button" role="option" aria-selected={l === lang} onClick={() => pick(l)} lang={l} className="flex w-full items-center justify-between rounded-[12px] px-3 py-2.5 text-start text-[14px] font-medium hover:bg-surface">
                {LANG_LABELS[l]} {l === lang && <Check className="size-4 text-accent" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
