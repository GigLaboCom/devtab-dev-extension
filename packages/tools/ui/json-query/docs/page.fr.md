---
title: Testeur de JSONPath (RFC 9535)
description: 'Exécutez une requête JSONPath (RFC 9535) sur un document JSON : chaque résultat avec son chemin et sa valeur telle qu’écrite. Rien ne quitte votre ordinateur.'
draft: true
keywords: [jsonpath, testeur jsonpath, évaluateur jsonpath, requête json, rfc 9535, filtre jsonpath, extraire d’un json, jsonpath tester]
params:
  keyphrases: [testeur jsonpath, évaluateur jsonpath]
---

# Testeur de JSONPath (RFC 9535)

{{facts.summary}}

{{media.demo}}

JSON Query exécute une requête JSONPath sur un document JSON et liste chaque nœud qu’elle sélectionne : son chemin
normalisé et sa valeur. Le langage de requête est celui que définit la RFC 9535, avec ses cinq fonctions : length(),
count(), match(), search() et value(). L’outil tourne dans l’onglet du navigateur et fonctionne hors ligne : le
document n’est jamais envoyé ailleurs.

Les valeurs sont montrées comme le document les écrit. Les nombres sont comparés exactement : un identifiant de 20
chiffres n’est ni arrondi ni confondu avec son voisin, et une clé qui se répète est gardée.

## Comment ça marche {#how}

Collez un document dans {{ui:fields.document}} et saisissez une requête dans {{ui:fields.query}}. Il n’y a pas de bouton
à presser : la requête s’exécute un instant après la fin de la saisie, et {{ui:fields.results}} liste les nœuds dans
l’ordre que donne la RFC 9535, chacun avec son {{ui:table.path}} et sa {{ui:table.value}} sur une ligne.

La requête est contrôlée à chaque touche. Une erreur nomme sa position, l’endroit est marqué sous le champ, et un clic
sur le message le sélectionne. Tant que la requête n’est pas de nouveau valide, les résultats de la dernière requête
valide restent, et la ligne au-dessus le dit.

{{ui:options.copyValues}} copie chaque valeur comme un tableau JSON indenté de deux espaces ; {{ui:options.copyPaths}}
copie les chemins, un par ligne. Les deux prennent tous les résultats, pas seulement les lignes montrées. Les icônes de
chaque ligne copient un chemin ou une valeur.

La requête s’exécute dans un worker en arrière-plan, la page reste donc réactive. Une requête qui dure plus de
{{facts.limits.TIMEOUT_MS}} ms est arrêtée ; un bouton à côté du message l’exécute une fois de plus avec une limite
plus longue.

## Pas à pas {#steps}

### Sélectionner des valeurs dans un document {#tour.main}

1. Collez un document JSON dans {{ui:fields.document}}. {#step.main.document}
2. Saisissez une requête : chaque résultat, avec chemin et valeur. {#step.main.query}
3. Un filtre garde ce qui passe un test : les livres à moins de 10. {#step.main.filter}
4. {{ui:options.copyValues}} copie les valeurs en JSON. {#step.main.copy}

### Grands nombres, comparés exactement {#tour.exact}

{{media.shot.exact}}

1. Deux identifiants, un chiffre d’écart. {#step.exact.document}
2. Le filtre en retient un ; une note dit que les nombres restent tels qu’écrits. {#step.exact.query}
3. La valeur copiée est le nombre tel qu’écrit, non arrondi. {#step.exact.copy}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Depuis le nouvel onglet {#new-tab}

{{facts.newTab}}

## Questions et réponses {#faq}

### Quel langage de requête utilise-t-il ? {#faq.language}

JSONPath tel que le définit la [RFC 9535](https://www.rfc-editor.org/rfc/rfc9535.html), le standard entier : sa
grammaire, les règles pour les arguments de fonction ([section 2.4.3](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.4.3))
et ses cinq fonctions, length(), count(), match(), search() et value(). L’outil passe chaque cas de la suite de tests de
conformité de la RFC 9535, les requêtes valides comme les invalides. Il ne lit aucun autre langage de requête : un
filtre jq ou une expression JMESPath est une erreur. Le document est du JSON strict
([RFC 8259](https://www.rfc-editor.org/rfc/rfc8259.html)).

### Comment filtrer par une valeur ? {#faq.filter}

Avec un sélecteur de filtre, `[?…]` ([RFC 9535, section 2.3.5](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.3.5)) :
`$.store.book[?@.price < 10]` garde les livres à moins de 10, et `@` est l’élément testé. Une chaîne se met entre
guillemets simples ou doubles : `[?@.author == 'Tolkien']`. Les conditions se joignent avec `&&` et `||`, `!` nie, et les
parenthèses groupent, si bien que l’ancienne forme `[?(@.price < 10)]` fonctionne aussi. `[?@.isbn]` garde les éléments
qui ont la clé, `[?!@.isbn]` ceux qui ne l’ont pas. Il n’y a pas d’opérateur `contains` ou `in` :
`[?search(@.title, 'Ring')]` trouve une partie d’une chaîne, et `[?@.tags[?@ == 'red']]` garde les éléments dont le
tableau contient la valeur. Des valeurs de types différents ne sont jamais égales : `13 == '13'` est faux.

### Pourquoi ne puis-je pas comparer @.* ou @..price dans un filtre ? {#faq.singular}

Une comparaison prend une valeur de chaque côté : la RFC 9535 n’autorise donc qu’une requête qui sélectionne au plus un
nœud : des noms et des index, comme `@.price` ou `@[0]`
([section 2.3.5.1](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.3.5.1)). Un joker, `..`, une tranche ou une liste
de sélecteurs peuvent en sélectionner plusieurs, et l’outil dit {{ui:errors.notComparable}}. Pour tester si l’un d’eux
correspond, imbriquez un filtre : `[?@.tags[?@ == 'red']]`. Pour tester combien il y en a, utilisez count() :
`[?count(@.tags[*]) > 2]`.

### Que signifient les messages d’erreur ? {#faq.messages}

L’outil nomme la position de la première erreur et la marque sous le champ. Les plus fréquentes :

- {{ui:errors.useEq}} : `=` seul n’est pas un opérateur, pas plus que `=~` d’autres bibliothèques JSONPath ; un motif va
  dans match() ou search().
- {{ui:errors.useAnd}} et {{ui:errors.useOr}} : `&` et `|` seuls ne sont pas des opérateurs.
- {{ui:errors.dollarStart}} : chaque requête commence par `$`.
- {{ui:errors.atOutsideFilter}}
- {{ui:errors.literalsLowercase}}
- {{ui:errors.literalAlone}}
- {{ui:errors.notComparison}}
- {{ui:errors.spacesBefore}} et {{ui:errors.spacesAfter}} : la RFC 9535 n’autorise aucune espace autour d’une requête.

Tant que la requête n’est pas de nouveau valide, les résultats de la dernière requête valide restent.

### Comment obtenir la longueur d’un tableau ou compter les résultats ? {#faq.count}

Une requête JSONPath sélectionne des nœuds du document ; elle ne calcule pas un nombre. L’outil dit combien de résultats
donne une requête, donc `$.store.book[*]` montre le nombre de livres. length() et count() fonctionnent dans un filtre :
`[?length(@.tags) > 2]` garde les éléments de plus de deux étiquettes
([RFC 9535, sections 2.4.4 et 2.4.5](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.4.4)). `$.store.book.length`
n’est pas la longueur : il sélectionne un membre nommé `length`, et ne donne aucun résultat s’il n’y en a pas.

### Comment obtenir le dernier élément d’un tableau ? {#faq.last}

Avec un index négatif : `$.store.book[-1]` est le dernier livre, `[-2]` celui d’avant. Une tranche en prend plusieurs :
`[-2:]` les deux derniers, `[0:3]` les trois premiers
([RFC 9535, sections 2.3.3 et 2.3.4](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.3.3)). L’expression de script
`[(@.length-1)]` des anciens articles sur JSONPath ne fait pas partie de la RFC 9535 : l’outil dit qu’il attendait un
sélecteur à cet endroit.

### Comment sélectionner une clé avec un point ou une espace, ou voir les noms des clés ? {#faq.names}

Écrivez le nom entre crochets et guillemets : `$['a.b']`, `$['first name']` ; dans les guillemets, les échappements
sont ceux d’une chaîne JSON ([RFC 9535, section 2.3.1](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.3.1)). La
RFC 9535 sélectionne des valeurs, pas des noms : il n’y a donc pas de sélecteur de noms de clés comme `~`. Le
{{ui:table.path}} de chaque résultat se termine plutôt par son nom : `$.config.*` liste les membres de `config`, et
{{ui:options.copyPaths}} copie leurs chemins, un par ligne. Les chemins sont les chemins normalisés de la
[section 2.7](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.7), comme `$['store']['book'][0]`.

### Pourquoi match() avec \d ne trouve-t-il rien ? {#faq.regex}

match() et search() prennent une I-Regexp ([RFC 9485](https://www.rfc-editor.org/rfc/rfc9485.html)), un petit langage de
motifs que toute implémentation de JSONPath peut exécuter de la même façon. Il n’a ni `\d`, ni `\w`, ni `\s`, ni groupes
`(?:…)`, ni quantificateurs paresseux. Un motif hors de lui n’est pas une erreur : la fonction est fausse pour chaque
nœud, et une note sous la requête nomme la raison, comme {{logic:\d is not part of it (write [0-9])}}. match() teste la
chaîne entière et search() une partie quelconque
([RFC 9535, sections 2.4.6 et 2.4.7](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.4.6)) ; `.` correspond à tout
caractère sauf un saut de ligne.

### Quelle taille de document peut-il prendre ? {#faq.limits}

Jusqu’à {{facts.limits.MAX_DOCUMENT}} caractères ; au-delà l’outil dit {{ui:status.documentTooLong max=MAX_DOCUMENT}} Une
requête fait jusqu’à {{facts.limits.MAX_QUERY}} caractères et {{facts.limits.MAX_NESTING}} niveaux de profondeur. Les
{{facts.limits.MAX_ROWS}} premiers résultats sont montrés ; les boutons de copie les prennent tous, jusqu’à
{{facts.limits.MAX_COPY}} caractères. Une requête qui sélectionne plus de {{facts.limits.MAX_NODES}} nœuds s’arrête avec
un message, et une qui dure plus de {{facts.limits.TIMEOUT_MS}} ms est arrêtée : un bouton à côté du message l’exécute
une fois de plus avec une limite de {{facts.limits.LONG_TIMEOUT_MS}} ms.

### Le JSON que je colle est-il envoyé quelque part ? {#faq.sent}

Non. La requête s’exécute dans un worker en arrière-plan de l’onglet du navigateur, et le code de l’outil ne fait aucune
requête réseau : il fonctionne donc hors ligne. Avec Pro, l’historique garde le document et la requête dans ce
navigateur, en clair : un mot de passe principal ne les chiffre pas.

## Outils liés {#related}

{{facts.related}}

{{facts.checked}}
