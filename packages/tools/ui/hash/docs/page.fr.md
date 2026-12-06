---
title: Générateur de hash MD5, SHA-256 et HMAC
description: 'MD5, SHA-1, SHA-256, SHA-384 et SHA-512 d’un texte, d’un hex, d’un Base64 ou d’un fichier, et leur HMAC avec votre clé. Rien n’est envoyé.'
draft: true
keywords: [générateur de hash, hash sha256, hash md5, hash sha1, sha512, générateur hmac, somme de contrôle, checksum, hash de fichier, hash generator]
params:
  keyphrases: [générateur de hash, hash sha256]
---

# Générateur de hash MD5, SHA-1, SHA-256 et HMAC

{{facts.summary}}

{{media.demo}}

L’outil Hash calcule cinq hashes à la fois : MD5, SHA-1, SHA-256, SHA-384 et SHA-512. Il hache du texte, des octets écrits
en hex ou en Base64, ou un fichier de n’importe quelle taille. Avec {{ui:options.hmac}} activé, il calcule le HMAC de
chacun avec votre clé.

Il fonctionne dans l’onglet du navigateur, hors ligne. Ni l’entrée ni la clé ne sont envoyées nulle part.

## Comment ça marche {#how}

Choisissez ce qu’est {{ui:options.input}} : {{ui:options.modeText}}, Hex, Base64 ou {{ui:options.modeFile}}. Le texte est
haché en UTF-8, exactement tel qu’il est dans le champ : les espaces et les sauts de ligne sont aussi des octets. L’outil
le signale quand le texte se termine par un saut de ligne ou commence ou se termine par une espace. Un texte allant
jusqu’à {{facts.limits.LIVE_BYTES}} octets est haché à chaque modification ; une entrée plus grande attend une pause dans la
frappe. Le texte, l’hex et le Base64 acceptent jusqu’à {{facts.limits.MAX_INPUT_BYTES}} octets.

Un fichier est lu par morceaux en arrière-plan, avec le pourcentage, la vitesse et le temps restant. Sa taille n’est pas
limitée, et son contenu n’entre jamais dans l’historique.

Collez un hash attendu dans {{ui:panes.compare}} : de l’hex en minuscules ou en majuscules, ou du Base64, éventuellement
suivi d’un nom de fichier comme l’écrivent les fichiers de sommes de contrôle. La ligne qui correspond est marquée
{{ui:compare.match}}.

MD5 et SHA-1 ne résistent pas aux collisions : ne les utilisez que pour comparer avec des sommes de contrôle existantes.

## Pas à pas {#steps}

### Hacher un texte et le vérifier {#tour.main}

1. Saisissez un texte : ses cinq hashes apparaissent. {#step.main.text}
2. Un saut de ligne final fait partie des octets hachés, et l’outil le signale. {#step.main.newline}
3. Collez le hash attendu dans {{ui:panes.compare}} : la bonne ligne est marquée. {#step.main.compare}
4. Copiez le hash voulu. {#step.main.copy}

### HMAC avec une clé {#tour.hmac}

{{media.shot.hmac}}

1. Saisissez le message. {#step.hmac.text}
2. Activez {{ui:options.hmac}} : les hashes attendent une clé. {#step.hmac.on}
3. Saisissez la clé : chaque ligne montre son HMAC. {#step.hmac.key}

## Réglages {#settings}

{{facts.settings}}

- Comment l’entrée est lue : comme du texte UTF-8, comme des octets écrits en hex ou en Base64, ou comme un fichier. {#setting.inputFormat}
- Comment les hashes sont écrits : en hex minuscules ou majuscules, ou en Base64. Le changer ne recalcule pas les hashes.
  {#setting.output}
- Calcule le HMAC de chaque algorithme avec la clé au lieu du hash simple. Les réglages enregistrés ne contiennent jamais
  la clé ; seul l’historique la conserve, chiffrée, quand un mot de passe maître est défini. {#setting.hmac}
- Comment la clé HMAC est lue : comme du texte UTF-8, de l’hex ou du Base64. {#setting.keyFormat}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Questions et réponses {#faq}

### Peut-on déchiffrer ou inverser un hash ? {#faq.reverse}

Non. Un hash n’est pas un chiffrement : il n’y a ni clé ni rien à déchiffrer, et cet outil ne fait que calculer des
hashes. Les algorithmes SHA-2 sont dits sûrs parce qu’il est impossible en pratique de trouver un message qui donne un
condensat connu ([RFC 6234, section 1](https://www.rfc-editor.org/rfc/rfc6234.html#section-1)). Le hash d’un mot de passe
court ou courant peut tout de même être retrouvé en hachant des essais jusqu’à obtenir une correspondance : un mot de
passe demande donc un hash lent, et {{tool:password-hash}} produit des hashes bcrypt, Argon2, scrypt et PBKDF2.

### {{logic:MD5}} et {{logic:SHA-1}} sont-ils encore sûrs ? {#faq.weak}

Pour des sommes de contrôle, oui ; pour la sécurité, non. L’outil affiche {{ui:notes.weak}} Les attaques publiées contre
les deux montrent qu’il ne faut pas les employer là où la résistance aux collisions est nécessaire, c’est-à-dire là où
deux entrées de même hash feraient du tort, comme les signatures
([RFC 6151, section 2](https://www.rfc-editor.org/rfc/rfc6151.html#section-2),
[RFC 6194, section 1](https://www.rfc-editor.org/rfc/rfc6194.html#section-1)). Une somme de contrôle qui ne protège que
des erreurs reste un usage acceptable de {{logic:MD5}}
([RFC 6151, section 1](https://www.rfc-editor.org/rfc/rfc6151.html#section-1)). Pour tout ce qui est nouveau, utilisez
{{logic:SHA-256}} ou plus long.

### Pourquoi mon hash diffère-t-il de sha256sum ou d’un autre outil ? {#faq.different}

Parce que les octets diffèrent. L’outil hache le texte exactement tel qu’il est dans le champ, en UTF-8, sans rien
ajouter, rogner ni normaliser. `echo` dans un shell ajoute un saut de ligne, qui est aussi un octet ; l’outil affiche
{{ui:messages.trailingNewline}} ou {{ui:messages.edgeSpace}} quand le texte a un tel octet à une extrémité. Un texte qui
ressemble à de l’hex ou à du Base64 est haché comme des caractères : pour hacher les octets qu’il représente, réglez
{{ui:options.input}} sur Hex ou Base64. Un hash en Base64 et le même hash en hex sont les mêmes octets écrits de deux
façons.

### Comment vérifier la somme de contrôle d’un fichier téléchargé ? {#faq.checksum}

Réglez {{ui:options.input}} sur {{ui:options.modeFile}} et choisissez le fichier, puis collez le hash publié dans
{{ui:panes.compare}}. Il accepte l’hex en minuscules ou en majuscules, aussi avec des deux-points entre les octets, le
Base64, et une ligne d’un fichier de sommes de contrôle comme l’écrivent `sha256sum` (le hash, puis le nom du fichier)
ou BSD (`SHA256 (file) = …`). La ligne dont le hash correspond est marquée {{ui:compare.match}} ; sinon l’outil affiche
{{ui:compare.noMatch}} Le fichier est lu par morceaux en arrière-plan, avec le pourcentage, la vitesse et le temps
restant, et sa taille n’est pas limitée.

### Qu’est-ce que {{ui:options.hmac}}, et en quoi diffère-t-il d’un hash ? {#faq.hmac}

Le HMAC est un hash calculé avec une clé secrète ([RFC 2104](https://www.rfc-editor.org/rfc/rfc2104.html)) : seul qui
possède la clé peut le calculer, il prouve donc qu’un message vient d’un détenteur de la clé et n’a pas été modifié. Un
hash simple, n’importe qui peut le calculer. Avec {{ui:options.hmac}} activé, chaque ligne montre le HMAC de son
algorithme ; tant que vous n’avez pas saisi de {{ui:options.key}}, les lignes affichent {{ui:messages.enterKey}}
{{ui:options.keyFormat}} indique comment la clé est lue : comme du texte UTF-8, de l’hex ou du Base64. Un JWT signé en
HS256 porte le HMAC de {{logic:SHA-256}} : {{tool:jwt}} en vérifie un avec son secret.

### Pourquoi un hash {{logic:SHA-256}} fait-il 64 caractères ? {#faq.length}

Un condensat {{logic:SHA-256}} fait 32 octets, et l’hex écrit chaque octet avec deux chiffres. Les condensats font 16
octets pour {{logic:MD5}}, 20 pour {{logic:SHA-1}}, 32 pour {{logic:SHA-256}}, 48 pour {{logic:SHA-384}} et 64 pour
{{logic:SHA-512}} : 32, 40, 64, 96 et 128 chiffres hex. {{ui:options.output}} les écrit en hex minuscules ou majuscules,
ou en Base64 avec bourrage ([RFC 4648, section 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)), plus court :
44 caractères pour {{logic:SHA-256}}. Le changer ne recalcule pas les hashes.

### Quel est le hash d’une chaîne vide ? {#faq.empty}

Quand le champ est vide, l’outil affiche {{ui:messages.empty}} et montre les hashes de zéro octet : pour
{{logic:SHA-256}} `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`, pour {{logic:MD5}}
`d41d8cd98f00b204e9800998ecf8427e` ([RFC 1321, annexe A.5](https://www.rfc-editor.org/rfc/rfc1321.html#appendix-A.5)).
Si vous voyez l’un d’eux là où vous attendiez le hash de quelque chose, l’entrée était vide. Un fichier vide donne le
même résultat.

### Quelle taille d’entrée peut-il hacher ? {#faq.limits}

Le texte, l’hex et le Base64 jusqu’à {{facts.limits.MAX_INPUT_BYTES}} octets ; au-delà, l’outil affiche
{{ui:messages.tooLarge}} Jusqu’à {{facts.limits.LIVE_BYTES}} octets sont hachés à chaque modification, une entrée plus
grande après une pause dans la frappe. Un fichier n’a pas de limite : il est lu un morceau à la fois, donc un fichier de
plusieurs gigaoctets ne prend pas plus de mémoire qu’un petit, et {{ui:messages.cancel}} l’arrête.

### Ce que je hache est-il envoyé quelque part ? {#faq.sent}

Non. L’outil calcule les hashes dans l’onglet du navigateur : {{logic:SHA-1}} et SHA-2 d’un texte avec la Web Crypto du
navigateur, {{logic:MD5}} et tous les hashes d’un fichier avec un WebAssembly intégré à l’outil. Son code ne fait aucune
requête réseau, donc il fonctionne aussi hors ligne. Avec Pro, l’historique ne conserve ce que vous hachez que si un mot
de passe maître est défini, chiffré, et jamais le contenu d’un fichier ; sans mot de passe maître, il ne conserve rien.
Les options enregistrées ne contiennent jamais la clé.

### Quels algorithmes et quelles normes utilise-t-il ? {#faq.standards}

{{logic:MD5}} ([RFC 1321](https://www.rfc-editor.org/rfc/rfc1321.html)), {{logic:SHA-1}}
([RFC 3174](https://www.rfc-editor.org/rfc/rfc3174.html)), {{logic:SHA-256}}, {{logic:SHA-384}} et {{logic:SHA-512}}
([RFC 6234](https://www.rfc-editor.org/rfc/rfc6234.html)), les cinq à la fois, et leur HMAC
([RFC 2104](https://www.rfc-editor.org/rfc/rfc2104.html)). Ils sont testés sur les exemples de ces RFC et sur les cas de
test HMAC de la [RFC 2202](https://www.rfc-editor.org/rfc/rfc2202.html) et de la
[RFC 4231](https://www.rfc-editor.org/rfc/rfc4231.html). SHA-224, SHA-3 et CRC32 n’en font pas partie.

## Outils associés {#related}

{{facts.related}}

{{facts.checked}}
