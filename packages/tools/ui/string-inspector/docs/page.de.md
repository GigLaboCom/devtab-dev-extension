---
title: 'String-Inspektor: Bytes, unsichtbare Zeichen'
description: 'Zeichen, Codepunkte und UTF-8-Bytes eines Strings zählen und unsichtbare Zeichen, Richtungssteuerzeichen und Doppelgänger finden. Nichts verlässt den Computer.'
draft: true
keywords: [zeichen zähler, string länge, utf-8 bytes zählen, unsichtbare zeichen, zero width space, homoglyphen erkennen, unicode inspektor]
params:
  keyphrases: [string länge, unsichtbare zeichen finden]
---

# String-Inspektor: Zeichen, Bytes, unsichtbare Zeichen

{{facts.summary}}

{{media.demo}}

Der String-Inspektor sagt, wie lang ein Text in jedem Sinn ist, der für Programmierer zählt: Zeichen, wie ein Leser sie sieht, Unicode-Codepunkte, UTF-16-Code-Einheiten, UTF-8- und UTF-16-Bytes, Wörter und Zeilen. Er zeigt auch, was das Auge nicht sieht: Zero-Width-Spaces, Byte-Order-Marks, Steuerzeichen, die den Text umordnen, und Buchstaben anderer Schriften, die wie lateinische aussehen.

Er läuft im Browser-Tab und funktioniert offline: Der Text wird nie irgendwohin gesendet. Die Zählungen folgen den Unicode-Daten dieses Browsers, und das Tool sagt, welche Version das ist.

## So funktioniert es {#how}

Fügen Sie einen String in {{ui:panes.text}} ein oder tippen Sie ihn ein. {{ui:panes.summary}} gibt die Zählungen sofort an und sagt, ob der Text bereits in der Normalisierungsform NFC oder NFD vorliegt. Ist etwas im Text verdächtig, sagt eine Zeile unter der Zusammenfassung was: unsichtbare Zeichen, bidirektionale Steuerzeichen, Wörter, die Schriften mischen, Zeichen, die wie ASCII aussehen, einzelne Surrogate, Private-Use- oder nicht zugewiesene Codepunkte.

{{ui:panes.visible}} zeigt den Text mit jedem unsichtbaren Zeichen durch eine kleine Marke mit seinem Kurznamen ersetzt, etwa ZWSP oder RLO. Kein Richtungssteuerzeichen erreicht die Seite, ein verstecktes kann also nicht umordnen, was Sie lesen. Darunter hat {{ui:panes.characters}} eine Zeile pro Codepunkt: seine Nummer, Kategorie, Schrift, UTF-8- und UTF-16-Bytes und ein Escape für Code. Namen gibt es für druckbares ASCII und für die Zeichen, die das Tool markiert.

{{ui:panes.copySummary}} und {{ui:panes.copyTable}} kopieren die Zählungen und die Tabelle, die Tabelle als durch Tabulatoren getrennten Text.

Ein Text bis {{facts.limits.LIVE_INPUT}} UTF-16-Code-Einheiten wird bei jeder Änderung untersucht; ein längerer einen Moment nach der letzten Änderung, in einem Hintergrund-Worker, die Seite bleibt also bedienbar. Das Tool nimmt bis {{facts.limits.MAX_INPUT}} Code-Einheiten.

## Schritt für Schritt {#steps}

### Einen String zählen und finden, was darin versteckt ist {#tour.main}

1. Text einfügen: 10 Zeichen brauchen 19 Bytes in UTF-8. {#step.main.counts}
2. Ein unsichtbares Zeichen erhält eine Warnung und eine Marke im Text. {#step.main.invisible}
3. Die Tabelle zeigt jeden Codepunkt: Nummer, Schrift und Bytes. {#step.main.table}

### Richtungssteuerzeichen {#tour.bidi}

{{media.shot.bidi}}

1. Steuerzeichen, die den Text umordnen, wie bei Trojan Source, werden benannt. {#step.bidi.controls}

### Doppelgänger-Zeichen {#tour.lookalikes}

1. Typografische Anführungszeichen und Striche, die wie ASCII aussehen, werden aufgelistet. {#step.lookalikes.quotes}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Vom neuen Tab aus {#new-tab}

{{facts.newTab}}

## Fragen und Antworten {#faq}

### Warum weicht die Zeichenzahl von der Länge in JavaScript ab? {#faq.length}

Sie zählen Verschiedenes, und das Tool gibt jedes an. {{ui:summary.graphemes}} sind das, was ein Leser als ein Zeichen sieht ([UAX #29, Grapheme-Cluster](https://www.unicode.org/reports/tr29/#Grapheme_Cluster_Boundaries)). {{ui:summary.codePoints}} sind Unicode-Zeichen. {{ui:summary.utf16Units}} sind das, was [`String.length`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/length) in JavaScript liefert. Ein Daumen hoch 👍 ist 1 Zeichen, 1 Codepunkt und 2 UTF-16-Code-Einheiten. Mit Hautton 👍🏽 ist es noch 1 Zeichen, aber 2 Codepunkte und 4 Code-Einheiten. `é`, geschrieben als `e` und ein kombinierender Akzent, ist 1 Zeichen und 2 Codepunkte.

### Wie viele Bytes braucht ein String in UTF-8? {#faq.bytes}

{{ui:summary.utf8Bytes}} gibt es an. Ein Codepunkt braucht in UTF-8 1 bis 4 Bytes ([RFC 3629, Abschnitt 3](https://www.rfc-editor.org/rfc/rfc3629.html#section-3)): ASCII 1, Kyrillisch 2, Chinesisch 3 und ein Codepunkt über U+FFFF, wie die meisten Emoji, 4. So braucht `Привет мир`, 10 Zeichen, 19 Bytes. {{ui:summary.utf16Bytes}} sind immer das Doppelte der UTF-16-Code-Einheiten. Ein einzelnes Surrogat, die Hälfte eines UTF-16-Paares, ist kein gültiges Unicode: Das Tool warnt davor und zählt es in UTF-8 als U+FFFD, 3 Bytes, wie der Encoder des Browsers es schreibt.

### Wie finde ich einen Zero-Width-Space oder andere unsichtbare Zeichen? {#faq.invisible}

Fügen Sie den Text ein. Eine Warnung listet die unsichtbaren Zeichen mit ihren Kurznamen und ihrer Häufigkeit auf, und {{ui:panes.visible}} zeigt jedes an seiner Stelle als Marke: ZWSP für einen Zero-Width-Space, BOM für U+FEFF, NBSP für ein geschütztes Leerzeichen, TAB, CR, SHY für einen weichen Trennstrich. Markiert werden Steuerzeichen, andere Leerzeichen als das einfache, Formatzeichen, Joiner, Richtungssteuerzeichen, Füller, Variationsselektoren und Tag-Zeichen. Das einfache Leerzeichen und der Zeilenumbruch werden nie markiert. Ein Joiner oder Variationsselektor in einem Emoji gehört zum Emoji und wird nicht markiert. Das Tool ändert den Text nicht, und es gibt keine Schaltfläche, die sie entfernt: {{ui:panes.characters}} gibt für jedes Zeichen sein {{ui:table.escape}} an, etwa `​`, um in Ihrem Code danach zu suchen.

### Was ist das BOM-Zeichen am Anfang eines Textes? {#faq.bom}

U+FEFF, die Byte-Order-Mark. Manche Programme schreiben sie als Signatur an den Anfang einer UTF-8-Datei, etwa einer CSV ([RFC 3629, Abschnitt 6](https://www.rfc-editor.org/rfc/rfc3629.html#section-6)); ein Programm, das sie nicht erwartet, liest sie als Teil des ersten Wertes. Das Tool markiert sie als BOM, warnt davor als unsichtbares Zeichen und zählt sie als 1 Codepunkt und 3 UTF-8-Bytes.

### Was sind bidirektionale Steuerzeichen, und warum warnt das Tool davor? {#faq.bidi}

Es sind unsichtbare Zeichen, die die Reihenfolge ändern, in der Text angezeigt wird, etwa RLO, das Right-to-Left-Override, und die Isolates LRI, RLI, FSI und PDI ([UAX #9, Abschnitt 2](https://www.unicode.org/reports/tr9/#Directional_Formatting_Characters)). In Quellcode versteckt, können sie ihn anders lesen lassen, als er wirkt, wie beim Trojan-Source-Angriff. Das Tool nennt jedes, das es findet. Keines erreicht die Seite: {{ui:panes.visible}} zeigt an seiner Stelle eine Marke, ein verstecktes kann also nicht umordnen, was Sie lesen.

### Kann es Doppelgänger-Zeichen erkennen? {#faq.lookalikes}

Ja, zwei Arten. Zeichen, die wie ASCII aussehen, werden mit dem Zeichen aufgelistet, dem sie ähneln: typografische Anführungszeichen, Striche und das Minuszeichen sowie Vollbreitenformen wie `Ａ`. Ein Wort, das Buchstaben aus Lateinisch, Kyrillisch, Griechisch oder Armenisch mischt, etwa `pаypal` mit einem kyrillischen `а`, wird mit den Schriften zitiert, die es mischt. Ein Wort ganz in Kyrillisch oder Griechisch ist normaler Text und erhält keine Warnung. In {{ui:panes.characters}} zeigt die Spalte {{ui:table.script}}, zu welcher Schrift jeder Buchstabe gehört.

### Was bedeuten NFC und NFD? {#faq.normalization}

Es sind die Unicode-Normalisierungsformen ([UAX #15](https://www.unicode.org/reports/tr15/#Norm_Forms)). `é` kann ein Codepunkt sein, U+00E9 (NFC), oder `e` gefolgt von U+0301 (NFD): Beide sehen gleich aus, vergleichen sich aber als verschiedene Strings. Die Zeile {{ui:summary.normalization}} sagt, ob der Text schon NFC, NFD, {{ui:summary.nfcAndNfd}} oder {{ui:summary.neither}} ist. Eine Zeile unter der Zusammenfassung sagt, was NFC, NFD, NFKC und NFKD ändern würden, in Codepunkten und UTF-8-Bytes. NFKC und NFKD ersetzen auch Kompatibilitätszeichen, etwa ein Vollbreiten-`Ａ` durch `A`. Eine Folge von mehr als {{facts.limits.MAX_MARK_RUN}} kombinierenden Zeichen ist {{ui:summary.notChecked}}: Sie zu normalisieren würde das Tool sekundenlang aufhalten.

### Wie lang darf ein Text sein? {#faq.limits}

Bis {{facts.limits.MAX_INPUT}} UTF-16-Code-Einheiten; darüber sagt das Tool {{ui:panes.tooLarge max=MAX_INPUT}} Bis {{facts.limits.LIVE_INPUT}} Code-Einheiten werden bei jeder Änderung untersucht. Ein längerer Text wird einen Moment nach der letzten Änderung in einem Hintergrund-Worker untersucht, und {{ui:panes.counting}} erscheint währenddessen. Die Zählungen und die Warnungen gelten für den ganzen Text; {{ui:panes.visible}} zeigt die ersten {{facts.limits.MAX_VISIBLE}} Codepunkte und {{ui:panes.characters}} die ersten {{facts.limits.MAX_ROWS}}.

### Wird der eingefügte Text irgendwohin gesendet? {#faq.sent}

Nein. Das Tool zählt im Browser-Tab, sein Code stellt keine Netzwerkanfrage, und die Tabelle der Zeichennamen ist Teil des Tools, es funktioniert also auch offline. Mit Pro speichert der Verlauf den untersuchten Text in diesem Browser im Klartext: Ein Master-Passwort verschlüsselt ihn nicht. Die Verlaufsliste zeigt nur die Zählungen, nie den Text.

### Welchen Standards und welcher Unicode-Version folgt es? {#faq.standards}

Den Unicode-Daten dieses Browsers, und die Zusammenfassung sagt, welche Version das ist. Zeichen und Wörter folgen [UAX #29](https://www.unicode.org/reports/tr29/), die Normalisierung [UAX #15](https://www.unicode.org/reports/tr15/), Richtungssteuerzeichen [UAX #9](https://www.unicode.org/reports/tr9/), und die Spalte {{ui:table.category}} den General-Category-Werten von [UAX #44](https://www.unicode.org/reports/tr44/#General_Category_Values). Bytes werden so gezählt, wie [RFC 3629](https://www.rfc-editor.org/rfc/rfc3629.html#section-3) (UTF-8) und [RFC 2781](https://www.rfc-editor.org/rfc/rfc2781.html#section-2) (UTF-16) sie definieren. Ein Codepunkt, der Private-Use, in der Unicode-Version dieses Browsers nicht zugewiesen oder ein Noncharacter ist, erhält eine eigene Warnung.

## Verwandte Tools {#related}

{{facts.related}}

{{facts.checked}}
