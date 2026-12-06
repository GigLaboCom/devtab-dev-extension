---
title: JSON vers types TypeScript, Go, Rust et Python
description: 'Générez des interfaces TypeScript, structs Go, structs Rust serde ou TypedDict Python depuis un exemple JSON. L’exemple ne quitte jamais votre ordinateur.'
draft: true
keywords:
  [json vers typescript, json vers go, json vers rust, json vers python, json to typescript, json to go, json to rust, json to python, json to interface, json to struct, typeddict, générer des types à partir de json]
params:
  keyphrases: [json vers typescript, json to go struct]
---

# JSON vers types TypeScript, Go, Rust et Python

{{facts.summary}}

{{media.demo}}

JSON to Code lit un exemple de JSON, comme une réponse d’API ou une entrée de journal, et écrit les déclarations de types
qui le décrivent : des interfaces TypeScript, des structs Go avec des balises `json`, des structs Rust pour `serde`, ou
un `TypedDict` Python. Il s’exécute dans l’onglet du navigateur et fonctionne hors ligne : l’exemple n’est envoyé nulle
part.

Les types viennent de l’exemple seul. Un entier reste un entier et une fraction devient un flottant : un identifiant de
20 chiffres est donc un entier non signé de 64 bits en Go et en Rust, et non un nombre arrondi. Les chaînes restent des
chaînes, même quand elles ressemblent à des dates.

## Comment ça marche {#how}

Collez ou tapez du JSON dans {{ui:panes.sample}}. Les déclarations apparaissent aussitôt dans {{ui:panes.result}}. Chaque
objet imbriqué devient un type à part, nommé d’après sa clé ; le type du haut est nommé par {{ui:options.rootType}}.
Choisissez le langage dans {{ui:options.language}} ; {{ui:options.declaration}} et {{ui:options.export}} ne valent que
pour TypeScript et gardent leurs valeurs quand un autre langage est choisi.

Plusieurs valeurs JSON à la suite, comme JSON Lines, sont des exemples d’un même type. Une clé qui manque à certaines
devient facultative, et une valeur `null` dans certaines permet à son type d’accepter `null` ; une note sous le résultat
indique combien d’exemples ont été fusionnés. Les commentaires et les virgules finales sont acceptés, comme dans un
fichier de configuration. Quand l’exemple n’est pas du JSON valide, la ligne en dessous donne la ligne et la colonne de
l’erreur ; appuyez dessus pour y placer le curseur.

Un exemple de jusqu’à {{facts.limits.LIVE_INPUT}} caractères est lu à chaque modification. Un exemple plus grand attend
{{ui:options.generate}} (Ctrl+Entrée) et est lu dans un worker en arrière-plan, la page reste donc réactive. L’outil
accepte jusqu’à {{facts.limits.MAX_INPUT}} caractères.

## Pas à pas {#steps}

### D’un exemple à des structs Go {#tour.main}

1. Collez du JSON : ses types TypeScript apparaissent aussitôt. {#step.main.paste}
2. {{ui:options.rootType}} nomme le type du haut. {#step.main.root}
3. Choisissez Go pour des structs avec balises json. {#step.main.go}
4. {{kit:copy.copy}} récupère le résultat. {#step.main.copy}

### Plusieurs exemples {#tour.merge}

{{media.shot.merged}}

1. Collez deux exemples : une clé qui manque à l’un devient facultative. {#step.merge.samples}
2. Désactivez {{ui:options.export}} pour retirer le mot export. {#step.merge.export}

## Réglages {#settings}

{{facts.settings}}

- Le langage du résultat : interfaces TypeScript, structs Go avec balises `json`, structs Rust avec attributs `serde`,
  ou classes Python `TypedDict`. {#setting.language}
- TypeScript uniquement : écrire chaque objet comme une `interface` ou comme un alias `type`. {#setting.declaration}
- TypeScript uniquement : placer `export` devant chaque déclaration. {#setting.exportTypes}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Questions et réponses {#faq}

### Comment choisit-il le type d’un nombre ? {#faq.numbers}

D’après le nombre tel qu’il est écrit, et non d’après sa valeur en JavaScript. Un nombre entier est un entier de 64
bits : `int64` en Go, `i64` en Rust, `int` en Python. Un nombre entier au-delà de la plage signée de 64 bits qui tient
dans un entier non signé, comme `12345678901234567890`, est `uint64` en Go et `u64` en Rust. Un nombre avec une
fraction ou un exposant, dont `1.0` et `2e3`, est un flottant : `float64`, `f64`, `float` ; il en va de même d’un nombre
entier trop grand pour les deux. Quand une clé contient plusieurs sortes de nombres selon les exemples, le plus large
l’emporte. TypeScript n’a qu’un seul type pour tous, `number`.

### Pourquoi un champ est-il facultatif, ou pourquoi accepte-t-il null ? {#faq.optional}

Plusieurs exemples, comme des valeurs JSON à la suite ou les objets d’un même tableau, sont fusionnés en un seul type.
Une clé qui manque à certains devient facultative : `?` en TypeScript, `omitempty` dans la balise Go, `Option` avec
`skip_serializing_if` en Rust, `NotRequired` en Python. Une valeur `null` dans certains permet au type d’accepter
`null` : `| null` en TypeScript, un pointeur en Go, `Option` en Rust, `| None` en Python. Les deux cas restent
distincts, car une clé absente et une clé à `null` sont des JSON différents. Une note sous le résultat indique combien
d’exemples ont été fusionnés.

### Quel type reçoit un tableau vide, un objet vide ou un tableau mixte ? {#faq.empty}

Un tableau vide ne dit rien de ses éléments : c’est `unknown[]` en TypeScript, `[]any` en Go,
`Vec<serde_json::Value>` en Rust et `list[Any]` en Python. Un objet vide est une table : `Record<string, unknown>`,
`map[string]any`, `serde_json::Map<String, serde_json::Value>`, `dict[str, Any]`. Des valeurs de plusieurs sortes au même
endroit forment une union en TypeScript et en Python, comme `(string | number | boolean | null)[]`, et une valeur
quelconque en Go et en Rust (`any`, `serde_json::Value`). Quand un autre exemple a des éléments ou des clés au même
endroit, le vide ne décide de rien : ajouter un exemple plus complet donne donc un vrai type.

### Pourquoi une date est-elle une chaîne ? {#faq.dates}

JSON n’a pas de type date : ses valeurs sont des objets, des tableaux, des nombres, des chaînes, `true`, `false` et
`null` ([RFC 8259, section 3](https://www.rfc-editor.org/rfc/rfc8259.html#section-3)). Une date est une chaîne, et
l’outil la garde en chaîne, même quand elle ressemble à `2026-11-19T10:00:00Z`. Il ne devine pas d’après l’apparence
d’une chaîne : les identifiants, les UUID et les valeurs d’énumération sont donc des chaînes aussi.

### Quelle est la différence entre interface et type ? {#faq.declaration}

En TypeScript, {{ui:options.declaration}} écrit chaque objet soit comme `interface Root { … }`, soit comme l’alias
`type Root = { … };`. Les champs sont les mêmes dans les deux cas. Une racine qui n’est pas un objet avec des clés, comme
un tableau, est toujours un alias `type`. {{ui:options.export}} place `export` devant chaque déclaration.

### Comment les types sont-ils nommés ? {#faq.names}

Le type du haut est nommé par {{ui:options.rootType}}, en PascalCase, et vaut `Root` quand le champ est vide. Chaque
objet imbriqué est un type nommé d’après sa clé : `owner` donne `Owner`. L’élément d’un tableau prend le singulier de la
clé du tableau : `categories` donne `Category` et `addresses` donne `Address`, ou `Item` ajouté quand il n’y a pas de
singulier simple : `data` donne `DataItem`. Deux objets de même nom et de même structure partagent un seul type ; deux
objets différents sont numérotés, `User` et `User2`. Go écrit ses sigles en majuscules, comme `ID` et `URL`.

### Que deviennent les clés qui ne sont pas des noms valides dans le langage ? {#faq.keys}

La clé JSON est toujours conservée telle quelle. TypeScript met une telle clé entre guillemets : `"first-name": string`.
Go fabrique un nom de champ à partir de ses mots, `FirstName`, et garde la clé dans la balise `json`. Rust fabrique un
champ en snake case, `first_name`, avec `#[serde(rename = "first-name")]`, et écrit un mot-clé comme identifiant brut,
tel que `r#type`. Python passe à la forme fonctionnelle de `TypedDict`, qui accepte n’importe quelle chaîne comme clé.

### Que signifient les messages sous l’exemple ? {#faq.messages}

- Une ligne et une colonne avec un message : l’exemple n’est pas du JSON valide à cet endroit ; appuyez dessus pour y
  placer le curseur. Les messages sont ceux de {{tool:json}}, par exemple {{logic:unexpected end of input}} quand un
  objet ou un tableau n’est pas fermé. Les commentaires et les virgules finales ne sont pas des erreurs ici.
- Une clé en double : une clé se répète dans un même objet. Le type suit sa dernière valeur, comme le fait `JSON.parse`.
- {{ui:messages.large}} L’exemple dépasse {{facts.limits.LIVE_INPUT}} caractères : il est donc lu à votre demande.
- {{ui:messages.tooLarge max=MAX_INPUT}}

### Quelle taille d’exemple peut-il traiter ? {#faq.limits}

Jusqu’à {{facts.limits.MAX_INPUT}} caractères. Jusqu’à {{facts.limits.LIVE_INPUT}} caractères sont lus à chaque
modification ; un exemple plus grand attend {{ui:options.generate}} et est lu dans un worker en arrière-plan, la page
reste donc réactive.

### Mon JSON est-il envoyé quelque part ? {#faq.sent}

Non. Les types sont écrits dans l’onglet du navigateur, le code de l’outil ne fait aucune requête réseau et il
fonctionne hors ligne. Avec Pro, l’historique conserve les exemples dans ce navigateur, en clair : un mot de passe
principal ne les chiffre pas.

## Outils associés {#related}

{{facts.related}}

{{facts.checked}}
