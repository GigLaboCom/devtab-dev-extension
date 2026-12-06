---
title: JSON in CSV und CSV in JSON umwandeln
description: 'Ein JSON-Array in CSV für Excel oder Google Sheets umwandeln und CSV zurück in JSON. Zahlen bleiben wie geschrieben, die Tabelle verlässt nie Ihren Computer.'
draft: true
keywords: [json in csv, csv in json, json zu csv umwandeln, json in excel, csv in json konverter, tsv in json]
params:
  keyphrases: [json in csv, csv in json]
---

# JSON in CSV und CSV in JSON

{{facts.summary}}

{{media.demo}}

Das Tool JSON und CSV macht aus einem JSON-Array eine Tabelle, die eine Tabellenkalkulation öffnet, und aus einer CSV-Datei wieder JSON. Es läuft im Browser-Tab und funktioniert offline: Die Daten werden nie irgendwohin gesendet.

Zahlen behalten die Ziffern, mit denen sie geschrieben wurden, eine 20-stellige ID wird also nicht gerundet. Spalten folgen der Reihenfolge, in der die Schlüssel zum ersten Mal auftreten, und ein verschachteltes Objekt wird zu Spalten mit Punkten im Namen, etwa `address.city`.

## So funktioniert es {#how}

Wählen Sie {{ui:history.kinds.to-csv}} oder {{ui:history.kinds.to-json}} und fügen Sie dann den Text ein oder öffnen Sie eine Datei mit {{ui:options.openFile}}. Eine `.json`-Datei schaltet auf {{ui:history.kinds.to-csv}}, eine `.csv`- oder `.tsv`-Datei auf {{ui:history.kinds.to-json}}. Das Ergebnis erscheint sofort. Unter der Eingabe sagt das Tool, ob die Eingabe gültig ist, oder nennt Zeile und Spalte des ersten Fehlers. Hinweise unter dem Ergebnis nennen die Größe der Tabelle und sagen, was CSV nicht behalten kann.

{{ui:options.swap}} setzt das Ergebnis in die Eingabe und kehrt die Richtung um, mit demselben Trennzeichen. Eingaben bis {{facts.limits.LIVE_INPUT}} Zeichen werden bei jeder Änderung umgewandelt; eine größere wartet auf {{ui:options.run}} und wird in einem Hintergrund-Worker umgewandelt. Das Tool nimmt bis {{facts.limits.MAX_INPUT}} Zeichen.

## Schritt für Schritt {#steps}

### Von JSON zu CSV und zurück {#tour.main}

1. JSON-Array einfügen: Jeder Schlüssel wird eine Spalte. {#step.main.paste}
2. {{ui:delimiters.semicolon}} wählen für Tabellen, die Dezimalkommas lesen. {#step.main.delimiter}
3. {{ui:options.swap}} macht aus dem CSV wieder JSON. {#step.main.swap}
4. {{ui:options.nest}} baut das Objekt wieder auf. {#step.main.nest}

### Eine CSV-Datei aus einer Tabelle öffnen {#tour.file}

1. CSV-Datei öffnen: Trennzeichen gefunden, die PLZ behält ihre Null. {#step.file.open}
2. Ohne {{ui:options.detectTypes}} bleibt jeder Wert ein String. {#step.file.types}

## Einstellungen {#settings}

{{facts.settings}}

- In welche Richtung das Tool umwandelt. Das Öffnen einer Datei wählt sie nur für diesen Besuch. {#setting.direction}
- In {{ui:history.kinds.to-csv}} werden die Spaltennamen als erste Zeile geschrieben. In {{ui:history.kinds.to-json}} wird die erste Zeile als Namen gelesen; ohne sie wird jede Zeile ein Array. {#setting.header}
- Das Zeichen zwischen den Feldern des CSV, das das Tool schreibt. {#setting.csvDelimiter}
- Macht aus einem verschachtelten Objekt Spalten mit Punkten im Namen. Aus, wird das Objekt als JSON-Text in eine Zelle geschrieben. {#setting.csvFlatten}
- Was jede Zeile des CSV beendet. CRLF verlangt der CSV-Standard (RFC 4180). {#setting.csvNewline}
- Setzt jedes Feld in Anführungszeichen, nicht nur die, die es brauchen. {#setting.csvQuoteAll}
- Eine Zelle, die mit = + - @ oder einem Tabulator beginnt, erhält ein ' davor, damit eine Tabellenkalkulation sie als Text zeigt und nicht als Formel ausführt. {#setting.csvProtectFormulas}
- Fügt am Anfang der gespeicherten Datei eine Byte-Order-Mark hinzu, damit Excel sie als UTF-8 liest. {{kit:copy.copy}} bleibt unverändert. {#setting.csvBom}
- Das Trennzeichen des CSV, das das Tool liest. {{ui:delimiters.auto}} findet es am Text und sagt, welches es gewählt hat. {#setting.jsonDelimiter}
- Schreibt Zahlen und true oder false als JSON-Werte. Eine Zahl mit führender Null, etwa 01234, bleibt ein String. {#setting.jsonDetectTypes}
- Was eine leere Zelle wird: null, ein leerer String oder gar kein Schlüssel. {#setting.jsonEmpty}
- Macht aus einer Spalte wie `address.city` ein verschachteltes Objekt. {#setting.jsonNest}
- Wie das JSON-Ergebnis eingerückt wird, oder eine Zeile ohne Leerzeichen. {#setting.jsonIndent}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Vom neuen Tab aus {#new-tab}

{{facts.newTab}}

## Fragen und Antworten {#faq}

### Welches JSON lässt sich in CSV umwandeln? {#faq.shapes}

- Ein Array von Objekten: Jedes Objekt ist eine Zeile, und die Spalten sind alle ihre Schlüssel, in der Reihenfolge, in der jeder Schlüssel zum ersten Mal auftritt. Ein Schlüssel, den eine Zeile nicht hat, ist eine leere Zelle.
- Ein Objekt: eine Zeile.
- Ein Array von Arrays: Jedes Array ist eine Zeile, wie es ist, und Zeilen dürfen verschieden lang sein.
- Ein Array einfacher Werte: eine Spalte namens `value`.

Anderes JSON, etwa eine Zahl auf oberster Ebene, sagt {{ui:reasons.rootShape}}. Die Einträge des Arrays müssen alle von einer Art sein; weicht einer ab, nennt das Tool die Art des ersten Eintrags und dieses, mit Zeile und Spalte. Ein leeres Array sagt {{ui:notes.emptyArray}}

### Wie werden verschachtelte Objekte und Arrays umgewandelt? {#faq.nested}

Bei eingeschaltetem {{ui:options.flatten}} wird ein verschachteltes Objekt zu Spalten mit Punkten im Namen, auf jeder Ebene: `address.city`, `address.geo.lat`. Ein Array kommt als kompakter JSON-Text in eine Zelle, etwa `["a","b"]`, ebenso ein leeres Objekt `{}`. Bei ausgeschaltetem {{ui:options.flatten}} ist auch ein verschachteltes Objekt JSON-Text in einer Zelle. Eine Zeile, die sowohl einen Schlüssel mit Punkt wie `"a.b"` als auch ein verschachteltes Objekt hat, das dieselbe Spalte ergibt, ist ein Fehler, weil eine Zeile nicht zwei Werte für eine Spalte haben kann.

Auf dem Rückweg macht {{ui:options.nest}} aus den Spalten mit Punkten wieder verschachtelte Objekte. Der JSON-Text eines Arrays wird als String zurückgelesen.

### Was bedeuten die Fehlermeldungen? {#faq.messages}

Jeder Fehler nennt Zeile und Spalte; klicken Sie darauf, um den Cursor dorthin zu setzen.

- {{ui:reasons.unclosedQuote}}: Ein Feld, das mit `"` beginnt, hat kein schließendes Anführungszeichen, der Rest der Datei wäre also ein Feld. Die genannte Stelle ist das öffnende Anführungszeichen.
- {{ui:reasons.textAfterQuote}}: In CSV wird ein Anführungszeichen in einem Feld in Anführungszeichen doppelt geschrieben ([RFC 4180, Abschnitt 2](https://www.rfc-editor.org/rfc/rfc4180.html#section-2), Regel 7).
- Eine Zeile mit mehr Feldern als die Kopfzeile ist ein Fehler am Anfang dieser Zeile. Eine Zeile mit weniger Feldern nicht: Ihre fehlenden Zellen sind leer, und ein Hinweis zählt solche Zeilen.
- Ein Schlüssel, der sich in einem Objekt des JSON wiederholt: Eine Zeile kann nicht zwei Werte für eine Spalte haben ([RFC 8259, Abschnitt 4](https://www.rfc-editor.org/rfc/rfc8259.html#section-4)).
- Bei eingeschaltetem {{ui:options.nest}} eine Spalte wie `a` neben `a.b`: `a` wäre Wert und Objekt zugleich.
- Ungültiges JSON erhält dieselben Meldungen wie {{tool:json}}.

### Wie wählt es das Trennzeichen? {#faq.delimiter}

Das CSV, das es schreibt, nutzt {{ui:options.delimiter}}: standardmäßig {{facts.defaults.csvDelimiter}} oder {{ui:delimiters.semicolon}}, {{ui:delimiters.tab}} oder {{ui:delimiters.pipe}}. Ein Feld kommt in Anführungszeichen, wenn es dieses Trennzeichen, ein Anführungszeichen oder einen Zeilenumbruch enthält; mit {{ui:delimiters.semicolon}} braucht ein Dezimalkomma wie `1,5` also keine Anführungszeichen.

Beim Lesen von CSV mit {{ui:delimiters.auto}} liest das Tool die ersten Datensätze mit jedem der vier. Ein Trennzeichen passt, wenn jeder dieser Datensätze gleich viele Felder hat, mindestens zwei; das mit den meisten Feldern gewinnt. Ein Hinweis nennt das gewählte Trennzeichen. Passt keines, sagt es {{ui:notes.fallback}} Eine `.tsv`-Datei wird mit {{ui:delimiters.tab}} gelesen.

### Warum bleibt eine Zahl im JSON ein String? {#faq.types}

Bei eingeschaltetem {{ui:options.detectTypes}} wird eine Zelle nur dann eine JSON-Zahl, wenn sie wie eine JSON-Zahl geschrieben ist ([RFC 8259, Abschnitt 6](https://www.rfc-editor.org/rfc/rfc8259.html#section-6)). `007` und eine PLZ wie `01234` behalten also ihre führende Null als Strings, ebenso `+1`, `1,5`, `.5`, `1 000` und Datumsangaben. `true` und `false`, auch als `True`, `TRUE`, `False` und `FALSE`, werden zu JSON-true und -false; der Text `null` bleibt ein String. Eine Zahl wird mit ihren Ziffern wie geschrieben übernommen, eine 20-stellige ID wird also nicht gerundet. Bei ausgeschaltetem {{ui:options.detectTypes}} ist jede Zelle ein String.

### Ergibt CSV und zurück dasselbe JSON? {#faq.roundtrip}

Nicht immer, und das Tool sagt, was sich unterscheidet: Ein Hinweis unter dem CSV listet, was CSV nicht behält.

- `null`, ein leerer String und ein fehlender Schlüssel werden alle zu einer leeren Zelle. Auf dem Rückweg entscheidet {{ui:options.emptyCells}}, was eine leere Zelle wird: {{ui:empties.null}}, {{ui:empties.string}} oder {{ui:empties.omit}}.
- Ein String, der wie eine Zahl oder true oder false aussieht, etwa `"42"`, wird als solche zurückgelesen.
- Ein Array oder ein Objekt bei ausgeschaltetem {{ui:options.flatten}} wird als String mit JSON-Text zurückgelesen.
- Die Verschachtelung kommt nur mit {{ui:options.nest}} zurück.
- Ein leerer Schlüssel wird zu einer Spalte ohne Namen, zurückgelesen als `column_N`.

### Was macht {{ui:options.bom}}? {#faq.bom}

Es setzt eine Byte-Order-Mark, U+FEFF, an den Anfang der Datei, die {{ui:options.save}} schreibt und die den Text als UTF-8 kennzeichnet ([RFC 3629, Abschnitt 6](https://www.rfc-editor.org/rfc/rfc3629.html#section-6)). {{kit:copy.copy}} kopiert den Text ohne sie. Beim Öffnen einer Datei liest das Tool nur UTF-8; eine Datei in einer anderen Kodierung sagt {{ui:status.notUtf8}} Eine Byte-Order-Mark am Anfang eines CSV oder JSON wird übersprungen.

### Wie groß darf eine Datei sein? {#faq.limits}

Bis {{facts.limits.MAX_INPUT}} Zeichen; darüber {{ui:status.tooLarge max=MAX_INPUT}} Eine Datei mit mehr Byte wird nicht gelesen: {{ui:status.fileTooLarge max=MAX_INPUT}} Eingaben bis {{facts.limits.LIVE_INPUT}} Zeichen werden bei jeder Änderung umgewandelt. Eine größere sagt {{ui:status.large}} und wird in einem Hintergrund-Worker umgewandelt. JSON, das tiefer als {{facts.limits.MAX_DEPTH}} Ebenen verschachtelt ist, wird abgelehnt, ebenso ein Spaltenname mit Punkten über so viele Ebenen bei eingeschaltetem {{ui:options.nest}}.

### Werden meine Daten irgendwohin gesendet? {#faq.sent}

Nein. Das Tool wandelt im Browser-Tab um, und sein Code stellt keine Netzwerkanfrage, es funktioniert also auch offline. Mit Pro speichert der Verlauf Tabellen bis {{facts.limits.LIVE_INPUT}} Zeichen in diesem Browser im Klartext: Ein Master-Passwort verschlüsselt sie nicht. Eine größere Tabelle wird gar nicht gespeichert, nicht einmal ihre Optionen.

### Welchen Standards folgt es? {#faq.standards}

[RFC 4180](https://www.rfc-editor.org/rfc/rfc4180.html) für CSV: Ein Feld mit dem Trennzeichen, einem Anführungszeichen oder einem Zeilenumbruch kommt in Anführungszeichen, ein Anführungszeichen darin wird verdoppelt, und Zeilen enden mit {{facts.defaults.csvNewline}}, sofern Sie in {{ui:options.lineBreaks}} nicht LF wählen. Beim Lesen nimmt es auch Zeilen, die mit LF oder CR allein enden, überspringt leere Zeilen und behält Leerzeichen um einen Wert als dessen Teil. [RFC 8259](https://www.rfc-editor.org/rfc/rfc8259.html) für JSON.

## Verwandte Tools {#related}

{{facts.related}}

{{facts.checked}}
