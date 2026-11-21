"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

/** En-tête collant : se compacte et prend une ombre dès qu'on défile. */
export function HeaderShell({ children }: { children: React.ReactNode }) {
  const [scrolled, setScrolled] = useState(false);
  // Panier et commande : en-tête allégé sur mobile pour laisser la place au formulaire
  const pathname = usePathname();
  const compact = pathname === "/panier" || pathname.startsWith("/commande");
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header data-scrolled={scrolled} data-compact={compact} className={`group/header sticky top-0 z-40 bg-white transition-shadow duration-300 ${scrolled ? "shadow-[0_6px_24px_-12px_rgb(20_25_26/0.25)]" : ""}`}>
      {children}
    </header>
  );
}

/** Messages qui défilent un par un dans le bandeau supérieur. */
export function Ticker({ messages }: { messages: string[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (messages.length < 2) return;
    const t = setInterval(() => setI((x) => (x + 1) % messages.length), 4200);
    return () => clearInterval(t);
  }, [messages.length]);
  if (!messages.length) return null;
  return (
    <p className="relative h-5 min-w-0 flex-1 overflow-hidden text-[12.5px] font-medium" aria-live="off">
      {messages.map((m, n) => (
        <span
          key={m}
          className={`absolute inset-0 truncate transition-all duration-500 ease-out ${n === i ? "translate-y-0 opacity-100" : n === (i - 1 + messages.length) % messages.length ? "-translate-y-full opacity-0" : "translate-y-full opacity-0"}`}
        >
          {m}
        </span>
      ))}
    </p>
  );
}
