import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import { argb, paletteNames, rawString, renderTokens, renderWeb, resolveColor } from "./blood.mjs";

const root = new URL("../", import.meta.url);
const source = () => JSON.parse(readFileSync(new URL("tokens.json", root), "utf8"));

test("une couleur CSS devient 0xAARRGGBB", () => {
  assert.equal(argb("#0b0b0b"), 0xff0b0b0b);
  assert.equal(argb("#ffffff1f"), 0x1fffffff);
  assert.equal(argb("rgba(11, 11, 11, 0.5)"), 0x800b0b0b);
  assert.equal(argb("rgb(1, 2, 3)"), 0xff010203);
});

test("une couleur illisible arrête la génération", () => {
  for (const value of ["red", "#fff", "rgba(300, 0, 0, 1)", "rgba(0, 0, 0, 2)"]) assert.throws(() => argb(value), /couleur illisible/);
});

test("un alias est suivi jusqu'à sa valeur, dans le bon thème", () => {
  const { tokens } = source().color;
  assert.equal(resolveColor(tokens, "button-primary-bg", "light"), "#0b0b0b");
  assert.equal(resolveColor(tokens, "button-primary-bg", "dark"), "#f3f3f3");
});

test("un alias inconnu, en boucle ou sans thème arrête la génération", () => {
  const list = [
    { name: "a", value: "{b}" },
    { name: "b", value: "{a}" },
    { name: "c", value: "{absent}" },
    { name: "d", value: { light: "#000000" } },
  ];
  assert.throws(() => resolveColor(list, "a", "light"), /alias en boucle/);
  assert.throws(() => resolveColor(list, "c", "light"), /jeton inconnu : absent/);
  assert.throws(() => resolveColor(list, "d", "dark"), /pas de valeur pour le thème dark/);
});

test("deux jetons qui donnent le même nom en Blood arrêtent la génération", () => {
  const tokens = source();
  tokens.color.tokens.push({ name: "button_primary-bg", value: { light: "#000000", dark: "#000000" } });
  assert.throws(() => renderTokens(tokens), /même nom en Blood : button_primary_bg/);
});

test("la palette laisse de côté les primitives", () => {
  const names = paletteNames(source().color.tokens);
  assert.ok(names.includes("desktop-chrome"));
  assert.ok(!names.includes("gray-500"));
});

test("les bordures des encarts restent la couleur du texte d'état à 28 %", () => {
  const { tokens } = source().color;
  for (const [border, text] of [["warning-border", "warning"], ["destructive-border", "destructive"]]) {
    for (const theme of ["light", "dark"]) {
      const expected = (argb(resolveColor(tokens, text, theme)) & 0xffffff) + 0x47000000;
      assert.equal(argb(resolveColor(tokens, border, theme)), expected);
    }
  }
});

test("une chaîne brute ne se ferme pas dans son texte", () => {
  assert.equal(rawString("a"), 'r##"a"##');
  assert.equal(rawString('a"##b'), 'r###"a"##b"###');
});

test("la feuille refuse un tokens.css sans l'adresse attendue de la police", () => {
  assert.throws(() => renderWeb({ tokensCss: "", bundleCss: "", font: Buffer.alloc(0), licence: "" }), /une seule fois/);
});

test("les fichiers générés sont à jour", () => {
  execFileSync(process.execPath, [new URL("build-tokens.mjs", import.meta.url).pathname, "--check"]);
});
