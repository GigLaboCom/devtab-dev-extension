---
title: Convertisseur hex vers texte et texte vers hex
description: 'Transformez un texte en octets hex et un hex en texte, en UTF-8, UTF-16 ou ISO-8859-1. Formats espacé, tableau C ou dump, nombre d’octets, rien n’est envoyé.'
draft: true
keywords: [hex vers texte, texte vers hex, hex vers ascii, ascii vers hex, décodeur hexadécimal, utf-8 vers hex, hexdump, hex to text, text to hex]
params:
  keyphrases: [hex vers texte, texte vers hex]
---

# Convertisseur hex vers texte et texte vers hex

{{facts.summary}}

{{media.demo}}

L’outil Hex et texte montre les octets d’un texte en hex et relit l’hex comme du texte. Il compte les octets, signale où
les octets ne sont pas valides dans l’encodage choisi, et affiche les caractères de contrôle sous forme de symboles.

Il fonctionne dans l’onglet du navigateur, hors ligne : rien de ce que vous collez n’est envoyé.

## Comment ça marche {#how}

En mode {{ui:options.toHex}}, le texte est converti en octets dans l’{{ui:options.encoding}} choisi et écrit en hex dans
le {{ui:options.format}} choisi. Le texte est pris tel quel, sans rognage ; un saut de ligne est l’octet `0a`.

En mode {{ui:options.toText}}, l’outil lit l’hex sous de nombreuses formes : `48656c6c6f`, `48 65 6c`, `0x48, 0x65`,
`\x48\x65`, un tableau C avec ses accolades. Les espaces, les virgules et les sauts de ligne séparent les octets. Une
erreur nomme la ligne et la colonne. Les octets qui ne sont pas valides dans l’encodage s’affichent comme U+FFFD, et une
note nomme le premier.

{{ui:options.swap}} place le résultat dans l’entrée et inverse le sens. Le résultat suit chaque modification jusqu’à
{{facts.limits.LIVE_INPUT}} caractères ; une entrée plus grande est convertie après une courte pause.

## Pas à pas {#steps}

### Du texte à l’hex et retour {#tour.main}

1. Saisissez un texte : octets hex et nombre s’affichent. {#step.main.text}
2. {{ui:options.format}} : octets espacés, avec deux-points, tableau C ou dump. {#step.main.format}
3. {{ui:options.swap}} relit l’hex comme du texte. {#step.main.swap}
4. Copiez le résultat. {#step.main.copy}

### Des octets d’un autre encodage {#tour.encoding}

{{media.shot.not-utf8}}

1. {{ui:options.toText}} lit des octets écrits en hex. {#step.encoding.direction}
2. Un octet non UTF-8 devient U+FFFD, et une note indique sa place. {#step.encoding.bytes}
3. En ISO-8859-1, chaque octet est un caractère. {#step.encoding.latin1}

## Réglages {#settings}

{{facts.settings}}

- Indique si l’outil transforme du texte en hex ou de l’hex en texte. {{ui:options.swap}} le change aussi. {#setting.mode}
- Comment le texte devient des octets et inversement. Un seul encodage sert dans les deux sens. {#setting.encoding}
- Comment {{ui:options.toHex}} écrit les octets : attachés, espacés, avec des deux-points ou des virgules, en tableau C,
  en échappements `\x`, ou en dump avec décalages et texte. {#setting.format}
- Écrit les chiffres hex en majuscules. {#setting.uppercase}
- Coupe l’hex en lignes de tant d’octets. Sans effet sur {{ui:formats.dump}}, qui en a toujours 16. {#setting.bytesPerLine}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Depuis le nouvel onglet {#new-tab}

{{facts.newTab}}

## Questions et réponses {#faq}

### Pourquoi le texte affiche-t-il � à la place de certains caractères ? {#faq.replacement}

Les octets ne sont pas du texte valide dans l’{{ui:options.encoding}} choisi. Chaque séquence invalide s’affiche comme
U+FFFD, le caractère de remplacement, et une note nomme l’octet où le problème commence. En UTF-8, il peut s’agir d’un
texte écrit dans un autre encodage, comme `e9` pour é en ISO-8859-1, ou d’un caractère coupé en son milieu
([RFC 3629, section 3](https://www.rfc-editor.org/rfc/rfc3629.html#section-3)). En UTF-16, c’est un demi-substitut isolé
ou un dernier octet impair ([RFC 2781, section 2](https://www.rfc-editor.org/rfc/rfc2781.html#section-2)). Choisissez
ISO-8859-1 pour voir chaque octet comme un caractère.

### Quelles formes d’hex peut-il lire ? {#faq.input}

Des chiffres attachés (`48656c6c6f`) ou en groupes, avec `0x` devant chaque octet ou devant une suite entière, des
échappements `\x`, et un tableau C avec ses accolades. Les espaces, les sauts de ligne, les virgules, les deux-points, les
points-virgules, les tirets et les crochets séparent les octets, et les formes peuvent être mélangées ; les minuscules et
les majuscules sont toutes lues. La sortie de `xxd` ou de `hexdump -C` ne l’est pas : {{ui:errors.dump}}

### Que signifient les messages d’erreur ? {#faq.errors}

Chaque erreur nomme la ligne et la colonne.

- Un caractère n’est pas un chiffre hex : une faute de frappe, ou une lettre après `f`. Un caractère que personne ne voit
  est nommé par son point de code, comme U+200B.
- Un nombre impair de chiffres hex : il manque la moitié d’un octet à un groupe, et l’erreur cite le groupe.
- {{ui:errors.prefixEmpty}}, {{ui:errors.escapeEmpty}} : un préfixe sans rien derrière.
- Dans {{ui:options.toHex}}, un caractère n’est pas en ISO-8859-1 : cet encodage n’a que les 256 premiers points de code.
  Choisissez UTF-8 ou UTF-16 pour lui.

### Quelle est la différence entre l’hex et le texte ? {#faq.bytes}

Le texte, ce sont des caractères ; un fichier ou un message contient des octets, et l’hex écrit chaque octet avec deux
chiffres de `00` à `ff`. Un encodage fait passer de l’un à l’autre. Un caractère ASCII
([RFC 20](https://www.rfc-editor.org/rfc/rfc20.html)) est un octet en UTF-8 et en ISO-8859-1 : `H` donne `48`. Les autres
caractères prennent de deux à quatre octets en UTF-8, donc `é€😀` fait 9 octets. En UTF-16, chaque caractère en prend deux
ou quatre. L’outil compte les octets sous l’hex.

### Quel encodage choisir ? {#faq.encodings}

Celui dans lequel les octets ont été écrits. L’UTF-8 ([RFC 3629](https://www.rfc-editor.org/rfc/rfc3629.html)) est le choix
par défaut. UTF-16 LE et BE ([RFC 2781](https://www.rfc-editor.org/rfc/rfc2781.html)) diffèrent par l’ordre des deux octets
de chaque unité de code ; {{ui:options.toHex}} les écrit sans marque d’ordre des octets. L’ISO-8859-1 fait de chaque octet
un caractère, octet pour point de code ; ce n’est pas windows-1252, que les navigateurs désignent par l’étiquette `latin1`
([MDN : encodages](https://developer.mozilla.org/en-US/docs/Web/API/Encoding_API/Encodings)). {{ui:options.toText}}
conserve la marque d’ordre des octets au début et affiche {{ui:notes.bom}}

### Pourquoi certains caractères s’affichent-ils comme des symboles ? {#faq.controls}

Ce sont des caractères de contrôle, comme NUL, un retour chariot ou DEL, qui n’ont pas de forme propre. Le résultat les
montre sous forme de symboles comme ␀ et ␍, et une note dit combien ; les tabulations et les sauts de ligne restent tels
quels. Les caractères de contrôle C1 (U+0080 à U+009F) n’ont pas de symboles et restent invisibles. {{kit:copy.copy}} et
{{ui:options.swap}} prennent les vrais caractères, pas les symboles.

### Peut-il convertir un nombre hexadécimal en décimal ? {#faq.number}

Non : il lit l’hex comme des octets de texte. {{tool:number-base}} convertit un nombre entre l’hexadécimal, le décimal et
d’autres bases.

### Quelle taille d’entrée peut-il accepter ? {#faq.limits}

{{ui:options.toHex}} accepte jusqu’à {{facts.limits.MAX_TEXT_INPUT}} caractères ; au-delà, l’outil affiche
{{ui:errors.textTooLarge max=MAX_TEXT_INPUT}} {{ui:options.toText}} accepte jusqu’à {{facts.limits.MAX_HEX_INPUT}} caractères ;
au-delà : {{ui:errors.hexTooLarge max=MAX_HEX_INPUT}} Le résultat suit chaque modification jusqu’à
{{facts.limits.LIVE_INPUT}} caractères, et une entrée plus grande est convertie {{facts.limits.SETTLE_MS}} ms après la
dernière modification.

### Ce que je colle est-il envoyé quelque part ? {#faq.sent}

Non. L’outil convertit dans l’onglet du navigateur, son code ne fait aucune requête réseau, donc il fonctionne aussi hors
ligne. Avec Pro, l’historique conserve dans ce navigateur le texte ou l’hex que vous avez saisi, avec les options et le
résultat. Ils sont conservés en clair : un mot de passe maître ne les chiffre pas. Une entrée au-delà des limites n’est
pas conservée.

## Outils associés {#related}

{{facts.related}}

{{facts.checked}}
