---
title: Générateur et décodeur d’UUID et d’ULID
description: 'Générez des UUID v4, v7, v5 et v3 ou des ULID, un ou mille à la fois, et inspectez-en un : sa version, sa variante et l’heure qu’il contient. Dans l’onglet.'
draft: true
keywords: [générateur d’uuid, uuid v4, uuid v7, générateur d’ulid, décodeur d’uuid, générateur de guid, uuid v5, uuid generator]
params:
  keyphrases: [générateur d’uuid, décodeur d’uuid]
---

# Générateur et décodeur d’UUID et d’ULID

{{facts.summary}}

{{media.demo}}

L’outil UUID / ULID crée des identifiants et les lit. {{ui:generate.title}} crée des UUID des versions 4, 7, 5 et 3, l’UUID
nul et l’UUID max, et des ULID, un à la fois ou par lot. {{ui:inspect.title}} lit un UUID ou un ULID que vous collez :
sa version, sa variante, l’heure qu’il contient et les mêmes 128 bits écrits de l’autre façon.

Il tourne dans l’onglet du navigateur et fonctionne hors ligne. Les bits aléatoires viennent du générateur
cryptographique du navigateur, et rien n’est envoyé.

## Comment ça marche {#how}

Choisissez ce qu’il faut créer dans {{ui:generate.type}}. Pour {{ui:types.v4}}, {{ui:types.v7}} et {{ui:types.ulid}}, un
nouveau lot est créé à l’ouverture de l’outil, quand vous changez le type ou {{ui:generate.count}}, et quand vous
appuyez sur {{ui:generate.generate}}. {{ui:generate.format}} et {{ui:generate.uppercase}} réécrivent les identifiants
montrés et n’en créent pas de nouveaux. {{ui:generate.copy}}, ou {{ui:generate.copyAll}} pour un lot, les copie un par
ligne.

UUID v7 et ULID commencent par l’heure en millisecondes : ils se trient donc dans l’ordre où ils ont été créés. Sur une
page, chaque nouvel UUID v7 est plus grand que le précédent, même dans la même milliseconde.

{{ui:types.v5}} et {{ui:types.v3}} sont créés à partir d’un {{ui:generate.namespace}} et d’un {{ui:generate.name}} : la
même paire donne toujours le même UUID. {{ui:types.nil}} et {{ui:types.max}} sont les deux valeurs fixes de la RFC 9562.

Collez un identifiant dans {{ui:inspect.paste}} : avec ou sans tirets, entre accolades, avec le préfixe urn:uuid:, en
toute casse. Le tableau nomme son genre, sa version et sa variante, montre l’heure d’un UUID v1, v6, v7 et d’un ULID en
UTC, en heure locale et par rapport à maintenant, et donne le même identifiant comme ULID ou comme UUID. Une mauvaise
longueur ou un mauvais caractère est nommé avec sa position.

## Pas à pas {#steps}

### Un lot d’UUID v7, puis un inspecté {#tour.main}

1. Choisissez {{ui:types.v7}}. {#step.main.type}
2. Créez-en cinq : ils se trient dans l’ordre de création. {#step.main.count}
3. {{ui:generate.copyAll}} les copie, un par ligne. {#step.main.copy}
4. Collez-en un dans {{ui:inspect.title}} : il montre quand il a été créé. {#step.main.inspect}

### UUID fondés sur un nom {#tour.named}

{{media.shot.v5}}

1. Choisissez {{ui:types.v5}} : l’espace de noms et le nom apparaissent. {#step.named.type}
2. Le même espace de noms et le même nom donnent toujours le même UUID. {#step.named.name}
3. {{ui:types.v3}} utilise MD5 au lieu de SHA-1 ; v5 est préféré. {#step.named.md5}

## Réglages {#settings}

{{facts.settings}}

- Ce qui est créé. {{ui:types.v4}} fait 122 bits aléatoires ; {{ui:types.v7}} et {{ui:types.ulid}} commencent par
  l’heure ; {{ui:types.v5}} et {{ui:types.v3}} viennent d’un espace de noms et d’un nom. {#setting.type}
- Combien d’identifiants d’un type aléatoire sont créés à la fois, un par ligne. {#setting.count}
- Comment un UUID est écrit : avec tirets, sans eux, entre accolades, ou comme une URN. Un ULID n’a qu’une seule forme.
  {#setting.format}
- Écrit les chiffres hex d’un UUID en majuscules. Le préfixe urn:uuid: reste en minuscules. {#setting.uppercase}
- L’espace de noms d’UUID v5 et v3 : l’un des quatre que définit la RFC 9562, ou le vôtre. {#setting.namespace}
- Votre propre espace de noms, un UUID, utilisé avec {{ui:namespaces.custom}}. Il est retenu pour la prochaine fois.
  {#setting.customNamespace}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Depuis le nouvel onglet {#new-tab}

{{facts.newTab}}

## Questions et réponses {#faq}

### Quelle différence entre UUID v4, UUID v7 et ULID ? {#faq.modes}

{{ui:types.v4}} fait 122 bits aléatoires et rien d’autre
([RFC 9562, section 5.4](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.4)). {{ui:types.v7}} commence par l’heure
en millisecondes dans ses 48 premiers bits, puis un compteur et des bits aléatoires
([RFC 9562, section 5.7](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.7)). {{ui:types.ulid}} a les mêmes 48 bits
d’heure et 80 bits aléatoires, écrits en 26 caractères. Comme l’heure vient en premier, UUID v7 et ULID se trient dans
l’ordre où ils ont été créés, comme texte et comme octets, ce qui garde les nouvelles clés d’une base de données proches
les unes des autres dans un index
([RFC 9562, section 6.11](https://www.rfc-editor.org/rfc/rfc9562.html#section-6.11)). Sur une page, chaque nouvel UUID v7
est plus grand que le précédent, même dans la même milliseconde ; un ULID créé dans la même milliseconde est le
précédent plus un.

### Deux UUID peuvent-ils être identiques ? {#faq.collision}

Un UUID v4 fait 122 bits aléatoires venant de
[`crypto.getRandomValues`](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues) du navigateur, un
générateur cryptographiquement sûr, comme le demande la RFC 9562
([section 6.9](https://www.rfc-editor.org/rfc/rfc9562.html#section-6.9)). Une répétition est possible en principe, et la
RFC demande de peser ce qu’elle coûterait dans votre application
([section 6.7](https://www.rfc-editor.org/rfc/rfc9562.html#section-6.7)). Les UUID v7 et ULID créés sur une page ne se
répètent jamais : chacun est plus grand que le précédent. UUID v5 et v3 se répètent exprès : le même espace de noms et le
même nom donnent le même UUID.

### Comment fonctionnent UUID v5 et v3 ? {#faq.named}

Ils hachent un {{ui:generate.namespace}} et un {{ui:generate.name}} : SHA-1 pour v5, MD5 pour v3
([RFC 9562, section 5.5](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.5) et
[section 5.3](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.3)). La même paire donne toujours le même UUID :
l’espace de noms DNS et `www.example.com` donnent `2ed6657d-e927-568b-95e1-2665a8aea6a2`, l’exemple de la
[RFC 9562, annexe A.4](https://www.rfc-editor.org/rfc/rfc9562.html#appendix-A.4). Le nom est pris tel que saisi, en
UTF-8 : une espace devant donne un autre UUID. DNS, URL, OID et X.500 sont les espaces de noms de la
[section 6.6](https://www.rfc-editor.org/rfc/rfc9562.html#section-6.6) ; avec {{ui:namespaces.custom}}, tout UUID est un
espace de noms, et tout le reste dit {{ui:errors.namespace}} {{ui:generate.v3Hint}}

### Un GUID est-il la même chose qu’un UUID ? {#faq.guid}

Oui. La RFC 9562 définit les UUID, aussi appelés GUID ([section 1](https://www.rfc-editor.org/rfc/rfc9562.html#section-1)).
L’outil lit un GUID entre accolades et en majuscules, et en écrit un avec {{ui:formats.braces}} et
{{ui:generate.uppercase}}.

### Quelle est la longueur d’un UUID, et est-il en majuscules ou en minuscules ? {#faq.format}

128 bits, écrits en 32 chiffres hex, ou 36 caractères avec les quatre tirets
([RFC 9562, section 4](https://www.rfc-editor.org/rfc/rfc9562.html#section-4)). Majuscules, minuscules et casse mixte
sont le même UUID. {{ui:generate.format}} l’écrit en {{ui:formats.standard}}, {{ui:formats.noHyphens}},
{{ui:formats.braces}} ou {{ui:formats.urn}} avec `urn:uuid:`, et {{ui:generate.uppercase}} ne change que les chiffres
hex. {{ui:types.nil}} est tout à zéro et {{ui:types.max}} tout à un
([sections 5.9](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.9) et
[5.10](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.10)). Un ULID fait 26 caractères sous une seule forme.

### Peut-on tirer l’heure d’un UUID ? {#faq.time}

D’un UUID v1, v6 et v7 et d’un ULID, oui. Collez-le dans {{ui:inspect.title}} : la ligne {{ui:inspect.rows.time}} montre
quand il a été créé, en UTC, en heure locale et par rapport à maintenant. UUID v1 et v6 comptent des intervalles de 100
nanosecondes depuis le 1582-10-15 ([RFC 9562, section 5.1](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.1)) ;
UUID v7 et ULID comptent des millisecondes depuis 1970. Pour v1 et v6, l’outil montre aussi la
{{ui:inspect.rows.clockSequence}} et le {{ui:inspect.rows.node}}. UUID v4 n’a pas d’heure : sa ligne
{{ui:inspect.rows.fields}} dit {{ui:inspect.values.fields.random}}. Pour v5 et v3 : {{ui:inspect.values.fields.nameBased}}

### Peut-il transformer un UUID en ULID et inversement ? {#faq.convert}

Oui : les deux font 128 bits. {{ui:inspect.title}} montre {{ui:inspect.rows.asUlid}} pour un UUID et
{{ui:inspect.rows.asUuid}} pour un ULID, chacun avec un bouton de copie. {{ui:inspect.notes.asUlid}} Pour un ULID dont
les bits ne forment pas un UUID v7, la note dit {{ui:inspect.notes.asUuid}}

### Que signifient les messages de {{ui:inspect.title}} ? {#faq.messages}

- Une mauvaise longueur : un UUID fait 36 caractères avec tirets ou 32 sans, un ULID en fait 26. L’outil dit combien il
  en a reçu. Les espaces aux bords, le préfixe `urn:uuid:` et les accolades sont d’abord retirés.
- Un tiret manquant ou un caractère qui n’est pas un chiffre hex est nommé avec sa position, comptée à partir de 1.
- Un ULID utilise le Base32 de Crockford, sans les lettres I, L, O et U ; un autre caractère est nommé avec sa position.
- {{ui:inspect.errors.ulidFirst}}
- {{ui:inspect.errors.onePerLine}} Le texte a plus d’une ligne.

### Combien peut-il en créer à la fois ? {#faq.limits}

Jusqu’à {{facts.limits.MAX_COUNT}} dans un lot ; sinon {{ui:errors.count max=MAX_COUNT}} Le nom d’UUID v5 et v3 prend
jusqu’à {{facts.limits.MAX_NAME}} caractères. Deux messages sont rares : {{ui:errors.ulidOverflow}} Les 80 bits
aléatoires d’un ULID sont incrémentés dans une même milliseconde, et le compte a dépassé sa fin.
{{ui:errors.clockRange}} Les 48 bits d’heure tiennent des millisecondes jusqu’à l’an 10889.

### Peut-on générer des UUID ici sans risque ? {#faq.safe}

Les bits aléatoires viennent du générateur cryptographique du navigateur, SHA-1 pour v5 de son Web Crypto, et le code de
l’outil ne fait aucune requête réseau : il fonctionne donc hors ligne. Avec Pro, l’historique garde les identifiants que
vous avez générés ou inspectés, avec l’espace de noms et le nom d’UUID v5 et v3, en clair : un mot de passe principal ne
les chiffre pas. Un UUID est un identifiant, pas un secret : la RFC 9562 dit de ne pas supposer que les UUID sont
difficiles à deviner ni de les utiliser comme capacités de sécurité
([section 8](https://www.rfc-editor.org/rfc/rfc9562.html#section-8)).

## Outils liés {#related}

{{facts.related}}

{{facts.checked}}
