---
title: Convertisseur de casse camelCase et snake_case
description: 'Convertissez des noms et du texte en camelCase, PascalCase, snake_case, kebab-case, Title Case et huit autres casses, ligne par ligne, dans un onglet.'
draft: true
keywords: [convertisseur de casse, convertir camelcase, camelcase en snake_case, snake case, kebab case, pascal case, title case, case converter]
params:
  keyphrases: [convertisseur de casse, camelcase en snake_case]
---

# Convertisseur de casse

{{facts.summary}}

{{media.demo}}

{{facts.title}} affiche un nom ou un texte dans treize casses à la fois, de camelCase à UPPER CASE, chacune avec son
propre bouton {{kit:copy.copy}}. Il n’y a rien à choisir : collez, et copiez la forme dont vous avez besoin.

Il fonctionne dans l’onglet du navigateur, hors ligne : le texte n’est envoyé nulle part.

## Comment ça marche {#how}

Tapez ou collez dans {{ui:panes.text}}. Chaque ligne est convertie séparément, si bien qu’une liste de noms reste une
liste. Un nom est découpé en mots aux espaces, à la ponctuation, aux `_ - . /` et là où la casse change ; des lettres en
capitales forment un seul mot, donc `XMLHttpRequest` donne `XML`, `Http` et `Request`, et un chiffre reste avec le mot
qui le précède.

Les formes construites à partir de mots suppriment la ponctuation entre eux. lower case et UPPER CASE ne changent que les
lettres et gardent tout le reste tel quel. Une ligne sans mot donne une forme vide, et son {{kit:copy.copy}} est
désactivé.

Un texte de {{facts.limits.LIVE_INPUT}} caractères au plus est converti au fil de la frappe ; un texte plus long, un
instant après l’arrêt de la frappe. L’outil accepte jusqu’à {{facts.limits.MAX_INPUT}} caractères.

## Pas à pas {#steps}

### Convertir un nom {#tour.main}

1. Collez un nom : toutes les casses s’affichent, les unes sous les autres. {#step.main.paste}
2. Title Case garde tel quel un mot en capitales : `XML Http Request`. {#step.main.title}
3. Chaque casse a son propre bouton {{kit:copy.copy}}. {#step.main.copy}

### Convertir une liste {#tour.lines}

{{media.shot.lines}}

1. Collez plusieurs noms, un par ligne : chaque ligne est convertie séparément. {#step.lines.paste}
2. {{kit:copy.copy}} prend toutes les lignes de la forme. {#step.lines.copy}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Questions et réponses {#faq}

### Quelle différence entre camelCase, PascalCase, snake_case et kebab-case ? {#faq.cases}

Ils assemblent les mêmes mots de façons différentes. Pour `user id` :

- {{logic:camelCase}} : le premier mot en minuscules, les autres avec une majuscule, rien entre eux : `userId`.
- {{logic:PascalCase}} : chaque mot avec une majuscule : `UserId`.
- {{logic:snake_case}} et {{logic:CONSTANT_CASE}} : mots reliés par `_`, en minuscules ou en majuscules : `user_id`,
  `USER_ID`.
- {{logic:kebab-case}}, {{logic:UPPER-KEBAB-CASE}} et {{logic:Train-Case}} : mots reliés par `-` : `user-id`, `USER-ID`,
  `User-Id`.
- {{logic:dot.case}} et {{logic:path/case}} : mots reliés par `.` ou `/` : `user.id`, `user/id`.
- {{logic:Title Case}} et {{logic:Sentence case}} : mots séparés par des espaces, pour du texte : `User Id`, `User id`.
- {{logic:lower case}} et {{logic:UPPER CASE}} : toute la ligne, avec seulement ses lettres changées.

L’outil les affiche toutes à la fois.

### Comment découpe-t-il un nom en mots ? {#faq.words}

Aux espaces, à la ponctuation, aux `_ - . /` et là où la casse change : `firstName` donne `first` et `Name`. Des
capitales à la suite forment un seul mot, et la dernière commence le mot suivant quand une minuscule la suit :
`XMLHttpRequest` donne `XML`, `Http` et `Request`. Un chiffre reste avec les lettres qui le précèdent : `base64Encode`
donne `base64` et `Encode`, et `v2Api` donne `v2` et `Api`. Des séparateurs au début ou à la fin, ou plusieurs à la
suite, ne produisent pas de mots vides : `_private` donne donc `private`.

### Que deviennent les sigles comme ID ou HTTP ? {#faq.acronyms}

Dans les formes pour le code, un sigle devient un mot comme les autres : `getID` donne `getId` en {{logic:camelCase}} et
`get_id` en {{logic:snake_case}} ; `HTTPServer` donne `httpServer` et `HttpServer`. {{logic:Title Case}} et
{{logic:Sentence case}} gardent un sigle en capitales : `Get ID`, `HTTP server`. Une ligne écrite tout en capitales n’est
pas conservée ainsi : `USE HTTP` donne `Use Http` en {{logic:Title Case}}.

### Quels mots Title Case laisse-t-il en minuscules ? {#faq.title}

À l’intérieur d’une ligne, les articles `a`, `an` et `the` ; les conjonctions `and`, `but`, `or`, `nor`, `for`, `so` et
`yet` ; et les prépositions courtes `as`, `at`, `by`, `in`, `of`, `off`, `on`, `per`, `to`, `up`, `via` et `vs`. Le
premier et le dernier mot reçoivent toujours une majuscule : `of mice and men` donne `Of Mice and Men`.
{{logic:Sentence case}} ne met une majuscule qu’au premier mot et n’ajoute pas de point final.

### Puis-je reconvertir du camelCase en snake_case ? {#faq.back}

Oui : collez le nom en camelCase, et {{logic:snake_case}} figure parmi les formes. Certains noms ne reviennent pas
exactement, car relier des mots sans rien entre eux fait perdre l’endroit où ils se rejoignaient : `a b c` en
{{logic:camelCase}} donne `aBC`, qui se relit `a` et `BC`, et `version 2` donne `version2`, un seul mot.

### Peut-il convertir une liste de noms d’un coup ? {#faq.lines}

Oui. Chaque ligne est convertie séparément, et les sauts de ligne restent où ils étaient, si bien qu’une liste reste une
liste. Les lignes vides restent aussi ; dans les formes construites à partir de mots, les espaces en début de ligne
disparaissent. {{kit:copy.copy}} prend toutes les lignes de la forme.

### Que deviennent les apostrophes, la ponctuation et les emoji ? {#faq.punctuation}

Les formes construites à partir de mots ne gardent que les mots. Une apostrophe à l’intérieur d’un mot reste dans
{{logic:Title Case}} et {{logic:Sentence case}}, et disparaît dans les formes pour le code : `don't` donne `DONT` en
{{logic:CONSTANT_CASE}}. Un emoji ou un autre signe entre des lettres sépare des mots : `foo😀bar` donne `fooBar`.
{{logic:lower case}} et {{logic:UPPER CASE}} ne changent que les lettres et gardent tout le reste, emoji compris.

### Fonctionne-t-il avec d’autres lettres que celles de l’anglais ? {#faq.unicode}

Oui. Les lettres de n’importe quelle écriture sont des caractères de mot, donc `привет мир` donne `приветМир` en
{{logic:camelCase}}. Les lettres sont changées selon les correspondances de casse d’Unicode, les mêmes dans toutes les
langues ([ECMA-262, String.prototype.toLowerCase](https://tc39.es/ecma262/#sec-string.prototype.tolowercase)) :
`istanbul` donne `ISTANBUL`, pas le `İSTANBUL` turc, et le grec `ΟΣ` donne `Ος` avec son sigma final. Les lettres sans
casse, comme le chinois, ne sont pas découpées selon la casse.

### Le texte que je colle est-il envoyé quelque part ? {#faq.sent}

Non. L’outil convertit dans l’onglet du navigateur, son code ne fait aucune requête réseau, et il fonctionne donc aussi
hors ligne. Avec Pro, l’historique garde dans ce navigateur le texte que vous avez tapé ou collé et la casse que vous
avez copiée ; les formes converties ne sont jamais conservées, elles sont recalculées à partir du texte.

### Quelle quantité de texte accepte-t-il ? {#faq.limits}

Jusqu’à {{facts.limits.MAX_INPUT}} caractères ; au-delà, l’outil affiche {{ui:messages.tooLarge max=MAX_INPUT}} Jusqu’à
{{facts.limits.LIVE_INPUT}} caractères sont convertis au fil de la frappe, un texte plus long un instant après l’arrêt de
la frappe.

## Outils liés {#related}

{{facts.related}}

{{facts.checked}}
