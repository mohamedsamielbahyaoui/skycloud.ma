import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { t } from "@/lib/i18n";
import { HeroSpots, type HeroSpot } from "./HeroSpots";

/** Bannière : un seul visuel, où les produits font partie de la photo (voir scripts/make-scenes.py). */
export function HeroShowcase({ title, text, image, spots, ctaLabel, ctaHref }: { title: string; text: string; image: string; spots?: { width: number; height: number; spots: HeroSpot[] }; ctaLabel?: string; ctaHref?: string }) {
  return (
    <section className="relative isolate flex h-full min-h-[490px] flex-col overflow-hidden bg-dark max-md:bg-accent text-white md:min-h-[540px] md:rounded-card">
      <Image src={image} alt="" fill priority sizes="(min-width:1024px) 960px, 100vw" className="-z-20 object-cover object-[76%_100%] max-md:!top-auto max-md:!h-[62%] max-md:[mask-image:linear-gradient(transparent,#000_22%)] md:object-[100%_70%]" />
      {/* voile seulement derrière le texte, pour le garder lisible sans assombrir les produits */}
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-black/35 via-transparent to-transparent md:bg-gradient-to-r md:from-black/40 md:via-black/5" />
      {spots && spots.spots.length > 0 && <HeroSpots {...spots} />}
      <div className="relative z-20 px-5 pt-8 md:max-w-[56%] md:px-10 md:pt-14">
        <h2 className="animate-fade-up text-[30px] font-bold leading-[1.08] tracking-[-0.02em] [text-wrap:balance] md:text-[48px]">{title}</h2>
        <p className="mt-2.5 max-w-md animate-fade-up text-[15px] leading-relaxed text-white/90 [animation-delay:80ms] md:mt-4 md:text-[17px]">{text}</p>
        <Link href={ctaHref || "/boutique"} className="btn mt-5 animate-fade-up bg-white text-ink [animation-delay:160ms] hover:bg-white/90 md:mt-7">
          {ctaLabel || t("Voir le catalogue")} <ArrowRight className="size-[18px] rtl:rotate-180" />
        </Link>
      </div>
    </section>
  );
}
