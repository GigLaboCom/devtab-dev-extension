---
title: JSONPath-Tester (RFC 9535)
description: 'JSONPath-Abfrage (RFC 9535) auf ein JSON-Dokument im Browser-Tab anwenden: jeder Treffer mit Pfad und Wert wie geschrieben. Nichts verlässt Ihren Computer.'
draft: true
keywords: [jsonpath, jsonpath tester, jsonpath evaluator, json abfrage, rfc 9535, jsonpath filter, aus json extrahieren]
params:
  keyphrases: [jsonpath tester, jsonpath evaluator]
---

# JSONPath-Tester (RFC 9535)

{{facts.summary}}

{{media.demo}}

JSON Query wendet eine JSONPath-Abfrage auf ein JSON-Dokument an und listet jeden Knoten auf, den sie auswählt: seinen normalisierten Pfad und seinen Wert. Die Abfragesprache ist die, die RFC 9535 definiert, mit ihren fünf Funktionen: length(), count(), match(), search() und value(). Das Tool läuft im Browser-Tab und funktioniert offline: Das Dokument wird nie irgendwohin gesendet.

Werte werden so gezeigt, wie das Dokument sie schreibt. Zahlen werden exakt verglichen, eine 20-stellige ID wird also weder gerundet noch mit ihrem Nachbarn verwechselt, und ein Schlüssel, der sich wiederholt, bleibt erhalten.

## So funktioniert es {#how}

Fügen Sie ein Dokument in {{ui:fields.document}} ein und tippen Sie eine Abfrage in {{ui:fields.query}}. Es gibt keine Schaltfläche: Die Abfrage läuft einen Moment, nachdem Sie aufgehört haben zu tippen, und {{ui:fields.results}} listet die Knoten in der Reihenfolge nach RFC 9535 auf, jeden mit seinem {{ui:table.path}} und seinem {{ui:table.value}} in einer Zeile.

Die Abfrage wird bei jedem Tastendruck geprüft. Ein Fehler nennt seine Position, die Stelle wird unter dem Feld markiert, und ein Klick auf die Meldung wählt sie aus. Bis die Abfrage wieder gültig ist, bleiben die Ergebnisse der letzten gültigen Abfrage stehen, und die Zeile darüber sagt es.

{{ui:options.copyValues}} kopiert jeden Wert als JSON-Array, mit zwei Leerzeichen eingerückt; {{ui:options.copyPaths}} kopiert die Pfade, einen pro Zeile. Beide nehmen alle Ergebnisse, nicht nur die gezeigten Zeilen. Die Symbole in jeder Zeile kopieren einen Pfad oder einen Wert.

Die Abfrage läuft in einem Hintergrund-Worker, die Seite bleibt also bedienbar. Eine Abfrage, die länger als {{facts.limits.TIMEOUT_MS}} ms dauert, wird gestoppt; eine Schaltfläche neben der Meldung führt sie noch einmal mit einem längeren Limit aus.

## Schritt für Schritt {#steps}

### Werte aus einem Dokument auswählen {#tour.main}

1. Ein JSON-Dokument in {{ui:fields.document}} einfügen. {#step.main.document}
2. Abfrage tippen: Jeder Treffer erscheint mit Pfad und Wert. {#step.main.query}
3. Ein Filter behält, was den Test besteht: Bücher unter 10. {#step.main.filter}
4. {{ui:options.copyValues}} kopiert alle Werte als JSON-Array. {#step.main.copy}

### Große Zahlen, exakt verglichen {#tour.exact}

{{media.shot.exact}}

1. Zwei IDs, letzte Ziffer verschieden. {#step.exact.document}
2. Der Filter wählt eine, ein Hinweis: Zahlen bleiben wie geschrieben. {#step.exact.query}
3. Kopiert wird die Zahl wie geschrieben, ungerundet. {#step.exact.copy}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Vom neuen Tab aus {#new-tab}

{{facts.newTab}}

## Fragen und Antworten {#faq}

### Welche Abfragesprache nutzt es? {#faq.language}

JSONPath, wie [RFC 9535](https://www.rfc-editor.org/rfc/rfc9535.html) es definiert, den ganzen Standard: seine Grammatik, die Regeln für Funktionsargumente ([Abschnitt 2.4.3](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.4.3)) und seine fünf Funktionen length(), count(), match(), search() und value(). Das Tool besteht jeden Fall der Compliance-Testsuite von RFC 9535, die gültigen Abfragen und die ungültigen. Es liest keine andere Abfragesprache: Ein jq-Filter oder ein JMESPath-Ausdruck ist ein Fehler. Das Dokument ist striktes JSON ([RFC 8259](https://www.rfc-editor.org/rfc/rfc8259.html)).

### Wie filtere ich nach einem Wert? {#faq.filter}

Mit einem Filterselektor, `[?…]` ([RFC 9535, Abschnitt 2.3.5](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.3.5)): `$.store.book[?@.price < 10]` behält die Bücher unter 10, und `@` ist das gerade geprüfte Element. Ein String steht in einfachen oder doppelten Anführungszeichen: `[?@.author == 'Tolkien']`. Bedingungen verbinden sich mit `&&` und `||`, `!` negiert, und Klammern gruppieren, die ältere Form `[?(@.price < 10)]` funktioniert also auch. `[?@.isbn]` behält die Elemente, die den Schlüssel haben, `[?!@.isbn]` die, die ihn nicht haben. Es gibt keinen Operator `contains` oder `in`: `[?search(@.title, 'Ring')]` findet einen Teil eines Strings, und `[?@.tags[?@ == 'red']]` behält die Elemente, deren Array den Wert enthält. Werte verschiedener Typen sind nie gleich: `13 == '13'` ist falsch.

### Warum kann ich @.* oder @..price in einem Filter nicht vergleichen? {#faq.singular}

Ein Vergleich nimmt auf jeder Seite einen Wert, daher erlaubt RFC 9535 nur eine Abfrage, die höchstens einen Knoten auswählt: Namen und Indizes wie `@.price` oder `@[0]` ([Abschnitt 2.3.5.1](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.3.5.1)). Ein Wildcard, `..`, ein Slice oder eine Liste von Selektoren kann mehrere auswählen, und das Tool sagt {{ui:errors.notComparable}}. Um zu prüfen, ob irgendeiner passt, verschachteln Sie einen Filter: `[?@.tags[?@ == 'red']]`. Um zu prüfen, wie viele es sind, nutzen Sie count(): `[?count(@.tags[*]) > 2]`.

### Was bedeuten die Fehlermeldungen? {#faq.messages}

Das Tool nennt die Position des ersten Fehlers und markiert sie unter dem Feld. Die häufigsten:

- {{ui:errors.useEq}}: `=` allein ist kein Operator, ebenso wenig `=~` anderer JSONPath-Bibliotheken; ein Muster gehört in match() oder search().
- {{ui:errors.useAnd}} und {{ui:errors.useOr}}: `&` und `|` allein sind keine Operatoren.
- {{ui:errors.dollarStart}}: Jede Abfrage beginnt mit `$`.
- {{ui:errors.atOutsideFilter}}
- {{ui:errors.literalsLowercase}}
- {{ui:errors.literalAlone}}
- {{ui:errors.notComparison}}
- {{ui:errors.spacesBefore}} und {{ui:errors.spacesAfter}}: RFC 9535 erlaubt keine Leerzeichen um eine Abfrage.

Bis die Abfrage wieder gültig ist, bleiben die Ergebnisse der letzten gültigen Abfrage stehen.

### Wie erhalte ich die Länge eines Arrays oder zähle die Treffer? {#faq.count}

Eine JSONPath-Abfrage wählt Knoten des Dokuments aus; sie berechnet keine Zahl. Das Tool sagt, wie viele Ergebnisse eine Abfrage liefert, `$.store.book[*]` zeigt also die Zahl der Bücher. length() und count() funktionieren in einem Filter: `[?length(@.tags) > 2]` behält die Elemente mit mehr als zwei Tags ([RFC 9535, Abschnitte 2.4.4 und 2.4.5](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.4.4)). `$.store.book.length` ist nicht die Länge: Es wählt ein Mitglied namens `length` und liefert keine Ergebnisse, wenn es keines gibt.

### Wie erhalte ich das letzte Element eines Arrays? {#faq.last}

Mit einem negativen Index: `$.store.book[-1]` ist das letzte Buch, `[-2]` das davor. Ein Slice nimmt mehrere: `[-2:]` sind die letzten zwei, `[0:3]` die ersten drei ([RFC 9535, Abschnitte 2.3.3 und 2.3.4](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.3.3)). Der Skriptausdruck `[(@.length-1)]` früherer JSONPath-Artikel ist nicht Teil von RFC 9535: Das Tool sagt, dass es dort einen Selektor erwartet hat.

### Wie wähle ich einen Schlüssel mit Punkt oder Leerzeichen aus oder sehe die Schlüsselnamen? {#faq.names}

Schreiben Sie den Namen in Klammern und Anführungszeichen: `$['a.b']`, `$['first name']`; in den Anführungszeichen gelten die Escapes eines JSON-Strings ([RFC 9535, Abschnitt 2.3.1](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.3.1)). RFC 9535 wählt Werte aus, nicht Namen, es gibt also keinen Selektor für Schlüsselnamen wie `~`. Stattdessen endet der {{ui:table.path}} jedes Ergebnisses mit seinem Namen: `$.config.*` listet die Mitglieder von `config` auf, und {{ui:options.copyPaths}} kopiert ihre Pfade, einen pro Zeile. Die Pfade sind die normalisierten Pfade aus [Abschnitt 2.7](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.7), etwa `$['store']['book'][0]`.

### Warum findet match() mit \d nichts? {#faq.regex}

match() und search() nehmen ein I-Regexp ([RFC 9485](https://www.rfc-editor.org/rfc/rfc9485.html)), eine kleine Mustersprache, die jede JSONPath-Implementierung gleich ausführen kann. Sie kennt kein `\d`, `\w` oder `\s`, keine `(?:…)`-Gruppen und keine faulen Quantoren. Ein Muster außerhalb davon ist kein Fehler: Die Funktion ist für jeden Knoten falsch, und ein Hinweis unter der Abfrage nennt den Grund, etwa {{logic:\d is not part of it (write [0-9])}}. match() prüft den ganzen String und search() einen beliebigen Teil ([RFC 9535, Abschnitte 2.4.6 und 2.4.7](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.4.6)); `.` passt auf jedes Zeichen außer einem Zeilenumbruch.

### Wie groß darf ein Dokument sein? {#faq.limits}

Bis {{facts.limits.MAX_DOCUMENT}} Zeichen; darüber sagt das Tool {{ui:status.documentTooLong max=MAX_DOCUMENT}} Eine Abfrage hat bis zu {{facts.limits.MAX_QUERY}} Zeichen und bis zu {{facts.limits.MAX_NESTING}} Ebenen Tiefe. Die ersten {{facts.limits.MAX_ROWS}} Ergebnisse werden gezeigt; die Kopierschaltflächen nehmen alle, bis zu {{facts.limits.MAX_COPY}} Zeichen. Eine Abfrage, die mehr als {{facts.limits.MAX_NODES}} Knoten auswählt, hält mit einer Meldung an, und eine, die länger als {{facts.limits.TIMEOUT_MS}} ms läuft, wird gestoppt: Eine Schaltfläche neben der Meldung führt sie noch einmal mit einem Limit von {{facts.limits.LONG_TIMEOUT_MS}} ms aus.

### Wird das eingefügte JSON irgendwohin gesendet? {#faq.sent}

Nein. Die Abfrage läuft in einem Hintergrund-Worker des Browser-Tabs, und der Code des Tools stellt keine Netzwerkanfrage, es funktioniert also auch offline. Mit Pro speichert der Verlauf das Dokument und die Abfrage in diesem Browser im Klartext: Ein Master-Passwort verschlüsselt sie nicht.

## Verwandte Tools {#related}

{{facts.related}}

{{facts.checked}}
