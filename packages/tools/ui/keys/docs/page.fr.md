---
title: 'Paires de clés SSH et JWK : générer, inspecter'
description: 'Générez des clés Ed25519, ECDSA et RSA, convertissez-les entre PEM, JWK et OpenSSH, et comparez les empreintes dans un onglet. Clés privées jamais conservées.'
draft: true
keywords:
  [générateur de clé ssh, générateur de clé ed25519, générateur de paire de clés rsa, pem vers jwk, jwk vers pem, pem vers openssh, empreinte de clé ssh, ssh key generator, pem to jwk, jwk thumbprint]
params:
  keyphrases: [générateur de clé ssh, pem vers jwk]
---

# Générateur de paires de clés SSH et JWK et inspecteur de clés

{{facts.summary}}

{{media.demo}}

Key Pairs crée de nouvelles paires de clés et lit les clés que vous avez déjà. Il écrit une clé sous les formes dont on
a besoin, PEM, OpenSSH et JWK, et affiche les empreintes que l’on compare. Il s’exécute dans l’onglet du navigateur et
fonctionne hors ligne : aucune clé n’est envoyée nulle part.

Une nouvelle paire est créée par la Web Crypto du navigateur lui-même, uniquement sur votre demande. La clé privée vit
dans la mémoire de la page : elle disparaît quand vous quittez la page ou appuyez sur {{ui:options.clear}}, et elle
n’est jamais enregistrée, ni dans l’historique ni dans les réglages.

## Comment ça marche {#how}

En mode {{ui:options.generate}}, choisissez l’{{ui:options.algorithm}} : Ed25519, ECDSA P-256, P-384 ou P-521, RSA ou
X25519 (quand le navigateur le propose). Pour RSA, choisissez la {{ui:options.size}} et l’{{ui:options.jwkAlgorithm}}
que nomment les formes JWK. Un {{ui:options.comment}} se place à la fin de la ligne OpenSSH. Appuyez sur
{{ui:options.generate}} : l’outil affiche la clé publique, les empreintes et la clé privée, masquée jusqu’à
{{ui:key.showPrivate}}. {{kit:copy.copy}} et {{ui:key.save}} fonctionnent sans l’afficher, et {{ui:key.save}} utilise
les noms de fichiers habituels, comme `id_ed25519` et `id_ed25519.pub`.

En mode {{ui:options.inspect}}, collez une clé : un bloc PEM (clé publique, PKCS#1, PKCS#8, SEC1 ou fichier de clé
privée OpenSSH), une JWK ou un JWK Set, des lignes de clé publique OpenSSH, ou du DER en Base64 brut. L’outil indique
de quelle clé il s’agit, affiche la clé publique sous toutes ses formes et les empreintes, et pour une clé privée, la
clé privée sous toutes ses formes. Jusqu’à {{facts.limits.MAX_KEYS}} clés sont lues à la fois, avec un sélecteur pour
passer de l’une à l’autre. Une clé chiffrée par un mot de passe est reconnue et nommée, mais pas déchiffrée.

Les empreintes sont celles qu’affichent les autres programmes : le `SHA256:` OpenSSH de `ssh-keygen -l`, l’ancien
`MD5:`, le SHA-256 du SubjectPublicKeyInfo en hexadécimal et en Base64, et l’empreinte JWK de la RFC 7638.

## Pas à pas {#steps}

### Lire une clé que vous avez {#tour.main}

1. {{ui:options.inspect}} lit une clé que vous avez déjà. {#step.main.inspect}
2. Collez une clé PEM : elle s’affiche en ligne OpenSSH. {#step.main.paste}
3. {{ui:key.fingerprints}} à comparer avec ssh-keygen -l et un JWKS. {#step.main.fingerprints}
4. {{kit:copy.copy}} récupère la ligne OpenSSH. {#step.main.copy}

### Générer une paire {#tour.generate}

1. Un {{ui:options.comment}} se place à la fin de la ligne OpenSSH. {#step.generate.comment}
2. {{ui:options.generate}} : le navigateur crée la paire ; la clé privée reste masquée. {#step.generate.generate}

## Réglages {#settings}

{{facts.settings}}

- {{ui:options.generate}} crée une nouvelle paire ; {{ui:options.inspect}} lit une clé que vous collez. Une clé ouverte
  depuis le nouvel onglet s’ouvre dans {{ui:options.inspect}}. {#setting.mode}
- Le type de paire que crée {{ui:options.generate}}. Ed25519 est le choix par défaut ; X25519 sert à l’échange de clés,
  pas aux signatures. {#setting.algorithm}
- La longueur d’une nouvelle clé RSA, en bits. {#setting.size}
- L’`alg` que nomment les formes JWK d’une nouvelle clé RSA, et l’usage pour lequel elle est faite : signatures (RS256,
  PS256) ou chiffrement (RSA-OAEP-256). {#setting.rsaAlg}
- Ajoute un `kid` aux formes JWK : l’empreinte RFC 7638 de la clé. {#setting.addKid}
- La forme de la clé publique affichée, copiée et enregistrée. Une clé qui n’a pas cette forme affiche sa première.
  {#setting.publicForm}
- La forme de la clé privée affichée, copiée et enregistrée : PKCS#8, le PEM traditionnel du type de la clé, un fichier
  de clé privée OpenSSH ou une JWK. {#setting.privateForm}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Depuis le nouvel onglet {#new-tab}

{{facts.newTab}}

## Questions et réponses {#faq}

### Est-il sûr de générer une clé privée dans un onglet de navigateur ? {#faq.safe}

La paire est créée par la Web Crypto du navigateur lui-même
([`generateKey`](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/generateKey)) ; l’outil n’ajoute ni
aléa ni calcul de son cru. Son code ne fait aucune requête réseau, et il fonctionne hors ligne. La clé privée vit
uniquement dans la mémoire de la page : elle disparaît quand vous quittez la page ou appuyez sur {{ui:options.clear}},
et l’historique ne conserve jamais de clé privée, sous aucune forme, même avec un mot de passe principal. Elle est
masquée jusqu’à {{ui:key.showPrivate}}, et {{kit:copy.copy}} et {{ui:key.save}} fonctionnent sans l’afficher.

### Quelle est la différence entre Ed25519, ECDSA, RSA et X25519 ? {#faq.algorithms}

Ed25519 ([RFC 8032](https://www.rfc-editor.org/rfc/rfc8032.html)) est le choix par défaut : une clé courte pour les
signatures, utilisée par SSH ([RFC 8709](https://www.rfc-editor.org/rfc/rfc8709.html)) et par JWT sous le nom EdDSA
([RFC 8037](https://www.rfc-editor.org/rfc/rfc8037.html)). ECDSA P-256, P-384 et P-521 signent aussi ; dans JWT, ce sont
ES256, ES384 et ES512 ([RFC 7518, section 3.4](https://www.rfc-editor.org/rfc/rfc7518.html#section-3.4)). Les clés RSA
sont bien plus longues, et {{ui:options.jwkAlgorithm}} dit si la JWK sert aux signatures ou au chiffrement. X25519
([RFC 7748](https://www.rfc-editor.org/rfc/rfc7748.html)) sert à l’échange de clés, pas aux signatures, et n’a pas de
forme OpenSSH.

### Quelle est la différence entre PEM, PKCS#1, PKCS#8, SEC1, OpenSSH et JWK ? {#faq.forms}

Ce sont des façons d’écrire la même clé, et l’outil les lit et les écrit toutes :

- `BEGIN PUBLIC KEY` : une clé publique de n’importe quel type, SubjectPublicKeyInfo, en PEM
  ([RFC 7468](https://www.rfc-editor.org/rfc/rfc7468.html)).
- `BEGIN RSA PUBLIC KEY` et `BEGIN RSA PRIVATE KEY` : PKCS#1, RSA uniquement
  ([RFC 8017, annexe A.1](https://www.rfc-editor.org/rfc/rfc8017.html#appendix-A.1)).
- `BEGIN PRIVATE KEY` : PKCS#8, une clé privée de n’importe quel type ([RFC 5958](https://www.rfc-editor.org/rfc/rfc5958.html)).
- `BEGIN EC PRIVATE KEY` : SEC1, une clé privée EC ([RFC 5915](https://www.rfc-editor.org/rfc/rfc5915.html)).
- `ssh-ed25519 AAAA… comment` : une ligne de clé publique OpenSSH
  ([RFC 4253, section 6.6](https://www.rfc-editor.org/rfc/rfc4253.html#section-6.6)) ; `BEGIN OPENSSH PRIVATE KEY` est
  le fichier de clé privée d’OpenSSH.
- Un objet JSON avec `kty` : une JWK, et une liste de JWK sous `keys` est un JWK Set
  ([RFC 7517](https://www.rfc-editor.org/rfc/rfc7517.html)).

Pour convertir une clé, collez-la en mode {{ui:options.inspect}} et choisissez la {{ui:key.publicForm}} ou la
{{ui:key.privateForm}}.

### Peut-il retrouver la clé publique à partir d’une clé privée ? {#faq.public}

Oui. Collez la clé privée en mode {{ui:options.inspect}} : l’outil affiche sa clé publique sous toutes ses formes, avec
les empreintes, à côté de la clé privée. Quand un fichier de clé privée contient aussi sa clé publique, l’outil vérifie
que les deux vont ensemble. Dans un navigateur dont la Web Crypto n’a pas l’algorithme, il indique que la clé publique
ne peut pas être dérivée ici.

### Pourquoi une même clé a-t-elle plusieurs empreintes différentes ? {#faq.fingerprints}

Chacune calcule le hash d’un autre encodage de la clé, et ne correspond donc qu’à son propre type. Le `SHA256:` OpenSSH
est le hash des données de clé OpenSSH et c’est ce qu’affiche `ssh-keygen -l` ; `MD5:` est l’ancienne forme d’OpenSSH. Le
SHA-256 SPKI est le hash du DER de la clé publique, en hexadécimal comme l’écrit `openssl dgst -sha256` et en Base64
comme épingle de clé ([RFC 7469](https://www.rfc-editor.org/rfc/rfc7469.html)). L’empreinte JWK est le hash des membres
obligatoires de la JWK ([RFC 7638](https://www.rfc-editor.org/rfc/rfc7638.html)). Une clé X25519 n’a pas d’empreintes
OpenSSH.

### Peut-il lire une clé protégée par un mot de passe ? {#faq.encrypted}

Il en reconnaît une et la nomme : une clé PKCS#8 chiffrée avec son schéma, une clé PEM traditionnelle avec son
`DEK-Info`, une clé OpenSSH avec son chiffrement et sa dérivation de clé. Il ne déchiffre pas les clés, et le dit :
{{logic:This tool does not decrypt keys: nothing of it was read.}}

### Quelles clés ne peut-il pas lire ? {#faq.unsupported}

Il lit les clés RSA, EC P-256, P-384 et P-521, Ed25519 et X25519. Les autres sont nommées et refusées :

- {{ui:reasons.certificate}}
- {{ui:reasons.pgp}}
- Les clés DSA.
- Les clés Ed448 et X448, et les clés EC sur d’autres courbes, comme secp256k1 ou les courbes Brainpool : la Web Crypto
  du navigateur n’en a aucune.
- {{ui:reasons.sshFido}}
- {{ui:reasons.multiPrime}}
- {{ui:reasons.rsaPss}}
- {{ui:reasons.spellsOutCurve}}

### Que signifient les autres messages ? {#faq.messages}

- {{ui:reasons.noKey}}
- {{ui:reasons.sshOptions}} Une ligne `authorized_keys` peut commencer par des options comme `from=…`.
- {{ui:reasons.rsaWeak}}
- {{ui:reasons.storedPublicMismatch}} Le fichier est endommagé, ou ses deux parties viennent de clés différentes.
- {{ui:reasons.jwkOct}}
- {{ui:reasons.compressedPoint}}

### Pourquoi indique-t-il qu’Ed25519 ou X25519 n’est pas dans ce navigateur ? {#faq.browser}

L’outil crée et vérifie les clés avec la Web Crypto du navigateur, et les anciennes versions de Chrome n’ont ni Ed25519
ni X25519. La liste signale un tel algorithme comme absent de ce navigateur, et l’outil nomme la version de Chrome qui
l’a.

### Quelle taille de clé peut-il lire ? {#faq.limits}

Un texte de jusqu’à {{facts.limits.MAX_INPUT}} caractères ; pour un texte plus grand : {{ui:reasons.tooLarge max=MAX_INPUT}}
Jusqu’à {{facts.limits.MAX_KEYS}} clés sont lues à la fois, avec un sélecteur pour passer de l’une à l’autre, et des clés
RSA de jusqu’à {{facts.limits.MAX_RSA_BITS}} bits.

## Outils associés {#related}

{{facts.related}}

{{facts.checked}}
