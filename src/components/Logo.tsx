import Link from "next/link";

type Props = { name: string; src: string | null; onDark?: boolean; className?: string };

/** Logo de la boutique, ou son nom en toutes lettres si aucun logo n'est défini. */
export function Logo({ name, src, onDark, className = "h-11" }: Props) {
  return (
    <Link href="/" aria-label={`${name} — accueil`} className="flex shrink-0 items-center">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={name} className={`w-auto ${className}`} />
      ) : (
        <span className={`font-display text-[22px] font-bold tracking-tight ${onDark ? "text-white" : "text-ink"}`}>{name}</span>
      )}
    </Link>
  );
}
