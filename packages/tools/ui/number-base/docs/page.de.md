---
title: 'Zahlensystem-Umrechner: binär, oktal, hex'
description: "Eine ganze Zahl zwischen Binär, Oktal, Dezimal, Hex und jeder Basis bis 36 umrechnen, mit Zweierkomplement und Bytes. Exakt bei jeder Länge, offline."
draft: true
keywords: [zahlensystem umrechner, binär umrechner, hex in dezimal, dezimal in binär, zweierkomplement rechner, basis umrechner]
params:
  keyphrases: [zahlensystem umrechner, hex in dezimal]
---

# Zahlensystem-Umrechner

{{facts.summary}}

{{media.demo}}

Das Tool Zahlensysteme zeigt eine ganze Zahl binär, oktal, dezimal, hexadezimal und in einer weiteren Basis Ihrer Wahl, bis 36. Es liest negative Zahlen mit Minuszeichen oder als Zweierkomplement und zeigt die Bytes der Zahl.

Die Zahlen sind bei jeder Länge exakt: Eine 30-stellige Zahl wird nicht gerundet. Alles geschieht im Browser-Tab, offline.

## So funktioniert es {#how}

Tippen oder fügen Sie eine Zahl in ein beliebiges Feld ein: {{ui:fields.binary}}, {{ui:fields.octal}}, {{ui:fields.decimal}}, {{ui:fields.hexadecimal}} oder {{ui:fields.base}}. Dieses Feld behält Ihren Text wie getippt; die anderen vier zeigen die Zahl in ihrer Basis. Die Basis des letzten Feldes ist die Zahl neben seinem Namen, von {{facts.limits.MIN_RADIX}} bis {{facts.limits.MAX_RADIX}}.

Ein Präfix wie `0x`, `0o` oder `0b` wird im eigenen Feld verstanden. Leerzeichen, `_` und `'` zwischen Ziffern werden übersprungen, ebenso Kommas zwischen Tausendern in {{ui:fields.decimal}}. Gehört ein Zeichen nicht dazu, nennt die Meldung unter dem Feld seine Spalte und sagt, warum.

Unter den Feldern zeigt {{ui:details.label}} die Länge in Bit und Byte und die Bytes in beiden Reihenfolgen. Mit {{ui:options.twos}} zeigt es die Zahl außerdem als {{ui:details.signed}} und als {{ui:details.unsigned}} gelesen. Jedes Feld und jede Zeile hat eine eigene Kopierschaltfläche.

## Schritt für Schritt {#steps}

### Eine Zahl umrechnen, auch eine negative im Zweierkomplement {#tour.main}

1. Hex-Zahl einfügen: Sie erscheint in jeder Basis. {#step.main.hex}
2. Für negative Zahlen {{ui:options.twos}} wählen. {#step.main.twos}
3. Eine negative Zahl wird zu ihrem 32-Bit-Muster. {#step.main.decimal}
4. Jedes Feld hat eine eigene Kopierschaltfläche. {#step.main.copy}

### Kommas und Ziffergruppen {#tour.grouping}

1. Kommas zwischen Dreiergruppen von Ziffern werden akzeptiert. {#step.grouping.commas}
2. {{ui:options.grouped}} teilt das Binärsystem in Vierergruppen. {#step.grouping.group}

### Was keine ganze Zahl ist {#tour.errors}

{{media.shot.fraction}}

1. Ein Bruch wird abgelehnt, und die Meldung nennt die Spalte. {#step.errors.fraction}
2. Ebenso die Exponentialschreibweise: Nur ganze Zahlen werden gelesen. {#step.errors.exponent}

## Einstellungen {#settings}

{{facts.settings}}

- {{ui:options.sign}} liest und schreibt `-255`. {{ui:options.twos}} schreibt eine negative Zahl als das Bitmuster, das ein Computer speichert, und liest ein Muster mit gesetztem höchsten Bit als negativ. {#setting.negative}
- Die Zahl der Bits im Modus {{ui:options.twos}}: 8, 16, 32 oder 64. Eine Zahl, die nicht passt, wird abgelehnt, und die Meldung nennt den Bereich. {#setting.width}
- Schreibt die Ziffern über 9 als Großbuchstaben: `FF` statt `ff`. {#setting.uppercase}
- Teilt die Ziffern in Gruppen: vier bei Binär und Hex, drei bei Oktal, Tausender mit Kommas bei Dezimal. Kopieren nimmt die Zahl ohne sie. {#setting.grouped}
- Schreibt `0b`, `0o` und `0x` vor die binären, oktalen und Hex-Zahlen. {#setting.prefixes}
- Die Basis des letzten Feldes, von {{facts.limits.MIN_RADIX}} bis {{facts.limits.MAX_RADIX}}. {#setting.radix}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Vom neuen Tab aus {#new-tab}

{{facts.newTab}}

## Fragen und Antworten {#faq}

### Wie schreibt es eine negative Zahl binär oder hex? {#faq.negative}

Auf zwei Arten, gewählt in {{ui:options.negative}}. {{ui:options.sign}} schreibt das Minus in jeder Basis: `-255` ist `-ff` in Hex. {{ui:options.twos}} schreibt das Bitmuster, das ein Computer in der gewählten {{ui:options.width}} speichert: `-1` ist `ff` in 8 Bit und `ffffffff` in 32 Bit, und {{ui:fields.binary}} und {{ui:fields.hexadecimal}} werden auf die volle Breite aufgefüllt. {{ui:fields.decimal}} zeigt weiterhin die Zahl mit Vorzeichen.

### Wie lese ich FFFF als negative Zahl? {#faq.signed}

Schalten Sie {{ui:options.twos}} ein, wählen Sie die {{ui:options.width}}, in der der Wert gespeichert wurde, und tippen Sie ihn in {{ui:fields.hexadecimal}}. Ein Muster mit gesetztem höchsten Bit wird als negativ gelesen: `ffff` in 16 Bit ist `-1`. Unter {{ui:details.label}} zeigt das Tool dieselben Bits in beiden Lesarten, {{ui:details.signed}} und {{ui:details.unsigned}}. Eine Zahl, die nicht in die Breite passt, wird abgelehnt, und die Meldung nennt den Bereich.

### Kann es Brüche oder Zahlen wie 1e3 umrechnen? {#faq.fractions}

Nein. Das Tool rechnet nur ganze Zahlen um und sagt {{ui:errors.fraction}} bei `1.5` und {{ui:errors.exponent}} bei `1e3`.

### Welche Präfixe und Trennzeichen versteht es? {#faq.prefixes}

`0x`, `0o` und `0b`, in beliebiger Schreibweise, jeweils im eigenen Feld: {{ui:fields.hexadecimal}}, {{ui:fields.octal}} und {{ui:fields.binary}}. Das Präfix eines anderen Feldes, etwa `0x` in {{ui:fields.decimal}}, erhält eine Meldung, die das richtige Feld nennt. {{ui:fields.decimal}} nimmt kein Präfix, eine führende Null ist dort also nur eine Null: `010` ist zehn. Leerzeichen, `_` und `'` zwischen Ziffern werden übersprungen, ebenso Kommas zwischen Tausendern in {{ui:fields.decimal}}; {{ui:options.prefixes}} und {{ui:options.grouped}} schreiben sie in die Ergebnisse.

### Was bedeuten die Fehlermeldungen? {#faq.messages}

Jede nennt die Spalte des ersten Zeichens, das nicht dazugehört.

- Ein Zeichen, das keine Ziffer der Basis des Feldes ist, etwa `g` in Hex oder `2` in Binär.
- {{ui:errors.noDigits}}
- {{ui:errors.commas}}
- {{ui:errors.comma}}
- {{ui:errors.radix}}

### Wie groß darf eine Zahl sein? {#faq.limits}

Bis {{facts.limits.MAX_DIGITS}} Ziffern, und jede Ziffer ist exakt: Das Tool rechnet mit großen Ganzzahlen, eine 30-stellige Zahl wird also nicht gerundet. Unter {{ui:details.label}} werden bis zu {{facts.limits.MAX_SHOWN_BYTES}} Byte ausgeschrieben, bei einer längeren Zahl steht die Anzahl.

### Was sind die Big-Endian- und Little-Endian-Bytes? {#faq.bytes}

Dieselben Bytes der Zahl in zwei Reihenfolgen. {{ui:details.bytesBigEndian}} setzt das höchstwertige Byte zuerst, wie die Zahl geschrieben wird; {{ui:details.bytesLittleEndian}} setzt das niedrigstwertige Byte zuerst. Eine negative Zahl hat nur im Modus {{ui:options.twos}} Bytes: {{ui:details.noBytes}}

### Welche Ziffern nutzt eine Basis über 16? {#faq.digits}

Nach `0`–`9` kommen die Buchstaben `a` bis `z`, die Basis 36 nutzt also alle. Groß- und Kleinbuchstaben werden gleich gelesen; {{ui:options.uppercase}} schreibt die Ergebnisse in Großbuchstaben.

## Verwandte Tools {#related}

{{facts.related}}

{{facts.checked}}
