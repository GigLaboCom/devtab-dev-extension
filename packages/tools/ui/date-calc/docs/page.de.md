---
title: Tage zwischen zwei Daten, Zeitzonen
description: 'Tage zwischen zwei Daten zählen, Dauer addieren oder abziehen, einen Zeitpunkt in vielen Zeitzonen sehen. Zeitumstellungen werden berücksichtigt und genannt.'
draft: true
keywords: [tage zwischen zwei daten, datumsrechner, tage zwischen zwei daten, datumsdifferenz, tage addieren, zeitzonen umrechnen, zeitzonenrechner, iso 8601 dauer]
params:
  keyphrases: [datumsrechner, tage zwischen zwei daten]
---

# Tage zwischen zwei Daten berechnen, Zeitzonen umrechnen

{{facts.summary}}

{{media.demo}}

Der Datumsrechner hat drei Teile auf einer Seite: {{ui:parts.difference}}, {{ui:parts.shift}} und {{ui:parts.zones}}.
Jedes Zeitpunkt-Feld hat eine eigene Zeitzone und eine Schaltfläche „{{ui:moment.now}}“. Er läuft im Browser-Tab und
funktioniert auch ohne Netz.

Er rechnet mit den Zeitzonenregeln Ihres Browsers. Wenn zwischen zwei Zeitpunkten die Uhr umgestellt wird, sagt das
Werkzeug es und zeigt, wo Kalendertage und exakte Zeit auseinandergehen.

## So funktioniert es {#how}

Ein Zeitpunkt-Feld nimmt ein Datum (`2024-03-31`), Datum und Uhrzeit (`2024-03-31T14:30`), einen Zeitpunkt mit Versatz
oder Zone (`2024-03-31T14:30:00Z`) oder einen Unix-Zeitstempel in Sekunden oder Millisekunden. Datum und Uhrzeit ohne
Versatz werden in der Zone gelesen, die neben dem Feld gewählt ist. Unter dem Feld steht, wie das Werkzeug den Text
gelesen hat oder warum es ihn nicht lesen konnte.

{{ui:parts.difference}} gibt die Länge von {{ui:fields.from}} bis {{ui:fields.to}} auf drei Arten an:
{{ui:rows.calendar}} in Jahren, Monaten und Tagen, {{ui:rows.calendarDays}} und {{ui:rows.exact}} in Tagen zu 24
Stunden. Darunter stehen die Summen in je einer Einheit und zwei ISO-8601-Dauern. Kalendereinheiten werden nach der Uhr
der Zone von {{ui:fields.from}} gezählt.

{{ui:parts.shift}} verschiebt {{ui:fields.start}} um eine {{ui:fields.duration}}: `1h30m`, `90 min`, `2 weeks`, `-3d`
oder ISO 8601 wie `P3DT4H`. Ein Tag ist ein Kalendertag, daher kann ein Tag über eine Zeitumstellung hinweg 23 oder 25
Stunden dauern. Ein Monat ab dem 31. Januar endet am letzten Februartag, und das Werkzeug sagt es.

{{ui:parts.zones}} zeigt einen Zeitpunkt in jeder Zone Ihrer Liste: die Ortszeit, den Versatz und ob Sommerzeit gilt.
Die Liste stellen Sie selbst zusammen und können sie umsortieren.

Nichts läuft mit der Uhr mit: Ein leeres Feld bleibt leer, und „{{ui:moment.now}}“ schreibt die aktuelle Sekunde
einmalig.

## Schritt für Schritt {#steps}

### Zeit zwischen zwei Zeitpunkten {#tour.main}

1. Ersten Zeitpunkt in {{ui:fields.from}}: Das Werkzeug sagt, wie es ihn las. {#step.main.from}
2. Den zweiten bei {{ui:fields.to}}: Der Unterschied erscheint in Kalendereinheiten und als exakte Zeit. {#step.main.to}
3. Die Summen geben dieselbe Länge in je einer Einheit an. {#step.main.totals}
4. Zeile kopieren, hier die ISO-8601-Dauer. {#step.main.copy}

### Dauer addieren oder abziehen {#tour.shift}

1. „{{ui:moment.now}}“ schreibt die aktuelle Sekunde in {{ui:fields.start}}. {#step.shift.now}
2. Dauer eingeben. Ein Monat ab dem 31. Januar endet am letzten Februartag, das Werkzeug sagt es.
   {#step.shift.duration}
3. „{{ui:operation.subtract}}“ geht um dieselbe Dauer zurück. {#step.shift.subtract}

### Ein Zeitpunkt in vielen Zeitzonen {#tour.zones}

{{media.shot.zones}}

1. Zeitpunkt bei {{ui:fields.moment}} eingeben: Jede Zone zeigt ihre Ortszeit. {#step.zones.moment}
2. Zone bei {{ui:fields.addZone}} suchen, mit Enter hinzufügen. {#step.zones.add}
3. „{{ui:table.copyAll}}“ kopiert den Zeitpunkt je Zone, eine Zeile. {#step.zones.copyAll}

## Einstellungen {#settings}

{{facts.settings}}

- Die Zonen des Teils {{ui:parts.zones}} in Ihrer Reihenfolge: zunächst die Zone Ihres Browsers und UTC. {#setting.zones}
- Ob {{ui:parts.shift}} die Dauer addiert oder abzieht. {#setting.operation}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Vom neuen Tab aus {#new-tab}

{{facts.newTab}}

## Fragen und Antworten {#faq}

### Zählt die Anzahl der Tage den letzten Tag mit? {#faq.inclusive}

Nein. {{ui:parts.difference}} zählt von {{ui:fields.from}} bis {{ui:fields.to}} so, wie es eine Uhr tut: Vom
2024-01-31 bis zum 2024-02-29 sind es 29 Tage, und dasselbe Datum in beiden Feldern ergibt 0. Ein Datum ohne Uhrzeit
ist Mitternacht in der Zone neben dem Feld. Für eine Zählung, die erstes und letztes Datum einschließt, addieren Sie
einen Tag.

### Was ist der Unterschied zwischen {{ui:rows.calendar}}, {{ui:rows.calendarDays}} und {{ui:rows.exact}}? {#faq.rows}

{{ui:rows.calendar}} gibt Jahre, Monate und Tage an, dann die übrige Zeit; {{ui:rows.calendarDays}} gibt dieselbe Länge
mit Tagen als größter Einheit an. Beide werden nach der Uhr der Zone von {{ui:fields.from}} gezählt. {{ui:rows.exact}}
ist die tatsächlich vergangene Zeit in Tagen zu 24 Stunden. Sie gehen auseinander, wenn dazwischen die Uhr umgestellt
wurde: Vom 1. März bis zum 1. April 2024 in Europe/Berlin sind es 1 Monat, 31 Kalendertage und exakt 30 Tage 23
Stunden. Die Summen geben die exakte Zeit in je einer Einheit an; eine Summe, die nicht innerhalb von sechs
Nachkommastellen endet, wird gerundet und mit `≈` markiert. {{ui:rows.isoExact}} zählt in Stunden, `PT743H`, weil ein
Tag einer ISO-8601-Dauer ein Kalendertag ist, nicht 24 Stunden.

### Was ist ein Monat nach dem 31. Januar? {#faq.months}

Der letzte Tag des Februars: 2024-01-31 plus ein Monat ist 2024-02-29, 2023-01-31 plus ein Monat ist 2023-02-28, und
ein Hinweis sagt, dass es den 31. im Februar nicht gibt und der letzte Tag verwendet wird. Der 29. Februar 2024 plus ein
Jahr ist der 28. Februar 2025. Einen Monat zu addieren und wieder abzuziehen führt also nicht immer zurück: 2024-02-29
minus ein Monat ist 2024-01-29. Jahre und Monate werden zuerst addiert, dann Wochen und Tage, dann Stunden und kleinere
Einheiten: `P1M1D` ab 2023-01-30 ergibt 2023-03-01. Das sind die Regeln von
[Temporal](https://tc39.es/proposal-temporal/), dem TC39-Vorschlag für Datumsangaben in JavaScript, im eigenen Code des
Werkzeugs ausgeschrieben.

### Wie geht es mit der Sommerzeit um? {#faq.dst}

Mit den Zeitzonenregeln Ihres Browsers. Ein Tag ist ein Kalendertag: Ein Tag nach dem 30. März 2024, 12:00 in
Europe/Berlin, ist der 31. März, 12:00, also 23 Stunden später, während `24h` 13:00 ergibt. Wenn zwischen
{{ui:fields.from}} und {{ui:fields.to}} oder zwischen {{ui:fields.start}} und dem Ergebnis die Uhr umgestellt wird,
nennt ein Hinweis die Zone, ihre Versätze an beiden Enden und jede Umstellung. In {{ui:parts.zones}} vergleicht die
Spalte {{ui:table.dst}} den Versatz einer Zone mit dem niedrigsten Versatz, den sie in dem Jahr hat: Darüber ist
Sommerzeit. {{ui:table.footnote}}

### Was, wenn eine Uhrzeit nicht existiert oder doppelt vorkommt? {#faq.gap}

Wenn die Uhr vorgestellt wird, gibt es die Uhrzeiten in der Lücke nicht: 02:30 am 2024-03-31 in Europe/Berlin wird als
03:30 gelesen, um die Länge der Lücke vorgeschoben. Wenn die Uhr zurückgestellt wird, kommt eine Uhrzeit zweimal vor:
Das Werkzeug nimmt die erste, und sein Hinweis nennt die zweite mit ihrem Versatz, `2024-10-27T02:30:00+01:00`, die
Sie stattdessen eingeben können. Ein Ergebnis von {{ui:parts.shift}}, das dorthin fällt, wird genauso behandelt, und
ein Hinweis sagt es jedes Mal. Das ist die Wahl `compatible` von Temporal. Ein Zeitpunkt mit Versatz oder `Z` ist nie
mehrdeutig.

### Welche Daten und Uhrzeiten kann ich eingeben? {#faq.formats}

ISO 8601, wie es [RFC 3339](https://www.rfc-editor.org/rfc/rfc3339.html) schreibt: ein Datum (`2024-03-31`), Datum und
Uhrzeit (`2024-03-31T14:30` oder mit einem Leerzeichen statt `T`), mit Sekunden und Bruchteil, mit Versatz oder `Z` und
mit einer Zone in eckigen Klammern, wie [RFC 9557](https://www.rfc-editor.org/rfc/rfc9557.html) sie ergänzt
(`2023-11-14T23:13:20+01:00[Europe/Berlin]`). Ein Unix-Zeitstempel mit bis zu 11 Ziffern wird als Sekunden gelesen,
mit 12 bis 14 Ziffern als Millisekunden, und das Werkzeug sagt, was es angenommen hat; mehr Ziffern werden abgelehnt,
und {{tool:unix-time}} liest sie. Die Zeit wird in ganzen Millisekunden gezählt: {{ui:says.finerDropped}}
{{ui:says.leapSecond}} Ein Datum, das es nicht gibt, etwa 2023-02-29, wird mit der Tageszahl seines Monats abgelehnt.
Andere Schreibweisen werden ebenfalls abgelehnt:

- {{ui:says.slashed}}
- {{ui:says.notAMoment}}

### Welche Dauern kann ich eingeben? {#faq.durations}

So, wie Menschen sie schreiben — `1h30m`, `90 min`, `2 weeks`, `1 year, 2 months and 3 days`, `-3d` — oder als
ISO-8601-Dauern wie `P3DT4H` und `PT1.5H` ([RFC 3339, Anhang A](https://www.rfc-editor.org/rfc/rfc3339.html#appendix-A)).
Unter dem Feld sagt das Werkzeug, wie es die Dauer gelesen hat, in ISO 8601 und in Worten. Einheiten werden nicht in
größere umgerechnet: `90 min` bleiben 90 Minuten. Die üblichen Überraschungen, in den Worten des Werkzeugs:

- {{ui:says.mIsMinutes}}
- {{ui:says.wholeNumbers}}
- {{ui:says.signAtStart}}
- {{ui:says.isoTimeAfterT}}
- {{ui:says.isoOrder}}

### Kann es Werktage zählen oder Wochenenden überspringen? {#faq.business}

Nein. Es zählt Kalendertage und exakte Zeit und kennt weder Wochenenden noch Feiertage. Wochentage nennt es aber: Ein
Zeitpunkt-Feld nennt den Wochentag des Gelesenen, und {{ui:parts.shift}} zeigt den {{ui:rows.weekday}} des Ergebnisses.

### Wie lang darf eine Eingabe sein, und welche Daten liegen im Bereich? {#faq.limits}

Ein Zeitpunkt oder eine Dauer nimmt bis zu {{facts.limits.MAX_INPUT}} Zeichen, und die Liste von {{ui:parts.zones}}
fasst bis zu {{facts.limits.MAX_ZONES}} Zonen. Der Bereich ist der eines JavaScript-Datums
([ECMA-262, Zeitwerte](https://tc39.es/ecma262/#sec-time-values-and-time-range)): {{ui:says.outOfRange}} Die
Zeitumstellungen werden für Zeiträume bis zu {{facts.limits.MAX_SCAN_DAYS}} Tagen einzeln aufgeführt; bei einem
längeren Zeitraum nennt der Hinweis nur die Versätze an beiden Enden.

### Wird das, was ich eingebe, irgendwohin gesendet? {#faq.sent}

Nein. Das Werkzeug rechnet im Browser-Tab mit den Zeitzonendaten des Browsers, sein Code stellt keine Netzwerkanfrage,
und es funktioniert ohne Netz. Mit Pro speichert der Verlauf die eingegebenen Zeitpunkte, Dauern und Zonen im Klartext:
Ein Master-Passwort verschlüsselt sie nicht.

## Ähnliche Tools {#related}

{{facts.related}}

{{facts.checked}}
