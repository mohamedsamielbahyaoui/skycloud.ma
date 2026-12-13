import { forwardRef, type AnchorHTMLAttributes } from "react";

type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  href: string;
  // Options de next/link, acceptées et ignorées
  prefetch?: boolean | null;
  replace?: boolean;
  scroll?: boolean;
  shallow?: boolean;
};

/**
 * Lien simple (balise <a>) à la place de next/link.
 * next/link précharge les pages visibles et navigue par requêtes internes (RSC) : chaque lien affiché
 * coûtait un calcul serveur, ce que le plan gratuit de Cloudflare (10 ms par requête) ne supporte pas.
 * Une navigation classique charge la page HTML, servie depuis la mémoire Cloudflare (voir cf-worker.ts).
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const PlainLink = forwardRef<HTMLAnchorElement, Props>(function PlainLink({ href, prefetch: _p, replace: _r, scroll: _s, shallow: _sh, ...rest }, ref) {
  return <a ref={ref} href={href} {...rest} />;
});

export default PlainLink;
