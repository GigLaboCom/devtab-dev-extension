---
title: GUID generieren, UUID- und ULID-Generator
description: 'GUID generieren: UUID v4, v7, v5 und v3 oder ULIDs, eine oder tausend auf einmal, und eine untersuchen: Version, Variante und die enthaltene Zeit. Läuft im Tab.'
draft: true
keywords: [guid generieren, uuid generator, uuid v4, uuid v7, ulid generator, uuid decoder, guid generator, uuid v5]
params:
  keyphrases: [uuid generator, uuid decoder]
---

# GUID generieren: UUID- und ULID-Generator und -Decoder

{{facts.summary}}

{{media.demo}}

Das UUID-/ULID-Tool erzeugt Kennungen und liest sie. {{ui:generate.title}} erzeugt UUIDs der Versionen 4, 7, 5 und 3, die Nil- und die Max-UUID sowie ULIDs, einzeln oder als Stapel. {{ui:inspect.title}} liest eine eingefügte UUID oder ULID: ihre Version, ihre Variante, die enthaltene Zeit und dieselben 128 Bit auf die andere Art geschrieben.

Es läuft im Browser-Tab und funktioniert offline. Die Zufallsbits stammen vom kryptografischen Generator des Browsers, und nichts wird irgendwohin gesendet.

## So funktioniert es {#how}

Wählen Sie in {{ui:generate.type}}, was erzeugt wird. Bei {{ui:types.v4}}, {{ui:types.v7}} und {{ui:types.ulid}} wird ein neuer Stapel erzeugt, wenn sich das Tool öffnet, wenn Sie den Typ oder {{ui:generate.count}} ändern und wenn Sie {{ui:generate.generate}} drücken. {{ui:generate.format}} und {{ui:generate.uppercase}} schreiben die gezeigten Kennungen um und erzeugen keine neuen. {{ui:generate.copy}}, bei einem Stapel {{ui:generate.copyAll}}, kopiert sie, eine pro Zeile.

UUID v7 und ULID beginnen mit der Zeit in Millisekunden und sortieren sich daher in der Reihenfolge, in der sie erzeugt wurden. Auf einer Seite ist jede neue UUID v7 größer als die vorige, auch innerhalb derselben Millisekunde.

{{ui:types.v5}} und {{ui:types.v3}} werden aus einem {{ui:generate.namespace}} und einem {{ui:generate.name}} gebildet: Dasselbe Paar ergibt immer dieselbe UUID. {{ui:types.nil}} und {{ui:types.max}} sind die beiden festen Werte von RFC 9562.

Fügen Sie eine Kennung in {{ui:inspect.paste}} ein: mit oder ohne Bindestriche, in geschweiften Klammern, mit dem Präfix urn:uuid:, in beliebiger Schreibweise. Die Tabelle nennt ihre Art, Version und Variante, zeigt die Zeit von UUID v1, v6, v7 und ULID in UTC, in Ortszeit und relativ zu jetzt und gibt dieselbe Kennung als ULID oder als UUID an. Eine falsche Länge oder ein falsches Zeichen wird mit seiner Position genannt.

## Schritt für Schritt {#steps}

### Ein Stapel UUID v7, dann eine untersuchen {#tour.main}

1. {{ui:types.v7}} wählen. {#step.main.type}
2. Fünf erzeugen: Sie sortieren sich in der Reihenfolge ihrer Entstehung. {#step.main.count}
3. {{ui:generate.copyAll}} kopiert sie, eine pro Zeile. {#step.main.copy}
4. Eine in {{ui:inspect.title}} einfügen: Sie zeigt, wann sie erzeugt wurde. {#step.main.inspect}

### Namensbasierte UUIDs {#tour.named}

{{media.shot.v5}}

1. {{ui:types.v5}} wählen: Namespace und Name erscheinen. {#step.named.type}
2. Derselbe Namespace und Name ergeben immer dieselbe UUID. {#step.named.name}
3. {{ui:types.v3}} nutzt MD5 statt SHA-1; v5 ist vorzuziehen. {#step.named.md5}

## Einstellungen {#settings}

{{facts.settings}}

- Was erzeugt wird. {{ui:types.v4}} sind 122 Zufallsbits; {{ui:types.v7}} und {{ui:types.ulid}} beginnen mit der Zeit; {{ui:types.v5}} und {{ui:types.v3}} entstehen aus einem Namespace und einem Namen. {#setting.type}
- Wie viele Kennungen eines Zufallstyps auf einmal erzeugt werden, eine pro Zeile. {#setting.count}
- Wie eine UUID geschrieben wird: mit Bindestrichen, ohne sie, in geschweiften Klammern oder als URN. Eine ULID hat nur eine Form. {#setting.format}
- Schreibt die Hex-Ziffern einer UUID in Großbuchstaben. Das Präfix urn:uuid: bleibt klein. {#setting.uppercase}
- Der Namespace von UUID v5 und v3: einer der vier, die RFC 9562 definiert, oder Ihr eigener. {#setting.namespace}
- Ihr eigener Namespace, eine UUID, verwendet mit {{ui:namespaces.custom}}. Er wird für das nächste Mal gemerkt. {#setting.customNamespace}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Vom neuen Tab aus {#new-tab}

{{facts.newTab}}

## Fragen und Antworten {#faq}

### Was ist der Unterschied zwischen UUID v4, UUID v7 und ULID? {#faq.modes}

{{ui:types.v4}} sind 122 Zufallsbits und sonst nichts ([RFC 9562, Abschnitt 5.4](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.4)). {{ui:types.v7}} beginnt in seinen ersten 48 Bit mit der Zeit in Millisekunden, dann folgen ein Zähler und Zufallsbits ([RFC 9562, Abschnitt 5.7](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.7)). {{ui:types.ulid}} hat dieselben 48 Bit Zeit und 80 Zufallsbits, geschrieben in 26 Zeichen. Da die Zeit vorn steht, sortieren sich UUID v7 und ULID in der Reihenfolge ihrer Entstehung, als Text und als Bytes, was neue Datenbankschlüssel in einem Index nah beieinander hält ([RFC 9562, Abschnitt 6.11](https://www.rfc-editor.org/rfc/rfc9562.html#section-6.11)). Auf einer Seite ist jede neue UUID v7 größer als die vorige, auch innerhalb derselben Millisekunde; eine ULID, die in derselben Millisekunde erzeugt wird, ist die vorige plus eins.

### Können zwei UUIDs gleich sein? {#faq.collision}

Eine UUID v4 sind 122 Zufallsbits aus [`crypto.getRandomValues`](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues) des Browsers, einem kryptografisch sicheren Generator, wie RFC 9562 es verlangt ([Abschnitt 6.9](https://www.rfc-editor.org/rfc/rfc9562.html#section-6.9)). Eine Wiederholung ist im Prinzip möglich, und der RFC bittet, abzuwägen, was eine in Ihrer Anwendung kosten würde ([Abschnitt 6.7](https://www.rfc-editor.org/rfc/rfc9562.html#section-6.7)). UUID v7 und ULID, die auf einer Seite erzeugt werden, wiederholen sich nie: Jede ist größer als die vorige. UUID v5 und v3 wiederholen sich absichtlich: Derselbe Namespace und Name ergeben dieselbe UUID.

### Wie funktionieren UUID v5 und v3? {#faq.named}

Sie hashen einen {{ui:generate.namespace}} und einen {{ui:generate.name}}: SHA-1 bei v5, MD5 bei v3 ([RFC 9562, Abschnitt 5.5](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.5) und [Abschnitt 5.3](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.3)). Dasselbe Paar ergibt immer dieselbe UUID: Der DNS-Namespace und `www.example.com` ergeben `2ed6657d-e927-568b-95e1-2665a8aea6a2`, das Beispiel aus [RFC 9562, Anhang A.4](https://www.rfc-editor.org/rfc/rfc9562.html#appendix-A.4). Der Name wird wie getippt genommen, in UTF-8: Ein Leerzeichen davor ergibt eine andere UUID. DNS, URL, OID und X.500 sind die Namespaces aus [Abschnitt 6.6](https://www.rfc-editor.org/rfc/rfc9562.html#section-6.6); mit {{ui:namespaces.custom}} ist jede UUID ein Namespace, und alles andere sagt {{ui:errors.namespace}} {{ui:generate.v3Hint}}

### Ist eine GUID dasselbe wie eine UUID? {#faq.guid}

Ja. RFC 9562 definiert UUIDs, auch als GUIDs bekannt ([Abschnitt 1](https://www.rfc-editor.org/rfc/rfc9562.html#section-1)). Das Tool liest eine GUID in geschweiften Klammern und in Großbuchstaben und schreibt eine mit {{ui:formats.braces}} und {{ui:generate.uppercase}}.

### Wie lang ist eine UUID, und ist sie groß oder klein geschrieben? {#faq.format}

128 Bit, geschrieben als 32 Hex-Ziffern oder 36 Zeichen mit den vier Bindestrichen ([RFC 9562, Abschnitt 4](https://www.rfc-editor.org/rfc/rfc9562.html#section-4)). Groß-, Klein- und gemischte Schreibweise sind dieselbe UUID. {{ui:generate.format}} schreibt sie als {{ui:formats.standard}}, {{ui:formats.noHyphens}}, {{ui:formats.braces}} oder {{ui:formats.urn}} mit `urn:uuid:`, und {{ui:generate.uppercase}} ändert nur die Hex-Ziffern. {{ui:types.nil}} besteht nur aus Nullen und {{ui:types.max}} nur aus Einsen ([Abschnitte 5.9](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.9) und [5.10](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.10)). Eine ULID hat 26 Zeichen in nur einer Form.

### Kann ich die Zeit aus einer UUID auslesen? {#faq.time}

Aus UUID v1, v6 und v7 und einer ULID ja. Fügen Sie sie in {{ui:inspect.title}} ein: Die Zeile {{ui:inspect.rows.time}} zeigt, wann sie erzeugt wurde, in UTC, in Ortszeit und relativ zu jetzt. UUID v1 und v6 zählen 100-Nanosekunden-Intervalle seit 1582-10-15 ([RFC 9562, Abschnitt 5.1](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.1)); UUID v7 und ULID zählen Millisekunden seit 1970. Bei v1 und v6 zeigt das Tool auch {{ui:inspect.rows.clockSequence}} und {{ui:inspect.rows.node}}. UUID v4 hat keine Zeit: Ihre Zeile {{ui:inspect.rows.fields}} sagt {{ui:inspect.values.fields.random}}. Bei v5 und v3: {{ui:inspect.values.fields.nameBased}}

### Kann es eine UUID in eine ULID umwandeln und zurück? {#faq.convert}

Ja: Beide sind 128 Bit. {{ui:inspect.title}} zeigt {{ui:inspect.rows.asUlid}} für eine UUID und {{ui:inspect.rows.asUuid}} für eine ULID, jeweils mit Kopierschaltfläche. {{ui:inspect.notes.asUlid}} Bei einer ULID, deren Bits keine UUID v7 bilden, sagt der Hinweis {{ui:inspect.notes.asUuid}}

### Was bedeuten die Meldungen von {{ui:inspect.title}}? {#faq.messages}

- Eine falsche Länge: Eine UUID hat 36 Zeichen mit Bindestrichen oder 32 ohne, eine ULID hat 26. Das Tool sagt, wie viele es bekommen hat. Leerzeichen an den Rändern, das Präfix `urn:uuid:` und geschweifte Klammern werden zuerst entfernt.
- Ein fehlender Bindestrich oder ein Zeichen, das keine Hex-Ziffer ist, wird mit seiner Position genannt, ab 1 gezählt.
- Eine ULID nutzt Crockford-Base32, ohne die Buchstaben I, L, O und U; ein anderes Zeichen wird mit seiner Position genannt.
- {{ui:inspect.errors.ulidFirst}}
- {{ui:inspect.errors.onePerLine}} Der Text hat mehr als eine Zeile.

### Wie viele kann es auf einmal erzeugen? {#faq.limits}

Bis {{facts.limits.MAX_COUNT}} in einem Stapel; sonst {{ui:errors.count max=MAX_COUNT}} Der Name von UUID v5 und v3 nimmt bis {{facts.limits.MAX_NAME}} Zeichen. Zwei Meldungen sind selten: {{ui:errors.ulidOverflow}} Die 80 Zufallsbits einer ULID werden innerhalb einer Millisekunde hochgezählt, und der Zähler lief über sein Ende hinaus. {{ui:errors.clockRange}} Die 48 Bit Zeit fassen Millisekunden bis zum Jahr 10889.

### Ist es sicher, hier UUIDs zu erzeugen? {#faq.safe}

Die Zufallsbits stammen vom kryptografischen Generator des Browsers, SHA-1 für v5 aus seiner Web Crypto, und der Code des Tools stellt keine Netzwerkanfrage, es funktioniert also offline. Mit Pro speichert der Verlauf die erzeugten oder untersuchten Kennungen, mit Namespace und Name von UUID v5 und v3, im Klartext: Ein Master-Passwort verschlüsselt sie nicht. Eine UUID ist eine Kennung, kein Geheimnis: RFC 9562 sagt, man solle nicht annehmen, UUIDs seien schwer zu erraten, oder sie als Sicherheitsmerkmale verwenden ([Abschnitt 8](https://www.rfc-editor.org/rfc/rfc9562.html#section-8)).

## Verwandte Tools {#related}

{{facts.related}}

{{facts.checked}}
