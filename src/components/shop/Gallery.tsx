"use client";
import { useT } from "@/lib/i18n-client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, RotateCcw, X, ZoomIn, ZoomOut } from "lucide-react";

/**
 * Galerie produit.
 *  - Ordinateur : la photo s'agrandit sous le curseur ; un clic l'ouvre en plein écran.
 *  - Mobile : on fait glisser les photos ; un appui ouvre le plein écran.
 *  - Plein écran (visionneuse libre) : zoom à deux doigts, à la molette, au double appui / double clic
 *    ou avec les boutons + et − ; on déplace la photo agrandie du doigt ou à la souris ;
 *    sans zoom, on glisse pour passer à la photo suivante. Flèches du clavier et Échap.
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
    // Téléphone et tablette : la galerie remplit la hauteur que lui laisse la fiche (premier écran) ;
    // ordinateur : carré, comme avant.
    <div className="max-lg:h-full lg:flex lg:flex-row-reverse lg:gap-3">
      <div className="relative min-w-0 flex-1 overflow-hidden rounded-card bg-white shadow-soft max-lg:h-full">
        <div ref={rail} className="rail flex overflow-x-auto max-lg:h-full">
          {images.map((src, i) => (
            <button
              type="button"
              key={src}
              aria-label={`Agrandir la photo ${i + 1}`}
              className="relative w-full shrink-0 cursor-zoom-in overflow-hidden max-lg:h-full lg:aspect-square"
              onClick={() => setFull(true)}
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
                className="object-contain p-3 transition-transform duration-200 ease-out md:p-5"
                style={
                  zoom && i === active
                    ? {
                        transform: "scale(2.4)",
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
            <ZoomViewer
              key={active}
              src={images[active]}
              alt={alt(active)}
              counter={`${active + 1} / ${images.length}`}
              onClose={() => setFull(false)}
              onPrev={images.length > 1 ? () => go(active - 1) : undefined}
              onNext={images.length > 1 ? () => go(active + 1) : undefined}
              labels={{ close: t("Fermer"), zoomIn: t("Zoomer"), zoomOut: t("Dézoomer"), reset: t("Taille normale"), prev: t("Photo précédente"), next: t("Photo suivante"), hintTouch: t("Pincez ou touchez deux fois pour zoomer"), hintMouse: t("Cliquez ou utilisez la molette pour zoomer") }}
            />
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

const MAX = 5; // zoom maximal (×5)
const STEP = 2.5; // zoom du double appui / double clic

type View = { s: number; x: number; y: number };

/** Visionneuse plein écran : zoom et déplacement libres, au doigt comme à la souris. */
function ZoomViewer({
  src,
  alt,
  counter,
  onClose,
  onPrev,
  onNext,
  labels,
}: {
  src: string;
  alt: string;
  counter: string;
  onClose: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  labels: { close: string; zoomIn: string; zoomOut: string; reset: string; prev: string; next: string; hintTouch: string; hintMouse: string };
}) {
  const stage = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ s: 1, x: 0, y: 0 });
  const [moving, setMoving] = useState(false); // pas d'animation pendant un geste : la photo suit le doigt
  const viewRef = useRef(view);
  viewRef.current = view;

  const pic = useRef<HTMLImageElement>(null);

  /**
   * Garde la photo dans le cadre : ses bords ne dépassent jamais vers l'intérieur (pas de vide blanc),
   * et sur un axe où elle est plus petite que l'écran elle reste centrée.
   */
  const clamp = useCallback((v: View): View => {
    const el = stage.current;
    if (!el || v.s <= 1) return { s: Math.max(1, v.s), x: 0, y: 0 };
    const W = el.clientWidth, H = el.clientHeight;
    const nw = pic.current?.naturalWidth || W, nh = pic.current?.naturalHeight || H;
    const fit = Math.min((W - 16) / nw, (H - 16) / nh); // taille affichée (object-contain, marge p-2)
    const mx = Math.max(0, (nw * fit * v.s - W) / 2);
    const my = Math.max(0, (nh * fit * v.s - H) / 2);
    return { s: v.s, x: Math.min(mx, Math.max(-mx, v.x)), y: Math.min(my, Math.max(-my, v.y)) };
  }, []);

  /** Zoome vers un point de l'écran (px, py relatifs au centre du cadre) : ce point reste sous le doigt. */
  const zoomAt = useCallback(
    (s2: number, px: number, py: number) => {
      const v = viewRef.current;
      const s = Math.min(MAX, Math.max(1, s2));
      const k = s / v.s;
      setView(clamp({ s, x: px - (px - v.x) * k, y: py - (py - v.y) * k }));
    },
    [clamp],
  );

  const center = (clientX: number, clientY: number) => {
    const r = stage.current!.getBoundingClientRect();
    return { px: clientX - r.left - r.width / 2, py: clientY - r.top - r.height / 2 };
  };

  // Molette (ordinateur) : zoom progressif sous le curseur
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const { px, py } = center(e.clientX, e.clientY);
      zoomAt(viewRef.current.s * Math.exp(-e.deltaY * 0.0018), px, py);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [zoomAt]);

  // Gestes : un doigt (ou la souris) déplace, deux doigts zooment, glisser sans zoom change de photo
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ dist: number; s: number; mid: { x: number; y: number }; v: View } | null>(null);
  const start = useRef<{ x: number; y: number; t: number; v: View } | null>(null);
  const lastTap = useRef(0);
  const multi = useRef(false); // le geste en cours a utilisé deux doigts : ni appui ni glissement à la fin

  const down = (e: React.PointerEvent) => {
    if (pts.current.size === 0) multi.current = false;
    try {
      e.currentTarget.setPointerCapture(e.pointerId); // le geste continue même si le doigt sort du cadre
    } catch {}
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setMoving(true);
    if (pts.current.size === 1) start.current = { x: e.clientX, y: e.clientY, t: performance.now(), v: viewRef.current };
    if (pts.current.size === 2) {
      multi.current = true;
      const [a, b] = [...pts.current.values()];
      gesture.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), s: viewRef.current.s, mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, v: viewRef.current };
    }
  };

  const move = (e: React.PointerEvent) => {
    if (!pts.current.has(e.pointerId)) return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size >= 2 && gesture.current) {
      const [a, b] = [...pts.current.values()];
      const g = gesture.current;
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const s = Math.min(MAX, Math.max(1, (g.s * Math.hypot(a.x - b.x, a.y - b.y)) / g.dist));
      const c = center(g.mid.x, g.mid.y);
      const k = s / g.v.s;
      setView(clamp({ s, x: c.px - (c.px - g.v.x) * k + (mid.x - g.mid.x), y: c.py - (c.py - g.v.y) * k + (mid.y - g.mid.y) }));
    } else if (start.current) {
      const st = start.current;
      if (st.v.s > 1) setView(clamp({ s: st.v.s, x: st.v.x + e.clientX - st.x, y: st.v.y + e.clientY - st.y }));
      else setView({ s: 1, x: e.clientX - st.x, y: 0 }); // aperçu du glissement vers la photo voisine
    }
  };

  const up = (e: React.PointerEvent) => {
    pts.current.delete(e.pointerId);
    if (pts.current.size === 1) {
      // il reste un doigt après un pincement : il reprend le déplacement depuis sa position
      const [p] = [...pts.current.values()];
      start.current = { x: p.x, y: p.y, t: performance.now(), v: viewRef.current };
      gesture.current = null;
      return;
    }
    if (pts.current.size > 0) return;
    setMoving(false);
    gesture.current = null;
    const st = start.current;
    start.current = null;
    if (!st) return;
    if (multi.current) {
      // fin d'un pincement : la photo se recale simplement dans le cadre
      setView((v) => clamp(v));
      return;
    }
    const dx = e.clientX - st.x, dy = e.clientY - st.y;
    const tap = Math.hypot(dx, dy) < 8 && performance.now() - st.t < 300;
    if (st.v.s <= 1 && !tap) {
      // pas de zoom : un glissement franc change de photo, sinon la photo revient au centre
      if (dx < -60 && onNext) return onNext();
      if (dx > 60 && onPrev) return onPrev();
      setView({ s: 1, x: 0, y: 0 });
      return;
    }
    if (!tap) return;
    const now = performance.now();
    const double = now - lastTap.current < 320;
    lastTap.current = now;
    // souris : un clic suffit ; doigt : double appui (un simple appui ne fait rien)
    if (e.pointerType === "mouse" || double) {
      lastTap.current = 0;
      const { px, py } = center(e.clientX, e.clientY);
      if (viewRef.current.s > 1.05) setView({ s: 1, x: 0, y: 0 });
      else zoomAt(STEP, px, py);
    }
  };

  const zoomBy = (f: number) => zoomAt(viewRef.current.s * f, 0, 0);
  const zoomed = view.s > 1.01;
  const iconBtn = "grid size-10 place-items-center rounded-full transition hover:bg-surface disabled:opacity-30";

  return (
    <>
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-line px-3">
        <p className="tabular min-w-12 text-sm font-semibold">{counter}</p>
        <div className="flex items-center gap-1">
          <button onClick={() => zoomBy(1 / 1.6)} disabled={!zoomed} className={iconBtn} aria-label={labels.zoomOut}>
            <ZoomOut className="size-5" />
          </button>
          <span className="tabular w-12 text-center text-[13px] font-semibold text-muted">{Math.round(view.s * 100)} %</span>
          <button onClick={() => zoomBy(1.6)} disabled={view.s >= MAX} className={iconBtn} aria-label={labels.zoomIn}>
            <ZoomIn className="size-5" />
          </button>
          <button onClick={() => setView({ s: 1, x: 0, y: 0 })} disabled={!zoomed} className={iconBtn} aria-label={labels.reset}>
            <RotateCcw className="size-[18px]" />
          </button>
        </div>
        <button autoFocus onClick={onClose} className={iconBtn} aria-label={labels.close}>
          <X className="size-6" />
        </button>
      </div>
      <div
        ref={stage}
        className={`relative min-h-0 flex-1 select-none overflow-hidden [touch-action:none] ${zoomed ? (moving ? "cursor-grabbing" : "cursor-grab") : "cursor-zoom-in"}`}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={pic}
          src={src}
          alt={alt}
          draggable={false}
          className={`pointer-events-none size-full object-contain p-2 will-change-transform ${moving ? "" : "transition-transform duration-300 ease-out"}`}
          style={{ transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.s})` }}
        />
        {onPrev && !zoomed && (
          <button onClick={onPrev} onPointerDown={(e) => e.stopPropagation()} className="absolute start-3 top-1/2 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-white/90 shadow-soft hover:bg-white md:grid" aria-label={labels.prev}>
            <ChevronLeft className="size-6" />
          </button>
        )}
        {onNext && !zoomed && (
          <button onClick={onNext} onPointerDown={(e) => e.stopPropagation()} className="absolute end-3 top-1/2 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-white/90 shadow-soft hover:bg-white md:grid" aria-label={labels.next}>
            <ChevronRight className="size-6" />
          </button>
        )}
        {!zoomed && (
          <p className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-[12px] text-muted">
            <span className="md:hidden">{labels.hintTouch}</span>
            <span className="hidden md:inline">{labels.hintMouse}</span>
          </p>
        )}
      </div>
    </>
  );
}
