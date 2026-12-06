---
title: Encodeur et décodeur d’entités HTML
description: 'Échappez du texte pour HTML et décodez &amp;, &eacute; et &#233; en caractères, comme le lit un navigateur. Dans un onglet du navigateur, hors ligne.'
draft: true
keywords: [entités html, encoder html, décoder html, échapper html, déséchapper html, décoder les entités html, encoder les entités html, html entities]
params:
  keyphrases: [entités html, décoder html, encoder html]
---

# Encodeur et décodeur d’entités HTML

{{facts.summary}}

{{media.demo}}

L’outil Entités HTML transforme un texte en texte que l’on peut mettre sans risque dans du HTML, et retransforme les
références de caractères en texte. Il tourne dans l’onglet du navigateur et fonctionne hors ligne : le texte n’est
jamais envoyé ailleurs.

{{ui:options.decode}} lit les références comme un navigateur lit le texte d’une page : les références nommées comme
`&eacute;`, les nombres comme `&#233;` et `&#xE9;`, et les anciens noms qu’un navigateur accepte sans point-virgule,
comme `&copy 2024`.

## Comment ça marche {#how}

Choisissez {{ui:options.encode}} ou {{ui:options.decode}}, puis collez ou saisissez dans {{ui:panes.input}}. Le
résultat apparaît aussitôt dans {{ui:panes.result}}.

{{ui:options.encode}} remplace `&`, `<`, `>`, `"` et `'` par des références. Avec {{ui:scopes.nonAscii}}, il écrit
aussi chaque caractère hors ASCII sous forme de nombre. Des notes sous le résultat disent quoi vérifier : des références
de l’entrée qui ont été encodées une seconde fois, ou des noms que {{ui:options.decode}} ne connaît pas et qui restent
tels quels.

{{ui:options.swap}} déplace le résultat dans l’entrée et inverse le sens, pour que vous puissiez vérifier le chemin
du retour.

Une entrée jusqu’à {{facts.limits.LIVE_INPUT}} caractères est traitée à chaque modification ; une plus grande, un
instant après la fin de la saisie. L’outil accepte jusqu’à {{facts.limits.MAX_INPUT}} caractères.

## Pas à pas {#steps}

### Échapper du texte pour HTML {#tour.main}

1. Collez un texte : le balisage devient aussitôt des références. {#step.main.paste}
2. Avec {{ui:scopes.nonAscii}}, le hors-ASCII devient nombres. {#step.main.scope}
3. {{ui:formats.hex}} écrit les nombres en hexadécimal. {#step.main.format}
4. {{kit:copy.copy}} copie le résultat. {#step.main.copy}

### Décoder des références {#tour.decode}

{{media.shot.decoded}}

1. Un texte déjà échappé l’est une seconde fois, et une note le dit. {#step.decode.again}
2. {{ui:options.decode}} rend le texte. Un nom inconnu de l’outil reste tel quel, et une note le nomme.
   {#step.decode.decode}

## Réglages {#settings}

{{facts.settings}}

- {{ui:options.encode}} échappe le texte pour HTML. {{ui:options.decode}} retransforme les références en caractères.
  {#setting.mode}
- {{ui:scopes.special}} ne remplace que les caractères que HTML traite comme du balisage. {{ui:scopes.nonAscii}} écrit
  aussi chaque autre caractère hors ASCII sous forme de référence numérique, pour une page ou un e-mail qui doit rester
  en ASCII pur. {#setting.scope}
- Comment {{ui:scopes.nonAscii}} écrit les nombres : `&#233;` ou `&#xE9;`. {#setting.format}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Depuis le nouvel onglet {#new-tab}

{{facts.newTab}}

## Questions et réponses {#faq}

### Quels caractères échappe-t-il ? {#faq.which}

{{ui:options.encode}} remplace toujours `&` par `&amp;`, `<` par `&lt;`, `>` par `&gt;`, `"` par `&quot;` et `'` par
`&#39;` : `<` ouvre une balise, `&` ouvre une référence, et les guillemets terminent la valeur d’un attribut
([MDN : référence de caractère](https://developer.mozilla.org/en-US/docs/Glossary/Character_reference)). Tout autre
caractère reste tel quel. Avec {{ui:scopes.nonAscii}}, chaque caractère hors ASCII devient aussi un nombre, pour une
page ou un e-mail qui doit rester en ASCII pur ; les caractères de contrôle U+0080–U+009F restent tels quels, et une
note les compte, car HTML n’a pas de référence pour eux.

### Pourquoi `&#39;` et non `&apos;` ? {#faq.apos}

`&apos;` n’existe pas en HTML 4 ([HTML 4.01, références d’entités de caractères](https://www.w3.org/TR/html401/sgml/entities.html)),
alors que XML l’a ([XML 1.0, section 4.6](https://www.w3.org/TR/xml/#sec-predefined-ent)) ; `&#39;` est lu par tout HTML
et tout XML. Au-delà de ces cinq, {{ui:options.encode}} écrit des nombres, jamais des noms : un caractère a souvent
plusieurs noms, et un nombre est lu de la même façon par HTML et XML. {{ui:options.decode}} lit aussi `&apos;`.

### Le résultat peut-il être mis sans risque dans une page ? {#faq.safe}

Dans le texte d’un élément et dans la valeur d’un attribut entre guillemets doubles ou simples, oui : les cinq
caractères que HTML traite comme du balisage sont tous remplacés, le texte ne peut donc ni ouvrir une balise, ni
commencer une référence, ni terminer la valeur. L’outil ne sait pas où va le texte, et n’échappe que pour ces deux
endroits.

### Pourquoi `&copy 2024` se décode-t-il sans point-virgule ? {#faq.semicolon}

Les navigateurs lisent 106 anciens noms sans point-virgule, et {{ui:options.decode}} lit le texte comme un navigateur
lit le texte d’une page : `&copy 2024` donne `© 2024`, et `&notin` donne `¬in`, le plus long ancien nom qui convient.
Les autres noms demandent le point-virgule : `&hellip` reste tel quel. Ainsi, un lien écrit dans le texte d’une page
comme `?a=1&copy=2` se lit `?a=1©=2` : écrivez `&` dans une adresse sous la forme `&amp;`.

### Pourquoi une référence est-elle laissée telle quelle ? {#faq.unknown}

{{ui:options.decode}} connaît chaque référence nommée du standard HTML, 2 125 noms. Un nom qu’il ne connaît pas est
gardé tel qu’écrit, et une note sous le résultat le liste. Les noms sont sensibles à la casse : `&eacute;` donne `é`,
`&Eacute;` donne `É`, et `&EACUTE;` n’est pas un nom. Une faute comme `&nbps;` reste aussi.

### Pourquoi vois-je encore `&amp;` après le décodage ? {#faq.again}

Le texte avait été échappé deux fois : `&amp;amp;` se décode une fois, comme le fait un navigateur, en `&amp;`. Collez
le résultat dans {{ui:panes.input}} et décodez-le encore. Dans l’autre sens, si vous encodez un texte qui a déjà des
références, l’outil dit {{ui:notes.encodedAgain}}

### Quelle différence entre {{ui:formats.decimal}} et {{ui:formats.hex}} ? {#faq.numbers}

Seulement la façon d’écrire le nombre : `é` donne `&#233;` en {{ui:formats.decimal}} et `&#xE9;` en {{ui:formats.hex}},
sans zéros initiaux et avec des lettres majuscules. Les deux désignent le même caractère
([MDN : référence de caractère](https://developer.mozilla.org/en-US/docs/Glossary/Character_reference)). Un caractère hors
du plan multilingue de base, comme un emoji, est une seule référence, jamais deux moitiés d’une paire de substituts.

### Pourquoi `&#150;` se décode-t-il en tiret ? {#faq.c1}

Un nombre de 128 à 159 est lu comme le caractère Windows-1252 de ce code, comme un navigateur le lit (les cinq codes que
Windows-1252 laisse vides restent des contrôles) : `&#128;` donne `€` et `&#150;` donne `–`. Un nombre qui n’est pas un
caractère — 0, un substitut, ou un au-delà de U+10FFFF — devient `�`.

### Le texte que je colle est-il envoyé quelque part ? {#faq.sent}

Non. L’outil encode et décode dans l’onglet du navigateur, son code ne fait aucune requête réseau, et la table des noms
vient avec l’extension : il fonctionne donc hors ligne. Avec Pro, l’historique garde le texte et le résultat dans ce
navigateur, en clair : un mot de passe principal ne les chiffre pas.

### Quelle taille de texte peut-il prendre ? {#faq.limits}

Jusqu’à {{facts.limits.MAX_INPUT}} caractères ; au-delà l’outil dit {{ui:errors.tooLarge max=MAX_INPUT}} Jusqu’à
{{facts.limits.LIVE_INPUT}} caractères, le résultat suit chaque modification ; un texte plus grand est traité un
instant après la fin de la saisie.

## Outils liés {#related}

{{facts.related}}

{{facts.checked}}
