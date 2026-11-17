"use client";
import { useT } from "@/lib/i18n-client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, X, ZoomIn } from "lucide-react";

/**
 * Galerie produit.
 *  - Ordinateur : la photo s'agrandit sous le curseur (×2,2) ; un clic l'ouvre en plein écran.
 *  - Mobile : on fait glisser les photos ; un appui ouvre le plein écran, où l'on zoome avec deux doigts.
 */
export function Gallery({
  images,
  name,
  badge,
}: {
  images: string[];
  name: string;
  badge?: React.ReactNode;
}) {
  const t = useT();
  const rail = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const [full, setFull] = useState(false);
  const [big, setBig] = useState(false); // plein écran : photo agrandie ou ajustée

  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    const on = () => setActive(Math.round(el.scrollLeft / el.clientWidth));
    el.addEventListener("scroll", on, { passive: true });
    return () => el.removeEventListener("scroll", on);
  }, []);

  const go = useCallback(
    (n: number) => {
      const i = (n + images.length) % images.length;
      setActive(i);
      setBig(false);
      rail.current?.scrollTo({
        left: i * rail.current.clientWidth,
        behavior: full ? "auto" : "smooth",
      });
    },
    [images.length, full],
  );

  useEffect(() => {
    if (!full) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFull(false);
      if (e.key === "ArrowRight") go(active + 1);
      if (e.key === "ArrowLeft") go(active - 1);
    };
    document.addEventListener("keydown", key);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", key);
      document.body.style.overflow = "";
    };
  }, [full, active, go]);

  if (!images.length)
    return (
      <div className="aspect-square rounded-card bg-white shadow-soft bg-surface" />
    );
  const alt = (i: number) => (i === 0 ? name : `${name}, vue ${i + 1}`);
  const hover =
    typeof window !== "undefined" &&
    window.matchMedia("(hover: hover)").matches;

  return (
    <div className="lg:flex lg:flex-row-reverse lg:gap-3">
      <div className="relative min-w-0 flex-1 overflow-hidden rounded-card bg-white shadow-soft">
        <div ref={rail} className="rail flex overflow-x-auto">
          {images.map((src, i) => (
            <button
              type="button"
              key={src}
              aria-label={`Agrandir la photo ${i + 1}`}
              className="relative aspect-square w-full shrink-0 cursor-zoom-in overflow-hidden"
              onClick={() => {
                setFull(true);
                setBig(false);
              }}
              onMouseMove={(e) => {
                if (!hover) return;
                const r = e.currentTarget.getBoundingClientRect();
                setZoom({
                  x: ((e.clientX - r.left) / r.width) * 100,
                  y: ((e.clientY - r.top) / r.height) * 100,
                });
              }}
              onMouseLeave={() => setZoom(null)}
            >
              <Image
                src={src}
                alt={alt(i)}
                fill
                priority={i === 0}
                sizes="(min-width:1024px) 560px, 100vw"
                className="object-contain p-3 md:p-5"
                style={
                  zoom && i === active
                    ? {
                        transform: "scale(2.2)",
                        transformOrigin: `${zoom.x}% ${zoom.y}%`,
                      }
                    : undefined
                }
              />
            </button>
          ))}
        </div>
        {badge && (
          <div className="pointer-events-none absolute start-3 top-3">
            {badge}
          </div>
        )}
        <span className="pointer-events-none absolute bottom-3 end-3 grid size-9 place-items-center rounded-full bg-white/90 text-ink shadow-soft">
          <ZoomIn className="size-[18px]" />
        </span>
        {images.length > 1 && (
          <span className="tabular pointer-events-none absolute bottom-3 start-3 rounded-full bg-ink/75 px-2.5 py-1 text-[12px] font-medium text-white lg:hidden">
            {active + 1} / {images.length}
          </span>
        )}
      </div>

      {images.length > 1 && (
        <ul className="hidden max-h-[560px] shrink-0 flex-col gap-2 overflow-y-auto lg:flex">
          {images.map((src, i) => (
            <li key={src}>
              <button
                onClick={() => go(i)}
                onMouseEnter={() => go(i)}
                aria-label={`Afficher la photo ${i + 1}`}
                aria-current={i === active}
                className={`relative block size-[68px] overflow-hidden rounded-btn border bg-white transition-colors ${i === active ? "border-ink" : "border-line hover:border-ink/40"}`}
              >
                <Image
                  src={src}
                  alt=""
                  fill
                  sizes="68px"
                  className="object-contain p-1"
                />
              </button>
            </li>
          ))}
        </ul>
      )}

      {full &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Photos : ${name}`}
            className="fixed inset-0 z-[80] flex flex-col bg-white"
          >
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-line px-4">
              <p className="tabular text-sm font-semibold">
                {active + 1} / {images.length}
              </p>
              <button
                autoFocus
                onClick={() => setFull(false)}
                className="grid size-10 place-items-center rounded-full hover:bg-surface"
                aria-label={t("Fermer")}
              >
                <X className="size-6" />
              </button>
            </div>
            {/* Zone défilable : le zoom à deux doigts du navigateur y fonctionne, et un clic agrandit à 250 % */}
            <div
              className="relative min-h-0 flex-1 overflow-auto [touch-action:pan-x_pan-y_pinch-zoom]"
              onClick={() => setBig((b) => !b)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={images[active]}
                alt={alt(active)}
                className={
                  big
                    ? "h-auto w-[250%] max-w-none cursor-zoom-out md:w-[160%]"
                    : "mx-auto h-full w-full cursor-zoom-in object-contain p-2"
                }
                draggable={false}
              />
            </div>
            {images.length > 1 && (
              <div className="flex shrink-0 items-center justify-center gap-2 border-t border-line p-3">
                <button
                  onClick={() => go(active - 1)}
                  className="grid size-10 place-items-center rounded-full border border-line hover:border-ink"
                  aria-label={t("Photo précédente")}
                >
                  <ChevronLeft className="size-5" />
                </button>
                <ul className="flex max-w-[70vw] gap-2 overflow-x-auto">
                  {images.map((src, i) => (
                    <li key={src} className="shrink-0">
                      <button
                        onClick={() => go(i)}
                        aria-label={`Photo ${i + 1}`}
                        aria-current={i === active}
                        className={`relative block size-12 overflow-hidden rounded-btn border bg-white ${i === active ? "border-ink" : "border-line"}`}
                      >
                        <Image
                          src={src}
                          alt=""
                          fill
                          sizes="48px"
                          className="object-contain p-0.5"
                        />
                      </button>
                    </li>
                  ))}
                </ul>
                <button
                  onClick={() => go(active + 1)}
                  className="grid size-10 place-items-center rounded-full border border-line hover:border-ink"
                  aria-label={t("Photo suivante")}
                >
                  <ChevronRight className="size-5" />
                </button>
              </div>
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}
