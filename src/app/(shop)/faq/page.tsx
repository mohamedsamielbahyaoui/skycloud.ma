import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { getStore } from "@/lib/store";
import { getLang, t } from "@/lib/i18n";
import { Breadcrumb } from "@/components/shop/Listing";

export const metadata: Metadata = { title: "Questions fréquentes" };

export default async function FaqPage() {
  await getLang();
  const store = await getStore();
  const faq = (store.home.faq ?? []).filter((x) => x.q && x.a);
  if (!faq.length) notFound();
  const ld = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })),
  };
  return (
    <div className="container-x pt-5 md:pt-7">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <Breadcrumb items={[{ label: t("Questions fréquentes") }]} />
      <h1 className="text-[28px] font-bold tracking-[-0.01em] md:text-[40px]">{t("Questions fréquentes")}</h1>
      <ul className="mt-7 max-w-3xl space-y-3">
        {faq.map((x, i) => (
          <li key={i}>
            <details className="group rounded-card bg-white shadow-soft open:shadow-pop">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 text-[15.5px] font-semibold md:text-[17px]">
                {x.q}
                <ChevronDown className="size-5 shrink-0 text-muted transition group-open:rotate-180" />
              </summary>
              <div className="space-y-2 px-5 pb-5 text-[15px] leading-relaxed text-ink/80">
                {x.a.split(/\n+/).map((p, n) => (
                  <p key={n}>{p}</p>
                ))}
              </div>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
