import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAdmin } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { Logo } from "@/components/Logo";
import { LoginForm } from "@/components/admin/LoginForm";

export const metadata: Metadata = { title: "Connexion", robots: { index: false, follow: false } };

export default async function LoginPage() {
  if (await getAdmin()) redirect("/admin");
  const store = await getStore();
  return (
    <main className="grid min-h-screen place-items-center bg-surface p-4">
      <div className="w-full max-w-[400px] animate-fade-up">
        <div className="mb-7 flex justify-center">
          <Logo name={store.identity.name} src={store.identity.logoLight} className="h-14" />
        </div>
        <div className="rounded-[22px] bg-white p-7 shadow-pop">
          <h1 className="text-xl font-extrabold">Espace commerçant</h1>
          <p className="mt-1 text-sm text-muted">Connectez-vous pour gérer la boutique.</p>
          <LoginForm />
        </div>
        <p className="mt-5 text-center text-xs text-muted">Accès réservé. Les tentatives de connexion sont limitées.</p>
      </div>
    </main>
  );
}
