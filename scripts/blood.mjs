// Rend les deux paquets Blood de Stack UI à partir des jetons. Fonctions pures : build-tokens.mjs lit et écrit les fichiers.
const HEX = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i;
const RGBA = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/;

/** Une couleur CSS en 0xAARRGGBB. */
export function argb(value) {
  const hex = HEX.exec(value);
  if (hex) return Number.parseInt((hex[2] ?? "ff") + hex[1], 16);
  const rgba = RGBA.exec(value);
  if (!rgba) throw new Error(`couleur illisible : ${value}`);
  const [r, g, b] = rgba.slice(1, 4).map(Number);
  const alpha = Number(rgba[4] ?? 1);
  if (Math.max(r, g, b) > 255 || alpha > 1) throw new Error(`couleur illisible : ${value}`);
  return ((Math.round(alpha * 255) << 24) | (r << 16) | (g << 8) | b) >>> 0;
}

/** La valeur finale d'un jeton de couleur dans un thème, une fois les alias suivis. */
export function resolveColor(tokens, name, theme, seen = []) {
  const token = tokens.find((t) => t.name === name);
  if (!token) throw new Error(`jeton inconnu : ${name}`);
  if (seen.includes(name)) throw new Error(`alias en boucle : ${[...seen, name].join(" > ")}`);
  const value = typeof token.value === "string" ? token.value : token.value[theme];
  if (value === undefined) throw new Error(`${name} n'a pas de valeur pour le thème ${theme}`);
  const alias = /^\{(.+)\}$/.exec(value);
  return alias ? resolveColor(tokens, alias[1], theme, [...seen, name]) : value;
}

/** Le nom d'un jeton en Blood. */
export const ident = (name) => name.replaceAll("-", "_");

function unique(names) {
  const seen = new Set();
  for (const name of names.map(ident)) {
    if (seen.has(name)) throw new Error(`deux jetons portent le même nom en Blood : ${name}`);
    seen.add(name);
  }
}

const float = (n) => (Number.isInteger(n) ? n.toFixed(1) : String(n));
const points = (value) => Number.parseFloat(value);
const inks = (tokens, names, theme) =>
  names.map((n) => `    ${ident(n)}: 0x${argb(resolveColor(tokens, n, theme)).toString(16).toUpperCase().padStart(8, "0")}u32,`);

/** Une primitive est une valeur brute commune aux deux thèmes : les composants n'y ont pas accès. */
export const paletteNames = (tokens) => tokens.filter((t) => typeof t.value !== "string").map((t) => t.name);

const textStyle = (name, size, weight, line, tracking) =>
  `pub const ${ident(name).toUpperCase()}: stack_ui.TextStyle = stack_ui.TextStyle { size: ${float(size)}, weight: ${weight}u16, line: ${float(line)}, tracking: ${float(tracking)} }`;

export function renderTokens(tokens) {
  const colors = tokens.color.tokens;
  const names = paletteNames(colors);
  const { measures, "compact-type": compact } = tokens.density;
  const web = tokens.type.groups.flatMap((g) => g.styles);
  unique(names);
  unique(measures.map((m) => m.name));
  unique([...web.map((s) => s.name), ...compact.map((s) => `compact-${s.name}`)]);
  const scales = ["spacing", "radius", "opacity"].flatMap((k) => tokens[k].tokens);
  return [
    "/// The values of Stack UI. Written by `node scripts/build-tokens.mjs` from tokens.json: never edit by hand.",
    "namespace stack_ui",
    "",
    "/// Every color as 0xAARRGGBB. A translucent one is composed with [over] before it is drawn.",
    "@derive(Copy, Eq)",
    "pub struct Palette {",
    ...names.map((n) => `    pub ${ident(n)}: u32`),
    "}",
    "",
    "pub const LIGHT: stack_ui.Palette = stack_ui.Palette {",
    ...inks(colors, names, "light"),
    "}",
    "",
    "pub const DARK: stack_ui.Palette = stack_ui.Palette {",
    ...inks(colors, names, "dark"),
    "}",
    "",
    "/// The measures of the components, in points.",
    "@derive(Copy, Eq)",
    "pub struct Measures {",
    ...measures.map((m) => `    pub ${ident(m.name)}: f32`),
    "}",
    "",
    ...["compact", "touch"].flatMap((d) => [
      `pub const ${d.toUpperCase()}: stack_ui.Measures = stack_ui.Measures {`,
      ...measures.map((m) => `    ${ident(m.name)}: ${float(m[d])},`),
      "}",
      "",
    ]),
    ...scales.map((t) => `pub const ${ident(t.name).toUpperCase()}: f32 = ${float(points(t.value))}`),
    ...tokens.layout.tokens
      .filter((t) => t.value.endsWith("px"))
      .map((t) => `pub const ${ident(t.name).toUpperCase()}: f32 = ${float(points(t.value))}`),
    "",
    "/// A text style. `line` is the height of a line and `tracking` the letter spacing, both in points at this size.",
    "@derive(Copy, Eq)",
    "pub struct TextStyle { pub size: f32, pub weight: u16, pub line: f32, pub tracking: f32 }",
    "",
    ...web.map((s) => {
      const size = points(s.fontSize);
      const round = (n) => Number(n.toFixed(4));
      return textStyle(s.name, size, s.fontWeight, round(size * s.lineHeight), round(size * points(s.letterSpacing ?? "0")));
    }),
    "",
    ...compact.map((s) => textStyle(`compact-${s.name}`, s.size, s.weight, s.line, s.tracking)),
    "",
  ].join("\n");
}

/** Un texte en chaîne brute de Blood, avec assez de # pour que le texte ne la ferme pas. */
export function rawString(text) {
  let marks = "##";
  while (text.includes(`"${marks}`)) marks += "#";
  return `r${marks}"${text}"${marks}`;
}

export const FONT_URL = "fonts/Figtree-Variable.ttf";

export function renderWeb({ tokensCss, bundleCss, font, licence }) {
  const cut = tokensCss.split(FONT_URL);
  if (cut.length !== 2) throw new Error(`tokens.css doit citer ${FONT_URL} une seule fois`);
  return [
    "/// The style sheet of Stack UI, its font and the licence of the font. Written by `node scripts/build-tokens.mjs`:",
    "/// never edit by hand.",
    "namespace stack_ui_web",
    "",
    `priv const TOKENS_START: str = ${rawString(cut[0])}`,
    "",
    `priv const TOKENS_END: str = ${rawString(cut[1])}`,
    "",
    "/// The components, as classes that read the variables of [tokens_css].",
    `pub const BUNDLE_CSS: str = ${rawString(bundleCss)}`,
    "",
    "/// The licence that goes with every copy of the font.",
    `pub const FONT_LICENCE: str = ${rawString(licence)}`,
    "",
    `priv const FONT_BASE64: str = "${font.toString("base64")}"`,
    "",
    "/// The variables of the two themes and the text classes. `font_url` is where the page serves [font].",
    "pub fn tokens_css(font_url: str) -> str { \"${TOKENS_START}${font_url}${TOKENS_END}\" }",
    "",
    "/// The whole sheet: the variables, then the components.",
    "pub fn sheet(font_url: str) -> str { \"${tokens_css(font_url)}\\n${BUNDLE_CSS}\" }",
    "",
    "/// The variable Figtree, as a TrueType file.",
    "pub fn font() -> Vec<u8> {",
    "    std.enc.base64_decode_vec(FONT_BASE64, .Standard) catch { std.Malformed { .. } => [] }",
    "}",
    "",
  ].join("\n");
}
