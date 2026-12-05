---
title: JSON-Schema-Validator und -Generator
description: 'JSON gegen ein JSON Schema (Draft 4 bis 2020-12) im Browser-Tab prüfen, jeden Verstoß direkt sehen oder ein Schema aus Beispielen erzeugen. Offline.'
draft: true
keywords: [json schema validator, json schema prüfen, json schema generator, json schema erzeugen, json schema 2020-12, openapi schema]
params:
  keyphrases: [json schema validator, json schema generator]
---

# JSON-Schema-Validator und -Generator

{{facts.summary}}

{{media.demo}}

JSON Schema prüft ein JSON-Dokument gegen ein Schema und listet jeden Verstoß auf: wo er im Dokument liegt, was falsch
ist und welches Schlüsselwort des Schemas ihn meldet. Das Werkzeug kann es auch umgekehrt: Es schreibt ein Schema aus
einem oder mehreren Beispieldokumenten. Es läuft im Browser-Tab und funktioniert offline, und es lädt nie etwas nach:
Schemas, auf die ein `$ref` zeigt, fügen Sie auf der Seite ein.

Zahlen werden exakt verglichen: 0.3 ist ein Vielfaches von 0.1, und eine 20-stellige Zahl wird nicht gerundet. Kommt ein
Schlüssel im Dokument mehrfach vor, wird jeder Wert geprüft.

## So funktioniert es {#how}

Fügen Sie unter {{ui:options.validate}} das Schema in {{ui:panes.schema}} und das Dokument in {{ui:panes.document}} ein.
Es gibt keine Schaltfläche: Die Prüfung läuft einen Moment, nachdem Sie aufgehört haben zu tippen. Die Zeile unter dem
Schema nennt seinen Draft, gelesen aus `$schema`, oder aus {{ui:options.draftWithoutSchema}}, wenn das Schema keinen
angibt.

Zuerst wird das Schema gegen sein Metaschema geprüft. Hat es Fehler, stehen sie unter {{ui:panes.problems}}, und das
Dokument wird geprüft, sobald das Schema gültig ist.

Danach meldet das Werkzeug {{ui:messages.valid}} oder listet die {{ui:panes.violations}} auf. Jede Zeile enthält die
Stelle im Dokument (einen JSON Pointer mit Zeile und Spalte), einen Satz dazu, was zu ändern ist, und die Stelle des
Schlüsselworts im Schema. Bei einem gescheiterten `anyOf` oder `oneOf` steht darunter die Ursache in jedem Zweig. Ein
Klick auf die Stelle setzt dort den Cursor. {{ui:panes.copyViolations}} kopiert alle als Text, eine pro Zeile.

Ein `$ref` auf eine andere Datei wird nie geladen: Das Werkzeug nennt es nur. {{ui:options.addReferenced}} öffnet ein
Feld für dieses Schema; es wird über seine `$id` gefunden.

{{ui:options.generateSchema}} nimmt in {{ui:panes.samples}} einen oder mehrere JSON-Werte hintereinander (JSON Lines
funktioniert). Das Schema erhält die Typen, die es gesehen hat; eine Eigenschaft ist erforderlich, wenn jedes Beispiel
sie hat. {{ui:options.validateWithIt}} überträgt das Schema nach {{ui:options.validate}}.

Die Arbeit läuft in einem Hintergrund-Worker, die Seite bleibt also bedienbar. Eine Prüfung, die länger als
{{facts.limits.TIMEOUT_MS}} ms dauert, wird abgebrochen; eine Schaltfläche neben der Meldung startet sie noch einmal mit
einem längeren Limit.

## Schritt für Schritt {#steps}

### Finden, was ein Dokument verletzt {#tour.main}

1. Schema einfügen: Darunter steht der Draft. {#step.main.schema}
2. Dokument einfügen: Jeder Verstoß zeigt Ort und Korrektur. {#step.main.document}
3. Ein Klick auf die Stelle setzt den Cursor dorthin. {#step.main.place}
4. Wert korrigieren: Das Dokument ist gültig. {#step.main.fix}

### Ein Schema aus Beispielen erzeugen {#tour.generate}

{{media.shot.generated}}

1. Wählen Sie {{ui:options.generateSchema}}. {#step.generate.task}
2. Beispiele einfügen: Das Schema hat ihre Typen, Gemeinsames ist erforderlich. {#step.generate.samples}
3. {{ui:options.validateWithIt}} übernimmt es nach {{ui:options.validate}}. {#step.generate.validate}

## Einstellungen {#settings}

{{facts.settings}}

- {{ui:options.validate}} prüft ein Dokument gegen ein Schema; {{ui:options.generateSchema}} schreibt ein Schema aus
  Beispielen. {#setting.task}
- Der Draft für ein Schema ohne `$schema`. Ein Schema, das seinen Draft nennt, wird nach diesem Draft gelesen.
  {#setting.draft}
- Prüft `format` (Datumsangaben, E-Mail-Adressen, Hostnamen, IP-Adressen, URIs, UUIDs und weitere) statt es als Hinweis
  zu behandeln, in jedem Draft. {#setting.formats}
- Der Draft, für den das erzeugte Schema geschrieben wird: sein `$schema` und die Schlüsselwörter, die es verwenden
  darf. {#setting.inferDraft}
- Eine Stelle, die nur Strings mit höchstens {{facts.limits.MAX_ENUM}} verschiedenen Werten enthält, erhält ein `enum`
  (bei einem einzigen Wert ein `const`). {#setting.enums}
- Eine Stelle mit Strings, die ein Format gemeinsam haben, erhält dieses `format`. {#setting.inferFormats}
- Fügt jedem Objekt `"additionalProperties": false` hinzu. {#setting.closed}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Vom neuen Tab aus {#new-tab}

{{facts.newTab}}

## Fragen und Antworten {#faq}

### Warum ist mein Dokument gültig, obwohl ein Wert sein `format` verletzt? {#faq.format}

Weil `format` ein Hinweis bleibt, bis Sie die Prüfung verlangen: Der Standard schreibt vor, dass die Formatprüfung
standardmäßig ausgeschaltet sein muss
([JSON Schema 2020-12 Validation, Abschnitt 7.2.1](https://datatracker.ietf.org/doc/html/draft-bhutton-json-schema-validation-01#section-7.2.1)).
Schalten Sie {{ui:options.checkFormats}} ein, dann werden `date-time`, `date`, `time`, `duration`, `email`, `hostname`,
`ipv4`, `ipv6`, `uri`, `uuid`, `regex` und die übrigen Formate des Standards geprüft, in jedem Draft. Bei einem Schema,
dessen Metaschema das Vokabular für Format-Assertions nennt, werden die Formate auch bei ausgeschaltetem Schalter
geprüft. Ein Format, das der Standard nicht definiert, wird nie geprüft. Internationalisierte Hostnamen werden ohne die
Bidi-Regel aus [RFC 5893](https://www.rfc-editor.org/rfc/rfc5893.html) geprüft.

### Warum meldet es, eine Eigenschaft sei nicht erlaubt? {#faq.additional}

Zwei Schlüsselwörter verbieten Eigenschaften, und der Verstoß nennt dasjenige, das ihn ausgelöst hat.
`additionalProperties` sieht nur `properties` und `patternProperties` desselben Schemaobjekts
([JSON Schema 2020-12, Abschnitt 10.3.2.3](https://datatracker.ietf.org/doc/html/draft-bhutton-json-schema-01#section-10.3.2.3)):
Eine Eigenschaft, die in einem `allOf`-Zweig oder in einem Schema steht, auf das ein `$ref` zeigt, ist für dieses
Schlüsselwort zusätzlich. Ab 2019-09 sieht `unevaluatedProperties` jede Eigenschaft, die die an Ort und Stelle
angewandten Teilschemas ausgewertet haben, auch die aus `allOf` und `$ref`
([Abschnitt 11.3](https://datatracker.ietf.org/doc/html/draft-bhutton-json-schema-01#section-11.3)). Um ein
geschlossenes Schema mit `allOf` zu erweitern, schreiben Sie einmal oben `"unevaluatedProperties": false` statt
`"additionalProperties": false` in jeden Teil.

### Was bedeutet ein Verstoß gegen `oneOf` oder `anyOf`? {#faq.oneof}

Bei `anyOf` muss mindestens eines der Schemas passen, bei `oneOf` genau eines
([JSON Schema 2020-12, Abschnitt 10.2.1](https://datatracker.ietf.org/doc/html/draft-bhutton-json-schema-01#section-10.2.1)).
Passt ein Wert auf mehr als ein Schema eines `oneOf`, nennt der Verstoß die Anzahl und welche, gezählt ab 0 wie in der
Stelle des Schlüsselworts: Die Schemas überschneiden sich, und vielleicht war `anyOf` gemeint. Passt er auf keines,
stehen die Ursachen in jedem Zweig unter dem Verstoß. Hat nur ein Zweig den Typ des Werts, werden stattdessen dessen
eigene Verstöße gezeigt, denn diesen Zweig meinten Sie.

### Warum wird ein `$ref` nicht aufgelöst? {#faq.ref}

Das Werkzeug lädt nie ein Schema: Ein `$ref` auf eine andere Datei ist eine Kennung, und der Standard sagt, ein
Validator solle keine Netzwerkanfrage voraussetzen
([JSON Schema 2020-12, Abschnitt 8.2.3](https://datatracker.ietf.org/doc/html/draft-bhutton-json-schema-01#section-8.2.3)).
Ein solcher Verweis steht unter {{ui:panes.problems}} mit der `$id`, die das fehlende Schema haben muss. Drücken Sie
{{ui:options.addReferenced}}:
{{ui:messages.referencedHint}} Sie können bis zu {{facts.limits.MAX_REFERENCED}} hinzufügen. Zu einem referenzierten
Schema ohne `$id` meldet das Werkzeug {{ui:notes.noId}} Ein `$ref` im Schema, das auf nichts darin zeigt, ist ebenfalls
ein Problem des Schemas.

### Welche Drafts unterstützt es, und wie wählt es einen aus? {#faq.drafts}

[2020-12](https://datatracker.ietf.org/doc/html/draft-bhutton-json-schema-01),
[2019-09](https://datatracker.ietf.org/doc/html/draft-handrews-json-schema-02),
[Draft 7](https://datatracker.ietf.org/doc/html/draft-handrews-json-schema-01),
[Draft 6](https://datatracker.ietf.org/doc/html/draft-wright-json-schema-01) und
[Draft 4](https://datatracker.ietf.org/doc/html/draft-zyp-json-schema-04). Der Draft wird aus dem `$schema` des Schemas
gelesen, mit http oder https, mit oder ohne abschließendes `#`; ein Schema ohne `$schema` wird nach
{{ui:options.draftWithoutSchema}} gelesen, standardmäßig {{facts.defaults.draft}}. Die Zeile unter dem Schema sagt, um
welchen Draft es sich handelt und woher er stammt. Das Schema wird zuerst gegen das Metaschema dieses Drafts geprüft,
und seine Fehler stehen unter {{ui:panes.problems}}. Jeder verbindliche Test der offiziellen JSON-Schema-Test-Suite
besteht in allen fünf Drafts.

### Warum passt `pattern` auf einen Wert, auf den es nicht passen sollte? {#faq.pattern}

Ein Muster ist nicht verankert: `[a-z]+` passt auf `"abc1"`, weil ein Teil passt. Schreiben Sie `^[a-z]+$`, damit es auf
den ganzen Wert passt. Muster sind reguläre JavaScript-Ausdrücke mit dem Flag `u`
([JSON Schema 2020-12, Abschnitt 6.4](https://datatracker.ietf.org/doc/html/draft-bhutton-json-schema-01#section-6.4)).
Ein Muster, das kein gültiger regulärer Ausdruck ist, ist ein Problem des Schemas, mit der Begründung des Browsers.

### Warum meldet es, die Prüfung dauere zu lange? {#faq.slow}

Eine Prüfung, die länger als {{facts.limits.TIMEOUT_MS}} ms läuft, wird abgebrochen, damit die Seite bedienbar bleibt.
Die übliche Ursache ist ein `pattern` wie `(a+)+`, bei dem ein regulärer Ausdruck für manche Strings sehr lange
probiert. Die Schaltfläche neben der Meldung startet die Prüfung noch einmal mit einem Limit von
{{facts.limits.LONG_TIMEOUT_MS}} ms. Die Formatprüfungen brauchen Zeit proportional zur Länge des Strings.

### Wie groß dürfen Schema und Dokument sein? {#faq.limits}

Ein Schema und jedes referenzierte Schema bis zu {{facts.limits.MAX_SCHEMA}} Zeichen; ein Dokument oder Beispiele bis zu
{{facts.limits.MAX_DOCUMENT}}. Die Seite zeigt die ersten {{facts.limits.MAX_ROWS}} Verstöße, und
{{ui:panes.copyViolations}} kopiert bis zu {{facts.limits.MAX_VIOLATIONS}}; danach bricht die Liste ab und sagt es, und
ob das Dokument gültig ist, wird trotzdem entschieden.

### Werden mein Schema und mein Dokument irgendwohin gesendet? {#faq.sent}

Nein. Die Prüfung läuft in einem Hintergrund-Worker des Browser-Tabs, sein Code stellt keine Netzwerkanfrage, und ein
`$ref` wird nie geladen, daher funktioniert es auch offline. Mit Pro speichert der Verlauf Schema, Dokument,
referenzierte Schemas und Beispiele in diesem Browser unverschlüsselt: Ein Master-Passwort verschlüsselt sie nicht.

### Wie erzeugt es ein Schema aus JSON? {#faq.generate}

{{ui:options.generateSchema}} liest in {{ui:panes.samples}} einen oder mehrere JSON-Werte. Jede Stelle erhält die Typen
ihrer Werte: `integer`, wenn jede Zahl ganzzahlig ist. Objekte werden zusammengeführt, und eine Eigenschaft ist
erforderlich, wenn jedes Objekt an dieser Stelle sie hat. `enum`, `format` und `"additionalProperties": false` kommen
nur hinzu, wenn Sie {{ui:options.enums}}, {{ui:options.formats}} oder {{ui:options.noAdditional}} einschalten; eine
Stelle mit mehr als {{facts.limits.MAX_ENUM}} verschiedenen Strings erhält kein `enum`. Jedes Beispiel ist gegen das
daraus erzeugte Schema gültig, und mit {{ui:options.validateWithIt}} prüfen Sie weitere Dokumente damit.

## Ähnliche Werkzeuge {#related}

{{facts.related}}

{{facts.checked}}
