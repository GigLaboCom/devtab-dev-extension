---
title: Décodeur JWT et vérification de signature
description: 'Décodez un JSON Web Token, lisez ses claims et ses dates, et vérifiez sa signature avec votre secret ou clé publique. Tout reste dans l’onglet.'
draft: true
keywords: [décodeur jwt, décoder jwt, vérifier signature jwt, signature jwt, json web token, jwt decoder, jwt verify]
params:
  keyphrases: [décodeur jwt, vérification de signature jwt]
---

# Décodeur JWT et vérification de signature

{{facts.summary}}

{{media.demo}}

L’outil JWT découpe un JSON Web Token en en-tête, charge utile et signature, nomme les claims enregistrés, transforme les
dates qu’ils contiennent en dates lisibles et vérifie la signature avec la clé que vous lui donnez.

Il fonctionne dans l’onglet du navigateur, hors ligne. Ni le jeton ni la clé ne sont envoyés nulle part.

## Comment ça marche {#how}

Collez un jeton dans {{ui:options.token}}. L’en-tête et la charge utile s’affichent aussitôt, et une ligne indique
combien de temps le jeton reste valide. Tant que vous ne donnez pas de clé, l’outil affiche {{ui:status.noKey}} : le
décodage seul ne prouve pas qui a créé le jeton.

Pour un jeton signé avec un secret partagé, saisissez le secret dans {{ui:options.secret}} et choisissez sa notation
dans {{ui:options.secretFormat}}. Pour un jeton signé avec une clé privée, collez la clé publique correspondante dans
{{ui:options.publicKey}}. Quand la signature correspond, l’outil affiche {{ui:status.valid}}.

Le mode {{ui:options.sign}} fonctionne dans l’autre sens : modifiez l’en-tête et la charge utile, donnez une clé, et le
jeton signé se construit au fil de la frappe.

## Pas à pas {#steps}

### Décoder un jeton et vérifier sa signature {#tour.main}

1. Collez un jeton : il est décodé aussitôt. Sans clé : {{ui:status.noKey}}. {#step.main.token}
2. Chaque claim enregistré est nommé, chaque date est lisible. {#step.main.claims}
3. Donnez le secret : {{ui:status.valid}}. {#step.main.secret}

### Signer un jeton {#tour.sign}

1. {{ui:options.sign}} rend l’en-tête et la charge modifiables. {#step.sign.mode}
2. Avec une clé dans {{ui:options.signingSecret}}, le jeton signé apparaît. {#step.sign.key}

## Réglages {#settings}

{{facts.settings}}

- La notation du secret : texte, Base64, hexadécimal ou JWK. {#setting.secretFormat}
- En mode {{ui:options.sign}}, signe le JSON sans espaces ni sauts de ligne. {#setting.compact}
- La même chose pour le secret de signature en mode {{ui:options.sign}}, choisie à part de celle du mode
  {{ui:options.decode}}. {#setting.signSecretFormat}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Depuis le nouvel onglet {#new-tab}

{{facts.newTab}}

## Questions et réponses {#faq}

### Est-il sûr de coller un jeton ici ? {#faq.safe}

Le jeton et la clé restent dans l’onglet : l’outil les décode et vérifie la signature avec la Web Crypto du navigateur,
son code ne fait aucune requête réseau, et il fonctionne hors ligne. Une clé ou une adresse de clé portée par l’en-tête
du jeton n’est jamais téléchargée : {{ui:reasons.headerKey}} Avec Pro, l’historique ne conserve les jetons que chiffrés
par un mot de passe principal, et jamais la clé avec laquelle un jeton a été signé. Si vous collez une clé privée pour
vérifier, l’outil indique {{ui:reasons.privateKey}}

### Puis-je décoder un JWT sans le secret ? {#faq.decode}

Oui. Un jeton signé n’est pas chiffré : son en-tête et sa charge utile sont du JSON en Base64url
([RFC 4648, section 5](https://www.rfc-editor.org/rfc/rfc4648.html#section-5)), et quiconque a le jeton peut les lire.
L’outil les affiche dès que vous collez, et indique {{ui:status.noKey}} tant que vous ne donnez pas de clé :
{{ui:status.noKeyDetail}} Un jeton chiffré est différent : {{ui:reasons.jwe}}

### De quelle clé ai-je besoin : un secret ou une clé publique ? {#faq.key}

C’est l’`alg` du jeton qui décide ([RFC 7518, section 3.1](https://www.rfc-editor.org/rfc/rfc7518.html#section-3.1)).
{{logic:HS256}}, {{logic:HS384}} et {{logic:HS512}} sont des HMAC avec un secret partagé : saisissez-le dans
{{ui:options.secret}} et choisissez sa {{ui:options.secretFormat}}. Les algorithmes RS, PS et ES et EdDSA signent avec
une clé privée et se vérifient avec la clé publique correspondante dans {{ui:options.publicKey}} : PEM, certificat, JWK
ou JWKS. Si la clé n’est pas du bon type, l’outil indique de quel type l’algorithme a besoin.

### Pourquoi indique-t-il {{ui:status.invalid}} ? {#faq.mismatch}

{{ui:status.invalid}} signifie que cette clé n’a pas produit cette signature : c’est une autre clé, le jeton a changé
après la signature, ou le secret est lu dans la mauvaise {{ui:options.secretFormat}} — un secret écrit en Base64 et lu
comme {{ui:options.textUtf8}} donne d’autres octets. Pour un jeton HMAC vérifié avec quelque chose qui ressemble à une
clé publique, l’outil avertit d’une confusion d’algorithmes, une attaque connue.

### Que signifient les autres messages ? {#faq.messages}

- {{ui:status.unsecured}} L’en-tête indique `"alg": "none"`
  ([RFC 7519, section 6](https://www.rfc-editor.org/rfc/rfc7519.html#section-6)).
- Un caractère qui n’est pas utilisé en Base64url, avec le segment et la position : un jeton en Base64 standard a `+` et
  `/` là où Base64url a `-` et `_` ([RFC 4648, section 5](https://www.rfc-editor.org/rfc/rfc4648.html#section-5)).
- Un segment avec un remplissage `=` : JWT ne l’utilise pas ([RFC 7515, section 2](https://www.rfc-editor.org/rfc/rfc7515.html#section-2)).
- {{ui:reasons.signatureDer}}
- {{ui:reasons.shortRsa}}
- {{ui:reasons.removedBearer}} Vous pouvez coller toute la valeur de l’en-tête `Authorization` : l’outil retire `Bearer`,
  les espaces et les sauts de ligne, et le signale.

### Que signifient exp, nbf et iat ? {#faq.times}

Ce sont des claims enregistrés ([RFC 7519, section 4.1](https://www.rfc-editor.org/rfc/rfc7519.html#section-4.1)) :
`exp` est {{ui:claims.exp}}, `nbf` {{ui:claims.nbf}} et `iat` {{ui:claims.iat}}, chacun en secondes depuis le
1970-01-01 UTC ([RFC 7519, section 2](https://www.rfc-editor.org/rfc/rfc7519.html#section-2)). L’outil affiche chacun
sous forme de date et indique précisément combien de temps le jeton reste valide, sans aucune tolérance pour le
décalage d’horloge. Sans `exp`, il affiche {{ui:times.noExpiry}} ; une date qui n’est pas un nombre affiche
{{ui:times.notNumericDate}} ; une date qui ressemble à des millisecondes est signalée.

### Quels algorithmes sont pris en charge ? {#faq.algorithms}

Il vérifie et signe {{logic:HS256}}, {{logic:HS384}}, {{logic:HS512}}, {{logic:RS256}}, {{logic:RS384}},
{{logic:RS512}}, {{logic:PS256}}, {{logic:PS384}}, {{logic:PS512}}, {{logic:ES256}}, {{logic:ES384}}, {{logic:ES512}},
{{logic:EdDSA}} et {{logic:Ed25519}} ([RFC 7518](https://www.rfc-editor.org/rfc/rfc7518.html),
[RFC 8037](https://www.rfc-editor.org/rfc/rfc8037.html)). {{ui:reasons.unavailableEs256k}}
{{ui:reasons.unavailableEd448}}

### Quelle est la différence entre {{ui:options.decode}} et {{ui:options.sign}} ? {#faq.modes}

{{ui:options.decode}} lit un jeton et vérifie sa signature. {{ui:options.sign}} fonctionne dans l’autre sens : vous
modifiez l’en-tête et la charge utile, donnez un secret ou une clé privée, et le jeton signé se construit au fil de la
frappe ; avec {{ui:options.compact}}, le JSON est signé sans espaces ni sauts de ligne. Signer demande toujours une clé :
{{ui:reasons.noneRefused}} La clé avec laquelle vous signez n’est jamais conservée.

### Quelle taille de jeton peut-il traiter ? {#faq.limits}

Jusqu’à {{facts.limits.MAX_TOKEN}} caractères. Pour un jeton plus grand : {{ui:messages.tooLarge max=MAX_TOKEN}}

### Quelles normes suit-il ? {#faq.standards}

[RFC 7519](https://www.rfc-editor.org/rfc/rfc7519.html) (JSON Web Token), [RFC 7515](https://www.rfc-editor.org/rfc/rfc7515.html)
(la signature, JWS), [RFC 7518](https://www.rfc-editor.org/rfc/rfc7518.html) (les algorithmes),
[RFC 7517](https://www.rfc-editor.org/rfc/rfc7517.html) (les clés au format JWK et JWKS), [RFC 8037](https://www.rfc-editor.org/rfc/rfc8037.html)
(EdDSA) et [RFC 4648](https://www.rfc-editor.org/rfc/rfc4648.html#section-5) (Base64url). Ses messages nomment les
sections sur lesquelles ils reposent.

## Outils associés {#related}

{{facts.related}}

{{facts.checked}}
