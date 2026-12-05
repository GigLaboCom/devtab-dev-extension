---
title: Base64-Datei kodieren und dekodieren
description: 'Jede Datei in Base64 oder eine Data-URI umwandeln und Base64 zurück in eine Datei. Das Tool erkennt den Typ an den Bytes, die Datei verlässt Ihren Computer nie.'
draft: true
keywords: [base64 datei, datei in base64 umwandeln, base64 in datei umwandeln, data uri, base64 zu datei dekodieren, base64 pdf, datei zu base64]
params:
  keyphrases: [datei in base64, base64 in datei]
---

# Base64-Datei kodieren und dekodieren

{{facts.summary}}

{{media.demo}}

Base64 File kodiert eine Datei beliebiger Art als Base64 oder als Data-URI und macht aus Base64 wieder eine Datei, die
Sie speichern können. Es ist gedacht für ein Zertifikat, ein Archiv, ein PDF oder eine Schrift, die in JSON, YAML, eine
Umgebungsvariable oder ein Kubernetes-Secret gehören oder daraus stammen.

Es arbeitet im Browser-Tab, auch offline. Die Datei wird auf Ihrem Computer gelesen und nirgendwohin gesendet. Was
dekodiert wird, wird nie angezeigt, ausgeführt oder geladen: Es wird nur benannt und gespeichert.

## So funktioniert es {#how}

Im Modus {{ui:options.encode}} ziehen Sie eine Datei auf die Seite, fügen sie ein oder drücken {{ui:drop.choose}}. Das
Tool erkennt den Typ an den ersten Bytes; sagen die Bytes nichts, an der Dateiendung. Es zeigt den Typ, die Größe und die
Länge des Base64 sowie das Base64 in {{ui:panes.result}}. Ein Name, der nicht zu den Bytes passt, etwa ein PDF namens
photo.png, bekommt einen Hinweis.

Im Modus {{ui:options.decode}} fügen Sie Base64 in einem der beiden Alphabete ein, mit oder ohne Padding und
Zeilenumbrüche, eine Data-URI oder einen PEM-Block, oder öffnen eine Textdatei mit {{ui:buttons.openTextFile}}. Das Tool
nennt Typ und Größe der Bytes und schlägt einen {{ui:options.fileName}} mit der richtigen Endung vor;
{{ui:buttons.saveFile}} speichert sie. Bei Text zeigt {{ui:buttons.showText}} ihn in einem schreibgeschützten Feld.

Eine große Datei wird in Teilen in einem Hintergrund-Worker gelesen, die Seite reagiert also weiter. {{kit:copy.copy}}
nimmt ein Ergebnis bis {{facts.limits.COPY_MAX_CHARS}} Zeichen; ein längeres wird mit {{ui:buttons.save}} als Textdatei
gespeichert.

## Schritt für Schritt {#steps}

### Eine Datei kodieren {#tour.main}

1. Datei wählen: Das Tool erkennt den Typ an den Bytes und zeigt das Base64. {#step.main.file}
2. Wählen Sie {{ui:options.dataUri}} bei {{ui:options.output}}: Dem Base64 wird der Dateityp vorangestellt.
   {#step.main.dataUri}
3. {{kit:copy.copy}} kopiert das Ergebnis. {#step.main.copy}

### Base64 in eine Datei dekodieren {#tour.decode}

{{media.shot.decoded}}

1. {{ui:options.decode}} nimmt Base64 oder eine Data-URI. {#step.decode.mode}
2. Data-URI einfügen: Das Tool erkennt die Datei und übernimmt den Namen aus der URI. {#step.decode.paste}

## Einstellungen {#settings}

{{facts.settings}}

- {{ui:options.encode}} macht aus einer Datei Base64; {{ui:options.decode}} macht aus Base64 eine Datei. {#setting.mode}
- Nur Base64 oder eine Data-URI: `data:`, der Typ, `;base64,` und das Base64. Den Typ können Sie unter
  {{ui:options.type}} korrigieren. Eine Data-URI nutzt immer das Standard-Alphabet mit Padding und ohne Zeilenumbrüche,
  daher sind die anderen Optionen ausgeblendet. {#setting.form}
- {{ui:options.urlSafe}} schreibt `-` und `_` statt `+` und `/`, für Adressen und Dateinamen. Beim Wechsel wird
  {{ui:options.padding}} auf die übliche Wahl des Alphabets gesetzt. {#setting.alphabet}
- Hängt `=` an, sodass die Länge ein Vielfaches von 4 ist. {#setting.padding}
- Bricht das Base64 in Zeilen um: 64 Zeichen wie bei PEM oder 76 wie bei E-Mail. {#setting.lineLength}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Vom neuen Tab aus {#new-tab}

{{facts.newTab}}

## Fragen und Antworten {#faq}

### Wird meine Datei irgendwohin hochgeladen? {#faq.sent}

Nein. Die Datei wird im Browser-Tab gelesen, und der Code des Tools stellt keine Netzwerkanfrage, es funktioniert also
auch offline. Eine im Modus {{ui:options.decode}} eingefügte Adresse wird nicht abgerufen: {{ui:errors.address}} Mit Pro
speichert der Verlauf die Datei bis 1 MiB in diesem Browser, mit Typ, Größe und Optionen; Bytes unbekannten Typs, die ein
Schlüssel sein können, nur mit Master-Passwort. Einen privaten Schlüssel, den Dateinamen oder den Base64-Text speichert
er nie.

### Wie mache ich aus Base64 wieder ein PDF oder eine andere Datei? {#faq.to-file}

Fügen Sie im Modus {{ui:options.decode}} das Base64, eine Data-URI oder einen PEM-Block ein oder öffnen Sie eine
Textdatei mit {{ui:buttons.openTextFile}}. Das Tool erkennt den Typ an den Bytes, ein PDF zum Beispiel an seinem
`%PDF-`-Kopf, schlägt einen {{ui:options.fileName}} mit der richtigen Endung vor, und {{ui:buttons.saveFile}} speichert
die Datei. Der Parameter `name` oder `filename` einer Data-URI wird zum Dateinamen.

### Woher weiß es, um was für eine Datei es sich handelt? {#faq.type}

An den Bytes, nicht am Namen: Die ersten Bytes der meisten Formate sind eine feste Signatur. Archive wie DOCX, XLSX, EPUB
oder JAR unterscheidet es am ZIP-Verzeichnis darin; Zertifikate und Schlüssel an ihrer Struktur; SVG, HTML, XML, JSON und
reinen Text an ihrem Text. Nur wenn die Bytes nichts sagen, bestimmt die Dateiendung oder der Typ, den eine Data-URI
angibt, den Typ. Ein Name oder angegebener Typ, der nicht zu den Bytes passt, bekommt einen Hinweis: Ein PDF namens
photo.png ist ein PDF. Bytes ohne bekannten Typ sind {{ui:types.unknown}}.

### Ist es sicher, eine Datei zu dekodieren, die mir jemand geschickt hat? {#faq.safe}

Das Tool zeigt, führt oder lädt nie, was es dekodiert: Es benennt die Bytes und speichert sie als Download. Nur Text kann
mit {{ui:buttons.showText}} in einem schreibgeschützten Feld angezeigt werden. Der vorgeschlagene Name wird von allem
bereinigt, was das Speichern in einen anderen Ordner lenken oder sich in einem Namen verstecken könnte:
Pfadtrennzeichen, Steuer- und unsichtbare Zeichen, von Windows reservierte Namen. Die gespeicherte Datei zu öffnen, liegt
bei Ihnen.

### Was ist eine Data-URI? {#faq.data-uri}

Eine Datei, in eine Adresse geschrieben: `data:`, der Typ, `;base64,` und das Base64
([RFC 2397, Abschnitt 3](https://www.rfc-editor.org/rfc/rfc2397.html#section-3)). Wählen Sie {{ui:options.dataUri}} bei
{{ui:options.output}}, und der vom Tool erkannte Typ wird vorangestellt; Sie können ihn unter {{ui:options.type}}
korrigieren, wo ein Typ wie `type/subtype` aussehen muss. Eine Data-URI nutzt immer das Standard-Alphabet mit Padding und
ohne Zeilenumbrüche. Bei einem Bild zeigt {{tool:base64-image}} auch das Bild.

### Warum ist das Base64 größer als die Datei? {#faq.size}

Base64 schreibt je 3 Bytes als 4 Zeichen ([RFC 4648, Abschnitt 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)),
ist also etwa ein Drittel länger als die Datei, mit Zeilenumbrüchen oder dem Präfix der Data-URI noch mehr. Das Tool
zeigt beides: {{ui:facts.size}} und {{ui:facts.base64Length}}. Das 21-Byte-PDF in den Schritten oben wird zu 28 Zeichen.

### Was bedeuten die Fehlermeldungen? {#faq.messages}

Ein Fehler im Base64 nennt Zeile und Spalte des ersten falschen Zeichens.

- Ein ungültiges Zeichen, in Anführungszeichen genannt: Es steht in keinem der beiden Alphabete. Leerzeichen,
  Tabulatoren und Zeilenumbrüche werden übersprungen; ein unsichtbares Zeichen wird mit seinem Codepunkt genannt.
- {{ui:errors.misplacedPadding}}: Ein `=` steht vor dem Ende, oder die Länge samt `=` ist kein Vielfaches von vier.
- {{ui:errors.oneTooMany}}: Nach den Vierergruppen bleibt ein Zeichen übrig, es ging also beim Kopieren ein Zeichen
  verloren oder kam hinzu ([RFC 4648, Abschnitt 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)).
- {{ui:errors.noComma}}: Die Eingabe beginnt mit `data:`, aber nichts trennt den Typ von den Daten.
- {{ui:errors.pemBegin}}: Die BEGIN-Zeile eines PEM-Blocks ist fehlerhaft
  ([RFC 7468, Abschnitt 2](https://www.rfc-editor.org/rfc/rfc7468.html#section-2)).
- Dieser PEM-Text braucht seine END-Zeile mit der Bezeichnung: Der Block ist vor seiner END-Zeile abgeschnitten, oder die
  END-Zeile hat eine andere Bezeichnung.
- {{ui:errors.address}}

### Kann es ein PEM-Zertifikat oder einen Schlüssel dekodieren? {#faq.pem}

Ja. Aus einem PEM-Block nimmt das Tool das Base64 zwischen der BEGIN- und der END-Zeile
([RFC 7468, Abschnitt 2](https://www.rfc-editor.org/rfc/rfc7468.html#section-2)), benennt, was es ist, etwa
{{ui:types.x509}} oder {{ui:types.pkcs8}}, und speichert die Bytes; die Bezeichnung gibt den Dateinamen. Ein privater
Schlüssel wird nie im Verlauf gespeichert. {{tool:x509}} liest die Felder eines Zertifikats.

### Wie große Dateien verarbeitet es? {#faq.limits}

Bis zu {{facts.limits.MAX_FILE_BYTES}} Byte beim Kodieren und eine Textdatei mit Base64 bis zu
{{facts.limits.MAX_TEXT_BYTES}} Byte beim Dekodieren. Eine große Datei wird in Teilen in einem Hintergrund-Worker
gelesen, die Seite reagiert also weiter, und {{ui:buttons.cancel}} bricht ab. Eingefügtes Base64 bis
{{facts.limits.LIVE_CHARS}} Zeichen wird bei jeder Änderung dekodiert. Ein Ergebnis, das für die Zwischenablage zu lang
ist, wird mit {{ui:buttons.save}} als Textdatei gespeichert.

### Welchen Standards folgt es? {#faq.standards}

[RFC 4648](https://www.rfc-editor.org/rfc/rfc4648.html) für Base64 (Abschnitt 4) und base64url (Abschnitt 5),
[RFC 2397](https://www.rfc-editor.org/rfc/rfc2397.html) für Data-URIs und
[RFC 7468](https://www.rfc-editor.org/rfc/rfc7468.html) für PEM-Blöcke.

## Ähnliche Tools {#related}

{{facts.related}}

{{facts.checked}}
