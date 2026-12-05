---
title: 'JSON zu Typen: TypeScript, Go, Rust, Python'
description: 'TypeScript-Interfaces, Go-Structs, Rust-serde-Structs oder Python-TypedDicts aus einem JSON-Beispiel im Browser-Tab erzeugen. Es verlässt Ihren Computer nie.'
draft: true
keywords:
  [json to typescript, json zu typescript, json to go, json to rust, json to python, json zu interface, json to struct, typeddict, typen aus json erzeugen]
params:
  keyphrases: [json to typescript, json to go struct]
---

# JSON zu Typen: TypeScript, Go, Rust, Python

{{facts.summary}}

{{media.demo}}

JSON to Code liest ein JSON-Beispiel, etwa eine API-Antwort oder einen Logeintrag, und schreibt die Typdeklarationen, die
es beschreiben: TypeScript-Interfaces, Go-Structs mit `json`-Tags, Rust-Structs für `serde` oder ein Python-`TypedDict`.
Es läuft im Browser-Tab und funktioniert offline: Das Beispiel wird nirgendwohin gesendet.

Die Typen ergeben sich allein aus dem Beispiel. Eine ganze Zahl bleibt eine ganze Zahl, ein Bruch wird zum Float, eine
20-stellige ID ist in Go und Rust also eine vorzeichenlose 64-Bit-Ganzzahl und keine gerundete Zahl. Strings bleiben
Strings, auch wenn sie wie Datumsangaben aussehen.

## So funktioniert es {#how}

Fügen Sie JSON in {{ui:panes.sample}} ein oder tippen Sie es. Die Deklarationen erscheinen sofort in
{{ui:panes.result}}. Jedes verschachtelte Objekt wird zu einem eigenen Typ, benannt nach seinem Schlüssel; den obersten
Typ benennt {{ui:options.rootType}}. Die Sprache wählen Sie unter {{ui:options.language}}; {{ui:options.declaration}}
und {{ui:options.export}} gelten nur für TypeScript und behalten ihre Werte, während eine andere Sprache gewählt ist.

Mehrere JSON-Werte hintereinander, etwa JSON Lines, sind Beispiele für einen Typ. Ein Schlüssel, der in einigen fehlt,
wird optional, und ein Wert, der in einigen `null` ist, lässt für seinen Typ `null` zu; ein Hinweis unter dem Ergebnis
sagt, wie viele Beispiele zusammengeführt wurden. Kommentare und nachgestellte Kommas werden akzeptiert, wie in einer
Konfigurationsdatei. Ist das Beispiel kein gültiges JSON, nennt die Zeile darunter Zeile und Spalte des Fehlers; ein
Klick darauf setzt den Cursor dorthin.

Ein Beispiel bis zu {{facts.limits.LIVE_INPUT}} Zeichen wird bei jeder Änderung gelesen. Ein größeres wartet auf
{{ui:options.generate}} (Strg+Enter) und wird in einem Hintergrund-Worker gelesen, die Seite bleibt also bedienbar. Das
Werkzeug nimmt bis zu {{facts.limits.MAX_INPUT}} Zeichen.

## Schritt für Schritt {#steps}

### Vom Beispiel zu Go-Structs {#tour.main}

1. JSON einfügen: Die TypeScript-Typen erscheinen sofort. {#step.main.paste}
2. {{ui:options.rootType}} benennt den obersten Typ. {#step.main.root}
3. Go wählen, für Structs mit json-Tags. {#step.main.go}
4. {{kit:copy.copy}} übernimmt das Ergebnis. {#step.main.copy}

### Mehrere Beispiele {#tour.merge}

{{media.shot.merged}}

1. Zwei Beispiele einfügen: Ein Schlüssel, der in einem fehlt, wird optional. {#step.merge.samples}
2. {{ui:options.export}} ausschalten, um das Wort export zu entfernen. {#step.merge.export}

## Einstellungen {#settings}

{{facts.settings}}

- Die Sprache des Ergebnisses: TypeScript-Interfaces, Go-Structs mit `json`-Tags, Rust-Structs mit `serde`-Attributen
  oder Python-`TypedDict`-Klassen. {#setting.language}
- Nur TypeScript: jedes Objekt als `interface` oder als `type`-Alias schreiben. {#setting.declaration}
- Nur TypeScript: `export` vor jede Deklaration setzen. {#setting.exportTypes}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Fragen und Antworten {#faq}

### Wie wählt es den Typ einer Zahl? {#faq.numbers}

Nach der Zahl, wie sie geschrieben steht, nicht nach ihrem Wert in JavaScript. Eine ganze Zahl ist eine 64-Bit-Ganzzahl:
`int64` in Go, `i64` in Rust, `int` in Python. Eine ganze Zahl oberhalb des vorzeichenbehafteten 64-Bit-Bereichs, die in
einen vorzeichenlosen passt, etwa `12345678901234567890`, ist `uint64` in Go und `u64` in Rust. Eine Zahl mit Bruch oder
Exponent, darunter `1.0` und `2e3`, ist ein Float: `float64`, `f64`, `float`; ebenso eine ganze Zahl, die für beide zu
groß ist. Enthält ein Schlüssel über die Beispiele hinweg mehrere Arten, gewinnt die breiteste. TypeScript hat für alle
einen einzigen Typ, `number`.

### Warum ist ein Feld optional, oder warum erlaubt es null? {#faq.optional}

Mehrere Beispiele, etwa JSON-Werte hintereinander oder die Objekte eines Arrays, werden zu einem Typ zusammengeführt.
Ein Schlüssel, der in einigen fehlt, wird optional: `?` in TypeScript, `omitempty` im Go-Tag, `Option` mit
`skip_serializing_if` in Rust, `NotRequired` in Python. Ein Wert, der in einigen `null` ist, lässt für den Typ `null` zu:
`| null` in TypeScript, ein Zeiger in Go, `Option` in Rust, `| None` in Python. Beides wird getrennt gehalten, denn ein
fehlender Schlüssel und ein Schlüssel mit dem Wert `null` sind unterschiedliches JSON. Ein Hinweis unter dem Ergebnis
sagt, wie viele Beispiele zusammengeführt wurden.

### Welchen Typ erhält ein leeres Array, ein leeres Objekt oder ein gemischtes Array? {#faq.empty}

Ein leeres Array sagt nichts über seine Elemente: Es ist `unknown[]` in TypeScript, `[]any` in Go,
`Vec<serde_json::Value>` in Rust und `list[Any]` in Python. Ein leeres Objekt ist eine Map: `Record<string, unknown>`,
`map[string]any`, `serde_json::Map<String, serde_json::Value>`, `dict[str, Any]`. Werte mehrerer Arten an einer Stelle
sind in TypeScript und Python eine Union, etwa `(string | number | boolean | null)[]`, und in Go und Rust ein beliebiger
Wert (`any`, `serde_json::Value`). Hat ein anderes Beispiel an derselben Stelle Elemente oder Schlüssel, entscheidet das
leere nichts, ein volleres Beispiel hinzuzufügen liefert also einen echten Typ.

### Warum ist ein Datum ein String? {#faq.dates}

JSON hat keinen Datumstyp: Seine Werte sind Objekte, Arrays, Zahlen, Strings, `true`, `false` und `null`
([RFC 8259, Abschnitt 3](https://www.rfc-editor.org/rfc/rfc8259.html#section-3)). Ein Datum ist ein String, und das
Werkzeug lässt es einen String, auch wenn es wie `2026-11-19T10:00:00Z` aussieht. Es rät nicht anhand dessen, wie ein
String aussieht, daher sind auch IDs, UUIDs und Enum-Werte Strings.

### Was ist der Unterschied zwischen interface und type? {#faq.declaration}

In TypeScript schreibt {{ui:options.declaration}} jedes Objekt entweder als `interface Root { … }` oder als Alias
`type Root = { … };`. Die Felder sind in beiden gleich. Ein Wurzelwert, der kein Objekt mit Schlüsseln ist, etwa ein
Array, ist immer ein `type`-Alias. {{ui:options.export}} setzt `export` vor jede Deklaration.

### Wie werden die Typen benannt? {#faq.names}

Den obersten Typ benennt {{ui:options.rootType}}, in PascalCase, und er heißt `Root`, wenn das Feld leer ist. Jedes
verschachtelte Objekt ist ein Typ, benannt nach seinem Schlüssel: `owner` ergibt `Owner`. Das Element eines Arrays
übernimmt den Singular des Array-Schlüssels, `categories` ergibt also `Category` und `addresses` ergibt `Address`, oder
es wird `Item` angehängt, wo es keinen einfachen Singular gibt: `data` ergibt `DataItem`. Zwei Objekte mit demselben Namen
und derselben Struktur teilen sich einen Typ; zwei verschiedene werden nummeriert, `User` und `User2`. Go schreibt seine
Initialismen in Großbuchstaben, etwa `ID` und `URL`.

### Was passiert mit Schlüsseln, die in der Sprache keine gültigen Namen sind? {#faq.keys}

Der JSON-Schlüssel bleibt immer genau erhalten. TypeScript setzt einen solchen Schlüssel in Anführungszeichen:
`"first-name": string`. Go bildet aus seinen Wörtern einen Feldnamen, `FirstName`, und behält den Schlüssel im
`json`-Tag. Rust bildet ein Feld in snake_case, `first_name`, mit `#[serde(rename = "first-name")]` und schreibt ein
Schlüsselwort als Raw Identifier, etwa `r#type`. Python wechselt zur funktionalen Form von `TypedDict`, die jeden String
als Schlüssel zulässt.

### Was bedeuten die Meldungen unter dem Beispiel? {#faq.messages}

- Eine Zeile und eine Spalte mit einer Meldung: Das Beispiel ist an dieser Stelle kein gültiges JSON; ein Klick darauf
  setzt den Cursor dorthin. Die Meldungen stammen von {{tool:json}}, zum Beispiel {{logic:unexpected end of input}},
  wenn ein Objekt oder Array nicht geschlossen ist. Kommentare und nachgestellte Kommas sind hier keine Fehler.
- Ein doppelter Schlüssel: Ein Schlüssel kommt in einem Objekt mehrfach vor. Der Typ folgt seinem letzten Wert, wie bei
  `JSON.parse`.
- {{ui:messages.large}} Das Beispiel ist länger als {{facts.limits.LIVE_INPUT}} Zeichen und wird deshalb erst auf
  Anforderung gelesen.
- {{ui:messages.tooLarge max=MAX_INPUT}}

### Wie groß darf ein Beispiel sein? {#faq.limits}

Bis zu {{facts.limits.MAX_INPUT}} Zeichen. Bis zu {{facts.limits.LIVE_INPUT}} Zeichen werden bei jeder Änderung gelesen;
ein größeres Beispiel wartet auf {{ui:options.generate}} und wird in einem Hintergrund-Worker gelesen, die Seite bleibt
also bedienbar.

### Wird mein JSON irgendwohin gesendet? {#faq.sent}

Nein. Die Typen werden im Browser-Tab geschrieben, der Code des Werkzeugs stellt keine Netzwerkanfrage, und es
funktioniert offline. Mit Pro speichert der Verlauf die Beispiele in diesem Browser unverschlüsselt: Ein Master-Passwort
verschlüsselt sie nicht.

## Ähnliche Werkzeuge {#related}

{{facts.related}}

{{facts.checked}}
