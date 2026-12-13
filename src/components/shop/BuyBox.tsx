"use client";
import { useT } from "@/lib/i18n-client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Check, ShoppingBag } from "lucide-react";
import { useCart } from "@/lib/cart";
import { MAX_QTY_PER_LINE } from "@/lib/order-limits";
import { formatPrice, whatsappUrl } from "@/lib/format";
import { useStore } from "../StoreProvider";
import { WhatsAppIcon } from "../Icon";
import { Price } from "../Price";
import { QtyStepper } from "./CartDrawer";

type Props = { slug: string; name: string; price: number; image: string | null; stock: number; url: string };

export function BuyBox({ slug, name, price, image, stock, url }: Props) {
  const t = useT();
  const { add, setOpen } = useCart();
  const { whatsapp } = useStore();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const main = useRef<HTMLDivElement>(null);
  const [bar, setBar] = useState(false); // barre fixe : seulement quand le bouton principal n'est plus à l'écran
  // Signale la barre au bouton WhatsApp flottant, qui remonte alors au-dessus d'elle (sinon il reste en bas)
  useEffect(() => {
    document.documentElement.toggleAttribute("data-buybar", bar);
    return () => document.documentElement.removeAttribute("data-buybar");
  }, [bar]);
  useEffect(() => {
    // mesure au défilement : fiable même quand on dépasse le bouton d'un seul coup
    const on = () => main.current && setBar(main.current.getBoundingClientRect().bottom < 0);
    on();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
    };
  }, []);
  const out = stock <= 0;
  const request = price <= 0; // « Prix sur demande » : pas d'achat en ligne
  const max = Math.min(MAX_QTY_PER_LINE, Math.max(1, stock));

  function onAdd() {
    add({ slug, name, price, image, stock }, qty);
    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
  }

  /** Achat direct : ajoute le produit puis ouvre la page de commande. */
  function buyNow() {
    add({ slug, name, price, image, stock }, qty);
    setOpen(false);
    window.location.assign("/commande");
  }

  const addButton = (className = "") => (
    <button
      type="button"
      onClick={onAdd}
      disabled={out}
      className={`flex h-12 items-center justify-center gap-2.5 rounded-full text-[15px] font-bold lg:h-[52px] transition-colors disabled:bg-line disabled:text-muted ${added ? "bg-success text-white" : "bg-accent text-on-accent hover:bg-accent-hover"} ${className}`}
    >
      {added ? (
        <>
          <Check className="size-5" strokeWidth={3} /> {t("Ajouté au panier")}
        </>
      ) : (
        <>
          <ShoppingBag className="size-5" /> {out ? t("Indisponible") : t("Ajouter au panier")}
        </>
      )}
    </button>
  );

  if (request) {
    const ask = (className = "") =>
      (
        <a href={whatsappUrl(whatsapp, `Bonjour, quel est le prix de : ${name} ?\n${url}`)} target="_blank" rel="noopener" className={`flex h-[52px] items-center justify-center gap-2.5 rounded-full bg-[#0D7A3E] px-6 text-[15px] font-bold text-white transition-colors hover:bg-[#0A6534] ${className}`}>
          <WhatsAppIcon className="size-5" /> {t("Demander le prix sur WhatsApp")}
        </a>
      );
    return <div ref={main}>{ask("w-full")}</div>;
  }

  return (
    <>
      <div ref={main} className="flex gap-3">
        {!out && <QtyStepper value={qty} max={max} onChange={(n) => setQty(Math.max(1, Math.min(max, n)))} />}
        {addButton("flex-1")}
      </div>
      {!out && (
        <button type="button" onClick={buyNow} className="btn btn-dark mt-2 h-12 w-full text-[15px] font-bold lg:mt-2.5 lg:h-[52px]">
          {t("Commander maintenant")}
        </button>
      )}
      {(
        <a
          href={whatsappUrl(whatsapp, `Bonjour, je suis intéressé(e) par : ${name} (${formatPrice(price)})\n${url}`)}
          target="_blank"
          rel="noopener"
          className="mt-1 flex h-10 items-center justify-center gap-2 text-sm font-semibold text-ink/80 hover:text-ink hover:underline lg:mt-2.5 lg:h-11"
        >
          <WhatsAppIcon className="size-5 text-[#0D7A3E]" /> {t("Poser une question sur WhatsApp")}
        </a>
      )}

      {/* Barre d'achat flottante : apparaît quand le bouton principal n'est plus à l'écran */}
      <div
        className={`fixed inset-x-3 bottom-[calc(12px+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-[780px] items-center gap-3 rounded-full bg-white/90 p-2 ps-2.5 shadow-[0_18px_50px_-12px_rgb(20_25_26/0.35)] ring-1 ring-black/5 backdrop-blur-xl transition duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] md:bottom-6 ${bar ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-[140%] opacity-0"}`}
        aria-hidden={!bar}
        inert={!bar}
      >
        {image && (
          <span className="relative size-12 shrink-0 overflow-hidden rounded-full bg-white md:size-14">
            <Image src={image} alt="" fill sizes="56px" className="object-contain p-1" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12.5px] font-medium text-ink/70 md:text-[14px] md:font-semibold md:text-ink">{name}</p>
          <Price value={price} />
        </div>
        {!out && (
          <div className="hidden md:block">
            <QtyStepper value={qty} max={max} onChange={(n) => setQty(Math.max(1, Math.min(max, n)))} />
          </div>
        )}
        {addButton("!h-12 shrink-0 whitespace-nowrap px-5 !text-[14px] md:!h-[52px] md:px-7 md:!text-[15px]")}
        {!out && (
          <button type="button" onClick={buyNow} className="btn btn-dark hidden h-[52px] shrink-0 whitespace-nowrap px-6 text-[15px] font-bold lg:flex">
            {t("Commander")}
          </button>
        )}
      </div>
    </>
  );
}
