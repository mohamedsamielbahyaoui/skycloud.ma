import { storeConfig } from "@config/store.config";

const nf = new Intl.NumberFormat("fr-FR");
/** Séparateur de milliers : espace insécable classique (l'espace fine est mal rendue par certaines polices). */
const group = (n: number) => nf.format(n).replace(/\u202f/g, "\u00a0");

const SIZES = {
  sm: ["text-[15px]", "text-[11px]"],
  md: ["text-[19px]", "text-[12px]"],
  lg: ["text-[26px]", "text-[14px]"],
  xl: ["text-[34px] md:text-[40px]", "text-[16px] md:text-[18px]"],
} as const;

/** Prix : montant en gros, devise en petit. Les centimes ne s'affichent que s'il y en a. */
export function Price({ value, size = "md", className = "" }: { value: number; size?: keyof typeof SIZES; className?: string }) {
  const int = Math.floor(value);
  const cents = Math.round((value - int) * 100);
  const [big, small] = SIZES[size];
  return (
    <span className={`tabular inline-flex items-baseline font-bold leading-none tracking-[-0.01em] ${className}`}>
      <span className={big}>
        {group(int)}
        {cents > 0 && <span className={small}>,{String(cents).padStart(2, "0")}</span>}
      </span>
      <span className={`${small} ms-1 font-semibold`}>{storeConfig.currency}</span>
    </span>
  );
}
