#!/usr/bin/env node
// Compile tokens.json en tokens.css et en paquets Blood, sans dépendance : `node scripts/build-tokens.mjs`.
// Avec `--check`, n'écrit rien et sort en erreur si un fichier généré n'est pas à jour.
// Même mise en page que celle de la page Design System, plus un bloc qui suit le réglage du système
// quand <html> n'a pas d'attribut data-theme (le thème « Système », sans JavaScript).
import { readFileSync, writeFileSync } from "node:fs";
import { renderTokens, renderWeb } from "./blood.mjs";

const root = new URL("../", import.meta.url);
const tokens = JSON.parse(readFileSync(new URL("tokens.json", root), "utf8"));
const [first, ...others] = tokens.color.themes.map((t) => t.id);

// Un alias "{autre-jeton}" devient var(--autre-jeton) ; le reste est écrit tel quel.
const resolve = (v) => v.replace(/^\{(.+)\}$/, "var(--$1)");
const pick = (value, theme) => resolve(typeof value === "string" ? value : value[theme] ?? value[first]);
const decl = (list, theme, indent = "  ") => list.map((t) => `${indent}--${t.name}: ${pick(t.value, theme)};`);
// Un jeton dont la valeur est une chaîne brute (une primitive) ne change pas d'un thème à l'autre :
// il n'est déclaré qu'une fois, dans le premier bloc. Les alias et les valeurs par thème sont redéclarés
// dans chaque bloc, pour qu'un sous-arbre avec son propre data-theme se résolve bien.
const themed = (list) => list.filter((t) => typeof t.value !== "string" || t.value.startsWith("{"));
const shadows = tokens.shadow?.tokens ?? [];

const out = [`/* ${tokens.name} - generated from tokens.json */`];

out.push(`:root, [data-theme="${first}"] {`, `  color-scheme: ${first};`, ...decl(tokens.color.tokens, first), ...decl(shadows, first), "}");

for (const theme of others) {
  out.push(`[data-theme="${theme}"] {`, `  color-scheme: ${theme};`, ...decl(themed(tokens.color.tokens), theme), ...decl(shadows, theme), "}");
}

// Réglage du système : appliqué seulement si aucun thème n'est forcé sur <html>.
if (others.includes("dark")) {
  out.push(
    "@media (prefers-color-scheme: dark) {",
    "  :root:not([data-theme]) {",
    "    color-scheme: dark;",
    ...decl(themed(tokens.color.tokens), "dark", "    "),
    ...decl(shadows, "dark", "    "),
    "  }",
    "}",
  );
}

const plain = Object.entries(tokens)
  .filter(([key, family]) => !["name", "version", "color", "type", "shadow"].includes(key) && family?.tokens)
  .flatMap(([, family]) => family.tokens);
const families = Object.entries(tokens.type.families).map(([key, stack]) => `  --font-${key}: ${stack};`);
out.push(":root {", ...plain.map((t) => `  --${t.name}: ${t.value};`), ...families, "}");

// Polices embarquées : l'URL est relative à tokens.css, donc fonts/ se copie à côté de lui.
for (const font of tokens.type.fonts ?? []) {
  const format = font.file.endsWith(".woff2") ? "woff2" : font.file.endsWith(".woff") ? "woff" : "truetype";
  out.push(
    "@font-face {",
    `  font-family: "${font.family}";`,
    `  src: url("${font.file}") format("${format}");`,
    `  font-weight: ${font.weight};`,
    `  font-style: ${font.style ?? "normal"};`,
    "  font-display: swap;",
    "}",
  );
}

for (const group of tokens.type.groups) {
  for (const style of group.styles) {
    const family = style.family ?? group.family;
    const props = [
      `font-family: var(--font-${family})`,
      `font-size: ${style.fontSize}`,
      `line-height: ${style.lineHeight}`,
      `font-weight: ${style.fontWeight}`,
    ];
    if (style.letterSpacing) props.push(`letter-spacing: ${style.letterSpacing}`);
    out.push(`.${style.name} { ${props.join("; ")}; }`);
  }
}

const read = (path) => readFileSync(new URL(path, root), "utf8");
const tokensCss = out.join("\n") + "\n";
const files = {
  "tokens.css": tokensCss,
  "blood/stack_ui/tokens.blood": renderTokens(tokens),
  "blood/stack_ui_web/sheet.blood": renderWeb({
    tokensCss,
    bundleCss: read("components/bundle.css"),
    font: readFileSync(new URL("fonts/Figtree-Variable.ttf", root)),
    licence: read("fonts/OFL.txt"),
  }),
};

if (process.argv.includes("--check")) {
  const late = Object.entries(files).filter(([path, text]) => read(path) !== text).map(([path]) => path);
  if (late.length > 0) {
    console.error(`À régénérer avec \`node scripts/build-tokens.mjs\` : ${late.join(", ")}`);
    process.exit(1);
  }
  console.log("Les fichiers générés sont à jour.");
} else {
  for (const [path, text] of Object.entries(files)) writeFileSync(new URL(path, root), text);
  console.log(`Écrits : ${Object.keys(files).join(", ")}`);
}
