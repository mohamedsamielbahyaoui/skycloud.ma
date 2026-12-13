import Link from "@/components/PlainLink";
type Props = { name: string; src: string | null; srcCompact?: string | null; onDark?: boolean; className?: string; compactClassName?: string };
/**
 * Logo de la boutique, ou son nom en toutes lettres si aucun logo n'est défini.
 * srcCompact : version courte affichée sur téléphone (le logo complet reste sur ordinateur).
 */
export function Logo({ name, src, srcCompact, onDark, className = "h-11", compactClassName = "h-10" }: Props) {
  return (
    <Link href="/" aria-label={`${name} — accueil`} className="flex shrink-0 items-center">
      {src ? (
        srcCompact ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={srcCompact} alt={name} className={`w-auto md:hidden ${compactClassName}`} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt={name} className={`hidden w-auto md:block ${className}`} />
          </>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={name} className={`w-auto ${className}`} />
        )
      ) : (
        <span className={`font-display text-[22px] font-bold tracking-tight ${onDark ? "text-white" : "text-ink"}`}>{name}</span>
      )}
    </Link>
  );
}
