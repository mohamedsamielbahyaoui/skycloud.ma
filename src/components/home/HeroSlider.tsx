"use client";

import Image from "next/image";
import Link from "@/components/PlainLink";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { HeroSpots, type HeroSpot } from "./HeroSpots";

export type HeroSlide = {
  key: string;
  title: string;
  text: string;
  image: string;
  spots?: { width: number; height: number; spots: HeroSpot[] };
  buttons: { label: string; href: string }[];
};

const DELAY = 6500; // durée d'affichage d'une diapositive

/**
 * Bannière d'accueil en diaporama : on glisse du doigt (ou flèches / points), et elle défile seule.
 * Elle s'arrête tant qu'on la touche ou qu'on la survole, puis reprend.
 *  - Téléphone : texte en haut, visuel dessous (il remplit la place restante).
 *  - Ordinateur : texte posé à gauche sur le visuel.
 */
export function HeroSlider({ slides }: { slides: HeroSlide[] }) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const indexRef = useRef(0);
  const holdUntil = useRef(0);
  const hover = useRef(false);

  const go = useCallback(
    (n: number) => {
      const el = track.current;
      if (!el) return;
      const i = (n + slides.length) % slides.length;
      el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
    },
    [slides.length],
  );

  // la position du rail donne la diapositive affichée (glissement au doigt compris)
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const on = () => {
      const i = Math.round(el.scrollLeft / el.clientWidth);
      indexRef.current = i;
      setIndex(i);
    };
    el.addEventListener("scroll", on, { passive: true });
    return () => el.removeEventListener("scroll", on);
  }, []);

  // défilement automatique
  useEffect(() => {
    if (slides.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      if (hover.current || performance.now() < holdUntil.current || document.visibilityState !== "visible") return;
      go(indexRef.current + 1);
    }, DELAY);
    return () => window.clearInterval(id);
  }, [go, slides.length]);

  const hold = () => (holdUntil.current = performance.now() + DELAY);

  return (
    <section
      aria-roledescription="carousel"
      aria-label="À la une"
      className="relative isolate h-full overflow-hidden bg-[linear-gradient(180deg,#061A4D_0%,#123E9E_55%,#1F5FD6_100%)] text-white md:min-h-[540px] md:rounded-card"
      onPointerDown={hold}
      onPointerEnter={(e) => e.pointerType === "mouse" && (hover.current = true)}
      onPointerLeave={() => (hover.current = false)}
      onFocusCapture={hold}
    >
      <div ref={track} className="flex h-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {slides.map((s, n) => (
          <div
            key={s.key}
            role="group"
            aria-roledescription="slide"
            aria-label={`${n + 1} / ${slides.length}`}
            className="relative flex h-full w-full shrink-0 snap-start snap-always flex-col md:block md:min-h-[540px]"
          >
            <div className="relative z-20 shrink-0 px-5 pb-1.5 pt-3.5 md:max-w-[56%] md:px-10 md:pb-0 md:pt-14">
              <h2 className="text-[22px] font-bold leading-[1.1] tracking-[-0.02em] [text-wrap:balance] md:text-[48px] md:leading-[1.08]">{s.title}</h2>
              {/* écrans de téléphone peu hauts : la phrase s'efface pour laisser la place au visuel */}
              <p className="mt-1 line-clamp-2 max-w-md text-[13.5px] leading-snug text-white/90 max-md:[@media(max-height:720px)]:hidden md:mt-4 md:text-[17px] md:leading-relaxed">{s.text}</p>
              <div className="mt-2.5 flex flex-wrap gap-2 md:mt-7 md:gap-3">
                {s.buttons.map((b, k) => (
                  <Link
                    key={b.href + b.label}
                    href={b.href}
                    className={`inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold transition md:h-12 md:px-6 md:text-[15px] ${
                      k === 0 ? "bg-white text-ink hover:bg-white/90" : "bg-white/15 text-white ring-1 ring-inset ring-white/35 backdrop-blur hover:bg-white/25"
                    }`}
                  >
                    {b.label}
                    {k === 0 && <ArrowRight className="size-4 rtl:rotate-180 md:size-[18px]" />}
                  </Link>
                ))}
              </div>
            </div>
            {/* visuel : sous le texte sur téléphone, en fond sur ordinateur */}
            <div className="relative min-h-0 flex-1 [mask-image:linear-gradient(transparent,#000_16%)] md:absolute md:inset-0 md:-z-10 md:[mask-image:none]">
              <Image
                src={s.image}
                alt=""
                fill
                priority={n === 0}
                loading={n === 0 ? undefined : "eager"} // les diapositives suivantes sont prêtes avant qu'on y arrive
                sizes="(min-width:1024px) 960px, 100vw"
                className="object-cover object-[80%_100%] md:object-[100%_70%]"
              />
              <div className="absolute inset-0 hidden bg-gradient-to-r from-black/35 via-black/5 to-transparent md:block" />
              {s.spots && s.spots.spots.length > 0 && <HeroSpots {...s.spots} />}
            </div>
          </div>
        ))}
      </div>

      {slides.length > 1 && (
        <>
          <div className="pointer-events-none absolute inset-x-0 bottom-2.5 z-30 flex justify-center gap-1.5 md:bottom-5">
            {slides.map((s, n) => (
              <button
                key={s.key}
                type="button"
                onClick={() => (hold(), go(n))}
                aria-label={`Diapositive ${n + 1}`}
                aria-current={n === index}
                className={`pointer-events-auto h-2 rounded-full shadow transition-all duration-300 ${n === index ? "w-6 bg-white" : "w-2 bg-white/55 hover:bg-white/80"}`}
              />
            ))}
          </div>
          {/* ordinateur : flèches en bas à gauche, sous le texte, pour ne jamais le recouvrir */}
          <div className="absolute bottom-4 start-10 z-30 hidden gap-2 md:flex">
            <button type="button" onClick={() => (hold(), go(index - 1))} aria-label="Diapositive précédente" className="grid size-11 place-items-center rounded-full bg-white/15 text-white ring-1 ring-white/30 backdrop-blur transition hover:bg-white/30">
              <ChevronLeft className="size-5 rtl:rotate-180" />
            </button>
            <button type="button" onClick={() => (hold(), go(index + 1))} aria-label="Diapositive suivante" className="grid size-11 place-items-center rounded-full bg-white/15 text-white ring-1 ring-white/30 backdrop-blur transition hover:bg-white/30">
              <ChevronRight className="size-5 rtl:rotate-180" />
            </button>
          </div>
        </>
      )}
    </section>
  );
}
