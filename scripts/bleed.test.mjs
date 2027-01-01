import assert from "node:assert/strict";
import test from "node:test";
import { compareBleed } from "./bleed.mjs";

const source = () => ({
  color: {
    tokens: [
      { name: "gray-0", value: "#ffffff" },
      { name: "gray-900", value: "#171717" },
      { name: "card", value: { light: "{gray-0}", dark: "{gray-900}" } },
      { name: "veil", value: { light: "#0000001f", dark: "#ffffff1f" } },
    ],
  },
  density: { measures: [{ name: "button-height", compact: 32, touch: 44 }] },
});
const modes = (values) => ({ $value: Object.values(values)[0], $extensions: { "dev.bleed.modes": values } });
const hex = (value, alpha = 1) => ({ hex: value, alpha });
const design = () => ({
  Primitives: { "gray-0": { $value: hex("#ffffff") }, "gray-900": { $value: hex("#171717") } },
  "Sémantique": {
    card: modes({ Clair: "{Primitives.gray-0}", Sombre: "{Primitives.gray-900}" }),
    veil: modes({ Clair: hex("#000000", 0.121569), Sombre: hex("#ffffff", 0.121569) }),
  },
  "Densité": { "button-height": modes({ Bureau: 32, Tactile: 44 }) },
});

test("une maquette à jour n'a aucun écart", () => assert.deepEqual(compareBleed(source(), design()), []));

test("un écart dit la variable, le thème et les deux valeurs", () => {
  const late = design();
  late["Sémantique"].veil.$extensions["dev.bleed.modes"].Sombre = hex("#ffffff", 0.2);
  late["Densité"]["button-height"].$extensions["dev.bleed.modes"].Tactile = 40;
  assert.deepEqual(compareBleed(source(), late), [
    "veil (sombre) : #33ffffff au lieu de #1fffffff.",
    "button-height (tactile) : 40 au lieu de 44.",
  ]);
});

test("une variable absente, un alias cassé et un alias en boucle sont signalés", () => {
  const broken = design();
  delete broken["Sémantique"].veil;
  delete broken["Densité"];
  broken["Sémantique"].card = modes({ Clair: "{Primitives.absent}", Sombre: "{Sémantique.card}" });
  assert.deepEqual(compareBleed(source(), broken), [
    "card (clair) : valeur illisible au lieu de #ffffffff.",
    "card (sombre) : valeur illisible au lieu de #ff171717.",
    "veil : la variable manque.",
    "button-height : la mesure manque.",
  ]);
});
