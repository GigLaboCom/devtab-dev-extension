---
title: 'Échappement de chaînes : JSON, JS, Python, C'
description: 'Échappez du texte pour un littéral de chaîne, ou retransformez \n, \" et \u en texte, selon JSON, JavaScript, Python ou C. Rien ne quitte l’onglet.'
draft: true
keywords: [échapper une chaîne, déséchapper une chaîne, échappement json, escape string, unescape string, json escape, json unescape, antislash, littéral de chaîne, échapper les guillemets]
params:
  keyphrases: [échapper une chaîne, déséchapper une chaîne]
---

# Échappement et déséchappement de chaînes

{{facts.summary}}

{{media.demo}}

{{facts.title}} écrit un texte tel qu’il apparaît à l’intérieur d’un littéral de chaîne, ou relit un littéral pour en
refaire du texte. Les sauts de ligne, les tabulations, les guillemets et les antislashs reçoivent les séquences
d’échappement du langage choisi, et une erreur indique la ligne et la colonne de la séquence incorrecte.

L’outil fonctionne dans l’onglet du navigateur, hors ligne : le texte n’est envoyé nulle part.

## Comment ça marche {#how}

Choisissez {{ui:options.escape}} ou {{ui:options.unescape}}, puis le {{ui:options.dialect}} : JSON, JavaScript, Python
ou C / C++. Chacun a son propre jeu de séquences, et le résultat est ce que ce langage écrirait ou lirait lui-même. Tapez
ou collez dans {{ui:panes.input}} ; le résultat apparaît dans {{ui:panes.result}} au fil de la frappe.

En mode {{ui:options.unescape}}, une séquence que le dialecte ne connaît pas est une erreur, affichée sous la saisie avec
sa ligne et sa colonne, et le résultat reste vide. Quand la séquence existe dans un autre dialecte, le message dit
lequel. Python garde une séquence inconnue avec son antislash, comme le fait Python, et une note sous le résultat le
signale.

{{ui:options.swap}} place le résultat dans la saisie et passe à l’autre mode, pour vérifier que le texte revient
identique. Une saisie de {{facts.limits.LIVE_INPUT}} caractères au plus est traitée au fil de la frappe ; une saisie plus
longue l’est un instant après l’arrêt de la frappe, dans un worker en arrière-plan. L’outil accepte jusqu’à
{{facts.limits.MAX_INPUT}} caractères.

## Pas à pas {#steps}

### Échapper un texte et le retrouver {#tour.main}

1. Collez un texte : le saut de ligne et les guillemets sont échappés pour JSON. {#step.main.paste}
2. {{ui:options.nonAscii}} écrit € sous la forme `€`. {#step.main.ascii}
3. {{ui:options.swap}} déséchappe le résultat : c’est le texte du départ. {#step.main.swap}

### Une séquence inachevée {#tour.unescape}

{{media.shot.error}}

1. `\u` veut quatre chiffres hex : l’erreur donne la ligne et la colonne. {#step.unescape.broken}
2. Ajoutez le chiffre manquant, et le résultat apparaît. {#step.unescape.fix}

## Réglages {#settings}

{{facts.settings}}

- {{ui:options.escape}} transforme un texte en l’intérieur d’un littéral. {{ui:options.unescape}} relit un littéral
  pour en refaire du texte. {#setting.mode}
- Les règles de quel langage suivre : quelles séquences sont écrites et lesquelles sont lues. {#setting.dialect}
- En mode {{ui:options.escape}}, le guillemet qui reçoit un antislash et qui, avec {{ui:options.withQuotes}}, entoure le
  résultat. Seuls JavaScript et Python ont un choix ; un nouveau dialecte part du guillemet double. {#setting.quote}
- En mode {{ui:options.escape}}, écrit chaque caractère au-delà de U+007F sous forme de séquence, de sorte que le
  résultat est de l’ASCII pur. {#setting.nonAscii}
- {{ui:options.escape}} met des guillemets autour du résultat. {{ui:options.unescape}} attend la saisie entre guillemets
  et les retire. {#setting.withQuotes}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Depuis le nouvel onglet {#new-tab}

{{facts.newTab}}

## Questions et réponses {#faq}

### Quels caractères JSON échappe-t-il ? {#faq.json}

Une chaîne JSON doit échapper le guillemet, l’antislash et les caractères de contrôle de U+0000 à U+001F
([RFC 8259, section 7](https://www.rfc-editor.org/rfc/rfc8259.html#section-7)). Avec JSON en mode
{{ui:options.escape}}, l’outil écrit `\"`, `\\`, les formes courtes `\b`, `\f`, `\n`, `\r` et `\t`, et `\u` suivi de
quatre chiffres hexadécimaux pour les autres caractères de contrôle, comme `\u0007`. Tout le reste est laissé tel quel :
le résultat est ce que
[JSON.stringify](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/JSON/stringify) de
JavaScript écrit entre ses guillemets. {{ui:options.withQuotes}} met les guillemets autour.

### Pourquoi la barre oblique est-elle parfois échappée ? {#faq.slash}

JSON autorise `\/` sans l’exiger : `/` ne fait pas partie des caractères qui doivent être échappés
([RFC 8259, section 7](https://www.rfc-editor.org/rfc/rfc8259.html#section-7)). L’outil n’écrit jamais `\/`, et en mode
{{ui:options.unescape}} il relit `\/` comme `/`, en JSON et en JavaScript. Python garde `\/` avec son antislash, et
C / C++ ne le connaît pas.

### Comment écrire € ou un emoji sous forme de séquence ? {#faq.unicode}

Activez {{ui:options.nonAscii}} : chaque caractère au-delà de U+007F devient une séquence, et le résultat est de l’ASCII
pur : avec JSON, € devient `€`. Chaque dialecte écrit `café 😀` à sa façon :

- JSON et JavaScript : `café 😀`. Un caractère au-delà de U+FFFF donne deux séquences `\u`, une paire
  de demi-codets.
- Python : `caf\xe9 \U0001f600`.
- C / C++ : `caf\303\251 \360\237\230\200`, les octets UTF-8 du caractère en octal.

En mode {{ui:options.unescape}}, l’outil relit ces séquences pour retrouver les caractères.

### Que signifie « unknown escape » ? {#faq.unknown}

La saisie contient un antislash devant un caractère pour lequel le dialecte choisi n’a pas de séquence. L’erreur donne la
ligne, la colonne et la séquence, et indique dans quels autres dialectes c’en est une : `\x41` avec JSON donne
`unknown escape "\x" in JSON. It is an escape in JavaScript, Python, C / C++.` JSON ne connaît que `\"`, `\\`, `\/`,
`\b`, `\f`, `\n`, `\r`, `\t` et `\u` suivi de quatre chiffres hexadécimaux
([RFC 8259, section 7](https://www.rfc-editor.org/rfc/rfc8259.html#section-7)), donc `\'` est une erreur en JSON.
C / C++ refuse aussi une séquence inconnue. JavaScript lit tout autre caractère après un antislash comme ce caractère
lui-même, donc `\q` vaut `q`
([ECMA-262, String Literals](https://tc39.es/ecma262/#sec-literals-string-literals)).

### Pourquoi Python garde-t-il une séquence inconnue avec son antislash ? {#faq.python}

Python garde lui-même telle quelle une séquence qu’il ne connaît pas : `\d` reste un antislash suivi d’un `d`. L’outil
fait de même, et une note sous le résultat liste les séquences conservées, pour que vous les voyiez.

### Que signifient les autres messages d’erreur ? {#faq.messages}

Chaque erreur donne la ligne et la colonne de l’antislash, et le résultat reste vide tant qu’elle n’est pas corrigée.

- {{ui:errors.u4}} : `\u` est suivi de moins de quatre chiffres hexadécimaux, comme `\u00e`.
- {{ui:errors.loneBackslash}} : le dernier caractère est un antislash sans rien à échapper.
- {{ui:errors.jsonLineBreak}} : JavaScript, Python et C / C++ lisent un antislash devant un saut de ligne comme une
  continuation de ligne ; JSON, non.
- {{ui:errors.octalJs}} : `\101` ou `\8` en JavaScript, où les séquences octales ne sont pas permises.
- {{ui:errors.u8}} : en Python et en C / C++, `\U` prend exactement huit chiffres hexadécimaux, comme `\U0001F600`.
- {{ui:errors.named}} : le `\N{BULLET}` de Python désigne un caractère par son nom, et l’outil ne sait pas lire les
  noms.
- {{ui:errors.xByte}} et {{ui:errors.octalByte}} : en C / C++, une telle séquence vaut un octet.
- Avec {{ui:options.withQuotes}} activé en mode {{ui:options.unescape}}, une saisie qui ne commence pas et ne finit pas
  par le même guillemet du dialecte est une erreur.

### En quoi les échappements JSON, JavaScript, Python et C diffèrent-ils ? {#faq.dialects}

Chaque dialecte écrit ce que ce langage écrit lui-même :

- JSON : seulement les séquences que JSON possède, et le guillemet double.
- JavaScript : aussi `\v`, `\0`, et `\x` suivi de deux chiffres hexadécimaux pour les autres caractères de contrôle ; le
  guillemet peut être {{ui:quotes.double}}, {{ui:quotes.single}} ou {{ui:quotes.backtick}}, et dans un gabarit `${` est
  échappé aussi.
- Python : parmi les formes courtes, seulement `\t`, `\n` et `\r`, et `\x` pour les autres caractères de contrôle ; le
  guillemet peut être {{ui:quotes.double}} ou {{ui:quotes.single}}.
- C / C++ : les formes courtes avec `\a`, les autres caractères de contrôle en trois chiffres octaux, et le guillemet
  double.

En mode {{ui:options.unescape}}, les dialectes lisent aussi différemment : voir les séquences inconnues plus haut.

### Quelle différence entre {{ui:options.escape}} et {{ui:options.unescape}} ? {#faq.modes}

{{ui:options.escape}} transforme un texte en l’intérieur d’un littéral de chaîne ; il accepte n’importe quel texte et ne
produit aucune erreur. {{ui:options.unescape}} relit un littéral pour en refaire du texte et nomme la première séquence
qu’il ne sait pas lire. {{ui:options.swap}} place le résultat dans la saisie et passe à l’autre mode : le texte revient
identique.

### Le texte que je colle est-il envoyé quelque part ? {#faq.sent}

Non. L’outil échappe et déséchappe dans l’onglet du navigateur, son code ne fait aucune requête réseau, et il fonctionne
donc aussi hors ligne. En mode {{ui:options.unescape}}, l’outil lit lui-même les séquences : votre texte n’est jamais
exécuté comme du code. Avec Pro, l’historique garde dans ce navigateur le texte, les options et le résultat, en clair :
un mot de passe maître ne les chiffre pas.

### Quelle quantité de texte accepte-t-il ? {#faq.limits}

Jusqu’à {{facts.limits.MAX_INPUT}} caractères ; au-delà, l’outil affiche {{ui:messages.tooLarge max=MAX_INPUT}} Jusqu’à
{{facts.limits.LIVE_INPUT}} caractères sont traités au fil de la frappe. Une saisie plus longue est traitée un instant
après l’arrêt de la frappe, dans un worker en arrière-plan, si bien que la page continue de répondre.

## Outils liés {#related}

{{facts.related}}

{{facts.checked}}
