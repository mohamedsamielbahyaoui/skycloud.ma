"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Check, Loader2, RotateCcw } from "lucide-react";
import { setMessageStatus } from "@/app/admin/actions";

export function MessageStatusButton({ id, done }: { id: number; done: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => start(async () => (await setMessageStatus(id, !done), router.refresh()))}
      className={`inline-flex h-10 items-center gap-2 rounded-btn px-4 text-[13px] font-semibold transition ${done ? "bg-white ring-1 ring-line hover:ring-ink/40" : "bg-success text-white hover:opacity-90"}`}
    >
      {pending ? <Loader2 className="size-4 animate-spin" /> : done ? <RotateCcw className="size-4" /> : <Check className="size-4" />} {done ? "Rouvrir" : "Marquer comme traité"}
    </button>
  );
}
