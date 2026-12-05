---
title: Validateur et générateur de JSON Schema
description: 'Validez du JSON avec un JSON Schema (draft 4 à 2020-12), voyez chaque violation sur place, ou générez un schéma à partir d’exemples. Dans un onglet, hors ligne.'
draft: true
keywords: [validateur json schema, valider json schema, générateur json schema, générer json schema, json schema validator, json schema generator, json schema 2020-12, schéma openapi]
params:
  keyphrases: [validateur json schema, générateur json schema]
---

# Validateur et générateur de JSON Schema

{{facts.summary}}

{{media.demo}}

JSON Schema vérifie un document JSON par rapport à un schéma et liste chaque violation : où elle se trouve dans le
document, ce qui ne va pas et quel mot-clé du schéma l’exige. Il fait aussi l’inverse : il écrit un schéma à partir d’un
ou de plusieurs documents d’exemple. Il s’exécute dans l’onglet du navigateur, fonctionne hors ligne et ne télécharge
jamais rien : les schémas vers lesquels pointe un `$ref` se collent dans la page.

Les nombres sont comparés exactement : 0.3 est un multiple de 0.1, et un nombre de 20 chiffres n’est pas arrondi. Quand
une clé se répète dans le document, chaque valeur est vérifiée.

## Comment ça marche {#how}

Dans {{ui:options.validate}}, collez le schéma dans {{ui:panes.schema}} et le document dans {{ui:panes.document}}. Il n’y
a aucun bouton à presser : la vérification se lance un instant après que vous avez cessé de taper. La ligne sous le
schéma indique son draft, lu dans `$schema`, ou dans {{ui:options.draftWithoutSchema}} quand le schéma n’en a pas.

Le schéma est d’abord vérifié par rapport à son méta-schéma. S’il contient des erreurs, elles sont listées sous
{{ui:panes.problems}}, et le document n’est vérifié qu’une fois le schéma valide.

Sinon, l’outil affiche {{ui:messages.valid}} ou liste les {{ui:panes.violations}}. Chaque ligne donne l’emplacement dans
le document (un JSON Pointer avec sa ligne et sa colonne), une phrase sur ce qu’il faut corriger, et l’emplacement du
mot-clé dans le schéma. Un `anyOf` ou un `oneOf` en échec montre la cause dans chaque branche, en dessous. Cliquez sur
l’emplacement pour y placer le curseur. {{ui:panes.copyViolations}} les copie toutes sous forme de texte, une par ligne.

Un `$ref` vers un autre fichier n’est jamais téléchargé : l’outil le nomme. {{ui:options.addReferenced}} ouvre un champ
pour ce schéma ; il est retrouvé par son `$id`.

{{ui:options.generateSchema}} prend une ou plusieurs valeurs JSON dans {{ui:panes.samples}}, les unes après les autres
(JSON Lines fonctionne). Le schéma reçoit les types observés ; une propriété est requise quand chaque exemple la
contient. {{ui:options.validateWithIt}} envoie le schéma dans {{ui:options.validate}}.

Le travail s’exécute dans un worker en arrière-plan, la page reste donc réactive. Une vérification qui dure plus de
{{facts.limits.TIMEOUT_MS}} ms est interrompue ; un bouton à côté du message la relance une fois avec une limite plus
longue.

## Pas à pas {#steps}

### Trouver ce qui fait échouer un document {#tour.main}

1. Collez un schéma. La ligne dessous donne le draft. {#step.main.schema}
2. Collez le document : chaque violation montre où elle est et quoi corriger. {#step.main.document}
3. Cliquez sur l’emplacement pour y placer le curseur. {#step.main.place}
4. Corrigez la valeur : le document est valide. {#step.main.fix}

### Générer un schéma à partir d’exemples {#tour.generate}

{{media.shot.generated}}

1. Choisissez {{ui:options.generateSchema}}. {#step.generate.task}
2. Collez des exemples : le schéma reprend leurs types ; le commun est requis. {#step.generate.samples}
3. {{ui:options.validateWithIt}} envoie le schéma dans {{ui:options.validate}}. {#step.generate.validate}

## Réglages {#settings}

{{facts.settings}}

- {{ui:options.validate}} vérifie un document par rapport à un schéma ; {{ui:options.generateSchema}} écrit un schéma à
  partir d’exemples. {#setting.task}
- Le draft pour un schéma sans `$schema`. Un schéma qui nomme son draft est lu selon ce draft. {#setting.draft}
- Vérifie `format` (dates, adresses e-mail, noms d’hôte, adresses IP, URI, UUID et le reste) au lieu de le traiter
  comme une simple note, dans tous les drafts. {#setting.formats}
- Le draft pour lequel le schéma généré est écrit : son `$schema` et les mots-clés qu’il peut utiliser.
  {#setting.inferDraft}
- Une position qui ne contient que des chaînes, avec jusqu’à {{facts.limits.MAX_ENUM}} valeurs différentes, reçoit un
  `enum` (une valeur unique reçoit un `const`). {#setting.enums}
- Une position de chaînes qui partagent un même format reçoit ce `format`. {#setting.inferFormats}
- Ajoute `"additionalProperties": false` à chaque objet. {#setting.closed}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Depuis le nouvel onglet {#new-tab}

{{facts.newTab}}

## Questions et réponses {#faq}

### Pourquoi mon document est-il valide alors qu’une valeur enfreint son `format` ? {#faq.format}

Parce que `format` n’est qu’une note tant que vous ne demandez pas la vérification : la norme précise que la validation
des formats doit être désactivée par défaut
([JSON Schema 2020-12 Validation, section 7.2.1](https://datatracker.ietf.org/doc/html/draft-bhutton-json-schema-validation-01#section-7.2.1)).
Activez {{ui:options.checkFormats}}, et `date-time`, `date`, `time`, `duration`, `email`, `hostname`, `ipv4`, `ipv6`,
`uri`, `uuid`, `regex` et les autres formats de la norme sont vérifiés, dans tous les drafts. Un schéma dont le
méta-schéma nomme le vocabulaire format-assertion voit aussi ses formats vérifiés quand l’interrupteur est désactivé. Un
format que la norme ne définit pas n’est jamais vérifié. Les noms d’hôte internationalisés sont vérifiés sans la règle
Bidi de [RFC 5893](https://www.rfc-editor.org/rfc/rfc5893.html).

### Pourquoi indique-t-il qu’une propriété n’est pas autorisée ? {#faq.additional}

Deux mots-clés interdisent des propriétés, et la violation nomme celui qui est en cause. `additionalProperties` ne voit
que `properties` et `patternProperties` du même objet de schéma
([JSON Schema 2020-12, section 10.3.2.3](https://datatracker.ietf.org/doc/html/draft-bhutton-json-schema-01#section-10.3.2.3)) :
une propriété déclarée dans une branche `allOf` ou dans un schéma vers lequel pointe un `$ref` est pour lui
supplémentaire. À partir de 2019-09, `unevaluatedProperties` voit chaque propriété évaluée par les sous-schémas
appliqués sur place, y compris ceux de `allOf` et de `$ref`
([section 11.3](https://datatracker.ietf.org/doc/html/draft-bhutton-json-schema-01#section-11.3)). Pour étendre un
schéma fermé avec `allOf`, écrivez une seule fois `"unevaluatedProperties": false` en haut, au lieu de
`"additionalProperties": false` dans chaque partie.

### Que signifie une violation de `oneOf` ou de `anyOf` ? {#faq.oneof}

`anyOf` exige qu’au moins un de ses schémas corresponde, `oneOf` exactement un
([JSON Schema 2020-12, section 10.2.1](https://datatracker.ietf.org/doc/html/draft-bhutton-json-schema-01#section-10.2.1)).
Quand une valeur correspond à plus d’un schéma d’un `oneOf`, la violation indique combien et lesquels, comptés à partir
de 0 comme dans l’emplacement du mot-clé : les schémas se recoupent, et `anyOf` est peut-être ce que vous vouliez. Quand
elle ne correspond à aucun, les causes de chaque branche sont listées sous la violation. Si une seule branche a le type
de la valeur, ce sont ses propres violations qui s’affichent à la place, car c’est la branche que vous visiez.

### Pourquoi un `$ref` n’est-il pas résolu ? {#faq.ref}

L’outil ne télécharge jamais de schéma : un `$ref` vers un autre fichier est un identifiant, et la norme dit qu’un
validateur ne doit pas supposer une requête réseau
([JSON Schema 2020-12, section 8.2.3](https://datatracker.ietf.org/doc/html/draft-bhutton-json-schema-01#section-8.2.3)).
Une telle référence est listée sous {{ui:panes.problems}} avec l’`$id` que doit avoir le schéma manquant. Appuyez sur
{{ui:options.addReferenced}} :
{{ui:messages.referencedHint}} Vous pouvez en ajouter jusqu’à {{facts.limits.MAX_REFERENCED}}. Un schéma référencé sans
`$id` affiche {{ui:notes.noId}} Un `$ref` à l’intérieur du schéma qui ne pointe sur rien dans celui-ci est aussi un
problème du schéma.

### Quels drafts sont pris en charge, et comment en choisit-il un ? {#faq.drafts}

[2020-12](https://datatracker.ietf.org/doc/html/draft-bhutton-json-schema-01),
[2019-09](https://datatracker.ietf.org/doc/html/draft-handrews-json-schema-02),
[draft 7](https://datatracker.ietf.org/doc/html/draft-handrews-json-schema-01),
[draft 6](https://datatracker.ietf.org/doc/html/draft-wright-json-schema-01) et
[draft 4](https://datatracker.ietf.org/doc/html/draft-zyp-json-schema-04). Le draft est lu dans le `$schema` du schéma,
en http ou https, avec ou sans le `#` final ; un schéma sans `$schema` est lu selon {{ui:options.draftWithoutSchema}},
{{facts.defaults.draft}} par défaut. La ligne sous le schéma indique de quel draft il s’agit et d’où il vient. Le schéma
est d’abord vérifié par rapport au méta-schéma de ce draft, et ses erreurs sont listées sous {{ui:panes.problems}}.
Chaque test obligatoire de la JSON-Schema-Test-Suite officielle réussit dans les cinq drafts.

### Pourquoi `pattern` correspond-il à une valeur qui ne devrait pas ? {#faq.pattern}

Un motif n’est pas ancré : `[a-z]+` correspond à `"abc1"`, car une partie de la valeur correspond. Écrivez `^[a-z]+$`
pour correspondre à la valeur entière. Les motifs sont des expressions régulières JavaScript avec le drapeau `u`
([JSON Schema 2020-12, section 6.4](https://datatracker.ietf.org/doc/html/draft-bhutton-json-schema-01#section-6.4)).
Un motif qui n’est pas une expression régulière valide est un problème du schéma, avec la raison donnée par le
navigateur.

### Pourquoi indique-t-il que la validation prend trop de temps ? {#faq.slow}

Une vérification qui dure plus de {{facts.limits.TIMEOUT_MS}} ms est interrompue, afin que la page reste réactive. La
cause habituelle est un `pattern` comme `(a+)+`, qu’une expression régulière peut mettre très longtemps à traiter sur
certaines chaînes. Le bouton à côté du message relance la vérification une fois avec une limite de
{{facts.limits.LONG_TIMEOUT_MS}} ms. La vérification des formats prend un temps proportionnel à la chaîne.

### Quelle taille de schéma et de document peut-il traiter ? {#faq.limits}

Un schéma, et chaque schéma référencé, jusqu’à {{facts.limits.MAX_SCHEMA}} caractères ; un document, ou des exemples,
jusqu’à {{facts.limits.MAX_DOCUMENT}}. La page affiche les {{facts.limits.MAX_ROWS}} premières violations, et
{{ui:panes.copyViolations}} en copie jusqu’à {{facts.limits.MAX_VIOLATIONS}} ; au-delà, la liste s’arrête et le dit, et
la validité du document est tout de même décidée.

### Mon schéma et mon document sont-ils envoyés quelque part ? {#faq.sent}

Non. La vérification s’exécute dans un worker en arrière-plan de l’onglet du navigateur, son code ne fait aucune requête
réseau, et un `$ref` n’est jamais téléchargé : elle fonctionne donc aussi hors ligne. Avec Pro, l’historique conserve le
schéma, le document, les schémas référencés et les exemples dans ce navigateur, en clair : un mot de passe principal ne
les chiffre pas.

### Comment génère-t-il un schéma à partir de JSON ? {#faq.generate}

{{ui:options.generateSchema}} lit une ou plusieurs valeurs JSON dans {{ui:panes.samples}}. Chaque position reçoit les
types de ses valeurs : `integer` quand tous les nombres sont entiers. Les objets sont fusionnés, et une propriété est
requise quand chaque objet à cet endroit la contient. `enum`, `format` et `"additionalProperties": false` ne sont
ajoutés que si vous activez {{ui:options.enums}}, {{ui:options.formats}} ou {{ui:options.noAdditional}} ; une position
avec plus de {{facts.limits.MAX_ENUM}} chaînes différentes ne reçoit pas d’`enum`. Chaque exemple est valide par rapport
au schéma qui en est issu, et {{ui:options.validateWithIt}} vous permet de vérifier d’autres documents avec lui.

## Outils associés {#related}

{{facts.related}}

{{facts.checked}}
