---
title: Convertisseur de couleurs CSS et contraste
description: 'Convertissez une couleur CSS entre hex, rgb, hsl, oklch, lab et Display P3, voyez son nom le plus proche et son contraste WCAG. Rien ne quitte votre ordinateur.'
draft: true
keywords: [convertisseur de couleurs, hex en rgb, rgb en hex, hex en oklch, convertisseur hsl, vérificateur de contraste, contraste wcag, color converter, contrast checker]
params:
  keyphrases: [convertisseur de couleurs, vérificateur de contraste]
---

# Convertisseur de couleurs CSS et vérificateur de contraste

{{facts.summary}}

{{media.demo}}

L’outil Couleur lit une couleur dans n’importe quelle notation de CSS Color 4 et l’écrit dans toutes les autres : HEX,
RGB, HSL, HWB, LAB, LCH, OKLAB, OKLCH et Display P3, avec le nom CSS de la couleur ou le plus proche. Plus bas, il
vérifie la couleur comme texte sur un fond selon les niveaux de contraste WCAG.

Il fonctionne dans l’onglet du navigateur, hors ligne. Rien de ce que vous saisissez n’est envoyé.

## Comment ça marche {#how}

Saisissez ou collez une couleur dans {{ui:panes.color}}, ou choisissez-en une avec {{ui:options.pickColor}}. Là où Chrome
le permet, {{ui:options.pickFromScreen}} prend la couleur de n’importe quel pixel de l’écran. Un hex sans `#`, comme
`ff8800`, est lu comme un hex, et l’outil le dit sous le champ.

Le tableau montre la couleur dans chaque notation, chacune avec son propre bouton {{kit:copy.copy}}. LAB, LCH, OKLAB et
OKLCH décrivent la couleur telle qu’écrite. HEX, RGB, HSL et HWB sont du sRGB : une couleur hors du sRGB y est ramenée
par la correspondance de gamut de CSS Color 4, et une ligne sous l’échantillon le dit et nomme la couleur qu’un
navigateur peindrait à la place.

{{ui:panes.contrast}} prend la couleur comme texte et {{ui:options.background}} comme ce qu’il y a derrière, blanc au
départ. Il montre un exemple, le rapport de contraste et cinq contrôles WCAG. Une couleur semi-transparente est
d’abord mélangée, et une note dit avec quoi. {{ui:options.swap}} échange les deux champs.

## Pas à pas {#steps}

### Convertir une couleur et vérifier son contraste {#tour.main}

1. Collez une couleur : chaque notation est calculée aussitôt, avec le nom CSS le plus proche. {#step.main.color}
2. Chaque ligne a son propre bouton {{kit:copy.copy}}. {#step.main.copy}
3. Sur noir, le contraste est de 8,77:1 et tous les contrôles WCAG passent. {#step.main.background}

### Juste assez de contraste {#tour.contrast}

1. Le gris `#777777` sur blanc donne 4,47:1 : pas assez pour du texte normal au niveau AA. {#step.contrast.grey}
2. Un cran plus sombre, `#767676` donne 4,54:1 et passe. {#step.contrast.darker}

### Une couleur hors du sRGB {#tour.gamut}

{{media.shot.gamut}}

1. Une couleur hors sRGB : l’échantillon la montre telle qu’écrite, près de sa couleur sRGB. {#step.gamut.wide}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Depuis le nouvel onglet {#new-tab}

{{facts.newTab}}

## Questions et réponses {#faq}

### Quelles notations puis-je saisir ? {#faq.notations}

Toutes les notations de [CSS Color 4](https://www.w3.org/TR/css-color-4/) : hex à 3, 4, 6 ou 8 chiffres, les noms CSS et
`transparent`, `rgb()`, `rgba()`, `hsl()`, `hsla()`, `hwb()`, `lab()`, `lch()`, `oklab()`, `oklch()` et `color()`
avec les espaces {{logic:srgb}}, {{logic:srgb-linear}}, {{logic:display-p3}}, {{logic:a98-rgb}},
{{logic:prophoto-rgb}}, {{logic:rec2020}}, {{logic:xyz}}, {{logic:xyz-d50}} et {{logic:xyz-d65}}
([section 10.1](https://www.w3.org/TR/css-color-4/#color-function)). La syntaxe moderne avec espaces et l’ancienne avec
virgules sont toutes deux lues, quelle que soit la casse. Une valeur hors plage est bornée comme CSS la borne :
`rgb(300 -5 0)` est rouge ; dans `color()` rien n’est borné. Un hex sans `#`, comme `ff8800` ou `f80`, est lu comme un
hex, et la ligne sous le champ le dit.

### Pourquoi dit-il que le texte n’est pas une couleur CSS ? {#faq.invalid}

{{ui:errors.notAColour}} L’outil refuse ce que CSS refuse : un hex à 5 chiffres ou avec une lettre après `f` (`#12345`,
`#ggg`), une fonction qui n’est pas fermée, `rgb(255, 136, 0 / 0.5)` qui mêle virgules et barre oblique, `calc()` dans
une fonction, un mot qui n’est pas un nom de couleur, ou deux couleurs à la fois. Les autres messages :

- {{ui:errors.unsupported}}
- `currentcolor`, `inherit`, `initial`, `unset`, `revert` et `revert-layer` tirent leur couleur de la page, l’outil
  demande donc une couleur concrète.
- Une couleur de plus de {{facts.limits.MAX_INPUT}} caractères est refusée ; les espaces aux bords ne comptent pas.

### Comment la transparence s’écrit-elle en hex ? {#faq.alpha}

Avec 8 chiffres, `#RRGGBBAA`, ou 4, `#RGBA` : la dernière paire est l’alpha, `00` totalement transparent et `ff` opaque
([CSS Color 4, section 5.2](https://www.w3.org/TR/css-color-4/#hex-notation)). L’outil écrit le HEX avec l’alpha
seulement quand la couleur n’est pas opaque, et les autres notations avec ` / ` et l’alpha à trois chiffres :
`#ff880080` est `rgb(255 136 0 / 0.502)`. Un alpha en pourcentage est lu aussi : `rgb(255 136 0 / 50%)` est `#ff880080`.

### Que signifie qu’une couleur soit hors du sRGB ? {#faq.gamut}

OKLCH, OKLAB, LAB, LCH et `color()` peuvent décrire des couleurs qu’un écran sRGB ne peut pas afficher. HEX, RGB, HSL et
HWB sont du sRGB : l’outil ramène donc une telle couleur dans le sRGB par la correspondance de gamut de CSS Color 4 :
la luminosité et la teinte restent, la chroma est abaissée ([section 14.2](https://www.w3.org/TR/css-color-4/#css-gamut-mapping)).
La ligne sous l’échantillon dit si la couleur est encore dans Display P3, donne le hex ramené, et le hex que les
navigateurs peignent à la place, parce qu’ils écrêtent chaque canal : `oklch(70% 0.4 150)` devient `#00c248` et est
écrêté en `#00d600`. L’échantillon montre la couleur telle qu’écrite près de sa couleur sRGB. LAB, LCH, OKLAB et OKLCH
gardent la couleur telle qu’écrite ; Display P3 est ramené dans son propre gamut de la même façon. Une couleur à moins
d’un demi-pas de 8 bits hors du sRGB compte comme dedans.

### Comment le rapport de contraste est-il calculé ? {#faq.ratio}

Selon WCAG 2.2 : la [luminance relative](https://www.w3.org/TR/WCAG22/#dfn-relative-luminance) des deux couleurs en sRGB
8 bits, puis `(L1 + 0.05) / (L2 + 0.05)` avec la plus claire au-dessus
([rapport de contraste](https://www.w3.org/TR/WCAG22/#dfn-contrast-ratio)), de 1:1 à 21:1. Échanger les couleurs donne
le même rapport. Le rapport est affiché tronqué à deux décimales, jamais arrondi vers le haut, et les contrôles
utilisent le rapport exact : `#777777` sur blanc fait 4,478, affiché 4,47:1, et échoue à 4,5:1 ; `#767676` donne 4,54:1
et passe. Une couleur hors du sRGB est mesurée par sa couleur sRGB ramenée.

### Que signifient les cinq contrôles WCAG ? {#faq.checks}

- {{ui:checks.aaNormal}} : au moins 4,5:1, et {{ui:checks.aaLarge}} : au moins 3:1
  ([critère de succès 1.4.3](https://www.w3.org/TR/WCAG22/#contrast-minimum)).
- {{ui:checks.aaaNormal}} : au moins 7:1, et {{ui:checks.aaaLarge}} : au moins 4,5:1
  ([critère de succès 1.4.6](https://www.w3.org/TR/WCAG22/#contrast-enhanced)).
- {{ui:checks.nonText}} : au moins 3:1 pour ce que l’on doit voir pour utiliser un contrôle ou comprendre un graphique
  ([critère de succès 1.4.11](https://www.w3.org/TR/WCAG22/#non-text-contrast)).

Le grand texte fait au moins 18 points, ou 14 points en gras ([WCAG 2.2](https://www.w3.org/TR/WCAG22/#dfn-large-scale)).

### Comment vérifie-t-il une couleur semi-transparente ? {#faq.translucent}

Le contraste se mesure entre des couleurs opaques : l’outil mélange donc d’abord, un fond semi-transparent sur blanc,
puis une couleur de texte semi-transparente sur ce fond. Une note sous le rapport le dit et nomme la couleur mélangée.
Du noir à moitié opaque, `#00000080`, comme texte sur blanc est mesuré comme `#7f7f7f` : 4,00:1.

### Comment trouve-t-il le nom de la couleur ? {#faq.name}

La dernière ligne du tableau donne le nom CSS de la couleur
([CSS Color 4, section 6.1](https://www.w3.org/TR/css-color-4/#named-colors)), et tous les noms quand il y en a deux :
`#00ffff` est `aqua / cyan`. Sinon elle donne le nom le plus proche, marqué `≈`, avec sa distance ΔE dans OKLab :
`#123456` est `≈ midnightblue (ΔE 0.087)`. Une couleur semi-transparente ou ramenée est nommée par sa valeur sRGB 8 bits ;
seul `#00000000` est `transparent`.

### Puis-je prélever une couleur à l’écran ? {#faq.pick}

Oui, là où le navigateur le permet. {{ui:options.pickFromScreen}} utilise l’
[API EyeDropper](https://developer.mozilla.org/en-US/docs/Web/API/EyeDropper_API) et prend la couleur de n’importe quel
pixel de l’écran ; le bouton n’existe que si le navigateur l’a, et Échap le ferme sans rien changer.
{{ui:options.pickColor}} ouvre le sélecteur de couleur du navigateur lui-même ; il montre le hex de la couleur sans
l’alpha.

### La couleur que je saisis est-elle envoyée quelque part ? {#faq.sent}

Non. L’outil convertit et vérifie dans l’onglet du navigateur, les sélecteurs sont ceux du navigateur, et son code ne
fait aucune requête réseau : il fonctionne donc hors ligne. Avec Pro, l’historique garde la couleur et le fond tels que
vous les avez saisis, dans ce navigateur, et les garde en clair : un mot de passe principal ne les chiffre pas.

## Outils liés {#related}

{{facts.related}}

{{facts.checked}}
