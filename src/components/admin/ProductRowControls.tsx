"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Eye, EyeOff, Star } from "lucide-react";
import { quickUpdateProduct } from "@/app/admin/actions";

/** Modification rapide du prix et du stock, directement dans la liste. */
export function QuickNumber({ id, field, value, suffix }: { id: number; field: "price" | "stock"; value: number; suffix?: string }) {
  const router = useRouter();
  const [v, setV] = useState(String(value));
  const [state, setState] = useState<"idle" | "saved" | "error">("idle");
  const [pending, start] = useTransition();

  function save() {
    const n = Number(v.replace(",", "."));
    if (v.trim() === "" || n === value) return setV(String(value));
    start(async () => {
      const res = await quickUpdateProduct(id, { [field]: n });
      setState(res.ok ? "saved" : "error");
      if (!res.ok) setV(String(value));
      else router.refresh();
      setTimeout(() => setState("idle"), 1400);
    });
  }

  return (
    <span className="inline-flex items-center gap-1.5">
      <input
        value={v}
        inputMode={field === "price" ? "decimal" : "numeric"}
        onChange={(e) => setV(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        disabled={pending}
        aria-label={field === "price" ? "Prix en dirhams" : "Quantité en stock"}
        className={`tabular h-9 w-[76px] rounded-[9px] border bg-white px-2 text-right text-sm font-semibold outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/15 ${
          state === "saved" ? "border-success bg-emerald-50" : state === "error" ? "border-danger bg-red-50" : "border-line hover:border-ink/30"
        }`}
      />
      {suffix && <span className="text-xs text-muted">{suffix}</span>}
    </span>
  );
}

export function QuickToggles({ id, active, featured }: { id: number; active: boolean; featured: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const set = (patch: { active?: boolean; featured?: boolean }) =>
    start(async () => {
      await quickUpdateProduct(id, patch);
      router.refresh();
    });
  return (
    <span className={`relative z-10 inline-flex gap-1 ${pending ? "opacity-50" : ""}`}>
      <button onClick={() => set({ featured: !featured })} title={featured ? "Retirer de la une" : "Mettre à la une"} aria-pressed={featured} className={`grid size-9 place-items-center rounded-[9px] transition hover:bg-surface ${featured ? "text-amber-500" : "text-muted/50"}`}>
        <Star className="size-[18px]" fill={featured ? "currentColor" : "none"} />
      </button>
      <button onClick={() => set({ active: !active })} title={active ? "Masquer de la boutique" : "Afficher dans la boutique"} aria-pressed={active} className={`grid size-9 place-items-center rounded-[9px] transition hover:bg-surface ${active ? "text-success" : "text-muted/60"}`}>
        {active ? <Eye className="size-[18px]" /> : <EyeOff className="size-[18px]" />}
      </button>
    </span>
  );
}
