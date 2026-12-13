import Image from "next/image";
import Link from "@/components/PlainLink";
import { ChevronDown, Clock, LayoutGrid, Phone, UserRound } from "lucide-react";
import { categoryStats, getCatalog } from "@/lib/catalog";
import type { Store } from "@/lib/store";
import { formatPrice, telLink, whatsappUrl } from "@/lib/format";
import { t } from "@/lib/i18n";
import { Logo } from "../Logo";
import { WhatsAppIcon } from "../Icon";
import { HeaderShell, Ticker } from "./HeaderShell";
import { SearchBox } from "./SearchBox";
import { CartButton } from "./CartButton";
import { MobileMenu } from "./MobileMenu";
import { FavLink } from "./FavButton";
import { LangSwitch } from "./LangSwitch";
import { getHomeLayout } from "@/lib/studio";
import { stopHomePreview } from "@/app/admin/studio-actions";
import { Eye } from "lucide-react";

export async function Header({ store }: { store: Store }) {
  const [{ products, categories }, { layout, preview }] = await Promise.all([getCatalog(), getHomeLayout()]);
  const cats = categories
    .map((c) => ({ ...c, name: t(c.name), ...categoryStats(products, c.slug), image: c.image ?? products.find((p) => p.category === c.slug)?.images[0] ?? null }))
    .filter((c) => c.count > 0);
  const shortcuts = cats.slice(0, 6).map((c) => ({ href: `/categorie/${c.slug}`, label: c.name }));
  const { contact, identity, home } = store;
  // Menu choisi dans le Studio de l'accueil, sinon automatique
  const budgetHref = `/boutique?max=${home.budgetMax}&tri=prix-asc`;
  const menu = layout.menu ?? [...cats.slice(0, 6).map((c) => ({ href: `/categorie/${c.slug}`, label: c.name })), { href: "/boutique?tri=nouveautes", label: t("Nouveautés") }, { href: budgetHref, label: t("Petits prix") }];
  const isAuto = layout.menu === null;
  const action = "hidden h-11 items-center gap-2 rounded-full px-3 text-[13.5px] font-semibold transition-colors hover:bg-surface";

  return (
    <HeaderShell>
      {preview && (
        <form action={stopHomePreview} className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-highlight px-4 py-2 text-center text-[13px] font-semibold text-on-highlight">
          <Eye className="size-4" /> Aperçu du brouillon : seuls vous le voyez, rien n&apos;est encore publié.
          <button className="rounded-full bg-black/15 px-3 py-1 text-[12.5px] font-bold transition hover:bg-black/25">Quitter l&apos;aperçu</button>
        </form>
      )}
      {/* Bandeau : se replie au défilement */}
      <div className="grid grid-rows-[1fr] bg-dark text-white/85 max-md:hidden">
        <div className="overflow-hidden">
          <div className="container-x flex h-9 items-center gap-6">
            <Ticker messages={home.messages.map((m) => t(m))} />
            <ul className="flex shrink-0 items-center gap-5 text-[12.5px]">
              {contact.hours[0] && (
                <li className="hidden items-center gap-1.5 lg:flex">
                  <Clock className="size-3.5" /> {t(contact.hours[0].days)} · {t(contact.hours[0].time)}
                </li>
              )}
              {contact.phone && (
                <li>
                  <a href={telLink(contact.phone)} className="flex items-center gap-1.5 transition hover:text-white">
                    <Phone className="size-3.5" /> <span dir="ltr">{contact.phone}</span>
                  </a>
                </li>
              )}
              <li>
                <LangSwitch dark />
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Ligne principale */}
      <div className="container-x flex h-[56px] items-center gap-1.5 md:h-[74px] md:gap-6">
        <MobileMenu categories={cats.map((c) => ({ slug: c.slug, name: c.name, image: c.image, count: c.count }))} budgetMax={home.budgetMax} links={isAuto ? undefined : menu.filter((m) => !m.href.startsWith("/categorie/"))} />
        <Logo name={identity.name} src={identity.logoLight} srcCompact={identity.logoCompact ?? null} className="h-[38px] lg:h-[44px]" compactClassName="h-[30px] min-[400px]:h-[32px]" />
        <SearchBox shortcuts={shortcuts} className="hidden flex-1 md:block lg:mx-4" />
        <div className="ms-auto flex items-center gap-0.5 md:ms-0 md:gap-1">
          {/* Langue sur téléphone : version resserrée sur les petits écrans pour laisser la place au compte et au panier */}
          <div className="md:hidden">
            <LangSwitch compact />
          </div>
          {(
            <a href={whatsappUrl(contact.whatsapp, "Bonjour, j'ai une question sur un produit.")} target="_blank" rel="noopener" className={`${action} xl:flex`}>
              <WhatsAppIcon className="size-5 text-[#0D7A3E]" /> WhatsApp
            </a>
          )}
          {/* Compte : icône seule sur téléphone, icône + texte sur grand écran */}
          <Link href="/compte" className={action.replace("hidden ", "flex ") + " max-md:size-11 max-md:justify-center max-md:px-0"} aria-label={t("Mon compte")}>
            <UserRound className="size-[23px] md:size-[22px]" strokeWidth={1.7} /> <span className="max-lg:hidden">{t("Compte")}</span>
          </Link>
          <FavLink className={`${action} md:flex`} />
          <CartButton />
        </div>
      </div>
      {/* Recherche mobile : toujours visible */}
      <div className="container-x pb-2.5 group-data-[compact=true]/header:hidden md:hidden">
        <SearchBox shortcuts={shortcuts} inputId="recherche-mobile" />
      </div>

      {/* Catégories */}
      <nav aria-label={t("Catégories")} className="hidden md:block">
        <div className="container-x flex h-[50px] items-center gap-1">
          <div className="group/mega relative">
            <button className="flex h-10 items-center gap-2 rounded-full bg-dark px-5 text-[13.5px] font-semibold text-white transition-colors hover:bg-accent group-focus-within/mega:bg-accent group-hover/mega:bg-accent" aria-haspopup="true">
              <LayoutGrid className="size-4" /> {t("Toutes les catégories")}
              <ChevronDown className="size-4 transition-transform duration-300 group-hover/mega:rotate-180" />
            </button>
            {/* Méga-menu : tuiles illustrées, apparition en cascade */}
            <div className="invisible absolute start-0 top-full z-50 translate-y-2 pt-3 opacity-0 transition-all duration-300 ease-out group-focus-within/mega:visible group-focus-within/mega:translate-y-0 group-focus-within/mega:opacity-100 group-hover/mega:visible group-hover/mega:translate-y-0 group-hover/mega:opacity-100">
              <div className="w-[min(1000px,calc(100vw-56px))] rounded-[28px] bg-white p-4 shadow-pop">
                <ul className="grid grid-cols-4 gap-3">
                  {cats.map((c, i) => (
                    <li key={c.slug} className="translate-y-2 opacity-0 transition duration-300 ease-out group-focus-within/mega:translate-y-0 group-focus-within/mega:opacity-100 group-hover/mega:translate-y-0 group-hover/mega:opacity-100" style={{ transitionDelay: `${40 + i * 35}ms` }}>
                      <Link href={`/categorie/${c.slug}`} className="group/item relative flex h-[132px] flex-col overflow-hidden rounded-[20px] p-3.5 transition duration-300 hover:-translate-y-1 hover:shadow-pop" style={{ backgroundColor: `color-mix(in srgb, var(--accent) ${[7, 11, 5, 9][i % 4]}%, white)` }}>
                        <span className="relative z-10 text-[14.5px] font-bold leading-tight">{c.name}</span>
                        <span className="relative z-10 mt-0.5 text-[12px] text-ink/75">{c.minPrice !== null ? t("dès {price}", { price: formatPrice(c.minPrice) }) : ""}</span>
                        {c.image && <Image src={c.image} alt="" width={120} height={120} className="absolute -bottom-2 end-1 size-[92px] object-contain mix-blend-multiply transition-transform duration-500 ease-out group-hover/item:-rotate-6 group-hover/item:scale-110" />}
                      </Link>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line px-1 pt-3 text-[13.5px] font-semibold">
                  <Link href="/boutique" className="rounded-full bg-ink px-4 py-2 text-white transition hover:bg-accent">
                    {t("Tout le catalogue")}
                  </Link>
                  <Link href="/categories" className="rounded-full bg-surface px-4 py-2 transition hover:bg-accent-soft">
                    {t("Toutes les catégories")}
                  </Link>
                  <Link href="/boutique?tri=nouveautes" className="rounded-full bg-surface px-4 py-2 transition hover:bg-accent-soft">
                    {t("Nouveautés")}
                  </Link>
                  <Link href={`/boutique?max=${home.budgetMax}&tri=prix-asc`} className="rounded-full bg-surface px-4 py-2 transition hover:bg-accent-soft">
                    {t("Petits prix")}
                  </Link>
                </div>
              </div>
            </div>
          </div>
          <ul className="flex min-w-0 flex-1 items-center overflow-hidden ps-2">
            {(isAuto ? menu.slice(0, -2) : menu).map((m, i) => (
              <li key={`${m.href}-${i}`} className="shrink-0">
                <Link
                  href={m.href}
                  className={`block rounded-full px-3 py-2 text-[13.5px] transition-colors ${m.href === budgetHref || m.href.includes("promo=1") ? "font-semibold text-accent-ink hover:bg-accent-soft" : "font-medium text-ink/80 hover:bg-surface hover:text-ink"}`}
                >
                  {m.label}
                </Link>
              </li>
            ))}
          </ul>
          {/* Menu automatique : Nouveautés et Petits prix restent visibles à droite, comme avant */}
          {isAuto &&
            menu.slice(-2).map((m) => (
              <Link
                key={m.href}
                href={m.href}
                className={`hidden rounded-full px-3 py-2 text-[13.5px] font-semibold transition-colors lg:block ${m.href === budgetHref ? "text-accent-ink hover:bg-accent-soft" : "text-ink hover:bg-surface"}`}
              >
                {m.label}
              </Link>
            ))}
        </div>
      </nav>
    </HeaderShell>
  );
}
