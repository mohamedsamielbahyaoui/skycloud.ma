import { NextResponse, type NextRequest } from "next/server";
import { readSession, SESSION_COOKIE } from "@/lib/session-token";

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  // Une seule adresse pour Google : www.exemple.ma → exemple.ma, et http → https (même page, mêmes paramètres).
  const host = (req.headers.get("host") ?? "").toLowerCase();
  const local = host.startsWith("localhost") || host.startsWith("127.0.0.1");
  const insecure = !local && (req.headers.get("cf-visitor") ?? "").includes('"http"');
  if (host.startsWith("www.") || insecure) {
    return NextResponse.redirect(`https://${host.replace(/^www\./, "")}${pathname}${search}`, 301);
  }

  if (!pathname.startsWith("/admin")) return NextResponse.next();

  // Première barrière du back-office : sans session valide, retour à la page de connexion.
  if (pathname === "/admin/login" || pathname.startsWith("/admin/activation/")) return NextResponse.next();
  const session = await readSession(req.cookies.get(SESSION_COOKIE)?.value);
  if (session) return NextResponse.next();
  return NextResponse.redirect(new URL("/admin/login", req.url));
}

// Toutes les pages, sauf les fichiers statiques de Next.
export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
