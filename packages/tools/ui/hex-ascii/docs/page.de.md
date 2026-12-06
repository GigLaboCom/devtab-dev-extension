---
title: Hex in Text und Text in Hex umwandeln
description: 'Text in Hex-Bytes und Hex zurück in Text umwandeln, in UTF-8, UTF-16 oder ISO-8859-1. Auch als C-Array oder Dump, mit Bytezahl. Nichts wird gesendet.'
draft: true
keywords: [hex in text, text in hex, hex zu ascii, ascii zu hex, hex decoder, hex to text, utf-8 zu hex, hexdump]
params:
  keyphrases: [hex in text, text in hex]
---

# Hex in Text und Text in Hex umwandeln

{{facts.summary}}

{{media.demo}}

Das Werkzeug Hex und Text zeigt die Bytes eines Textes in Hex und liest Hex wieder als Text. Es zählt die Bytes, sagt,
wo die Bytes in der gewählten Kodierung nicht gültig sind, und zeigt Steuerzeichen als Symbole.

Es läuft im Browser-Tab, auch ohne Netz: Nichts, was Sie einfügen, wird irgendwohin gesendet.

## So funktioniert es {#how}

Im Modus „{{ui:options.toHex}}“ wird der Text in der gewählten {{ui:options.encoding}} in Bytes umgewandelt und im
gewählten {{ui:options.format}} als Hex geschrieben. Der Text wird unverändert übernommen, ohne Kürzen von Leerraum;
ein Zeilenumbruch ist das Byte `0a`.

Im Modus „{{ui:options.toText}}“ liest das Werkzeug Hex in vielen Formen: `48656c6c6f`, `48 65 6c`, `0x48, 0x65`,
`\x48\x65`, ein C-Array mit seinen Klammern. Leerzeichen, Kommas und Zeilenumbrüche trennen Bytes. Ein Fehler nennt
Zeile und Spalte. Bytes, die in der Kodierung nicht gültig sind, erscheinen als U+FFFD, und ein Hinweis nennt das
erste.

„{{ui:options.swap}}“ setzt das Ergebnis in die Eingabe und kehrt die Richtung um. Das Ergebnis folgt jeder Änderung bis
zu {{facts.limits.LIVE_INPUT}} Zeichen; eine größere Eingabe wird nach einer kurzen Pause umgewandelt.

## Schritt für Schritt {#steps}

### Text in Hex und zurück {#tour.main}

1. Text eingeben: Seine Bytes erscheinen als Hex, mit ihrer Anzahl. {#step.main.text}
2. {{ui:options.format}}: Bytes mit Leerzeichen, Doppelpunkten, als C-Array oder Dump. {#step.main.format}
3. „{{ui:options.swap}}“ liest das Hex wieder als Text. {#step.main.swap}
4. Ergebnis kopieren. {#step.main.copy}

### Bytes aus einer anderen Kodierung {#tour.encoding}

{{media.shot.not-utf8}}

1. „{{ui:options.toText}}“ liest Hex-Bytes. {#step.encoding.direction}
2. Ein Nicht-UTF-8-Byte wird zu U+FFFD; ein Hinweis nennt die Stelle. {#step.encoding.bytes}
3. In ISO-8859-1 ist jedes Byte ein Zeichen. {#step.encoding.latin1}

## Einstellungen {#settings}

{{facts.settings}}

- Ob das Werkzeug Text in Hex oder Hex in Text umwandelt. „{{ui:options.swap}}“ ändert es ebenfalls. {#setting.mode}
- Wie Text zu Bytes wird und zurück. Eine Kodierung gilt für beide Richtungen. {#setting.encoding}
- Wie „{{ui:options.toHex}}“ die Bytes schreibt: zusammen, mit Leerzeichen, mit Doppelpunkten oder Kommas, als C-Array,
  als `\x`-Escape-Sequenzen oder als Dump mit Offsets und Text. {#setting.format}
- Schreibt die Hex-Ziffern in Großbuchstaben. {#setting.uppercase}
- Bricht das Hex in Zeilen mit so vielen Bytes um. Wird von {{ui:formats.dump}} nicht verwendet, das immer 16 hat.
  {#setting.bytesPerLine}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Vom neuen Tab aus {#new-tab}

{{facts.newTab}}

## Fragen und Antworten {#faq}

### Warum zeigt der Text � statt mancher Zeichen? {#faq.replacement}

Die Bytes sind in der gewählten {{ui:options.encoding}} kein gültiger Text. Jede ungültige Folge erscheint als U+FFFD,
das Ersatzzeichen, und ein Hinweis nennt das Byte, an dem das Problem beginnt. In UTF-8 kann es Text in einer anderen
Kodierung sein, etwa `e9` für é in ISO-8859-1, oder ein mittendrin abgeschnittenes Zeichen
([RFC 3629, Abschnitt 3](https://www.rfc-editor.org/rfc/rfc3629.html#section-3)). In UTF-16 ist es ein einzelnes
Surrogat oder ein ungerades letztes Byte ([RFC 2781, Abschnitt 2](https://www.rfc-editor.org/rfc/rfc2781.html#section-2)).
Wählen Sie ISO-8859-1, um jedes Byte als ein Zeichen zu sehen.

### Welche Hex-Formen kann es lesen? {#faq.input}

Ziffern zusammen (`48656c6c6f`) oder in Gruppen, mit `0x` vor jedem Byte oder vor einer ganzen Folge, `\x`-Escape-Sequenzen
und ein C-Array mit seinen Klammern. Leerzeichen, Zeilenumbrüche, Kommas, Doppelpunkte, Semikolons, Bindestriche und
Klammern trennen Bytes, und die Formen lassen sich mischen; Groß- und Kleinschreibung werden beide gelesen. Die Ausgabe
von `xxd` oder `hexdump -C` gehört nicht dazu: {{ui:errors.dump}}

### Was bedeuten die Fehlermeldungen? {#faq.errors}

Jeder Fehler nennt Zeile und Spalte.

- Ein Zeichen ist keine Hex-Ziffer: ein Tippfehler oder ein Buchstabe nach `f`. Ein Zeichen, das niemand sieht, wird mit
  seinem Codepunkt genannt, etwa U+200B.
- Eine ungerade Zahl von Hex-Ziffern: Einer Gruppe fehlt das halbe Byte, und der Fehler zitiert die Gruppe.
- {{ui:errors.prefixEmpty}}, {{ui:errors.escapeEmpty}}: ein Präfix, auf das nichts folgt.
- Bei „{{ui:options.toHex}}“ liegt ein Zeichen nicht in ISO-8859-1: Diese Kodierung hat nur die ersten 256 Codepunkte.
  Wählen Sie dafür UTF-8 oder UTF-16.

### Was ist der Unterschied zwischen Hex und Text? {#faq.bytes}

Text besteht aus Zeichen; eine Datei oder Nachricht enthält Bytes, und Hex schreibt jedes Byte als zwei Ziffern von `00`
bis `ff`. Eine Kodierung ordnet das eine dem anderen zu. Ein ASCII-Zeichen ([RFC 20](https://www.rfc-editor.org/rfc/rfc20.html))
ist in UTF-8 und in ISO-8859-1 ein Byte: `H` ist `48`. Andere Zeichen brauchen in UTF-8 zwei bis vier Bytes, daher
sind `é€😀` 9 Bytes. In UTF-16 braucht jedes Zeichen zwei oder vier. Das Werkzeug zählt die Bytes unter dem Hex.

### Welche Kodierung soll ich wählen? {#faq.encodings}

Die, in der die Bytes geschrieben wurden. UTF-8 ([RFC 3629](https://www.rfc-editor.org/rfc/rfc3629.html)) ist der
Standard. UTF-16 LE und BE ([RFC 2781](https://www.rfc-editor.org/rfc/rfc2781.html)) unterscheiden sich in der
Reihenfolge der zwei Bytes jeder Codeeinheit; „{{ui:options.toHex}}“ schreibt sie ohne Byte-Reihenfolge-Marke.
ISO-8859-1 macht jedes Byte zu einem Zeichen, Byte für Codepunkt; es ist nicht windows-1252, das Browser mit der
Bezeichnung `latin1` meinen ([MDN: encodings](https://developer.mozilla.org/en-US/docs/Web/API/Encoding_API/Encodings)).
„{{ui:options.toText}}“ behält eine Byte-Reihenfolge-Marke am Anfang und sagt {{ui:notes.bom}}

### Warum erscheinen manche Zeichen als Symbole? {#faq.controls}

Es sind Steuerzeichen wie NUL, ein Wagenrücklauf oder DEL, die keine eigene Gestalt haben. Das Ergebnis zeigt sie als
Symbole wie ␀ und ␍, und ein Hinweis nennt ihre Anzahl; Tabulatoren und Zeilenvorschübe bleiben, wie sie sind.
C1-Steuerzeichen (U+0080 bis U+009F) haben keine Symbole und bleiben unsichtbar. {{kit:copy.copy}} und
„{{ui:options.swap}}“ nehmen die echten Zeichen, nicht die Symbole.

### Kann es eine Hex-Zahl in eine Dezimalzahl umrechnen? {#faq.number}

Nein: Es liest Hex als Bytes von Text. {{tool:number-base}} rechnet eine Zahl zwischen Hex, Dezimal und anderen Basen
um.

### Wie groß darf eine Eingabe sein? {#faq.limits}

„{{ui:options.toHex}}“ nimmt bis zu {{facts.limits.MAX_TEXT_INPUT}} Zeichen; bei mehr sagt das Werkzeug
{{ui:errors.textTooLarge max=MAX_TEXT_INPUT}} „{{ui:options.toText}}“ nimmt bis zu {{facts.limits.MAX_HEX_INPUT}}
Zeichen; bei mehr: {{ui:errors.hexTooLarge max=MAX_HEX_INPUT}} Das Ergebnis folgt jeder Änderung bis zu
{{facts.limits.LIVE_INPUT}} Zeichen, und eine größere Eingabe wird {{facts.limits.SETTLE_MS}} ms nach der letzten
Änderung umgewandelt.

### Wird das, was ich einfüge, irgendwohin gesendet? {#faq.sent}

Nein. Das Werkzeug wandelt im Browser-Tab um, sein Code stellt keine Netzwerkanfrage, und es funktioniert auch ohne
Netz. Mit Pro speichert der Verlauf den eingegebenen Text oder das Hex samt Optionen und Ergebnis in diesem Browser. Sie
werden im Klartext gespeichert: Ein Master-Passwort verschlüsselt sie nicht. Eine Eingabe über den Grenzen wird nicht
gespeichert.

## Ähnliche Tools {#related}

{{facts.related}}

{{facts.checked}}
