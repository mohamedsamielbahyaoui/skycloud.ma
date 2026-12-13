"use client";

import Link from "@/components/PlainLink";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Plus } from "lucide-react";
import { priceLabel } from "@/lib/format";

export type HeroSpot = { slug: string; x: number; y: number; name: string; price: number };

/**
 * Points cliquables posés sur les produits de la bannière.
 * La photo est recadrée par le navigateur (object-cover) : on refait ici le même calcul
 * pour que chaque point reste sur son produit à toutes les tailles d'écran.
 */
export function HeroSpots({ spots, width, height }: { spots: HeroSpot[]; width: number; height: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number; w: number }[] | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const place = () => {
      const { width: cw, height: ch } = el.getBoundingClientRect();
      const desktop = window.matchMedia("(min-width: 768px)").matches;
      // mêmes réglages que l'image dans HeroSlider (object-[80%_100%] puis md:object-[100%_70%]) ;
      // le calque des points occupe exactement le cadre de l'image
      const box = desktop ? { top: 0, h: ch, px: 1, py: 0.7 } : { top: 0, h: ch, px: 0.8, py: 1 };
      const scale = Math.max(cw / width, box.h / height);
      const ox = (cw - width * scale) * box.px;
      const oy = box.top + (box.h - height * scale) * box.py;
      setPos(spots.map((s) => ({ left: ox + s.x * width * scale, top: oy + s.y * height * scale, w: cw })));
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(el);
    return () => ro.disconnect();
  }, [spots, width, height]);

  return (
    <div ref={ref} className="pointer-events-none absolute inset-0">
      {pos?.map((p, i) => {
        const s = spots[i];
        if (p.left < 24 || p.left > p.w - 24) return null;
        const side = p.left > p.w - 130 ? "end-0" : p.left < 130 ? "start-0" : "left-1/2 -translate-x-1/2";
        return (
          <Link
            key={s.slug}
            href={`/produit/${s.slug}`}
            aria-label={`${s.name} · ${priceLabel(s.price)}`}
            className="group/spot pointer-events-auto absolute z-10 grid size-11 -translate-x-1/2 -translate-y-1/2 animate-fade-in place-items-center hover:z-20 focus-visible:z-20"
            style={{ left: p.left, top: p.top, animationDelay: `${500 + i * 120}ms` }}
          >
            <span className="absolute size-7 animate-ping rounded-full bg-white/50 [animation-duration:2.2s]" style={{ animationDelay: `${i * 350}ms` }} />
            <span className="relative grid size-7 place-items-center rounded-full bg-white text-ink shadow-pop transition duration-300 group-hover/spot:scale-110 group-hover/spot:bg-accent group-hover/spot:text-on-accent group-focus-visible/spot:bg-accent group-focus-visible/spot:text-on-accent">
              <Plus className="size-4 transition-transform duration-300 group-hover/spot:rotate-90" strokeWidth={2.4} />
            </span>
            <span
              dir="auto"
              className={`pointer-events-none absolute bottom-full mb-1.5 flex w-max max-w-[220px] translate-y-1.5 items-center gap-2 rounded-full bg-white py-2 pe-3 ps-4 text-ink opacity-0 shadow-pop transition duration-300 group-hover/spot:translate-y-0 group-hover/spot:opacity-100 group-focus-visible/spot:translate-y-0 group-focus-visible/spot:opacity-100 ${side}`}
            >
              <span className="min-w-0">
                <span className="block truncate text-[12.5px] font-semibold leading-tight">{s.name}</span>
                <span className="tabular block text-[12.5px] font-bold text-accent-ink">{priceLabel(s.price)}</span>
              </span>
              <ArrowRight className="size-4 shrink-0 rtl:rotate-180" />
            </span>
          </Link>
        );
      })}
    </div>
  );
}
