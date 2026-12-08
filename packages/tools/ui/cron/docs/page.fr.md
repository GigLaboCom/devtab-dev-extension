---
title: 'Expression cron : prochaines exécutions'
description: 'Expression cron expliquée en mots simples, avec ses prochaines exécutions dans tout fuseau horaire. Cron Unix, avec secondes, Quartz : dans l’onglet.'
draft: true
keywords: [expression cron, expression cron, crontab, expliquer cron, prochaine exécution cron, cron quartz, planification cron, cron expression]
params:
  keyphrases: [expression cron, explication cron]
---

# Expression cron expliquée avec les prochaines exécutions

{{facts.summary}}

{{media.demo}}

L’outil Cron lit une expression cron, dit pour quel dialecte il l’a prise, décrit la planification en mots et liste les
prochaines exécutions, avec le délai avant chacune.

Il fonctionne dans l’onglet du navigateur, hors ligne. Rien de ce que vous saisissez n’est envoyé.

## Comment ça marche {#how}

Saisissez ou collez une expression dans {{ui:options.expression}}. Sous le champ, l’outil dit comment il l’a lue : cron
Unix à 5 champs, cron avec secondes à 6, ou Quartz à 6 ou 7. Une macro comme `@daily` est développée, et une ligne
entière de crontab est acceptée : la commande après le cinquième champ est ignorée. Une erreur nomme la colonne où elle
se trouve.

Viennent ensuite la description en mots, des notes là où les règles de cron se lisent facilement de travers, et le
tableau des prochaines exécutions dans le {{ui:options.timeZone}} choisi. Autour d’un changement d’heure d’été, le
tableau marque les exécutions qui se déplacent, et une ligne explique ce que cron fait alors. {{ui:buttons.copyDescription}}
et {{ui:buttons.copyRuns}} copient l’une ou l’autre ; les exécutions sont copiées comme des heures ISO 8601 avec leur
décalage.

## Pas à pas {#steps}

### Lire une expression et ses prochaines exécutions {#tour.main}

1. Collez une expression : l’outil dit comment il l’a lue et la décrit en mots. {#step.main.expression}
2. Les prochaines exécutions, avec le délai : la première dans 14 heures. {#step.main.runs}
3. {{ui:buttons.copyRuns}} les copie en heures ISO 8601. {#step.main.copy}

### Jour du mois ou jour de la semaine {#tour.dayOr}

1. Avec les deux champs de jour, cron prend l’un ou l’autre ; une note le dit. {#step.dayOr.both}

### Une ligne de crontab {#tour.crontab}

{{media.shot.crontab}}

1. Une ligne de crontab entière est lue : la commande après le 5e champ est ignorée. {#step.crontab.line}

## Réglages {#settings}

{{facts.settings}}

- Comment les champs sont lus. {{ui:dialects.auto}} se règle sur leur nombre : 5 est du cron Unix, 7 du Quartz, et 6
  du Quartz quand un champ de jour est `?`, du cron avec secondes sinon. Choisissez un dialecte pour lire l’expression
  selon ses seules règles. {#setting.dialect}
- Le fuseau dans lequel les prochaines exécutions sont comptées et montrées. Votre fuseau et UTC sont en haut de la
  liste. {#setting.timeZone}
- Combien de prochaines exécutions le tableau liste. {#setting.runs}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Depuis le nouvel onglet {#new-tab}

{{facts.newTab}}

## Questions et réponses {#faq}

### Que signifient les messages d’erreur ? {#faq.errors}

Une erreur commence par la colonne de l’élément fautif, comptée en caractères à partir de 1. Les plus courantes :

- Un nombre hors de son champ nomme le champ et sa plage : minute 0–59, heure 0–23, jour du mois 1–31, mois 1–12,
  jour de la semaine 0–7 (1–7 en Quartz) et année {{facts.limits.MIN_YEAR}}–{{facts.limits.MAX_YEAR}}. Les cinq
  premières sont les plages de [POSIX crontab](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/crontab.html#tag_20_25_07),
  avec 7 ajouté pour dimanche.
- Une plage doit croître : `22-2` va à reculons, car une plage ne passe pas minuit ni la fin de la semaine. Écrivez
  plutôt deux plages : `22-23,0-2`.
- Un pas après `/` doit être un entier à partir de 1 : `*/0` et `*/x` sont refusés.
- {{ui:errors.emptyItem}} : deux virgules de suite, ou une virgule à l’un des bouts d’une liste.
- Une expression de plus de {{facts.limits.MAX_INPUT}} caractères est refusée avant d’être lue.

### Que signifie ? dans une expression cron ? {#faq.question}

`?` signifie n’importe quel jour, et laisse le choix du jour à l’autre champ de jour. Seuls les deux champs de jour
l’acceptent, et seulement comme champ entier : sinon l’outil dit {{ui:errors.questionDaysOnly}} ou
{{ui:errors.questionWhole}}. Quartz l’exige dans exactement l’un d’eux : {{ui:errors.quartzNeedsQuestion}} quand aucun
ne l’a, et {{ui:errors.quartzOneQuestion}} quand les deux l’ont. En cron Unix et en cron avec secondes, `?` est lu comme
`*`.

### Que signifient 5, 6 et 7 champs ? {#faq.fields}

Cinq champs, c’est du cron Unix : minute, heure, jour du mois, mois et jour de la semaine
([POSIX crontab](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/crontab.html#tag_20_25_07)). Six champs
mettent les secondes en premier, comme Spring. Quartz en prend six ou sept : les secondes d’abord et une année
facultative à la fin. Avec {{ui:options.dialect}} sur {{ui:dialects.auto}}, six champs sont lus comme du Quartz quand
un champ de jour est `?`, et comme du cron avec secondes sinon ; sous le champ, l’outil dit comment il a lu
l’expression. Choisissez un dialecte pour lire l’expression selon ses seules règles : il n’accepte alors que son propre
nombre de champs. Six champs avec l’année à la fin et sans secondes ne sont rien de cela : `0 12 * * ? *` dit
{{ui:errors.questionDaysOnly}}.

### Dimanche, est-ce 0 ou 7 ? {#faq.sunday}

Les deux, en cron Unix et en cron avec secondes : [POSIX crontab](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/crontab.html#tag_20_25_07)
numérote les jours de 0 à 6 à partir de dimanche, et l’outil prend aussi 7 pour dimanche, donc `5-7` va de vendredi à
dimanche. Quartz numérote les jours de 1 = dimanche à 7 = samedi, et 0 y est hors plage. Avec six ou sept champs et un
nombre dans le jour de la semaine, une note dit comment il a été lu. Avec secondes : {{ui:notes.secondsDowNumbers}}
Quartz : {{ui:notes.quartzDowNumbers}} Des noms comme `MON` ou `fri` désignent le même jour dans tous les dialectes.

### Comment le jour du mois et le jour de la semaine se combinent-ils ? {#faq.days}

Quand les deux champs de jour sont renseignés, un jour qui correspond à l’un des deux est un jour d’exécution : c’est la
règle de cron ([POSIX crontab](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/crontab.html#tag_20_25_07)).
Ainsi `0 0 1 * MON` s’exécute le 1er de chaque mois et chaque lundi, et l’outil dit {{ui:notes.or}} Quand l’un des deux
champs commence par `*`, un jour doit correspondre aux deux : `0 0 1 * */2` s’exécute le 1er seulement si c’est un
dimanche, un mardi, un jeudi ou un samedi, et l’outil dit {{ui:notes.andStar}} En Quartz, un champ de jour est toujours
`?`, et l’autre décide donc seul.

### Lit-il L, W et # ? {#faq.special}

Oui, dans tous les dialectes et en toute casse, chacun comme champ de jour entier :

- `L` est le dernier jour du mois, `L-3` trois jours avant lui, `LW` le dernier jour ouvré (lundi à vendredi).
- `15W` est le jour ouvré le plus proche du 15, jamais dans un autre mois : quand le 1er est un samedi, `1W` est le
  lundi 3.
- `FRIL` est le dernier vendredi du mois, et `MON#2` le deuxième lundi. `MON#5` ne s’exécute que dans les mois qui ont
  un cinquième lundi.

Dans une liste avec d’autres valeurs, ils sont refusés : {{ui:errors.domWhole}} ou {{ui:errors.dowWhole}}. `L` seul dans
le jour de la semaine dit {{ui:errors.dowLAlone}}.

### Comment gère-t-il les fuseaux horaires et l’heure d’été ? {#faq.dst}

Les exécutions sont comptées sur les horloges du fuseau de {{ui:options.timeZone}} : {{facts.defaults.timeZone}} tant
que vous n’en choisissez pas un autre, votre propre fuseau étant en haut de la liste. {{ui:buttons.copyRuns}} les copie
en heures ISO 8601 avec leur décalage. Quand les horloges changent, le tableau marque les exécutions qui se déplacent,
{{ui:runs.afterGap}} ou {{ui:runs.repeated}}, et dit : {{ui:runs.dst}} Une heure fixe veut dire que ni le champ des
minutes ni celui des heures ne commence par `*`. À Europe/Berlin, `30 2 * * *` s’exécute à 03:00 la nuit où les
horloges avancent, et `*/30 2 * * *` ne s’exécute pas cette nuit-là.

### Pourquoi dit-il que l’expression ne s’exécute jamais ? {#faq.never}

L’outil cherche les exécutions jour par jour, jusqu’à {{facts.limits.HORIZON_YEARS}} ans en avant (un cycle complet du
calendrier), et quand il n’en trouve aucune, il dit pourquoi :

- Aucun mois sélectionné n’a ce jour : `0 0 30 2 *` demande le 30 février.
- Le champ de l’année n’a que des années passées.
- Aucun jour ne correspond du tout : {{ui:noRuns.never years=HORIZON_YEARS}}

La description en mots montre quand même ce que l’expression demande.

### Puis-je coller une ligne d’un crontab ? {#faq.crontab}

Oui. Quand le sixième mot est une commande ou un nom d’utilisateur, pas un champ cron, l’outil lit les cinq premiers
champs comme du cron Unix et dit {{ui:readAs.crontab}}. Les macros `@yearly`, `@annually`, `@monthly`, `@weekly`,
`@daily`, `@midnight` et `@hourly` sont développées en leurs cinq champs, en toute casse. `@reboot` n’a pas d’heures à
lister : {{ui:errors.reboot}}

### L’expression est-elle envoyée quelque part ? {#faq.sent}

Non. L’outil lit l’expression, la décrit et calcule les exécutions dans l’onglet du navigateur ; son code ne fait
aucune requête réseau : il fonctionne donc hors ligne. Avec Pro, l’historique garde dans ce navigateur les expressions
que vous avez saisies ou collées, avec le dialecte, le fuseau horaire et le nombre d’exécutions, en clair. Les
exécutions sont recalculées à l’ouverture d’une entrée.

## Outils liés {#related}

{{facts.related}}

{{facts.checked}}
