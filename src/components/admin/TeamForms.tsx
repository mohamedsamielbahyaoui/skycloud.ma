"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Loader2, Trash2, Upload } from "lucide-react";
import { changeMyPassword, createUser, deleteUser, importProducts } from "@/app/admin/team-actions";

type Msg = { ok: boolean; text: string } | null;
const Note = ({ msg }: { msg: Msg }) =>
  msg && (
    <p role="status" className={`rounded-btn px-3 py-2.5 text-[13.5px] font-medium ${msg.ok ? "bg-emerald-50 text-success" : "bg-red-50 text-danger"}`}>
      {msg.text}
    </p>
  );
const lab = "mb-1.5 block text-[13px] font-semibold";
const btn = "inline-flex h-11 items-center justify-center gap-2 rounded-btn bg-ink px-5 text-[13.5px] font-semibold text-white transition hover:bg-accent disabled:opacity-60";

function useAction() {
  const router = useRouter();
  const [msg, setMsg] = useState<Msg>(null);
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: true; message?: string } | { ok: false; error: string }>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      setMsg(r.ok ? { ok: true, text: r.message ?? "Enregistré." } : { ok: false, text: r.error });
      if (r.ok) {
        after?.();
        router.refresh();
      }
    });
  return { msg, pending, run };
}

export function NewUserForm() {
  const { msg, pending, run } = useAction();
  const ref = useRef<HTMLFormElement>(null);
  return (
    <form
      ref={ref}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        run(() => createUser({ email: fd.get("email"), password: fd.get("password"), role: fd.get("role") }), () => ref.current?.reset());
      }}
      className="grid gap-3.5 sm:grid-cols-2"
    >
      <div>
        <label htmlFor="u-email" className={lab}>
          Adresse e-mail
        </label>
        <input id="u-email" name="email" type="email" required className="field" autoComplete="off" />
      </div>
      <div>
        <label htmlFor="u-pass" className={lab}>
          Mot de passe (10 caractères minimum)
        </label>
        <input id="u-pass" name="password" type="password" required minLength={10} className="field" autoComplete="new-password" />
      </div>
      <div>
        <label htmlFor="u-role" className={lab}>
          Rôle
        </label>
        <select id="u-role" name="role" className="field" defaultValue="gestionnaire">
          <option value="gestionnaire">Gestionnaire : commandes, produits, stock, clients</option>
          <option value="employe">Employé : commandes et stock uniquement</option>
          <option value="admin">Administrateur : tout, y compris paramètres et accès</option>
        </select>
      </div>
      <div className="flex items-end">
        <button disabled={pending} className={btn}>
          {pending && <Loader2 className="size-4 animate-spin" />} Créer le compte
        </button>
      </div>
      <div className="sm:col-span-2">
        <Note msg={msg} />
      </div>
    </form>
  );
}

export function DeleteUserButton({ id, email }: { id: number; email: string }) {
  const { pending, run, msg } = useAction();
  return (
    <>
      <button type="button" disabled={pending} onClick={() => confirm(`Supprimer le compte ${email} ?`) && run(() => deleteUser(id))} className="grid size-9 place-items-center rounded-btn text-muted transition hover:bg-red-50 hover:text-danger" aria-label={`Supprimer ${email}`}>
        <Trash2 className="size-4" />
      </button>
      {msg && !msg.ok && <span className="text-xs text-danger">{msg.text}</span>}
    </>
  );
}

export function PasswordForm() {
  const { msg, pending, run } = useAction();
  const ref = useRef<HTMLFormElement>(null);
  return (
    <form
      ref={ref}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        run(() => changeMyPassword({ current: String(fd.get("current")), next: String(fd.get("next")) }), () => ref.current?.reset());
      }}
      className="grid gap-3.5 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
    >
      <div>
        <label htmlFor="p-cur" className={lab}>
          Mot de passe actuel
        </label>
        <input id="p-cur" name="current" type="password" required className="field" autoComplete="current-password" />
      </div>
      <div>
        <label htmlFor="p-new" className={lab}>
          Nouveau mot de passe
        </label>
        <input id="p-new" name="next" type="password" required minLength={10} className="field" autoComplete="new-password" />
      </div>
      <button disabled={pending} className={btn}>
        {pending && <Loader2 className="size-4 animate-spin" />} Modifier
      </button>
      <div className="sm:col-span-3">
        <Note msg={msg} />
      </div>
    </form>
  );
}

export function ImportForm() {
  const { msg, pending, run } = useAction();
  const [name, setName] = useState("");
  const file = useRef<HTMLInputElement>(null);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = file.current?.files?.[0];
        if (!f) return;
        run(async () => importProducts(await f.text()));
      }}
      className="grid gap-3"
    >
      <label className="flex h-11 w-fit cursor-pointer items-center gap-2 rounded-btn bg-surface px-4 text-[13.5px] font-semibold transition hover:bg-line">
        <Upload className="size-4" /> {name || "Choisir un fichier CSV"}
        <input ref={file} type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => setName(e.target.files?.[0]?.name ?? "")} />
      </label>
      <button disabled={pending || !name} className={`${btn} w-fit`}>
        {pending && <Loader2 className="size-4 animate-spin" />} Importer
      </button>
      <Note msg={msg} />
    </form>
  );
}
