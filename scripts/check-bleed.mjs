// Compare les variables d'une maquette Bleed à tokens.json.
//   bleed --file maquette.bleed unpack --out dossier
//   node scripts/check-bleed.mjs dossier/tokens.json
import { readFileSync } from "node:fs";
import { compareBleed } from "./bleed.mjs";

const file = process.argv[2];
if (!file) {
  console.error("Usage : node scripts/check-bleed.mjs <tokens.json d'une maquette décompressée>");
  process.exit(2);
}
const source = JSON.parse(readFileSync(new URL("../tokens.json", import.meta.url), "utf8"));
const gaps = compareBleed(source, JSON.parse(readFileSync(file, "utf8")));
for (const gap of gaps) console.error(gap);
console.log(gaps.length === 0 ? "Les variables suivent tokens.json." : `${gaps.length} écart(s).`);
process.exit(gaps.length === 0 ? 0 : 1);
