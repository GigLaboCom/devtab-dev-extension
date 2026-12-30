---
title: JSON formatieren und validieren
description: 'JSON formatieren, validieren, minimieren: im Tab oder als Chrome-Erweiterung. Zahlen und Schlüsselreihenfolge bleiben, nichts wird gesendet.'
keywords: [json formatieren, json validieren, json formatter, json validator, json prüfen, json formatieren, json minimieren, json schlüssel sortieren, jsonc]
params:
  keyphrases: [json formatter, json prüfen]
---

# JSON formatieren und JSON validieren, auch als Chrome-Erweiterung

{{facts.summary}}

{{media.demo}}

Das JSON-Tool formatiert, prüft und minimiert JSON, während Sie es einfügen. Es läuft im Browser-Tab und funktioniert offline: Der Text wird nie irgendwohin gesendet.

Es ändert das Layout und sonst nichts. Zahlen bleiben wie geschrieben, eine 20-stellige ID wird also nicht gerundet. Schlüssel behalten ihre Reihenfolge, sofern Sie nicht sortieren wollen, und ein Schlüssel, der sich wiederholt, bleibt erhalten und wird gemeldet.

## So funktioniert es {#how}

Fügen Sie JSON in {{ui:panes.input}} ein oder tippen Sie es ein, oder öffnen Sie eine Datei mit {{ui:options.openFile}}. Das Ergebnis erscheint sofort in {{ui:panes.result}}. Unter der Eingabe sagt das Tool {{ui:messages.valid}} oder nennt Zeile und Spalte des ersten Fehlers; klicken Sie auf den Fehler, um den Cursor dorthin zu setzen.

Eingaben bis {{facts.limits.LIVE_INPUT}} Zeichen werden bei jeder Änderung geprüft. Eine größere wartet auf {{ui:options.run}} und wird in einem Hintergrund-Worker verarbeitet, die Seite bleibt also bedienbar. Das Tool nimmt bis {{facts.limits.MAX_INPUT}} Zeichen.

## Schritt für Schritt {#steps}

### Formatieren, sortieren und minimieren {#tour.main}

1. JSON einfügen: sofort formatiert, {{ui:messages.valid}}. {#step.main.paste}
2. {{ui:options.sortKeys}} an: Schlüssel alphabetisch, Arrays bleiben. {#step.main.sort}
3. {{ui:options.minify}} wählen: eine Zeile ohne Leerzeichen. {#step.main.minify}
4. {{kit:copy.copy}} nimmt das Ergebnis. {#step.main.copy}

### JSON mit Kommentaren {#tour.comments}

{{media.shot.comment-refused}}

1. Ein Kommentar ist kein JSON: Das Tool nennt Zeile und Spalte. {#step.comments.refused}
2. Mit {{ui:options.allowComments}} ist das Ergebnis striktes JSON, ohne Kommentar und das letzte Komma. {#step.comments.allowed}

## Einstellungen {#settings}

{{facts.settings}}

- {{ui:options.format}} gibt das JSON eingerückt aus. {{ui:options.minify}} entfernt jedes Leerzeichen und jeden Zeilenumbruch, den die Syntax nicht braucht. {#setting.mode}
- Wie weit jede Ebene im Modus {{ui:options.format}} eingerückt wird. {#setting.indent}
- Bringt die Schlüssel jedes Objekts auf jeder Ebene in alphabetische Reihenfolge. Arrays behalten ihre Reihenfolge. Nützlich vor dem Vergleich zweier Dokumente. {#setting.sortKeys}
- Nimmt JSON mit Kommentaren und nachgestellten Kommas, etwa eine tsconfig.json. Das Ergebnis ist striktes JSON: Die Kommentare und die nachgestellten Kommas werden entfernt, und ein Hinweis sagt, wie viele. {#setting.allowComments}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Vom neuen Tab aus {#new-tab}

{{facts.newTab}}

## Als Chrome-Erweiterung nutzen {#extension}

DevTab.Dev ist eine Erweiterung für Chrome, Edge und Firefox, und dieser JSON-Formatierer ist eines ihrer Werkzeuge. Aus dem Chrome Web Store, Microsoft Edge Add-ons oder Firefox Add-ons installiert, öffnet sie sich in einem Browser-Tab ohne diese Website, funktioniert offline und belässt JSON auf Ihrem Computer.

## Fragen und Antworten {#faq}

### Warum ist mein JSON ungültig? {#faq.invalid}

Das Tool nennt Zeile und Spalte des ersten Fehlers und sagt, was falsch ist; klicken Sie auf den Fehler, um den Cursor dorthin zu setzen. Die üblichen Ursachen, in den Worten des Tools:

- {{logic:trailing comma}}: ein Komma nach dem letzten Eintrag eines Objekts oder Arrays. JSON kennt keines ([RFC 8259, Abschnitte 4 und 5](https://www.rfc-editor.org/rfc/rfc8259.html#section-4)).
- {{logic:strings must be in double quotes}} oder {{logic:property names must be in double quotes}}: Einfache Anführungszeichen sind JavaScript, nicht JSON ([RFC 8259, Abschnitt 7](https://www.rfc-editor.org/rfc/rfc8259.html#section-7)).
- {{logic:expected a property name in double quotes}}: ein Schlüssel ohne Anführungszeichen.
- {{ui:messages.commentsNotAllowed}}: ein Kommentar.

### Was bedeuten die anderen Fehlermeldungen? {#faq.messages}

- {{logic:unexpected end of input}}: Der Text endet, bevor ein Objekt, ein Array oder ein String geschlossen ist.
- {{logic:unexpected text after the JSON value: several values, one per line, are JSON Lines, which this tool does not read}}: Das Tool liest einen JSON-Wert.
- {{logic:leading zeros are not allowed}}: eine Zahl wie `01` ([RFC 8259, Abschnitt 6](https://www.rfc-editor.org/rfc/rfc8259.html#section-6)).
- {{logic:empty input}}: Es ist nichts da, oder nur Leerzeichen und Zeilenumbrüche.
- Ein unsichtbares Zeichen, etwa ein von einer Webseite kopiertes geschütztes Leerzeichen, wird mit seinem Codepunkt und {{logic:(an invisible character)}} genannt.
- {{ui:messages.notUtf8}}: Eine Datei muss UTF-8 sein ([RFC 8259, Abschnitt 8.1](https://www.rfc-editor.org/rfc/rfc8259.html#section-8.1)).

### Kann JSON Kommentare haben? {#faq.comments}

Striktes JSON nicht: [RFC 8259](https://www.rfc-editor.org/rfc/rfc8259.html) kennt keine Kommentare, und das Tool sagt {{ui:messages.commentsNotAllowed}}. Dateien wie tsconfig.json sind JSON mit Kommentaren und nachgestellten Kommas. Mit eingeschaltetem {{ui:options.allowComments}} sagt das Tool {{ui:messages.validWithComments}}, und das Ergebnis ist striktes JSON ohne die Kommentare und die nachgestellten Kommas; ein Hinweis sagt, wie viele entfernt wurden.

### Ändert es meine Zahlen oder die Reihenfolge der Schlüssel? {#faq.numbers}

Nein. Zahlen werden wie geschrieben übernommen, `12345678901234567890` wird also nicht gerundet und `1.0` bleibt `1.0`. Lässt sich eine Zahl nicht exakt als double halten, sagt ein Hinweis, dass `JSON.parse` in JavaScript sie verändern würde ([RFC 8259, Abschnitt 6](https://www.rfc-editor.org/rfc/rfc8259.html#section-6)). Schlüssel behalten ihre Reihenfolge, solange {{ui:options.sortKeys}} nicht eingeschaltet ist. Ein Schlüssel, der sich wiederholt, bleibt erhalten und wird gemeldet: Parser sind sich uneins, welcher gewinnt ([RFC 8259, Abschnitt 4](https://www.rfc-editor.org/rfc/rfc8259.html#section-4)).

### Was ist der Unterschied zwischen {{ui:options.format}} und {{ui:options.minify}}? {#faq.modes}

{{ui:options.format}} gibt das JSON eingerückt aus: standardmäßig {{facts.defaults.indent}} oder in {{ui:options.indent}} {{ui:indents.spaces4}} oder {{ui:indents.tab}}. {{ui:options.minify}} entfernt jedes Leerzeichen und jeden Zeilenumbruch, den die Syntax nicht braucht, und ergibt eine Zeile. Beide prüfen das JSON auf dieselbe Weise und übernehmen Zahlen, Strings und ihre Escapes wie geschrieben.

### Wie groß darf ein JSON sein? {#faq.limits}

Bis {{facts.limits.MAX_INPUT}} Zeichen; darüber sagt das Tool {{ui:messages.tooLarge max=MAX_INPUT}} Eine Datei mit mehr Byte wird nicht gelesen: {{ui:messages.fileTooLarge max=MAX_INPUT}} Bis {{facts.limits.LIVE_INPUT}} Zeichen werden bei jeder Änderung geprüft. Eine größere Eingabe sagt {{ui:messages.large}} und wird in einem Hintergrund-Worker verarbeitet, die Seite bleibt also bedienbar. Eine Verschachtelung tiefer als {{facts.limits.MAX_DEPTH}} Ebenen beendet die Prüfung.

### Wird das eingefügte JSON irgendwohin gesendet? {#faq.sent}

Nein. Das Tool formatiert und prüft im Browser-Tab, sein Code stellt keine Netzwerkanfrage, es funktioniert also auch offline. Mit Pro speichert der Verlauf in diesem Browser, woran Sie arbeiten, und behält JSON im Klartext: Ein Master-Passwort verschlüsselt es nicht.

### Kann es JSON gegen ein Schema validieren? {#faq.schema}

Nein, dieses Tool prüft nur die Syntax. {{tool:json-schema}} prüft JSON gegen ein JSON Schema.

### Welchem Standard folgt es? {#faq.standard}

[RFC 8259](https://www.rfc-editor.org/rfc/rfc8259.html), dem JSON-Standard. Seine Hinweise nennen die Abschnitte, auf denen sie beruhen: Eine Byte-Order-Mark am Anfang wird mit {{ui:notes.bom}} übersprungen

### Gibt es einen JSON-Formatierer als Chrome-Erweiterung? {#faq.extension}

Ja: DevTab.Dev. Fügen Sie die Erweiterung im Chrome Web Store zu Chrome, in Microsoft Edge Add-ons zu Edge oder in Firefox Add-ons zu Firefox hinzu, und derselbe JSON-Formatierer öffnet sich im neuen Tab, offline, ohne dass etwas irgendwohin gesendet wird.

## Verwandte Tools {#related}

{{facts.related}}

{{facts.checked}}
