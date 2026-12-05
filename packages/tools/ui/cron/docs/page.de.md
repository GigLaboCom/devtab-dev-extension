---
title: Cron-Ausdruck erklären, nächste Ausführungen
description: 'Einen Cron-Ausdruck in Worten erklären und die nächsten Ausführungen in jeder Zeitzone auflisten. Unix-Cron, Cron mit Sekunden und Quartz, im Browser-Tab.'
draft: true
keywords: [cron ausdruck, crontab, cron erklärt, cron nächste ausführung, quartz cron, cron zeitplan]
params:
  keyphrases: [cron ausdruck erklären, cron nächste ausführungen]
---

# Cron-Ausdruck erklären mit den nächsten Ausführungen

{{facts.summary}}

{{media.demo}}

Das Cron-Tool liest einen Cron-Ausdruck, sagt, für welchen Dialekt es ihn hält, beschreibt den Zeitplan in Worten und listet die nächsten Zeitpunkte der Ausführung auf, jeweils mit der Zeit bis dahin.

Es arbeitet im Browser-Tab, offline. Nichts, was Sie eingeben, wird irgendwohin gesendet.

## So funktioniert es {#how}

Tippen oder fügen Sie einen Ausdruck in {{ui:options.expression}} ein. Unter dem Feld sagt das Tool, wie es ihn gelesen hat: Unix-Cron mit 5 Feldern, Cron mit Sekunden mit 6 oder Quartz mit 6 oder 7. Ein Makro wie `@daily` wird aufgelöst, und eine ganze crontab-Zeile wird akzeptiert: Der Befehl nach dem fünften Feld wird ignoriert. Ein Fehler nennt die Spalte, in der er liegt.

Darunter folgen die Beschreibung in Worten, Hinweise zu Stellen, an denen die Regeln von Cron leicht falsch gelesen werden, und die Tabelle der nächsten Ausführungen in der gewählten {{ui:options.timeZone}}. Rund um eine Umstellung der Sommerzeit markiert die Tabelle die Ausführungen, die sich verschieben, und eine Zeile erklärt, was Cron dann tut. {{ui:buttons.copyDescription}} und {{ui:buttons.copyRuns}} legen das eine oder das andere in die Zwischenablage; die Ausführungen werden als ISO-8601-Zeiten mit ihrem Offset kopiert.

## Schritt für Schritt {#steps}

### Einen Ausdruck und seine nächsten Ausführungen lesen {#tour.main}

1. Ausdruck einfügen: Das Tool sagt, wie es ihn gelesen hat, und beschreibt ihn in Worten. {#step.main.expression}
2. Die nächsten Ausführungen, mit der Zeit bis dahin: Die erste ist in 14 Stunden. {#step.main.runs}
3. {{ui:buttons.copyRuns}}: als ISO-8601-Zeiten. {#step.main.copy}

### Tag des Monats oder Wochentag {#tour.dayOr}

1. Bei zwei gesetzten Tagesfeldern läuft Cron an einem der beiden Tage. {#step.dayOr.both}

### Eine Zeile aus einer crontab {#tour.crontab}

{{media.shot.crontab}}

1. Eine ganze crontab-Zeile wird gelesen; der Befehl danach entfällt. {#step.crontab.line}

## Einstellungen {#settings}

{{facts.settings}}

- Wie die Felder gelesen werden. {{ui:dialects.auto}} richtet sich nach ihrer Anzahl: 5 ist Unix-Cron, 7 ist Quartz, und 6 ist Quartz, wenn ein Tagesfeld `?` ist, sonst Cron mit Sekunden. Wählen Sie einen Dialekt, um den Ausdruck nur nach seinen Regeln zu lesen. {#setting.dialect}
- Die Zone, in der die nächsten Ausführungen gezählt und angezeigt werden. Ihre eigene Zone und UTC stehen oben in der Liste. {#setting.timeZone}
- Wie viele nächste Ausführungen die Tabelle auflistet. {#setting.runs}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Vom neuen Tab aus {#new-tab}

{{facts.newTab}}

## Fragen und Antworten {#faq}

### Was bedeuten die Fehlermeldungen? {#faq.errors}

Ein Fehler beginnt mit der Spalte des fehlerhaften Teils, in Zeichen ab 1 gezählt. Die üblichen:

- Eine Zahl außerhalb ihres Feldes nennt das Feld und seinen Bereich: Minute 0–59, Stunde 0–23, Tag des Monats 1–31, Monat 1–12, Wochentag 0–7 (1–7 in Quartz) und Jahr {{facts.limits.MIN_YEAR}}–{{facts.limits.MAX_YEAR}}. Die ersten fünf sind die Bereiche von [POSIX crontab](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/crontab.html#tag_20_25_07), mit der 7 zusätzlich für Sonntag.
- Ein Bereich muss aufsteigen: `22-2` läuft rückwärts, weil ein Bereich nicht über Mitternacht oder das Ende der Woche hinausläuft. Schreiben Sie stattdessen zwei Bereiche: `22-23,0-2`.
- Ein Schritt nach `/` muss eine ganze Zahl ab 1 sein: `*/0` und `*/x` werden abgelehnt.
- {{ui:errors.emptyItem}}: zwei Kommas hintereinander oder ein Komma an einem Ende einer Liste.
- Ein Ausdruck mit mehr als {{facts.limits.MAX_INPUT}} Zeichen wird abgelehnt, bevor er gelesen wird.

### Was bedeutet ? in einem Cron-Ausdruck? {#faq.question}

`?` bedeutet „irgendein Tag“ und überlässt die Wahl des Tages dem anderen Tagesfeld. Nur die beiden Tagesfelder nehmen es an, und nur als ganzes Feld: Sonst sagt das Tool {{ui:errors.questionDaysOnly}} oder {{ui:errors.questionWhole}}. Quartz braucht es in genau einem von ihnen: {{ui:errors.quartzNeedsQuestion}}, wenn keines es hat, und {{ui:errors.quartzOneQuestion}}, wenn beide es haben. In Unix-Cron und in Cron mit Sekunden wird `?` als `*` gelesen.

### Was bedeuten 5, 6 und 7 Felder? {#faq.fields}

Fünf Felder sind Unix-Cron: Minute, Stunde, Tag des Monats, Monat und Wochentag ([POSIX crontab](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/crontab.html#tag_20_25_07)). Sechs Felder stellen die Sekunden voran, wie Spring es tut. Quartz nimmt sechs oder sieben: die Sekunden zuerst und ein optionales Jahr zuletzt. Steht {{ui:options.dialect}} auf {{ui:dialects.auto}}, werden sechs Felder als Quartz gelesen, wenn ein Tagesfeld `?` ist, sonst als Cron mit Sekunden; unter dem Feld sagt das Tool, wie es den Ausdruck gelesen hat. Wählen Sie einen Dialekt, um den Ausdruck nur nach seinen Regeln zu lesen: Er nimmt dann nur seine eigene Zahl von Feldern. Sechs Felder mit dem Jahr zuletzt und ohne Sekunden sind keiner davon: `0 12 * * ? *` sagt {{ui:errors.questionDaysOnly}}.

### Ist Sonntag 0 oder 7? {#faq.sunday}

Beides, in Unix-Cron und in Cron mit Sekunden: [POSIX crontab](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/crontab.html#tag_20_25_07) nummeriert die Tage von 0 bis 6 ab Sonntag, und das Tool nimmt auch 7 als Sonntag, daher ist `5-7` Freitag bis Sonntag. Quartz nummeriert die Tage von 1 = Sonntag bis 7 = Samstag, und 0 liegt dort außerhalb des Bereichs. Bei sechs oder sieben Feldern und einer Zahl im Wochentag sagt ein Hinweis, wie sie gelesen wurde. Mit Sekunden: {{ui:notes.secondsDowNumbers}} Quartz: {{ui:notes.quartzDowNumbers}} Namen wie `MON` oder `fri` bedeuten in jedem Dialekt denselben Tag.

### Wie werden Tag des Monats und Wochentag verknüpft? {#faq.days}

Sind beide Tagesfelder gesetzt, ist ein Tag, der eines von ihnen erfüllt, ein Ausführungstag: Das ist die Regel von Cron ([POSIX crontab](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/crontab.html#tag_20_25_07)). So läuft `0 0 1 * MON` am 1. jedes Monats und an jedem Montag, und das Tool sagt {{ui:notes.or}} Beginnt eines der beiden Felder mit `*`, muss ein Tag beide erfüllen: `0 0 1 * */2` läuft am 1. nur, wenn es ein Sonntag, Dienstag, Donnerstag oder Samstag ist, und das Tool sagt {{ui:notes.andStar}} In Quartz ist ein Tagesfeld immer `?`, das andere entscheidet also allein.

### Liest es L, W und #? {#faq.special}

Ja, in jedem Dialekt und in jeder Schreibweise, jeweils als ganzes Tagesfeld:

- `L` ist der letzte Tag des Monats, `L-3` drei Tage davor, `LW` der letzte Werktag (Montag bis Freitag).
- `15W` ist der Werktag, der dem 15. am nächsten liegt, nie in einem anderen Monat: Ist der 1. ein Samstag, ist `1W` Montag, der 3.
- `FRIL` ist der letzte Freitag des Monats und `MON#2` der zweite Montag. `MON#5` läuft nur in Monaten mit einem fünften Montag.

In einer Liste mit anderen Werten werden sie abgelehnt: {{ui:errors.domWhole}} oder {{ui:errors.dowWhole}}. `L` allein im Wochentag sagt {{ui:errors.dowLAlone}}.

### Wie geht es mit Zeitzonen und Sommerzeit um? {#faq.dst}

Die Ausführungen werden nach den Uhren der Zone in {{ui:options.timeZone}} gezählt: {{facts.defaults.timeZone}}, bis Sie eine andere wählen, wobei Ihre eigene Zone oben in der Liste steht. {{ui:buttons.copyRuns}} kopiert sie als ISO-8601-Zeiten mit ihrem Offset. Wenn die Uhren umgestellt werden, markiert die Tabelle die Ausführungen, die sich verschieben, {{ui:runs.afterGap}} oder {{ui:runs.repeated}}, und sagt: {{ui:runs.dst}} Eine feste Uhrzeit heißt, dass weder das Minuten- noch das Stundenfeld mit `*` beginnt. In Europe/Berlin läuft `30 2 * * *` in der Nacht, in der die Uhren vorgestellt werden, um 03:00, und `*/30 2 * * *` läuft in dieser Nacht nicht.

### Warum heißt es, der Ausdruck laufe nie? {#faq.never}

Das Tool sucht Ausführungen Tag für Tag, bis zu {{facts.limits.HORIZON_YEARS}} Jahre voraus (ein ganzer Kalenderzyklus), und wenn es keine findet, sagt es, warum:

- Kein gewählter Monat hat den Tag: `0 0 30 2 *` verlangt den 30. Februar.
- Das Jahresfeld enthält nur vergangene Jahre.
- Überhaupt kein Tag passt: {{ui:noRuns.never years=HORIZON_YEARS}}

Die Beschreibung in Worten zeigt trotzdem, was der Ausdruck verlangt.

### Kann ich eine Zeile aus einer crontab einfügen? {#faq.crontab}

Ja. Ist das sechste Wort ein Befehl oder ein Benutzername und kein Cron-Feld, liest das Tool die ersten fünf Felder als Unix-Cron und sagt {{ui:readAs.crontab}}. Die Makros `@yearly`, `@annually`, `@monthly`, `@weekly`, `@daily`, `@midnight` und `@hourly` werden in ihre fünf Felder aufgelöst, in jeder Schreibweise. `@reboot` hat keine Zeiten zum Auflisten: {{ui:errors.reboot}}

### Wird der Ausdruck irgendwohin gesendet? {#faq.sent}

Nein. Das Tool liest den Ausdruck, beschreibt ihn und berechnet die Ausführungen im Browser-Tab; sein Code stellt keine Netzwerkanfrage, es funktioniert also offline. Mit Pro speichert der Verlauf in diesem Browser die eingegebenen oder eingefügten Ausdrücke mit Dialekt, Zeitzone und Anzahl der Ausführungen im Klartext. Die Ausführungen werden beim Öffnen eines Eintrags neu berechnet.

## Verwandte Tools {#related}

{{facts.related}}

{{facts.checked}}
