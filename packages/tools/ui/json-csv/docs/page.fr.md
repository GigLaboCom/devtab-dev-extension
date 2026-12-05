---
title: Convertisseur JSON en CSV et CSV en JSON
description: 'Transformez un tableau JSON en CSV pour Excel ou Google Sheets, et du CSV en JSON. Les nombres restent tels qu’écrits, rien ne quitte votre ordinateur.'
draft: true
keywords: [json en csv, csv en json, convertir json en csv, json en excel, convertisseur csv en json, tsv en json, json to csv]
params:
  keyphrases: [json en csv, csv en json]
---

# JSON en CSV et CSV en JSON

{{facts.summary}}

{{media.demo}}

L’outil JSON et CSV transforme un tableau JSON en un tableau que s’ouvre un tableur, et un fichier CSV en JSON. Il
tourne dans l’onglet du navigateur et fonctionne hors ligne : les données ne sont jamais envoyées ailleurs.

Les nombres gardent les chiffres avec lesquels ils ont été écrits, un identifiant de 20 chiffres n’est donc pas
arrondi. Les colonnes suivent l’ordre dans lequel les clés apparaissent d’abord, et un objet imbriqué devient des
colonnes nommées avec des points, comme `address.city`.

## Comment ça marche {#how}

Choisissez {{ui:history.kinds.to-csv}} ou {{ui:history.kinds.to-json}}, puis collez le texte, ou ouvrez un fichier avec
{{ui:options.openFile}}. Un fichier `.json` passe à {{ui:history.kinds.to-csv}}, un fichier `.csv` ou `.tsv` à
{{ui:history.kinds.to-json}}. Le résultat apparaît aussitôt. Sous l’entrée, l’outil dit si l’entrée est valide, ou
donne la ligne et la colonne de la première erreur. Des notes sous le résultat donnent la taille du tableau et disent ce
que le CSV ne peut pas garder.

{{ui:options.swap}} met le résultat dans l’entrée et retourne le sens, avec le même séparateur. Une entrée jusqu’à
{{facts.limits.LIVE_INPUT}} caractères est convertie à chaque modification ; une plus grande attend {{ui:options.run}}
et est convertie dans un worker en arrière-plan. L’outil accepte jusqu’à {{facts.limits.MAX_INPUT}} caractères.

## Pas à pas {#steps}

### Du JSON au CSV et retour {#tour.main}

1. Collez un tableau JSON : chaque clé devient une colonne. {#step.main.paste}
2. {{ui:delimiters.semicolon}} pour un tableur qui lit les virgules décimales. {#step.main.delimiter}
3. {{ui:options.swap}} retransforme le CSV en JSON. {#step.main.swap}
4. {{ui:options.nest}} reconstruit l’objet imbriqué. {#step.main.nest}

### Ouvrir un fichier CSV d’un tableur {#tour.file}

1. Ouvrez un CSV : le séparateur est trouvé, un code postal garde son zéro initial. {#step.file.open}
2. Sans {{ui:options.detectTypes}}, chaque valeur reste une chaîne. {#step.file.types}

## Réglages {#settings}

{{facts.settings}}

- Le sens dans lequel l’outil convertit. Ouvrir un fichier le choisit pour cette visite seulement. {#setting.direction}
- En {{ui:history.kinds.to-csv}}, écrit les noms de colonnes comme première ligne. En {{ui:history.kinds.to-json}}, lit
  la première ligne comme les noms ; sans cela, chaque ligne devient un tableau. {#setting.header}
- Le caractère entre les champs du CSV que l’outil écrit. {#setting.csvDelimiter}
- Transforme un objet imbriqué en colonnes nommées avec des points. Désactivé, l’objet est écrit dans une seule cellule
  comme texte JSON. {#setting.csvFlatten}
- Ce qui termine chaque ligne du CSV. CRLF est ce que demande la norme CSV (RFC 4180). {#setting.csvNewline}
- Met chaque champ entre guillemets, pas seulement ceux qui en ont besoin. {#setting.csvQuoteAll}
- Une cellule qui commence par = + - @ ou une tabulation reçoit un ' devant, pour qu’un tableur la montre comme du
  texte et ne l’exécute pas comme une formule. {#setting.csvProtectFormulas}
- Ajoute une marque d’ordre des octets au début du fichier enregistré, pour qu’Excel le lise en UTF-8.
  {{kit:copy.copy}} n’est pas changé. {#setting.csvBom}
- Le séparateur du CSV que l’outil lit. {{ui:delimiters.auto}} le trouve d’après le texte et dit lequel il a choisi.
  {#setting.jsonDelimiter}
- Écrit les nombres et true ou false comme valeurs JSON. Un nombre avec un zéro initial, comme 01234, reste une chaîne.
  {#setting.jsonDetectTypes}
- Ce que devient une cellule vide : null, une chaîne vide, ou aucune clé du tout. {#setting.jsonEmpty}
- Transforme une colonne comme `address.city` en objet imbriqué. {#setting.jsonNest}
- Comment le résultat JSON est indenté, ou une seule ligne sans espaces. {#setting.jsonIndent}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Depuis le nouvel onglet {#new-tab}

{{facts.newTab}}

## Questions et réponses {#faq}

### Quel JSON peut-il transformer en CSV ? {#faq.shapes}

- Un tableau d’objets : chaque objet est une ligne, et les colonnes sont toutes leurs clés, dans l’ordre où chaque clé
  apparaît d’abord. Une clé qu’une ligne n’a pas est une cellule vide.
- Un objet : une ligne.
- Un tableau de tableaux : chaque tableau est une ligne telle quelle, et les lignes peuvent différer en longueur.
- Un tableau de valeurs simples : une colonne nommée `value`.

Tout autre JSON, comme un nombre au sommet, dit {{ui:reasons.rootShape}}. Les éléments du tableau doivent tous être du
même genre ; quand l’un diffère, l’outil nomme le genre du premier élément et de celui-ci, avec sa ligne et sa colonne.
Un tableau vide dit {{ui:notes.emptyArray}}

### Comment les objets et tableaux imbriqués sont-ils convertis ? {#faq.nested}

Avec {{ui:options.flatten}} activé, un objet imbriqué devient des colonnes nommées avec des points, à chaque niveau :
`address.city`, `address.geo.lat`. Un tableau va dans une seule cellule comme texte JSON compact, tel que `["a","b"]`, et
un objet vide `{}` aussi. Avec {{ui:options.flatten}} désactivé, un objet imbriqué est aussi du texte JSON dans une
seule cellule. Une ligne qui a à la fois une clé avec un point, comme `"a.b"`, et un objet imbriqué qui donne la même
colonne est une erreur, car une ligne ne peut pas avoir deux valeurs pour une colonne.

Au retour, {{ui:options.nest}} retransforme les colonnes à points en objets imbriqués. Le texte JSON d’un tableau est
relu comme une chaîne.

### Que signifient les messages d’erreur ? {#faq.messages}

Chaque erreur donne la ligne et la colonne ; appuyez dessus pour y placer le curseur.

- {{ui:reasons.unclosedQuote}} : un champ qui commence par `"` n’a pas de guillemet fermant, le reste du fichier ne
  serait donc qu’un champ. L’endroit nommé est le guillemet ouvrant.
- {{ui:reasons.textAfterQuote}} : en CSV, un guillemet dans un champ entre guillemets s’écrit deux fois
  ([RFC 4180, section 2](https://www.rfc-editor.org/rfc/rfc4180.html#section-2), règle 7).
- Une ligne avec plus de champs que la ligne d’en-tête est une erreur au début de cette ligne. Une ligne avec moins de
  champs n’en est pas une : ses cellules manquantes sont vides, et une note compte ces lignes.
- Une clé qui se répète dans un objet du JSON : une ligne ne peut pas avoir deux valeurs pour une colonne
  ([RFC 8259, section 4](https://www.rfc-editor.org/rfc/rfc8259.html#section-4)).
- Avec {{ui:options.nest}} activé, une colonne comme `a` à côté de `a.b` : `a` serait à la fois une valeur et un objet.
- Un JSON non valide reçoit les mêmes messages que {{tool:json}}.

### Comment choisit-il le séparateur ? {#faq.delimiter}

Le CSV qu’il écrit utilise {{ui:options.delimiter}} : {{facts.defaults.csvDelimiter}} par défaut, ou
{{ui:delimiters.semicolon}}, {{ui:delimiters.tab}} ou {{ui:delimiters.pipe}}. Un champ est mis entre guillemets quand il
contient ce séparateur, un guillemet ou un saut de ligne ; avec {{ui:delimiters.semicolon}}, une virgule décimale comme
`1,5` n’a donc pas besoin de guillemets.

En lisant du CSV avec {{ui:delimiters.auto}}, l’outil lit les premiers enregistrements avec chacun des quatre. Un
séparateur convient quand chacun de ces enregistrements a le même nombre de champs, au moins deux ; celui qui donne le
plus de champs l’emporte. Une note nomme le séparateur choisi. Quand aucun ne convient, elle dit {{ui:notes.fallback}}
Un fichier `.tsv` est lu avec {{ui:delimiters.tab}}.

### Pourquoi un nombre reste-t-il une chaîne dans le JSON ? {#faq.types}

Avec {{ui:options.detectTypes}} activé, une cellule ne devient un nombre JSON que si elle est écrite comme un nombre JSON
([RFC 8259, section 6](https://www.rfc-editor.org/rfc/rfc8259.html#section-6)). Ainsi `007` et un code postal comme
`01234` gardent leur zéro initial comme chaînes, de même que `+1`, `1,5`, `.5`, `1 000` et les dates. `true` et
`false`, aussi sous la forme `True`, `TRUE`, `False` et `FALSE`, deviennent les true et false JSON ; le texte `null`
reste une chaîne. Un nombre est copié avec ses chiffres tels qu’écrits, un identifiant de 20 chiffres n’est donc pas
arrondi. Avec {{ui:options.detectTypes}} désactivé, chaque cellule est une chaîne.

### Le CSV puis le retour me redonneront-ils le même JSON ? {#faq.roundtrip}

Pas toujours, et l’outil dit ce qui différera : une note sous le CSV liste ce que le CSV ne garde pas.

- `null`, une chaîne vide et une clé absente deviennent tous une cellule vide. Au retour, {{ui:options.emptyCells}}
  décide de ce que devient une cellule vide : {{ui:empties.null}}, {{ui:empties.string}} ou {{ui:empties.omit}}.
- Une chaîne qui ressemble à un nombre ou à true ou false, comme `"42"`, est relue comme tel.
- Un tableau, ou un objet avec {{ui:options.flatten}} désactivé, est relu comme une chaîne de texte JSON.
- L’imbrication ne revient qu’avec {{ui:options.nest}}.
- Une clé vide devient une colonne sans nom, relue comme `column_N`.

### Que fait {{ui:options.bom}} ? {#faq.bom}

Il met une marque d’ordre des octets, U+FEFF, au début du fichier que {{ui:options.save}} écrit, ce qui marque le texte
comme de l’UTF-8 ([RFC 3629, section 6](https://www.rfc-editor.org/rfc/rfc3629.html#section-6)). {{kit:copy.copy}} copie
le texte sans elle. À l’ouverture d’un fichier, l’outil ne lit que de l’UTF-8 ; un fichier dans un autre encodage dit
{{ui:status.notUtf8}} Une marque d’ordre des octets au début d’un CSV ou d’un JSON est ignorée.

### Quelle taille de fichier peut-il prendre ? {#faq.limits}

Jusqu’à {{facts.limits.MAX_INPUT}} caractères ; au-delà, {{ui:status.tooLarge max=MAX_INPUT}} Un fichier de plus
d’octets que cela n’est pas lu : {{ui:status.fileTooLarge max=MAX_INPUT}} Une entrée jusqu’à
{{facts.limits.LIVE_INPUT}} caractères est convertie à chaque modification. Une plus grande dit {{ui:status.large}} et
est convertie dans un worker en arrière-plan. Un JSON imbriqué plus profondément que {{facts.limits.MAX_DEPTH}} niveaux
est refusé, de même qu’un nom de colonne à points d’autant de niveaux avec {{ui:options.nest}} activé.

### Mes données sont-elles envoyées quelque part ? {#faq.sent}

Non. L’outil convertit dans l’onglet du navigateur, et son code ne fait aucune requête réseau : il fonctionne donc hors
ligne. Avec Pro, l’historique garde dans ce navigateur les tableaux jusqu’à {{facts.limits.LIVE_INPUT}} caractères, en
clair : un mot de passe principal ne les chiffre pas. Un tableau plus grand n’est pas gardé du tout, pas même ses
options.

### Quelles normes suit-il ? {#faq.standards}

[RFC 4180](https://www.rfc-editor.org/rfc/rfc4180.html) pour le CSV : un champ avec le séparateur, un guillemet ou un
saut de ligne est mis entre guillemets, un guillemet à l’intérieur est doublé, et les lignes se terminent par
{{facts.defaults.csvNewline}} sauf si vous choisissez LF dans {{ui:options.lineBreaks}}. À la lecture, il accepte aussi
les lignes terminées par LF ou CR seuls, saute les lignes vides, et garde les espaces autour d’une valeur comme partie de
celle-ci. [RFC 8259](https://www.rfc-editor.org/rfc/rfc8259.html) pour le JSON.

## Outils liés {#related}

{{facts.related}}

{{facts.checked}}
