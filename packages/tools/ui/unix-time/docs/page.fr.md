---
title: Convertir timestamp en date, Unix
description: 'Convertir timestamp en date ou une date en timestamp Unix, en secondes, millisecondes ou nanosecondes, dans tout fuseau. Rien ne quitte l’onglet.'
draft: true
keywords: [convertir timestamp en date, convertisseur de timestamp unix, convertisseur epoch, heure unix, timestamp en date, date en timestamp, epoch en millisecondes, unix timestamp converter]
params:
  keyphrases: [convertisseur de timestamp unix, convertisseur epoch]
---

# Convertir timestamp en date : convertisseur Unix

{{facts.summary}}

{{media.demo}}

L’outil Heure Unix lit un seul champ : un timestamp Unix ou une date écrite en texte. Il montre ce moment sous toutes les
formes courantes à la fois : le nombre en quatre unités, ISO 8601, RFC 2822, la date HTTP, une date lisible, le jour de
la semaine et de l’année, la semaine ISO et il y a combien de temps c’était. Chaque valeur a son propre bouton de copie.

Il fonctionne dans l’onglet du navigateur, hors ligne, et garde chaque chiffre : un timestamp en nanosecondes n’est pas
arrondi.

## Comment ça marche {#how}

Saisissez ou collez dans {{ui:field.label}}. Un nombre est un timestamp ; son unité est devinée d’après le nombre de
chiffres, et la ligne sous le champ dit comment il a été lu. Choisissez vous-même l’unité dans {{ui:options.unit}}
quand la déduction est fausse. Une date est lue comme de l’ISO 8601, de la RFC 2822, une date HTTP ou le texte que
`Date` de JavaScript imprime. Une date sans décalage est lue dans le fuseau horaire choisi.

{{ui:options.timeZone}} ajoute une ligne avec le moment en ISO 8601 dans ce fuseau ; la RFC 2822 et la date lisible sont
aussi montrées dedans. Saisissez une partie d’un nom pour trouver un fuseau. Tant que vous n’en choisissez pas, l’outil
utilise le fuseau horaire de votre ordinateur.

Un champ vide montre l’heure actuelle, et les lignes changent chaque seconde. {{ui:field.now}} écrit le moment actuel
dans le champ et l’y arrête. Un texte que l’outil ne peut pas lire est nommé sous le champ avec la raison, souvent avec
la façon de l’écrire.

## Pas à pas {#steps}

### Lire un timestamp dans un autre fuseau horaire {#tour.main}

1. Collez un timestamp : l’outil dit comment il l’a lu et montre toutes les formes. {#step.main.paste}
2. Choisissez un fuseau horaire : une ligne montre le moment là-bas. {#step.main.pick}
3. Chaque ligne a son propre bouton de copie. {#step.main.copy}

### Choisir l’unité {#tour.unit}

1. Dix chiffres : lus comme des secondes. {#step.unit.guess}
2. Choisissez {{ui:options.units.ms}} : le même nombre est maintenant un moment de 1970. {#step.unit.milliseconds}

### Une date avec des barres obliques {#tour.slashes}

{{media.shot.slashes-refused}}

1. Une date avec des barres obliques est refusée, avec la même date écrite avec des tirets. {#step.slashes.refused}

## Réglages {#settings}

{{facts.settings}}

- Comment un nombre est lu. {{ui:options.units.auto}} devine d’après le nombre de chiffres : jusqu’à 11 ce sont des
  secondes, jusqu’à 14 des millisecondes, jusqu’à 17 des microsecondes, jusqu’à 20 des nanosecondes. {#setting.unit}
- Le fuseau dans lequel le moment est montré et une date sans décalage est lue. Par défaut, celui de votre ordinateur.
  {#setting.timeZone}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Depuis le nouvel onglet {#new-tab}

{{facts.newTab}}

## Questions et réponses {#faq}

### Mon timestamp est-il en secondes ou en millisecondes ? {#faq.unit}

Avec {{ui:options.unit}} sur {{ui:options.units.auto}}, l’outil devine d’après le nombre de chiffres : jusqu’à 11 ce sont
des secondes, jusqu’à 14 des millisecondes, jusqu’à 17 des microsecondes et jusqu’à 20 des nanosecondes. Ainsi
`1700000000`, dix chiffres, est en secondes, et `1700000000000`, treize chiffres, en millisecondes : le même moment. La
ligne sous le champ dit comment le nombre a été lu. Quand la déduction est fausse, choisissez vous-même l’unité, et le
même nombre devient un autre moment. Plus de 20 chiffres est refusé. {{ui:options.unit}} ne vaut que pour les nombres
et est désactivée tant que le champ contient une date.

### Qu’est-ce qu’un timestamp Unix ? {#faq.what}

Le nombre de secondes depuis l’époque, 1970-01-01T00:00:00Z, comme le définit POSIX ([POSIX, 4.19 Seconds Since the
Epoch](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/V1_chap04.html#tag_04_19)). Il peut être négatif : `-1`
est 1969-12-31T23:59:59Z, et les dates plus anciennes sont des nombres négatifs plus grands. Il peut avoir une
fraction : `1700000000.5` est une demi-seconde après `1700000000`.

### L’heure Unix compte-t-elle les secondes intercalaires ? {#faq.leap}

Non. POSIX compte chaque jour comme exactement 86 400 secondes ([POSIX,
4.19](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/V1_chap04.html#tag_04_19)) : une seconde intercalaire
n’a donc pas de nombre à elle. Une date avec la seconde 60, comme `2016-12-31T23:59:60Z`, dit {{ui:notes.leapSecond}}

### Un timestamp Unix a-t-il un fuseau horaire ? {#faq.zone}

Non. Il compte depuis un moment en UTC : le même nombre est donc le même moment partout. Le fuseau horaire ne change que
la façon d’écrire ce moment : {{ui:options.timeZone}} ajoute une ligne avec l’ISO 8601 dans ce fuseau, et la date RFC
2822, la date lisible, le jour de la semaine, le jour de l’année et la semaine ISO le suivent. Les quatre nombres,
l’ISO 8601 en UTC et la date HTTP restent les mêmes. Tant que vous ne choisissez pas de fuseau, l’outil utilise celui de
votre ordinateur.

Une date écrite sans décalage est lue dans le fuseau choisi, et une note sous le champ le dit. Un fuseau entre crochets,
comme dans `2023-11-14T23:13:20[Europe/Berlin]` ([RFC 9557](https://www.rfc-editor.org/rfc/rfc9557.html)), est utilisé à
la place. Une heure que les horloges sautent ou répètent quand elles changent est signalée : pour une heure qui se
produit deux fois, l’outil montre la première et donne la seconde.

### Quels formats de date peut-il lire ? {#faq.formats}

- ISO 8601 et RFC 3339, comme `2023-11-14T22:13:20Z` ou `2023-11-14 23:13:20+01:00`, ou une date seule ([RFC 3339,
  section 5.6](https://www.rfc-editor.org/rfc/rfc3339.html#section-5.6)).
- RFC 2822, comme `Tue, 14 Nov 2023 22:13:20 GMT` ([RFC 5322, section
  3.3](https://www.rfc-editor.org/rfc/rfc5322.html#section-3.3)).
- La date HTTP sous ses trois formes, les deux obsolètes aussi ([RFC 9110, section
  5.6.7](https://www.rfc-editor.org/rfc/rfc9110.html#section-5.6.7)).
- Le texte que `Date` de JavaScript imprime, comme `Tue Nov 14 2023 23:13:20 GMT+0100 (Central European Standard Time)`.

Les guillemets autour de tout le texte, comme en a une valeur copiée depuis du JSON ou du code, sont retirés.

### Pourquoi une date avec des barres obliques est-elle refusée ? {#faq.slashes}

L’ordre du jour et du mois diffère selon les pays : `03/04/2023` est le 4 mars dans l’un et le 3 avril dans l’autre.
L’outil ne lit donc aucune date avec `/` ou `.` et dit comment l’écrire avec des tirets, AAAA-MM-JJ. Quand les deux
lectures sont possibles, il nomme les deux. Quand les nombres ne conviennent à aucune, il dit {{ui:errors.notReadSlashed}}

### Que signifient les autres messages ? {#faq.messages}

- {{ui:errors.exponent}} Un nombre comme `1.7e9`.
- {{ui:errors.decimalComma}} Un nombre comme `1700000000,5`.
- Un nombre avec des séparateurs de chiffres, comme `1,700,000,000` : l’outil le redonne sans eux.
- {{ui:notes.finerDropped}} Une fraction avec plus de chiffres que n’en atteint une nanoseconde, comme `1.0000000001`
  seconde.
- Un nombre de huit chiffres qui est aussi une date de 1900 à 2099, comme `20231114`, est lu comme un timestamp, et une
  note dit d’écrire la date avec des tirets.
- Un jour de la semaine qui ne correspond pas à la date est signalé, et la date est utilisée.
- {{ui:errors.hours}} {{ui:errors.minutes}} Un mois ou un jour qui n’existe pas est nommé aussi.

### Peut-il convertir des nanosecondes sans arrondi ? {#faq.precision}

Oui. L’outil compte des nanosecondes entières en grands entiers, pas dans un `Date` JavaScript, dont la valeur de temps
tient des millisecondes ([ECMAScript, Time Values and Time Range](https://tc39.es/ecma262/#sec-time-values-and-time-range)).
Ainsi `1700000000123456789` garde chaque chiffre dans {{ui:results.rows.nanoseconds}} et donne
`2023-11-14T22:13:20.123456789Z` dans {{ui:results.rows.isoUtc}}.

### Comment obtenir le timestamp Unix actuel ? {#faq.now}

Laissez le champ vide : {{ui:field.showingNow}} Les lignes changent chaque seconde. {{ui:field.now}} écrit le moment
actuel dans le champ et l’y arrête : en millisecondes avec {{ui:options.units.auto}} ou {{ui:options.units.ms}}, en
secondes entières avec {{ui:options.units.s}}. Avec {{ui:options.units.us}} ou {{ui:options.units.ns}}, il écrit les
millisecondes suivies de zéros.

### Quel est le plus grand timestamp qu’il lit, et fonctionne-t-il après 2038 ? {#faq.limits}

Il fonctionne après 2038 : `2147483647` est 2038-01-19T03:14:07Z, et les secondes suivantes sont lues comme toutes les
autres. La plage est celle des valeurs de temps de JavaScript ([ECMAScript, Time Values and Time
Range](https://tc39.es/ecma262/#sec-time-values-and-time-range)) ; au-delà, l’outil dit {{ui:errors.outOfRange}} Deux
lignes ont une plage plus étroite : en dehors, la date RFC 2822 et la date HTTP disent {{ui:results.years}} La date
lisible dit {{ui:results.beforeAd}} Le champ prend jusqu’à {{facts.limits.MAX_INPUT}} caractères.

### Ce que je saisis est-il envoyé quelque part ? {#faq.sent}

Non. L’outil lit et convertit dans l’onglet du navigateur, et son code ne fait aucune requête réseau : il fonctionne
donc hors ligne. Avec Pro, l’historique garde les timestamps et les dates que vous avez saisis, avec l’unité, le fuseau
horaire et l’instant lu, en clair : un mot de passe principal ne les chiffre pas. L’unité et le fuseau horaire sont
retenus pour la prochaine fois.

## Outils liés {#related}

{{facts.related}}

{{facts.checked}}
