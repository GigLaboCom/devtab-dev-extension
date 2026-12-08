---
title: Timestamp umrechnen, Unix-Zeitstempel
description: 'Timestamp umrechnen: Unix-Zeitstempel in Sekunden, Millisekunden oder Nanosekunden in ein Datum und zurück, in jeder Zeitzone. Nichts verlässt den Tab.'
draft: true
keywords: [timestamp umrechnen, unix-zeitstempel umrechnen, unix timestamp umrechner, epoch converter, unix zeit, timestamp in datum, datum in timestamp, epoch millisekunden]
params:
  keyphrases: [unix timestamp umrechner, epoch converter]
---

# Timestamp umrechnen: Unix-Zeitstempel in Datum und zurück

{{facts.summary}}

{{media.demo}}

Das Tool Unix-Zeit liest ein Feld: einen Unix-Timestamp oder ein als Text geschriebenes Datum. Es zeigt diesen Zeitpunkt auf einmal in jeder gängigen Form: die Zahl in vier Einheiten, ISO 8601, RFC 2822, das HTTP-Datum, ein lesbares Datum, den Wochentag und den Tag des Jahres, die ISO-Woche und wie lange es her ist. Jeder Wert hat eine eigene Kopierschaltfläche.

Es arbeitet im Browser-Tab, offline, und behält jede Ziffer: Ein Timestamp in Nanosekunden wird nicht gerundet.

## So funktioniert es {#how}

Tippen oder fügen Sie in {{ui:field.label}} etwas ein. Eine Zahl ist ein Timestamp; ihre Einheit wird an der Zahl der Ziffern erraten, und die Zeile unter dem Feld sagt, wie sie gelesen wurde. Wählen Sie die Einheit selbst in {{ui:options.unit}}, wenn die Vermutung falsch ist. Ein Datum wird als ISO 8601, RFC 2822, HTTP-Datum oder als der Text gelesen, den `Date` von JavaScript ausgibt. Ein Datum ohne Offset wird in der gewählten Zeitzone gelesen.

{{ui:options.timeZone}} fügt eine Zeile mit dem Zeitpunkt in ISO 8601 in dieser Zone hinzu; auch das RFC-2822-Datum und das lesbare Datum werden darin gezeigt. Tippen Sie einen Teil eines Namens, um eine Zone zu finden. Solange Sie keine wählen, nutzt das Tool die Zeitzone Ihres Computers.

Ein leeres Feld zeigt die aktuelle Zeit, und die Zeilen ändern sich jede Sekunde. {{ui:field.now}} schreibt den aktuellen Zeitpunkt in das Feld und hält ihn dort an. Ein Text, den das Tool nicht lesen kann, wird unter dem Feld mit dem Grund benannt, oft mit der Schreibweise, die funktioniert.

## Schritt für Schritt {#steps}

### Einen Timestamp in einer anderen Zeitzone lesen {#tour.main}

1. Timestamp einfügen: Das Tool sagt, wie es ihn gelesen hat, und zeigt jede Form. {#step.main.paste}
2. Eine Zeitzone wählen: Eine Zeile zeigt den Zeitpunkt dort. {#step.main.pick}
3. Jede Zeile hat eine eigene Kopierschaltfläche. {#step.main.copy}

### Die Einheit wählen {#tour.unit}

1. Zehn Ziffern werden als Sekunden gelesen. {#step.unit.guess}
2. {{ui:options.units.ms}} wählen: Dieselbe Zahl ist nun ein Zeitpunkt in 1970. {#step.unit.milliseconds}

### Ein Datum mit Schrägstrichen {#tour.slashes}

{{media.shot.slashes-refused}}

1. Ein Datum mit Schrägstrichen wird abgelehnt, mit demselben Datum, mit Bindestrichen geschrieben. {#step.slashes.refused}

## Einstellungen {#settings}

{{facts.settings}}

- Wie eine Zahl gelesen wird. {{ui:options.units.auto}} rät an der Zahl der Ziffern: bis 11 sind Sekunden, bis 14 Millisekunden, bis 17 Mikrosekunden, bis 20 Nanosekunden. {#setting.unit}
- Die Zone, in der der Zeitpunkt gezeigt und ein Datum ohne Offset gelesen wird. Standardmäßig die Ihres Computers. {#setting.timeZone}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Vom neuen Tab aus {#new-tab}

{{facts.newTab}}

## Fragen und Antworten {#faq}

### Ist mein Timestamp in Sekunden oder Millisekunden? {#faq.unit}

Steht {{ui:options.unit}} auf {{ui:options.units.auto}}, rät das Tool an der Zahl der Ziffern: bis 11 sind Sekunden, bis 14 Millisekunden, bis 17 Mikrosekunden und bis 20 Nanosekunden. So sind `1700000000`, zehn Ziffern, Sekunden, und `1700000000000`, dreizehn Ziffern, Millisekunden: derselbe Zeitpunkt. Die Zeile unter dem Feld sagt, wie die Zahl gelesen wurde. Ist die Vermutung falsch, wählen Sie die Einheit selbst, und dieselbe Zahl wird ein anderer Zeitpunkt. Mehr als 20 Ziffern werden abgelehnt. {{ui:options.unit}} gilt nur für Zahlen und ist abgeschaltet, solange das Feld ein Datum enthält.

### Was ist ein Unix-Timestamp? {#faq.what}

Die Zahl der Sekunden seit der Epoche, 1970-01-01T00:00:00Z, wie POSIX sie definiert ([POSIX, 4.19 Seconds Since the Epoch](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/V1_chap04.html#tag_04_19)). Sie kann negativ sein: `-1` ist 1969-12-31T23:59:59Z, und frühere Daten sind größere negative Zahlen. Sie kann einen Bruchteil haben: `1700000000.5` ist eine halbe Sekunde nach `1700000000`.

### Zählt die Unix-Zeit Schaltsekunden? {#faq.leap}

Nein. POSIX zählt jeden Tag als genau 86.400 Sekunden ([POSIX, 4.19](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/V1_chap04.html#tag_04_19)), eine Schaltsekunde hat also keine eigene Zahl. Ein Datum mit Sekunde 60, etwa `2016-12-31T23:59:60Z`, sagt {{ui:notes.leapSecond}}

### Hat ein Unix-Timestamp eine Zeitzone? {#faq.zone}

Nein. Er zählt ab einem Zeitpunkt in UTC, dieselbe Zahl ist also überall derselbe Zeitpunkt. Die Zeitzone ändert nur, wie dieser Zeitpunkt geschrieben wird: {{ui:options.timeZone}} fügt eine Zeile mit ISO 8601 in dieser Zone hinzu, und das RFC-2822-Datum, das lesbare Datum, der Wochentag, der Tag des Jahres und die ISO-Woche folgen ihr. Die vier Zahlen, ISO 8601 in UTC und das HTTP-Datum bleiben gleich. Solange Sie keine Zone wählen, nutzt das Tool die Ihres Computers.

Ein ohne Offset geschriebenes Datum wird in der gewählten Zone gelesen, und ein Hinweis unter dem Feld sagt es. Eine Zone in Klammern, wie in `2023-11-14T23:13:20[Europe/Berlin]` ([RFC 9557](https://www.rfc-editor.org/rfc/rfc9557.html)), wird stattdessen verwendet. Eine Zeit, die die Uhren bei der Umstellung überspringen oder wiederholen, wird angezeigt: Bei einer Zeit, die zweimal vorkommt, zeigt das Tool die erste und nennt die zweite.

### Welche Datumsformate kann es lesen? {#faq.formats}

- ISO 8601 und RFC 3339, etwa `2023-11-14T22:13:20Z` oder `2023-11-14 23:13:20+01:00`, oder ein Datum allein ([RFC 3339, Abschnitt 5.6](https://www.rfc-editor.org/rfc/rfc3339.html#section-5.6)).
- RFC 2822, etwa `Tue, 14 Nov 2023 22:13:20 GMT` ([RFC 5322, Abschnitt 3.3](https://www.rfc-editor.org/rfc/rfc5322.html#section-3.3)).
- Das HTTP-Datum in seinen drei Formen, auch den zwei veralteten ([RFC 9110, Abschnitt 5.6.7](https://www.rfc-editor.org/rfc/rfc9110.html#section-5.6.7)).
- Den Text, den `Date` von JavaScript ausgibt, etwa `Tue Nov 14 2023 23:13:20 GMT+0100 (Central European Standard Time)`.

Anführungszeichen um den ganzen Text, wie ein aus JSON oder Code kopierter Wert sie hat, werden entfernt.

### Warum wird ein Datum mit Schrägstrichen abgelehnt? {#faq.slashes}

Die Reihenfolge von Tag und Monat unterscheidet sich zwischen Ländern: `03/04/2023` ist in einem der 4. März und in einem anderen der 3. April. Das Tool liest daher kein Datum mit `/` oder `.` und sagt, wie man es mit Bindestrichen schreibt, JJJJ-MM-TT. Sind beide Lesarten möglich, nennt es beide. Passen die Zahlen zu keiner, sagt es {{ui:errors.notReadSlashed}}

### Was bedeuten die anderen Meldungen? {#faq.messages}

- {{ui:errors.exponent}} Eine Zahl wie `1.7e9`.
- {{ui:errors.decimalComma}} Eine Zahl wie `1700000000,5`.
- Eine Zahl mit Ziffern-Trennzeichen, etwa `1,700,000,000`: Das Tool gibt sie ohne sie zurück.
- {{ui:notes.finerDropped}} Ein Bruchteil mit mehr Ziffern, als eine Nanosekunde fasst, etwa `1.0000000001` Sekunden.
- Eine achtstellige Zahl, die auch ein Datum von 1900 bis 2099 ist, etwa `20231114`, wird als Timestamp gelesen, und ein Hinweis sagt, das Datum mit Bindestrichen zu schreiben.
- Ein Wochentag, der nicht zum Datum passt, wird angezeigt, und das Datum wird verwendet.
- {{ui:errors.hours}} {{ui:errors.minutes}} Ein Monat oder Tag, der nicht existiert, wird ebenfalls genannt.

### Kann es Nanosekunden ohne Rundung umrechnen? {#faq.precision}

Ja. Das Tool zählt ganze Nanosekunden in großen Ganzzahlen, nicht in einem JavaScript-`Date`, dessen Zeitwert Millisekunden fasst ([ECMAScript, Time Values and Time Range](https://tc39.es/ecma262/#sec-time-values-and-time-range)). So behält `1700000000123456789` jede Ziffer in {{ui:results.rows.nanoseconds}} und ergibt `2023-11-14T22:13:20.123456789Z` in {{ui:results.rows.isoUtc}}.

### Wie erhalte ich den aktuellen Unix-Timestamp? {#faq.now}

Lassen Sie das Feld leer: {{ui:field.showingNow}} Die Zeilen ändern sich jede Sekunde. {{ui:field.now}} schreibt den aktuellen Zeitpunkt in das Feld und hält ihn dort an: in Millisekunden bei {{ui:options.units.auto}} oder {{ui:options.units.ms}}, in ganzen Sekunden bei {{ui:options.units.s}}. Bei {{ui:options.units.us}} oder {{ui:options.units.ns}} schreibt es die Millisekunden gefolgt von Nullen.

### Welchen größten Timestamp liest es, und funktioniert es nach 2038? {#faq.limits}

Es funktioniert nach 2038: `2147483647` ist 2038-01-19T03:14:07Z, und die Sekunden danach werden wie jede andere gelesen. Der Bereich ist der der Zeitwerte von JavaScript ([ECMAScript, Time Values and Time Range](https://tc39.es/ecma262/#sec-time-values-and-time-range)); darüber hinaus sagt das Tool {{ui:errors.outOfRange}} Zwei Zeilen haben einen engeren Bereich: Außerhalb davon sagen das RFC-2822-Datum und das HTTP-Datum {{ui:results.years}} Das lesbare Datum sagt {{ui:results.beforeAd}} Das Feld nimmt bis {{facts.limits.MAX_INPUT}} Zeichen.

### Wird das, was ich tippe, irgendwohin gesendet? {#faq.sent}

Nein. Das Tool liest und rechnet im Browser-Tab um, und sein Code stellt keine Netzwerkanfrage, es funktioniert also auch offline. Mit Pro speichert der Verlauf die getippten Timestamps und Daten mit Einheit, Zeitzone und gelesenem Zeitpunkt im Klartext: Ein Master-Passwort verschlüsselt sie nicht. Die Einheit und die Zeitzone werden für das nächste Mal gemerkt.

## Verwandte Tools {#related}

{{facts.related}}

{{facts.checked}}
