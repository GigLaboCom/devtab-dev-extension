---
title: Générateur de chaînes aléatoires et de jetons
description: 'Générez des chaînes aléatoires depuis un alphabet choisi, ou des octets aléatoires en hex ou Base64, pour jetons, clés et données de test. Rien n’est envoyé.'
draft: true
keywords: [générateur de chaîne aléatoire, random string generator, jeton aléatoire, générateur de token, hex aléatoire, octets aléatoires, générateur de clé API, générateur de secret]
params:
  keyphrases: [générateur de chaîne aléatoire, générateur de token aléatoire]
---

# Générateur de chaînes aléatoires et de jetons

{{facts.summary}}

{{media.demo}}

L’outil Random String fabrique des chaînes pour les programmes : jetons, secrets, identifiants, données de test.
Tirez les caractères dans un alphabet prêt à l’emploi ou dans le vôtre, ou prenez des octets bruts écrits en
hexadécimal ou en Base64. Une chaîne ou des milliers à la fois.

Tout est produit dans l’onglet du navigateur avec le générateur aléatoire cryptographique du navigateur. Rien n’est
envoyé, et l’outil fonctionne hors connexion.

## Comment ça marche {#how}

L’outil s’ouvre avec des chaînes déjà prêtes. En mode {{ui:mode.characters}}, choisissez l’{{ui:options.alphabet}} et
la {{ui:options.length}} ; en mode {{ui:mode.bytes}}, choisissez le nombre d’{{ui:options.bytes}} et
l’{{ui:options.encoding}}. Chaque changement produit aussitôt de nouvelles chaînes, et {{ui:result.generate}} en
produit d’autres avec les mêmes réglages. Une ligne sous les boutons donne l’entropie de chaque chaîne en bits.

Jusqu’à {{facts.limits.LIVE_TOTAL}} caractères au total sont produits à chaque changement ; un lot plus grand est
produit un instant après que vous avez cessé de taper. Un long lot s’affiche dans un seul champ, prêt à copier.

## Pas à pas {#steps}

### Des chaînes, puis une clé en hexadécimal {#tour.main}

1. Dix chaînes de lettres et de chiffres sont prêtes. {#step.main.strings}
2. {{ui:mode.bytes}} donne plutôt des octets en hexadécimal. {#step.main.bytes}
3. Mettez {{ui:options.count}} à 1 pour une seule clé. {#step.main.count}
4. {{ui:result.copy}} la place dans le presse-papiers. {#step.main.copy}

### Choisir l’alphabet {#tour.alphabet}

1. {{ui:presets.crockford}} écarte I, L, O et U. {#step.alphabet.crockford}
2. Une {{ui:options.length}} plus courte donne des codes faciles à dicter. {#step.alphabet.length}
3. {{ui:presets.custom}} accepte les caractères que vous tapez. {#step.alphabet.custom}
4. Quatre lettres : deux bits d’entropie par caractère. {#step.alphabet.acgt}

## Réglages {#settings}

{{facts.settings}}

- {{ui:mode.characters}} tire des caractères dans un alphabet. {{ui:mode.bytes}} prend des octets aléatoires et les
  écrit dans un encodage. {#setting.mode}
- Les caractères où tirer : un alphabet prêt à l’emploi, ou {{ui:presets.custom}}. {#setting.preset}
- Votre propre alphabet pour {{ui:presets.custom}} : au moins deux caractères différents, sans espaces. Un caractère
  répété n’est utilisé qu’une fois. {#setting.custom}
- Le nombre de caractères de chaque chaîne, en mode {{ui:mode.characters}}. {#setting.length}
- Le nombre d’octets aléatoires de chaque chaîne, en mode {{ui:mode.bytes}}. {#setting.bytes}
- La façon dont les octets sont écrits. {#setting.encoding}
- Le nombre de chaînes à produire à la fois, une par ligne à la copie. {#setting.count}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Questions et réponses {#faq}

### Les chaînes sont-elles assez sûres pour des jetons et des secrets ? {#faq.secure}

Elles viennent du générateur aléatoire cryptographique du navigateur
([`crypto.getRandomValues`](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues)), et non de
`Math.random`, qui n’est pas conçu pour la sécurité
([MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math/random)). Chaque
caractère est tiré par échantillonnage avec rejet : chaque caractère de l’alphabet est donc aussi probable que les
autres, quelle que soit sa taille ; en mode {{ui:mode.bytes}}, les octets sont écrits tels que le générateur les
donne. Le code de l’outil ne fait aucune requête réseau, et il fonctionne hors connexion.

### Combien de bits d’entropie une chaîne a-t-elle ? {#faq.entropy}

La ligne sous les boutons l’indique pour chaque chaîne. En mode {{ui:mode.characters}}, c’est la longueur multipliée
par le log2 de la taille de l’alphabet : un caractère hexadécimal donne 4 bits, un caractère {{ui:presets.base64url}}
en donne 6. En mode {{ui:mode.bytes}}, chaque octet donne 8 bits, quel que soit l’encodage. Plus il y a de bits, plus
la chaîne est difficile à deviner : chaque bit double le nombre de chaînes à essayer.

### Quelle différence entre {{ui:mode.characters}} et {{ui:mode.bytes}} ? {#faq.modes}

{{ui:mode.characters}} tire chaque caractère dans un alphabet : vous choisissez donc la longueur de la chaîne.
{{ui:mode.bytes}} prend des octets aléatoires et les écrit dans un encodage : vous choisissez donc la quantité
d’aléa qu’elle contient. L’hexadécimal écrit chaque octet avec deux caractères, le Base64 avec environ un et un tiers
([RFC 4648](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)), avec un remplissage par `=` à la fin quand les
octets ne remplissent pas un groupe. Le Base64url utilise `-` et `_` au lieu de `+` et `/` et n’a pas de
remplissage : la chaîne peut donc figurer dans une URL ou un nom de fichier
([RFC 4648, section 5](https://www.rfc-editor.org/rfc/rfc4648.html#section-5)).

### Qu’est-ce que le Base32 de Crockford ? {#faq.crockford}

Un alphabet de chiffres et de lettres majuscules sans `I`, `L`, `O` ni `U`. Dans une chaîne recopiée à la main, aucun
`O` ne peut passer pour un `0`, et aucun `I` ni `L` pour un `1`.

### Deux chaînes peuvent-elles être identiques ? {#faq.repeat}

Oui, en principe : chaque chaîne est tirée indépendamment, et l’outil ne supprime pas les doublons. Avec peu de bits,
comme une courte chaîne de {{ui:presets.digits}}, un doublon est probable dans un grand lot ; avec beaucoup de bits,
il n’y a pas lieu de s’y attendre.

### Qu’accepte un alphabet personnalisé ? {#faq.custom}

Au moins deux caractères différents, sans espaces ni sauts de ligne ; un caractère tapé deux fois n’est utilisé
qu’une fois.

- {{ui:errors.customEmpty}}
- {{ui:errors.customTwo}}
- {{ui:errors.customSpace}}
- Une marque combinante ou une moitié de paire de substitution est refusée : ce n’est pas un caractère entier, ou
  elle se joint au caractère voisin.

### Combien de chaînes peut-il produire à la fois ? {#faq.limits}

Jusqu’à {{facts.limits.LIMITS.count}} chaînes, chacune de {{facts.limits.LIMITS.length}} caractères ou
{{facts.limits.LIMITS.bytes}} octets au plus, et {{facts.limits.LIMITS.total}} caractères ou octets au total. Un
alphabet personnalisé compte jusqu’à {{facts.limits.LIMITS.alphabet}} caractères. Jusqu’à
{{facts.limits.LIVE_TOTAL}} caractères au total sont produits à chaque changement ; un lot plus grand est produit
{{facts.limits.SETTLE_MS}} ms après que vous avez cessé de taper.

### L’outil conserve-t-il les chaînes ? {#faq.kept}

Seulement avec Pro, un mot de passe principal défini et l’historique déverrouillé, et alors uniquement chiffrées. Sans
mot de passe principal, ou tant que l’historique est verrouillé, rien n’est conservé, et un lot de plus de 1 Mio n’est
jamais conservé.

## Outils liés {#related}

{{facts.related}}

{{facts.checked}}
