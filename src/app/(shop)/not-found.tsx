import { t } from "@/lib/i18n";
import Link from "@/components/PlainLink";

export default function NotFound() {
  return (
    <div className="container-x flex flex-col items-center py-24 text-center">
      <p className="font-display text-[88px] font-bold leading-none tracking-tight text-line">404</p>
      <h1 className="mt-2 text-2xl font-bold md:text-3xl">{t("Cette page n'existe pas")}</h1>
      <p className="mt-2 max-w-sm text-sm text-muted">{t("Le produit a peut-être été retiré du catalogue, ou l'adresse est incorrecte.")}</p>
      <div className="mt-7 flex flex-wrap justify-center gap-2.5">
        <Link href="/" className="btn btn-primary">
          {t("Retour à l'accueil")}
        </Link>
        <Link href="/boutique" className="btn btn-outline">
          {t("Voir le catalogue")}
        </Link>
      </div>
    </div>
  );
}
