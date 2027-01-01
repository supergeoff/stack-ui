// Lecture des variables d'une maquette Bleed, sans accès au disque.
import { argb, resolveColor } from "./blood.mjs";

const COLORS = ["Primitives", "Sémantique", "Composants"];

// Une valeur de Bleed en 0xAARRGGBB, après avoir suivi ses alias `{Collection.nom}`.
function bleedColor(design, value, mode, seen = []) {
  if (typeof value !== "string") return argb(value.hex) % 0x1000000 + Math.round((value.alpha ?? 1) * 255) * 0x1000000;
  const alias = value.match(/^\{([^.]+)\.(.+)\}$/);
  if (!alias || seen.includes(value)) return null;
  const target = design[alias[1]]?.[alias[2]];
  return target ? bleedColor(design, modeValue(target, mode), mode, [...seen, value]) : null;
}

// Une collection sans thème n'a qu'un mode, dont la valeur vaut partout.
const modeValue = (variable, mode) => variable.$extensions?.["dev.bleed.modes"]?.[mode] ?? variable.$value;

const show = (value) => (value === null ? "valeur illisible" : `#${value.toString(16).padStart(8, "0")}`);

// Les écarts entre tokens.json et les variables d'une maquette, une phrase chacun.
export function compareBleed(source, design) {
  const gaps = [];
  for (const { name } of source.color.tokens) {
    const variable = COLORS.map((c) => design[c]?.[name]).find(Boolean);
    if (!variable) {
      gaps.push(`${name} : la variable manque.`);
      continue;
    }
    for (const [theme, mode] of [["light", "Clair"], ["dark", "Sombre"]]) {
      const wanted = argb(resolveColor(source.color.tokens, name, theme));
      const found = bleedColor(design, modeValue(variable, mode), mode);
      if (found !== wanted) gaps.push(`${name} (${mode.toLowerCase()}) : ${show(found)} au lieu de ${show(wanted)}.`);
    }
  }
  for (const measure of source.density.measures) {
    const variable = design["Densité"]?.[measure.name];
    if (!variable) {
      gaps.push(`${measure.name} : la mesure manque.`);
      continue;
    }
    for (const [density, mode] of [["compact", "Bureau"], ["touch", "Tactile"]]) {
      const found = modeValue(variable, mode);
      if (found !== measure[density]) gaps.push(`${measure.name} (${mode.toLowerCase()}) : ${found} au lieu de ${measure[density]}.`);
    }
  }
  return gaps;
}
