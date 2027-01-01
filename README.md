# Stack UI

Stack UI est un design system pour des outils web et des applications natives. Il part d'une palette neutre et lui donne la tenue de Base Web, le système d'Uber : des aplats gris plutôt que des contours, une typographie géométrique et affirmée, des rayons généreux, une élévation douce, et une seule teinte vive en dehors des états. L'interface reste monochrome et dense, mais ample et nette.

| Besoin | À utiliser |
| --- | --- |
| Une page web, servie par un programme Blood | le paquet `stack_ui_web` |
| Une page web, servie autrement | `tokens.css`, `components/bundle.css` et `fonts/` |
| Une application de bureau ou Android en Blood | le paquet `stack_ui` |
| Dessiner un écran | `stack-ui.bleed` |

## Le fichier `stack-ui.bleed`

Le design system complet est dans `stack-ui.bleed`, à ouvrir avec [Bleed](https://github.com/anomalyco/bleed). Une personne l'ouvre dans l'app, un agent le lit et y dessine par la CLI ou par MCP.

| Page | Contenu |
| --- | --- |
| 1 · Guide | mode d'emploi pour un agent, principes visuels, voix, règles mobiles |
| 2 · Fondations | couleurs, typographie, espacements, rayons, ombres et mesures, avec l'usage de chaque jeton |
| 3 · Composants | les composants avec leurs variantes et leurs états, en clair et en sombre |
| 4 · Modèles | `AppShell` et des écrans assemblés : page de clés, modale, mobile |

Une variante porte le nom de ses classes CSS (`Button / button-danger button-small`). Les notes de chaque composant donnent son balisage HTML, ses règles d'usage et ses scripts. Le thème sombre est le mode « Sombre » des collections Sémantique et Composants. Bleed ne lie pas une ombre à un thème : sur un cadre sombre, remplacer le style d'ombre par celui du même nom suivi de `-sombre`.

Un agent se branche en MCP avec la première commande, ou envoie une commande à la fois avec les suivantes :

```sh
bleed --file stack-ui.bleed mcp
bleed --file stack-ui.bleed exec component.list
bleed --file stack-ui.bleed exec node.get '{"id":"<id du composant>"}'
```

Ces commandes peuvent modifier le fichier : pour dessiner un écran, travailler sur une copie.

Sous Windows, l'application Bleed remplace Figtree par une police système tant qu'elle n'est pas installée. Ouvrir `fonts/Figtree-Variable.ttf`, cliquer sur « Installer », puis relancer Bleed.

Chaque information a une seule source. `tokens.json` fait foi pour les valeurs, `components/bundle.css` pour le CSS livré aux outils, et `stack-ui.bleed` pour le dessin et la documentation des composants. Un changement de valeur se fait dans `tokens.json`, puis se reporte dans la variable du même nom du fichier Bleed. La page « Applications » montre les composants natifs dans leurs deux densités, et la collection de variables « Densité » porte leurs mesures. `scripts/check-bleed.mjs` compare une maquette à `tokens.json` :

```sh
bleed --file stack-ui.bleed unpack --out /tmp/maquette
node scripts/check-bleed.mjs /tmp/maquette/tokens.json
```

## Les paquets Blood

Un projet importe un paquet par Git, avec une étiquette de version. `blood pkg lock` garde le commit et son empreinte dans `package.lock`.

```blood
Dep { name: "stack_ui", source: .Git { url: "https://github.com/supergeoff/stack-ui", tag: "v1.0.1", path: "blood/stack_ui" },
    allow_ffi: true, allow_callbacks: ["blood_ui_live_relayout_cb"] }
Dep { name: "stack_ui_web", source: .Git { url: "https://github.com/supergeoff/stack-ui", tag: "v1.0.1", path: "blood/stack_ui_web" } }
```

### Composants natifs : `stack_ui`

L'application prépare un `Kit` à chaque image, puis le passe à chaque composant :

```blood
let faces = stack_ui.Faces { regular: 16u8, medium: 17u8, semibold: 18u8, bold: 18u8 }
let k = stack_ui.kit(dark, .Compact, faces, |size| size)
stack_ui.button(mut v, k, "save", "Enregistrer", .Primary, .Save)
stack_ui.switch(mut v, k, "sound", "Son", sound_on, .ToggleSound)
```

- **Densité.** `.Compact` sert sous un pointeur (bouton de 32, petit bouton de 28), `.Touch` sous un doigt (44 et 36, dans une zone de 48). Les mesures viennent de la famille `density` de `tokens.json`. La densité choisit aussi les couleurs : les jetons `desktop-*` en `.Compact`, les jetons sémantiques en `.Touch`.
- **Composants.** `button`, `switch`, `segmented`, `status`, `notice`, `list_row`, `row_texts`, `divider`, `group_title` et `paragraph`.
- **Polices.** L'application enregistre Figtree elle-même et donne le numéro de chaque graisse. Une application Android passe l'échelle de police du système à la place de `|size| size`.
- **Couleurs translucides.** `ui` mélange les couleurs en lumière linéaire, ce qui éclaircit une surface translucide posée sur un fond sombre. Les composants la composent donc avec `stack_ui.over(couleur, fond)`, qui donne la couleur qu'un navigateur affiche. Le fond est `card`, sauf si `ground` en donne un autre.
- **Clavier.** Chaque composant cliquable s'atteint avec Tab, montre son anneau et répond à Entrée et Espace. Blood 0.0.28 dessine l'anneau avec sa propre couleur : le jeton `focus` ne s'y applique pas.

### Feuille de style : `stack_ui_web`

`stack_ui_web.sheet("/fonts/Figtree-Variable.ttf")` rend la feuille complète avec l'adresse où l'outil sert la police, et `stack_ui_web.font()` rend le fichier de police.

## Brancher le système

Charger `tokens.css` puis `components/bundle.css`, et poser le thème sur `<html>`.

```html
<link rel="stylesheet" href="/tokens.css">
<link rel="stylesheet" href="/components/bundle.css">
```

- **Police.** Figtree est embarquée en police variable : `fonts/Figtree-Variable.ttf` (62 Ko, licence OFL dans `fonts/OFL.txt`). `tokens.css` contient le `@font-face`, avec une URL relative `fonts/Figtree-Variable.ttf` : copier le dossier `fonts/` à côté de `tokens.css` et servir le fichier avec l'outil. Si le CSS est écrit en ligne dans un `<style>`, l'URL relative ne résout plus : la remplacer par une URL absolue (`/fonts/Figtree-Variable.ttf`) à chaque copie, ce que fait un script de synchronisation. Une page dont la politique de sécurité n'a pas de `font-src` doit l'ajouter (`font-src 'self'`). Sans la police, le rendu retombe sur la police système. `fonts.css` est une variante qui charge Figtree depuis Google Fonts, pour un prototype.
- **Piège de la police variable.** Son instance par défaut est la Light (300) : le `@font-face` déclare `font-weight: 300 900` et chaque style demande sa graisse. Sur Android, chaque graisse déclare son axe avec `FontVariation.weight`.
- **Thème.** `data-theme="light"` ou `data-theme="dark"` force un thème. Sans attribut, `tokens.css` suit le réglage du système (`prefers-color-scheme`), sans JavaScript.
- **Sélecteur.** Un sélecteur Clair / Sombre / Système (`theme-toggle`) écrit `data-theme` et mémorise le choix dans `localStorage` ; pour « Système » il retire l'attribut.
- **Jetons.** `tokens.css` et les fichiers générés de `blood/` se régénèrent depuis `tokens.json` avec `node scripts/build-tokens.mjs`. Ne jamais les éditer à la main.
- **Composants.** Ce sont des classes CSS posées sur du HTML. Les seuls comportements sont le sélecteur de thème et la révélation d'un secret, qui demandent quelques lignes de script chacun (voir les notes des composants dans `stack-ui.bleed`).

## Les trois couches de jetons

Les couleurs sont rangées comme dans Base Web, en trois couches qui s'appellent dans un seul sens.

1. **Primitives** : l'échelle de gris `gray-0` à `gray-950` et les teintes `blue`, `green`, `amber` et `red` à trois pas chacune. Ce sont des valeurs brutes, identiques dans les deux thèmes.
2. **Sémantiques** : `background`, `foreground`, `card`, `muted`, `primary`, `success`, `focus`, etc. Chacune est un alias d'une primitive, choisi par thème. C'est la couche qu'un outil lit pour peindre une page.
3. **Composants** : `button-primary-bg`, `button-secondary-bg-hover`, `field-bg`, etc. Chacun est un alias d'un jeton sémantique ou d'une primitive. C'est la couche qu'on modifie pour changer un seul composant sans toucher au reste.

Pour changer la teinte d'accent, modifier `blue-500` et `blue-300` ; pour assombrir les champs, modifier `field-bg`. Un composant n'utilise jamais une primitive directement.

## Voix et contenu

- La langue suit l'outil. Le système n'en impose aucune.
- Un bouton commence par un verbe d'action et ne met de majuscule qu'à son premier mot : « Créer une clé », « Révoquer », « Revenir aux consignes par défaut », « Renew my key », « Save header ».
- Un titre est un nom, sans point final : « Machine keys », « Glossaire », « Consignes de reformulation ».
- Une description de carte dit à quoi sert la carte et ce que la personne y fait, en une ou deux phrases complètes : « Copy it now. It is shown this once and never again. »
- Pas d'emoji, pas de point d'exclamation, pas de capitales dans le texte courant. Les capitales n'existent que dans `overline`, dans le libellé d'un `notice` et dans le nom de marque `wordmark`.
- Un état se dit en un mot ou deux dans une pastille : « Saved », « Required », « révoquée le 2026-10-12 ».

## Fondations visuelles

- **Couleur.** Le système est neutre. `primary` est la seule teinte d'action : presque noir en clair, gris très clair en sombre. Un seul `button-primary` par zone d'action. La seule teinte vive hors des états est le bleu de `focus`, qui dessine l'anneau de focus clavier. `success`, `warning`, `destructive` et `info` ne servent qu'à dire un état, toujours en paire texte et `-surface` (pastille, encart, bouton danger), jamais en aplat plein.
- **Texte.** `foreground` est le texte courant sur `background`, `card`, `muted`, `accent` et les aplats de champ. `muted-foreground` est le texte secondaire sur ces mêmes fonds, à 5,2:1 au moins en clair et 5,7:1 en sombre.
- **Surfaces.** En clair la page est blanche et les cartes se détachent par un trait `border` et l'ombre douce `shadow-sm`. En sombre la page est `gray-950` et la carte `gray-900` : l'écart de teinte remplace l'ombre. Les contrôles ne sont pas des cadres mais des aplats : un champ est `field-bg`, un bouton secondaire `button-secondary-bg`, un élément d'une liste `muted`. Un survol assombrit l'aplat d'un cran (en sombre : l'éclaircit).
- **Typographie.** Une seule famille, Figtree, en graisses 400 à 700 (`--font-sans`), et une mono système (`--font-mono`). Les titres sont en 700 et serrés (`-0.02em` pour `title-page`), le texte courant est à 15 px (`body`), les boutons en 600 (`control`). Le code, les clés et les identifiants sont en `mono`.
- **Espacement.** Une grille de 2 px, les pas portent leur valeur dans leur nom : `space-4` à `space-48`. Une carte a un padding de `space-24`, deux cartes sont séparées de `space-24`, la zone de contenu respire à `space-40`.
- **Rayons.** `radius-md` (10 px) pour ce qui se clique ou se remplit, `radius-lg` (12 px) pour les lignes, éléments et encarts, `radius-xl` (16 px) pour les cartes, panneaux et modales, `radius-pill` pour les pastilles et le bouton `button-pill`.
- **Ombres.** Trois, en couches douces : `shadow-sm` pour une carte au repos (en clair seulement), `shadow-pressed` pour l'option choisie d'un sélecteur de thème, `shadow-modal` pour une modale, au-dessus d'un voile `overlay` qui floute la page.
- **Focus.** Un lien, un bouton, une case ou une option reçoit un anneau plein de 2 px en `focus`, décalé de 2 px. Un champ passe sur `field-bg-focus` et prend une bordure `primary` de 2 px.
- **Mouvement.** Les changements de fond et de couleur durent 0,18 s avec une courbe `cubic-bezier(0.2, 0, 0, 1)`. Un bouton enfoncé se réduit à 98 % en 0,12 s. Le chevron d'un accordéon tourne en 0,2 s. Il n'y a pas d'autre animation.
- **Mise en page.** Une page d'outil est un `app-shell` : barre latérale de `sidebar-width` collante à gauche, zone `content` de `content-max` au plus. Une page courte tient dans une `column` unique de `column-max`. Sous 860 px de large tout passe sur une colonne.

## Icônes

Le système n'a pas de bibliothèque d'icônes. Un lien de navigation porte une lettre dans une petite pastille `nav-icon` (D pour Dashboard, A pour Admin) qui devient noire sur la page courante. Les rares pictogrammes sont des SVG en ligne, au trait de 2 px, bouts et angles arrondis, en `currentColor` : l'œil de révélation d'un secret (18 px) en est l'exemple, et une option de thème peut porter une icône de 15 px. La marque d'un outil reste dans le dépôt de cet outil.

## Mobile et Android

Le système sert aussi des applications natives. Les règles qui valent hors du web :

- **Survol.** Sur un écran tactile il n'y a pas de survol : l'état `-hover` d'un jeton joue le rôle d'état pressé.
- **Zone tactile.** Un contrôle de moins de 44 px garde une zone de `touch-target` (48 px) sans grossir : `button-small` et `switch` le font tout seuls sur écran tactile.
- **Densité.** Les espacements de bureau sont larges (carte à 24, contenu à 40). Sur téléphone une rangée de liste se contente de 12 à 14, un contenu de 16 à 20 : c'est une adaptation, pas une dérive.
- **Anneau de focus.** Un conteneur qui rogne (`overflow: hidden`) coupe l'anneau décalé de 2 px : sur ses rangées, utiliser `focus-inset`, qui le dessine à l'intérieur du bord.
- **Mono.** Le web utilise la mono du système. Une app Android peut embarquer sa propre mono pour garder la largeur des colonnes : c'est un choix de plateforme.
- **Éléments propres au mobile.** Une barre supérieure d'écran empilé (retour, titre, actions) et une feuille du bas (coins de `radius-xl` en haut, poignée de 36×4, voile `overlay`) n'ont pas d'équivalent web et restent documentées ici seulement.

## Tester et publier

Les tests se jouent pendant le développement :

```sh
node scripts/build-tokens.mjs --check
node --test scripts/*.test.mjs
blood check && blood test
```

Ils sont rejoués une fois sur une étiquette `v*`, qui est la version que les projets importent. Le champ `version` des deux `package.blood` porte le même numéro.
