import { getStore, toPublicStore } from "@/lib/store";
import { getLang, t } from "@/lib/i18n";
import { CartProvider } from "@/lib/cart";
import { FavoritesProvider } from "@/lib/favorites";
import { MobileTabBar } from "@/components/shop/MobileTabBar";
import { StoreProvider } from "@/components/StoreProvider";
import { Header } from "@/components/shop/Header";
import { Footer } from "@/components/shop/Footer";
import { CartDrawer } from "@/components/shop/CartDrawer";
import { BackToTop } from "@/components/shop/BackToTop";
import { WhatsAppFloat } from "@/components/shop/WhatsAppFloat";

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  await getLang();
  const store = await getStore();
  return (
    <StoreProvider store={toPublicStore(store)}>
      <CartProvider>
        <FavoritesProvider>
        <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[70] focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-white">
          {t("Aller au contenu")}
        </a>
        <Header store={store} />
        <main id="contenu" className="min-h-[60vh]">
          {children}
        </main>
        {/* marge basse sur mobile : place de la barre de navigation fixe */}
        <div className="max-md:pb-[calc(58px+env(safe-area-inset-bottom))]">
          <Footer store={store} />
        </div>
        <CartDrawer />
        <BackToTop />
        <WhatsAppFloat />
        <MobileTabBar />
      </FavoritesProvider>
      </CartProvider>
    </StoreProvider>
  );
}
