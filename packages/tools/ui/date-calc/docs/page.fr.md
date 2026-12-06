---
title: Calculateur de dates et fuseaux horaires
description: 'Comptez le temps entre deux dates, ajoutez ou retranchez une durée, voyez un instant dans plusieurs fuseaux. Les changements d’heure sont pris en compte.'
draft: true
keywords: [calculateur de dates, nombre de jours entre deux dates, différence entre deux dates, ajouter des jours à une date, convertisseur de fuseaux horaires, durée iso 8601, date calculator]
params:
  keyphrases: [calculateur de dates, jours entre deux dates]
---

# Calculateur de dates et convertisseur de fuseaux horaires

{{facts.summary}}

{{media.demo}}

Le calculateur de dates réunit trois parties sur une seule page : {{ui:parts.difference}}, {{ui:parts.shift}} et
{{ui:parts.zones}}. Chaque champ d’instant a son propre fuseau horaire et un bouton {{ui:moment.now}}. Il s’exécute dans
l’onglet du navigateur et fonctionne hors ligne.

Il calcule avec les règles de fuseaux horaires de votre navigateur. Quand les horloges changent entre deux instants,
l’outil le signale et montre où les jours du calendrier et le temps exact divergent.

## Comment ça marche {#how}

Un champ d’instant accepte une date (`2024-03-31`), une date et une heure (`2024-03-31T14:30`), un instant avec un
décalage ou un fuseau (`2024-03-31T14:30:00Z`), ou un horodatage Unix en secondes ou en millisecondes. Une date et une
heure sans décalage sont lues dans le fuseau choisi à côté du champ. Sous le champ, l’outil indique comment il a lu le
texte, ou pourquoi il n’a pas pu.

{{ui:parts.difference}} donne la durée de {{ui:fields.from}} à {{ui:fields.to}} de trois façons :
{{ui:rows.calendar}} en années, mois et jours, {{ui:rows.calendarDays}}, et {{ui:rows.exact}} en jours de 24 heures.
Viennent ensuite les totaux, chacun dans une seule unité, et deux durées ISO 8601. Les unités du calendrier sont
comptées sur l’horloge du fuseau de {{ui:fields.from}}.

{{ui:parts.shift}} décale {{ui:fields.start}} d’une {{ui:fields.duration}} : `1h30m`, `90 min`, `2 weeks`, `-3d` ou une
durée ISO 8601 comme `P3DT4H`. Un jour est un jour de calendrier : un jour à travers un changement d’heure peut donc
durer 23 ou 25 heures. Un mois à partir du 31 janvier se termine le dernier jour de février, et l’outil le signale.

{{ui:parts.zones}} montre un même instant dans chaque fuseau de votre liste : l’heure locale, le décalage et la présence
ou non de l’heure d’été. Vous construisez la liste vous-même et pouvez la réordonner.

Rien ne suit l’horloge : un champ vide reste vide, et {{ui:moment.now}} écrit la seconde actuelle une seule fois.

## Pas à pas {#steps}

### Le temps entre deux instants {#tour.main}

1. Saisissez le premier instant dans {{ui:fields.from}}. L’outil dit sa lecture. {#step.main.from}
2. Saisissez le second dans {{ui:fields.to}} : la différence s’affiche en unités du calendrier et en temps exact. {#step.main.to}
3. Les totaux donnent la même durée, une unité chacun. {#step.main.totals}
4. Copiez une ligne, ici la durée ISO 8601. {#step.main.copy}

### Ajouter ou retrancher une durée {#tour.shift}

1. {{ui:moment.now}} écrit l’instant actuel dans {{ui:fields.start}}, à la seconde. {#step.shift.now}
2. Saisissez une durée. Un mois après le 31 janvier finit en février, et l’outil le dit. {#step.shift.duration}
3. {{ui:operation.subtract}} recule de la même durée. {#step.shift.subtract}

### Un instant dans plusieurs fuseaux horaires {#tour.zones}

{{media.shot.zones}}

1. Saisissez un instant dans {{ui:fields.moment}} : chaque fuseau affiche son heure. {#step.zones.moment}
2. Cherchez un fuseau dans {{ui:fields.addZone}} ; Entrée l’ajoute. {#step.zones.add}
3. {{ui:table.copyAll}} copie tous les fuseaux, une ligne chacun. {#step.zones.copyAll}

## Réglages {#settings}

{{facts.settings}}

- Les fuseaux de la partie {{ui:parts.zones}}, dans votre ordre : au départ, le fuseau de votre navigateur et UTC. {#setting.zones}
- Indique si {{ui:parts.shift}} ajoute la durée ou la retranche. {#setting.operation}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Depuis le nouvel onglet {#new-tab}

{{facts.newTab}}

## Questions et réponses {#faq}

### Le décompte des jours inclut-il le dernier jour ? {#faq.inclusive}

Non. {{ui:parts.difference}} compte de {{ui:fields.from}} à {{ui:fields.to}} comme une horloge : du 2024-01-31 au
2024-02-29, il y a 29 jours, et la même date dans les deux champs donne 0. Une date sans heure est minuit dans le fuseau
indiqué à côté du champ. Pour un décompte qui inclut à la fois la première et la dernière date, ajoutez un jour.

### Quelle est la différence entre {{ui:rows.calendar}}, {{ui:rows.calendarDays}} et {{ui:rows.exact}} ? {#faq.rows}

{{ui:rows.calendar}} donne des années, des mois et des jours, puis le temps restant ; {{ui:rows.calendarDays}} donne la
même durée avec le jour comme plus grande unité. Les deux sont comptés sur l’horloge du fuseau de {{ui:fields.from}}.
{{ui:rows.exact}} est le temps écoulé, en jours de 24 heures. Ils divergent quand les horloges ont changé entre les deux
dates : du 1er mars au 1er avril 2024 en Europe/Berlin, cela fait 1 mois, 31 jours de calendrier et 30 jours 23 heures en
temps exact. Les totaux donnent le temps exact dans une seule unité chacun ; un total qui ne se termine pas en six
décimales est arrondi et marqué `≈`. {{ui:rows.isoExact}} compte en heures, `PT743H`, car un jour d’une durée ISO 8601
est un jour de calendrier, et non 24 heures.

### Quel jour tombe un mois après le 31 janvier ? {#faq.months}

Le dernier jour de février : 2024-01-31 plus un mois donne 2024-02-29, 2023-01-31 plus un mois donne 2023-02-28, et une
note précise que le jour 31 n’existe pas en février et que le dernier jour est utilisé. Le 29 février 2024 plus un an
donne le 28 février 2025. Ajouter un mois puis le retrancher ne ramène donc pas toujours au point de départ : 2024-02-29
moins un mois donne 2024-01-29. Les années et les mois sont ajoutés d’abord, puis les semaines et les jours, puis les
heures et les unités plus petites : `P1M1D` à partir du 2023-01-30 donne 2023-03-01. Ce sont les règles de
[Temporal](https://tc39.es/proposal-temporal/), la proposition du TC39 pour les dates en JavaScript, écrites dans le code
même de l’outil.

### Comment gère-t-il l’heure d’été ? {#faq.dst}

Avec les règles de fuseaux horaires de votre navigateur. Un jour est un jour de calendrier : un jour après le
30 mars 2024 à 12:00 en Europe/Berlin, c’est le 31 mars à 12:00, soit 23 heures plus tard, alors que `24h` donne 13:00.
Quand les horloges changent entre {{ui:fields.from}} et {{ui:fields.to}}, ou entre {{ui:fields.start}} et le résultat,
une note nomme le fuseau, ses décalages aux deux extrémités et chaque changement. Dans {{ui:parts.zones}}, la colonne
{{ui:table.dst}} compare le décalage d’un fuseau au plus bas qu’il connaît cette année-là : au-dessus, c’est l’heure
d’été. {{ui:table.footnote}}

### Que se passe-t-il si une heure n’existe pas ou se produit deux fois ? {#faq.gap}

Quand les horloges avancent, les heures du créneau sauté n’existent pas : 02:30 le 2024-03-31 en Europe/Berlin est lue
comme 03:30, avancée de la durée du saut. Quand les horloges reculent, une heure se produit deux fois : l’outil retient
la première, et sa note donne la seconde avec son décalage, `2024-10-27T02:30:00+01:00`, à saisir à la place. Un résultat
de {{ui:parts.shift}} qui tombe là est traité de la même façon, et une note le signale à chaque fois. C’est le choix
`compatible` de Temporal. Un instant écrit avec un décalage ou `Z` n’est jamais ambigu.

### Quelles dates et heures puis-je saisir ? {#faq.formats}

L’ISO 8601 telle que la décrit la [RFC 3339](https://www.rfc-editor.org/rfc/rfc3339.html) : une date (`2024-03-31`), une
date et une heure (`2024-03-31T14:30` ou avec une espace à la place du `T`), avec des secondes et une fraction, avec un
décalage ou `Z`, et avec un fuseau entre crochets comme l’ajoute la
[RFC 9557](https://www.rfc-editor.org/rfc/rfc9557.html) (`2023-11-14T23:13:20+01:00[Europe/Berlin]`). Un horodatage Unix
de 11 chiffres au plus est lu en secondes, de 12 à 14 chiffres en millisecondes, et l’outil indique lequel ; au-delà, il
est refusé, et {{tool:unix-time}} le lit. Le temps est compté en millisecondes entières : {{ui:says.finerDropped}}
{{ui:says.leapSecond}} Une date qui n’existe pas, comme 2023-02-29, est refusée avec le nombre de jours de son mois.
D’autres écritures sont refusées aussi :

- {{ui:says.slashed}}
- {{ui:says.notAMoment}}

### Quelles durées puis-je saisir ? {#faq.durations}

Comme on les écrit : `1h30m`, `90 min`, `2 weeks`, `1 year, 2 months and 3 days`, `-3d` ; ou en durées ISO 8601 comme
`P3DT4H` et `PT1.5H` ([RFC 3339, annexe A](https://www.rfc-editor.org/rfc/rfc3339.html#appendix-A)). Sous le champ,
l’outil indique comment il a lu la durée, en ISO 8601 et en toutes lettres. Les unités ne sont pas converties en unités
plus grandes : `90 min` reste 90 minutes. Les surprises habituelles, dans les mots de l’outil :

- {{ui:says.mIsMinutes}}
- {{ui:says.wholeNumbers}}
- {{ui:says.signAtStart}}
- {{ui:says.isoTimeAfterT}}
- {{ui:says.isoOrder}}

### Peut-il compter les jours ouvrés ou ignorer les week-ends ? {#faq.business}

Non. Il compte des jours de calendrier et du temps exact, et ne connaît ni week-ends ni jours fériés. Il nomme en
revanche les jours de la semaine : un champ d’instant indique le jour de la semaine de ce qu’il a lu, et
{{ui:parts.shift}} affiche le {{ui:rows.weekday}} du résultat.

### Quelle longueur de saisie est permise, et quelles dates sont acceptées ? {#faq.limits}

Un instant ou une durée accepte jusqu’à {{facts.limits.MAX_INPUT}} caractères, et la liste de {{ui:parts.zones}}
contient jusqu’à {{facts.limits.MAX_ZONES}} fuseaux. La plage est celle d’une date JavaScript
([ECMA-262, time values](https://tc39.es/ecma262/#sec-time-values-and-time-range)) : {{ui:says.outOfRange}} Les
changements d’heure sont listés un par un pour des périodes allant jusqu’à {{facts.limits.MAX_SCAN_DAYS}} jours ; au-delà,
la note ne donne que les décalages aux deux extrémités.

### Ce que je saisis est-il envoyé quelque part ? {#faq.sent}

Non. L’outil calcule dans l’onglet du navigateur avec les données de fuseaux horaires du navigateur, son code ne fait
aucune requête réseau, et il fonctionne hors ligne. Avec Pro, l’historique conserve en clair les instants, les durées et
les fuseaux que vous avez saisis : un mot de passe maître ne les chiffre pas.

## Outils associés {#related}

{{facts.related}}

{{facts.checked}}
