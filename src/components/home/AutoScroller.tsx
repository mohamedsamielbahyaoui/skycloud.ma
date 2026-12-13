"use client";

import { useEffect, useRef } from "react";

/**
 * Défilé horizontal continu que l'on peut aussi faire défiler soi-même (doigt, molette, glisser à la souris).
 * Il reprend tout seul peu après la fin du geste. Le contenu doit être fourni en double pour boucler sans saut.
 */
export function AutoScroller({ children, speed = 40, className = "" }: { children: React.ReactNode; speed?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let pos = el.scrollLeft;
    let hover = false;
    let touching = false; // doigt posé sur le défilé
    let holdUntil = 0; // l'utilisateur vient d'agir : très courte pause avant de reprendre
    let last = performance.now();
    let raf = 0;
    const half = () => el.scrollWidth / 2;
    // reprise quasi immédiate (le temps que l'élan du doigt ou de la molette s'arrête)
    const hold = (ms = 250) => (holdUntil = performance.now() + ms);

    const tick = (now: number) => {
      const dt = Math.min(64, now - last);
      last = now;
      if (!still && !hover && !touching && !drag && now > holdUntil && document.visibilityState === "visible") {
        pos += (speed * dt) / 1000;
        if (pos >= half()) pos -= half();
        el.scrollLeft = pos;
      }
      raf = requestAnimationFrame(tick);
    };

    const onScroll = () => {
      if (Math.abs(el.scrollLeft - pos) < 2) return; // notre propre déplacement
      // défilement de l'utilisateur : on suit sa position et on boucle dans les deux sens
      hold();
      const h = half();
      if (el.scrollLeft >= h) el.scrollLeft -= h;
      else if (el.scrollLeft <= 0) el.scrollLeft += h;
      pos = el.scrollLeft;
    };

    // glisser à la souris
    let drag: { x: number; start: number; moved: boolean } | null = null;
    const down = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button === 0) drag = { x: e.clientX, start: el.scrollLeft, moved: false };
    };
    const move = (e: PointerEvent) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      if (Math.abs(dx) > 5) drag.moved = true;
      if (!drag.moved) return;
      const h = half();
      el.scrollLeft = (((drag.start - dx) % h) + h) % h;
      el.style.cursor = "grabbing";
    };
    const up = () => {
      if (drag?.moved) {
        hold();
        // le relâchement ne doit pas ouvrir le lien sous le curseur
        el.addEventListener("click", (e) => (e.preventDefault(), e.stopPropagation()), { capture: true, once: true });
      }
      drag = null;
      el.style.cursor = "";
    };
    const enter = (e: PointerEvent) => e.pointerType === "mouse" && (hover = true);
    const leave = () => (hover = false);
    const touchStart = () => (touching = true);
    const touchEnd = () => {
      touching = false;
      hold();
    };
    const noDrag = (e: Event) => e.preventDefault(); // pas d'image « fantôme » pendant le glisser

    el.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    el.addEventListener("pointerenter", enter);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("touchstart", touchStart, { passive: true });
    el.addEventListener("touchend", touchEnd, { passive: true });
    el.addEventListener("touchcancel", touchEnd, { passive: true });
    el.addEventListener("dragstart", noDrag);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("scroll", onScroll);
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      el.removeEventListener("pointerenter", enter);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("touchstart", touchStart);
      el.removeEventListener("touchend", touchEnd);
      el.removeEventListener("touchcancel", touchEnd);
      el.removeEventListener("dragstart", noDrag);
    };
  }, [speed]);

  return (
    <div ref={ref} dir="ltr" className={`overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${className}`}>
      <div className="flex w-max">{children}</div>
    </div>
  );
}
