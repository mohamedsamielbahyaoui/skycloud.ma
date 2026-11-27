"use client";

import { useActionState } from "react";
import { Check, Loader2, Send } from "lucide-react";
import { requestCameraQuote } from "@/app/actions/quotes";

const PLACES = ["Maison / appartement", "Magasin / bureau", "Entreprise / entrepôt", "Chantier / terrain", "Autre"];
const COUNTS = ["1 à 2", "3 à 4", "5 à 8", "9 et plus", "Je ne sais pas"];
const LOCATIONS = ["Intérieur", "Extérieur", "Intérieur et extérieur"];
const OPTIONS = ["Vision de nuit", "Visualisation sur téléphone", "Enregistrement (disque dur)", "Détection de mouvement", "Micro / audio"];
const INSTALL = ["Oui, avec installation", "Non, le matériel seulement", "Je ne sais pas encore"];

/** Choix en « pastilles » (boutons radio ou cases à cocher stylés). */
function Chips({ name, items, type = "radio", error }: { name: string; items: string[]; type?: "radio" | "checkbox"; error?: string }) {
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {items.map((it) => (
          <label key={it} className="cursor-pointer">
            <input type={type} name={name} value={it} className="peer sr-only" />
            <span className="inline-flex h-10 items-center rounded-full border border-line bg-white px-4 text-[13.5px] font-medium transition peer-checked:border-accent peer-checked:bg-accent-soft peer-checked:font-semibold peer-checked:text-accent-ink peer-focus-visible:ring-2 peer-focus-visible:ring-accent/40 hover:border-ink/30">
              {it}
            </span>
          </label>
        ))}
      </div>
      {error && <p className="mt-1.5 text-xs font-medium text-danger">{error}</p>}
    </>
  );
}

export function CameraQuoteForm() {
  const [state, action, pending] = useActionState(requestCameraQuote, undefined);
  if (state?.ok)
    return (
      <p className="flex items-start gap-2.5 rounded-card bg-emerald-50 p-5 text-[15px] font-semibold text-success" role="status">
        <Check className="mt-0.5 size-5 shrink-0" /> {state.ok}
      </p>
    );
  const f = state?.fields ?? {};
  const err = (k: string) => f[k] && <p className="mt-1 text-xs font-medium text-danger">{f[k]}</p>;
  const lab = "mb-2 block text-[14px] font-bold";
  return (
    <form action={action} className="space-y-6" noValidate>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <div>
        <p className={lab}>Type de lieu</p>
        <Chips name="place" items={PLACES} error={f.place} />
      </div>
      <div>
        <p className={lab}>Nombre de caméras</p>
        <Chips name="cameras" items={COUNTS} error={f.cameras} />
      </div>
      <div>
        <p className={lab}>
          Emplacement <span className="font-normal text-muted">(facultatif)</span>
        </p>
        <Chips name="location" items={LOCATIONS} />
      </div>
      <div>
        <p className={lab}>
          Options souhaitées <span className="font-normal text-muted">(facultatif)</span>
        </p>
        <Chips name="options" items={OPTIONS} type="checkbox" />
      </div>
      <div>
        <p className={lab}>Installation</p>
        <Chips name="install" items={INSTALL} />
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <div>
          <label htmlFor="cq-name" className="mb-1.5 block text-[13.5px] font-semibold">
            Nom et prénom
          </label>
          <input id="cq-name" name="name" autoComplete="name" className="field" aria-invalid={!!f.name} />
          {err("name")}
        </div>
        <div>
          <label htmlFor="cq-phone" className="mb-1.5 block text-[13.5px] font-semibold">
            Téléphone
          </label>
          <input id="cq-phone" name="phone" inputMode="tel" autoComplete="tel" dir="ltr" className="field" aria-invalid={!!f.phone} />
          {err("phone")}
        </div>
        <div>
          <label htmlFor="cq-city" className="mb-1.5 block text-[13.5px] font-semibold">
            Ville
          </label>
          <input id="cq-city" name="city" autoComplete="address-level2" className="field" aria-invalid={!!f.city} />
          {err("city")}
        </div>
      </div>
      <div>
        <label htmlFor="cq-body" className="mb-1.5 block text-[13.5px] font-semibold">
          Précisions <span className="font-normal text-muted">(facultatif)</span>
        </label>
        <textarea id="cq-body" name="body" rows={4} maxLength={2000} placeholder="Ex. surface, nombre d'entrées, matériel déjà en place, délai souhaité…" className="field" />
      </div>
      {state?.error && !state.fields && <p className="text-sm font-medium text-danger">{state.error}</p>}
      <button disabled={pending} className="btn btn-primary">
        {pending ? <Loader2 className="size-5 animate-spin" /> : <Send className="size-[18px]" />} Envoyer ma demande de devis
      </button>
    </form>
  );
}
