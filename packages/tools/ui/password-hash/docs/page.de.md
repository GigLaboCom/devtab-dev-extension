---
title: Passwort-Hash erzeugen und prüfen
description: 'bcrypt-, Argon2-, scrypt- und PBKDF2-Passwort-Hashes erzeugen und prüfen, mit den empfohlenen Kosten, und lesen, was ein Hash aussagt. Nichts verlässt den Tab.'
draft: true
keywords: [bcrypt generator, argon2 hash generator, bcrypt prüfen, passwort hash, htpasswd generator, scrypt, pbkdf2]
params:
  keyphrases: [bcrypt generator, argon2 hash generator, passwort hash prüfen]
---

# Passwort-Hash erzeugen und prüfen

{{facts.summary}}

{{media.demo}}

Das Tool Passwort-Hash erzeugt die Hash-Strings, die Programme für Passwörter speichern: bcrypt, Argon2, scrypt und PBKDF2, in den Formaten von PHC-Strings, Django, passlib und htpasswd. Es prüft auch ein Passwort gegen einen Hash und sagt, mit welchem Algorithmus, welchen Parametern und welchem Salt der Hash erzeugt wurde.

Es arbeitet im Browser-Tab, offline. Das Passwort wird nie irgendwohin gesendet und nie gespeichert.

## So funktioniert es {#how}

Tippen Sie im Modus {{ui:mode.hash}} das Passwort ein, wählen Sie den {{ui:fields.algorithm}} und klicken Sie auf {{ui:buttons.hash}}. Die Kosten beginnen bei der heutigen Empfehlung für den Algorithmus, die die Zeile unter den Feldern nennt; vor niedrigeren Kosten wird gewarnt, und {{ui:buttons.useRecommended}} bringt die Empfehlung zurück. Das Salt ist zufällig, sofern Sie kein eigenes angeben. Der Hash wird in einem Hintergrund-Worker berechnet, die Seite bleibt also bedienbar; ein langsamer lässt sich mit {{ui:buttons.cancel}} stoppen.

Fügen Sie im Modus {{ui:mode.verify}} einen Hash ein und tippen Sie das Passwort. Das Tool liest den Hash sofort: den Algorithmus, das Format, die Parameter und das Salt, mit einer Warnung, wenn die Kosten unter dem heutigen Minimum liegen. {{ui:buttons.verify}} sagt, ob das Passwort diesen Hash ergibt.

Bei Argon2 lässt sich ein {{ui:fields.secretKey}} hinzufügen. Er wird nicht in den Hash-String geschrieben, die Prüfung braucht also wieder denselben Schlüssel.

## Schritt für Schritt {#steps}

### Ein Passwort hashen und dann prüfen {#tour.main}

1. Passwort tippen. Die Kosten sind die empfohlenen. {#step.main.password}
2. {{ui:buttons.hash}} erzeugt den Hash mit zufälligem Salt. {#step.main.hash}
3. Im Modus {{ui:mode.verify}} liest das Tool den Hash. {#step.main.verify}
4. {{ui:buttons.verify}} sagt, dass das Passwort passt. {#step.main.check}

### Ein falsches Passwort {#tour.wrong}

1. {{ui:mode.verify}} wählen. {#step.wrong.mode}
2. Hash einfügen: Das Tool nennt Algorithmus und Parameter. {#step.wrong.hash}
3. Ein Passwort tippen. {#step.wrong.password}
4. {{ui:run.noMatch}} Ein fehlender Argon2-Geheimschlüssel ergibt dasselbe. {#step.wrong.check}

### Kosten jenseits der Grenzen {#tour.cost}

{{media.shot.too-much-memory}}

1. Speicher über dem Limit wird abgelehnt, und {{ui:buttons.hash}} wartet. {#step.cost.memory}
2. {{ui:buttons.useRecommended}} bringt die empfohlenen Kosten zurück. {#step.cost.recommended}

## Einstellungen {#settings}

{{facts.settings}}

- {{ui:mode.hash}} erzeugt einen Hash; {{ui:mode.verify}} prüft ein Passwort gegen einen. {#setting.mode}
- Der Algorithmus eines neuen Hashs. Argon2id ist der, den Sie für neue Systeme wählen; die anderen gibt es, um bestehende nachzubilden. {#setting.algorithm}
- Der Speicher von Argon2, in KiB. {#setting.argon2Memory}
- Die Zahl der Durchläufe von Argon2 über den Speicher. {#setting.argon2Iterations}
- Die Zahl der Lanes von Argon2. {#setting.argon2Parallelism}
- Die Kosten von bcrypt: Jede Stufe verdoppelt den Aufwand. {#setting.bcryptCost}
- Die Kosten von scrypt: N ist 2 hoch diese Zahl. {#setting.scryptLogN}
- Die Blockgröße von scrypt. {#setting.scryptR}
- Die Parallelität von scrypt. {#setting.scryptP}
- Die Iterationen von PBKDF2-SHA256. {#setting.pbkdf2Sha256Iterations}
- Die Iterationen von PBKDF2-SHA512. {#setting.pbkdf2Sha512Iterations}
- Wie der Hash geschrieben wird: die Formate, die der gewählte Algorithmus anbietet. {#setting.format}
- Wie Ihr eigenes Salt geschrieben wird. {#setting.saltFormat}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Vom neuen Tab aus {#new-tab}

{{facts.newTab}}

## Fragen und Antworten {#faq}

### Lässt sich ein bcrypt- oder Argon2-Hash entschlüsseln? {#faq.decrypt}

Nein. Ein Passwort-Hash ist keine Verschlüsselung: Es gibt keinen Schlüssel, der ihn in das Passwort zurückverwandelt. Ein Passwort lässt sich nur prüfen, indem man es mit dem Salt und den im Hash geschriebenen Parametern erneut hasht und die Ergebnisse vergleicht, und genau das tut {{ui:mode.verify}}: {{ui:run.verdictMatch}} oder {{ui:run.verdictNoMatch}}

### Warum ergibt dasselbe Passwort jedes Mal einen anderen Hash? {#faq.salt}

Jeder neue Hash erhält ein neues zufälliges Salt, und das Salt steht im Hash-String, zusammen mit dem Algorithmus und den Parametern. Zwei Hashes desselben Passworts unterscheiden sich also, und jeder lässt sich trotzdem prüfen: {{ui:mode.verify}} liest Salt und Parameter aus dem Hash. Das Salt ist zufällig, sofern Sie kein eigenes angeben.

### Welchen Algorithmus soll ich wählen? {#faq.algorithm}

Für ein neues System Argon2id, die primäre Variante von Argon2 ([RFC 9106](https://www.rfc-editor.org/rfc/rfc9106.html#section-3.1)). {{ui:weaknesses.argon2i}} {{ui:weaknesses.argon2d}} bcrypt, scrypt ([RFC 7914](https://www.rfc-editor.org/rfc/rfc7914.html)) und PBKDF2 ([RFC 8018, Abschnitt 5.2](https://www.rfc-editor.org/rfc/rfc8018.html#section-5.2)) gibt es, um Systeme nachzubilden, die sie schon nutzen. Die Zeile unter den Feldern nennt die empfohlenen Parameter jedes Algorithmus, und das Tool warnt unter dem Minimum:

- {{ui:recommendations.argon2id}}
- {{ui:recommendations.bcrypt}}
- {{ui:recommendations.scrypt}}
- {{ui:recommendations.pbkdf2-sha256}}

### Warum ignoriert bcrypt das Ende eines langen Passworts? {#faq.bcrypt72}

bcrypt liest nur die ersten 72 Byte eines Passworts, in UTF-8 gezählt, wo ein Buchstabe außerhalb von ASCII zwei bis vier davon braucht ([RFC 3629](https://www.rfc-editor.org/rfc/rfc3629.html)). Ein längeres Passwort ergibt denselben Hash wie seine ersten 72 Byte, und das Tool sagt es unter dem Feld. bcrypt hält auch an einem NUL-Zeichen an: {{ui:errors.nulNote}} Argon2, scrypt und PBKDF2 lesen das ganze Passwort.

### Was bedeuten $2a$, $2b$ und $2y$? {#faq.prefix}

Es sind Versionen des Modular-Crypt-Präfixes von bcrypt. Für ein Passwort in UTF-8 ergeben sie denselben Hash, das Tool prüft daher alle drei und schreibt einen neuen Hash als `$2b$` oder `$2y$`, was {{ui:fields.format}} wählt; die htpasswd-Zeile nutzt `$2y$`. {{ui:hashErrors.bcrypt2x}} Ein bcrypt-Hash ist 60 Zeichen lang.

### Was ist der Geheimschlüssel (Pepper)? {#faq.pepper}

Ein zweites Geheimnis, das Argon2 in den Hash mischt, sein geheimer Wert K ([RFC 9106, Abschnitt 3.1](https://www.rfc-editor.org/rfc/rfc9106.html#section-3.1)), getrennt von den Hashes aufbewahrt. {{ui:errors.secretNote}} Passt ein Argon2-Hash nicht, ergänzt das Tool: {{ui:errors.secretUnknown}}

### Was bedeuten die Meldungen im Modus {{ui:mode.verify}}? {#faq.messages}

- {{ui:hashErrors.unknown}}
- Ein einfacher MD5-, SHA-1- oder SHA-2-Digest in Hex, etwa die 64 Ziffern von SHA-256: Er ist kein Passwort-Hash, und {{tool:hash}} vergleicht ihn.
- MD5-crypt-Hashes (`$1$`) und Apache-MD5-Hashes (`$apr1$`) werden als veraltete MD5-Verfahren benannt und nicht unterstützt.
- {{ui:hashErrors.argon2V16}}
- {{ui:hashErrors.argon2KeyId}}
- Ein Hash, der wie bcrypt, Argon2, scrypt oder PBKDF2 aussieht, sich aber nicht lesen lässt: Die Meldung nennt, was falsch ist, etwa {{ui:problems.bcryptLength}} oder {{ui:problems.argon2Params}}.

### Warum dauert das Hashen so lange? {#faq.slow}

Absichtlich: Ein Passwort-Hash wird langsam gemacht, damit auch das Erraten von Passwörtern langsam ist ([RFC 8018, Abschnitt 4.2](https://www.rfc-editor.org/rfc/rfc8018.html#section-4.2)). Die Kosten von bcrypt verdoppeln den Aufwand mit jeder Stufe; Argon2 und scrypt brauchen zusätzlich Speicher. Der Hash wird in einem Hintergrund-Worker berechnet, die Seite bleibt also bedienbar, und {{ui:buttons.cancel}} stoppt ihn. Parameter, die zu lange dauern würden, werden abgelehnt, und wenn der Browser den Speicher nicht geben kann: {{ui:run.noMemory}}

### Wird mein Passwort irgendwohin gesendet oder gespeichert? {#faq.sent}

Nein. {{ui:kept.always}} Der Code des Tools stellt keine Netzwerkanfrage, und es funktioniert offline. Mit Pro speichert der Verlauf die Hashes, die Sie erzeugen oder prüfen, nur verschlüsselt und nie das Passwort oder den Geheimschlüssel.

### Wie lang darf ein Passwort, Salt oder Hash sein? {#faq.limits}

Ein Passwort bis {{facts.limits.MAX_PASSWORD_BYTES}} Byte, ein Salt bis {{facts.limits.MAX_SALT_BYTES}} Byte, ein Geheimschlüssel bis {{facts.limits.MAX_SECRET_BYTES}} Byte und ein Hash bis {{facts.limits.MAX_HASH_CHARS}} Zeichen.

## Verwandte Tools {#related}

{{facts.related}}

{{facts.checked}}
