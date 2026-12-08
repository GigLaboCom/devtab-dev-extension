---
title: Regulären Ausdruck testen, Regex-Tester
description: 'Regulären Ausdruck testen an Ihrem Text: Treffer markiert, Gruppen nach Nummer und Name, dazu Ersetzen. JavaScript-Regex im Tab, nichts wird gesendet.'
draft: true
keywords: [regulären ausdruck testen, regex tester, regexp tester, regulärer ausdruck testen, javascript regex, regex online, regex ersetzen, benannte gruppen]
params:
  keyphrases: [regex tester, regulärer ausdruck testen]
---

# Regulären Ausdruck testen: Regex-Tester für JavaScript

{{facts.summary}}

{{media.demo}}

Das Werkzeug RegExp führt einen regulären Ausdruck auf einem Text aus und zeigt jeden Treffer, die Gruppen jedes Treffers
und auf Wunsch den Text nach einer Ersetzung. Es läuft im Browser-Tab und funktioniert offline: Muster und Text werden
nie irgendwohin gesendet.

Der Ausdruck ist der des Browsers: Was JavaScripts `new RegExp` in diesem Browser akzeptiert, funktioniert hier, und
sonst nichts. Andere Dialekte (PCRE, Python, Java) werden nicht nachgebildet.

## So funktioniert es {#how}

Schreiben Sie das Muster ohne Schrägstriche in {{ui:panes.pattern}} und fügen Sie den Text in {{ui:panes.testText}} ein.
Mit den Schaltflächen neben {{ui:options.flags}} schalten Sie die Flags ein und aus. Das Muster wird beim Tippen geprüft:
Ein Syntaxfehler erscheint sofort unter dem Feld.

Die Treffer erscheinen einen Moment nach der letzten Änderung: markiert in {{ui:panes.matchesInText}} und aufgelistet in
{{ui:panes.matches}} mit Zeile, Spalte und Bereich. Wählen Sie an einer der beiden Stellen einen Treffer, um seine
Gruppen in {{ui:panes.groups}} zu sehen, nach Nummer und nach Name. Eine Gruppe, die am Treffer nicht beteiligt war,
zeigt {{ui:table.noMatch}}.

Der Abgleich läuft in einem Hintergrund-Worker. Ein Muster, das für den Text zu lange braucht, etwa `(a+)+`, wird
angehalten, und die Seite reagiert weiter; einmal können Sie es länger laufen lassen.

Schalten Sie {{ui:options.replace}} ein, um eine Ersetzung zu schreiben: `$1` oder `$<name>` ist eine Gruppe, `$&` der
ganze Treffer. Das Ergebnis erscheint darunter. {{ui:options.copyRegex}} kopiert das Muster als Literal,
`/source/flags`; {{ui:options.copyMatches}} kopiert alle Treffer, einen pro Zeile.

## Schritt für Schritt {#steps}

### Daten finden und umordnen {#tour.main}

1. Text einfügen. {#step.main.text}
2. Schreiben Sie ein Muster: Beide Daten sind markiert. {#step.main.pattern}
3. Wählen Sie den zweiten Treffer, um seine Gruppen zu sehen. {#step.main.select}
4. Bei eingeschaltetem {{ui:options.replace}} setzt $3.$2.$1 den Tag nach vorn. {#step.main.replacement}

### Benannte Gruppen {#tour.named}

1. Benannte Gruppen zeigen ihre Namen in {{ui:panes.groups}}. {#step.named.pattern}
2. In der Ersetzung holen $<host> und $<user> die Gruppen nach Namen. {#step.named.replacement}

### Ein Muster, das zu lange braucht {#tour.stopped}

{{media.shot.stopped}}

1. Ein Muster mit endlosem Backtracking wird angehalten, die Seite reagiert weiter. {#step.stopped.pattern}

## Einstellungen {#settings}

{{facts.settings}}

- Die Flags des Ausdrucks: {{ui:flags.g}}, {{ui:flags.i}}, {{ui:flags.m}}, {{ui:flags.s}}, {{ui:flags.u}},
  {{ui:flags.v}} und {{ui:flags.y}}. `u` und `v` können nicht zusammen aktiv sein: Wer das eine einschaltet, schaltet das
  andere aus. {#setting.flags}
- Zeigt das Ersetzungsfeld und das Ergebnis der Ersetzung. {#setting.replace}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Fragen und Antworten {#faq}

### Welchen Regex-Dialekt verwendet es? {#faq.flavor}

Den von JavaScript, so wie ihn der Browser hat, in dem Sie es ausführen: Das Muster geht an das `RegExp` des Browsers
([ECMAScript, RegExp objects](https://tc39.es/ecma262/#sec-regexp-regular-expression-objects)), und darüber wird nichts
geparst oder nachgebildet. Benannte Gruppen `(?<name>…)`, Lookahead und Lookbehind funktionieren. Neuere Syntax, etwa
derselbe Gruppenname in zwei Zweigen oder Modifikatoren wie `(?i:…)`, funktioniert dort, wo der Browser sie kennt; ein
älterer Browser lehnt sie mit seiner eigenen Fehlermeldung ab. Syntax von PCRE, Python oder Java, die JavaScript nicht
hat, ist hier ein Fehler oder bedeutet etwas anderes.

### Was bewirken die Flags? {#faq.flags}

Es sind die Flags von JavaScript
([MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Regular_expressions#advanced_searching_with_flags)):

- `g`, {{ui:flags.g}}: jeder Treffer. Ohne es findet das Werkzeug nur den ersten Treffer, und eine Ersetzung ändert nur
  diesen. Es ist standardmäßig eingeschaltet. Jede Suche beginnt wieder am Textanfang, sodass das `lastIndex` einer
  früheren Suche nie übernommen wird, wie es im Code passiert, wenn ein `RegExp` mit `g` wiederverwendet wird.
- `i`, {{ui:flags.i}}: Groß- und Kleinschreibung spielt keine Rolle.
- `m`, {{ui:flags.m}}: `^` und `$` treffen am Anfang und am Ende jeder Zeile, nicht nur des ganzen Textes.
- `s`, {{ui:flags.s}}: Der Punkt `.` trifft auch einen Zeilenumbruch.
- `u`, {{ui:flags.u}}: Das Muster arbeitet mit ganzen Zeichen, ein Emoji ist also ein Zeichen, und `\p{…}` ist eine
  Unicode-Eigenschaft.
- `v`, {{ui:flags.v}}: `u` und mehr: Mengenoperationen in Klassen, etwa `[\p{L}--[a-z]]`
  ([MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp/unicodeSets#description)).
  `u` und `v` schließen sich aus: Wer das eine einschaltet, schaltet das andere aus.
- `y`, {{ui:flags.y}}: Jeder Treffer muss genau dort beginnen, wo der vorige endete, ab Textanfang; die Suche endet an der
  ersten Lücke
  ([MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp/sticky#description)).

### Was bedeuten die Fehlermeldungen? {#faq.errors}

Ein Fehler im Muster ist die eigene Meldung des Browsers, die schon beim Tippen unter dem Feld erscheint, ohne den
Anfang `Invalid regular expression: /…/:`. In Chrome sagt zum Beispiel `a**` `Nothing to repeat`, `(` sagt
`Unterminated group`, `a)` sagt `Unmatched ')'` und `[a` sagt `Unterminated character class`: ein Quantor ohne etwas
davor, eine Gruppe oder Klasse, die nicht geschlossen ist. Die eigenen Meldungen des Werkzeugs:

- {{ui:errors.patternTooLong max=MAX_PATTERN}}
- {{ui:messages.textTooLong max=MAX_TEXT}}
- {{ui:messages.resultTooLarge max=MAX_RESULT}} Die Treffer werden weiterhin gezeigt; nur die Ersetzung nicht.

### Warum wurde mein Muster angehalten? {#faq.stopped}

Der Abgleich läuft in einem Hintergrund-Worker. Dauert er länger als {{facts.limits.TIMEOUT_MS}} Millisekunden, wird der
Worker angehalten und das Werkzeug sagt es, sodass ein Muster die Seite nie einfrieren kann. Meist ist es
katastrophales Backtracking: Verschachtelte Quantoren wie `(a+)+` probieren eine Zahl von Wegen aus, die mit dem Text
exponentiell wächst. Eine Schaltfläche lässt dasselbe Muster einmal bis zu {{facts.limits.LONG_TIMEOUT_MS}} Millisekunden
laufen; Ihre nächste Änderung kehrt zur kurzen Grenze zurück. Das Muster selbst wird bei jeder Änderung sofort geprüft:
Es wird geparst, nicht ausgeführt, sodass auch ein solches Muster seine Fehler schon beim Tippen zeigt.

### Wie verwende ich Gruppen in der Ersetzung? {#faq.replace}

Schalten Sie {{ui:options.replace}} ein. In {{ui:panes.replaceWith}} ist `$1` bis `$99` eine Gruppe nach Nummer,
`$<name>` eine Gruppe nach Name, `$&` der ganze Treffer, `` $` `` der Text vor dem Treffer, `$'` der Text danach und `$$`
ein Dollarzeichen, so wie JavaScripts `replace` sie liest
([ECMAScript, GetSubstitution](https://tc39.es/ecma262/#sec-getsubstitution);
[MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/replace#specifying_a_string_as_the_replacement)).
Eine Gruppe, die am Treffer nicht beteiligt war, ergibt nichts. `$10` mit nur einer Gruppe ist Gruppe 1 und eine `0`.
`\n` ist ein Backslash und ein `n`, kein Zeilenumbruch: Drücken Sie die Eingabetaste, um einen einzufügen. Ohne `g` wird
nur der erste Treffer ersetzt.

### Kann ich eine Regex mit Schrägstrichen einfügen, etwa /abc/gi? {#faq.literal}

Ja. Fügen Sie sie in ein leeres {{ui:panes.pattern}} ein, oder über dessen ganzen Text, und das Werkzeug nimmt das Muster
zwischen den Schrägstrichen und schaltet die Flags dahinter ein: {{ui:hints.pasted}} Waren die Schrägstriche als Teil des
Musters gemeint, setzt {{ui:options.keepAsPasted}} den Text so zurück, wie Sie ihn eingefügt haben. Von Hand getippt,
steht das Muster ohne Schrägstriche. {{ui:options.copyRegex}} geht den umgekehrten Weg: Es kopiert `/pattern/flags`,
bereit für JavaScript-Code.

### Warum trifft \p{L} keine Buchstaben? {#faq.property}

{{ui:hints.property}} Schalten Sie `u` oder `v` ein, dann trifft `\p{L}` jeden Buchstaben und `\p{Script=Cyrillic}` jeden
kyrillischen
([MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Regular_expressions/Unicode_character_class_escape#description)).

### Warum zählen die Positionen ein Emoji als zwei? {#faq.positions}

Positionen und Spalten werden in UTF-16-Code-Einheiten gezählt, wie JavaScript sie zählt, und ein Zeichen außerhalb der
Basic Multilingual Plane, etwa die meisten Emoji, belegt zwei
([MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String#utf-16_characters_unicode_code_points_and_grapheme_clusters)).
Ohne `u` oder `v` nimmt der Punkt die Hälfte eines solchen Zeichens, und das Werkzeug warnt: {{ui:hints.splitsPair}}
Zeilen werden allein am Zeilenvorschub gezählt.

### Wie groß darf der Text sein? {#faq.limits}

Ein Muster bis zu {{facts.limits.MAX_PATTERN}} Zeichen und ein Text bis zu {{facts.limits.MAX_TEXT}}. Die ersten
{{facts.limits.MAX_MATCHES}} Treffer werden gefunden und markiert, und die Statuszeile sagt, wenn es mehr gibt; die
Tabelle listet die ersten {{facts.limits.MAX_TABLE_ROWS}} davon. Eine Ersetzung geht dennoch über jeden Treffer, auch
über die nicht aufgelisteten, und ihr Ergebnis darf bis zu {{facts.limits.MAX_RESULT}} Zeichen lang sein.

### Wird mein Text irgendwohin gesendet? {#faq.sent}

Nein. Das Muster läuft in einem Worker des Browser-Tabs, und der Code des Werkzeugs sendet keine Netzwerkanfrage, daher
funktioniert es auch offline. Mit Pro speichert der Verlauf Muster, Flags, Text und Ersetzung in diesem Browser, im
Klartext: Ein Master-Passwort verschlüsselt sie nicht.

## Ähnliche Werkzeuge {#related}

{{facts.related}}

{{facts.checked}}
