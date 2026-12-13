"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Check,
  Eye,
  History,
  Image as ImageIcon,
  LayoutList,
  Loader2,
  Menu as MenuIcon,
  RotateCcw,
  Rocket,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import { discardHomeDraft, publishHome, restoreHomeVersion, saveHomeDraft, startHomePreview } from "@/app/admin/studio-actions";
import { SECTIONS, TITLED, sameLayout, type HomeLayout, type MenuLink } from "@/lib/studio-pure";
import type { HomeVersion } from "@/lib/studio";
import { compressImage } from "./image-utils";
import { MediaPicker } from "./MediaPicker";
import { Label } from "./ProductForm";

export type LinkPreset = { group: string; label: string; href: string };
type Props = {
  initial: HomeLayout;
  live: HomeLayout;
  draftInfo: { savedAt: string; by: string } | null;
  versions: HomeVersion[];
  defaults: { title: string; text: string; image: string; budget: string };
  presets: LinkPreset[];
  autoMenu: MenuLink[];
};
type Tab = "banniere" | "sections" | "menu";

const box = "rounded-card bg-white p-5 ring-1 ring-line md:p-6";
const btn = "inline-flex h-10 items-center gap-2 rounded-btn px-4 text-[13.5px] font-semibold transition disabled:opacity-50";
const iconBtn = "grid size-9 shrink-0 place-items-center rounded-btn text-muted transition hover:bg-surface hover:text-ink disabled:pointer-events-none disabled:opacity-30";
const when = (iso: string) => new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

function move<T>(list: T[], i: number, d: -1 | 1) {
  const j = i + d;
  if (j < 0 || j >= list.length) return list;
  const out = [...list];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}

/** Choix d'un lien : pages du site, rayons, marques, ou adresse libre. */
function LinkPicker({ value, onChange, presets, id }: { value: string; onChange: (href: string, label?: string) => void; presets: LinkPreset[]; id?: string }) {
  const known = presets.some((p) => p.href === value);
  const [custom, setCustom] = useState(!!value && !known);
  const groups = [...new Set(presets.map((p) => p.group))];
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row">
      <select
        id={id}
        value={custom ? "__custom" : value}
        onChange={(e) => {
          if (e.target.value === "__custom") return setCustom(true);
          setCustom(false);
          onChange(e.target.value, presets.find((p) => p.href === e.target.value)?.label);
        }}
        className="field !h-10 min-w-0 flex-1 text-sm"
      >
        {!value && !custom && <option value="">Choisir…</option>}
        {groups.map((g) => (
          <optgroup key={g} label={g}>
            {presets
              .filter((p) => p.group === g)
              .map((p) => (
                <option key={p.href} value={p.href}>
                  {p.label}
                </option>
              ))}
          </optgroup>
        ))}
        <option value="__custom">Autre lien…</option>
      </select>
      {custom && <input value={value} onChange={(e) => onChange(e.target.value)} placeholder="/boutique?q=thinkpad" className="field !h-10 min-w-0 flex-1 text-sm" aria-label="Adresse du lien" />}
    </div>
  );
}

function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="inline-flex cursor-pointer items-center" title={label}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" aria-label={label} />
      <span className="relative h-6 w-11 shrink-0 rounded-full bg-line transition peer-checked:bg-success after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5" />
    </label>
  );
}

export function HomeStudio({ initial, live: liveProp, draftInfo, versions, defaults, presets, autoMenu }: Props) {
  const router = useRouter();
  const [layout, setLayout] = useState<HomeLayout>(initial);
  const [saved, setSaved] = useState(() => JSON.stringify(initial));
  const [tab, setTab] = useState<Tab>("banniere");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const [picker, setPicker] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [note, setNote] = useState("");
  // Version tout juste publiée : fait foi jusqu'à ce que la page rafraîchie la renvoie
  const [justPublished, setJustPublished] = useState<{ layout: HomeLayout; before: string } | null>(null);
  const live = justPublished && JSON.stringify(liveProp) === justPublished.before ? justPublished.layout : liveProp;

  const dirty = JSON.stringify(layout) !== saved;
  const differsFromLive = !sameLayout(layout, live);
  const { banner } = layout;
  const setBanner = (b: Partial<HomeLayout["banner"]>) => setLayout((l) => ({ ...l, banner: { ...l.banner, ...b } }));

  // Avertit avant de quitter la page avec des modifications non enregistrées
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const apply = (r: { ok: true; message?: string; layout?: HomeLayout } | { ok: false; error: string }) => {
    if (!r.ok) return setMsg({ ok: false, text: r.error });
    if (r.layout) {
      setLayout(r.layout);
      setSaved(JSON.stringify(r.layout));
    }
    setMsg({ ok: true, text: r.message ?? "Enregistré." });
    router.refresh();
  };

  const save = () => start(async () => apply(await saveHomeDraft(layout)));
  const publish = () =>
    start(async () => {
      const r = await publishHome(layout, note);
      apply(r);
      if (r.ok) {
        if (r.layout) setJustPublished({ layout: r.layout, before: JSON.stringify(liveProp) });
        setPublishing(false);
        setNote("");
      }
    });
  const preview = () => {
    // La fenêtre est ouverte tout de suite (sinon le navigateur la bloque), puis dirigée vers l'accueil une fois le brouillon enregistré
    const w = window.open("about:blank", "_blank");
    start(async () => {
      const r = await startHomePreview(layout);
      apply(r);
      if (r.ok) {
        if (w) w.location.href = "/";
        else window.location.href = "/";
      } else w?.close();
    });
  };
  const restore = (id: number | "origine") => {
    if (dirty && !confirm("Vos modifications non enregistrées seront remplacées. Continuer ?")) return;
    start(async () => apply(await restoreHomeVersion(id)));
  };
  const discard = () => {
    if (!confirm("Abandonner le brouillon et revenir à la version en ligne ?")) return;
    start(async () => {
      const r = await discardHomeDraft();
      if (r.ok) {
        setLayout(live);
        setSaved(JSON.stringify(live));
      }
      apply(r);
    });
  };

  async function upload(file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setMsg({ ok: false, text: "Choisissez une image (JPEG, PNG ou WebP)." });
    const data = await compressImage(file, 1920, 0.84);
    if (data.length * 0.75 > 1200 * 1024) return setMsg({ ok: false, text: "Photo trop lourde même après compression : essayez une image plus petite." });
    setBanner({ image: data });
  }

  const menu = layout.menu;
  const setMenu = (m: MenuLink[] | null) => setLayout((l) => ({ ...l, menu: m }));
  const visibleCount = layout.sections.filter((s) => s.visible).length;
  const heroImage = banner.image || defaults.image;

  const status = dirty
    ? { tone: "bg-accent-soft text-accent-ink", text: "Modifications non enregistrées" }
    : differsFromLive
      ? { tone: "bg-blue-100 text-blue-900", text: draftInfo ? `Brouillon enregistré ${when(draftInfo.savedAt)}, pas encore publié` : "Brouillon enregistré, pas encore publié" }
      : { tone: "bg-emerald-100 text-emerald-900", text: "À jour : identique au site en ligne" };

  const sectionMeta = useMemo(() => new Map(SECTIONS.map((s) => [s.id, s])), []);

  return (
    <div className="space-y-5">
      {/* Barre d'actions : toujours visible */}
      <div className="z-30 -mx-4 flex flex-wrap items-center gap-2 border-b border-line bg-surface/95 px-4 py-3 backdrop-blur md:sticky md:top-0 md:-mx-8 md:px-8">
        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-bold ${status.tone}`} role="status">
          {dirty ? <AlertCircle className="size-3.5" /> : <Check className="size-3.5" />} {status.text}
        </span>
        <div className="ms-auto flex flex-wrap items-center gap-2">
          {(draftInfo || dirty) && differsFromLive && (
            <button type="button" onClick={discard} disabled={pending} className={`${btn} text-muted hover:bg-white hover:text-danger`}>
              <Trash2 className="size-4" /> Abandonner
            </button>
          )}
          <button type="button" onClick={preview} disabled={pending} className={`${btn} bg-white ring-1 ring-line hover:ring-ink/40`}>
            <Eye className="size-4" /> Aperçu
          </button>
          <button type="button" onClick={save} disabled={pending || !dirty} className={`${btn} bg-white ring-1 ring-line hover:ring-ink/40`}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Enregistrer<span className="max-sm:hidden"> le brouillon</span>
          </button>
          <button type="button" onClick={() => setPublishing((v) => !v)} disabled={pending || (!dirty && !differsFromLive)} className={`${btn} bg-ink text-white hover:bg-accent`}>
            <Rocket className="size-4" /> Publier
          </button>
        </div>
        {publishing && (
          <div className="flex w-full animate-fade-up flex-wrap items-end gap-2 rounded-btn bg-white p-3 ring-1 ring-line">
            <div className="min-w-[220px] flex-1">
              <Label htmlFor="st-note" hint="facultatif, pour l'historique">
                Ce qui change
              </Label>
              <input id="st-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} placeholder="Ex. bannière soldes d'été" className="field !h-10 text-sm" />
            </div>
            <button type="button" onClick={publish} disabled={pending} className={`${btn} bg-success text-white hover:brightness-110`}>
              {pending ? <Loader2 className="size-4 animate-spin" /> : <Rocket className="size-4" />} Publier maintenant
            </button>
            <button type="button" onClick={() => setPublishing(false)} className={`${btn} text-muted hover:text-ink`}>
              Annuler
            </button>
            <p className="w-full text-xs text-muted">Les visiteurs verront le nouvel accueil immédiatement. La version actuelle reste dans l&apos;historique : vous pourrez y revenir.</p>
          </div>
        )}
      </div>

      {msg && (
        <p className={`flex animate-fade-up items-start gap-2 rounded-btn p-3.5 text-sm font-semibold ${msg.ok ? "bg-emerald-50 text-success" : "bg-red-50 text-danger"}`} role={msg.ok ? "status" : "alert"}>
          {msg.ok ? <Check className="mt-0.5 size-4 shrink-0" /> : <AlertCircle className="mt-0.5 size-4 shrink-0" />} {msg.text}
        </p>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          <nav className="flex gap-1 rounded-btn bg-white p-1 ring-1 ring-line" role="tablist" aria-label="Parties de l'accueil">
            {(
              [
                ["banniere", "Bannière", ImageIcon],
                ["sections", "Sections", LayoutList],
                ["menu", "Menu", MenuIcon],
              ] as const
            ).map(([k, label, Icon]) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={tab === k}
                onClick={() => setTab(k)}
                className={`flex h-10 flex-1 items-center justify-center gap-2 rounded-[10px] text-[13.5px] font-semibold transition ${tab === k ? "bg-ink text-white" : "text-muted hover:bg-surface hover:text-ink"}`}
              >
                <Icon className="size-4" /> {label}
              </button>
            ))}
          </nav>

          {tab === "banniere" && (
            <section className={box}>
              <h2 className="mb-1 font-extrabold">Bannière d&apos;accueil</h2>
              <p className="mb-4 text-xs text-muted">Le premier bloc que voient les visiteurs. Un champ laissé vide reprend le texte d&apos;origine (affiché en gris).</p>

              {/* Aperçu fidèle de la bannière */}
              <div className="relative isolate mb-5 flex aspect-[4/3] flex-col overflow-hidden rounded-card bg-dark text-white sm:aspect-[16/8]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={heroImage} alt="" className="absolute inset-0 -z-20 size-full object-cover object-[100%_70%]" />
                <div className="absolute inset-0 -z-10 bg-gradient-to-r from-black/45 via-black/5 to-transparent" />
                <div className="max-w-[75%] p-4 sm:max-w-[60%] md:p-8">
                  <p className="text-[19px] font-bold leading-[1.1] tracking-[-0.02em] [text-wrap:balance] md:text-[28px]">{banner.title || defaults.title}</p>
                  <p className="mt-2 line-clamp-3 text-[12.5px] leading-relaxed text-white/90 md:text-[14px]">{banner.text || defaults.text}</p>
                  <span className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-btn bg-white px-3.5 text-[12.5px] font-semibold text-ink">
                    {banner.ctaLabel || "Voir le catalogue"} <ArrowRight className="size-3.5" />
                  </span>
                </div>
                <span className="absolute bottom-2.5 end-2.5 rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-semibold backdrop-blur">Aperçu grand écran</span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <Label htmlFor="st-title" hint={`${banner.title.length}/120`}>
                    Titre
                  </Label>
                  <input id="st-title" value={banner.title} maxLength={120} onChange={(e) => setBanner({ title: e.target.value })} placeholder={defaults.title} className="field" />
                </div>
                <div className="sm:col-span-2">
                  <Label htmlFor="st-text" hint={`${banner.text.length}/300`}>
                    Texte
                  </Label>
                  <textarea id="st-text" value={banner.text} maxLength={300} rows={2} onChange={(e) => setBanner({ text: e.target.value })} placeholder={defaults.text} className="field text-sm" />
                </div>
                <div>
                  <Label htmlFor="st-cta">Texte du bouton</Label>
                  <input id="st-cta" value={banner.ctaLabel} maxLength={40} onChange={(e) => setBanner({ ctaLabel: e.target.value })} placeholder="Voir le catalogue" className="field" />
                </div>
                <div>
                  <Label htmlFor="st-href">Le bouton mène à</Label>
                  <LinkPicker id="st-href" value={banner.ctaHref || "/boutique"} onChange={(href) => setBanner({ ctaHref: href === "/boutique" ? "" : href })} presets={presets} />
                </div>
              </div>

              <div className="mt-5 rounded-btn bg-surface p-4">
                <p className="text-[13px] font-semibold">Photo de fond</p>
                <p className="mb-3 text-xs text-muted">Format paysage conseillé (1920 × 1000 px). Le texte s&apos;affiche à gauche : placez les produits à droite de la photo.</p>
                <div className="flex flex-wrap gap-2">
                  <label className={`${btn} cursor-pointer bg-white ring-1 ring-line hover:ring-ink/40`}>
                    <Upload className="size-4" /> Envoyer une photo
                    <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => upload(e.target.files?.[0])} />
                  </label>
                  <button type="button" onClick={() => setPicker(true)} className={`${btn} bg-white ring-1 ring-line hover:ring-ink/40`}>
                    <ImageIcon className="size-4" /> Choisir dans la médiathèque
                  </button>
                  {banner.image && (
                    <button type="button" onClick={() => setBanner({ image: "" })} className={`${btn} text-muted hover:text-ink`}>
                      <RotateCcw className="size-4" /> Photo d&apos;origine
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-3 rounded-btn bg-surface px-4 py-3">
                <span>
                  <span className="block text-[13px] font-semibold">Encarts à côté de la bannière</span>
                  <span className="text-xs text-muted">« Nouveautés » et « Contactez-nous », sur les grands écrans.</span>
                </span>
                <Switch checked={banner.sideTiles} onChange={(v) => setBanner({ sideTiles: v })} label="Afficher les encarts à côté de la bannière" />
              </div>
            </section>
          )}

          {tab === "sections" && (
            <section className={box}>
              <h2 className="mb-1 font-extrabold">Sections de la page</h2>
              <p className="mb-4 text-xs text-muted">
                Changez l&apos;ordre avec les flèches, masquez ce qui ne sert pas, renommez les rubriques de produits. Une section sans produit (par exemple Promotions sans prix barré) se masque toute seule.
              </p>
              <ol className="space-y-2">
                {layout.sections.map((s, i) => {
                  const meta = sectionMeta.get(s.id)!;
                  return (
                    <li key={s.id} className={`flex flex-wrap items-center gap-3 rounded-btn p-3 ring-1 transition sm:flex-nowrap ${s.visible ? "bg-white ring-line" : "bg-surface ring-transparent"}`}>
                      <span className={`tabular grid size-7 shrink-0 place-items-center rounded-full text-[12px] font-bold ${s.visible ? "bg-accent-soft text-accent-ink" : "bg-line text-muted"}`}>{i + 1}</span>
                      <div className={`min-w-0 flex-1 ${s.visible ? "" : "opacity-55"}`}>
                        <p className="text-[14px] font-semibold">{meta.label}</p>
                        <p className="text-xs text-muted">{meta.help}</p>
                        {TITLED.includes(s.id) && s.visible && (
                          <input
                            value={s.title}
                            maxLength={80}
                            onChange={(e) => setLayout((l) => ({ ...l, sections: l.sections.map((x) => (x.id === s.id ? { ...x, title: e.target.value } : x)) }))}
                            placeholder={meta.defaultTitle.replace("{price}", defaults.budget)}
                            className="field mt-2 !h-10 text-sm"
                            aria-label={`Titre affiché pour ${meta.label}`}
                          />
                        )}
                      </div>
                      <div className="ms-auto flex items-center gap-1">
                        <button type="button" className={iconBtn} disabled={i === 0} onClick={() => setLayout((l) => ({ ...l, sections: move(l.sections, i, -1) }))} aria-label={`Monter ${meta.label}`}>
                          <ArrowUp className="size-4" />
                        </button>
                        <button type="button" className={iconBtn} disabled={i === layout.sections.length - 1} onClick={() => setLayout((l) => ({ ...l, sections: move(l.sections, i, 1) }))} aria-label={`Descendre ${meta.label}`}>
                          <ArrowDown className="size-4" />
                        </button>
                        <span className="ms-1">
                          <Switch checked={s.visible} onChange={(v) => setLayout((l) => ({ ...l, sections: l.sections.map((x) => (x.id === s.id ? { ...x, visible: v } : x)) }))} label={`Afficher ${meta.label}`} />
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>
          )}

          {tab === "menu" && (
            <section className={box}>
              <h2 className="mb-1 font-extrabold">Menu du site</h2>
              <p className="mb-4 text-xs text-muted">Les liens de la barre sous le logo (ordinateur) et du menu mobile. Le bouton « Toutes les catégories » reste toujours présent.</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {(
                  [
                    [true, "Automatique", "Les 6 premiers rayons, puis Nouveautés et Petits prix. Se met à jour tout seul."],
                    [false, "Personnalisé", "Vous choisissez les liens, leur nom et leur ordre (10 maximum)."],
                  ] as const
                ).map(([auto, title, help]) => {
                  const active = auto ? menu === null : menu !== null;
                  return (
                    <button
                      key={title}
                      type="button"
                      onClick={() => setMenu(auto ? null : (menu ?? autoMenu))}
                      aria-pressed={active}
                      className={`rounded-btn p-4 text-start ring-1 transition ${active ? "bg-accent-soft ring-2 ring-accent" : "bg-white ring-line hover:ring-ink/30"}`}
                    >
                      <span className="flex items-center gap-2 text-[14px] font-bold">
                        <span className={`grid size-4 place-items-center rounded-full ring-2 ${active ? "ring-accent" : "ring-line"}`}>{active && <span className="size-2 rounded-full bg-accent" />}</span>
                        {title}
                      </span>
                      <span className="mt-1 block text-xs text-muted">{help}</span>
                    </button>
                  );
                })}
              </div>

              {menu === null ? (
                <div className="mt-4 flex flex-wrap gap-1.5 rounded-btn bg-surface p-3">
                  {autoMenu.map((m) => (
                    <span key={m.href} className="rounded-full bg-white px-3 py-1.5 text-[12.5px] font-medium ring-1 ring-line">
                      {m.label}
                    </span>
                  ))}
                </div>
              ) : (
                <>
                  <ol className="mt-4 space-y-2">
                    {menu.map((m, i) => (
                      <li key={i} className="flex flex-wrap items-center gap-2 rounded-btn bg-white p-2.5 ring-1 ring-line sm:flex-nowrap">
                        <span className="tabular grid size-7 shrink-0 place-items-center rounded-full bg-accent-soft text-[12px] font-bold text-accent-ink">{i + 1}</span>
                        <div className="w-full min-w-0 sm:w-48 sm:shrink-0">
                          <input
                            value={m.label}
                            maxLength={40}
                            onChange={(e) => setMenu(menu.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
                            className="field !h-10 text-sm"
                            aria-label={`Nom du lien ${i + 1}`}
                            placeholder="Nom affiché"
                          />
                        </div>
                        <LinkPicker value={m.href} onChange={(href, label) => setMenu(menu.map((x, j) => (j === i ? { href, label: x.label || label || "" } : x)))} presets={presets} />
                        <div className="flex items-center">
                          <button type="button" className={iconBtn} disabled={i === 0} onClick={() => setMenu(move(menu, i, -1))} aria-label={`Monter le lien ${i + 1}`}>
                            <ArrowUp className="size-4" />
                          </button>
                          <button type="button" className={iconBtn} disabled={i === menu.length - 1} onClick={() => setMenu(move(menu, i, 1))} aria-label={`Descendre le lien ${i + 1}`}>
                            <ArrowDown className="size-4" />
                          </button>
                          <button type="button" className={`${iconBtn} hover:!text-danger`} onClick={() => setMenu(menu.filter((_, j) => j !== i))} aria-label={`Retirer le lien ${i + 1}`}>
                            <Trash2 className="size-4" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ol>
                  {menu.length === 0 && <p className="mt-3 rounded-btn bg-accent-soft p-3 text-xs font-semibold text-accent-ink">Aucun lien : la barre n&apos;affichera que « Toutes les catégories ».</p>}
                  {menu.some((m) => !m.label.trim()) && <p className="mt-3 text-xs font-semibold text-danger">Un lien sans nom ne sera pas affiché.</p>}
                  <div className="mt-3">
                    <select
                      value=""
                      disabled={menu.length >= 10}
                      onChange={(e) => {
                        const p = presets.find((x) => x.href === e.target.value);
                        if (p) setMenu([...menu, { label: p.label, href: p.href }]);
                      }}
                      className="field !h-10 !w-auto text-sm font-semibold"
                      aria-label="Ajouter un lien"
                    >
                      <option value="">{menu.length >= 10 ? "10 liens maximum" : "＋ Ajouter un lien…"}</option>
                      {[...new Set(presets.map((p) => p.group))].map((g) => (
                        <optgroup key={g} label={g}>
                          {presets
                            .filter((p) => p.group === g)
                            .map((p) => (
                              <option key={p.href} value={p.href} disabled={menu.some((m) => m.href === p.href)}>
                                {p.label}
                              </option>
                            ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>
                </>
              )}
            </section>
          )}
        </div>

        {/* Plan de la page + historique */}
        <aside className="min-w-0 space-y-5 lg:sticky lg:top-20">
          <section className={box}>
            <h2 className="mb-3 flex items-center gap-2 font-extrabold">
              <LayoutList className="size-4" /> Plan de l&apos;accueil
            </h2>
            <div className="space-y-1.5 rounded-btn bg-surface p-2.5">
              <button type="button" onClick={() => setTab("menu")} className="flex w-full items-center gap-1 overflow-hidden rounded-[8px] bg-white px-2 py-1.5 text-start ring-1 ring-line transition hover:ring-accent">
                <MenuIcon className="size-3 shrink-0 text-muted" />
                {(menu ?? autoMenu).slice(0, 5).map((m, i) => (
                  <span key={i} className="truncate rounded-full bg-surface px-1.5 py-0.5 text-[10px] font-semibold">
                    {m.label || "—"}
                  </span>
                ))}
              </button>
              <button type="button" onClick={() => setTab("banniere")} className="flex w-full gap-1.5 text-start">
                <span className="relative block h-16 flex-1 overflow-hidden rounded-[8px] bg-dark ring-1 ring-line transition hover:ring-accent">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={heroImage} alt="" className="size-full object-cover object-right" />
                  <span className="absolute inset-y-0 start-0 flex w-2/3 items-center bg-gradient-to-r from-black/55 to-transparent px-2 text-[10px] font-bold leading-tight text-white">{banner.title || defaults.title}</span>
                </span>
                {banner.sideTiles && (
                  <span className="flex w-10 flex-col gap-1">
                    <span className="flex-1 rounded-[6px] bg-white ring-1 ring-line" />
                    <span className="flex-1 rounded-[6px] bg-white ring-1 ring-line" />
                  </span>
                )}
              </button>
              {layout.sections
                .filter((s) => s.visible)
                .map((s) => (
                  <button key={s.id} type="button" onClick={() => setTab("sections")} className="block w-full truncate rounded-[8px] bg-white px-2.5 py-2 text-start text-[12px] font-semibold ring-1 ring-line transition hover:ring-accent">
                    {s.title || sectionMeta.get(s.id)!.label}
                  </button>
                ))}
            </div>
            <p className="mt-2 text-xs text-muted">
              {visibleCount} section{visibleCount > 1 ? "s" : ""} affichée{visibleCount > 1 ? "s" : ""}
              {layout.sections.length - visibleCount > 0 && ` · ${layout.sections.length - visibleCount} masquée${layout.sections.length - visibleCount > 1 ? "s" : ""}`}
            </p>
          </section>

          <section className={box}>
            <h2 className="mb-3 flex items-center gap-2 font-extrabold">
              <History className="size-4" /> Historique
            </h2>
            {versions.length === 0 ? (
              <p className="text-xs text-muted">Aucune publication pour l&apos;instant : le site affiche l&apos;accueil d&apos;origine.</p>
            ) : (
              <ul className="divide-y divide-line">
                {versions.map((v) => (
                  <li key={v.id} className="flex items-start gap-2 py-2.5 first:pt-0">
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-1.5 text-[13px] font-semibold">
                        {when(v.publishedAt)}
                        {v.live && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10.5px] font-bold text-emerald-900">En ligne</span>}
                      </p>
                      <p className="truncate text-xs text-muted">{v.note || "Sans description"}</p>
                      <p className="truncate text-[11px] text-muted/80">{v.by}</p>
                    </div>
                    {!v.live && (
                      <button type="button" disabled={pending} onClick={() => restore(v.id)} className="shrink-0 rounded-btn px-2 py-1 text-[12px] font-semibold text-accent-ink transition hover:bg-accent-soft">
                        Reprendre
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <button type="button" disabled={pending} onClick={() => restore("origine")} className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-muted transition hover:text-ink">
              <RotateCcw className="size-3.5" /> Repartir de l&apos;accueil d&apos;origine
            </button>
            <p className="mt-1 text-[11px] text-muted">« Reprendre » charge la version dans le brouillon : rien ne change en ligne avant « Publier ».</p>
          </section>
        </aside>
      </div>

      <MediaPicker open={picker} onClose={() => setPicker(false)} onPick={(url) => setBanner({ image: url })} />
      <span className="sr-only" aria-live="polite">
        {pending ? "Enregistrement…" : ""}
      </span>
    </div>
  );
}
