"use client";
import { useT } from "@/lib/i18n-client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/** Rail horizontal avec flèches (défilement au doigt sur mobile). */
export function Rail({ children, header, dark }: { children: React.ReactNode; header: React.ReactNode; dark?: boolean }) {
  const t = useT();
  const ref = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const on = () => setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 });
    on();
    el.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      el.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
    };
  }, []);

  const move = (dir: 1 | -1) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: "smooth" });
  const btn = `grid size-9 place-items-center rounded-full border transition-colors disabled:opacity-30 ${dark ? "border-white/30 text-white hover:bg-white hover:text-ink" : "border-line bg-white text-ink hover:border-ink"}`;

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-4 md:mb-5">
        {header}
        <div className="hidden shrink-0 gap-2 md:flex">
          <button onClick={() => move(-1)} disabled={edge.start} className={btn} aria-label={t("Défiler vers la gauche")}>
            <ChevronLeft className="size-5" />
          </button>
          <button onClick={() => move(1)} disabled={edge.end} className={btn} aria-label={t("Défiler vers la droite")}>
            <ChevronRight className="size-5" />
          </button>
        </div>
      </div>
      <ul ref={ref} className="rail -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-2 md:-mx-0 md:gap-4 md:px-0">
        {children}
      </ul>
    </>
  );
}
