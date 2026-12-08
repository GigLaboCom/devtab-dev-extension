---
title: SHA256 Generator, MD5 Hash erzeugen
description: 'SHA256 Generator und MD5 Hash erzeugen, auch SHA-1, SHA-384, SHA-512 und HMAC mit Schlüssel, aus Text oder Datei. Nichts wird gesendet.'
draft: true
keywords: [sha256 generator, md5 hash erzeugen, hash generator, sha256 hash, md5 hash, sha1 hash, sha512, hmac generator, prüfsumme, datei hash]
params:
  keyphrases: [hash generator, sha256 hash]
---

# SHA256 Generator und MD5 Hash erzeugen, auch HMAC

{{facts.summary}}

{{media.demo}}

Das Hash-Tool berechnet fünf Hashes auf einmal: MD5, SHA-1, SHA-256, SHA-384 und SHA-512. Es hasht Text, als Hex oder Base64 geschriebene Bytes oder eine Datei beliebiger Größe. Ist {{ui:options.hmac}} eingeschaltet, berechnet es von jedem den HMAC mit Ihrem Schlüssel.

Es arbeitet im Browser-Tab, offline. Weder die Eingabe noch der Schlüssel wird irgendwohin gesendet.

## So funktioniert es {#how}

Wählen Sie, was {{ui:options.input}} ist: {{ui:options.modeText}}, Hex, Base64 oder {{ui:options.modeFile}}. Text wird als UTF-8 gehasht, genau so, wie er im Feld steht: Leerzeichen und Zeilenumbrüche sind ebenfalls Bytes. Das Tool sagt es, wenn der Text mit einem Zeilenumbruch endet oder mit einem Leerzeichen beginnt oder endet. Text bis {{facts.limits.LIVE_BYTES}} Byte wird bei jeder Änderung gehasht; größere Eingaben warten auf eine Tipppause. Text, Hex und Base64 nehmen bis {{facts.limits.MAX_INPUT_BYTES}} Byte.

Eine Datei wird im Hintergrund stückweise gelesen, mit Prozentangabe, Geschwindigkeit und verbleibender Zeit. Ihre Größe ist nicht begrenzt, und ihr Inhalt gelangt nie in den Verlauf.

Fügen Sie einen erwarteten Hash in {{ui:panes.compare}} ein: Hex in beliebiger Schreibweise oder Base64, auch mit einem Dateinamen dahinter, wie Prüfsummendateien ihn schreiben. Die passende Zeile wird mit {{ui:compare.match}} markiert.

MD5 und SHA-1 sind nicht kollisionsresistent: Verwenden Sie sie nur zum Vergleich mit vorhandenen Prüfsummen.

## Schritt für Schritt {#steps}

### Einen Text hashen und prüfen {#tour.main}

1. Text eintippen: Seine fünf Hashes erscheinen sofort. {#step.main.text}
2. Ein Zeilenumbruch am Ende gehört zu den gehashten Bytes, und das Tool sagt es. {#step.main.newline}
3. Erwarteten Hash in {{ui:panes.compare}} einfügen: Treffer markiert. {#step.main.compare}
4. Den gewünschten Hash kopieren. {#step.main.copy}

### HMAC mit einem Schlüssel {#tour.hmac}

{{media.shot.hmac}}

1. Die Nachricht eintippen. {#step.hmac.text}
2. {{ui:options.hmac}} an: Die Hashes warten auf einen Schlüssel. {#step.hmac.on}
3. Den Schlüssel eintippen: Jede Zeile zeigt ihren HMAC. {#step.hmac.key}

## Einstellungen {#settings}

{{facts.settings}}

- Wie die Eingabe gelesen wird: als UTF-8-Text, als in Hex oder Base64 geschriebene Bytes oder als Datei. {#setting.inputFormat}
- Wie die Hashes geschrieben werden: Hex in Klein- oder Großbuchstaben oder Base64. Eine Änderung hasht nicht erneut. {#setting.output}
- Berechnet statt des einfachen Hashes den HMAC jedes Algorithmus mit dem Schlüssel. Die gespeicherten Einstellungen enthalten nie den Schlüssel; nur der Verlauf behält ihn, verschlüsselt, wenn ein Master-Passwort gesetzt ist. {#setting.hmac}
- Wie der HMAC-Schlüssel gelesen wird: als UTF-8-Text, Hex oder Base64. {#setting.keyFormat}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Fragen und Antworten {#faq}

### Lässt sich ein Hash entschlüsseln oder umkehren? {#faq.reverse}

Nein. Ein Hash ist keine Verschlüsselung: Es gibt keinen Schlüssel und nichts zu entschlüsseln, und dieses Tool berechnet nur Hashes. Die SHA-2-Algorithmen gelten als sicher, weil es rechnerisch nicht machbar ist, eine Nachricht zu finden, die einen bekannten Digest ergibt ([RFC 6234, Abschnitt 1](https://www.rfc-editor.org/rfc/rfc6234.html#section-1)). Der Hash eines kurzen oder verbreiteten Passworts lässt sich dennoch finden, indem man Vermutungen hasht, bis eine passt; ein Passwort braucht daher einen langsamen Passwort-Hash: {{tool:password-hash}} erzeugt bcrypt-, Argon2-, scrypt- und PBKDF2-Hashes.

### Sind {{logic:MD5}} und {{logic:SHA-1}} noch sicher? {#faq.weak}

Für Prüfsummen ja, für Sicherheit nein. Das Tool sagt {{ui:notes.weak}} Die veröffentlichten Angriffe auf beide zeigen, dass man sie dort nicht einsetzen sollte, wo Kollisionsresistenz nötig ist, also wo zwei Eingaben mit einem Hash Schaden anrichten würden, etwa bei Signaturen ([RFC 6151, Abschnitt 2](https://www.rfc-editor.org/rfc/rfc6151.html#section-2), [RFC 6194, Abschnitt 1](https://www.rfc-editor.org/rfc/rfc6194.html#section-1)). Eine Prüfsumme, die nur vor Fehlern schützt, ist weiterhin eine akzeptable Verwendung von {{logic:MD5}} ([RFC 6151, Abschnitt 1](https://www.rfc-editor.org/rfc/rfc6151.html#section-1)). Für alles Neue nehmen Sie {{logic:SHA-256}} oder länger.

### Warum weicht mein Hash von sha256sum oder einem anderen Tool ab? {#faq.different}

Weil die Bytes sich unterscheiden. Das Tool hasht den Text genau so, wie er im Feld steht, als UTF-8, ohne etwas hinzuzufügen, zu kürzen oder zu normalisieren. `echo` in einer Shell fügt einen Zeilenumbruch hinzu, der ebenfalls ein Byte ist; das Tool sagt {{ui:messages.trailingNewline}} oder {{ui:messages.edgeSpace}}, wenn der Text am Rand ein solches Byte hat. Text, der wie Hex oder Base64 aussieht, wird als Zeichen gehasht: Um die Bytes zu hashen, für die er steht, stellen Sie {{ui:options.input}} auf Hex oder Base64. Ein Hash in Base64 und derselbe Hash in Hex sind dieselben Bytes, auf zwei Arten geschrieben.

### Wie prüfe ich die Prüfsumme einer heruntergeladenen Datei? {#faq.checksum}

Stellen Sie {{ui:options.input}} auf {{ui:options.modeFile}} und wählen Sie die Datei, dann fügen Sie den veröffentlichten Hash in {{ui:panes.compare}} ein. Es nimmt Hex in beliebiger Schreibweise, auch mit Doppelpunkten zwischen den Bytes, Base64 und eine Zeile einer Prüfsummendatei, wie `sha256sum` (der Hash, dann der Dateiname) oder BSD (`SHA256 (file) = …`) sie schreiben. Die Zeile, deren Hash passt, wird mit {{ui:compare.match}} markiert; sonst sagt das Tool {{ui:compare.noMatch}} Die Datei wird im Hintergrund stückweise gelesen, mit Prozentangabe, Geschwindigkeit und verbleibender Zeit, und ihre Größe ist nicht begrenzt.

### Was ist {{ui:options.hmac}}, und wie unterscheidet es sich von einem Hash? {#faq.hmac}

HMAC ist ein Hash, der mit einem geheimen Schlüssel berechnet wird ([RFC 2104](https://www.rfc-editor.org/rfc/rfc2104.html)): Nur wer den Schlüssel hat, kann ihn berechnen, er zeigt also, dass eine Nachricht von einem Schlüsselinhaber stammt und nicht verändert wurde. Einen einfachen Hash kann jeder berechnen. Ist {{ui:options.hmac}} eingeschaltet, zeigt jede Zeile den HMAC ihres Algorithmus; bis Sie einen {{ui:options.key}} eintippen, sagen die Zeilen {{ui:messages.enterKey}} {{ui:options.keyFormat}} sagt, wie der Schlüssel gelesen wird: als UTF-8-Text, Hex oder Base64. Ein mit HS256 signiertes JWT trägt den HMAC von {{logic:SHA-256}}: {{tool:jwt}} prüft einen mit seinem Secret.

### Warum ist ein {{logic:SHA-256}}-Hash 64 Zeichen lang? {#faq.length}

Ein {{logic:SHA-256}}-Digest hat 32 Byte, und Hex schreibt jedes Byte als zwei Ziffern. Die Digests haben 16 Byte bei {{logic:MD5}}, 20 bei {{logic:SHA-1}}, 32 bei {{logic:SHA-256}}, 48 bei {{logic:SHA-384}} und 64 bei {{logic:SHA-512}}: 32, 40, 64, 96 und 128 Hex-Ziffern. {{ui:options.output}} schreibt sie als Hex in Klein- oder Großbuchstaben oder als Base64 mit Padding ([RFC 4648, Abschnitt 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)), kürzer: 44 Zeichen bei {{logic:SHA-256}}. Eine Änderung hasht nicht erneut.

### Wie lautet der Hash eines leeren Strings? {#faq.empty}

Ist das Feld leer, sagt das Tool {{ui:messages.empty}} und zeigt die Hashes von null Byte: für {{logic:SHA-256}} `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`, für {{logic:MD5}} `d41d8cd98f00b204e9800998ecf8427e` ([RFC 1321, Anhang A.5](https://www.rfc-editor.org/rfc/rfc1321.html#appendix-A.5)). Sehen Sie einen davon, wo Sie den Hash von etwas erwartet haben, war die Eingabe leer. Eine leere Datei ergibt dasselbe.

### Wie groß darf eine Eingabe sein? {#faq.limits}

Text, Hex und Base64 bis {{facts.limits.MAX_INPUT_BYTES}} Byte; darüber sagt das Tool {{ui:messages.tooLarge}} Bis {{facts.limits.LIVE_BYTES}} Byte wird bei jeder Änderung gehasht, eine größere Eingabe nach einer Tipppause. Eine Datei hat keine Grenze: Sie wird stückweise gelesen, eine Datei von mehreren Gigabyte braucht also nicht mehr Speicher als eine kleine, und {{ui:messages.cancel}} stoppt sie.

### Wird das, was ich hashe, irgendwohin gesendet? {#faq.sent}

Nein. Das Tool berechnet die Hashes im Browser-Tab: {{logic:SHA-1}} und SHA-2 eines Textes mit der Web Crypto des Browsers, {{logic:MD5}} und jeden Hash einer Datei mit WebAssembly, das im Tool steckt. Sein Code stellt keine Netzwerkanfrage, es funktioniert also auch offline. Mit Pro speichert der Verlauf, was Sie hashen, nur mit einem Master-Passwort, verschlüsselt, und nie den Inhalt einer Datei; ohne Master-Passwort speichert er nichts. Die gespeicherten Optionen enthalten nie den Schlüssel.

### Welche Algorithmen und Standards verwendet es? {#faq.standards}

{{logic:MD5}} ([RFC 1321](https://www.rfc-editor.org/rfc/rfc1321.html)), {{logic:SHA-1}} ([RFC 3174](https://www.rfc-editor.org/rfc/rfc3174.html)), {{logic:SHA-256}}, {{logic:SHA-384}} und {{logic:SHA-512}} ([RFC 6234](https://www.rfc-editor.org/rfc/rfc6234.html)), alle fünf auf einmal, und ihren HMAC ([RFC 2104](https://www.rfc-editor.org/rfc/rfc2104.html)). Sie sind an den Beispielen dieser RFCs und an den HMAC-Testfällen von [RFC 2202](https://www.rfc-editor.org/rfc/rfc2202.html) und [RFC 4231](https://www.rfc-editor.org/rfc/rfc4231.html) getestet. SHA-224, SHA-3 und CRC32 gehören nicht dazu.

## Verwandte Tools {#related}

{{facts.related}}

{{facts.checked}}
