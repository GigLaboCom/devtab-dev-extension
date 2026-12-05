---
title: 'String maskieren: JSON, JS, Python, C'
description: 'Text für ein String-Literal maskieren oder \n, \" und \u wieder in Text umwandeln, nach den Regeln von JSON, JavaScript, Python oder C. Nichts verlässt den Tab.'
draft: true
keywords: [string escapen, string unescape, json escape, json unescape, backslash escape, string literal, anführungszeichen escapen, escape sequenzen]
params:
  keyphrases: [string escapen, json escape]
---

# String maskieren und Maskierung aufheben

{{facts.summary}}

{{media.demo}}

{{facts.title}} schreibt Text als Inhalt eines String-Literals oder liest ein Literal wieder als Text. Zeilenumbrüche,
Tabulatoren, Anführungszeichen und Backslashes erhalten die Escape-Sequenzen der gewählten Sprache, und ein Fehler nennt
Zeile und Spalte der falschen Sequenz.

Das Tool arbeitet im Browser-Tab, auch offline: Der Text wird nirgendwohin gesendet.

## So funktioniert es {#how}

Wählen Sie {{ui:options.escape}} oder {{ui:options.unescape}} und den {{ui:options.dialect}}: JSON, JavaScript, Python
oder C / C++. Jeder hat seine eigenen Escape-Sequenzen, und das Ergebnis ist das, was die Sprache selbst schreiben oder
lesen würde. Tippen oder fügen Sie den Text in {{ui:panes.input}} ein; das Ergebnis erscheint während der Eingabe in
{{ui:panes.result}}.

Im Modus {{ui:options.unescape}} ist eine Sequenz, die der Dialekt nicht kennt, ein Fehler; er steht unter der Eingabe
mit Zeile und Spalte, und das Ergebnis bleibt leer. Gibt es die Sequenz in einem anderen Dialekt, nennt die Meldung
diesen. Python behält eine unbekannte Sequenz samt Backslash, wie Python selbst, und ein Hinweis unter dem Ergebnis sagt
das.

{{ui:options.swap}} verschiebt das Ergebnis in die Eingabe und wechselt in den anderen Modus, damit Sie prüfen können,
ob derselbe Text zurückkommt. Eingaben bis {{facts.limits.LIVE_INPUT}} Zeichen werden während der Eingabe verarbeitet;
größere einen Moment nach der letzten Eingabe, in einem Hintergrund-Worker. Das Tool nimmt bis zu
{{facts.limits.MAX_INPUT}} Zeichen.

## Schritt für Schritt {#steps}

### Text maskieren und zurückholen {#tour.main}

1. Text einfügen: Zeilenumbruch und Anführungszeichen sind für einen JSON-String maskiert. {#step.main.paste}
2. {{ui:options.nonAscii}} schreibt € als `€`. {#step.main.ascii}
3. {{ui:options.swap}} hebt die Maskierung auf: derselbe Text wie am Anfang. {#step.main.swap}

### Eine unvollständige Sequenz {#tour.unescape}

{{media.shot.error}}

1. `\u` braucht vier Hex-Ziffern: Der Fehler nennt Zeile und Spalte. {#step.unescape.broken}
2. Fehlende Ziffer ergänzen: das Ergebnis erscheint. {#step.unescape.fix}

## Einstellungen {#settings}

{{facts.settings}}

- {{ui:options.escape}} macht aus Text den Inhalt eines Literals. {{ui:options.unescape}} liest ein Literal wieder als
  Text. {#setting.mode}
- Wessen Regeln gelten: welche Sequenzen geschrieben und welche gelesen werden. {#setting.dialect}
- Im Modus {{ui:options.escape}} das Anführungszeichen, das einen Backslash erhält und mit {{ui:options.withQuotes}} um
  das Ergebnis gesetzt wird. Nur JavaScript und Python haben eine Wahl; ein neuer Dialekt beginnt mit dem doppelten
  Anführungszeichen. {#setting.quote}
- Im Modus {{ui:options.escape}} wird jedes Zeichen über U+007F als Escape-Sequenz geschrieben, das Ergebnis ist also
  reines ASCII. {#setting.nonAscii}
- {{ui:options.escape}} setzt Anführungszeichen um das Ergebnis. {{ui:options.unescape}} erwartet die Eingabe in
  Anführungszeichen und entfernt sie. {#setting.withQuotes}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Vom neuen Tab aus {#new-tab}

{{facts.newTab}}

## Fragen und Antworten {#faq}

### Welche Zeichen maskiert JSON? {#faq.json}

Ein JSON-String muss das Anführungszeichen, den Backslash und die Steuerzeichen U+0000 bis U+001F maskieren
([RFC 8259, Abschnitt 7](https://www.rfc-editor.org/rfc/rfc8259.html#section-7)). Mit JSON im Modus
{{ui:options.escape}} schreibt das Tool `\"`, `\\`, die Kurzformen `\b`, `\f`, `\n`, `\r` und `\t` sowie `\u` mit vier
Hex-Ziffern für die übrigen Steuerzeichen, etwa `\u0007`. Alles andere bleibt, wie es ist: Das Ergebnis ist das, was
[JSON.stringify](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/JSON/stringify) in
JavaScript zwischen seinen Anführungszeichen schreibt. {{ui:options.withQuotes}} setzt die Anführungszeichen darum.

### Warum wird der Schrägstrich manchmal maskiert? {#faq.slash}

JSON erlaubt `\/`, verlangt es aber nicht: `/` gehört nicht zu den Zeichen, die maskiert werden müssen
([RFC 8259, Abschnitt 7](https://www.rfc-editor.org/rfc/rfc8259.html#section-7)). Das Tool schreibt nie `\/`, und im
Modus {{ui:options.unescape}} liest es `\/` als `/`, in JSON und in JavaScript. Python behält `\/` samt Backslash, und
C / C++ kennt es nicht.

### Wie schreibe ich € oder ein Emoji als Escape-Sequenz? {#faq.unicode}

Schalten Sie {{ui:options.nonAscii}} ein: Jedes Zeichen über U+007F wird zur Escape-Sequenz, und das Ergebnis ist
reines ASCII: Mit JSON wird € zu `€`. Jeder Dialekt schreibt `café 😀` auf seine Weise:

- JSON und JavaScript: `café 😀`. Ein Zeichen über U+FFFF sind zwei `\u`-Sequenzen, ein Surrogatpaar.
- Python: `caf\xe9 \U0001f600`.
- C / C++: `caf\303\251 \360\237\230\200`, die UTF-8-Bytes des Zeichens oktal.

Im Modus {{ui:options.unescape}} liest das Tool diese Sequenzen wieder als Zeichen.

### Was bedeutet „unknown escape“? {#faq.unknown}

Die Eingabe hat einen Backslash vor einem Zeichen, für das der gewählte Dialekt keine Escape-Sequenz kennt. Der Fehler
nennt Zeile, Spalte und die Sequenz und sagt, in welchem anderen Dialekt sie gültig ist: `\x41` mit JSON ergibt
`unknown escape "\x" in JSON. It is an escape in JavaScript, Python, C / C++.` JSON kennt nur `\"`, `\\`, `\/`, `\b`,
`\f`, `\n`, `\r`, `\t` und `\u` mit vier Hex-Ziffern ([RFC 8259, Abschnitt 7](https://www.rfc-editor.org/rfc/rfc8259.html#section-7)),
also ist `\'` in JSON ein Fehler. Auch C / C++ lehnt eine unbekannte Sequenz ab. JavaScript liest jedes andere Zeichen
nach einem Backslash als das Zeichen selbst, also ist `\q` ein `q`
([ECMA-262, String Literals](https://tc39.es/ecma262/#sec-literals-string-literals)).

### Warum behält Python eine unbekannte Sequenz samt Backslash? {#faq.python}

Python selbst behält eine Sequenz, die es nicht kennt, unverändert: `\d` bleibt ein Backslash und ein `d`. Das Tool
macht es ebenso, und ein Hinweis unter dem Ergebnis listet die behaltenen Sequenzen auf, damit Sie sie sehen.

### Was bedeuten die anderen Fehlermeldungen? {#faq.messages}

Jeder Fehler nennt Zeile und Spalte des Backslashes, und das Ergebnis bleibt leer, bis er behoben ist.

- {{ui:errors.u4}}: Auf `\u` folgen weniger als vier Hex-Ziffern, etwa `\u00e`.
- {{ui:errors.loneBackslash}}: Das letzte Zeichen ist ein Backslash, hinter dem nichts zu maskieren ist.
- {{ui:errors.jsonLineBreak}}: JavaScript, Python und C / C++ lesen einen Backslash vor einem Zeilenumbruch als
  Zeilenfortsetzung; JSON nicht.
- {{ui:errors.octalJs}}: `\101` oder `\8` in JavaScript, wo oktale Sequenzen nicht erlaubt sind.
- {{ui:errors.u8}}: In Python und C / C++ nimmt `\U` genau acht Hex-Ziffern, etwa `\U0001F600`.
- {{ui:errors.named}}: Pythons `\N{BULLET}` benennt ein Zeichen, und das Tool kann Namen nicht lesen.
- {{ui:errors.xByte}} und {{ui:errors.octalByte}}: In C / C++ ist eine solche Sequenz ein Byte.
- Ist {{ui:options.withQuotes}} im Modus {{ui:options.unescape}} eingeschaltet, ist eine Eingabe ein Fehler, die nicht
  mit demselben Anführungszeichen des Dialekts beginnt und endet.

### Wie unterscheiden sich die Sequenzen von JSON, JavaScript, Python und C? {#faq.dialects}

Jeder Dialekt schreibt, was die Sprache selbst schreibt:

- JSON: nur die Sequenzen, die JSON hat, und das doppelte Anführungszeichen.
- JavaScript: zusätzlich `\v`, `\0` und `\x` mit zwei Hex-Ziffern für andere Steuerzeichen; das Anführungszeichen kann
  {{ui:quotes.double}}, {{ui:quotes.single}} oder {{ui:quotes.backtick}} sein, und in einem Template wird auch `${`
  maskiert.
- Python: von den Kurzformen nur `\t`, `\n` und `\r` sowie `\x` für die übrigen Steuerzeichen; das Anführungszeichen
  kann {{ui:quotes.double}} oder {{ui:quotes.single}} sein.
- C / C++: die Kurzformen samt `\a`, andere Steuerzeichen als drei Oktalziffern und das doppelte Anführungszeichen.

Im Modus {{ui:options.unescape}} lesen die Dialekte auch unterschiedlich: siehe die unbekannten Sequenzen oben.

### Was ist der Unterschied zwischen {{ui:options.escape}} und {{ui:options.unescape}}? {#faq.modes}

{{ui:options.escape}} macht aus Text den Inhalt eines String-Literals; es nimmt jeden Text und kennt keine Fehler.
{{ui:options.unescape}} liest ein Literal wieder als Text und nennt die erste Sequenz, die es nicht lesen kann.
{{ui:options.swap}} setzt das Ergebnis in die Eingabe und wechselt in den anderen Modus: Der Text kommt unverändert
zurück.

### Wird der eingefügte Text irgendwohin gesendet? {#faq.sent}

Nein. Das Tool maskiert und hebt die Maskierung im Browser-Tab auf, sein Code stellt keine Netzwerkanfrage, es
funktioniert also auch offline. Im Modus {{ui:options.unescape}} liest das Tool die Sequenzen selbst: Ihr Text wird nie
als Code ausgeführt. Mit Pro speichert der Verlauf Text, Optionen und Ergebnis in diesem Browser, unverschlüsselt: Ein
Master-Passwort verschlüsselt sie nicht.

### Wie viel Text verarbeitet es? {#faq.limits}

Bis zu {{facts.limits.MAX_INPUT}} Zeichen; darüber sagt das Tool {{ui:messages.tooLarge max=MAX_INPUT}} Bis zu
{{facts.limits.LIVE_INPUT}} Zeichen werden während der Eingabe verarbeitet. Eine größere Eingabe wird einen Moment nach
der letzten Eingabe in einem Hintergrund-Worker verarbeitet, die Seite reagiert also weiter.

## Ähnliche Tools {#related}

{{facts.related}}

{{facts.checked}}
