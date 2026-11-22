"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { AlertCircle, Check, FileSpreadsheet, Loader2, RotateCcw, Upload } from "lucide-react";
import { applyImport, previewImport, undoLastImport, type ImportPreview } from "@/app/admin/import-actions";
import { parseCsv } from "@/lib/csv";

type Cell = string | number | boolean | null;

/** Import en deux temps : le fichier (CSV ou Excel) est vérifié et chaque changement est montré avant de valider. */
export function ImportWizard({ canUndo }: { canUndo: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [rows, setRows] = useState<Cell[][] | null>(null);
  const [file, setFile] = useState<string>("");
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function read(f: File) {
    setError(null);
    setDone(null);
    setPreview(null);
    if (f.size > 3_000_000) return setError("Fichier trop volumineux (3 Mo maximum).");
    let data: Cell[][];
    try {
      if (/\.xlsx$/i.test(f.name)) {
        const { default: readXlsxFile } = await import("read-excel-file");
        data = (await readXlsxFile(f)).map((r) => r.map((c) => (c instanceof Date ? c.toISOString().slice(0, 10) : (c as Cell))));
      } else data = parseCsv(await f.text());
    } catch {
      return setError("Lecture impossible : utilisez le fichier exporté, enregistré en CSV ou en Excel (.xlsx).");
    }
    setRows(data);
    setFile(f.name);
    start(async () => setPreview(await previewImport(data)));
  }

  function apply() {
    if (!rows) return;
    start(async () => {
      const r = await applyImport(rows);
      if (r.ok) {
        setDone(r.message);
        setPreview(null);
        setRows(null);
        router.refresh();
      } else setError(r.error);
    });
  }

  return (
    <div className="space-y-4">
      <label
        onDragOver={(e) => (e.preventDefault(), setDrag(true))}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          const f = e.dataTransfer.files?.[0];
          if (f) read(f);
        }}
        className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed p-8 text-center transition ${drag ? "border-accent bg-accent-soft" : "border-line hover:border-accent hover:bg-accent-soft/40"}`}
      >
        {pending && !preview ? <Loader2 className="size-7 animate-spin text-accent" /> : <FileSpreadsheet className="size-7 text-accent" strokeWidth={1.6} />}
        <span className="text-sm font-semibold">{file ? `Fichier : ${file}` : "Glissez votre fichier ici ou cliquez pour le choisir"}</span>
        <span className="text-xs text-muted">Excel (.xlsx) ou CSV · le fichier est d&apos;abord vérifié : rien n&apos;est modifié à cette étape.</span>
        <input ref={input} type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" onChange={(e) => (e.target.files?.[0] && read(e.target.files[0]), (e.target.value = ""))} />
      </label>

      {error && (
        <p className="flex items-start gap-2 rounded-btn bg-red-50 p-3.5 text-sm font-medium text-danger" role="alert">
          <AlertCircle className="mt-0.5 size-4 shrink-0" /> {error}
        </p>
      )}
      {done && (
        <p className="flex items-start gap-2 rounded-btn bg-emerald-50 p-3.5 text-sm font-semibold text-success" role="status">
          <Check className="mt-0.5 size-4 shrink-0" /> {done}
        </p>
      )}

      {preview && !preview.ok && (
        <div className="rounded-btn bg-red-50 p-4 text-sm text-danger">
          <p className="font-bold">{preview.error}</p>
          {preview.errors && (
            <ul className="mt-2 list-disc space-y-0.5 ps-5 text-[13px]">
              {preview.errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {preview?.ok && (
        <div className="rounded-card ring-1 ring-line">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div>
              <p className="font-extrabold">Vérifiez les changements ci-dessous</p>
              <p className="text-[13px] text-muted">
                {preview.updated} produit(s) modifié(s) · {preview.created} nouveau(x) · {preview.unchanged} sans changement
                {preview.created > 0 && " · les nouveaux produits sont à compléter ensuite (photos, fiche)"}
              </p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => (setPreview(null), setRows(null), setFile(""))} className="h-10 rounded-btn px-4 text-[13px] font-semibold ring-1 ring-line">
                Autre fichier
              </button>
              <button type="button" disabled={pending || !preview.changes.length} onClick={apply} className="inline-flex h-10 items-center gap-2 rounded-btn bg-accent px-5 text-sm font-bold text-on-accent hover:bg-accent-hover disabled:opacity-40">
                {pending ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />} Importer maintenant
              </button>
            </div>
          </div>
          {preview.changes.length ? (
            <ul className="max-h-[420px] divide-y divide-line overflow-y-auto text-sm">
              {preview.changes.map((c) => (
                <li key={c.slug} className="px-5 py-3">
                  <p className="font-semibold">
                    {c.name} {c.isNew && <span className="ms-1 rounded bg-accent-soft px-1.5 py-px text-[11px] font-bold text-accent-ink">nouveau</span>}
                  </p>
                  <ul className="mt-1 space-y-0.5 text-[13px]">
                    {c.changes.map((x) => (
                      <li key={x.field} className="text-muted">
                        {x.field} : {x.from && <span className="line-through">{x.from}</span>} {x.from && "→"} <span className="font-semibold text-ink">{x.to}</span>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-8 text-center text-sm text-muted">Aucun changement : le fichier correspond déjà au catalogue.</p>
          )}
        </div>
      )}

      {canUndo && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-btn bg-surface px-4 py-3 text-[13px]">
          <span className="text-muted">Une sauvegarde est faite avant chaque import.</span>
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              confirm("Annuler le dernier import ? Les produits modifiés reprennent leur état d'avant, ceux qu'il avait créés sont retirés.") &&
              start(async () => {
                const r = await undoLastImport();
                if (r.ok) setDone(r.message);
                else setError(r.error);
                router.refresh();
              })
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-btn bg-white px-3 font-semibold ring-1 ring-line hover:ring-ink/40"
          >
            <RotateCcw className="size-4" /> Annuler le dernier import
          </button>
        </div>
      )}
    </div>
  );
}
