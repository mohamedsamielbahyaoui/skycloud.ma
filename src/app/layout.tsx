import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/noto-sans-arabic";
import "./globals.css";
import { getStore, themeCssVars } from "@/lib/store";
import { getLang } from "@/lib/i18n";
import { dirOf } from "@/lib/i18n-core";
import { LangProvider } from "@/lib/i18n-client";

// Toutes les pages lisent la base à la demande (réglages, catalogue) : rien n'est figé au build.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const store = await getStore();
  return {
    metadataBase: new URL(`https://${store.domain}`),
    title: { default: store.seo.title, template: `%s | ${store.identity.name}` },
    description: store.seo.description,
    alternates: { canonical: "/" },
    openGraph: { type: "website", locale: "fr_MA", siteName: store.identity.name, images: store.identity.logoLight ? [{ url: store.identity.logoLight }] : undefined },
    // Icônes en fichiers fixes (public/) : servies directement par Cloudflare, sans calcul (plan gratuit)
    icons: {
      icon: [{ url: "/icon.png", type: "image/png", sizes: "512x512" }],
      apple: [{ url: "/apple-icon.png", type: "image/png", sizes: "180x180" }],
    },
    formatDetection: { telephone: false },
  };
}

export async function generateViewport(): Promise<Viewport> {
  return { themeColor: (await getStore()).theme.dark };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [store, lang] = await Promise.all([getStore(), getLang()]);
  return (
    <html lang={lang} dir={dirOf(lang)} style={themeCssVars(store.theme) as React.CSSProperties}>
      <body className="antialiased">
        <LangProvider lang={lang}>{children}</LangProvider>
      </body>
    </html>
  );
}
