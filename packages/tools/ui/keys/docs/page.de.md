---
title: SSH- und JWK-Schlüsselpaare erzeugen und prüfen
description: 'Ed25519-, ECDSA- und RSA-Schlüsselpaare erzeugen, zwischen PEM, JWK und OpenSSH umwandeln, Fingerprints vergleichen. Private Schlüssel werden nie gespeichert.'
draft: true
keywords:
  [ssh key generator, ssh schlüssel erzeugen, ed25519 key generator, rsa schlüsselpaar erzeugen, pem to jwk, jwk to pem, pem to openssh, ssh key fingerprint, jwk thumbprint]
params:
  keyphrases: [ssh key generator, pem to jwk]
---

# SSH- und JWK-Schlüsselpaare erzeugen und Schlüssel prüfen

{{facts.summary}}

{{media.demo}}

Key Pairs erzeugt neue Schlüsselpaare und liest Schlüssel, die Sie schon haben. Es schreibt einen Schlüssel in den Formen,
die man braucht, PEM, OpenSSH und JWK, und zeigt die Fingerprints, die man vergleicht. Es läuft im Browser-Tab und
funktioniert offline: Kein Schlüssel wird irgendwohin gesendet.

Ein neues Paar erzeugt die Web Crypto des Browsers selbst, nur auf Ihre Anforderung. Der private Schlüssel liegt im
Speicher der Seite: Er verschwindet, wenn Sie die Seite verlassen oder {{ui:options.clear}} drücken, und er wird nie
gespeichert, weder im Verlauf noch in den Einstellungen.

## So funktioniert es {#how}

Wählen Sie im Modus {{ui:options.generate}} den {{ui:options.algorithm}}: Ed25519, ECDSA P-256, P-384 oder P-521, RSA
oder X25519 (wo der Browser es hat). Bei RSA wählen Sie die {{ui:options.size}} und den {{ui:options.jwkAlgorithm}}, den
die JWK-Formen nennen. Ein {{ui:options.comment}} steht am Ende der OpenSSH-Zeile. Drücken Sie {{ui:options.generate}}:
Das Werkzeug zeigt den öffentlichen Schlüssel, die Fingerprints und den privaten Schlüssel, der bis
{{ui:key.showPrivate}} verborgen bleibt. {{kit:copy.copy}} und {{ui:key.save}} funktionieren, ohne ihn anzuzeigen, und
{{ui:key.save}} verwendet die üblichen Dateinamen, etwa `id_ed25519` und `id_ed25519.pub`.

Fügen Sie im Modus {{ui:options.inspect}} einen Schlüssel ein: einen PEM-Block (öffentlicher Schlüssel, PKCS#1, PKCS#8,
SEC1 oder eine private OpenSSH-Schlüsseldatei), ein JWK oder ein JWK Set, OpenSSH-Zeilen mit öffentlichen Schlüsseln
oder reines Base64-DER. Das Werkzeug sagt, was für ein Schlüssel es ist, zeigt den öffentlichen Schlüssel in jeder Form
samt Fingerprints und bei einem privaten Schlüssel auch diesen in jeder Form. Bis zu {{facts.limits.MAX_KEYS}} Schlüssel
werden auf einmal gelesen, mit einem Umschalter zwischen ihnen. Ein mit Passwort verschlüsselter Schlüssel wird erkannt
und benannt, aber nicht entschlüsselt.

Die Fingerprints sind die, die andere Programme ausgeben: das OpenSSH-`SHA256:` von `ssh-keygen -l`, das veraltete
`MD5:`, das SHA-256 der SubjectPublicKeyInfo in Hex und Base64 sowie der JWK-Thumbprint nach RFC 7638.

## Schritt für Schritt {#steps}

### Einen vorhandenen Schlüssel lesen {#tour.main}

1. {{ui:options.inspect}} liest einen vorhandenen Schlüssel. {#step.main.inspect}
2. PEM-Schlüssel einfügen: Er erscheint als OpenSSH-Zeile. {#step.main.paste}
3. {{ui:key.fingerprints}} zum Vergleich mit ssh-keygen -l und einem JWKS. {#step.main.fingerprints}
4. {{kit:copy.copy}} übernimmt die OpenSSH-Zeile. {#step.main.copy}

### Ein Paar erzeugen {#tour.generate}

1. Ein {{ui:options.comment}} steht am Ende der OpenSSH-Zeile. {#step.generate.comment}
2. {{ui:options.generate}}: Der Browser erzeugt das Paar; der private Schlüssel bleibt verborgen. {#step.generate.generate}

## Einstellungen {#settings}

{{facts.settings}}

- {{ui:options.generate}} erzeugt ein neues Paar; {{ui:options.inspect}} liest einen eingefügten Schlüssel. Ein Schlüssel,
  der vom neuen Tab aus geöffnet wird, öffnet sich in {{ui:options.inspect}}. {#setting.mode}
- Die Art des Paars, das {{ui:options.generate}} erzeugt. Ed25519 ist die Vorgabe; X25519 dient der
  Schlüsselvereinbarung, nicht dem Signieren. {#setting.algorithm}
- Die Länge eines neuen RSA-Schlüssels in Bit. {#setting.size}
- Das `alg`, das die JWK-Formen eines neuen RSA-Schlüssels nennen, und der Verwendungszweck: Signaturen (RS256, PS256)
  oder Verschlüsselung (RSA-OAEP-256). {#setting.rsaAlg}
- Fügt den JWK-Formen ein `kid` hinzu: den Thumbprint des Schlüssels nach RFC 7638. {#setting.addKid}
- Die Form des öffentlichen Schlüssels, die angezeigt, kopiert und gespeichert wird. Hat ein Schlüssel diese Form nicht,
  zeigt er seine erste. {#setting.publicForm}
- Die Form des privaten Schlüssels, die angezeigt, kopiert und gespeichert wird: PKCS#8, das traditionelle PEM des
  Schlüsseltyps, eine private OpenSSH-Schlüsseldatei oder ein JWK. {#setting.privateForm}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Vom neuen Tab aus {#new-tab}

{{facts.newTab}}

## Fragen und Antworten {#faq}

### Ist es sicher, einen privaten Schlüssel in einem Browser-Tab zu erzeugen? {#faq.safe}

Das Paar erzeugt die Web Crypto des Browsers selbst
([`generateKey`](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/generateKey)); das Werkzeug fügt weder
eigene Zufallszahlen noch eigene Arithmetik hinzu. Sein Code stellt keine Netzwerkanfrage, und es funktioniert offline.
Der private Schlüssel liegt nur im Speicher der Seite: Er verschwindet, wenn Sie die Seite verlassen oder
{{ui:options.clear}} drücken, und der Verlauf speichert einen privaten Schlüssel nie, in keiner Form, auch nicht mit
Master-Passwort. Er bleibt bis {{ui:key.showPrivate}} verborgen, und {{kit:copy.copy}} und {{ui:key.save}} funktionieren,
ohne ihn anzuzeigen.

### Was ist der Unterschied zwischen Ed25519, ECDSA, RSA und X25519? {#faq.algorithms}

Ed25519 ([RFC 8032](https://www.rfc-editor.org/rfc/rfc8032.html)) ist die Vorgabe: ein kurzer Schlüssel für Signaturen,
verwendet von SSH ([RFC 8709](https://www.rfc-editor.org/rfc/rfc8709.html)) und von JWT als EdDSA
([RFC 8037](https://www.rfc-editor.org/rfc/rfc8037.html)). ECDSA P-256, P-384 und P-521 signieren ebenfalls; in JWT
heißen sie ES256, ES384 und ES512 ([RFC 7518, Abschnitt 3.4](https://www.rfc-editor.org/rfc/rfc7518.html#section-3.4)).
RSA-Schlüssel sind viel länger, und {{ui:options.jwkAlgorithm}} sagt, ob das JWK für Signaturen oder für Verschlüsselung
gedacht ist. X25519 ([RFC 7748](https://www.rfc-editor.org/rfc/rfc7748.html)) dient der Schlüsselvereinbarung, nicht dem
Signieren, und hat keine OpenSSH-Form.

### Was ist der Unterschied zwischen PEM, PKCS#1, PKCS#8, SEC1, OpenSSH und JWK? {#faq.forms}

Es sind Schreibweisen für denselben Schlüssel, und das Werkzeug liest und schreibt sie alle:

- `BEGIN PUBLIC KEY`: ein öffentlicher Schlüssel beliebigen Typs, SubjectPublicKeyInfo, in PEM
  ([RFC 7468](https://www.rfc-editor.org/rfc/rfc7468.html)).
- `BEGIN RSA PUBLIC KEY` und `BEGIN RSA PRIVATE KEY`: PKCS#1, nur RSA
  ([RFC 8017, Anhang A.1](https://www.rfc-editor.org/rfc/rfc8017.html#appendix-A.1)).
- `BEGIN PRIVATE KEY`: PKCS#8, ein privater Schlüssel beliebigen Typs ([RFC 5958](https://www.rfc-editor.org/rfc/rfc5958.html)).
- `BEGIN EC PRIVATE KEY`: SEC1, ein privater EC-Schlüssel ([RFC 5915](https://www.rfc-editor.org/rfc/rfc5915.html)).
- `ssh-ed25519 AAAA… comment`: eine OpenSSH-Zeile mit öffentlichem Schlüssel
  ([RFC 4253, Abschnitt 6.6](https://www.rfc-editor.org/rfc/rfc4253.html#section-6.6)); `BEGIN OPENSSH PRIVATE KEY` ist
  die private Schlüsseldatei von OpenSSH.
- Ein JSON-Objekt mit `kty`: ein JWK, und eine Liste davon unter `keys` ein JWK Set
  ([RFC 7517](https://www.rfc-editor.org/rfc/rfc7517.html)).

Um einen Schlüssel umzuwandeln, fügen Sie ihn im Modus {{ui:options.inspect}} ein und wählen {{ui:key.publicForm}} oder
{{ui:key.privateForm}}.

### Kann es den öffentlichen Schlüssel aus einem privaten ableiten? {#faq.public}

Ja. Fügen Sie den privaten Schlüssel im Modus {{ui:options.inspect}} ein: Das Werkzeug zeigt neben dem privaten
Schlüssel seinen öffentlichen Schlüssel in jeder Form samt Fingerprints. Enthält eine private Schlüsseldatei auch ihren
öffentlichen Schlüssel, prüft das Werkzeug, ob beide zusammengehören. In einem Browser, dessen Web Crypto den Algorithmus
nicht hat, sagt es, dass der öffentliche Schlüssel hier nicht abgeleitet werden kann.

### Warum hat derselbe Schlüssel mehrere verschiedene Fingerprints? {#faq.fingerprints}

Jeder bildet den Hash einer anderen Kodierung des Schlüssels und passt daher nur zu seiner eigenen Art. Das
OpenSSH-`SHA256:` hasht die OpenSSH-Schlüsseldaten und ist das, was `ssh-keygen -l` ausgibt; `MD5:` ist die ältere
OpenSSH-Form. Das SPKI-SHA-256 hasht das DER des öffentlichen Schlüssels, in Hex, wie `openssl dgst -sha256` es
schreibt, und in Base64 als Key Pin ([RFC 7469](https://www.rfc-editor.org/rfc/rfc7469.html)). Der JWK-Thumbprint hasht
die erforderlichen JWK-Member des Schlüssels ([RFC 7638](https://www.rfc-editor.org/rfc/rfc7638.html)). Ein X25519-Schlüssel
hat keine OpenSSH-Fingerprints.

### Kann es einen passwortgeschützten Schlüssel lesen? {#faq.encrypted}

Es erkennt einen und benennt ihn: einen verschlüsselten PKCS#8-Schlüssel mit seinem Verfahren, einen traditionellen
PEM-Schlüssel mit seinem `DEK-Info`, einen OpenSSH-Schlüssel mit Cipher und Schlüsselableitung. Es entschlüsselt keine
Schlüssel und sagt das:
{{logic:This tool does not decrypt keys: nothing of it was read.}}

### Welche Schlüssel kann es nicht lesen? {#faq.unsupported}

Es liest RSA-, EC-P-256-, P-384- und P-521-, Ed25519- und X25519-Schlüssel. Andere werden benannt und abgelehnt:

- {{ui:reasons.certificate}}
- {{ui:reasons.pgp}}
- DSA-Schlüssel.
- Ed448- und X448-Schlüssel sowie EC-Schlüssel auf anderen Kurven, etwa secp256k1 oder den Brainpool-Kurven: Die Web
  Crypto des Browsers hat keine davon.
- {{ui:reasons.sshFido}}
- {{ui:reasons.multiPrime}}
- {{ui:reasons.rsaPss}}
- {{ui:reasons.spellsOutCurve}}

### Was bedeuten die anderen Meldungen? {#faq.messages}

- {{ui:reasons.noKey}}
- {{ui:reasons.sshOptions}} Eine `authorized_keys`-Zeile kann mit Optionen wie `from=…` beginnen.
- {{ui:reasons.rsaWeak}}
- {{ui:reasons.storedPublicMismatch}} Die Datei ist beschädigt, oder ihre zwei Teile stammen von verschiedenen
  Schlüsseln.
- {{ui:reasons.jwkOct}}
- {{ui:reasons.compressedPoint}}

### Warum meldet es, Ed25519 oder X25519 gebe es in diesem Browser nicht? {#faq.browser}

Das Werkzeug erzeugt und prüft Schlüssel mit der Web Crypto des Browsers, und ältere Chrome-Versionen haben darin weder
Ed25519 noch X25519. Die Liste kennzeichnet einen solchen Algorithmus als nicht in diesem Browser vorhanden, und das
Werkzeug nennt die Chrome-Version, die ihn hat.

### Wie groß darf ein Schlüssel sein? {#faq.limits}

Ein Text bis zu {{facts.limits.MAX_INPUT}} Zeichen; ein größerer: {{ui:reasons.tooLarge max=MAX_INPUT}} Bis zu
{{facts.limits.MAX_KEYS}} Schlüssel werden auf einmal gelesen, mit einem Umschalter zwischen ihnen, und RSA-Schlüssel
bis zu {{facts.limits.MAX_RSA_BITS}} Bit.

## Ähnliche Werkzeuge {#related}

{{facts.related}}

{{facts.checked}}
