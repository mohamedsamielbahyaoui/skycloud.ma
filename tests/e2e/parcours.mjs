/**
 * Test de bout en bout dans un vrai navigateur (Playwright).
 *   1. démarrer l'application : npm run build && npm start
 *   2. npm run test:e2e
 * Variables : E2E_URL (défaut http://localhost:3000), ADMIN_EMAIL, ADMIN_PASSWORD.
 */
import fs from "node:fs";
import { createRequire } from "node:module";

// Playwright : installé globalement ou via « npm i -D playwright »
const { chromium, devices } = createRequire(import.meta.url)("playwright");

for (const line of fs.existsSync(".env.local") ? fs.readFileSync(".env.local", "utf8").split("\n") : []) {
  const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
  if (m && !(m[1] in process.env)) process.env[m[1]] = m[2];
}
const BASE = process.env.E2E_URL || "http://localhost:3000";
const SHOTS = process.env.E2E_SHOTS;
let failures = 0;
const check = (ok, label) => {
  console.log(`${ok ? "✓" : "✗"} ${label}`);
  if (!ok) failures++;
};
const shot = async (page, name, full = false) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: full });

const browser = await chromium.launch();
const errors = [];

/* ───────── Parcours d'achat (mobile) ───────── */
{
  const ctx = await browser.newContext({ ...devices["iPhone 13"] });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`${e.message.slice(0, 120)} (${page.url()})`));
  await page.goto(BASE, { waitUntil: "load" });
  check((await page.title()).length > 5, "accueil chargé");
  await shot(page, "m-accueil");

  // Recherche
  await page.fill('input[type="search"] >> visible=true', "jbl");
  await page.waitForSelector('[role="option"]');
  check((await page.locator('[role="option"]').count()) >= 1, "la recherche propose des suggestions");
  await shot(page, "m-recherche");
  await page.locator('[role="option"] a').first().click();
  await page.waitForURL("**/produit/**");
  check(await page.locator("h1").innerText().then((t) => /JBL/i.test(t)), "fiche produit ouverte depuis la recherche");
  await page.waitForTimeout(500);
  await shot(page, "m-produit");

  // Ajout au panier
  await page.locator('button:has-text("Ajouter au panier") >> visible=true').first().click();
  await page.waitForSelector('[role="dialog"][aria-label="Panier"] >> text=JBL');
  await page.waitForTimeout(600);
  await shot(page, "m-panier-tiroir");
  await page.locator('[aria-label="Panier"] [aria-label="Augmenter la quantité"]').click();
  await page.locator('[aria-label="Panier"] >> text=Commander').click();
  await page.waitForURL("**/commande");
  await page.waitForSelector("text=Votre commande");
  await page.locator("form").getByText("958").first().waitFor({ state: "attached" });
  check(true, "sous-total recalculé : 2 × 479 = 958 DH");

  // Validation du formulaire
  await page.click('button:has-text("Confirmer ma commande")');
  await page.waitForSelector("text=Indiquez votre nom complet");
  check(true, "le serveur refuse un formulaire vide");
  await page.fill("#name", "Client Démo");
  await page.fill("#phone", "123");
  await page.fill("#city", "Rabat");
  await page.fill("#address", "12 avenue de la Démo, Agdal");
  await page.locator("input[name=zone]").first().check();
  await page.click('button:has-text("Confirmer ma commande")');
  await page.waitForSelector("text=Numéro de téléphone marocain invalide");
  check(true, "téléphone invalide refusé");
  await page.fill("#phone", "06 12 34 56 78");
  await page.check('input[name="cgv"]');
  // Frais de la 1re zone : ceux de la boutique (config/store.overrides.json), sinon ceux du modèle (30 DH)
  const fee = JSON.parse(fs.readFileSync("config/store.overrides.json", "utf8")).defaults?.commerce?.shippingZones?.[0]?.fee ?? 30;
  check(await page.locator(`text=${958 + fee}`).first().isVisible(), `total avec livraison : 958 + ${fee} = ${958 + fee} DH`);
  await shot(page, "m-commande", true);
  await page.click('button:has-text("Confirmer ma commande")');
  await page.waitForURL("**/commande/confirmation/**", { timeout: 30000 });
  await page.waitForSelector("text=votre commande est enregistrée");
  const demo = await page.locator("text=Commande fictive").isVisible();
  check(demo || (await page.locator("text=Et maintenant").isVisible()), demo ? "commande clairement marquée fictive (démo)" : "confirmation affichée avec les étapes suivantes");
  check(/C\d{4}-\d{5}/.test(await page.locator("main").innerText()), "numéro de commande attribué");
  await page.waitForTimeout(1200);
  await shot(page, "m-confirmation", true);
  await page.goto(`${BASE}/panier`);
  await page.waitForSelector("text=Votre panier est vide");
  check(true, "panier vidé après la commande");
  await ctx.close();
}

/* ───────── Catalogue et filtres (ordinateur) ───────── */
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`${e.message.slice(0, 120)} (${page.url()})`));
  await page.goto(`${BASE}/categorie/chargeurs`, { waitUntil: "load" });
  const before = await page.locator("article").count();
  await page.getByRole("complementary", { name: "Filtres" }).getByText("ANKER").click();
  await page.waitForURL("**marque=anker**");
  await page.waitForFunction((n) => document.querySelectorAll("article").length < n, before);
  check((await page.locator("article").count()) < before, "le filtre marque réduit la liste");
  await page.selectOption("select", "prix-asc");
  await page.waitForURL("**tri=prix-asc**");
  await page.waitForTimeout(600);
  await shot(page, "d-filtres");
  check(page.url().includes("marque=anker") && page.url().includes("tri=prix-asc"), "filtres et tri conservés dans l'adresse");

  /* ───────── Back-office ───────── */
  const res = await page.goto(`${BASE}/admin/commandes`);
  check(page.url().endsWith("/admin/login"), "back-office inaccessible sans connexion");
  void res;
  await page.fill("#email", process.env.ADMIN_EMAIL);
  await page.fill("#password", "mauvais-mot-de-passe");
  await page.click('button:has-text("Se connecter")');
  await page.waitForSelector("text=E-mail ou mot de passe incorrect");
  check(true, "mot de passe incorrect refusé");
  await page.fill("#password", process.env.ADMIN_PASSWORD);
  await page.click('button:has-text("Se connecter")');
  await page.waitForURL("**/admin");
  await page.waitForSelector("text=Tableau de bord");
  check(true, "connexion administrateur réussie");
  await shot(page, "a-tableau-de-bord");

  // Commande : statut puis annulation (remise en stock)
  await page.goto(`${BASE}/admin/commandes`);
  await shot(page, "a-commandes");
  await page.locator("tbody tr a").first().click();
  await page.waitForSelector("text=Statut de la commande");
  await page.click('button:has-text("Confirmée")');
  await page.waitForSelector("h1 >> text=Confirmée");
  check(true, "statut passé à « Confirmée »");
  await shot(page, "a-commande");

  await page.goto(`${BASE}/admin/produits?q=jbl`);
  const stockInput = page.locator('input[aria-label="Quantité en stock"]').first();
  const stockAfterOrder = Number(await stockInput.inputValue());
  await page.goto(`${BASE}/admin/commandes`);
  await page.locator("tbody tr a").first().click();
  page.once("dialog", (d) => d.accept());
  await page.click('button:has-text("Annulée")');
  await page.waitForSelector("h1 >> text=Annulée");
  await page.goto(`${BASE}/admin/produits?q=jbl`);
  check(Number(await page.locator('input[aria-label="Quantité en stock"]').first().inputValue()) === stockAfterOrder + 2, "annulation : les 2 articles sont remis en stock");

  // Prix modifié dans la liste → visible dans la boutique
  const price = page.locator('input[aria-label="Prix en dirhams"]:visible').first();
  await price.fill("469");
  await price.blur();
  await page.waitForTimeout(1200);
  await shot(page, "a-produits");
  await page.goto(`${BASE}/produit/jbl-tune-520bt`);
  check(await page.locator("text=469").first().isVisible(), "nouveau prix visible immédiatement dans la boutique");
  await page.goto(`${BASE}/admin/produits?q=jbl`);
  await page.locator('input[aria-label="Prix en dirhams"]:visible').first().fill("479");
  await page.locator('input[aria-label="Prix en dirhams"]:visible').first().blur();
  await page.waitForTimeout(900);

  // Fiche produit du back-office
  await page.locator("tbody tr a").first().click();
  await page.waitForSelector('[role="tab"]:has-text("Prix & stock")');
  check(true, "fiche produit à onglets");
  await page.click('[role="tab"]:has-text("Google")');
  check(await page.getByText("Aperçu dans Google").isVisible(), "aperçu Google affiché");
  const ficheHref = await page.locator('a:has-text("Voir la fiche")').getAttribute("href");
  const editUrl = page.url();
  await page.click('[role="tab"]:has-text("Général")');
  await shot(page, "a-produit", true);
  const warrantyBefore = await page.inputValue("#warranty");
  await page.fill("#warranty", "6 mois");
  await page.click('button[type="submit"]:has-text("Enregistrer")');
  await page.waitForURL("**/admin/produits?ok=enregistre");
  await page.goto(`${BASE}${ficheHref}`);
  check(await page.getByText("6 mois").first().isVisible(), "garantie saisie visible sur la fiche produit");
  await page.goto(editUrl);
  await page.waitForSelector("#warranty");
  await page.fill("#warranty", warrantyBefore);
  await page.click('button[type="submit"]:has-text("Enregistrer")');
  await page.waitForURL("**/admin/produits?ok=enregistre");

  // Paramètres : changement de nom puis retour
  await page.goto(`${BASE}/admin/parametres`);
  await page.waitForSelector("text=Identité du magasin");
  await shot(page, "a-parametres", true);
  const original = await page.inputValue("#s-short");
  await page.fill("#s-short", "TESTBOUTIQUE");
  await page.click('button:has-text("Enregistrer les paramètres")');
  await page.waitForSelector("text=Paramètres enregistrés");
  await page.goto(BASE);
  check((await page.content()).includes("TESTBOUTIQUE"), "paramètre modifié visible dans la boutique");
  await page.goto(`${BASE}/admin/parametres`);
  await page.fill("#s-short", original);
  await page.click('button:has-text("Enregistrer les paramètres")');
  await page.waitForSelector("text=Paramètres enregistrés");

  await page.goto(`${BASE}/admin/categories`);
  await page.waitForSelector("text=Filtres de la catégorie");
  await shot(page, "a-rayons");

  // Déconnexion
  await page.click('button:has-text("Déconnexion") >> visible=true');
  await page.waitForURL("**/admin/login");
  await page.goto(`${BASE}/admin`);
  check(page.url().endsWith("/admin/login"), "déconnexion effective");
  await ctx.close();
}

await browser.close();
check(errors.length === 0, `aucune erreur JavaScript dans le navigateur${errors.length ? " : " + errors.join(" | ") : ""}`);
console.log(failures ? `\n${failures} échec(s)` : "\nTous les contrôles sont passés.");
process.exit(failures ? 1 : 0);
