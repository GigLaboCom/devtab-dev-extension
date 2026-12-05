---
title: Convertisseur de HTML en JSX
description: 'Convertissez du HTML ou du SVG en JSX pour React : className, htmlFor, objets de style, balises auto-fermantes et gestionnaires. Dans un onglet, hors ligne.'
draft: true
keywords: [html en jsx, html vers react, convertir html en jsx, svg en jsx, convertisseur jsx, classname, html to jsx]
params:
  keyphrases: [html en jsx, svg en jsx]
---

# Convertisseur de HTML en JSX

{{facts.summary}}

{{media.demo}}

L’outil HTML vers JSX transforme un morceau de balisage — une mise en page issue d’une maquette, une icône, un exemple
de documentation — en JSX que vous pouvez mettre dans un composant React. Il tourne dans l’onglet du navigateur et
fonctionne hors ligne : le balisage n’est jamais envoyé ailleurs.

Le balisage est lu par l’analyseur HTML du navigateur lui-même : les balises non fermées ou mal placées sont corrigées
comme une page les corrige. Rien de ce qu’il contient ne s’exécute et rien ne se charge.

## Comment ça marche {#how}

Collez ou saisissez du HTML ou du SVG à gauche. Le JSX apparaît aussitôt à droite :

- `class` devient `className`, `for` devient `htmlFor`, `tabindex` devient `tabIndex`, `stroke-width` devient
  `strokeWidth` ; `data-*` et `aria-*` restent tels quels.
- `style="…"` devient un objet de style, et `<br>` devient `<br />`.
- `checked` et `value` sur un champ de formulaire deviennent `defaultChecked` et `defaultValue`, pour que React
  n’avertisse pas d’un champ sans `onChange`.
- Un gestionnaire en ligne comme `onclick="save()"` devient une fonction fléchée avec le même code. Une note vous
  demande de le vérifier.
- Les commentaires deviennent `{/* … */}`, et les accolades dans le texte sont échappées.
- Plusieurs éléments côte à côte sont enveloppés dans `<>…</>`. Une page entière donne le contenu de son `<body>`.

Des notes sous le résultat disent ce qui a changé au-delà des noms, ou ce qui a été laissé de côté.

Une entrée jusqu’à {{facts.limits.LIVE_INPUT}} caractères est convertie à chaque modification. Une plus grande attend
{{ui:options.convert}} (Ctrl+Entrée). L’outil accepte jusqu’à {{facts.limits.MAX_INPUT}} caractères.

## Pas à pas {#steps}

### Convertir un champ de formulaire et l’envelopper dans un composant {#tour.main}

1. Collez du HTML : le JSX apparaît, une note demande de vérifier le gestionnaire. {#step.main.paste}
2. Activez {{ui:options.component}} : le JSX va dans un composant. {#step.main.component}
3. {{kit:copy.copy}} copie le résultat. {#step.main.copy}

### Une page entière avec une icône SVG {#tour.page}

{{media.shot.document}}

1. Collez une page entière : le contenu du body, attributs SVG aux noms React. {#step.page.document}

## Réglages {#settings}

{{facts.settings}}

- Enveloppe le JSX dans `export default function Component() { return (…); }`, prêt à enregistrer comme fichier.
  {#setting.component}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Questions et réponses {#faq}

### Quels attributs renomme-t-il ? {#faq.attributes}

Ceux dont le nom React diffère, d’après la table de noms de React elle-même : `class` devient `className`, `for`
`htmlFor`, `tabindex` `tabIndex`, `charset` `charSet`, `stroke-width` `strokeWidth`, `xlink:href` `xlinkHref`, `viewbox`
`viewBox`. `id`, `href`, `role`, `data-*`, `aria-*` et les noms que React ne connaît pas, comme `hx-get`, restent tels
qu’écrits. Outre les noms :

- Un indicateur comme `disabled` ou `open` est écrit nu, quelle que soit sa valeur : en HTML, c’est sa présence qui
  compte, donc `disabled="false"` reste désactivé ([MDN](https://developer.mozilla.org/en-US/docs/Glossary/Boolean/HTML)).
- Un nombre devient `{2}` dans une propriété que React type comme nombre, comme `colSpan` ou `tabIndex`, seulement
  quand il est écrit comme l’écrit JavaScript ; `007` reste une chaîne.
- Sur un élément personnalisé, comme `<my-el>`, chaque nom reste tel qu’écrit sauf `class`.
- Un nom que JSX ne sait pas écrire, comme `@click` ou `:class`, va dans un objet étalé : `{...{ '@click': 'go()' }}`.

### Comment convertit-il l’attribut style ? {#faq.style}

`style="…"` ([MDN](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/style)) devient un objet :
`margin-top` devient `marginTop`, `-webkit-line-clamp` `WebkitLineClamp`, `-ms-flex` `msFlex`, et une propriété
personnalisée comme `--gap` reste une clé entre guillemets. Les valeurs restent des chaînes, telles qu’écrites, sauf `0`
et les nombres dans les propriétés où React n’ajoute pas d’unité, comme `opacity`, `zIndex` ou `lineHeight`. Un
point-virgule entre guillemets ou dans `url(…)` ne coupe pas une déclaration. Quand une propriété se répète, la dernière
l’emporte, comme en CSS. Un objet de style React ne peut pas porter `!important`, il est donc abandonné, et l’outil
dit {{ui:notes.important}}

### Pourquoi chaque balise vide se termine-t-elle par /> ? {#faq.self-closing}

JSX ferme chaque élément. Un élément vide comme `<br>`, `<img>` ou `<input>`
([MDN](https://developer.mozilla.org/en-US/docs/Glossary/Void_element)) devient `<br />`, et tout élément sans enfants est
écrit de la même façon : `<div></div>` devient `<div />`.

### Pourquoi value est-il devenu defaultValue ? {#faq.default-value}

Sur `<input>`, `<select>` et `<textarea>`, `value` devient `defaultValue` et `checked` devient `defaultChecked` : le
champ commence avec cette valeur et la personne peut encore la changer. Le texte dans un `<textarea>` devient son
`defaultValue`. Une `<option>` marquée `selected` passe à son `<select>`, et l’outil dit {{ui:notes.selected}} Un select
simple prend la dernière option marquée sélectionnée, celle qu’un navigateur montre ; un `multiple` les prend toutes,
sous forme de tableau. Sur d’autres éléments, comme `<button>`, `value` reste `value`.

### Que deviennent onclick et les autres gestionnaires en ligne ? {#faq.handlers}

Un attribut d’événement que React connaît devient une fonction fléchée avec le même code : `onclick="save()"` devient
`onClick={() => { save() }}`, avec `(event)` quand le code utilise `event`. `ondblclick` devient `onDoubleClick`,
`onfocusin` `onFocus`, `onfocusout` `onBlur`. Une note compte les gestionnaires et vous demande de les vérifier, car le
code n’est pas réécrit. Un attribut d’événement que React ne connaît pas est laissé de côté, de même qu’un code dont les
parenthèses, guillemets ou commentaires ne se ferment pas ; des notes les nomment. Un `<script>` garde son code dans un
littéral de gabarit, et l’outil dit {{ui:notes.script}}

### Comment les commentaires, le texte et les espaces sont-ils écrits ? {#faq.text}

Un commentaire devient `{/* … */}` ; un `*/` à l’intérieur devient `* /`, pour qu’il ne puisse pas terminer le
commentaire trop tôt. `{`, `}`, `<` et `>` dans le texte deviennent `{'{'}` et ainsi de suite, et une espace insécable
devient `&nbsp;`. Les autres caractères, comme `©`, le cyrillique ou les emojis, restent tels quels. Les espaces et les
sauts de ligne sont gardés comme un navigateur les montre : une suite d’entre eux fait une espace, et ceux aux bords d’un
bloc disparaissent. Le texte d’un `<pre>` est gardé exactement, dans un littéral de gabarit.

### Peut-il convertir une page entière ou un fichier SVG ? {#faq.document}

Oui. Une entrée qui commence par `<!doctype` ou `<html` donne le contenu de son `<body>`, et l’outil dit
{{ui:notes.document}} Les attributs SVG prennent leurs noms React, et les espaces entre les formes, qui ne sont que de
la mise en page, disparaissent. Plusieurs éléments côte à côte sont enveloppés dans un fragment, `<>…</>`, et
{{ui:options.component}} met le résultat dans un composant fonction. Une ligne ou une cellule de tableau collée seule
est lue dans un tableau, elle n’est donc pas perdue.

### Et si mon HTML est cassé ? {#faq.broken}

Le balisage est lu par l’analyseur HTML du navigateur lui-même, il est donc corrigé comme une page le corrige : un
`<div>` non fermé est fermé, et des balises mal imbriquées comme `<b><i>x</b></i>` deviennent `<b><i>x</i></b>`. Il n’y
a pas de message d’erreur ; le résultat est ce que le navigateur a construit. Un élément dont JSX ne sait pas écrire le
nom est laissé de côté avec son contenu gardé, et une note le nomme.

### Le HTML collé exécute-t-il ou charge-t-il quelque chose ? {#faq.safe}

Non. L’outil analyse le balisage avec le `DOMParser` du navigateur dans un document qui n’est jamais montré
([MDN](https://developer.mozilla.org/en-US/docs/Web/API/DOMParser/parseFromString)) : ses scripts et ses gestionnaires ne
s’exécutent pas, et ses images, cadres, fichiers liés et `url()` dans les styles ne sont pas récupérés — les tests
navigateur de l’outil vérifient qu’aucune requête n’est faite. Le code de l’outil lui-même ne fait aucune requête
réseau : il fonctionne donc hors ligne. Avec Pro, l’historique garde le HTML et le JSX dans ce navigateur, en clair : un
mot de passe principal ne les chiffre pas.

### Quelle taille d’entrée peut-il prendre ? {#faq.limits}

Jusqu’à {{facts.limits.MAX_INPUT}} caractères ; au-delà, {{ui:status.tooLarge max=MAX_INPUT}} Jusqu’à
{{facts.limits.LIVE_INPUT}} caractères, la conversion se fait à chaque modification ; une entrée plus grande dit
{{ui:status.large}} Un balisage qui imbrique des éléments plus profondément que {{facts.limits.MAX_NESTING}} niveaux,
`<html>` et `<body>` compris, est refusé avant d’être analysé : au-delà, l’analyseur de Chrome cesse d’imbriquer, et le
résultat ne serait pas l’imbrication que vous avez écrite.

## Outils liés {#related}

{{facts.related}}

{{facts.checked}}
