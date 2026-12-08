---
title: Encoder et décoder Base64, avec URL-safe
description: 'Encoder base64 ou décoder base64, avec l’alphabet standard ou URL-safe, avec ou sans remplissage. Tout se passe dans l’onglet : rien n’est envoyé.'
draft: true
keywords: [encoder base64, décoder base64, base64 encode, base64 decode, encoder en base64, décoder base64, base64url, base64 url-safe, convertisseur base64, décoder base64 en texte]
params:
  keyphrases: [base64 encode, décoder base64]
---

# Encoder Base64 et décoder Base64, avec URL-safe

{{facts.summary}}

{{media.demo}}

L’outil Base64 transforme du texte en Base64 et du Base64 en texte. Le texte est pris en UTF-8 : toutes les langues et
tous les emoji reviennent à l’identique.

Il fonctionne dans l’onglet du navigateur, hors ligne : ni le texte ni le Base64 ne sont envoyés nulle part.

## Comment ça marche {#how}

En mode {{ui:options.encode}}, tapez ou collez du texte dans {{ui:panes.input}} ; le Base64 apparaît dans
{{ui:panes.result}} au fil de la frappe. Choisissez l’{{ui:options.alphabet}}, ajoutez ou non le
{{ui:options.padding}}, et une {{ui:options.lineLength}} si le Base64 doit être coupé en lignes.

En mode {{ui:options.decode}}, il n’y a rien à choisir : l’outil accepte les deux alphabets, avec ou sans remplissage,
et ignore les espaces et les sauts de ligne, si bien qu’un bloc copié depuis un fichier PEM se décode d’un coup. Une
erreur donne la ligne et la colonne du premier caractère incorrect, et le résultat reste vide. Les octets qui ne sont
pas du texte UTF-8 sont affichés en hexadécimal, et une note le signale.

{{ui:options.swap}} place le résultat dans la saisie et passe à l’autre mode. Une saisie de
{{facts.limits.LIVE_INPUT}} caractères au plus est traitée au fil de la frappe, une saisie plus longue un instant après
l’arrêt de la frappe. L’outil accepte jusqu’à {{facts.limits.MAX_INPUT}} caractères.

## Pas à pas {#steps}

### Encoder, passer en URL-safe, décoder de nouveau {#tour.main}

1. Collez un texte : il est encodé aussitôt. {#step.main.paste}
2. {{ui:options.urlSafe}} écrit `-` et `_` au lieu de `+` et `/`, et désactive le {{ui:options.padding}}.
   {#step.main.alphabet}
3. {{ui:options.swap}} décode le résultat : le même texte revient. {#step.main.swap}

### Décoder, et un caractère incorrect {#tour.decode}

{{media.shot.error}}

1. En mode {{ui:options.decode}}, collez du Base64 : le texte apparaît. {#step.decode.paste}
2. Un `=` là où il n’a pas sa place : l’erreur donne la ligne et la colonne. {#step.decode.padding}

## Réglages {#settings}

{{facts.settings}}

- {{ui:options.encode}} transforme du texte en Base64, {{ui:options.decode}} transforme du Base64 en texte.
  {#setting.mode}
- {{ui:options.standard}} utilise `+` et `/`. {{ui:options.urlSafe}} utilise `-` et `_`, qui peuvent figurer dans une
  adresse web ou un nom de fichier sans échappement. Le changer règle aussi le {{ui:options.padding}} comme cet alphabet
  l’a d’ordinaire. {#setting.alphabet}
- Ajoute des `=` à la fin pour que la longueur soit un multiple de quatre. {#setting.padding}
- Coupe le Base64 en lignes de 64 caractères (comme dans les fichiers PEM) ou de 76 (comme dans les e-mails), ou le
  laisse sur une seule ligne. {#setting.lineLength}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Depuis le nouvel onglet {#new-tab}

{{facts.newTab}}

## Questions et réponses {#faq}

### Le Base64, est-ce du chiffrement ? {#faq.encryption}

Non. Le Base64 écrit des octets avec 64 caractères imprimables, et n’importe qui peut l’inverser sans clé : collez
`YWRtaW46c2VjcmV0` en mode {{ui:options.decode}} et `admin:secret` apparaît. La norme le dit : le Base64 cache à l’œil
des informations facilement reconnaissables comme des mots de passe, mais n’apporte aucune confidentialité
([RFC 4648, section 12](https://www.rfc-editor.org/rfc/rfc4648.html#section-12)).

### Le texte que je colle est-il envoyé quelque part ? {#faq.sent}

Non. L’outil encode et décode dans l’onglet du navigateur, son code ne fait aucune requête réseau, et il fonctionne donc
aussi hors ligne. Avec Pro, l’historique garde dans ce navigateur le texte ou le Base64, les options et le résultat, en
clair : un mot de passe maître ne les chiffre pas. Une saisie plus grande que ce que l’outil accepte n’est pas conservée.

### Quelle différence entre {{ui:options.standard}} et {{ui:options.urlSafe}} ? {#faq.alphabets}

Seulement deux caractères. {{ui:options.standard}} utilise `+` et `/`
([RFC 4648, section 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)) ; {{ui:options.urlSafe}}, aussi appelé
base64url, utilise `-` et `_`, qui peuvent figurer dans une adresse web ou un nom de fichier sans échappement
([RFC 4648, section 5](https://www.rfc-editor.org/rfc/rfc4648.html#section-5)). Les parties d’un JSON Web Token sont en
base64url ([RFC 7515, section 2](https://www.rfc-editor.org/rfc/rfc7515.html#section-2)). Choisir un alphabet règle aussi
le {{ui:options.padding}} : activé pour {{ui:options.standard}}, désactivé pour {{ui:options.urlSafe}}. En mode
{{ui:options.decode}}, l’outil accepte les deux alphabets, même mélangés dans une seule saisie.

### À quoi sert le = à la fin, et puis-je le supprimer ? {#faq.padding}

Le Base64 transforme chaque groupe de 3 octets en 4 caractères. Quand le dernier groupe n’a que 1 ou 2 octets, il se
termine par `==` ou `=` pour que la longueur soit un multiple de quatre
([RFC 4648, section 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)). Le remplissage peut être omis quand la
longueur est connue autrement, comme le fait d’ordinaire le base64url dans les adresses
([RFC 4648, sections 3.2 et 5](https://www.rfc-editor.org/rfc/rfc4648.html#section-3.2)). {{ui:options.padding}} en décide
à l’encodage ; le décodage accepte le Base64 avec ou sans remplissage.

### Que signifient les messages d’erreur ? {#faq.messages}

Une erreur donne la ligne et la colonne du premier caractère incorrect, et le résultat reste vide.

- {{ui:errors.misplacedPadding}} : un `=` se trouve avant la fin, ou la longueur avec lui n’est pas un multiple de
  quatre. Taper `=` après `YWRtaW46c2VjcmV0` le signale à la ligne 1, colonne 17.
- {{ui:errors.oneTooMany}} : il reste un caractère après les groupes de quatre. Un caractère porte 6 bits, moins qu’un
  octet ([RFC 4648, section 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)) : un caractère a donc été perdu
  ou ajouté.
- Un caractère invalide, cité : il n’appartient à aucun des deux alphabets, et le Base64 doit alors être refusé
  ([RFC 4648, section 3.3](https://www.rfc-editor.org/rfc/rfc4648.html#section-3.3)). Les espaces, les tabulations et
  les sauts de ligne sont ignorés ; un caractère invisible, comme une espace insécable, est désigné par son point de
  code (`U+00A0`).
- {{ui:errors.dataUrl}} La saisie commence par `data:` ; {{tool:base64-image}} affiche l’image qu’elle contient.

### Pourquoi le résultat s’affiche-t-il en hexadécimal ? {#faq.hex}

Les octets décodés ne sont pas du texte UTF-8 : une image, une archive, une clé, ou une séquence UTF-8 brisée. L’outil
les affiche en hexadécimal, et une note le dit et compte les octets. {{tool:base64-file}} enregistre de tels octets dans
un fichier. Quand le texte commence par une marque d’ordre des octets, elle reste dans le texte et l’outil affiche
{{ui:messages.bom}}

### Fonctionne-t-il avec les emoji et le texte de n’importe quelle langue ? {#faq.unicode}

Oui. Le texte est pris en UTF-8 dans les deux sens : toutes les langues et tous les emoji reviennent à l’identique après
un aller-retour. Un demi-codet isolé, moitié d’un caractère que l’UTF-8 ne peut pas écrire, est encodé en U+FFFD, le
caractère de remplacement.

### Pourquoi couper le Base64 en lignes de 64 ou 76 caractères ? {#faq.lines}

Certains formats l’exigent : les fichiers PEM utilisent des lignes de 64 caractères et les e-mails MIME des lignes de
76. Ailleurs, le Base64 ne devrait pas avoir de sauts de ligne
([RFC 4648, section 3.1](https://www.rfc-editor.org/rfc/rfc4648.html#section-3.1)) ; la {{ui:options.lineLength}} est donc
{{facts.defaults.lineLength}} par défaut. Le décodage ignore les sauts de ligne, si bien qu’un bloc copié depuis un
fichier PEM se décode d’un coup.

### Quelle longueur de texte accepte-t-il ? {#faq.limits}

Jusqu’à {{facts.limits.MAX_INPUT}} caractères ; au-delà, l’outil affiche {{ui:messages.tooLarge max=MAX_INPUT}} Jusqu’à
{{facts.limits.LIVE_INPUT}} caractères sont traités au fil de la frappe, une saisie plus longue un instant après l’arrêt
de la frappe.

### Quelle norme suit-il ? {#faq.standard}

[RFC 4648](https://www.rfc-editor.org/rfc/rfc4648.html) : le Base64 à la section 4, le base64url à la section 5, le
remplissage à la section 3.2. Les tests de l’outil vérifient les vecteurs de test de la norme
([section 10](https://www.rfc-editor.org/rfc/rfc4648.html#section-10)) dans les deux sens et dans les deux alphabets.

## Outils liés {#related}

{{facts.related}}

{{facts.checked}}
