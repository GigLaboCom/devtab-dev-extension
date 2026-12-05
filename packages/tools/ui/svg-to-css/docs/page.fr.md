---
title: Convertisseur de SVG en URI de données CSS
description: 'Transformez un SVG en URI de données pour background-image ou mask-image en CSS, encodé en URL ou en Base64, avec aperçu. Tout reste dans l’onglet.'
draft: true
keywords: [svg en css, svg en uri de données, svg background-image, svg mask-image, encoder un svg pour css, encodeur d’url svg, svg to css]
params:
  keyphrases: [svg en css, uri de données svg]
---

# Convertisseur de SVG en URI de données CSS

{{facts.summary}}

{{media.demo}}

L’outil SVG vers CSS transforme un SVG en URI `data:` et l’écrit comme une ligne de CSS : un `background-image`, un
`mask-image`, un simple `url()` ou l’URI seule. Il montre la longueur de l’URI dans les deux encodages et un aperçu de
l’image.

Il fonctionne dans l’onglet du navigateur, hors ligne : le SVG n’est jamais envoyé ailleurs. L’aperçu montre le SVG comme
une image : un script qu’il contient ne s’exécute donc pas et un fichier externe ne se charge pas.

## Comment ça marche {#how}

Collez ou saisissez un SVG dans le champ de gauche, déposez un fichier dessus, ou ouvrez-en un avec
{{ui:options.openFile}}. Le CSS apparaît aussitôt à droite, avec une ligne qui donne sa longueur et la longueur dans
l’autre encodage. Dessous, un aperçu montre l’image sur un damier, et pour `mask-image` aussi la forme comme masque.

Avec {{ui:options.minify}} activé, l’outil retire ce dont un navigateur n’a pas besoin : la déclaration XML, les
commentaires, le doctype et les espaces entre les balises. Le texte, les valeurs d’attributs et la `viewBox` restent tels
quels. Si l’élément racine n’a pas l’espace de noms SVG, l’outil l’ajoute, car une URI de données ne s’affiche pas
sans lui, et une note le dit.

Si le SVG n’est pas du XML bien formé, la ligne sous l’entrée donne la ligne et la colonne de l’erreur ; appuyez dessus
pour y placer le curseur. Un SVG jusqu’à {{facts.limits.LIVE_INPUT}} caractères est converti à chaque modification, un
plus grand un instant après la fin de la saisie, dans un worker en arrière-plan. L’outil accepte jusqu’à
{{facts.limits.MAX_INPUT}} caractères.

## Pas à pas {#steps}

### Convertir un SVG pour CSS {#tour.main}

1. Collez un SVG : le CSS est prêt aussitôt, sans l’en-tête XML ni le commentaire. {#step.main.paste}
2. En Base64, cette URI est plus longue ; la ligne dessous donne les deux longueurs. {#step.main.base64}
3. {{kit:copy.copy}} copie le CSS. {#step.main.copy}

### Une icône comme masque {#tour.mask}

1. En `mask-image`, l’aperçu montre aussi la forme peinte dans la couleur du texte. {#step.mask.output}

### Corrections et erreurs {#tour.errors}

1. Un SVG copié d’une page web n’a souvent pas son espace de noms : l’outil l’ajoute et le dit. {#step.errors.xmlns}
2. Une balise laissée ouverte : l’outil nomme la ligne et la colonne, et ne donne pas de CSS. {#step.errors.broken}

## Réglages {#settings}

{{facts.settings}}

- Ce qu’est le résultat : une déclaration `background-image` ou `mask-image` entière, une valeur `url()`, ou l’URI de
  données seule. {#setting.output}
- Comment le SVG est écrit dans l’URI. L’encodage en URL le garde lisible et est en général plus court pour de l’ASCII
  simple ; le Base64 peut être plus court quand le SVG contient beaucoup de texte dans d’autres alphabets.
  {#setting.encoding}
- Retire ce qui ne change pas l’image : la déclaration XML, les commentaires, le doctype, les espaces entre les balises.
  {#setting.minify}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Depuis le nouvel onglet {#new-tab}

{{facts.newTab}}

## Questions et réponses {#faq}

### Comment utiliser un SVG comme image de fond CSS ? {#faq.background}

Collez le SVG et gardez {{ui:options.output}} sur `background-image`. L’outil écrit une déclaration entière, comme
`background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' …");`, et {{kit:copy.copy}} la met
dans le presse-papiers. L’image est dans le CSS comme une URI `data:`
([RFC 2397, section 3](https://www.rfc-editor.org/rfc/rfc2397.html#section-3)), la page n’a donc pas besoin d’un fichier
séparé. Pour une autre propriété, choisissez `url()` et mettez la valeur où il le faut ; `Data URI` donne l’URI seule,
par exemple pour le `src` d’un `<img>`.

### Faut-il utiliser l’encodage URL ou le Base64 ? {#faq.encoding}

Le plus court, et la ligne sous le résultat le dit : elle donne la longueur dans l’encodage actuel et dans l’autre, et
marque l’autre comme plus court quand il l’est. Pour un SVG en ASCII simple, l’encodage URL est en général plus court et
reste lisible : une petite icône prend 144 caractères encodée en URL et 174 en Base64. Le Base64 écrit 4 caractères pour
3 octets ([RFC 4648, section 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)), alors que l’encodage URL en
écrit 3 par octet d’une lettre hors ASCII : pour un SVG avec beaucoup de texte dans un autre alphabet, le Base64 peut
donc être plus court.

### Quels caractères encode-t-il, et pourquoi # est-il écrit %23 ? {#faq.characters}

Seulement ce qui doit l’être, sous la forme `%` et deux chiffres hex
([RFC 3986, section 2.1](https://www.rfc-editor.org/rfc/rfc3986.html#section-2.1)) : `%` ; `#`, qui ouvrirait le
fragment et couperait le reste de l’URI ([RFC 3986, section 3.5](https://www.rfc-editor.org/rfc/rfc3986.html#section-3.5)) ;
`"`, qui terminerait `url("…")` ; `\`, qui ouvre un échappement en CSS ; `&`, pour un attribut HTML ; `<` et `>` ; les
caractères de contrôle, sauts de ligne et tabulations compris ; et tout caractère hors ASCII, comme les octets de son
UTF-8. Les espaces, `'`, `=`, `/` et le reste restent tels quels. Les valeurs d’attributs entre guillemets doubles sont
réécrites entre guillemets simples, pour ne pas avoir besoin d’encodage dans `url("…")` ; une valeur qui contient une
apostrophe garde ses guillemets doubles, écrits `%22`.

### Pourquoi mon image de fond SVG ne s’affiche-t-elle pas ? {#faq.not-showing}

Les causes habituelles sont ce que l’outil corrige. Un SVG sans l’espace de noms SVG sur sa racine, comme l’est souvent
un SVG copié d’une page web, n’est pas dessiné depuis une URI de données : l’outil l’ajoute et dit
{{ui:notes.addedXmlns}} Un SVG qui utilise `xlink:href` sans déclarer le préfixe : {{ui:notes.addedXlink}} Un `#` non
encodé, comme dans une couleur `#ff0000`, coupe l’URI ; l’outil l’écrit `%23`. Un script et un fichier auquel le SVG
renvoie ne fonctionnent pas du tout dans une image CSS : {{ui:notes.activeContent}}

### Pourquoi dit-il que mon SVG n’est pas du XML bien formé ? {#faq.invalid}

Une URI de données est lue comme du XML : l’outil contrôle donc le SVG comme du XML
([XML 1.0, section 2.1](https://www.w3.org/TR/xml/#sec-well-formed)). Quand il ne l’est pas, l’outil dit
{{ui:errors.notWellFormed}} Quand l’analyseur du navigateur nomme un endroit, le message donne la ligne et la colonne ;
appuyez dessus pour y placer le curseur. Les causes habituelles sont une balise laissée ouverte, deux éléments racines,
un préfixe comme `inkscape:` utilisé sans sa déclaration, et une entité comme `&nbsp;` que XML ne définit pas
([XML 1.0, Entity Declared](https://www.w3.org/TR/xml/#wf-entdeclared)). Un document dont la racine n’est pas `<svg>`,
comme un SVG copié avec le HTML autour, est refusé avec le nom de sa racine.

### Comment changer la couleur d’une icône SVG en CSS ? {#faq.color}

Soit changez le `fill` dans le SVG et convertissez-le de nouveau, soit choisissez `mask-image` dans
{{ui:options.output}}. Comme masque, la forme montre l’arrière-plan propre de l’élément là où le SVG est opaque
([CSS Masking, mask-image](https://www.w3.org/TR/css-masking-1/#the-mask-image)) : `background-color: currentColor` la
peint donc dans la couleur du texte. L’aperçu montre alors la forme une seconde fois, peinte ainsi.

### Que retire {{ui:options.minify}} ? {#faq.minify}

Ce qu’un navigateur ne dessine pas : la déclaration XML, les commentaires, le doctype et les espaces entre les balises.
Dans les balises, il laisse une espace entre les attributs, et écrit un saut de ligne ou une tabulation dans une valeur
comme l’espace que XML y lit ([XML 1.0, section 3.3.3](https://www.w3.org/TR/xml/#AVNormalize)). Les espaces dans
`<text>`, `<foreignObject>`, `<style>` et `<script>` restent, de même qu’un doctype qui déclare des entités. Il n’arrondit
pas les nombres, ne réécrit pas les chemins et ne change ni les valeurs d’attributs, ni leur ordre, ni la `viewBox`, la
`width` ou la `height` : l’image garde donc sa taille et ses proportions ; la taille à laquelle elle est dessinée
dépend du CSS, comme [`background-size`](https://www.w3.org/TR/css-backgrounds-3/#background-size).

### Quelle taille de SVG peut-il prendre ? {#faq.limits}

Jusqu’à {{facts.limits.MAX_INPUT}} caractères, ou un fichier d’autant d’octets ; au-delà l’outil dit
{{ui:messages.tooLarge max=MAX_INPUT}} Un fichier plus grand : {{ui:messages.fileTooLarge max=MAX_INPUT}} Jusqu’à
{{facts.limits.LIVE_INPUT}} caractères sont convertis à chaque modification. Un SVG plus grand est converti un instant
après la fin de la saisie, dans un worker en arrière-plan, et {{ui:messages.working}} s’affiche entre-temps. Un
résultat très long est montré en partie, et {{kit:copy.copy}} le prend quand même en entier.

### Le SVG que je colle est-il envoyé quelque part ? {#faq.sent}

Non. L’outil convertit dans l’onglet du navigateur et son code ne fait aucune requête réseau : il fonctionne donc hors
ligne. L’aperçu montre le SVG comme une image : un script qu’il contient ne s’exécute pas et un fichier auquel il
renvoie ne se charge pas. Avec Pro, l’historique garde le SVG et le résultat dans ce navigateur, en clair : un mot de
passe principal ne les chiffre pas. Il ne garde jamais le nom d’un fichier ouvert, et pas du tout un gros SVG :
{{ui:messages.notKept}}

## Outils liés {#related}

{{facts.related}}

{{facts.checked}}
