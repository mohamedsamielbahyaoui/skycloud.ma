"use client";

import Image from "next/image";
import Link from "@/components/PlainLink";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { AlertCircle, Check, Copy, ExternalLink, ImagePlus, Loader2, RefreshCw, Search, Trash2, X } from "lucide-react";
import { deleteMedia, replaceMedia, uploadMedia } from "@/app/admin/media-actions";
import type { MediaItem, MediaUse } from "@/lib/media";
import { compressImage } from "./image-utils";

const FILTERS = [
  ["tout", "Toutes"],
  ["produits", "Produits"],
  ["rayons", "Rayons & marques"],
  ["site", "Site & accueil"],
  ["libres", "Non utilisées"],
] as const;
type Filter = (typeof FILTERS)[number][0];

const TYPE_LABEL: Record<MediaUse["type"], string> = { produit: "Produit", rayon: "Rayon", marque: "Marque", site: "Site", accueil: "Accueil", commande: "Commandes" };
const kb = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1).replace(".", ",")} Mo` : `${Math.max(1, Math.round(n / 1024))} Ko`);
const btn = "inline-flex h-10 items-center justify-center gap-2 rounded-btn px-4 text-[13.5px] font-semibold transition disabled:opacity-50";

function matches(m: MediaItem, f: Filter) {
  if (f === "tout") return true;
  if (f === "libres") return m.uses.length === 0;
  if (f === "produits") return m.uses.some((u) => u.type === "produit");
  if (f === "rayons") return m.uses.some((u) => u.type === "rayon" || u.type === "marque");
  return m.uses.some((u) => u.type === "site" || u.type === "accueil");
}

/** Photos destinées au web : réduites et converties en WebP dans le navigateur (transparence gardée pour PNG/WebP). */
const prepare = (file: File) => compressImage(file, 1600, 0.85, file.type === "image/jpeg");

export function MediaLibrary({ items }: { items: MediaItem[] }) {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>("tout");
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(60);
  const [open, setOpen] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const [copied, setCopied] = useState(false);

  const counts = useMemo(() => Object.fromEntries(FILTERS.map(([k]) => [k, items.filter((m) => matches(m, k)).length])) as Record<Filter, number>, [items]);
  const needle = q.trim().toLowerCase();
  const shown = items.filter((m) => matches(m, filter) && (!needle || m.url.toLowerCase().includes(needle) || m.uses.some((u) => u.label.toLowerCase().includes(needle))));
  const uploaded = items.filter((m) => m.uploaded);
  const weight = uploaded.reduce((s, m) => s + (m.size ?? 0), 0);
  const freeUploaded = items.filter((m) => m.uploaded && m.uses.length === 0);
  const current = items.find((m) => m.url === open) ?? null;

  const done = (r: { ok: true; message: string } | { ok: false; error: string }) => {
    setMsg(r.ok ? { ok: true, text: r.message } : { ok: false, text: r.error });
    if (r.ok) router.refresh();
  };

  async function add(files: FileList | null) {
    const list = [...(files ?? [])].filter((f) => f.type.startsWith("image/")).slice(0, 12);
    if (!list.length) return;
    setMsg(null);
    const data = await Promise.all(list.map(prepare));
    start(async () => {
      done(await uploadMedia(data));
      setFilter("libres");
    });
  }

  async function replace(file?: File) {
    if (!file || !current) return;
    const data = await prepare(file);
    const from = current.url;
    start(async () => {
      const r = await replaceMedia(from, data);
      done(r);
      if (r.ok && r.urls?.[0]) setOpen(r.urls[0]);
    });
  }

  const remove = (urls: string[]) => {
    if (!confirm(urls.length > 1 ? `Supprimer définitivement ${urls.length} photos non utilisées ?` : "Supprimer définitivement cette photo ?")) return;
    start(async () => {
      const r = await deleteMedia(urls);
      done(r);
      if (r.ok) setOpen(null);
    });
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {[
          ["Photos sur le site", String(items.length), `${counts.produits} sur les fiches produits`],
          ["Envoyées depuis le back-office", String(uploaded.length), weight ? `${kb(weight)} au total` : "Aucune pour l'instant"],
          ["Non utilisées", String(counts.libres), counts.libres ? "Réutilisables ou à supprimer" : "Tout est utilisé"],
        ].map(([label, value, help]) => (
          <div key={label} className="rounded-card bg-white p-3 ring-1 ring-line sm:p-4">
            <p className="text-[11px] font-semibold leading-tight text-muted sm:text-xs">{label}</p>
            <p className="tabular mt-1 text-2xl font-extrabold">{value}</p>
            <p className="text-xs text-muted max-sm:hidden">{help}</p>
          </div>
        ))}
      </div>

      <label
        className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-card border-2 border-dashed border-line bg-white px-4 py-6 text-center transition hover:border-accent hover:bg-accent-soft/40"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          add(e.dataTransfer.files);
        }}
      >
        {pending ? <Loader2 className="size-6 animate-spin text-accent" /> : <ImagePlus className="size-6 text-accent" />}
        <span className="text-[14px] font-bold">Ajouter des photos</span>
        <span className="text-xs text-muted">Glissez-déposez ou cliquez · 12 photos maximum · réduites automatiquement pour le web</span>
        <input type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={pending} onChange={(e) => add(e.target.files)} />
      </label>

      {msg && (
        <p className={`flex animate-fade-up items-start gap-2 rounded-btn p-3.5 text-sm font-semibold ${msg.ok ? "bg-emerald-50 text-success" : "bg-red-50 text-danger"}`} role={msg.ok ? "status" : "alert"}>
          {msg.ok ? <Check className="mt-0.5 size-4 shrink-0" /> : <AlertCircle className="mt-0.5 size-4 shrink-0" />} {msg.text}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <nav className="flex gap-1 overflow-x-auto" aria-label="Filtrer les photos">
          {FILTERS.map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setFilter(k);
                setLimit(60);
              }}
              aria-pressed={filter === k}
              className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-semibold transition ${filter === k ? "bg-ink text-white" : "bg-white text-muted ring-1 ring-line hover:text-ink"}`}
            >
              {label} <span className={`tabular rounded-full px-1.5 text-[11px] ${filter === k ? "bg-white/20" : "bg-surface"}`}>{counts[k]}</span>
            </button>
          ))}
        </nav>
        <label className="relative ms-auto w-full sm:w-72">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom du produit, rayon, logo…" className="field !h-10 !ps-9 text-sm" aria-label="Rechercher une photo" />
        </label>
      </div>

      {filter === "libres" && freeUploaded.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-btn bg-accent-soft p-3 text-sm text-accent-ink">
          <span>
            <b>{freeUploaded.length}</b> photo{freeUploaded.length > 1 ? "s envoyées ne servent" : " envoyée ne sert"} nulle part.
          </span>
          <button type="button" disabled={pending} onClick={() => remove(freeUploaded.map((m) => m.url))} className="inline-flex items-center gap-1.5 rounded-btn bg-white px-3 py-2 text-[13px] font-semibold text-danger ring-1 ring-accent/15 transition hover:bg-red-50">
            <Trash2 className="size-4" /> Tout supprimer
          </button>
        </div>
      )}

      {shown.length === 0 ? (
        <p className="rounded-card bg-white p-10 text-center text-sm text-muted ring-1 ring-line">{needle ? "Aucune photo ne correspond à cette recherche." : "Aucune photo dans cette vue."}</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
          {shown.slice(0, limit).map((m) => (
            <li key={m.url}>
              <button type="button" onClick={() => setOpen(m.url)} className="group block w-full overflow-hidden rounded-card bg-white text-start ring-1 ring-line transition hover:-translate-y-0.5 hover:shadow-pop hover:ring-accent">
                <span className="relative block aspect-square bg-white">
                  <Image src={m.url} alt="" fill sizes="(min-width:1280px) 200px, (min-width:640px) 30vw, 45vw" className="object-contain p-3 transition duration-300 group-hover:scale-[1.03]" />
                  {m.uses.length === 0 && <span className="absolute start-2 top-2 rounded-full bg-accent-soft px-2 py-0.5 text-[10.5px] font-bold text-accent-ink">Non utilisée</span>}
                </span>
                <span className="block border-t border-line px-3 py-2.5">
                  <span className="line-clamp-1 text-[12.5px] font-semibold">{m.uses[0]?.label ?? "Photo envoyée"}</span>
                  <span className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted">
                    {m.uses[0] && <span className="rounded bg-surface px-1.5 py-px font-semibold">{TYPE_LABEL[m.uses[0].type]}</span>}
                    {m.uses.length > 1 && <span>+{m.uses.length - 1} usage{m.uses.length > 2 ? "s" : ""}</span>}
                    <span className="ms-auto">{m.size ? kb(m.size) : "Fichier du site"}</span>
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {shown.length > limit && (
        <div className="text-center">
          <button type="button" onClick={() => setLimit((l) => l + 60)} className={`${btn} bg-white ring-1 ring-line hover:ring-ink/40`}>
            Afficher plus ({shown.length - limit} restantes)
          </button>
        </div>
      )}

      {/* Détail d'une photo */}
      {current && (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-black/50 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Détail de la photo" onClick={() => setOpen(null)}>
          <div className="grid max-h-[90vh] w-full max-w-4xl animate-fade-up overflow-hidden rounded-card bg-white shadow-pop md:grid-cols-[1.1fr_1fr]" onClick={(e) => e.stopPropagation()}>
            <div className="relative min-h-[260px] bg-surface md:min-h-[460px]">
              <Image src={current.url} alt="" fill sizes="(min-width:768px) 480px, 100vw" className="object-contain p-6" />
            </div>
            <div className="flex min-h-0 flex-col overflow-y-auto p-5 md:p-6">
              <div className="flex items-start gap-2">
                <h2 className="flex-1 font-extrabold">{current.uses[0]?.label ?? "Photo envoyée"}</h2>
                <button type="button" onClick={() => setOpen(null)} className="grid size-9 shrink-0 place-items-center rounded-btn text-muted transition hover:bg-surface hover:text-ink" aria-label="Fermer">
                  <X className="size-5" />
                </button>
              </div>
              <p className="mt-1 text-xs text-muted">
                {current.uploaded ? `Envoyée depuis le back-office${current.size ? ` · ${kb(current.size)}` : ""}${current.createdAt ? ` · ${new Date(current.createdAt).toLocaleDateString("fr-FR")}` : ""}` : "Fournie avec le site"}
              </p>

              <p className="mt-5 text-[13px] font-semibold">Utilisée à {current.uses.length} endroit{current.uses.length > 1 ? "s" : ""}</p>
              {current.uses.length ? (
                <ul className="mt-2 space-y-1">
                  {current.uses.map((u, i) => (
                    <li key={i} className="flex items-center gap-2 rounded-[10px] bg-surface px-3 py-2 text-[13px]">
                      <span className="rounded bg-white px-1.5 py-px text-[10.5px] font-bold text-muted ring-1 ring-line">{TYPE_LABEL[u.type]}</span>
                      <span className="min-w-0 flex-1 truncate">{u.label}</span>
                      {u.href && (
                        <Link href={u.href} className="shrink-0 text-[12px] font-semibold text-accent-ink hover:underline">
                          Ouvrir
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 rounded-[10px] bg-accent-soft px-3 py-2 text-[13px] text-accent-ink">Utilisable dans le Studio de l&apos;accueil, ou à supprimer.</p>
              )}

              <div className="mt-5 flex items-center gap-2 rounded-[10px] bg-surface p-1.5 ps-3">
                <code className="min-w-0 flex-1 truncate text-[12px] text-muted">{current.url}</code>
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard?.writeText(new URL(current.url, location.origin).href).catch(() => {});
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  }}
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[8px] bg-white px-2.5 text-[12px] font-semibold ring-1 ring-line transition hover:ring-ink/40"
                >
                  {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />} {copied ? "Copié" : "Copier le lien"}
                </button>
              </div>

              <div className="mt-auto grid gap-2 pt-6 sm:grid-cols-2">
                <label className={`${btn} cursor-pointer bg-ink text-white hover:bg-accent sm:col-span-2 ${pending ? "pointer-events-none opacity-60" : ""}`}>
                  {pending ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />} Remplacer partout par une autre photo
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={pending} onChange={(e) => replace(e.target.files?.[0])} />
                </label>
                <a href={current.url} target="_blank" rel="noopener" className={`${btn} bg-white ring-1 ring-line hover:ring-ink/40`}>
                  <ExternalLink className="size-4" /> Taille réelle
                </a>
                {current.uploaded && current.uses.length === 0 ? (
                  <button type="button" disabled={pending} onClick={() => remove([current.url])} className={`${btn} text-danger ring-1 ring-red-200 hover:bg-red-50`}>
                    <Trash2 className="size-4" /> Supprimer
                  </button>
                ) : (
                  <p className="self-center text-[11.5px] leading-snug text-muted">{current.uploaded ? "Suppression possible quand plus rien ne l'utilise." : "Fichier du site : remplaçable, pas supprimable."}</p>
                )}
              </div>
              {current.uses.some((u) => u.type === "commande") && <p className="mt-3 text-[11.5px] text-muted">Les commandes déjà passées gardent la photo d&apos;origine.</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
