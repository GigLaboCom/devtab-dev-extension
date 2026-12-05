---
title: YAML in JSON und JSON in YAML umwandeln
description: 'YAML in JSON und JSON in YAML im Browser-Tab umwandeln. Fehler nennen Zeile und Spalte, Anker werden aufgelöst, nichts verlässt Ihren Computer.'
draft: true
keywords: [yaml in json, json in yaml, yaml konverter, yaml validator, yaml parser, yaml umwandeln]
params:
  keyphrases: [yaml in json, json in yaml]
---

# YAML in JSON und JSON in YAML umwandeln

{{facts.summary}}

{{media.demo}}

Das Tool YAML und JSON wandelt YAML in JSON und JSON in YAML um, während Sie tippen. Es liest YAML 1.2 oder 1.1, löst Anker und Merge-Keys auf, macht aus mehreren YAML-Dokumenten ein JSON-Array und nennt Zeile und Spalte eines Fehlers.

Es läuft im Browser-Tab, in einem Hintergrund-Worker, und funktioniert offline: Der Text wird nie irgendwohin gesendet. Zahlen bleiben wie geschrieben, eine 20-stellige ID wird also nicht gerundet, und Schlüssel behalten ihre Reihenfolge.

## So funktioniert es {#how}

Wählen Sie oben die Richtung, fügen Sie dann etwas in das linke Feld ein oder tippen Sie, oder öffnen Sie eine .yaml-, .yml- oder .json-Datei mit {{ui:options.openFile}}. Das Ergebnis erscheint rechts, und die Zeile unter der Eingabe sagt, ob der Text gültig ist. Ein Fehler nennt Zeile und Spalte; klicken Sie darauf, um den Cursor dorthin zu setzen.

Eingaben bis {{facts.limits.LIVE_INPUT}} Zeichen werden beim Tippen umgewandelt. Eine größere wartet auf {{ui:options.run}} (Strg+Eingabe), und {{ui:options.cancel}} bricht ab. Das Tool nimmt bis {{facts.limits.MAX_INPUT}} Zeichen.

JSON kennt keine Kommentare, Anker, Tags oder YAML-Stile. Hinweise unter dem Ergebnis sagen, was nicht übernommen wurde, dass Aliase aufgelöst wurden, wie viele Dokumente zu einem Array wurden und welche Zahlen ein JavaScript-double nicht exakt halten kann.

Von JSON zu YAML wird ein String, den ein YAML-1.1-Parser als etwas anderes läse, etwa „yes“ oder „on“, in Anführungszeichen geschrieben, damit ältere Parser ihn als denselben String zurücklesen.

{{ui:options.swap}} setzt das Ergebnis in die Eingabe und kehrt die Richtung um. {{kit:copy.copy}} und {{ui:options.save}} nehmen das Ergebnis.

## Schritt für Schritt {#steps}

### Umwandeln, minimieren, tauschen {#tour.main}

1. YAML einfügen: Es wird beim Tippen zu JSON. {#step.main.paste}
2. In {{ui:options.indent}} {{ui:options.minified}} wählen: JSON in einer Zeile. {#step.main.minify}
3. {{ui:options.swap}} macht das Ergebnis wieder zu YAML. {#step.main.swap}

### Anker und Merge-Keys {#tour.anchors}

1. Jeder Alias wird aufgelöst und jeder Merge-Key angewendet; die eigenen Schlüssel des Dienstes gewinnen. {#step.anchors.merge}

### Ein Fehler {#tour.error}

{{media.shot.error}}

1. Ein Schlüssel außer der Reihe: Das Tool nennt Zeile und Spalte. {#step.error.indent}

## Einstellungen {#settings}

{{facts.settings}}

- In welche Richtung der Text umgewandelt wird. {{ui:options.swap}} kehrt sie um und nimmt das Ergebnis mit. {#setting.direction}
- Wie YAML gelesen wird. YAML 1.1 liest yes, no, on und off als Booleans und 010 als Oktalzahl, wie ältere Parser es tun. Eine %YAML-Direktive im Dokument gewinnt über diese Einstellung. {#setting.version}
- Die Einrückung des JSON in Leerzeichen, ein Tabulator oder {{ui:options.minified}}: eine Zeile ohne Leerzeichen. {#setting.jsonIndent}
- Die Einrückung des YAML in Leerzeichen, von JSON zu YAML. {#setting.yamlIndent}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Vom neuen Tab aus {#new-tab}

{{facts.newTab}}

## Fragen und Antworten {#faq}

### Warum ist mein YAML ungültig? {#faq.invalid}

Das Tool nennt Zeile und Spalte des ersten Fehlers und wie viele weitere es gibt; klicken Sie auf den Fehler, um den Cursor dorthin zu setzen. Die Meldung ist die des YAML-Parsers selbst, auf Englisch. Die üblichen Ursachen:

- Ein Tabulator als Einrückung: YAML rückt nur mit Leerzeichen ein ([YAML 1.2.2, Abschnitt 6.1](https://yaml.org/spec/1.2.2/#61-indentation-spaces)).
- Schlüssel einer Map, die nicht in derselben Spalte beginnen.
- Ein Wert mit `: ` darin, wie in `a: b: c`: Setzen Sie einen solchen Wert in Anführungszeichen.
- Ein Anführungszeichen oder ein `[`, das nie geschlossen wird.
- Derselbe Schlüssel zweimal in einer Map: Schlüssel müssen eindeutig sein ([YAML 1.2.2, Abschnitt 3.2.1.3](https://yaml.org/spec/1.2.2/#3213-node-comparison)).

### Was bedeuten die eigenen Fehler des Tools? {#faq.errors}

Manches gültige YAML hat keine JSON-Form, und das Tool hält an, statt die Daten zu verändern:

- `.inf` und `.nan`: JSON-Zahlen sind endlich ([RFC 8259, Abschnitt 6](https://www.rfc-editor.org/rfc/rfc8259.html#section-6)).
- {{ui:errors.complexKey}}
- Zwei Schlüssel, die sich in YAML unterscheiden, in JSON aber derselbe Text sind, etwa `1` und `"1"`.
- Ein Alias ohne Anker davor oder einer, der in den Knoten zeigt, der ihn enthält: JSON kennt keine Zyklen.
- {{ui:errors.mergeNeedsMaps}}
- Ein Wert, der nicht zu seinem Tag passt, etwa `!!int "abc"`.
- Aliase, die zu zu vielen Knoten aufgelöst werden: Das Tool hält es für eine Alias-Bombe und hält an.

Von JSON zu YAML wird das JSON strikt gelesen: {{logic:trailing comma}} oder {{logic:comments are not allowed in JSON}} halten es an, und ein Schlüssel, der sich wiederholt, wird abgelehnt, weil YAML eindeutige Schlüssel verlangt.

### Warum wird yes zu true oder 010 zu 8? {#faq.booleans}

Das hängt von {{ui:options.version}} ab. YAML 1.2, der Standard, liest nur `true` und `false` als Booleans ([YAML 1.2.2, Abschnitt 10.3.2](https://yaml.org/spec/1.2.2/#1032-tag-resolution)): `yes`, `no`, `on`, `off` und `y` bleiben Strings, `010` ist die Zahl 10 und `0o10` ist 8. YAML 1.1, dem viele ältere Parser folgen, liest `yes`, `no`, `on`, `off` und `y` als Booleans ([YAML 1.1 booleans](https://yaml.org/type/bool.html)), sodass der Ländercode `NO` zu `false` wird; dort ist `010` die Oktalzahl 8, `0b101` ist 5 und `1:20` ist 80. Eine `%YAML`-Direktive im Dokument gewinnt über die Einstellung. Schlüssel bleiben in beiden Versionen wie geschrieben, und ein Wert in Anführungszeichen ist immer ein String. Von JSON zu YAML wird ein String wie `"yes"`, `"on"`, `"010"` oder `"2024-01-15"` in Anführungszeichen geschrieben, damit YAML-1.1- und -1.2-Parser ihn als denselben String zurücklesen.

### Ändert es meine Zahlen, Daten oder die Reihenfolge der Schlüssel? {#faq.numbers}

Nein. Zahlen werden wie geschrieben übernommen: `12345678901234567890` wird nicht gerundet, `1.50` bleibt `1.50` und `1e400` bleibt, wie es ist. Lässt sich eine Zahl nicht exakt als double halten, sagt ein Hinweis, dass `JSON.parse` in JavaScript sie verändern würde. Eine Zahl in einer Form, die JSON nicht kennt, wird Ziffer für Ziffer umgeschrieben: `0x1F` wird zu `31` und `.5` zu `0.5`. Schlüssel behalten ihre Reihenfolge, auch solche, die wie Zahlen aussehen. Daten wie `2024-01-15` bleiben in beiden YAML-Versionen Strings.

### Wie werden mehrzeilige Strings umgewandelt? {#faq.multiline}

So, wie die YAML-Blockstile es sagen ([YAML 1.2.2, Abschnitt 8.1](https://yaml.org/spec/1.2.2/#81-block-scalar-styles)): `|` behält jeden Zeilenumbruch, der JSON-String hat also `\n` zwischen den Zeilen; `>` faltet die Zeilen zu einer, durch Leerzeichen verbunden; `|-` entfernt den Zeilenumbruch am Ende. Von JSON zu YAML wird ein mehrzeiliger String als `|`-Block geschrieben, und eine lange Zeile wird nie umgebrochen.

### Wie werden Anker, Aliase und Merge-Keys umgewandelt? {#faq.anchors}

JSON kennt keine Referenzen, daher wird jeder Alias `*name` zu einer Kopie des Knotens, den sein Anker `&name` markiert ([YAML 1.2.2, Abschnitt 3.2.2.2](https://yaml.org/spec/1.2.2/#3222-anchors-and-aliases)), und jeder Merge-Key `<<` ([merge key](https://yaml.org/type/merge.html)) wird in beiden YAML-Versionen angewendet: Die eigenen Schlüssel der Map gewinnen über die zusammengeführten, und in `<<: [*a, *b]` gewinnt die frühere Map. Ein Hinweis sagt {{ui:notes.aliasesExpanded}}

### Was geht verloren, wenn YAML zu JSON wird? {#faq.lost}

{{ui:notes.lostInJson}} Ein Tag von YAML selbst, etwa `!!str` oder `!!int`, wird angewendet. Ein eigenes Tag, etwa `!Ref` oder `!Sub` in einer CloudFormation-Vorlage, entfällt, und sein Wert bleibt als einfaches YAML; ein Hinweis nennt das erste mit Zeile und Spalte. `!!binary` bleibt sein Base64-Text. Mehrere durch `---` getrennte Dokumente werden zu einem JSON-Array mit einem Eintrag pro Dokument, und ein leeres Dokument ist `null`. Ein Text nur mit Kommentaren ergibt {{ui:messages.noDocument}}

### Ist JSON gültiges YAML? {#faq.json}

Ja für YAML 1.2, das zu einer strikten Obermenge von JSON gemacht wurde ([YAML 1.2.2, Abschnitt 1.2](https://yaml.org/spec/1.2.2/#12-yaml-history)): In YAML → JSON eingefügtes JSON wird unverändert umgewandelt. In der anderen Richtung wird aus JSON geschriebenes YAML von YAML-1.2- und YAML-1.1-Parsern als dieselben Daten zurückgelesen.

### Wie groß darf eine Datei sein? {#faq.limits}

Bis {{facts.limits.MAX_INPUT}} Zeichen oder eine Datei mit so vielen Byte; darüber sagt das Tool {{ui:messages.tooLarge max=MAX_INPUT}} Eine größere Datei: {{ui:messages.fileTooLarge max=MAX_INPUT}} Bis {{facts.limits.LIVE_INPUT}} Zeichen werden beim Tippen umgewandelt. Eine größere Eingabe sagt {{ui:messages.large}}, und {{ui:options.cancel}} bricht eine laufende Umwandlung ab. Eine Verschachtelung tiefer als {{facts.limits.MAX_DEPTH}} Ebenen hält sie an. Ein zu großes Ergebnis wird durch seine Größe und seine Zeilen zusammengefasst; {{kit:copy.copy}} und {{ui:options.save}} nehmen trotzdem alles.

### Wird das eingefügte YAML irgendwohin gesendet? {#faq.sent}

Nein. Die Umwandlung läuft in einem Hintergrund-Worker im Browser-Tab, ihr Code stellt keine Netzwerkanfrage, und sie funktioniert offline. Eine geöffnete Datei wird im Tab gelesen und muss UTF-8 sein: {{ui:messages.notUtf8}} Mit Pro speichert der Verlauf in diesem Browser, was Sie umwandeln, im Klartext: Ein Master-Passwort verschlüsselt ihn nicht, Geheimnisse in einer Konfigurationsdatei werden also wie geschrieben gespeichert.

## Verwandte Tools {#related}

{{facts.related}}

{{facts.checked}}
