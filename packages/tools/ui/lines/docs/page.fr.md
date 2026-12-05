---
title: 'Trier, dédoublonner et nettoyer des lignes'
description: 'Triez des lignes, supprimez doublons et vides, rognez, filtrez, numérotez et joignez une liste dans un onglet. Neuf étapes, un résultat ; rien n’est envoyé.'
draft: true
keywords:
  [trier des lignes, supprimer les doublons, supprimer les lignes en double, tri naturel, supprimer les lignes vides, numéroter des lignes, joindre des lignes, compter les occurrences, sort lines, remove duplicate lines]
params:
  keyphrases: [trier des lignes, supprimer les doublons]
---

# Trier, dédoublonner et nettoyer des lignes de texte

{{facts.summary}}

{{media.demo}}

Lines prend une liste, comme des adresses, des identifiants, des noms de fichiers ou des lignes de journal, et la fait
passer par les étapes que vous activez : découper, rogner, filtrer, supprimer les lignes vides, gérer les doublons,
trier, ajouter un préfixe et un suffixe, numéroter, joindre. Il s’exécute dans l’onglet du navigateur et fonctionne hors
ligne : le texte n’est jamais envoyé nulle part.

## Comment ça marche {#how}

Collez ou tapez le texte dans {{ui:panes.input}}. Le résultat apparaît aussitôt dans {{ui:panes.result}} et suit chaque
modification. Chaque étape sous {{ui:steps.title}} est une case à cocher avec ses options ; les étapes sont appliquées
de haut en bas, dans l’ordre où la page les montre. Avec toutes les étapes désactivées, le résultat est l’entrée.

Les étapes qui changent le nombre de lignes, {{ui:steps.split}}, {{ui:steps.filter}}, {{ui:steps.blank}} et
{{ui:steps.duplicates}}, indiquent combien de lignes elles ont ajoutées ou retirées. Sous le résultat, l’outil indique
combien de lignes sont entrées et combien sont sorties. {{ui:panes.useAsInput}} place le résultat dans l’entrée et
désactive toutes les étapes, pour une seconde passe dans un autre ordre.

Un texte de jusqu’à {{facts.limits.LIMITS.liveLines}} lignes et {{facts.limits.LIMITS.liveChars}} caractères est traité
à chaque modification. Un texte plus grand est traité dans un worker en arrière-plan {{facts.limits.SETTLE_MS}} ms après
la dernière modification, la page reste donc réactive. L’outil accepte jusqu’à {{facts.limits.LIMITS.maxLines}} lignes
et {{facts.limits.LIMITS.maxChars}} caractères.

## Pas à pas {#steps}

### Nettoyer une liste d’adresses {#tour.main}

1. Collez une liste, un élément par ligne. {#step.main.paste}
2. {{ui:steps.trim}} retire les espaces aux deux bouts. {#step.main.trim}
3. {{ui:steps.duplicates}} supprime les répétitions et les compte. {#step.main.duplicates}
4. {{ui:steps.order}} trie le reste de A à Z. {#step.main.order}

### Ordre naturel {#tour.natural}

{{media.shot.natural}}

1. Collez des noms de fichiers. {#step.natural.paste}
2. {{ui:steps.order}} les trie caractère par caractère : file10 avant file2. {#step.natural.order}
3. {{ui:choices.sortBy.natural}} lit les nombres comme des nombres. {#step.natural.natural}

### Une liste pour SQL {#tour.sql}

{{media.shot.joined}}

1. Collez des ID, un par ligne. {#step.sql.paste}
2. Activez {{ui:steps.affix}}. {#step.sql.affix}
3. Mettez une apostrophe dans {{ui:options.prefix}}. {#step.sql.prefix}
4. Et une dans {{ui:options.suffix}}. {#step.sql.suffix}
5. {{ui:steps.join}} : la liste pour un IN (…) SQL. {#step.sql.join}

## Réglages {#settings}

{{facts.settings}}

- Découpe chaque ligne à un séparateur : une liste séparée par des virgules devient un élément par ligne.
  {#setting.splitEnabled}
- Le séparateur auquel {{ui:steps.split}} découpe. {#setting.splitOn}
- Le séparateur pour {{ui:choices.splitOn.custom}}, pris tel quel. {#setting.splitCustom}
- Retire les espaces, les tabulations et autres caractères blancs aux extrémités de chaque ligne. {#setting.trimEnabled}
- Quelles extrémités {{ui:steps.trim}} nettoie. {#setting.trimEnds}
- Réduit aussi chaque suite d’espaces à l’intérieur d’une ligne à un seul espace. {#setting.trimCollapse}
- Garde ou retire les lignes qui contiennent un texte. Le texte lui-même n’est pas enregistré. {#setting.filterEnabled}
- Si {{ui:steps.filter}} garde ou retire les lignes qui correspondent. {#setting.filterMode}
- Distingue les majuscules des minuscules quand {{ui:steps.filter}} cherche son texte. {#setting.filterMatchCase}
- Retire les lignes vides et les lignes composées uniquement d’espaces. {#setting.blankEnabled}
- Toutes les lignes vides, ou seulement la deuxième et les suivantes de chaque série. {#setting.blankMode}
- Trouve les lignes qui se répètent n’importe où dans la liste, pas seulement côte à côte. {#setting.duplicatesEnabled}
- Ce qu’il faut garder : la première de chaque ligne, seulement les lignes qui se répètent, seulement celles qui ne se
  répètent pas, ou chaque ligne une fois avec le nombre de fois où elle apparaît et une tabulation devant.
  {#setting.duplicatesMode}
- Traite Apple et apple comme la même ligne. {#setting.duplicatesIgnoreCase}
- Traite comme la même ligne celles qui ne diffèrent que par des espaces et des tabulations.
  {#setting.duplicatesIgnoreWhitespace}
- Trie, inverse ou mélange les lignes. {#setting.orderEnabled}
- {{ui:choices.orderKind.sort}}, {{ui:choices.orderKind.reverse}} ou {{ui:choices.orderKind.shuffle}}. Un mélange reste
  identique pendant que vous modifiez d’autres étapes ; {{ui:options.shuffleAgain}} en tire un nouveau.
  {#setting.orderKind}
- Comment {{ui:choices.orderKind.sort}} compare les lignes : comme du texte, avec les nombres à l’intérieur lus comme des
  nombres, par le nombre du début, par longueur, ou par point de code Unicode (l’ordre de `LC_ALL=C sort`). Les lignes
  jugées égales gardent leur ordre. {#setting.orderSort}
- Trie à partir de la fin : de Z à A, le plus grand nombre d’abord. {#setting.orderDescending}
- Pour {{ui:choices.sortBy.alphabetical}} et {{ui:choices.sortBy.natural}} : quand deux lignes ne diffèrent que par la
  casse, celle avec la majuscule passe en premier. {#setting.orderUppercaseFirst}
- Ajoute un texte avant et après chaque ligne. {#setting.affixEnabled}
- Le texte avant chaque ligne, pris tel quel. {#setting.affixPrefix}
- Le texte après chaque ligne, pris tel quel. {#setting.affixSuffix}
- Met un numéro au début de chaque ligne. {#setting.numberEnabled}
- Ce qui suit le numéro. {#setting.numberFormat}
- Le premier numéro. {#setting.numberStart}
- Aligne les numéros quand ils n’ont pas la même largeur. {#setting.numberPad}
- Joint toutes les lignes en une seule, avec un séparateur entre elles. {#setting.joinEnabled}
- Le séparateur que {{ui:steps.join}} place entre les lignes. {#setting.joinWith}
- Le séparateur pour {{ui:choices.joinWith.custom}}, pris tel quel. {#setting.joinCustom}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Questions et réponses {#faq}

### Supprime-t-il les doublons sans trier, et pas seulement les voisins ? {#faq.duplicates}

{{ui:steps.duplicates}} trouve une ligne qui se répète n’importe où dans la liste, pas seulement à côté de sa jumelle, et
garde la première de chacune à sa place : l’ordre reste ce qu’il était, sauf si {{ui:steps.order}} est aussi activé.
{{ui:options.ignoreCase}} et {{ui:options.ignoreWhitespace}} élargissent ce qui compte comme la même ligne ; la première
graphie est conservée. Des lignes qui se ressemblent mais s’écrivent avec des points de code différents, comme `é` en un
seul caractère ou en `e` suivi d’un accent, comptent comme identiques. {{ui:choices.duplicatesMode.count}} écrit chaque
ligne une fois avec le nombre de fois où elle apparaît et une tabulation devant.

### Pourquoi file10 vient-il avant file2 ? {#faq.natural}

{{ui:choices.sortBy.alphabetical}} compare les lignes comme du texte, caractère par caractère, et `1` vient avant `2`.
{{ui:choices.sortBy.natural}} lit les nombres à l’intérieur d’une ligne comme des nombres.

### Quelle est la différence entre les ordres de tri ? {#faq.sort}

- {{ui:choices.sortBy.alphabetical}} : l’ordre d’un dictionnaire, avec
  [`Intl.Collator`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Collator) du
  navigateur réglé sur l’anglais, il est donc le même dans toutes les langues du navigateur. Les majuscules et les
  minuscules comptent comme la même lettre, sauf si {{ui:options.uppercaseFirst}} est activé.
- {{ui:choices.sortBy.natural}} : pareil, avec les nombres à l’intérieur de la ligne lus comme des nombres.
- {{ui:choices.sortBy.numeric}} : par le nombre au début de la ligne. Les lignes qui ne commencent pas par un nombre
  passent après les autres, dans leur ordre, dans les deux sens.
- {{ui:choices.sortBy.length}} : par nombre de caractères.
- {{ui:choices.sortBy.codepoint}} : par point de code Unicode, l’ordre de `LC_ALL=C sort` : les majuscules avant les
  minuscules.

Les lignes jugées égales gardent leur ordre. {{ui:choices.direction.descending}} inverse la comparaison.

### Conserve-t-il les fins de ligne Windows ? {#faq.endings}

Une ligne se termine à `\r\n`, `\n` ou à un `\r` isolé : un texte venu de Windows, de Linux ou d’un vieux Mac est donc lu
de la même façon. Le résultat a `\n` entre ses lignes ; un saut de ligne à la fin de l’entrée reste à la fin du
résultat. U+2028, U+2029, un saut de page et une tabulation verticale ne terminent pas une ligne.

### Le mélange est-il aléatoire ? {#faq.shuffle}

Oui. {{ui:choices.orderKind.shuffle}} est le mélange de Fisher-Yates avec le générateur aléatoire cryptographique du
navigateur ([`crypto.getRandomValues`](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues)) :
chaque ordre est également probable, et les lignes identiques ne sont pas gardées ensemble. Un mélange reste identique
pendant que vous modifiez d’autres étapes ; {{ui:options.shuffleAgain}} en tire un nouveau.

### Dans quel ordre les étapes sont-elles appliquées ? {#faq.order}

Toujours de haut en bas, dans l’ordre où la page les montre : {{ui:steps.split}}, {{ui:steps.trim}},
{{ui:steps.filter}}, {{ui:steps.blank}}, {{ui:steps.duplicates}}, {{ui:steps.order}}, {{ui:steps.affix}},
{{ui:steps.number}}, {{ui:steps.join}}. Les lignes sont donc rognées avant la recherche des doublons, et triées avant
d’être numérotées. Pour un autre ordre, appuyez sur {{ui:panes.useAsInput}} : le résultat devient l’entrée, toutes les
étapes sont désactivées, et vous pouvez faire une seconde passe.

### {{ui:steps.filter}} accepte-t-il une expression régulière ? {#faq.filter}

Non. {{ui:steps.filter}} garde ou retire les lignes qui contiennent son texte tel qu’il est écrit, majuscules et
minuscules confondues sauf si {{ui:options.matchCase}} est activé. {{tool:regexp}} teste une expression régulière.

### Quelle quantité de texte peut-il traiter ? {#faq.limits}

Jusqu’à {{facts.limits.LIMITS.maxLines}} lignes et {{facts.limits.LIMITS.maxChars}} caractères ; un découpage qui
donnerait plus de lignes est aussi refusé. Jusqu’à {{facts.limits.LIMITS.liveLines}} lignes et
{{facts.limits.LIMITS.liveChars}} caractères sont traités à chaque modification. Un texte plus grand est traité dans un
worker en arrière-plan {{facts.limits.SETTLE_MS}} ms après la dernière modification, la page reste donc réactive.

### Mon texte est-il envoyé quelque part ? {#faq.sent}

Non. Les étapes s’exécutent dans l’onglet du navigateur, le code de l’outil ne fait aucune requête réseau et il
fonctionne hors ligne. Avec Pro, l’historique conserve les lignes dans ce navigateur, en clair : un mot de passe
principal ne les chiffre pas.

## Outils associés {#related}

{{facts.related}}

{{facts.checked}}
