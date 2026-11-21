import Link from "next/link";
import { STATUS_LABELS, type OrderStatus } from "@/lib/order-status";

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold tracking-[-0.02em] md:text-[28px]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-card bg-white ring-1 ring-line ${className}`}>{children}</div>;
}

const STATUS_STYLE: Record<OrderStatus, string> = {
  nouvelle: "bg-amber-100 text-amber-900",
  confirmee: "bg-blue-100 text-blue-900",
  expediee: "bg-violet-100 text-violet-900",
  livree: "bg-emerald-100 text-emerald-900",
  annulee: "bg-zinc-200 text-zinc-700",
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[11.5px] font-bold ${STATUS_STYLE[status]}`}>{STATUS_LABELS[status]}</span>;
}

export function DemoTag() {
  return <span className="rounded bg-highlight px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-on-highlight">Fictive</span>;
}

export function ButtonLink({ href, children, variant = "primary" }: { href: string; children: React.ReactNode; variant?: "primary" | "ghost" }) {
  return (
    <Link href={href} className={`inline-flex h-10 items-center gap-2 rounded-btn px-4 text-[13.5px] font-semibold transition ${variant === "primary" ? "bg-ink text-white hover:bg-accent" : "bg-white ring-1 ring-line hover:ring-ink/40"}`}>
      {children}
    </Link>
  );
}

export function Flash({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mb-5 animate-fade-up rounded-btn bg-emerald-50 px-4 py-3 text-sm font-semibold text-success" role="status">
      {message}
    </p>
  );
}
