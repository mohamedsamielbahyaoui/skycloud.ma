import Image from "next/image";
import Link from "@/components/PlainLink";
import { ArrowRight, ArrowUpRight, ChevronRight, Clock, MapPin, Phone, Star } from "lucide-react";
import { categoryStats, toCard, type Category, type Product } from "@/lib/catalog";
import type { Store } from "@/lib/store";
import { telLink, whatsappUrl } from "@/lib/format";
import { t } from "@/lib/i18n";
import { ConfigIcon, WhatsAppIcon } from "../Icon";
import { AutoScroller } from "./AutoScroller";
import { ProductCard } from "../shop/ProductCard";
import { StoreMap } from "../shop/StoreMap";
import { Rail } from "./Rail";
import { brandLogo } from "@/lib/brand-logos";
import { pickHomeCategories, type HomeCategoriesChoice } from "@/lib/home-categories";

export function SectionTitle({ title, href, linkLabel }: { title: string; href?: string; linkLabel?: string }) {
  return (
    <div className="flex min-w-0 flex-1 items-baseline justify-between gap-4">
      <h2 className="text-[22px] font-bold leading-tight tracking-[-0.015em] md:text-[30px]">{title}</h2>
      {href && (
        <Link href={href} className="group flex shrink-0 items-center gap-0.5 text-[14px] font-semibold text-accent-ink">
          <span className="link-underline pb-0.5">{linkLabel ?? t("Tout voir")}</span> <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" />
        </Link>
      )}
    </div>
  );
}

const TILE = "relative isolate flex flex-col overflow-hidden rounded-card p-3.5 md:min-h-[190px] md:p-6";

/** Encart avec la photo choisie dans le back-office (Paramètres → images de l'accueil). */
function PhotoTile({ href, image, title, text, cta }: { href: string; image: string; title: string; text: string; cta: string }) {
  return (
    <Link href={href} className={`group ${TILE} justify-end bg-dark text-white`}>
      <Image src={image} alt="" fill sizes="(min-width:1024px) 340px, 50vw" className="-z-20 object-cover object-[68%_30%] transition-transform duration-700 ease-out group-hover:scale-105" />
      <span className="absolute inset-0 -z-10 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
      <h2 className="text-[17px] font-bold leading-tight md:text-[22px]">{title}</h2>
      <p className="mt-1 line-clamp-2 text-[12.5px] text-white/85 md:text-[14px]">{text}</p>
      <span className="mt-2.5 flex items-center gap-1 text-[13px] font-semibold md:text-[14px]">
        {cta} <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1 rtl:rotate-180" />
      </span>
    </Link>
  );
}

/** Nouveautés : les vraies photos des 3 derniers produits arrivés, posées en éventail. */
function NewestTile({ products }: { products: Product[] }) {
  const tilt = [
    "-rotate-[7deg] translate-y-1.5 group-hover:-rotate-[10deg] group-hover:-translate-x-1",
    "z-10 -translate-y-1 group-hover:-translate-y-2.5",
    "rotate-[7deg] translate-y-1.5 group-hover:rotate-[10deg] group-hover:translate-x-1",
  ];
  return (
    <Link
      href="/boutique?tri=nouveautes"
      className={`group ${TILE} bg-accent-soft ring-1 ring-inset ring-accent/10`}
      style={{ backgroundImage: "radial-gradient(circle at 100% 100%, #fff, transparent 55%)" }}
    >
      <h2 className="text-[17px] font-bold leading-tight text-ink md:text-[22px]">{t("Nouveautés")}</h2>
      <p className="mt-1 line-clamp-2 text-[12.5px] text-muted max-md:[@media(max-height:720px)]:hidden md:text-[14px]">{t("Les derniers produits arrivés en magasin.")}</p>
      <span className="mt-2 flex items-center gap-1 text-[13px] font-semibold text-accent-ink md:text-[14px]">
        {t("Découvrir")} <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1 rtl:rotate-180" />
      </span>
      <span className="mt-auto flex items-end justify-center pb-2 pt-4 md:pb-0 lg:justify-end">
        {products.map((p, i) => (
          <span
            key={p.slug}
            className={`relative grid aspect-square w-[38%] max-w-[104px] shrink-0 place-items-center rounded-[18px] bg-white p-2 shadow-pop ring-1 ring-black/5 transition-transform duration-500 ease-out ${i ? "-ms-[7%]" : ""} ${tilt[i]}`}
          >
            <Image src={p.images[0]} alt="" width={104} height={104} sizes="104px" className="size-full object-contain" />
          </span>
        ))}
      </span>
    </Link>
  );
}

/** Contact : le numéro sur une ligne, et les deux gestes utiles (WhatsApp, appel). */
function ContactTile({ phone, whatsapp }: { phone: string; whatsapp: string }) {
  const button = "inline-flex h-11 shrink-0 items-center md:flex-1 justify-center gap-2 whitespace-nowrap rounded-full px-4 text-[15px] font-semibold transition active:scale-[0.97] md:text-[15px]";
  // Halos lumineux peints dans le fond même (des éléments flous débordaient des coins arrondis sur iPhone)
  const glow =
    "radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--accent) 55%, transparent), transparent 60%), radial-gradient(circle at 0% 100%, color-mix(in srgb, var(--accent) 22%, transparent), transparent 55%)";
  return (
    <div className={`${TILE} bg-dark text-white`} style={{ backgroundImage: glow }}>
      <p className="text-[12px] leading-tight text-white/70 max-md:[@media(max-height:720px)]:hidden md:text-[14px] md:leading-snug">{t("Un conseil avant d'acheter ?")}</p>
      <h2 className="mt-0.5 text-[17px] font-bold leading-tight md:text-[22px]">
        <Link href="/contact" className="after:absolute after:inset-0 after:content-['']">{t("Contactez-nous")}</Link>
      </h2>
      {phone && (
        <p dir="ltr" className="mt-1 whitespace-nowrap text-[17px] md:mt-2 font-semibold tabular-nums tracking-[-0.01em] md:text-[24px] rtl:text-end">
          {phone}
        </p>
      )}
      <div className="relative z-10 mt-auto flex gap-2 pt-3 max-md:flex-col md:gap-2.5 md:pt-4">
        {whatsapp ? (
          <a href={whatsappUrl(whatsapp, "Bonjour, j'ai une question sur un produit.")} target="_blank" rel="noopener" className={`${button} bg-[#0D7A3E] hover:bg-[#0A6534]`}>
            <WhatsAppIcon className="size-5" /> {t("WhatsApp")}
          </a>
        ) : (
          <Link href="/contact" className={`${button} bg-white text-ink hover:bg-white/90`}>
            {t("Nous écrire")}
          </Link>
        )}
        {phone && (
          <a href={telLink(phone)} className={`${button} bg-white/10 ring-1 ring-inset ring-white/15 hover:bg-white/15`}>
            <Phone className="size-5" /> {t("Appeler")}
          </a>
        )}
      </div>
    </div>
  );
}

/**
 * Deux encarts à côté de la bannière : nouveautés et contact. Une photo choisie dans le back-office
 * reste prioritaire ; sinon, les vraies photos du catalogue et un encart de contact sans image.
 */
export function SideTiles({ store, newest }: { store: Store; newest: Product[] }) {
  const scenes = store.home.scenes ?? {};
  const shots = newest.filter((p) => p.images[0]).slice(0, 3);
  const { phone, whatsapp } = store.contact;
  const contactText = phone ? `${t("Un conseil avant d'acheter ?")} ⁦${phone}⁩` : t("Un conseil avant d'acheter ?");
  return (
    <div className="grid shrink-0 grid-cols-2 gap-2.5 max-lg:mt-2.5 max-md:px-4 md:gap-4 md:max-lg:mt-4 lg:grid-cols-1">
      {scenes.nouveautes || shots.length < 2 ? (
        <PhotoTile href="/boutique?tri=nouveautes" image={scenes.nouveautes || "/brand/scenes/nouveautes-v2.webp"} title={t("Nouveautés")} text={t("Les derniers produits arrivés en magasin.")} cta={t("Découvrir")} />
      ) : (
        <NewestTile products={shots} />
      )}
      {scenes.contact ? (
        <PhotoTile href="/contact" image={scenes.contact} title={t("Contactez-nous")} text={contactText} cta={t("Nous écrire")} />
      ) : (
        <ContactTile phone={phone} whatsapp={whatsapp} />
      )}
    </div>
  );
}

type CategoryCard = Category & { count: number; image: string | null };

/** Rayons non vides, avec leur nombre de produits et une image (celle du rayon, sinon la photo d'un de ses produits). */
export function categoryCards(categories: Category[], products: Product[]): CategoryCard[] {
  return categories
    .map((c) => ({ ...c, ...categoryStats(products, c.slug), image: c.image ?? products.find((p) => p.category === c.slug)?.images[0] ?? null }))
    .filter((c) => c.count > 0);
}

/** Tuile d'un rayon : grande photo, nom et nombre de produits en bas. `fill` : remplit la cellule de la grille (accueil) ; sinon format presque carré. */
export function CategoryTile({ c, i, fill = false }: { c: CategoryCard; i: number; fill?: boolean }) {
  return (
    <Link
      href={`/categorie/${c.slug}`}
      className={`group relative flex flex-col overflow-hidden rounded-[24px] p-3 transition duration-300 ease-out hover:-translate-y-1 hover:shadow-pop md:rounded-[28px] md:p-4 ${fill ? "h-full" : "aspect-[1/1.05]"}`}
      style={{ backgroundColor: `color-mix(in srgb, var(--accent) ${[7, 11, 5, 9][i % 4]}%, white)` }}
    >
      <span className="relative block min-h-0 w-full flex-1">
        {c.image && (
          <Image
            src={c.image}
            alt=""
            fill
            sizes="(min-width:768px) 300px, 46vw"
            className="object-contain p-1 mix-blend-multiply transition-transform duration-500 ease-out group-hover:-rotate-3 group-hover:scale-110 md:p-2"
          />
        )}
      </span>
      <span className="relative z-10 mt-2 flex items-end justify-between gap-2">
        <span className="min-w-0">
          <span className="line-clamp-2 block text-[14px] font-bold leading-tight md:text-[18px]">{t(c.name)}</span>
          <span className="mt-0.5 block text-[11.5px] text-ink/70 md:text-[13px]">{c.count > 1 ? t("{n} produits", { n: c.count }) : t("1 produit")}</span>
        </span>
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white text-ink shadow-soft transition duration-300 group-hover:bg-accent group-hover:text-on-accent md:size-10">
          <ArrowUpRight className="size-4 md:size-[18px] rtl:-scale-x-100" />
        </span>
      </span>
    </Link>
  );
}

/**
 * Rayons de l'accueil : 6 sur téléphone (2 × 3), 8 sur ordinateur (4 × 2), choisis dans le back-office.
 * La grille est calée sur la hauteur de l'écran : tous les rayons se voient d'un coup, sans défiler.
 */
export function CategoryGrid({ categories, products, choice }: { categories: Category[]; products: Product[]; choice?: Partial<HomeCategoriesChoice> | null }) {
  const cats = categoryCards(categories, products);
  if (!cats.length) return null;
  const { mobile, desktop } = pickHomeCategories(cats, choice);
  return (
    <section id="categories" className="container-x mt-12 md:mt-16">
      <div className="mb-4 flex md:mb-6">
        <SectionTitle title={t("Catégories")} href="/categories" linkLabel={t("Toutes les catégories")} />
      </div>
      {/* Téléphone : écran moins l'en-tête (110 px), la barre du bas (58 px) et le titre */}
      <ul
        className="grid grid-cols-2 gap-2.5 md:hidden"
        style={{ gridTemplateRows: `repeat(${Math.ceil(mobile.length / 2)}, minmax(0, 1fr))`, height: `clamp(${Math.ceil(mobile.length / 2) * 130}px, calc((100svh - 240px - env(safe-area-inset-bottom)) * ${Math.ceil(mobile.length / 2) / 3}), ${Math.ceil(mobile.length / 2) * 210}px)` }}
      >
        {mobile.map((c, i) => (
          <li key={c.slug} className="min-h-0">
            <CategoryTile c={c} i={i} fill />
          </li>
        ))}
      </ul>
      {/* Ordinateur : écran moins l'en-tête fixe (≈ 160 px) et le titre */}
      <ul
        className="hidden grid-cols-4 gap-4 md:grid lg:gap-5"
        style={{ gridTemplateRows: `repeat(${Math.ceil(desktop.length / 4)}, minmax(0, 1fr))`, height: `clamp(${Math.ceil(desktop.length / 4) * 190}px, calc((100vh - 270px) * ${Math.ceil(desktop.length / 4) / 2}), ${Math.ceil(desktop.length / 4) * 330}px)` }}
      >
        {desktop.map((c, i) => (
          <li key={c.slug} className="min-h-0">
            <CategoryTile c={c} i={i} fill />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Rail de produits réutilisable (nouveautés, promotions, petits prix…). */
export function ProductRail({ title, href, products }: { title: string; href?: string; products: Product[] }) {
  if (products.length < 3) return null;
  return (
    <section className="container-x mt-12 md:mt-16">
      <Rail header={<SectionTitle title={title} href={href} />}>
        {products.map((p) => (
          <li key={p.slug} className="w-[46%] shrink-0 sm:w-[31%] md:w-[23.4%] lg:w-[18.7%]">
            <ProductCard product={toCard(p)} />
          </li>
        ))}
      </Rail>
    </section>
  );
}

export function BrandGrid({ brands }: { brands: { slug: string; name: string; logo?: string | null }[] }) {
  if (brands.length < 4) return null;
  return (
    <section id="marques" className="container-x mt-12 md:mt-16" aria-label={t("Nos marques")}>
      <div className="mb-5 flex md:mb-7">
        <SectionTitle title={t("Nos marques")} />
      </div>
      {/* Défilé continu (liste doublée pour boucler) : on peut aussi le faire défiler à la main, il reprend ensuite tout seul. */}
      <AutoScroller className="-my-3 cursor-grab py-6 [mask-image:linear-gradient(90deg,transparent,#000_7%,#000_93%,transparent)]">
          {[0, 1].map((copy) => (
            <ul key={copy} aria-hidden={copy === 1 || undefined} className="flex shrink-0 items-center">
              {brands.map((b) => {
                const logo = brandLogo(b.slug, b.logo);
                return (
                  <li key={b.slug} className="px-2 md:px-3">
                    <Link
                      href={`/boutique?marque=${b.slug}`}
                      title={b.name}
                      tabIndex={copy === 1 ? -1 : undefined}
                      className="group grid h-[76px] w-[150px] place-items-center rounded-[22px] px-5 transition duration-300 ease-out hover:-translate-y-1.5 hover:scale-105 hover:bg-white hover:shadow-pop focus-visible:bg-white focus-visible:shadow-pop md:h-[96px] md:w-[190px]"
                    >
                      {logo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={logo} alt={b.name} loading="lazy" draggable={false} className="h-9 w-auto max-w-full object-contain transition duration-300 group-hover:scale-105 md:h-11" />
                      ) : (
                        <span className="text-center text-[15px] font-extrabold uppercase tracking-[0.06em] text-ink transition duration-300 group-hover:text-accent md:text-[18px]">{b.name}</span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          ))}
      </AutoScroller>
    </section>
  );
}

const GoogleG = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden>
    <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.400 3.600v3h3.900c2.300-2.100 3.500-5.200 3.500-8.700z" />
    <path fill="#34A853" d="M12 24c3.200 0 6-1.100 8-2.900l-3.900-3c-1.100.7-2.500 1.200-4.100 1.200-3.100 0-5.800-2.100-6.700-5H1.300v3.100A12 12 0 0 0 12 24z" />
    <path fill="#FBBC05" d="M5.300 14.300a7.200 7.200 0 0 1 0-4.600V6.600H1.300a12 12 0 0 0 0 10.800l4-3.100z" />
    <path fill="#EA4335" d="M12 4.800c1.800 0 3.300.6 4.600 1.800l3.400-3.400A12 12 0 0 0 1.300 6.600l4 3.100c.9-2.900 3.600-4.900 6.700-4.900z" />
  </svg>
);
const Stars = ({ value, className = "" }: { value: number; className?: string }) => (
  <span className={`flex gap-0.5 text-[#F5A300] ${className}`} role="img" aria-label={`${value}/5`}>
    {[1, 2, 3, 4, 5].map((n) => (
      <Star key={n} className={`size-[1em] ${n <= Math.round(value) ? "fill-current" : "fill-none opacity-40"}`} strokeWidth={1.5} />
    ))}
  </span>
);

/** Avis Google : note générale et avis recopiés de la fiche du magasin (réglés dans la configuration). */
export function Reviews({ store }: { store: Store }) {
  const r = store.home.reviews;
  if (!r || !r.count) return null;
  return (
    <section className="container-x mt-12 md:mt-16">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 md:mb-7">
        <div>
          <h2 className="text-[22px] font-bold leading-tight tracking-[-0.015em] md:text-[30px]">{t("Les clients parlent de {name}", { name: store.identity.name })}</h2>
          <p className="mt-1 text-[14px] text-muted">{t("Avis publiés sur Google.")}</p>
        </div>
        {r.url && (
          <a href={r.url} target="_blank" rel="noopener" className="btn btn-outline">
            <GoogleG className="size-5" /> {t("Tous les avis Google")} <ArrowUpRight className="size-4 rtl:-scale-x-100" />
          </a>
        )}
      </div>
      <div className="grid gap-4 md:grid-cols-[220px_1fr] md:gap-6">
        <div className="flex flex-col items-center justify-center rounded-card bg-surface px-5 py-7 text-center">
          <p className="text-[15px] font-bold">{t("Votre confiance")}</p>
          <p className="tabular mt-2 text-[44px] font-bold leading-none text-success">
            {r.rating.toFixed(1).replace(".", ",")}
            <span className="text-[17px] font-medium text-muted">/5</span>
          </p>
          <Stars value={r.rating} className="mt-2.5 text-[22px]" />
          <p className="mt-2.5 text-[13.5px] text-ink/75">{r.count > 1 ? t("{n} avis Google", { n: r.count }) : t("1 avis Google")}</p>
          <GoogleG className="mt-3 size-7" />
        </div>
        <ul className="rail flex gap-4 overflow-x-auto pb-2">
          {r.items.map((it) => (
            <li key={it.author + it.text} className="flex w-[86%] shrink-0 flex-col rounded-card bg-surface p-5 sm:w-[360px] md:p-6">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-full bg-white text-[13px] font-bold text-accent-ink">
                  {it.author
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((w) => w[0])
                    .join("")
                    .toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold">{it.author}</span>
                  {it.date && <span className="block text-[12.5px] text-muted">{t(it.date)}</span>}
                </span>
                <GoogleG className="size-6 shrink-0" />
              </div>
              {it.rating > 0 && (
                <p className="mt-3.5 flex items-center gap-2 text-[13px] font-medium text-muted">
                  <Stars value={it.rating} className="text-[17px]" /> {it.rating}/5
                </p>
              )}
              <p className="mt-2.5 text-[15px] leading-relaxed" dir="auto">
                {it.text}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function Reassurance({ items }: { items: Store["reassurance"] }) {
  if (!items.length) return null;
  return (
    <section className="container-x mt-12 md:mt-16">
      <ul className="grid grid-cols-2 gap-x-3 gap-y-6 lg:grid-cols-4">
        {items.map((r) => (
          <li key={r.title} className="flex flex-col items-center gap-2.5 text-center md:flex-row md:gap-3.5 md:text-start">
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-accent-soft text-accent md:size-14">
              <ConfigIcon name={r.icon} className="size-6" />
            </span>
            <span className="min-w-0">
              <span className="block text-[13.5px] font-bold leading-tight md:text-[15px]">{t(r.title)}</span>
              <span className="mt-0.5 block text-[12.5px] text-muted md:text-[13.5px]">{t(r.text)}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Bloc « Une équipe près de chez vous » : texte à gauche, photo du magasin à droite. Masqué sans photo. */
export function StoreTeaser({ store }: { store: Store }) {
  const photo = store.home.scenes?.store;
  if (!photo) return null;
  const { identity, contact } = store;
  return (
    <section className="container-x mt-12 md:mt-16">
      <div className="grid overflow-hidden rounded-card bg-surface lg:grid-cols-[1.15fr_1fr]">
        <div className="flex flex-col justify-center p-6 md:p-12">
          <p className="text-[13px] font-semibold uppercase tracking-wide text-muted">
            {identity.name}
            {contact.address && ` · ${contact.address.split(",").pop()!.trim()}`}
          </p>
          <h2 className="mt-3 text-[26px] font-bold leading-[1.1] tracking-[-0.02em] md:text-[40px]">{t("Une équipe près de chez vous")}</h2>
          <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-ink/75 md:text-[17px]">{t("Retrouvez-nous au magasin pour vos questions sur nos produits et services.")}</p>
          <Link href="/contact" className="btn btn-outline mt-6 w-fit text-accent-ink">
            {t("Nous contacter")} <ArrowRight className="size-[18px] rtl:rotate-180" />
          </Link>
        </div>
        <div className="relative min-h-[240px] lg:min-h-[420px]">
          <Image src={photo} alt={identity.name} fill sizes="(min-width:1024px) 600px, 100vw" className="object-cover" />
        </div>
      </div>
    </section>
  );
}

export function StoreSection({ store }: { store: Store }) {
  const { contact, identity } = store;
  if (!contact.address && !contact.mapsQuery && !contact.phone && !contact.whatsapp) return null;
  return (
    <section className="container-x mt-12 md:mt-16">
      <div className="mb-5 flex md:mb-7">
        <SectionTitle title={t("Notre magasin")} href="/contact" linkLabel={t("Contact")} />
      </div>
      <div className="grid gap-4 lg:grid-cols-[400px_1fr] lg:gap-6">
        <div className="rounded-card bg-surface p-6 md:p-8">
          <h3 className="text-[19px] font-bold">{identity.name}</h3>
          {contact.address && (
            <p className="mt-3 flex items-start gap-2.5 text-[14.5px] text-ink/80">
              <MapPin className="mt-0.5 size-[18px] shrink-0 text-accent" /> {contact.address}
            </p>
          )}
          {contact.hours.length > 0 && (
            <div className="mt-4 flex items-start gap-2.5">
              <Clock className="mt-0.5 size-[18px] shrink-0 text-accent" />
              <dl className="grid flex-1 grid-cols-[auto_1fr] gap-x-5 gap-y-1.5 text-[14.5px]">
                {contact.hours.map((h) => (
                  <div key={h.days} className="contents">
                    <dt className="text-ink/80">{t(h.days)}</dt>
                    <dd className="tabular text-end font-semibold">{t(h.time)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
          <div className="mt-6 grid gap-2.5">
            {(
              <a href={whatsappUrl(contact.whatsapp, "Bonjour, j'ai une question.")} target="_blank" rel="noopener" className="btn bg-[#0D7A3E] text-white hover:bg-[#0A6534]">
                <WhatsAppIcon className="size-5" /> {t("Écrire sur WhatsApp")}
              </a>
            )}
            {contact.phone && (
              <a href={telLink(contact.phone)} className="btn bg-white text-ink hover:bg-white/70">
                <Phone className="size-[18px]" /> <span dir="ltr">{contact.phone}</span>
              </a>
            )}
            {contact.mapsUrl && (
              <a href={contact.mapsUrl} target="_blank" rel="noopener" className="btn btn-dark">
                <MapPin className="size-[18px]" /> {t("Itinéraire")}
              </a>
            )}
          </div>
        </div>
        <div className="relative min-h-[300px] overflow-hidden rounded-card bg-surface lg:min-h-[400px]">
          {contact.mapsQuery ? <StoreMap query={contact.mapsQuery} place={contact.mapsPlace} name={identity.name} className="absolute inset-0 h-full" /> : <div className="grid h-full place-items-center p-8 text-center text-sm text-muted">{contact.address}</div>}
        </div>
      </div>
    </section>
  );
}
