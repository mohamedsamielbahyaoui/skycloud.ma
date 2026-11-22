"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Loader2 } from "lucide-react";
import { closeDeletionRequest, deleteCustomerAccount } from "@/app/admin/actions";

export function DeleteAccountButton({ id, name, back }: { id: number; name: string; back?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        confirm(`Supprimer le compte de ${name} ? Ses commandes sont conservées (obligations légales), mais il ne pourra plus se connecter.`) &&
        start(async () => {
          await deleteCustomerAccount(id);
          if (back) router.push(back);
          router.refresh();
        })
      }
      className="inline-flex h-9 items-center gap-1.5 rounded-btn px-3 text-[13px] font-semibold text-danger ring-1 ring-red-200 hover:bg-red-50"
    >
      {pending && <Loader2 className="size-4 animate-spin" />} Supprimer le compte
    </button>
  );
}

export function CloseRequestButton({ id }: { id: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} onClick={() => start(async () => (await closeDeletionRequest(id), router.refresh()))} className="h-9 rounded-btn px-3 text-[13px] font-semibold ring-1 ring-line hover:ring-ink/40">
      Clore sans supprimer
    </button>
  );
}
