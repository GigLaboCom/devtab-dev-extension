---
title: 'Convertisseur d’unités : Ko, Kio, Mbps'
description: 'Convertissez octets, Ko et Kio, Mo et Mio, bits et Mbps exactement, et calculez la durée d’un transfert. Dit comment Ko, Mo, Go ont été lus. Rien n’est envoyé.'
draft: true
keywords: [convertisseur d’unités de données, ko en kio, mo en mio, gio en go, mbps en mo/s, convertisseur d’octets, calcul de durée de transfert, data size converter]
params:
  keyphrases: [convertisseur d’unités de données, calcul de durée de transfert]
---

# Convertisseur d’unités de données : Ko ou Kio, Mbps en Mo/s

{{facts.summary}}

{{media.demo}}

L’outil Unités de données convertit une taille ou un débit dans toutes les unités à la fois : décimales (ko, Mo, Go) et
binaires (Kio, Mio, Gio), octets et bits. Les nombres sont exacts, calculés avec des entiers et des fractions, pas en
virgule flottante. Il calcule aussi la durée d’un transfert, le débit qu’il exige ou la taille qu’il déplace.

Il fonctionne dans l’onglet du navigateur, hors ligne. Rien de ce que vous saisissez n’est envoyé.

## Comment ça marche {#how}

Dans {{ui:tasks.convert}}, saisissez une valeur dans {{ui:fields.value}} : une taille comme `1.5 GiB` ou `250 MB`, ou un
débit comme `100 Mbps` ou `12.5 MB/s`. Un nombre seul est en octets ; un `b` minuscule est un bit, un `B` majuscule un
octet, et une note dit comment une unité douteuse a été lue. Chaque unité est listée dessous, chaque ligne avec son
propre bouton de copie ; une copie est le nombre sans groupes de chiffres.

Ko, Mo et Go signifient pour les uns des puissances de 1 000 et pour les autres des puissances de 1 024 (Windows
parmi eux). {{ui:options.reading}} choisit laquelle, et une ligne sous le champ dit ce que donnerait l’autre lecture.

{{ui:tasks.transfer}} prend deux éléments parmi une taille, un débit et une durée et calcule le troisième ;
{{ui:fields.overhead}} retire une part du débit pour le surcoût du protocole. {{ui:tasks.suffixes}} est un tableau de la
façon dont des programmes comme dd, Kubernetes, la JVM et Redis lisent les suffixes de taille.

## Pas à pas {#steps}

### Convertir une taille {#tour.main}

1. Collez une taille : toutes les unités, décimales et binaires, exactes au dernier chiffre. {#step.main.value}
2. Dessous, la même taille en bits. {#step.main.bits}
3. Chaque ligne copie son nombre, sans groupes de chiffres. {#step.main.copy}

### Comment Mo est lu {#tour.reading}

1. `250 MB` est lu en décimal : 250 000 000 octets. La ligne sous le champ dit ce que donnerait le binaire.
   {#step.reading.decimal}
2. Avec {{ui:readings.binary}}, Mo signifie 1 048 576 octets, et 250 Mo font exactement 250 Mio. {#step.reading.binary}

### Combien de temps dure un transfert {#tour.transfer}

{{media.shot.transfer}}

1. 4,7 Go à 100 Mbps prennent 6 minutes 16 secondes. {#step.transfer.rate}
2. Chaque ligne se copie seule : ici la durée en h:mm:ss. {#step.transfer.copy}

## Réglages {#settings}

{{facts.settings}}

- Ce que fait l’outil : convertir une valeur, calculer un transfert, ou montrer comment des programmes lisent les
  suffixes de taille. {#setting.task}
- Si Ko, Mo, Go sont des puissances de 1 000 (SI) ou de 1 024 (JEDEC, Windows). Kio, Mio, Gio et ko ne laissent jamais
  de doute. {#setting.reading}
- {{ui:digits.exact}} montre tous les chiffres ; un nombre de chiffres significatifs arrondit les longs, marqués par ≈.
  {#setting.digits}
- Lequel de la taille, du débit et de la durée {{ui:tasks.transfer}} calcule à partir des deux autres. {#setting.solve}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Depuis le nouvel onglet {#new-tab}

{{facts.newTab}}

## Questions et réponses {#faq}

### Quelle différence entre Mo et Mio ? {#faq.mib}

ko, Mo et Go portent les préfixes SI kilo, méga et giga, qui sont des puissances de 1 000
([préfixes SI](https://www.bipm.org/fr/measurement-units/si-prefixes)) : 1 Mo font 1 000 000 octets. Kio, Mio et Gio sont
les préfixes binaires de l’IEC, des puissances de 1 024 : 1 Mio font 1 048 576 octets. KB, MB et GB servent aussi pour
des puissances de 1 024, Windows entre autres, l’outil les lit donc selon {{ui:options.reading}}, {{facts.defaults.reading}}
par défaut, et la ligne sous le champ dit ce que donne l’autre lecture : `250 MB` font 250 000 000 octets, ou
262 144 000 octets en binaire. Un `k` minuscule, comme dans `kB`, vaut toujours 1 000, et les unités avec `i` sont
toujours binaires.

### Pourquoi un disque de 1 To s’affiche-t-il comme 931 Go ? {#faq.drive}

1 To lu en décimal font 1 000 000 000 000 octets, soit 931,322574615478515625 Gio. Un programme qui compte en
puissances de 1 024 et écrit le résultat en Go l’affiche comme 931 Go. Saisissez `1 TB` pour le voir dans toutes les
unités.

### Comment convertir des Mbps en Mo/s ? {#faq.mbps}

Divisez par 8 : un octet fait 8 bits. `100 Mbps` font 12,5 Mo/s, ou 11,920928955078125 Mio/s. Un débit en bits ne suit
pas {{ui:options.reading}} : les vitesses de liaison sont SI, donc `100 Mbps` font toujours 100 000 000 bits par
seconde, alors que `MB/s` suit la lecture comme les tailles. Dans une unité, un `b` minuscule est un bit et un `B`
majuscule un octet : `20mb` est lu comme des mégabits, et une note le dit et dit comment écrire des mégaoctets. Les
débits sont par seconde : `Mbps`, `Mbit/s`, `MB/s`, `MiB/s` ; `5 MB/h` est refusé et l’outil demande `MB/s`.

### Combien de temps durera un transfert ? {#faq.transfer}

{{ui:tasks.transfer}} prend deux éléments parmi une taille, un débit et une durée et calcule le troisième : `4.7 GB` à
`100 Mbps` prennent 6 minutes 16 secondes. Une durée peut s’écrire {{ui:placeholders.time}}. {{ui:fields.overhead}}
retire une part du débit pour le surcoût du protocole : avec 12,5 %, le débit effectif est de 87,5 Mbps, et le même
transfert prend environ 7 minutes 9,714 secondes.

### Comment lit-il les virgules et les points dans un nombre ? {#faq.numbers}

Un nombre comme `1,500` ou `1.500`, avec une marque et exactement trois chiffres après, peut signifier l’un ou l’autre :
l’outil dit donc comment il l’a lu : `1,500 MB` comme 1500 (une virgule entre les milliers) et `1.500 MB` comme 1,5 (un
point décimal), chacun avec une note sur la façon d’écrire l’autre. Sinon, une marque seule est la marque décimale :
`1,5 GB` font 1,5 Go. Avec les deux, la dernière est la marque décimale : `1,234.5` et `1.234,5` sont identiques. Les
espaces et `_` peuvent grouper les chiffres, et `1e9 B` est un exposant. Un nombre seul est en octets :
{{ui:notes.noUnit}}

### Que signifient les messages d’erreur ? {#faq.messages}

La plupart nomment la colonne où se trouve le problème.

- `512m`, `4K` ou `256Mi` : un préfixe sans `B` ni `bit` n’est pas une unité. L’outil propose les trois lectures, comme
  `4 kB`, `4 KiB` ou `4 kbit`, et renvoie à {{ui:tasks.suffixes}}.
- Une unité inconnue, comme `XB`, est refusée avec la liste des unités que l’outil connaît.
- {{ui:errors.negative}} {{ui:errors.sign}}
- {{ui:errors.noNumber}} {{ui:errors.leadingMark}}
- {{ui:errors.zeroRate}}
- Une valeur de plus de {{facts.limits.MAX_TEXT}} caractères est refusée.

### Que signifient K, M et G dans dd, Kubernetes ou la JVM ? {#faq.suffixes}

Cela dépend du programme. {{ui:tasks.suffixes}} liste comment neuf programmes lisent les suffixes de taille, chacun
d’après sa propre documentation. La JVM : {{ui:suffixes.rows.jvm.means}}. Redis : {{ui:suffixes.rows.redis.means}}.
Mémoire de Kubernetes : {{ui:suffixes.rows.kubernetes.means}}.

### Les nombres sont-ils exacts ? {#faq.exact}

Oui. L’outil travaille avec des entiers et des fractions, pas en virgule flottante : `1.5 GiB` font donc exactement
1 610 612 736 octets, et une petite valeur est écrite avec tous ses chiffres, jamais avec un exposant. Une fraction qui
ne finit jamais est arrondie et marquée par `≈` ; une durée de transfert donne aussi la fraction exacte, comme
3008/7 secondes. {{ui:options.digits}} arrondit les longs nombres à moins de chiffres significatifs ; la partie entière
n’est jamais raccourcie.

### Ce que je saisis est-il envoyé quelque part ? {#faq.sent}

Non. L’outil calcule tout dans l’onglet du navigateur, et son code ne fait aucune requête réseau : il fonctionne donc
hors ligne. Avec Pro, l’historique garde dans ce navigateur les valeurs que vous avez converties et les champs d’un
transfert, avec la façon dont KB, MB, GB ont été lus, en clair : un mot de passe principal ne les chiffre pas.

## Outils liés {#related}

{{facts.related}}

{{facts.checked}}
