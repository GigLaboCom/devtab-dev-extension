---
title: Tester regex JavaScript en ligne
description: 'Tester regex JavaScript sur votre texte : correspondances surlignées, groupes numérotés et nommés, remplacement. Tout reste dans l’onglet, rien n’est envoyé.'
draft: true
keywords: [tester regex, testeur regex, regex tester, tester une regex, regexp tester, expression régulière, regex javascript, remplacement regex, groupes nommés]
params:
  keyphrases: [testeur regex, regex tester javascript]
---

# Tester regex : testeur d’expressions régulières JavaScript

{{facts.summary}}

{{media.demo}}

L’outil RegExp applique une expression régulière à un texte et montre chaque correspondance, les groupes de chacune et,
si vous le demandez, le texte après un remplacement. Il s’exécute dans l’onglet du navigateur et fonctionne hors
connexion : le motif et le texte ne sont jamais envoyés.

L’expression est celle du navigateur : ce que le `new RegExp` de JavaScript accepte dans ce navigateur fonctionne ici,
et rien d’autre. Aucun autre dialecte (PCRE, Python, Java) n’est émulé.

## Comment ça marche {#how}

Écrivez le motif dans {{ui:panes.pattern}} sans les barres obliques, et collez le texte dans
{{ui:panes.testText}}. Activez et désactivez les drapeaux avec les boutons à côté de {{ui:options.flags}}. Le motif est
vérifié pendant la saisie : une erreur de syntaxe s’affiche aussitôt sous le champ.

Les correspondances apparaissent un instant après la dernière modification : surlignées dans
{{ui:panes.matchesInText}} et listées dans {{ui:panes.matches}} avec leur ligne, leur colonne et leur plage. Choisissez
une correspondance à l’un ou l’autre endroit pour voir ses groupes dans {{ui:panes.groups}}, par numéro et par nom. Un
groupe qui n’a pas pris part à la correspondance indique {{ui:table.noMatch}}.

La recherche s’exécute dans un worker en arrière-plan. Un motif qui prend trop de temps sur le texte, comme `(a+)+`,
est arrêté, et la page reste réactive ; vous pouvez le laisser tourner plus longtemps une fois.

Activez {{ui:options.replace}} pour écrire un remplacement : `$1` ou `$<name>` désigne un groupe, `$&` la
correspondance entière. Le résultat apparaît en dessous. {{ui:options.copyRegex}} copie le motif sous forme de
littéral, `/source/drapeaux` ; {{ui:options.copyMatches}} copie toutes les correspondances, une par ligne.

## Pas à pas {#steps}

### Trouver des dates et les réordonner {#tour.main}

1. Collez un texte. {#step.main.text}
2. Écrivez un motif : les deux dates sont surlignées. {#step.main.pattern}
3. Choisissez la deuxième correspondance pour voir ses groupes. {#step.main.select}
4. Avec {{ui:options.replace}} activé, $3.$2.$1 met le jour en premier. {#step.main.replacement}

### Groupes nommés {#tour.named}

1. Les groupes nommés montrent leur nom dans {{ui:panes.groups}}. {#step.named.pattern}
2. Dans le remplacement, $<host> et $<user> reprennent les groupes par leur nom. {#step.named.replacement}

### Un motif qui prend trop de temps {#tour.stopped}

{{media.shot.stopped}}

1. Un motif qui revient sur ses pas sans fin est arrêté, et la page reste réactive. {#step.stopped.pattern}

## Réglages {#settings}

{{facts.settings}}

- Les drapeaux de l’expression : {{ui:flags.g}}, {{ui:flags.i}}, {{ui:flags.m}}, {{ui:flags.s}}, {{ui:flags.u}},
  {{ui:flags.v}} et {{ui:flags.y}}. `u` et `v` ne peuvent pas être activés ensemble : activer l’un désactive l’autre.
  {#setting.flags}
- Affiche le champ de remplacement et le résultat du remplacement. {#setting.replace}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Questions et réponses {#faq}

### Quelle variante de regex utilise-t-il ? {#faq.flavor}

Celle de JavaScript, telle que le navigateur où vous l’exécutez la fournit : le motif est confié au `RegExp` du
navigateur ([ECMAScript, RegExp objects](https://tc39.es/ecma262/#sec-regexp-regular-expression-objects)), et rien
n’est analysé ni émulé par-dessus. Les groupes nommés `(?<name>…)`, l’anticipation et la rétrospection (lookahead et
lookbehind) fonctionnent. Les syntaxes plus récentes, comme le même nom de groupe dans deux branches ou les
modificateurs tels que `(?i:…)`, fonctionnent là où le navigateur les connaît ; un navigateur plus ancien les refuse
avec son propre message d’erreur. Une syntaxe de PCRE, de Python ou de Java que JavaScript n’a pas est ici une erreur
ou veut dire autre chose.

### Que font les drapeaux ? {#faq.flags}

Ce sont les drapeaux de JavaScript
([MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Regular_expressions#advanced_searching_with_flags)) :

- `g`, {{ui:flags.g}} : toutes les correspondances. Sans lui, l’outil ne trouve que la première, et un remplacement ne
  change que celle-là. Il est activé par défaut. Chaque recherche repart du début du texte : le `lastIndex` d’une
  recherche précédente ne se reporte jamais, comme il le fait quand on réutilise dans du code un même `RegExp` avec
  `g`.
- `i`, {{ui:flags.i}} : la casse n’a pas d’importance.
- `m`, {{ui:flags.m}} : `^` et `$` correspondent au début et à la fin de chaque ligne, et pas seulement de l’ensemble
  du texte.
- `s`, {{ui:flags.s}} : le point `.` correspond aussi à un saut de ligne.
- `u`, {{ui:flags.u}} : le motif travaille sur des caractères entiers, donc un émoji est un seul caractère, et `\p{…}`
  est une propriété Unicode.
- `v`, {{ui:flags.v}} : `u` et plus encore : des opérations d’ensembles dans les classes, comme `[\p{L}--[a-z]]`
  ([MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp/unicodeSets#description)).
  `u` et `v` s’excluent : activer l’un désactive l’autre.
- `y`, {{ui:flags.y}} : chaque correspondance doit commencer exactement là où la précédente s’est arrêtée, à partir du
  début du texte ; la recherche s’arrête au premier trou
  ([MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp/sticky#description)).

### Que signifient les messages d’erreur ? {#faq.errors}

Une erreur dans le motif est le message propre du navigateur, affiché sous le champ dès que vous tapez, sans son début
`Invalid regular expression: /…/:`. Dans Chrome, par exemple, `a**` dit `Nothing to repeat`, `(` dit
`Unterminated group`, `a)` dit `Unmatched ')'` et `[a` dit `Unterminated character class` : un quantificateur sans rien
devant lui, un groupe ou une classe qui n’est pas fermé. Les messages propres à l’outil :

- {{ui:errors.patternTooLong max=MAX_PATTERN}}
- {{ui:messages.textTooLong max=MAX_TEXT}}
- {{ui:messages.resultTooLarge max=MAX_RESULT}} Les correspondances s’affichent quand même ; seul le remplacement ne
  s’affiche pas.

### Pourquoi mon motif a-t-il été arrêté ? {#faq.stopped}

La recherche s’exécute dans un worker en arrière-plan. Quand elle dépasse {{facts.limits.TIMEOUT_MS}} millisecondes, le
worker est arrêté et l’outil le dit : un motif ne peut donc jamais figer la page. C’est le plus souvent un
retour arrière catastrophique : des quantificateurs imbriqués comme `(a+)+` essaient un nombre de chemins qui croît de
façon exponentielle avec le texte. Un bouton laisse le même motif tourner jusqu’à {{facts.limits.LONG_TIMEOUT_MS}}
millisecondes, une seule fois ; votre modification suivante revient à la limite courte. Le motif lui-même est vérifié
aussitôt à chaque modification : il est analysé, non exécuté, si bien que même un tel motif montre ses erreurs pendant
que vous tapez.

### Comment utiliser les groupes dans le remplacement ? {#faq.replace}

Activez {{ui:options.replace}}. Dans {{ui:panes.replaceWith}}, `$1` à `$99` désigne un groupe par son numéro, `$<name>`
un groupe par son nom, `$&` la correspondance entière, `` $` `` le texte avant la correspondance, `$'` le texte après
elle, et `$$` un signe dollar, comme le `replace` de JavaScript les lit
([ECMAScript, GetSubstitution](https://tc39.es/ecma262/#sec-getsubstitution) ;
[MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/replace#specifying_a_string_as_the_replacement)).
Un groupe qui n’a pas pris part à la correspondance ne donne rien. `$10` avec un seul groupe est le groupe 1 suivi d’un
`0`. `\n` est une barre oblique inverse suivie d’un `n`, et non un saut de ligne : appuyez sur Entrée pour en mettre
un. Sans `g`, seule la première correspondance est remplacée.

### Puis-je coller une regex avec des barres obliques, comme /abc/gi ? {#faq.literal}

Oui. Collez-la dans un {{ui:panes.pattern}} vide, ou par-dessus tout son texte : l’outil prend le motif entre les
barres obliques et active les drapeaux qui les suivent : {{ui:hints.pasted}} Si les barres obliques faisaient partie du
motif, {{ui:options.keepAsPasted}} remet le texte tel que vous l’avez collé. Tapé à la main, le motif s’écrit sans les
barres obliques. {{ui:options.copyRegex}} fait l’inverse : il copie `/motif/drapeaux`, prêt pour du code JavaScript.

### Pourquoi \p{L} ne reconnaît-il pas les lettres ? {#faq.property}

{{ui:hints.property}} Activez `u` ou `v`, et `\p{L}` reconnaît n’importe quelle lettre, `\p{Script=Cyrillic}`
n’importe quelle lettre cyrillique
([MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Regular_expressions/Unicode_character_class_escape#description)).

### Pourquoi les positions comptent-elles un émoji pour deux ? {#faq.positions}

Les positions et les colonnes sont comptées en unités de code UTF-16, comme JavaScript les compte, et un caractère hors
du plan multilingue de base, comme la plupart des émojis, en occupe deux
([MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String#utf-16_characters_unicode_code_points_and_grapheme_clusters)).
Sans `u` ni `v`, le point prend la moitié d’un tel caractère, et l’outil prévient : {{ui:hints.splitsPair}} Les lignes
sont comptées d’après le seul saut de ligne (line feed).

### Quelle taille de texte peut-il traiter ? {#faq.limits}

Un motif de {{facts.limits.MAX_PATTERN}} caractères au plus et un texte de {{facts.limits.MAX_TEXT}} au plus. Les
{{facts.limits.MAX_MATCHES}} premières correspondances sont trouvées et surlignées, et la ligne d’état signale quand il
y en a davantage ; le tableau en liste les {{facts.limits.MAX_TABLE_ROWS}} premières. Un remplacement porte quand même
sur toutes les correspondances, au-delà de celles listées, et son résultat peut atteindre
{{facts.limits.MAX_RESULT}} caractères.

### Mon texte est-il envoyé quelque part ? {#faq.sent}

Non. Le motif s’exécute dans un worker de l’onglet du navigateur, et le code de l’outil ne fait aucune requête réseau :
il fonctionne donc aussi hors connexion. Avec Pro, l’historique conserve le motif, les drapeaux, le texte et le
remplacement dans ce navigateur, en clair : un mot de passe principal ne les chiffre pas.

## Outils liés {#related}

{{facts.related}}

{{facts.checked}}
