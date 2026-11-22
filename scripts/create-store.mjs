#!/usr/bin/env node
/**
 * Crée une NOUVELLE BOUTIQUE indépendante à partir du modèle maître.
 *
 *   npm run store:create -- --slug=ma-boutique --name="Ma Boutique" [options]
 *
 * Options
 *   --short="Nom court"      nom utilisé dans les phrases (défaut : premier mot du nom)
 *   --tagline="Slogan"
 *   --theme=bleu|rouge|orange|vert|noir|classique palette de départ
 *   --accent=#RRGGBB         couleur principale personnalisée
 *   --admin=email@domaine    e-mail de l'administrateur (défaut : admin@<slug>.ma)
 *   --domain=boutique.ma     nom de domaine (défaut : <slug>.vercel.app)
 *   --out=../boutiques       dossier parent (défaut : ../boutiques)
 *   --empty-catalog          démarre sans produits (sinon : catalogue de démonstration)
 *   --demo                   garde le mode démonstration (commandes fictives)
 *
 * Chaque boutique obtient son dossier, son dépôt Git, ses secrets (.env.local),
 * sa base de données et son déploiement. Rien n'est partagé entre deux clients.
 */
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const m = /^--([^=]+)(?:=(.*))?$/.exec(a);
    return m ? [m[1], m[2] ?? true] : [a, true];
  }),
);
const fail = (msg) => {
  console.error(`✗ ${msg}\n  Exemple : npm run store:create -- --slug=ma-boutique --name="Ma Boutique" --theme=rouge`);
  process.exit(1);
};

const THEMES = {
  classique: { accent: "#1F5FD6", dark: "#0F1A2E", highlight: "#F4B32E" },
  bleu: { accent: "#1F5BFF", dark: "#0E1726", highlight: "#FFC93C" },
  rouge: { accent: "#D92B2B", dark: "#1B1B1D", highlight: "#FFC93C" },
  orange: { accent: "#EA6A12", dark: "#1F1C1A", highlight: "#FFD23F" },
  vert: { accent: "#0E8F5F", dark: "#14201B", highlight: "#F4B32E" },
  noir: { accent: "#111827", dark: "#111827", highlight: "#F4B32E" },
};

const slug = String(args.slug ?? "");
const name = String(args.name ?? "");
if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) fail("--slug est obligatoire (minuscules, chiffres et tirets).");
if (name.length < 2) fail("--name est obligatoire.");
const theme = { ...(THEMES[args.theme ?? "bleu"] ?? fail(`Thème inconnu. Choix : ${Object.keys(THEMES).join(", ")}`)) };
if (args.accent) {
  if (!/^#[0-9a-fA-F]{6}$/.test(args.accent)) fail("--accent doit être au format #RRGGBB.");
  theme.accent = args.accent.toUpperCase();
}
const target = path.resolve(ROOT, String(args.out ?? "../boutiques"), slug);
if (fs.existsSync(target)) fail(`Le dossier existe déjà : ${target}`);
const empty = !!args["empty-catalog"];
const domain = String(args.domain ?? `${slug}.vercel.app`);
const adminEmail = String(args.admin ?? `admin@${slug}.ma`).toLowerCase();

/* 1. Copie des fichiers suivis par Git (jamais node_modules, .env, bases, builds) */
const tracked = execFileSync("git", ["ls-files", "-z"], { cwd: ROOT, maxBuffer: 64 * 1024 * 1024 }).toString().split("\0").filter(Boolean);
const skip = (f) => f.startsWith("docs/captures/") || f === "config/store.overrides.json" || (empty && (f.startsWith("public/catalog/") || f.startsWith("catalog/data/")));
let copied = 0;
for (const f of tracked) {
  if (skip(f)) continue;
  const dest = path.join(target, f);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(path.join(ROOT, f), dest);
  copied++;
}

/* 2. Identité de la boutique */
const overrides = {
  demoMode: !!args.demo,
  domain,
  defaults: {
    identity: { name, shortName: String(args.short ?? name.split(/\s+/)[0]), tagline: String(args.tagline ?? "High-tech, téléphonie et accessoires"), logoLight: "/brand/logo-placeholder.svg", logoDark: "/brand/logo-placeholder-white.svg" },
    theme,
    contact: { phone: "", whatsapp: "", email: "", address: "", mapsUrl: "", mapsQuery: "" },
    seo: { title: `${name} — ${args.tagline ?? "High-tech, téléphonie et accessoires"}`, description: `${name} : prix en dirhams, paiement à la livraison partout au Maroc.` },
    ...(empty ? { home: { heroSlides: [], promoTiles: [] } } : {}),
  },
};
fs.writeFileSync(path.join(target, "config/store.overrides.json"), JSON.stringify(overrides, null, 2) + "\n");
if (empty) {
  fs.mkdirSync(path.join(target, "catalog/data"), { recursive: true });
  for (const f of ["products", "categories", "brands"]) fs.writeFileSync(path.join(target, `catalog/data/${f}.json`), "[]\n");
}
const pkgPath = path.join(target, "package.json");
const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
pkg.name = slug;
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n");

/* 3. Secrets propres à cette boutique (jamais commités : .env* est ignoré par Git) */
const adminPassword = randomBytes(12).toString("base64url");
fs.writeFileSync(
  path.join(target, ".env.local"),
  [
    `# Secrets de la boutique « ${name} » — ne jamais partager ni commiter ce fichier`,
    `SESSION_SECRET=${randomBytes(48).toString("base64url")}`,
    `ADMIN_EMAIL=${adminEmail}`,
    `ADMIN_PASSWORD=${adminPassword}`,
    `STORE_DOMAIN=${domain}`,
    `# Base de production (une base par boutique). Vide = base locale dans ./.data`,
    `# DATABASE_URL=postgres://...`,
    "",
  ].join("\n"),
  { mode: 0o600 },
);

/* 4. Dépôt Git indépendant */
try {
  const git = (...a) => execFileSync("git", a, { cwd: target, stdio: "ignore" });
  git("init", "-b", "main");
  git("add", "-A");
  git("-c", "user.name=Master Template", "-c", "user.email=template@localhost", "commit", "-m", `Création de la boutique ${name}`);
} catch {
  console.warn("! Dépôt Git non initialisé (git indisponible).");
}

console.log(`
✓ Boutique créée : ${target}
  ${copied} fichiers copiés · catalogue ${empty ? "vide" : "de démonstration"} · mode démo ${args.demo ? "activé" : "désactivé"}

  Administrateur (à transmettre au commerçant, affiché une seule fois ; aussi dans .env.local)
    E-mail        ${adminEmail}
    Mot de passe  ${adminPassword}

  Étapes suivantes
    cd ${path.relative(process.cwd(), target) || "."}
    npm install
    npm run dev                 → http://localhost:3000  (back-office : /admin)
    Logo, couleurs, coordonnées, livraison : back-office → Paramètres
    Mise en ligne : voir docs/GUIDE.md (« Mettre en ligne »)
`);
