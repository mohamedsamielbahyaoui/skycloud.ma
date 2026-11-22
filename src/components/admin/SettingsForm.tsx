"use client";

import Link from "next/link";

/* eslint-disable @next/next/no-img-element */
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { AlertCircle, Check, Loader2, Plus, RotateCcw, Trash2, Upload } from "lucide-react";
import { resetDemo, saveSettings } from "@/app/admin/actions";
import { contrastText, type StoreSettings } from "@/lib/store-pure";
import { paletteFromLogo, readAsDataUrl } from "./image-utils";
import { Label } from "./ProductForm";

type Props = { settings: StoreSettings; demoMode: boolean };

const LEGAL: { key: "livraison" | "retours" | "cgv" | "mentions" | "confidentialite"; label: string }[] = [
  { key: "livraison", label: "Livraison et paiement" },
  { key: "retours", label: "Retours et garanties" },
  { key: "cgv", label: "Conditions générales de vente" },
  { key: "mentions", label: "Mentions légales" },
  { key: "confidentialite", label: "Confidentialité" },
];

export function SettingsForm({ settings, demoMode }: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [identity, setIdentity] = useState({ name: settings.identity.name, shortName: settings.identity.shortName, tagline: settings.identity.tagline });
  const [theme, setTheme] = useState(settings.theme);
  const [contact, setContact] = useState(settings.contact);
  const [commerce, setCommerce] = useState(settings.commerce);
  const [messages, setMessages] = useState(settings.home.messages);
  const [legal, setLegal] = useState(settings.legal);
  const [faq, setFaq] = useState(settings.home.faq ?? []);
  const social = contact.social ?? {};
  const biz = contact.business ?? {};
  const setSocial = (k: string, v: string) => setContact((c) => ({ ...c, social: { ...(c.social ?? {}), [k]: v } }));
  const setBiz = (k: string, v: string) => setContact((c) => ({ ...c, business: { ...(c.business ?? {}), [k]: v } }));
  const [logos, setLogos] = useState<{ light?: string | null; dark?: string | null }>({});
  const [scenes, setScenes] = useState<Record<string, string | null | undefined>>({});
  const [legalTab, setLegalTab] = useState<(typeof LEGAL)[number]["key"]>("livraison");
  const [legalLang, setLegalLang] = useState<"fr" | "ar" | "en">("fr");
  const legalValue = legalLang === "fr" ? legal[legalTab] : (legal[legalLang]?.[legalTab] ?? "");
  const setLegalValue = (v: string) =>
    setLegal((l) => (legalLang === "fr" ? { ...l, [legalTab]: v } : { ...l, [legalLang]: { ...(l[legalLang] ?? {}), [legalTab]: v } }));

  const logoSrc = (k: "light" | "dark") => (logos[k] === undefined ? (k === "light" ? settings.identity.logoLight : settings.identity.logoDark) : logos[k]);
  async function pickLogo(k: "light" | "dark", file?: File) {
    if (!file) return;
    if (file.size > 380 * 1024) return setMsg({ ok: false, text: "Logo trop lourd (380 Ko maximum). Préférez un fichier SVG ou PNG optimisé." });
    setLogos((l) => ({ ...l, [k]: undefined }));
    const url = await readAsDataUrl(file);
    setLogos((l) => ({ ...l, [k]: url }));
    if (k === "light") await adoptLogoColors(url);
  }

  /** Règle maîtresse : la couleur du logo donne l'identité du site (corrigeable à la main ensuite). */
  async function adoptLogoColors(src?: string | null) {
    const from = src ?? logoSrc("light") ?? logoSrc("dark");
    if (!from) return setMsg({ ok: false, text: "Ajoutez d'abord un logo." });
    try {
      const p = await paletteFromLogo(from);
      if (!p) return setMsg({ ok: false, text: "Ce logo ne contient pas de couleur exploitable (noir, blanc ou gris) : choisissez la couleur principale à la main." });
      setTheme((t) => ({ ...t, ...p }));
      setMsg({ ok: true, text: `Couleurs adaptées au logo (${p.accent}). Vérifiez l'aperçu puis enregistrez.` });
    } catch {
      setMsg({ ok: false, text: "Impossible de lire les couleurs de ce logo." });
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    start(async () => {
      const res = await saveSettings({ identity, theme, contact, commerce, messages: messages.filter((m) => m.trim()), legal, logos, scenes, faq: faq.filter((x) => x.q.trim() || x.a.trim()) });
      setMsg(res.ok ? { ok: true, text: "Paramètres enregistrés. La boutique est à jour." } : { ok: false, text: res.error });
      if (res.ok) {
        setLogos({});
        router.refresh();
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  const box = "rounded-card bg-white p-5 ring-1 ring-line md:p-6";
  const zone = (i: number, patch: Partial<StoreSettings["commerce"]["shippingZones"][number]>) =>
    setCommerce((c) => ({ ...c, shippingZones: c.shippingZones.map((z, n) => (n === i ? { ...z, ...patch } : z)) }));

  return (
    <form onSubmit={submit} className="space-y-5">
      {msg && (
        <p className={`flex animate-fade-up items-start gap-2 rounded-btn p-3.5 text-sm font-semibold ${msg.ok ? "bg-emerald-50 text-success" : "bg-red-50 text-danger"}`} role={msg.ok ? "status" : "alert"}>
          {msg.ok ? <Check className="mt-0.5 size-4 shrink-0" /> : <AlertCircle className="mt-0.5 size-4 shrink-0" />} {msg.text}
        </p>
      )}

      <section className={box}>
        <h2 className="mb-4 font-extrabold">Identité du magasin</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="s-name">Nom du magasin</Label>
            <input id="s-name" value={identity.name} onChange={(e) => setIdentity({ ...identity, name: e.target.value })} className="field" required />
          </div>
          <div>
            <Label htmlFor="s-short" hint="utilisé dans les phrases">
              Nom court
            </Label>
            <input id="s-short" value={identity.shortName} onChange={(e) => setIdentity({ ...identity, shortName: e.target.value })} className="field" required />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="s-tag">Slogan</Label>
            <input id="s-tag" value={identity.tagline} onChange={(e) => setIdentity({ ...identity, tagline: e.target.value })} className="field" />
          </div>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {(
            [
              ["light", "Logo sur fond clair", "bg-white"],
              ["dark", "Logo sur fond sombre", "bg-dark"],
            ] as const
          ).map(([k, label, bg]) => (
            <div key={k}>
              <Label>{label}</Label>
              <div className={`grid h-28 place-items-center rounded-btn ring-1 ring-line ${bg}`}>
                {logoSrc(k) ? <img src={logoSrc(k)!} alt="" className="max-h-16 max-w-[70%]" /> : <span className={`text-sm ${k === "dark" ? "text-white/60" : "text-muted"}`}>Aucun logo : le nom est affiché</span>}
              </div>
              <div className="mt-2 flex gap-2">
                <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-btn bg-surface px-3 text-[13px] font-semibold transition hover:bg-line">
                  <Upload className="size-4" /> Choisir un fichier
                  <input type="file" accept="image/svg+xml,image/png,image/webp,image/jpeg" className="sr-only" onChange={(e) => pickLogo(k, e.target.files?.[0])} />
                </label>
                {logoSrc(k) && (
                  <button type="button" onClick={() => setLogos((l) => ({ ...l, [k]: null }))} className="h-9 rounded-btn px-3 text-[13px] font-semibold text-muted transition hover:bg-red-50 hover:text-danger">
                    Retirer
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className={box}>
        <h2 className="mb-1 font-extrabold">Photos de la page d&apos;accueil</h2>
        <p className="mb-4 text-xs text-muted">Photos de fond de la bannière et des deux encarts. Format paysage, 1 Mo maximum par photo (JPEG ou WebP). Sans envoi, les photos fournies avec le site sont utilisées. Titre, bouton, ordre des sections et menu : <Link href="/admin/accueil" className="font-semibold text-accent-ink underline">Studio de l&apos;accueil</Link>.</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {(
            [
              ["hero", "Bannière principale", "/brand/scenes/hero.webp"],
              ["nouveautes", "Encart « Nouveautés »", "/brand/scenes/nouveautes.webp"],
              ["contact", "Encart « Contactez-nous »", "/brand/scenes/contact.webp"],
              ["store", "Photo du magasin (bloc « Une équipe près de chez vous »)", ""],
            ] as const
          ).map(([k, label, fallback]) => {
            const cur = scenes[k] === undefined ? settings.home.scenes?.[k] : scenes[k];
            return (
              <div key={k}>
                <Label>{label}</Label>
                { }
                {cur || fallback ? <img src={cur || fallback} alt="" className="h-28 w-full rounded-btn object-cover ring-1 ring-line" /> : <div className="grid h-28 place-items-center rounded-btn bg-surface text-xs text-muted ring-1 ring-line">Aucune photo : bloc masqué</div>}
                <div className="mt-2 flex gap-2">
                  <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-btn bg-surface px-3 text-[13px] font-semibold transition hover:bg-line">
                    <Upload className="size-4" /> Choisir
                    <input
                      type="file"
                      accept="image/jpeg,image/webp,image/png"
                      className="sr-only"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        if (f.size > 1100 * 1024) return setMsg({ ok: false, text: "Photo trop lourde (1 Mo maximum)." });
                        const url = await readAsDataUrl(f);
                        setScenes((x) => ({ ...x, [k]: url }));
                      }}
                    />
                  </label>
                  {cur && (
                    <button type="button" onClick={() => setScenes((x) => ({ ...x, [k]: null }))} className="h-9 rounded-btn px-3 text-[13px] font-semibold text-muted transition hover:bg-red-50 hover:text-danger">
                      Photo d&apos;origine
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className={box}>
        <h2 className="mb-1 font-extrabold">Couleurs</h2>
        <p className="mb-3 text-xs text-muted">La couleur principale est reprise du logo ; les nuances (survol, fonds clairs, couleur du texte) sont calculées automatiquement pour rester lisibles.</p>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => adoptLogoColors()} className="inline-flex h-9 items-center gap-1.5 rounded-btn bg-surface px-3 text-[13px] font-semibold transition hover:bg-line">
            Reprendre les couleurs du logo
          </button>
          <span className="flex items-center gap-2 text-xs text-muted" aria-hidden>
            Aperçu
            <span className="grid h-8 place-items-center rounded-btn px-3 text-[12.5px] font-semibold" style={{ background: theme.accent, color: contrastText(theme.accent) }}>
              Ajouter au panier
            </span>
            <span className="grid h-8 place-items-center rounded-btn px-3 text-[12.5px] font-semibold" style={{ background: theme.dark, color: contrastText(theme.dark) }}>
              Enseigne
            </span>
            <span className="grid h-8 place-items-center rounded-btn px-3 text-[12.5px] font-semibold" style={{ background: theme.highlight, color: contrastText(theme.highlight) }}>
              Accroche
            </span>
          </span>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {(
            [
              ["accent", "Couleur principale", "Boutons, liens, prix en promotion"],
              ["dark", "Couleur d'enseigne", "Bandeau, pied de page, back-office"],
              ["highlight", "Couleur d'accroche", "Étiquettes de remise, bandeau démo"],
            ] as const
          ).map(([k, label, hint]) => (
            <div key={k}>
              <Label htmlFor={`c-${k}`}>{label}</Label>
              <div className="flex items-center gap-2">
                <input type="color" value={theme[k]} onChange={(e) => setTheme({ ...theme, [k]: e.target.value.toUpperCase() })} className="size-[46px] shrink-0 cursor-pointer rounded-btn border border-line bg-white p-1" aria-label={label} />
                <input id={`c-${k}`} value={theme[k]} onChange={(e) => setTheme({ ...theme, [k]: e.target.value })} className="field tabular uppercase" pattern="#[0-9a-fA-F]{6}" />
              </div>
              <p className="mt-1.5 text-xs text-muted">{hint}</p>
            </div>
          ))}
        </div>
      </section>

      <section className={box}>
        <h2 className="mb-4 font-extrabold">Coordonnées</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="c-phone">Téléphone</Label>
            <input id="c-phone" value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} className="field" />
          </div>
          <div>
            <Label htmlFor="c-wa" hint="ex. 212612345678">
              WhatsApp (format international)
            </Label>
            <input id="c-wa" value={contact.whatsapp} onChange={(e) => setContact({ ...contact, whatsapp: e.target.value.replace(/\D/g, "") })} inputMode="numeric" className="field tabular" />
          </div>
          <div>
            <Label htmlFor="c-mail">E-mail</Label>
            <input id="c-mail" type="email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} className="field" />
          </div>
          <div>
            <Label htmlFor="c-maps" hint="facultatif">
              Lien Google Maps
            </Label>
            <input id="c-maps" value={contact.mapsUrl} onChange={(e) => setContact({ ...contact, mapsUrl: e.target.value })} placeholder="https://maps.app.goo.gl/…" className="field" />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="c-mapq" hint="« latitude,longitude » ou adresse complète — vide : pas de carte">
              Position sur la carte
            </Label>
            <input id="c-mapq" value={contact.mapsQuery ?? ""} onChange={(e) => setContact({ ...contact, mapsQuery: e.target.value })} placeholder="33.9989577,-6.7339531" className="field" />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="c-addr">Adresse</Label>
            <input id="c-addr" value={contact.address} onChange={(e) => setContact({ ...contact, address: e.target.value })} className="field" />
          </div>
        </div>
        <h3 className="mb-2 mt-5 text-[13px] font-semibold">Horaires</h3>
        <div className="space-y-2">
          {contact.hours.map((h, i) => (
            <div key={i} className="flex gap-2">
              <input value={h.days} onChange={(e) => setContact({ ...contact, hours: contact.hours.map((x, n) => (n === i ? { ...x, days: e.target.value } : x)) })} placeholder="Lundi – Samedi" className="field !h-10 text-sm" aria-label="Jours" />
              <input value={h.time} onChange={(e) => setContact({ ...contact, hours: contact.hours.map((x, n) => (n === i ? { ...x, time: e.target.value } : x)) })} placeholder="10h00 – 21h00" className="field !h-10 text-sm" aria-label="Heures" />
              <button type="button" onClick={() => setContact({ ...contact, hours: contact.hours.filter((_, n) => n !== i) })} className="grid size-10 shrink-0 place-items-center rounded-btn text-muted hover:bg-red-50 hover:text-danger" aria-label="Supprimer la ligne">
                <Trash2 className="size-4" />
              </button>
            </div>
          ))}
        </div>
        {contact.hours.length < 7 && (
          <button type="button" onClick={() => setContact({ ...contact, hours: [...contact.hours, { days: "", time: "" }] })} className="mt-2 inline-flex h-9 items-center gap-1.5 rounded-btn bg-surface px-3 text-[13px] font-semibold hover:bg-line">
            <Plus className="size-4" /> Ajouter une ligne
          </button>
        )}
      </section>

      <section className={box}>
        <h2 className="mb-1 font-extrabold">Livraison</h2>
        <p className="mb-4 text-xs text-muted">Les frais sont affichés au client avant la validation de sa commande.</p>
        <div className="space-y-2">
          <div className="hidden gap-2 text-[11.5px] font-bold uppercase tracking-wider text-muted sm:grid sm:grid-cols-[2fr_1fr_1.2fr_1.3fr_40px]">
            <span>Zone</span>
            <span>Frais (DH)</span>
            <span>Offerte dès (DH)</span>
            <span>Délai annoncé</span>
          </div>
          {commerce.shippingZones.map((z, i) => (
            <div key={z.id} className="grid gap-2 sm:grid-cols-[2fr_1fr_1.2fr_1.3fr_40px]">
              <input value={z.name} onChange={(e) => zone(i, { name: e.target.value })} className="field !h-10 text-sm" aria-label="Nom de la zone" />
              <input value={z.fee} onChange={(e) => zone(i, { fee: e.target.value as never })} inputMode="decimal" className="field !h-10 text-sm" aria-label="Frais de livraison" />
              <input value={z.freeAbove ?? ""} onChange={(e) => zone(i, { freeAbove: (e.target.value === "" ? null : e.target.value) as never })} inputMode="decimal" placeholder="jamais" className="field !h-10 text-sm" aria-label="Seuil de livraison offerte" />
              <input value={z.delay} onChange={(e) => zone(i, { delay: e.target.value })} placeholder="ex. 24 à 48 h" className="field !h-10 text-sm" aria-label="Délai" />
              <button type="button" disabled={commerce.shippingZones.length <= 1} onClick={() => setCommerce({ ...commerce, shippingZones: commerce.shippingZones.filter((_, n) => n !== i) })} className="grid size-10 place-items-center rounded-btn text-muted hover:bg-red-50 hover:text-danger disabled:opacity-30" aria-label="Supprimer la zone">
                <Trash2 className="size-4" />
              </button>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => setCommerce({ ...commerce, shippingZones: [...commerce.shippingZones, { id: `zone-${Date.now().toString(36)}`, name: "", fee: 0, freeAbove: null, delay: "" }] })} className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-btn bg-surface px-3 text-[13px] font-semibold hover:bg-line">
          <Plus className="size-4" /> Ajouter une zone
        </button>
        <label className="mt-5 flex cursor-pointer items-center justify-between gap-3 border-t border-line pt-4 text-sm font-medium">
          <span>
            Commande en ligne avec paiement à la livraison
            <span className="block text-xs font-normal text-muted">Désactivé : le site reste une vitrine, sans prise de commande.</span>
          </span>
          <input type="checkbox" checked={commerce.cashOnDelivery} onChange={(e) => setCommerce({ ...commerce, cashOnDelivery: e.target.checked })} className="peer sr-only" />
          <span className="relative h-6 w-11 shrink-0 rounded-full bg-line transition peer-checked:bg-success after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5" />
        </label>
        <label className="mt-3 flex cursor-pointer items-center justify-between gap-4 rounded-btn bg-surface p-4 text-sm font-semibold">
          <span>
            Retrait en magasin
            <span className="block text-xs font-normal text-muted">Le client peut venir chercher sa commande, sans frais, et payer sur place.</span>
          </span>
          <input type="checkbox" checked={commerce.storePickup} onChange={(e) => setCommerce({ ...commerce, storePickup: e.target.checked })} className="peer sr-only" />
          <span className="relative h-6 w-11 shrink-0 rounded-full bg-line transition peer-checked:bg-success after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5" />
        </label>
      </section>

      <section className={box}>
        <h2 className="mb-1 font-extrabold">Bandeau du haut</h2>
        <p className="mb-4 text-xs text-muted">Messages courts qui défilent en haut de toutes les pages (4 maximum).</p>
        <div className="space-y-2">
          {messages.map((m, i) => (
            <div key={i} className="flex gap-2">
              <input value={m} maxLength={90} onChange={(e) => setMessages(messages.map((x, n) => (n === i ? e.target.value : x)))} className="field !h-10 text-sm" aria-label={`Message ${i + 1}`} />
              <button type="button" onClick={() => setMessages(messages.filter((_, n) => n !== i))} className="grid size-10 shrink-0 place-items-center rounded-btn text-muted hover:bg-red-50 hover:text-danger" aria-label="Supprimer le message">
                <Trash2 className="size-4" />
              </button>
            </div>
          ))}
        </div>
        {messages.length < 4 && (
          <button type="button" onClick={() => setMessages([...messages, ""])} className="mt-2 inline-flex h-9 items-center gap-1.5 rounded-btn bg-surface px-3 text-[13px] font-semibold hover:bg-line">
            <Plus className="size-4" /> Ajouter un message
          </button>
        )}
      </section>

      <section className={box}>
        <h2 className="mb-1 font-extrabold">Commandes en ligne</h2>
        <p className="mb-4 text-xs text-muted">Fermez temporairement les commandes (vacances, inventaire) : le site reste visible, le bouton de commande est désactivé.</p>
        <label className="flex cursor-pointer items-center justify-between gap-3 rounded-btn bg-surface px-4 py-3 text-sm font-semibold">
          {commerce.ordersOpen === false ? "Commandes fermées" : "Les clients peuvent commander"}
          <input type="checkbox" checked={commerce.ordersOpen !== false} onChange={(e) => setCommerce((c) => ({ ...c, ordersOpen: e.target.checked }))} className="peer sr-only" />
          <span className="relative h-6 w-11 shrink-0 rounded-full bg-line transition peer-checked:bg-success after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5" />
        </label>
        {commerce.ordersOpen === false && (
          <div className="mt-4">
            <Label htmlFor="closedMessage">Message affiché aux clients</Label>
            <input id="closedMessage" value={commerce.closedMessage ?? ""} onChange={(e) => setCommerce((c) => ({ ...c, closedMessage: e.target.value }))} placeholder="Ex. Magasin fermé jusqu'au 5 avril. Commandes possibles par WhatsApp." className="field" maxLength={240} />
          </div>
        )}
      </section>

      <section className={box}>
        <h2 className="mb-1 font-extrabold">Réseaux sociaux</h2>
        <p className="mb-4 text-xs text-muted">Icônes du pied de page et de la page Contact. Vide = icône masquée.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {(
            [
              ["instagram", "Instagram", "https://instagram.com/…"],
              ["facebook", "Facebook", "https://facebook.com/…"],
              ["tiktok", "TikTok", "https://tiktok.com/@…"],
              ["youtube", "YouTube", "https://youtube.com/@…"],
            ] as const
          ).map(([k, label, ph]) => (
            <div key={k}>
              <Label htmlFor={`social-${k}`}>{label}</Label>
              <input id={`social-${k}`} type="url" value={social[k] ?? ""} onChange={(e) => setSocial(k, e.target.value)} placeholder={ph} className="field" />
            </div>
          ))}
        </div>
      </section>

      <section className={box}>
        <h2 className="mb-1 font-extrabold">Informations légales</h2>
        <p className="mb-4 text-xs text-muted">Imprimées en bas des bons de commande ; à reprendre dans les mentions légales.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {(
            [
              ["company", "Raison sociale", "Ex. SPACE PC MAROC SARL"],
              ["ice", "ICE", "15 chiffres"],
              ["rc", "Registre du commerce (RC)", "Ex. 12345 Salé"],
              ["taxId", "Identifiant fiscal (IF)", ""],
            ] as const
          ).map(([k, label, ph]) => (
            <div key={k}>
              <Label htmlFor={`biz-${k}`}>{label}</Label>
              <input id={`biz-${k}`} value={biz[k] ?? ""} onChange={(e) => setBiz(k, e.target.value)} placeholder={ph} className="field" />
            </div>
          ))}
        </div>
      </section>

      <section className={box}>
        <h2 className="mb-1 font-extrabold">Questions fréquentes</h2>
        <p className="mb-4 text-xs text-muted">Affichées sur la page « Questions fréquentes » (lien dans le pied de page). Ex. garantie, livraison, état des PC.</p>
        <div className="space-y-3">
          {faq.map((item, i) => (
            <div key={i} className="rounded-btn bg-surface p-3">
              <div className="flex gap-2">
                <input value={item.q} onChange={(e) => setFaq((l) => l.map((x, n) => (n === i ? { ...x, q: e.target.value } : x)))} placeholder="Question" className="field !h-10 text-sm font-semibold" aria-label={`Question ${i + 1}`} />
                <button type="button" onClick={() => setFaq((l) => l.filter((_, n) => n !== i))} className="grid size-10 shrink-0 place-items-center rounded-btn text-muted transition hover:bg-red-50 hover:text-danger" aria-label="Supprimer la question">
                  <Trash2 className="size-4" />
                </button>
              </div>
              <textarea value={item.a} onChange={(e) => setFaq((l) => l.map((x, n) => (n === i ? { ...x, a: e.target.value } : x)))} placeholder="Réponse" rows={2} className="field mt-2 text-sm" aria-label={`Réponse ${i + 1}`} />
            </div>
          ))}
        </div>
        <button type="button" onClick={() => setFaq((l) => [...l, { q: "", a: "" }])} className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-btn bg-surface px-3 text-[13px] font-semibold transition hover:bg-line">
          <Plus className="size-4" /> Ajouter une question
        </button>
      </section>

      <section className={box}>
        <h2 className="mb-1 font-extrabold">Textes légaux et d&apos;information</h2>
        <p className="mb-4 text-xs text-muted">Une ligne courte suivie d&apos;un paragraphe devient un intertitre. Laissez une ligne vide entre deux parties.</p>
        <div className="mb-3 flex gap-1.5 overflow-x-auto">
          {LEGAL.map((l) => (
            <button key={l.key} type="button" onClick={() => setLegalTab(l.key)} className={`shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition ${legalTab === l.key ? "bg-ink text-white" : "bg-surface hover:bg-line"}`}>
              {l.label}
            </button>
          ))}
        </div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-xs text-muted">{legalLang === "fr" ? "Texte de référence." : "Vide = texte français affiché aux visiteurs dans cette langue."}</span>
          <span className="inline-flex rounded-btn bg-surface p-0.5" role="tablist" aria-label="Langue du texte">
            {(["fr", "ar", "en"] as const).map((l) => (
              <button
                key={l}
                type="button"
                role="tab"
                aria-selected={legalLang === l}
                onClick={() => setLegalLang(l)}
                className={`relative h-7 rounded-[8px] px-2.5 text-[11.5px] font-bold uppercase transition ${legalLang === l ? "bg-white text-ink shadow-soft" : "text-muted hover:text-ink"}`}
              >
                {l}
                {l !== "fr" && !legal[l]?.[legalTab] && <span className="absolute right-1 top-1 size-1.5 rounded-full bg-amber-500" />}
              </button>
            ))}
          </span>
        </div>
        <textarea value={legalValue} onChange={(e) => setLegalValue(e.target.value)} rows={12} dir={legalLang === "ar" ? "rtl" : undefined} className="field text-sm" aria-label={LEGAL.find((l) => l.key === legalTab)?.label} />
      </section>

      {demoMode && (
        <section className={`${box} border-l-4 border-highlight`}>
          <h2 className="mb-1 font-extrabold">Réinitialiser la démonstration</h2>
          <p className="mb-4 text-sm text-muted">Supprime toutes les commandes fictives et recharge le catalogue de départ (prix, stocks, produits). Les paramètres ci-dessus sont conservés.</p>
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              confirm("Réinitialiser les commandes et le catalogue de la démo ?") &&
              start(async () => {
                const res = await resetDemo();
                setMsg(res.ok ? { ok: true, text: "Démonstration réinitialisée." } : { ok: false, text: res.error });
                router.refresh();
                window.scrollTo({ top: 0, behavior: "smooth" });
              })
            }
            className="inline-flex h-10 items-center gap-2 rounded-btn px-4 text-[13.5px] font-semibold ring-1 ring-line transition hover:bg-surface"
          >
            <RotateCcw className="size-4" /> Réinitialiser la démo
          </button>
        </section>
      )}

      <div className="sticky bottom-4 z-10 flex justify-end rounded-card bg-white p-3 shadow-pop ring-1 ring-line">
        <button type="submit" disabled={pending} className="flex h-12 items-center justify-center gap-2 rounded-btn bg-accent px-8 text-sm font-bold text-on-accent transition hover:bg-accent-hover disabled:opacity-70">
          {pending && <Loader2 className="size-4 animate-spin" />} Enregistrer les paramètres
        </button>
      </div>
    </form>
  );
}
