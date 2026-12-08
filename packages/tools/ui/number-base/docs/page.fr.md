---
title: Convertisseur hexadécimal, binaire, octal
description: 'Convertisseur hexadécimal vers décimal, binaire, octal et toute base jusqu’à 36, avec complément à deux et octets. Exact à toute longueur, hors ligne.'
draft: true
keywords: [convertisseur hexadécimal, convertisseur de bases, convertisseur binaire, hex en décimal, décimal en binaire, calculatrice de complément à deux, convertisseur de base numérique, number base converter]
params:
  keyphrases: [convertisseur de bases, hex en décimal]
---

# Convertisseur hexadécimal, binaire, octal et bases jusqu’à 36

{{facts.summary}}

{{media.demo}}

L’outil Bases numériques montre un entier en binaire, octal, décimal, hexadécimal et une base de plus de votre choix,
jusqu’à 36. Il lit les nombres négatifs avec un signe moins ou en complément à deux, et montre les octets du nombre.

Les nombres sont exacts quelle que soit leur longueur : un nombre de 30 chiffres n’est pas arrondi. Tout se passe dans
l’onglet du navigateur, hors ligne.

## Comment ça marche {#how}

Saisissez ou collez un nombre dans n’importe quel champ : {{ui:fields.binary}}, {{ui:fields.octal}},
{{ui:fields.decimal}}, {{ui:fields.hexadecimal}} ou {{ui:fields.base}}. Ce champ garde votre texte tel que saisi ; les
quatre autres montrent le nombre dans leur base. La base du dernier champ est le nombre à côté de son nom, de
{{facts.limits.MIN_RADIX}} à {{facts.limits.MAX_RADIX}}.

Un préfixe comme `0x`, `0o` ou `0b` est compris dans son propre champ. Les espaces, `_` et `'` entre les chiffres sont
ignorés, de même que les virgules entre les milliers dans {{ui:fields.decimal}}. Quand un caractère n’a pas sa place, le
message sous le champ nomme sa colonne et dit pourquoi.

Sous les champs, {{ui:details.label}} montre la longueur en bits et en octets et les octets dans les deux sens. Avec
{{ui:options.twos}}, il montre aussi le nombre lu comme {{ui:details.signed}} et comme {{ui:details.unsigned}}. Chaque
champ et chaque ligne a son propre bouton de copie.

## Pas à pas {#steps}

### Convertir un nombre, et un négatif en complément à deux {#tour.main}

1. Collez un nombre hex : il s’affiche dans chaque base. {#step.main.hex}
2. Choisissez {{ui:options.twos}} pour les nombres négatifs. {#step.main.twos}
3. Un nombre négatif devient son motif sur 32 bits. {#step.main.decimal}
4. Chaque champ a son bouton de copie. {#step.main.copy}

### Virgules et groupes de chiffres {#tour.grouping}

1. Les virgules entre groupes de trois chiffres sont acceptées. {#step.grouping.commas}
2. {{ui:options.grouped}} découpe le binaire en groupes de quatre. {#step.grouping.group}

### Ce qui n’est pas un entier {#tour.errors}

{{media.shot.fraction}}

1. Une fraction est refusée, et le message nomme la colonne. {#step.errors.fraction}
2. La notation exponentielle aussi : seuls les entiers sont lus. {#step.errors.exponent}

## Réglages {#settings}

{{facts.settings}}

- {{ui:options.sign}} lit et écrit `-255`. {{ui:options.twos}} écrit un nombre négatif comme le motif de bits qu’un
  ordinateur stocke, et lit comme négatif un motif dont le bit de poids fort est à 1. {#setting.negative}
- Le nombre de bits en mode {{ui:options.twos}} : 8, 16, 32 ou 64. Un nombre qui ne tient pas est refusé, et le message
  donne la plage. {#setting.width}
- Écrit les chiffres au-dessus de 9 en lettres capitales : `FF` au lieu de `ff`. {#setting.uppercase}
- Découpe les chiffres en groupes : quatre en binaire et en hex, trois en octal, milliers avec virgules en décimal. La
  copie prend le nombre sans eux. {#setting.grouped}
- Écrit `0b`, `0o` et `0x` devant les nombres binaires, octaux et hex. {#setting.prefixes}
- La base du dernier champ, de {{facts.limits.MIN_RADIX}} à {{facts.limits.MAX_RADIX}}. {#setting.radix}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Depuis le nouvel onglet {#new-tab}

{{facts.newTab}}

## Questions et réponses {#faq}

### Comment écrit-il un nombre négatif en binaire ou en hex ? {#faq.negative}

De deux façons, choisies dans {{ui:options.negative}}. {{ui:options.sign}} écrit le moins dans chaque base : `-255` est
`-ff` en hex. {{ui:options.twos}} écrit le motif de bits qu’un ordinateur stocke dans la {{ui:options.width}} choisie :
`-1` est `ff` sur 8 bits et `ffffffff` sur 32 bits, et {{ui:fields.binary}} et {{ui:fields.hexadecimal}} sont complétés
sur toute la largeur. {{ui:fields.decimal}} montre toujours le nombre signé.

### Comment lire FFFF comme un nombre négatif ? {#faq.signed}

Activez {{ui:options.twos}}, choisissez la {{ui:options.width}} dans laquelle la valeur a été stockée, et saisissez-la
dans {{ui:fields.hexadecimal}}. Un motif dont le bit de poids fort est à 1 est lu comme négatif : `ffff` sur 16 bits
vaut `-1`. Sous {{ui:details.label}}, l’outil montre les mêmes bits lus des deux façons, {{ui:details.signed}} et
{{ui:details.unsigned}}. Un nombre qui ne tient pas dans la largeur est refusé, et le message donne la plage.

### Peut-il convertir des fractions ou des nombres comme 1e3 ? {#faq.fractions}

Non. L’outil ne convertit que des entiers, et dit {{ui:errors.fraction}} pour `1.5` et {{ui:errors.exponent}} pour
`1e3`.

### Quels préfixes et séparateurs comprend-il ? {#faq.prefixes}

`0x`, `0o` et `0b`, en toute casse, chacun dans son propre champ : {{ui:fields.hexadecimal}}, {{ui:fields.octal}} et
{{ui:fields.binary}}. Le préfixe d’un autre champ, comme `0x` dans {{ui:fields.decimal}}, reçoit un message qui nomme le
bon champ. {{ui:fields.decimal}} ne prend aucun préfixe : un zéro initial n’y est qu’un zéro, `010` vaut dix. Les
espaces, `_` et `'` entre les chiffres sont ignorés, de même que les virgules entre les milliers dans
{{ui:fields.decimal}} ; {{ui:options.prefixes}} et {{ui:options.grouped}} les écrivent dans les résultats.

### Que signifient les messages d’erreur ? {#faq.messages}

Chacun nomme la colonne du premier caractère qui n’a pas sa place.

- Un caractère qui n’est pas un chiffre de la base du champ, comme `g` en hex ou `2` en binaire.
- {{ui:errors.noDigits}}
- {{ui:errors.commas}}
- {{ui:errors.comma}}
- {{ui:errors.radix}}

### Quelle taille de nombre peut-il prendre ? {#faq.limits}

Jusqu’à {{facts.limits.MAX_DIGITS}} chiffres, et chaque chiffre est exact : l’outil compte avec de grands entiers, un
nombre de 30 chiffres n’est donc pas arrondi. Sous {{ui:details.label}}, jusqu’à {{facts.limits.MAX_SHOWN_BYTES}} octets
sont écrits, et un nombre plus long donne le compte.

### Que sont les octets big-endian et little-endian ? {#faq.bytes}

Les mêmes octets du nombre dans deux ordres. {{ui:details.bytesBigEndian}} met l’octet de poids fort en premier, comme
le nombre s’écrit ; {{ui:details.bytesLittleEndian}} met l’octet de poids faible en premier. Un nombre négatif n’a des
octets qu’en mode {{ui:options.twos}} : {{ui:details.noBytes}}

### Quels chiffres utilise une base supérieure à 16 ? {#faq.digits}

Après `0`–`9` viennent les lettres `a` à `z`, donc la base 36 les utilise toutes. Les majuscules et les minuscules sont
lues de la même façon ; {{ui:options.uppercase}} écrit les résultats en capitales.

## Outils liés {#related}

{{facts.related}}

{{facts.checked}}
