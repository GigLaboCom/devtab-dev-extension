---
title: Décodeur de certificat X.509 PEM et DER
description: 'Lisez un certificat PEM ou DER dans un onglet : sujet, émetteur, validité, clé publique, extensions et empreintes. Rien ne quitte votre ordinateur.'
draft: true
keywords: [décodeur x509, décodeur de certificat, décodeur pem, vérificateur de certificat ssl, visionneuse crt, empreinte de certificat, x509 decoder]
params:
  keyphrases: [décodeur de certificat, décodeur x509]
---

# Décodeur de certificat X.509 pour PEM et DER

{{facts.summary}}

{{media.demo}}

L’outil Certificat X.509 lit un certificat et montre ce qu’il contient : le sujet et l’émetteur, les dates entre
lesquelles il est valide, la clé publique, chaque extension et les empreintes. Plusieurs certificats dans un même texte,
comme une chaîne, sont lus ensemble.

Il lit, rien de plus. Il ne vérifie aucune signature, ne consulte aucun magasin de confiance et ne demande rien sur la
révocation. Il tourne dans l’onglet du navigateur et ne fait aucune requête réseau : les adresses d’un certificat sont
montrées comme du texte, pas comme des liens.

Les clés privées ne sont jamais lues. Un bloc de clé privée collé avec un certificat est ignoré, et l’outil vous demande
de le retirer du champ ; l’historique ne le garde jamais.

## Comment ça marche {#how}

Collez un bloc PEM ou du DER en Base64 dans {{ui:panes.input}}, ou ouvrez un fichier .pem, .crt, .cer ou .der avec
{{ui:panes.openFile}} ou en le déposant. Le texte autour des blocs, comme la sortie de openssl s_client -showcerts, est
ignoré. Le certificat est lu au fil de la frappe.

Le résumé donne le nom commun du sujet et dit si le certificat est valide, expiré ou pas encore valide, et pour combien de
temps. Dessous viennent le sujet et l’émetteur, attribut par attribut et comme chaîne RFC 4514 ; les deux dates en UTC,
en heure locale et par rapport à maintenant ; la clé publique avec son empreinte SPKI SHA-256 ; les extensions,
décodées ; les empreintes SHA-256 et SHA-1 ; et la version, le numéro de série et l’algorithme de signature. Chaque
valeur qui vaut d’être prise a son propre bouton de copie, et {{ui:details.copyPem}} redonne le certificat en PEM.

Avec deux certificats ou plus, des boutons numérotés en montrent un à la fois, et une ligne dit si le certificat suivant
l’a émis. Cela se décide d’après les noms seuls : la signature n’est pas vérifiée.

L’outil avertit de ce que la RFC 5280 n’autorise pas, comme un numéro de série négatif ou une extension qui apparaît deux
fois, et des clés et algorithmes de signature faibles.

## Pas à pas {#steps}

### Lire un certificat {#tour.main}

1. Collez un certificat : le résumé dit combien de temps il reste valide. {#step.main.paste}
2. Chaque date est montrée en UTC, en heure locale et depuis maintenant. {#step.main.validity}
3. Les empreintes sont calculées dans l’onglet, prêtes à copier. {#step.main.fingerprint}

### Deux certificats dans un même texte {#tour.chain}

{{media.shot.expired}}

1. Collez deux certificats : le premier est montré, et sa ligne dit que le second ne l’a pas émis. {#step.chain.paste}
2. Passez au second : il a expiré, et l’outil dit quand. {#step.chain.second}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Depuis le nouvel onglet {#new-tab}

{{facts.newTab}}

## Questions et réponses {#faq}

### Peut-on coller un certificat ici sans risque ? {#faq.safe}

Le certificat reste dans l’onglet : l’outil le lit et calcule les empreintes avec le Web Crypto du navigateur, son code
ne fait aucune requête réseau, et il fonctionne hors ligne. Il ne se connecte pas à un site web, et les adresses qu’un
certificat contient (OCSP, émetteurs d’AC, CRL) sont montrées comme du texte, jamais récupérées. Les clés privées ne sont
jamais lues : un bloc de clé privée collé avec un certificat est ignoré sans être décodé, et l’outil dit
{{ui:reasons.privateKeyBlock}} Avec Pro, l’historique garde les certificats que vous avez lus, réécrits en PEM, en
clair : les certificats sont publics. Il ne garde jamais une clé privée ni le texte autour des certificats.

### Quels formats peut-il lire : PEM, DER, .crt ou .cer ? {#faq.formats}

Tous. En texte, il lit les blocs PEM d’étiquette CERTIFICATE, les anciens X509 CERTIFICATE et X.509 CERTIFICATE, et le
TRUSTED CERTIFICATE d’OpenSSL ([RFC 7468, section 5.1](https://www.rfc-editor.org/rfc/rfc7468.html#section-5.1)) ; le
texte autour des blocs est ignoré ([section 5.2](https://www.rfc-editor.org/rfc/rfc7468.html#section-5.2)). Il lit aussi
du DER en Base64 seul, sans les lignes PEM, et un PEM copié depuis du JSON avec ses sauts de ligne écrits `\n`. Un fichier
est lu comme du DER quand son premier octet est 0x30, le début d’une SEQUENCE DER, et comme du texte sinon, quelle que
soit son extension : .crt et .cer servent pour les deux encodages
([RFC 7468, section 5.3](https://www.rfc-editor.org/rfc/rfc7468.html#section-5.3)).

### Vérifie-t-il si un certificat est de confiance ? {#faq.trust}

Non. {{ui:panes.hint}} Qu’un certificat soit valide, expiré ou pas encore valide est décidé par ses seules dates. Avec
deux certificats ou plus, la ligne sous chacun compare son émetteur au sujet du suivant, octet pour octet ; quand ils
diffèrent, elle dit {{ui:summary.notIssuedBy}} Des noms qui correspondent ne prouvent pas la signature. Les certificats
gardent l’ordre où vous les avez collés : une chaîne dans l’ordre où TLS l’envoie, le certificat du serveur en premier et
chacun suivant certifiant le précédent ([RFC 8446, section 4.4.2](https://www.rfc-editor.org/rfc/rfc8446.html#section-4.4.2)),
est donc liée sur chaque ligne sauf la dernière. {{ui:summary.selfIssued}} signifie que l’émetteur et le sujet sont le même
nom ; que le certificat se soit signé lui-même n’est pas vérifié.

### Comment voir quand un certificat expire ? {#faq.expiry}

Collez-le : le résumé dit s’il est valide, expiré ou pas encore valide, et pour combien de temps. {{ui:validity.title}}
donne {{ui:validity.notBefore}} et {{ui:validity.notAfter}} en UTC (ISO 8601), en heure locale et par rapport à
maintenant, et la {{ui:validity.period}} en jours. Les deux dates appartiennent à la période
([RFC 5280, section 4.1.2.5](https://www.rfc-editor.org/rfc/rfc5280.html#section-4.1.2.5)). Un notAfter de
99991231235959Z dit {{ui:validity.noExpiry}} Une heure qui n’est pas dans la forme de la RFC 5280 est montrée telle
qu’écrite, marquée {{ui:validity.notRfc5280}}.

### Comment obtenir l’empreinte SHA-256 d’un certificat ? {#faq.fingerprint}

{{ui:sections.fingerprints}} donne {{logic:SHA-256}} et {{logic:SHA-1}} du DER du certificat en hex majuscule avec deux-points,
la forme qu’imprime `openssl x509 -fingerprint -sha256` ; les tests de l’outil les comparent à ceux d’OpenSSL. Chacune a
un bouton de copie. Un fichier PEM et le même certificat en DER ont les mêmes empreintes, car elles sont prises sur le
DER. {{ui:sections.publicKey}} ajoute l’empreinte SPKI SHA-256 : le SHA-256 du DER de la clé publique en Base64
([RFC 7469, section 2.4](https://www.rfc-editor.org/rfc/rfc7469.html#section-2.4)).

### Montre-t-il les autres noms du sujet (SAN) ? {#faq.san}

Oui. {{ui:sections.extensions}} décode {{logic:Subject alternative names}} entrée par entrée : noms DNS, adresses IP,
e-mails, URI et noms d’annuaire ; un nom DNS en Punycode (`xn--`) est aussi montré en Unicode
([RFC 5280, section 4.2.1.6](https://www.rfc-editor.org/rfc/rfc5280.html#section-4.2.1.6)). Il décode aussi
{{logic:Basic constraints}}, {{logic:Key usage}}, {{logic:Extended key usage}}, {{logic:Subject key identifier}},
{{logic:Authority key identifier}}, {{logic:Authority information access}}, {{logic:CRL distribution points}},
{{logic:Certificate policies}}, {{logic:Name constraints}}, {{logic:Issuer alternative names}},
{{logic:Signed certificate timestamps}} et {{logic:TLS feature}}. Une extension critique est marquée
{{ui:extensions.critical}}. Toute autre extension est montrée en hex, de même que celle qui ne se décode pas, avec
{{logic:Could not decode this extension.}}

### Que signifient ses messages ? {#faq.messages}

- {{ui:reasons.noCertificate}} Le texte n’a pas de ligne PEM BEGIN et n’est pas du DER en Base64.
- {{ui:reasons.csr}}
- {{ui:reasons.derPkcs7}}
- {{ui:reasons.derPkcs12}}
- {{ui:reasons.derPublicKey}} Ou {{ui:reasons.derCrl}}
- Un message qui commence par un numéro d’octet est l’endroit où le DER se casse.
  {{logic:the element is longer than the data left}} vient avec l’idée que le certificat est tronqué : la copie en a
  perdu la fin. {{logic:indefinite length is BER, not DER}} : un certificat est encodé en DER ([RFC 5280, section
  4.1](https://www.rfc-editor.org/rfc/rfc5280.html#section-4.1)).
- Un bloc qui n’est pas du Base64 valide est nommé avec la ligne et la colonne du premier caractère faux. Un bloc sans sa
  ligne END, ou avec la ligne END d’une autre étiquette, est nommé aussi.
- {{ui:reasons.trustSettings}} Des octets restants après un certificat sont notés aussi ; le certificat est quand même
  lu.

Avec plusieurs blocs, chaque message commence par la ligne de son bloc.

### Que signifient les avertissements ? {#faq.warnings}

Ils signalent ce que la RFC 5280 n’autorise pas ou ce qui est faible ; le certificat est quand même montré en entier.

- {{ui:warnings.negativeSerial}}
- {{ui:warnings.longSerial}}
- {{ui:warnings.algorithmsDiffer}}
- {{ui:warnings.weakSignature}} Il est donné pour {{logic:RSA PKCS#1 v1.5 with MD5}}, {{logic:RSA PKCS#1 v1.5 with SHA-1}},
  {{logic:ECDSA with SHA-1}} et RSASSA-PSS avec {{logic:SHA-1}}, ce que signifient aussi des paramètres PSS qui ne nomment
  aucun hash ([RFC 4055, section 3.1](https://www.rfc-editor.org/rfc/rfc4055.html#section-3.1)).
- {{ui:warnings.weakRsa}}
- Une extension qui apparaît deux fois ([RFC 5280, section 4.2](https://www.rfc-editor.org/rfc/rfc5280.html#section-4.2)),
  une extension qui écrit « critical: false », des extensions dans un certificat v1 ou v2, et un nom dont les chaînes
  violent leur type sont aussi signalés.

### Combien de certificats peut-il lire à la fois ? {#faq.limits}

Jusqu’à {{facts.limits.MAX_CERTIFICATES}} certificats d’une même entrée, dans l’ordre donné, et jusqu’à
{{facts.limits.MAX_BLOCKS}} blocs PEM de toute sorte ; au-delà de l’un ou l’autre, une note dit que seuls les premiers
ont été lus. Un texte de plus de {{facts.limits.MAX_INPUT_BYTES}} caractères n’est pas lu :
{{ui:messages.textTooLarge max=MAX_INPUT_BYTES}} Pas plus qu’un fichier de plus de {{facts.limits.MAX_INPUT_BYTES}} octets :
{{ui:messages.fileTooLarge max=MAX_INPUT_BYTES}}

### Quelles normes suit-il ? {#faq.standards}

[RFC 5280](https://www.rfc-editor.org/rfc/rfc5280.html) (le certificat et ses extensions ; les avertissements nomment ses
sections), [RFC 7468](https://www.rfc-editor.org/rfc/rfc7468.html) (PEM), [RFC 4514](https://www.rfc-editor.org/rfc/rfc4514.html)
(le sujet et l’émetteur comme chaîne), [RFC 7469](https://www.rfc-editor.org/rfc/rfc7469.html#section-2.4) (l’empreinte
SPKI), [RFC 6962](https://www.rfc-editor.org/rfc/rfc6962.html) (horodatages de certificat signés et précertificats) et
[RFC 7633](https://www.rfc-editor.org/rfc/rfc7633.html) (l’extension TLS feature).

### Peut-il décoder une CSR ? {#faq.csr}

Pas encore. Il décode des certificats ; pour une demande de certificat (CSR), il affiche : {{ui:reasons.csr}}

## Outils liés {#related}

{{facts.related}}

{{facts.checked}}
