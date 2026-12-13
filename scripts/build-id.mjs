// Après « opennextjs-cloudflare build » : expose l'identifiant de compilation Next.js au point d'entrée (cf-worker.ts).
// La mémoire des pages en dépend : une page gardée d'une ancienne compilation pointerait vers des fichiers supprimés.
import fs from "node:fs";
const id = fs.readFileSync(".open-next/assets/BUILD_ID", "utf8").trim();
fs.writeFileSync(".open-next/build-id.js", `export default ${JSON.stringify(id)};\n`);
console.log("build-id", id);
