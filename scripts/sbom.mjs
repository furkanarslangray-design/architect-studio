#!/usr/bin/env node
/** Build a CycloneDX 1.5 JSON SBOM from pnpm-lock.yaml (no extra dependencies). */
import { readFileSync, writeFileSync } from "node:fs";
import { parseAllDocuments } from "yaml";

const docs = parseAllDocuments(readFileSync("pnpm-lock.yaml", "utf8")).map((doc) => doc.toJS() ?? {});
const lock = Object.assign({}, ...docs, { packages: Object.assign({}, ...docs.map((doc) => doc.packages ?? {})) });
const pkg = JSON.parse(readFileSync("package.json", "utf8"));
const seen = new Map();
for (const key of Object.keys(lock.packages ?? {})) {
  const clean = key.replace(/^\//, "");
  const at = clean.lastIndexOf("@");
  if (at <= 0) continue;
  const name = clean.slice(0, at);
  const version = clean.slice(at + 1).split("(")[0];
  if (!name || !version) continue;
  const purl = `pkg:npm/${name.replace("@", "%40")}@${version}`;
  if (!seen.has(purl)) seen.set(purl, { type: "library", name, version, purl, "bom-ref": purl });
}
const components = [...seen.values()].sort((a, b) => a.purl.localeCompare(b.purl));
const bom = {
  bomFormat: "CycloneDX",
  specVersion: "1.5",
  version: 1,
  metadata: {
    timestamp: new Date().toISOString(),
    tools: [{ vendor: "architect-studio", name: "scripts/sbom.mjs", version: "1.0.0" }],
    component: { type: "application", name: pkg.name, version: pkg.version, "bom-ref": `${pkg.name}@${pkg.version}` },
  },
  components,
};
writeFileSync("sbom.cdx.json", `${JSON.stringify(bom, null, 2)}\n`);
console.log(`sbom: ${components.length} components -> sbom.cdx.json`);
