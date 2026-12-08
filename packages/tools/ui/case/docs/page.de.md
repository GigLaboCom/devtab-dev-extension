---
title: Groß- und Kleinschreibung umwandeln
description: 'Groß- und Kleinschreibung umwandeln: Namen und Text zeilenweise in camelCase, PascalCase, snake_case, kebab-case, Title Case und mehr, im Browser-Tab.'
draft: true
keywords: [groß- und kleinschreibung umwandeln, case converter, camelcase umwandeln, snake case konverter, kebab case, pascal case, title case, groß und kleinschreibung umwandeln, schreibweise ändern]
params:
  keyphrases: [case converter, camelcase in snake_case]
---

# Groß- und Kleinschreibung umwandeln: camelCase, snake_case

{{facts.summary}}

{{media.demo}}

{{facts.title}} zeigt einen Namen oder einen Text gleichzeitig in dreizehn Schreibweisen, von camelCase bis UPPER CASE,
jede mit eigener Schaltfläche {{kit:copy.copy}}. Es gibt nichts zu wählen: einfügen und die benötigte Form kopieren.

Es arbeitet im Browser-Tab, auch offline: Der Text wird nirgendwohin gesendet.

## So funktioniert es {#how}

Tippen oder fügen Sie Text in {{ui:panes.text}} ein. Jede Zeile wird für sich umgewandelt, eine Liste von Namen bleibt
also eine Liste. Ein Name wird an Leerzeichen, an Satzzeichen, an `_ - . /` und an Wechseln der Schreibweise in Wörter
zerlegt; Großbuchstaben hintereinander bleiben ein Wort, also ist `XMLHttpRequest` `XML`, `Http` und `Request`, und eine
Ziffer bleibt beim Wort davor.

Die aus Wörtern gebauten Formen lassen die Satzzeichen zwischen den Wörtern weg. lower case und UPPER CASE ändern nur die
Buchstaben und lassen alles andere, wie es ist. Eine Zeile ohne Wörter ergibt eine leere Form, und ihr
{{kit:copy.copy}} ist ausgeschaltet.

Text bis {{facts.limits.LIVE_INPUT}} Zeichen wird während der Eingabe umgewandelt; größerer einen Moment nach der letzten
Eingabe. Das Tool nimmt bis zu {{facts.limits.MAX_INPUT}} Zeichen.

## Schritt für Schritt {#steps}

### Einen Namen umwandeln {#tour.main}

1. Namen einfügen: Alle Schreibweisen erscheinen auf einmal, untereinander. {#step.main.paste}
2. Title Case lässt ein Wort in Großbuchstaben, wie es ist: `XML Http Request`. {#step.main.title}
3. Jede Schreibweise: {{kit:copy.copy}}. {#step.main.copy}

### Eine Liste umwandeln {#tour.lines}

{{media.shot.lines}}

1. Mehrere Namen einfügen, einen pro Zeile: Jede Zeile wird für sich umgewandelt. {#step.lines.paste}
2. {{kit:copy.copy}} nimmt jede Zeile der Form. {#step.lines.copy}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Fragen und Antworten {#faq}

### Was ist der Unterschied zwischen camelCase, PascalCase, snake_case und kebab-case? {#faq.cases}

Sie verbinden dieselben Wörter auf verschiedene Weise. Für `user id`:

- {{logic:camelCase}}: das erste Wort klein, die übrigen mit Großbuchstaben, nichts dazwischen: `userId`.
- {{logic:PascalCase}}: jedes Wort mit Großbuchstaben: `UserId`.
- {{logic:snake_case}} und {{logic:CONSTANT_CASE}}: Wörter mit `_` verbunden, klein oder groß: `user_id`, `USER_ID`.
- {{logic:kebab-case}}, {{logic:UPPER-KEBAB-CASE}} und {{logic:Train-Case}}: Wörter mit `-` verbunden: `user-id`,
  `USER-ID`, `User-Id`.
- {{logic:dot.case}} und {{logic:path/case}}: Wörter mit `.` oder `/` verbunden: `user.id`, `user/id`.
- {{logic:Title Case}} und {{logic:Sentence case}}: Wörter mit Leerzeichen, für Text: `User Id`, `User id`.
- {{logic:lower case}} und {{logic:UPPER CASE}}: die ganze Zeile, nur mit geänderten Buchstaben.

Das Tool zeigt alle gleichzeitig.

### Wie zerlegt es einen Namen in Wörter? {#faq.words}

An Leerzeichen, an Satzzeichen, an `_ - . /` und an Wechseln der Schreibweise: `firstName` ist `first` und `Name`.
Großbuchstaben hintereinander sind ein Wort, und der letzte von ihnen beginnt das nächste Wort, wenn ein Kleinbuchstabe
folgt: `XMLHttpRequest` ist `XML`, `Http` und `Request`. Eine Ziffer bleibt bei den Buchstaben davor: `base64Encode` ist
`base64` und `Encode`, und `v2Api` ist `v2` und `Api`. Trennzeichen am Anfang oder Ende oder mehrere hintereinander
ergeben keine leeren Wörter, also ergibt `_private` `private`.

### Was passiert mit Akronymen wie ID oder HTTP? {#faq.acronyms}

In den Formen für Code wird ein Akronym zu einem Wort wie die anderen: `getID` ergibt `getId` in {{logic:camelCase}} und
`get_id` in {{logic:snake_case}}; `HTTPServer` ergibt `httpServer` und `HttpServer`. {{logic:Title Case}} und
{{logic:Sentence case}} behalten ein Akronym in Großbuchstaben: `Get ID`, `HTTP server`. Eine ganz in Großbuchstaben
geschriebene Zeile bleibt nicht so: `USE HTTP` ergibt `Use Http` in {{logic:Title Case}}.

### Welche Wörter lässt Title Case klein? {#faq.title}

Innerhalb einer Zeile die Artikel `a`, `an` und `the`; die Konjunktionen `and`, `but`, `or`, `nor`, `for`, `so` und
`yet`; und die kurzen Präpositionen `as`, `at`, `by`, `in`, `of`, `off`, `on`, `per`, `to`, `up`, `via` und `vs`. Das
erste und das letzte Wort erhalten immer einen Großbuchstaben: `of mice and men` ergibt `Of Mice and Men`.
{{logic:Sentence case}} schreibt nur das erste Wort groß und setzt keinen Punkt.

### Kann ich camelCase zurück in snake_case umwandeln? {#faq.back}

Ja: Fügen Sie den camelCase-Namen ein, und {{logic:snake_case}} ist unter den Formen. Manche Namen kommen nicht genau
zurück, weil das Verbinden von Wörtern ohne Zeichen dazwischen verliert, wo sie sich trafen: `a b c` in
{{logic:camelCase}} ist `aBC`, was zurückgelesen `a` und `BC` ergibt, und `version 2` ist `version2`, ein Wort.

### Kann es eine Liste von Namen auf einmal umwandeln? {#faq.lines}

Ja. Jede Zeile wird für sich umgewandelt, und die Zeilenumbrüche bleiben, wo sie waren, eine Liste bleibt also eine
Liste. Leere Zeilen bleiben ebenfalls; in den aus Wörtern gebauten Formen entfallen Leerzeichen am Zeilenanfang.
{{kit:copy.copy}} nimmt jede Zeile der Form.

### Was passiert mit Apostrophen, Satzzeichen und Emoji? {#faq.punctuation}

Die aus Wörtern gebauten Formen behalten nur die Wörter. Ein Apostroph in einem Wort bleibt in {{logic:Title Case}} und
{{logic:Sentence case}} und entfällt in den Formen für Code: `don't` ergibt `DONT` in {{logic:CONSTANT_CASE}}. Ein Emoji
oder ein anderes Zeichen zwischen Buchstaben trennt Wörter: `foo😀bar` ergibt `fooBar`. {{logic:lower case}} und
{{logic:UPPER CASE}} ändern nur die Buchstaben und behalten alles andere, Emoji eingeschlossen.

### Funktioniert es mit anderen als englischen Buchstaben? {#faq.unicode}

Ja. Buchstaben jeder Schrift sind Wortzeichen, also ergibt `привет мир` in {{logic:camelCase}} `приветМир`. Buchstaben
werden nach den Unicode-Abbildungen für Groß- und Kleinschreibung geändert, in jeder Sprache gleich
([ECMA-262, String.prototype.toLowerCase](https://tc39.es/ecma262/#sec-string.prototype.tolowercase)): `istanbul` ergibt
`ISTANBUL`, nicht das türkische `İSTANBUL`, und das griechische `ΟΣ` ergibt `Ος` mit seinem Schluss-Sigma. Buchstaben ohne
Groß- und Kleinschreibung, etwa Chinesisch, werden nicht nach Schreibweise zerlegt.

### Wird der eingefügte Text irgendwohin gesendet? {#faq.sent}

Nein. Das Tool wandelt im Browser-Tab um, und sein Code stellt keine Netzwerkanfrage, es funktioniert also auch offline.
Mit Pro speichert der Verlauf den getippten oder eingefügten Text und die kopierte Schreibweise in diesem Browser; die
umgewandelten Formen werden nie gespeichert, sie werden aus dem Text neu berechnet.

### Wie viel Text verarbeitet es? {#faq.limits}

Bis zu {{facts.limits.MAX_INPUT}} Zeichen; darüber sagt das Tool {{ui:messages.tooLarge max=MAX_INPUT}} Bis zu
{{facts.limits.LIVE_INPUT}} Zeichen werden während der Eingabe umgewandelt, ein größerer Text einen Moment nach der
letzten Eingabe.

## Ähnliche Tools {#related}

{{facts.related}}

{{facts.checked}}
