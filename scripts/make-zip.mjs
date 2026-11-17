#!/usr/bin/env node
/** Crée le ZIP de livraison du code (fichiers suivis par Git uniquement : ni secrets, ni node_modules, ni base). */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const name = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).name;
const dirty = execFileSync("git", ["status", "--porcelain"], { cwd: root }).toString().trim();
if (dirty) console.warn("! Des modifications ne sont pas commitées : elles ne seront pas dans le ZIP.");
fs.mkdirSync(path.join(root, "dist"), { recursive: true });
const out = path.join(root, "dist", `${name}-${new Date().toISOString().slice(0, 10)}.zip`);
execFileSync("git", ["archive", "--format=zip", `--prefix=${name}/`, "-o", out, "HEAD"], { cwd: root });
console.log(`✓ ${path.relative(root, out)} (${(fs.statSync(out).size / 1e6).toFixed(1)} Mo)`);
