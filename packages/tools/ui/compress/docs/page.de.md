---
title: gzip, zlib, zstd und brotli offline entpacken
description: 'gzip, zlib, deflate, zstd oder brotli aus Base64, Hex oder einer Datei entpacken und Text für Tests komprimieren. Alles läuft im Tab: nichts wird hochgeladen.'
draft: true
keywords: [gzip entpacken, gunzip, base64 gzip entpacken, zlib inflate, zstd dekomprimieren, brotli dekodieren, gzip komprimieren]
params:
  keyphrases: [gzip entpacken, base64 gzip entpacken]
---

# gzip, zlib, zstd und brotli offline entpacken

{{facts.summary}}

{{media.demo}}

Das Tool öffnet komprimierte Werte, die in einem Protokoll, einem Cookie, einer Nachrichtenwarteschlange oder einem Antwort-Body stehen (`H4sI…`, `eJz…`, `KLUv/…`), und zeigt, was darin steckt, mit den Größen davor und danach. Es geht auch den umgekehrten Weg und bereitet einen solchen Wert für einen Test vor.

Es arbeitet im Browser-Tab, offline. Weder die Eingabe noch das Ergebnis wird irgendwohin gesendet.

## So funktioniert es {#how}

Fügen Sie im Modus {{ui:options.decompress}} Base64 oder Hex in {{ui:panes.input}} ein oder geben Sie eine Datei an: Wählen Sie {{ui:inputs.file}} und legen Sie eine ab, oder fügen Sie eine Datei an beliebiger Stelle der Seite ein. Steht das Format auf {{ui:formats.auto}}, werden gzip, zlib und zstd an ihren ersten Bytes erkannt. Rohes deflate und brotli haben keine Signatur: Wählen Sie sie in {{ui:options.format}}.

Das Ergebnis erscheint als Text, wenn seine Bytes UTF-8-Text sind, sonst als Hex; {{ui:options.view}} schaltet dazwischen um. Die Zeile unter den Feldern nennt das Format, die Größen und das Verhältnis, bei gzip folgen die Felder seines Headers. Ist das Ergebnis selbst komprimierte Daten, öffnet {{ui:buttons.decompressAgain}} es auf dieselbe Weise.

Ein zu großes Ergebnis wird nur als Vorschau gezeigt, und {{ui:buttons.save}} schreibt es beim Entstehen in eine Datei. Die Arbeit läuft in Hintergrund-Workern, die Seite bleibt also bedienbar. Das Tool stoppt bei {{facts.limits.MAX_OUTPUT}} Byte Ausgabe, damit eine Dekompressionsbombe den Speicher nicht füllen kann.

Im Modus {{ui:options.compress}} werden Text, Hex, Base64 oder eine Datei zu gzip, zlib, rohem deflate, zstd oder brotli, angezeigt in Base64 oder Hex. Dieselbe Eingabe ergibt immer dieselben Bytes: Der gzip-Header enthält weder Namen noch Zeit, wenn Sie sie nicht verlangen.

## Schritt für Schritt {#steps}

### Einen gzip-Wert entpacken {#tour.main}

1. Base64 einfügen. gzip wird an den ersten Bytes erkannt, der enthaltene Text erscheint. {#step.main.paste}
2. Der gzip-Header: hier ohne Dateinamen und Zeit, geschrieben unter Unix. {#step.main.header}
3. {{kit:copy.copy}} legt den Text in die Zwischenablage. {#step.main.copy}

### brotli hat keine Signatur {#tour.brotli}

{{media.shot.not-recognised}}

1. brotli hat keine Signatur, das Format wird daher nicht erkannt. {#step.brotli.paste}
2. brotli in {{ui:options.format}} wählen: Der Text erscheint. {#step.brotli.choose}

### Text komprimieren {#tour.compress}

1. Zu {{ui:options.compress}} wechseln. {#step.compress.direction}
2. Text eingeben: Die gzip-Daten erscheinen in Base64, mit ihren Größen. {#step.compress.text}

## Einstellungen {#settings}

{{facts.settings}}

- In welche Richtung das Tool arbeitet. Jede Richtung behält ihre eigene Eingabe. {#setting.direction}
- {{ui:options.decompress}}: das Format der Daten. {{ui:formats.auto}} liest die ersten Bytes. {#setting.dFormat}
- {{ui:options.compress}}: das Format, das geschrieben wird. {#setting.cFormat}
- Nur zstd: Eine höhere Stufe ergibt kleinere Daten und dauert länger. {#setting.zstdLevel}
- Nur brotli: Eine höhere Qualität ergibt kleinere Daten und dauert länger. {#setting.brotliQuality}
- Nur gzip bei einer Datei: schreibt Namen und Änderungszeit der Datei in den Header, wie gzip es standardmäßig tut. {#setting.keepName}
- {{ui:options.decompress}}: wie die Eingabe geschrieben ist, oder eine Datei. {#setting.dInput}
- {{ui:options.compress}}: wie die Eingabe geschrieben ist, oder eine Datei. {#setting.cInput}
- {{ui:options.decompress}}: wie das Ergebnis angezeigt wird. Als Text, wenn seine Bytes UTF-8-Text sind, sonst als Hex, außer Sie wählen anders. {#setting.view}
- {{ui:options.compress}}: wie die komprimierten Bytes geschrieben werden. {#setting.encoding}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Vom neuen Tab aus {#new-tab}

{{facts.newTab}}

## Fragen und Antworten {#faq}

### Warum heißt es, das Format werde nicht erkannt? {#faq.unrecognised}

{{ui:formats.auto}} sieht nur die ersten Bytes an: gzip beginnt mit `1f 8b` ([RFC 1952, Abschnitt 2](https://www.rfc-editor.org/rfc/rfc1952.html#section-2)), zlib mit einem Zwei-Byte-Header, dessen Prüfung stimmt ([RFC 1950, Abschnitt 2](https://www.rfc-editor.org/rfc/rfc1950.html#section-2)), zstd mit `28 b5 2f fd` ([RFC 8878, Abschnitt 3.1.1](https://www.rfc-editor.org/rfc/rfc8878.html#section-3.1.1)). Rohes deflate und brotli beginnen mit keinen solchen Bytes, daher sagt das Tool {{ui:errors.notRecognised}} Wählen Sie das Format in {{ui:options.format}}. Ist die Eingabe auf die andere Weise geschrieben, sagt das Tool {{ui:hints.base64}} oder {{ui:hints.hex}}

### Was bedeuten H4sI, eJz und KLUv/ am Anfang? {#faq.prefixes}

Es sind die ersten Bytes eines Formats in Base64-Schreibweise. Das `1f 8b 08` von gzip wird zu `H4sI`, der übliche zlib-Header `78 9c` zu `eJ`, wie in `eJz…`, und das `28 b5 2f fd` von zstd zu `KLUv/`. Fügen Sie einen solchen Wert ein, mit {{ui:options.inputEncoding}} auf Base64, und {{ui:formats.auto}} findet das Format.

### Was ist der Unterschied zwischen gzip, zlib und rohem deflate? {#faq.wrappers}

Alle drei enthalten dieselben deflate-Daten ([RFC 1951](https://www.rfc-editor.org/rfc/rfc1951.html)). Rohes deflate sind nur diese Daten. zlib fügt einen Zwei-Byte-Header und am Ende eine Adler-32-Prüfsumme hinzu ([RFC 1950](https://www.rfc-editor.org/rfc/rfc1950.html#section-2)). gzip fügt einen längeren Header hinzu, der einen Dateinamen und eine Zeit tragen kann, und am Ende ein CRC-32 und die Länge ([RFC 1952](https://www.rfc-editor.org/rfc/rfc1952.html#section-2)); das Tool zeigt die Felder des Headers unter dem Ergebnis. Die HTTP-Kodierung namens `deflate` ist zlib, nicht rohes deflate ([RFC 9110, Abschnitt 8.4.1.2](https://www.rfc-editor.org/rfc/rfc9110.html#section-8.4.1.2)).

### Was bedeuten die Fehlermeldungen? {#faq.messages}

- {{ui:errors.truncated}} zstd und brotli sagen es mit eigenen Worten: {{ui:errors.zstdTruncated}} {{ui:errors.brotliTruncated}}
- {{ui:errors.gzipCrc}} {{ui:errors.gzipLength}} {{ui:errors.zlibAdler}} {{ui:errors.zstdChecksum}} Die Prüfsumme am Ende ist die eigene Kontrolle des Formats, dass die Daten vollständig angekommen sind.
- {{ui:errors.invalidDeflate}}
- {{ui:errors.notGzip}} {{ui:errors.notZstd}} Das Format wurde von Hand gewählt, und die Daten beginnen anders.
- Ein zlib-Strom kann ein voreingestelltes Wörterbuch brauchen, das nicht Teil der Daten ist; das Tool nennt seine ID und kann nicht weitermachen.
- Ein Fehler in Base64 oder Hex nennt Zeile und Spalte des ersten falschen Zeichens.

### Warum wurde das Entpacken gestoppt? {#faq.bomb}

Kleine komprimierte Daten können zu einem riesigen Ergebnis auspacken. Das Tool stoppt bei {{facts.limits.MAX_OUTPUT}} Byte Ausgabe und sagt, wie viel Eingabe so viel Ausgabe ergab und in welchem Verhältnis, damit eine Seite nie den Speicher füllt. Aus demselben Grund lehnt es einen zstd-Frame ab, der ein großes Fenster verlangt: {{ui:errors.zstdWindow}}

### Warum erscheint das Ergebnis als Hex und nicht als Text? {#faq.hex}

Das Ergebnis erscheint nur als Text, wenn seine Bytes gültiges UTF-8 sind; sonst ist es Hex, und ein Hinweis sagt, ab welchem Byte es kein Text ist oder wo ein NUL-Byte steht. {{ui:options.view}} zeigt es trotzdem als Text, Hex oder Base64. Ist das Ergebnis selbst komprimierte Daten, sagt ein Hinweis das, und {{ui:buttons.decompressAgain}} öffnet es.

### Kann ich die Kompressionsstufe wählen? {#faq.level}

Bei zstd wählen Sie die {{ui:options.level}}, standardmäßig {{facts.defaults.zstdLevel}}; bei brotli die {{ui:options.quality}}, standardmäßig {{facts.defaults.brotliQuality}}. gzip, zlib und rohes deflate erzeugt die [CompressionStream](https://developer.mozilla.org/en-US/docs/Web/API/CompressionStream/CompressionStream) des Browsers, die keine Stufe kennt. Dieselbe Eingabe ergibt immer dieselben Bytes: Der gzip-Header enthält weder Namen noch Zeit, solange {{ui:options.keepName}} nicht eingeschaltet ist.

### Wie groß darf eine Eingabe sein? {#faq.limits}

Im Textfeld bis {{facts.limits.MAX_TEXT_INPUT}} Zeichen; darüber sagt das Tool {{ui:errors.textTooLarge max=MAX_TEXT_INPUT}} Eine Datei hat keine solche Grenze: Sie wird stückweise gelesen. Die Ausgabe stoppt bei {{facts.limits.MAX_OUTPUT}} Byte. Die brotli-Kompression ist die Ausnahme: {{ui:errors.brotliTooLarge}} Bis {{facts.limits.LIVE_INPUT}} Zeichen folgt das Ergebnis jeder Änderung; eine größere Eingabe wird verarbeitet, wenn Sie aufhören zu tippen.

### Werden meine Daten irgendwohin hochgeladen? {#faq.sent}

Nein. Das Tool entpackt und komprimiert im Browser-Tab, in Hintergrund-Workern; der Code für zstd und brotli ist Teil des Tools, und sein Code stellt keine Netzwerkanfrage, es funktioniert also auch offline. Mit Pro speichert der Verlauf in diesem Browser, was Sie entpackt oder komprimiert haben, das Format, die Optionen und die Größen, im Klartext: Ein Master-Passwort verschlüsselt sie nicht. Eine Eingabe über {{facts.limits.MAX_KEPT_INPUT}} Byte, der Name einer Datei und das Ergebnis werden nie gespeichert.

### Welchen Standards folgt es? {#faq.standards}

[RFC 1951](https://www.rfc-editor.org/rfc/rfc1951.html) (deflate), [RFC 1950](https://www.rfc-editor.org/rfc/rfc1950.html) (zlib), [RFC 1952](https://www.rfc-editor.org/rfc/rfc1952.html) (gzip), [RFC 8878](https://www.rfc-editor.org/rfc/rfc8878.html) (zstd) und [RFC 7932](https://www.rfc-editor.org/rfc/rfc7932.html) (brotli). Mehrere gzip-Mitglieder werden nacheinander entpackt, Bytes nach dem Ende der Daten werden mit einem Hinweis ignoriert.

## Verwandte Tools {#related}

{{facts.related}}

{{facts.checked}}
