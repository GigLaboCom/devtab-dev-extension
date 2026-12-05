---
title: JWT-Decoder und Signaturprüfung
description: 'JSON Web Token dekodieren, Claims und Zeiten lesen und die Signatur mit Ihrem Secret oder öffentlichen Schlüssel prüfen. Alles im Tab, nichts wird gesendet.'
draft: true
keywords: [jwt decoder, jwt dekodieren, jwt prüfen, jwt verify, jwt signatur prüfen, json web token]
params:
  keyphrases: [jwt decoder, jwt signatur prüfen]
---

# JWT-Decoder und Signaturprüfung

{{facts.summary}}

{{media.demo}}

Das JWT-Werkzeug zerlegt ein JSON Web Token in Header, Payload und Signatur, benennt die registrierten Claims, wandelt
die darin enthaltenen Zeiten in Datumsangaben um und prüft die Signatur mit dem Schlüssel, den Sie angeben.

Es läuft im Browser-Tab, offline. Weder das Token noch der Schlüssel werden irgendwohin gesendet.

## So funktioniert es {#how}

Fügen Sie ein Token in {{ui:options.token}} ein. Header und Payload werden sofort angezeigt, und eine Zeile sagt, wie
lange das Token noch gültig ist. Solange Sie keinen Schlüssel angeben, meldet das Werkzeug {{ui:status.noKey}}: Das
Dekodieren allein beweist nicht, wer das Token ausgestellt hat.

Bei einem Token, das mit einem gemeinsamen Secret signiert ist, tippen Sie das Secret in {{ui:options.secret}} und
wählen unter {{ui:options.secretFormat}}, wie es geschrieben ist. Bei einem Token, das mit einem privaten Schlüssel
signiert ist, fügen Sie den passenden öffentlichen Schlüssel in {{ui:options.publicKey}} ein. Stimmt die Signatur, meldet
das Werkzeug {{ui:status.valid}}.

Der Modus {{ui:options.sign}} geht den umgekehrten Weg: Sie bearbeiten Header und Payload, geben einen Schlüssel an, und
das signierte Token entsteht beim Tippen.

## Schritt für Schritt {#steps}

### Ein Token dekodieren und seine Signatur prüfen {#tour.main}

1. Token einfügen: sofort dekodiert. Ohne Schlüssel: {{ui:status.noKey}}. {#step.main.token}
2. Registrierte Claims benannt, Zeiten als Datum. {#step.main.claims}
3. Secret angeben: {{ui:status.valid}}. {#step.main.secret}

### Ein Token signieren {#tour.sign}

1. {{ui:options.sign}} öffnet Header und Payload zum Bearbeiten. {#step.sign.mode}
2. Mit Schlüssel in {{ui:options.signingSecret}} erscheint das signierte Token. {#step.sign.key}

## Einstellungen {#settings}

{{facts.settings}}

- Wie das Secret geschrieben ist: als Text, Base64, Hex oder JWK. {#setting.secretFormat}
- Im Modus {{ui:options.sign}} wird das JSON ohne Leerzeichen und Zeilenumbrüche signiert. {#setting.compact}
- Dasselbe für das Signier-Secret im Modus {{ui:options.sign}}, getrennt von dem im Modus {{ui:options.decode}}
  gewählt. {#setting.signSecretFormat}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Vom neuen Tab aus {#new-tab}

{{facts.newTab}}

## Fragen und Antworten {#faq}

### Ist es sicher, hier ein Token einzufügen? {#faq.safe}

Token und Schlüssel bleiben im Tab: Das Werkzeug dekodiert sie und prüft die Signatur mit der Web Crypto des Browsers,
sein Code stellt keine Netzwerkanfrage, und es funktioniert offline. Ein Schlüssel oder eine Schlüsseladresse im Header
des Tokens wird nie abgerufen: {{ui:reasons.headerKey}} Mit Pro speichert der Verlauf Token nur mit einem Master-Passwort
verschlüsselt und nie den Schlüssel, mit dem ein Token signiert wurde. Fügen Sie zum Prüfen einen privaten Schlüssel
ein, meldet das Werkzeug {{ui:reasons.privateKey}}

### Kann ich ein JWT ohne das Secret dekodieren? {#faq.decode}

Ja. Ein signiertes Token ist nicht verschlüsselt: Header und Payload sind JSON in Base64url
([RFC 4648, Abschnitt 5](https://www.rfc-editor.org/rfc/rfc4648.html#section-5)), und jeder, der das Token hat, kann sie
lesen. Das Werkzeug zeigt sie, sobald Sie einfügen, und meldet {{ui:status.noKey}}, bis Sie einen Schlüssel angeben:
{{ui:status.noKeyDetail}} Anders ist es bei einem verschlüsselten Token: {{ui:reasons.jwe}}

### Welchen Schlüssel brauche ich: ein Secret oder einen öffentlichen Schlüssel? {#faq.key}

Das `alg` des Tokens entscheidet ([RFC 7518, Abschnitt 3.1](https://www.rfc-editor.org/rfc/rfc7518.html#section-3.1)).
{{logic:HS256}}, {{logic:HS384}} und {{logic:HS512}} sind HMAC mit einem gemeinsamen Secret: Tippen Sie es in
{{ui:options.secret}} und wählen Sie sein {{ui:options.secretFormat}}. Die Algorithmen RS, PS und ES sowie EdDSA signieren
mit einem privaten Schlüssel und werden mit dem passenden öffentlichen Schlüssel in {{ui:options.publicKey}} geprüft:
PEM, ein Zertifikat, ein JWK oder ein JWKS. Bei einer falschen Schlüsselart nennt das Werkzeug, welche Art der
Algorithmus braucht.

### Warum meldet es {{ui:status.invalid}}? {#faq.mismatch}

{{ui:status.invalid}} heißt: Dieser Schlüssel hat diese Signatur nicht erzeugt. Es ist ein anderer Schlüssel, das Token
wurde nach dem Signieren geändert, oder das Secret wird im falschen {{ui:options.secretFormat}} gelesen: Ein Secret, das
in Base64 geschrieben ist und als {{ui:options.textUtf8}} gelesen wird, sind andere Bytes. Wird ein HMAC-Token mit etwas
geprüft, das wie ein öffentlicher Schlüssel aussieht, warnt das Werkzeug vor Algorithm Confusion, einem bekannten
Angriff.

### Was bedeuten die anderen Meldungen? {#faq.messages}

- {{ui:status.unsecured}} Der Header enthält `"alg": "none"`
  ([RFC 7519, Abschnitt 6](https://www.rfc-editor.org/rfc/rfc7519.html#section-6)).
- Ein Zeichen, das in Base64url nicht vorkommt, mit Segment und Position: Ein Token in Standard-Base64 hat `+` und `/`,
  wo Base64url `-` und `_` hat ([RFC 4648, Abschnitt 5](https://www.rfc-editor.org/rfc/rfc4648.html#section-5)).
- Ein Segment mit `=`-Padding: JWT verwendet keines ([RFC 7515, Abschnitt 2](https://www.rfc-editor.org/rfc/rfc7515.html#section-2)).
- {{ui:reasons.signatureDer}}
- {{ui:reasons.shortRsa}}
- {{ui:reasons.removedBearer}} Sie können den ganzen Wert des `Authorization`-Headers einfügen: Das Werkzeug entfernt
  `Bearer`, Leerzeichen und Zeilenumbrüche und sagt es.

### Was bedeuten exp, nbf und iat? {#faq.times}

Es sind registrierte Claims ([RFC 7519, Abschnitt 4.1](https://www.rfc-editor.org/rfc/rfc7519.html#section-4.1)): `exp`
ist {{ui:claims.exp}}, `nbf` {{ui:claims.nbf}} und `iat` {{ui:claims.iat}}, jeweils in Sekunden seit 1970-01-01 UTC
([RFC 7519, Abschnitt 2](https://www.rfc-editor.org/rfc/rfc7519.html#section-2)). Das Werkzeug zeigt jede als Datum und
nennt exakt, wie lange das Token gültig bleibt, ohne Toleranz für Zeitabweichungen der Uhr. Ohne `exp` meldet es
{{ui:times.noExpiry}}; eine Zeit, die keine Zahl ist, meldet {{ui:times.notNumericDate}}; eine Zeit, die wie
Millisekunden aussieht, wird angemerkt.

### Welche Algorithmen unterstützt es? {#faq.algorithms}

Es prüft und signiert {{logic:HS256}}, {{logic:HS384}}, {{logic:HS512}}, {{logic:RS256}}, {{logic:RS384}},
{{logic:RS512}}, {{logic:PS256}}, {{logic:PS384}}, {{logic:PS512}}, {{logic:ES256}}, {{logic:ES384}}, {{logic:ES512}},
{{logic:EdDSA}} und {{logic:Ed25519}} ([RFC 7518](https://www.rfc-editor.org/rfc/rfc7518.html),
[RFC 8037](https://www.rfc-editor.org/rfc/rfc8037.html)). {{ui:reasons.unavailableEs256k}}
{{ui:reasons.unavailableEd448}}

### Was ist der Unterschied zwischen {{ui:options.decode}} und {{ui:options.sign}}? {#faq.modes}

{{ui:options.decode}} liest ein Token und prüft seine Signatur. {{ui:options.sign}} geht den umgekehrten Weg: Sie
bearbeiten Header und Payload, geben ein Secret oder einen privaten Schlüssel an, und das signierte Token entsteht beim
Tippen; mit {{ui:options.compact}} wird das JSON ohne Leerzeichen und Zeilenumbrüche signiert. Das Signieren braucht
immer einen Schlüssel: {{ui:reasons.noneRefused}} Der Schlüssel, mit dem Sie signieren, wird nie gespeichert.

### Wie groß darf ein Token sein? {#faq.limits}

Bis zu {{facts.limits.MAX_TOKEN}} Zeichen. Ein größeres: {{ui:messages.tooLarge max=MAX_TOKEN}}

### Welchen Standards folgt es? {#faq.standards}

[RFC 7519](https://www.rfc-editor.org/rfc/rfc7519.html) (JSON Web Token), [RFC 7515](https://www.rfc-editor.org/rfc/rfc7515.html)
(die Signatur, JWS), [RFC 7518](https://www.rfc-editor.org/rfc/rfc7518.html) (die Algorithmen),
[RFC 7517](https://www.rfc-editor.org/rfc/rfc7517.html) (Schlüssel als JWK und JWKS), [RFC 8037](https://www.rfc-editor.org/rfc/rfc8037.html)
(EdDSA) und [RFC 4648](https://www.rfc-editor.org/rfc/rfc4648.html#section-5) (Base64url). Seine Meldungen nennen die
Abschnitte, auf denen sie beruhen.

## Ähnliche Werkzeuge {#related}

{{facts.related}}

{{facts.checked}}
