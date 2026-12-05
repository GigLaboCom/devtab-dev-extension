---
title: Convertisseur YAML en JSON et JSON en YAML
description: 'Convertissez du YAML en JSON et du JSON en YAML dans un onglet. Les erreurs nomment ligne et colonne, les ancres sont développées, rien n’est envoyé.'
draft: true
keywords: [yaml en json, json en yaml, convertisseur yaml, validateur yaml, analyseur yaml, convertir du yaml, yaml to json]
params:
  keyphrases: [yaml en json, json en yaml]
---

# Convertisseur YAML en JSON et JSON en YAML

{{facts.summary}}

{{media.demo}}

L’outil YAML et JSON convertit du YAML en JSON et du JSON en YAML au fil de la frappe. Il lit le YAML 1.2 ou 1.1,
développe les ancres et les clés de fusion, transforme plusieurs documents YAML en un tableau JSON, et nomme la ligne et
la colonne d’une erreur.

Il tourne dans l’onglet du navigateur, dans un worker en arrière-plan, et fonctionne hors ligne : le texte n’est jamais
envoyé ailleurs. Les nombres restent tels qu’écrits, un identifiant de 20 chiffres n’est donc pas arrondi, et les clés
gardent leur ordre.

## Comment ça marche {#how}

Choisissez le sens en haut, puis collez ou saisissez dans le volet de gauche, ou ouvrez un fichier .yaml, .yml ou .json
avec {{ui:options.openFile}}. Le résultat apparaît à droite, et la ligne sous l’entrée dit si le texte est valide. Une
erreur nomme sa ligne et sa colonne ; appuyez dessus pour y placer le curseur.

Une entrée jusqu’à {{facts.limits.LIVE_INPUT}} caractères est convertie au fil de la frappe. Une plus grande attend
{{ui:options.run}} (Ctrl+Entrée), et {{ui:options.cancel}} l’arrête. L’outil accepte jusqu’à
{{facts.limits.MAX_INPUT}} caractères.

JSON n’a ni commentaires, ni ancres, ni étiquettes, ni styles YAML. Des notes sous le résultat disent ce qui n’a pas été
repris, que des alias ont été développés, combien de documents sont devenus un tableau, et quels nombres un double
JavaScript ne peut pas tenir exactement.

Du JSON au YAML, une chaîne qu’un analyseur YAML 1.1 lirait comme autre chose, comme « yes » ou « on », est écrite entre
guillemets, pour que les analyseurs plus anciens la relisent comme la même chaîne.

{{ui:options.swap}} met le résultat dans l’entrée et retourne le sens. {{kit:copy.copy}} et {{ui:options.save}} prennent
le résultat.

## Pas à pas {#steps}

### Convertir, minifier, inverser {#tour.main}

1. Collez du YAML : il devient du JSON au fil de la frappe. {#step.main.paste}
2. {{ui:options.minified}} dans {{ui:options.indent}} : JSON sur une seule ligne. {#step.main.minify}
3. {{ui:options.swap}} retransforme le résultat en YAML. {#step.main.swap}

### Ancres et clés de fusion {#tour.anchors}

1. Chaque alias est développé et chaque clé de fusion appliquée ; les clés propres du service l’emportent.
   {#step.anchors.merge}

### Une erreur {#tour.error}

{{media.shot.error}}

1. Une clé mal alignée : l’outil nomme la ligne et la colonne. {#step.error.indent}

## Réglages {#settings}

{{facts.settings}}

- Dans quel sens le texte est converti. {{ui:options.swap}} le retourne et emporte le résultat. {#setting.direction}
- Comment le YAML est lu. YAML 1.1 lit yes, no, on et off comme des booléens et 010 comme un nombre octal, comme le font
  les analyseurs plus anciens. Une directive %YAML dans le document l’emporte sur ce réglage. {#setting.version}
- L’indentation du JSON en espaces, une tabulation, ou {{ui:options.minified}} : une ligne sans espaces.
  {#setting.jsonIndent}
- L’indentation du YAML en espaces, du JSON au YAML. {#setting.yamlIndent}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Depuis le nouvel onglet {#new-tab}

{{facts.newTab}}

## Questions et réponses {#faq}

### Pourquoi mon YAML est-il invalide ? {#faq.invalid}

L’outil nomme la ligne et la colonne de la première erreur, et combien il y en a d’autres ; appuyez sur l’erreur pour y
placer le curseur. Le message est celui de l’analyseur YAML lui-même, en anglais. Les causes habituelles :

- Une tabulation utilisée pour l’indentation : YAML n’indente qu’avec des espaces
  ([YAML 1.2.2, section 6.1](https://yaml.org/spec/1.2.2/#61-indentation-spaces)).
- Des clés d’un même mapping qui ne commencent pas à la même colonne.
- Une valeur avec `: ` dedans, comme dans `a: b: c` : mettez une telle valeur entre guillemets.
- Un guillemet ou un `[` qui n’est jamais fermé.
- La même clé deux fois dans un mapping : les clés doivent être uniques
  ([YAML 1.2.2, section 3.2.1.3](https://yaml.org/spec/1.2.2/#3213-node-comparison)).

### Que signifient les erreurs propres à l’outil ? {#faq.errors}

Certains YAML valides n’ont pas de forme JSON, et l’outil s’arrête plutôt que de changer les données :

- `.inf` et `.nan` : les nombres JSON sont finis ([RFC 8259, section 6](https://www.rfc-editor.org/rfc/rfc8259.html#section-6)).
- {{ui:errors.complexKey}}
- Deux clés qui diffèrent en YAML mais sont le même texte en JSON, comme `1` et `"1"`.
- Un alias sans ancre avant lui, ou qui pointe dans le nœud qui le contient : JSON n’a pas de cycles.
- {{ui:errors.mergeNeedsMaps}}
- Une valeur qui ne convient pas à son étiquette, comme `!!int "abc"`.
- Des alias qui se développent en trop de nœuds : l’outil y voit une bombe d’alias et s’arrête.

Du JSON au YAML, le JSON est lu strictement : {{logic:trailing comma}} ou {{logic:comments are not allowed in JSON}}
l’arrêtent, et une clé qui se répète est refusée, car YAML exige des clés uniques.

### Pourquoi yes devient-il true, ou 010 devient-il 8 ? {#faq.booleans}

Cela dépend de {{ui:options.version}}. YAML 1.2, par défaut, ne lit que `true` et `false` comme booléens ([YAML 1.2.2,
section 10.3.2](https://yaml.org/spec/1.2.2/#1032-tag-resolution)) : `yes`, `no`, `on`, `off` et `y` restent des
chaînes, `010` est le nombre 10 et `0o10` est 8. YAML 1.1, que suivent beaucoup d’analyseurs plus anciens, lit `yes`,
`no`, `on`, `off` et `y` comme des booléens ([booléens YAML 1.1](https://yaml.org/type/bool.html)) : le code de pays
`NO` devient donc `false` ; là, `010` est le nombre octal 8, `0b101` est 5 et `1:20` est 80. Une directive `%YAML` dans
le document l’emporte sur le réglage. Les clés restent telles qu’écrites dans les deux versions, et une valeur entre
guillemets est toujours une chaîne. Du JSON au YAML, une chaîne comme `"yes"`, `"on"`, `"010"` ou `"2024-01-15"` est
écrite entre guillemets, pour que les analyseurs YAML 1.1 et 1.2 la relisent comme la même chaîne.

### Changera-t-il mes nombres, mes dates ou l’ordre des clés ? {#faq.numbers}

Non. Les nombres sont copiés tels qu’écrits : `12345678901234567890` n’est pas arrondi, `1.50` reste `1.50` et `1e400`
reste tel quel. Quand un nombre ne peut pas être tenu exactement par un double, une note dit que `JSON.parse` en
JavaScript le changerait. Un nombre écrit sous une forme que JSON n’a pas est réécrit chiffre pour chiffre : `0x1F`
devient `31` et `.5` devient `0.5`. Les clés gardent leur ordre, même celles qui ressemblent à des nombres. Des dates
comme `2024-01-15` restent des chaînes dans les deux versions de YAML.

### Comment les chaînes sur plusieurs lignes sont-elles converties ? {#faq.multiline}

Comme le disent les styles de bloc YAML ([YAML 1.2.2, section 8.1](https://yaml.org/spec/1.2.2/#81-block-scalar-styles)) :
`|` garde chaque saut de ligne, la chaîne JSON a donc `\n` entre les lignes ; `>` replie les lignes en une seule, jointes
par des espaces ; `|-` retire le saut de ligne final. Du JSON au YAML, une chaîne de plusieurs lignes est écrite comme un
bloc `|`, et une longue ligne n’est jamais coupée.

### Comment les ancres, alias et clés de fusion sont-ils convertis ? {#faq.anchors}

JSON n’a pas de références : chaque alias `*name` devient donc une copie du nœud que marque son ancre `&name`
([YAML 1.2.2, section 3.2.2.2](https://yaml.org/spec/1.2.2/#3222-anchors-and-aliases)), et chaque clé de fusion `<<`
([clé de fusion](https://yaml.org/type/merge.html)) est appliquée dans les deux versions de YAML : les clés propres du
mapping l’emportent sur les clés fusionnées, et dans `<<: [*a, *b]` le mapping le plus tôt l’emporte. Une note dit
{{ui:notes.aliasesExpanded}}

### Que perd-on quand le YAML devient du JSON ? {#faq.lost}

{{ui:notes.lostInJson}} Une étiquette de YAML lui-même, comme `!!str` ou `!!int`, est appliquée. Une étiquette
personnalisée, comme `!Ref` ou `!Sub` dans un modèle CloudFormation, est abandonnée et sa valeur gardée comme du YAML
simple ; une note nomme la première avec sa ligne et sa colonne. `!!binary` reste son texte Base64. Plusieurs documents
séparés par `---` deviennent un tableau JSON avec un élément par document, et un document vide est `null`. Un texte avec
seulement des commentaires donne {{ui:messages.noDocument}}

### Le JSON est-il du YAML valide ? {#faq.json}

Oui pour YAML 1.2, qui a été fait sur-ensemble strict de JSON ([YAML 1.2.2, section 1.2](https://yaml.org/spec/1.2.2/#12-yaml-history)) :
du JSON collé dans YAML → JSON se convertit tel quel. Dans l’autre sens, le YAML écrit à partir de JSON est relu comme
les mêmes données par les analyseurs YAML 1.2 et YAML 1.1.

### Quelle taille de fichier peut-il convertir ? {#faq.limits}

Jusqu’à {{facts.limits.MAX_INPUT}} caractères, ou un fichier d’autant d’octets ; au-delà l’outil dit
{{ui:messages.tooLarge max=MAX_INPUT}} Un fichier plus grand : {{ui:messages.fileTooLarge max=MAX_INPUT}} Jusqu’à
{{facts.limits.LIVE_INPUT}} caractères sont convertis au fil de la frappe. Une entrée plus grande dit
{{ui:messages.large}} et {{ui:options.cancel}} arrête une conversion en cours. Une imbrication plus profonde que
{{facts.limits.MAX_DEPTH}} niveaux l’arrête. Un résultat trop grand pour être montré est résumé par sa taille et ses
lignes ; {{kit:copy.copy}} et {{ui:options.save}} le prennent quand même en entier.

### Le YAML que je colle est-il envoyé quelque part ? {#faq.sent}

Non. La conversion s’exécute dans un worker en arrière-plan de l’onglet du navigateur, son code ne fait aucune requête
réseau, et elle fonctionne hors ligne. Un fichier que vous ouvrez est lu dans l’onglet et doit être en UTF-8 :
{{ui:messages.notUtf8}} Avec Pro, l’historique garde ce que vous convertissez dans ce navigateur, en clair : un mot de
passe principal ne le chiffre pas, les secrets d’un fichier de configuration sont donc gardés tels qu’écrits.

## Outils liés {#related}

{{facts.related}}

{{facts.checked}}
