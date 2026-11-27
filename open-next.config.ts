import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Pas de cache persistant pour l'instant : chaque page relit la base (réglages et catalogue toujours à jour).
export default defineCloudflareConfig();
