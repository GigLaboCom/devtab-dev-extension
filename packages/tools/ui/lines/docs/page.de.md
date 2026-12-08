---
title: Doppelte Zeilen entfernen und sortieren
description: 'Doppelte Zeilen entfernen, Leerzeilen löschen, Zeilen sortieren, trimmen, filtern, nummerieren und zusammenfügen, im Browser-Tab. Der Text bleibt bei Ihnen.'
draft: true
keywords:
  [doppelte zeilen entfernen, zeilen sortieren, doppelte zeilen entfernen, duplikate entfernen, natürliche sortierung, leerzeilen entfernen, zeilen trimmen, zeilen nummerieren, zeilen zusammenfügen, sort lines, remove duplicate lines]
params:
  keyphrases: [zeilen sortieren, doppelte zeilen entfernen]
---

# Doppelte Zeilen entfernen, Zeilen sortieren und bereinigen

{{facts.summary}}

{{media.demo}}

Lines nimmt eine Liste, etwa Adressen, IDs, Dateinamen oder Logzeilen, und führt sie durch Schritte, die Sie einschalten:
aufteilen, trimmen, filtern, Leerzeilen entfernen, Duplikate behandeln, sortieren, Präfix und Suffix hinzufügen,
nummerieren, zusammenfügen. Es läuft im Browser-Tab und funktioniert offline: Der Text wird nirgendwohin gesendet.

## So funktioniert es {#how}

Fügen Sie den Text in {{ui:panes.input}} ein oder tippen Sie ihn. Das Ergebnis erscheint sofort in {{ui:panes.result}}
und folgt jeder Änderung. Jeder Schritt unter {{ui:steps.title}} ist ein Kontrollkästchen mit seinen Optionen; die
Schritte werden von oben nach unten angewandt, in der Reihenfolge, die die Seite zeigt. Sind alle Schritte aus, ist das
Ergebnis die Eingabe.

Die Schritte, die die Zeilenzahl ändern, {{ui:steps.split}}, {{ui:steps.filter}}, {{ui:steps.blank}} und
{{ui:steps.duplicates}}, sagen, wie viele Zeilen sie hinzugefügt oder entfernt haben. Unter dem Ergebnis steht, wie
viele Zeilen hineingingen und wie viele herauskamen. {{ui:panes.useAsInput}} setzt das Ergebnis als Eingabe ein und
schaltet jeden Schritt aus, für einen zweiten Durchgang in anderer Reihenfolge.

Ein Text bis zu {{facts.limits.LIMITS.liveLines}} Zeilen und {{facts.limits.LIMITS.liveChars}} Zeichen wird bei jeder
Änderung verarbeitet. Ein größerer wird {{facts.limits.SETTLE_MS}} ms nach der letzten Änderung in einem
Hintergrund-Worker verarbeitet, die Seite bleibt also bedienbar. Das Werkzeug nimmt bis zu
{{facts.limits.LIMITS.maxLines}} Zeilen und {{facts.limits.LIMITS.maxChars}} Zeichen.

## Schritt für Schritt {#steps}

### Eine Adressliste bereinigen {#tour.main}

1. Liste einfügen, ein Eintrag pro Zeile. {#step.main.paste}
2. {{ui:steps.trim}} entfernt die Leerzeichen an beiden Enden. {#step.main.trim}
3. {{ui:steps.duplicates}} entfernt die Wiederholungen und zählt sie. {#step.main.duplicates}
4. {{ui:steps.order}} sortiert den Rest von A bis Z. {#step.main.order}

### Natürliche Reihenfolge {#tour.natural}

{{media.shot.natural}}

1. Dateinamen einfügen. {#step.natural.paste}
2. {{ui:steps.order}} sortiert Zeichen für Zeichen: file10 vor file2. {#step.natural.order}
3. {{ui:choices.sortBy.natural}} liest Zahlen als Zahlen. {#step.natural.natural}

### Eine Liste für SQL {#tour.sql}

{{media.shot.joined}}

1. IDs einfügen, eine pro Zeile. {#step.sql.paste}
2. {{ui:steps.affix}} einschalten. {#step.sql.affix}
3. Ein Anführungszeichen in {{ui:options.prefix}}. {#step.sql.prefix}
4. Und eines in {{ui:options.suffix}}. {#step.sql.suffix}
5. {{ui:steps.join}}: die Liste für ein SQL-IN (…). {#step.sql.join}

## Einstellungen {#settings}

{{facts.settings}}

- Teilt jede Zeile an einem Trennzeichen auf, sodass aus einer kommagetrennten Liste ein Eintrag pro Zeile wird.
  {#setting.splitEnabled}
- Das Trennzeichen, an dem {{ui:steps.split}} schneidet. {#setting.splitOn}
- Das Trennzeichen für {{ui:choices.splitOn.custom}}, wörtlich genommen. {#setting.splitCustom}
- Entfernt Leerzeichen, Tabulatoren und andere Leerzeichen-ähnliche Zeichen an den Enden jeder Zeile.
  {#setting.trimEnabled}
- Welche Enden {{ui:steps.trim}} bereinigt. {#setting.trimEnds}
- Macht außerdem aus jeder Folge von Leerzeichen innerhalb einer Zeile ein einziges Leerzeichen. {#setting.trimCollapse}
- Behält oder entfernt die Zeilen, die einen Text enthalten. Der Text selbst wird nicht gespeichert.
  {#setting.filterEnabled}
- Ob {{ui:steps.filter}} die passenden Zeilen behält oder entfernt. {#setting.filterMode}
- Unterscheidet Groß- und Kleinbuchstaben, wenn {{ui:steps.filter}} nach seinem Text sucht. {#setting.filterMatchCase}
- Entfernt leere Zeilen und Zeilen, die nur aus Leerzeichen bestehen. {#setting.blankEnabled}
- Jede Leerzeile oder nur die zweite und alle weiteren jeder Folge. {#setting.blankMode}
- Findet Zeilen, die irgendwo in der Liste wiederkehren, nicht nur direkt nebeneinander. {#setting.duplicatesEnabled}
- Was behalten wird: die erste jeder Zeile, nur die Zeilen, die sich wiederholen, nur die, die das nicht tun, oder jede
  Zeile einmal mit der Anzahl ihres Vorkommens und einem Tabulator davor. {#setting.duplicatesMode}
- Behandelt Apple und apple als dieselbe Zeile. {#setting.duplicatesIgnoreCase}
- Behandelt Zeilen, die sich nur in Leerzeichen und Tabulatoren unterscheiden, als dieselbe Zeile.
  {#setting.duplicatesIgnoreWhitespace}
- Sortiert, kehrt um oder mischt die Zeilen. {#setting.orderEnabled}
- {{ui:choices.orderKind.sort}}, {{ui:choices.orderKind.reverse}} oder {{ui:choices.orderKind.shuffle}}. Eine Mischung
  bleibt gleich, während Sie andere Schritte bearbeiten; {{ui:options.shuffleAgain}} zieht eine neue. {#setting.orderKind}
- Wie {{ui:choices.orderKind.sort}} Zeilen vergleicht: als Text, mit darin enthaltenen Zahlen als Zahlen, nach der Zahl
  am Anfang, nach Länge oder nach Unicode-Codepoint (die Reihenfolge von `LC_ALL=C sort`). Zeilen, die gleich
  vergleichen, behalten ihre Reihenfolge. {#setting.orderSort}
- Sortiert vom Ende her: Z bis A, die größte Zahl zuerst. {#setting.orderDescending}
- Für {{ui:choices.sortBy.alphabetical}} und {{ui:choices.sortBy.natural}}: Unterscheiden sich zwei Zeilen nur in der
  Groß- und Kleinschreibung, steht die mit dem Großbuchstaben zuerst. {#setting.orderUppercaseFirst}
- Fügt vor und nach jeder Zeile einen Text hinzu. {#setting.affixEnabled}
- Der Text vor jeder Zeile, wörtlich genommen. {#setting.affixPrefix}
- Der Text nach jeder Zeile, wörtlich genommen. {#setting.affixSuffix}
- Setzt eine Nummer an den Anfang jeder Zeile. {#setting.numberEnabled}
- Was auf die Nummer folgt. {#setting.numberFormat}
- Die erste Nummer. {#setting.numberStart}
- Richtet die Nummern aus, wenn sie unterschiedlich breit sind. {#setting.numberPad}
- Fügt alle Zeilen zu einer zusammen, mit einem Trennzeichen dazwischen. {#setting.joinEnabled}
- Das Trennzeichen, das {{ui:steps.join}} zwischen die Zeilen setzt. {#setting.joinWith}
- Das Trennzeichen für {{ui:choices.joinWith.custom}}, wörtlich genommen. {#setting.joinCustom}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Fragen und Antworten {#faq}

### Entfernt es Duplikate ohne Sortieren und nicht nur direkt nebeneinander? {#faq.duplicates}

{{ui:steps.duplicates}} findet eine Zeile, die irgendwo in der Liste wiederkehrt, nicht nur neben ihrem Zwilling, und
behält die erste jeder Zeile an ihrem Platz: Die Reihenfolge bleibt, wie sie war, es sei denn, {{ui:steps.order}} ist
ebenfalls eingeschaltet. {{ui:options.ignoreCase}} und {{ui:options.ignoreWhitespace}} erweitern, was als dieselbe Zeile
gilt; die erste Schreibweise bleibt erhalten. Zeilen, die gleich aussehen, aber mit verschiedenen Codepoints geschrieben
sind, etwa `é` als ein Zeichen oder als `e` mit Akzent, gelten als gleich. {{ui:choices.duplicatesMode.count}} schreibt
jede Zeile einmal mit der Anzahl ihres Vorkommens und einem Tabulator davor.

### Warum steht file10 vor file2? {#faq.natural}

{{ui:choices.sortBy.alphabetical}} vergleicht Zeilen als Text, Zeichen für Zeichen, und `1` kommt vor `2`.
{{ui:choices.sortBy.natural}} liest die Zahlen innerhalb einer Zeile als Zahlen.

### Was ist der Unterschied zwischen den Sortierreihenfolgen? {#faq.sort}

- {{ui:choices.sortBy.alphabetical}}: die Reihenfolge eines Wörterbuchs, mit dem
  [`Intl.Collator`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Collator) des
  Browsers auf Englisch eingestellt, also in jeder Browsersprache gleich. Groß- und Kleinbuchstaben gelten als derselbe
  Buchstabe, es sei denn, {{ui:options.uppercaseFirst}} ist eingeschaltet.
- {{ui:choices.sortBy.natural}}: dasselbe, mit Zahlen innerhalb der Zeile als Zahlen gelesen.
- {{ui:choices.sortBy.numeric}}: nach der Zahl am Anfang der Zeile. Zeilen, die nicht mit einer Zahl beginnen, stehen
  nach den anderen, in ihrer Reihenfolge, in jeder Richtung.
- {{ui:choices.sortBy.length}}: nach der Zahl der Zeichen.
- {{ui:choices.sortBy.codepoint}}: nach Unicode-Codepoint, der Reihenfolge von `LC_ALL=C sort`: Großbuchstaben vor
  Kleinbuchstaben.

Zeilen, die gleich vergleichen, behalten ihre Reihenfolge. {{ui:choices.direction.descending}} kehrt den Vergleich um.

### Bleiben Windows-Zeilenenden erhalten? {#faq.endings}

Eine Zeile endet bei `\r\n`, `\n` oder einem einzelnen `\r`, daher wird ein Text von Windows, Linux oder einem alten Mac
gleich gelesen. Das Ergebnis hat `\n` zwischen seinen Zeilen; ein Zeilenumbruch am Ende der Eingabe bleibt am Ende des
Ergebnisses. U+2028, U+2029, ein Seitenvorschub und ein vertikaler Tabulator beenden keine Zeile.

### Ist das Mischen zufällig? {#faq.shuffle}

Ja. {{ui:choices.orderKind.shuffle}} ist das Fisher-Yates-Mischen mit dem kryptografischen Zufallsgenerator des Browsers
([`crypto.getRandomValues`](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues)): Jede Reihenfolge
ist gleich wahrscheinlich, und gleiche Zeilen bleiben nicht beisammen. Eine Mischung bleibt gleich, während Sie andere
Schritte bearbeiten; {{ui:options.shuffleAgain}} zieht eine neue.

### In welcher Reihenfolge werden die Schritte angewandt? {#faq.order}

Immer von oben nach unten, in der Reihenfolge, die die Seite zeigt: {{ui:steps.split}}, {{ui:steps.trim}},
{{ui:steps.filter}}, {{ui:steps.blank}}, {{ui:steps.duplicates}}, {{ui:steps.order}}, {{ui:steps.affix}},
{{ui:steps.number}}, {{ui:steps.join}}. Zeilen werden also getrimmt, bevor nach Duplikaten gesucht wird, und sortiert,
bevor sie nummeriert werden. Für eine andere Reihenfolge drücken Sie {{ui:panes.useAsInput}}: Das Ergebnis wird zur
Eingabe, jeder Schritt wird ausgeschaltet, und Sie können einen zweiten Durchgang starten.

### Kann {{ui:steps.filter}} einen regulären Ausdruck nehmen? {#faq.filter}

Nein. {{ui:steps.filter}} behält oder entfernt die Zeilen, die seinen Text wie geschrieben enthalten, wobei Groß- und
Kleinbuchstaben gleich gelten, es sei denn, {{ui:options.matchCase}} ist eingeschaltet. {{tool:regexp}} testet einen
regulären Ausdruck.

### Wie viel Text kann es verarbeiten? {#faq.limits}

Bis zu {{facts.limits.LIMITS.maxLines}} Zeilen und {{facts.limits.LIMITS.maxChars}} Zeichen; auch ein Aufteilen, das mehr
Zeilen ergäbe, wird abgelehnt. Bis zu {{facts.limits.LIMITS.liveLines}} Zeilen und {{facts.limits.LIMITS.liveChars}}
Zeichen werden bei jeder Änderung verarbeitet. Ein größerer Text wird {{facts.limits.SETTLE_MS}} ms nach der letzten
Änderung in einem Hintergrund-Worker verarbeitet, die Seite bleibt also bedienbar.

### Wird mein Text irgendwohin gesendet? {#faq.sent}

Nein. Die Schritte laufen im Browser-Tab, der Code des Werkzeugs stellt keine Netzwerkanfrage, und es funktioniert
offline. Mit Pro speichert der Verlauf die Zeilen in diesem Browser unverschlüsselt: Ein Master-Passwort verschlüsselt
sie nicht.

## Ähnliche Werkzeuge {#related}

{{facts.related}}

{{facts.checked}}
