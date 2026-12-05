---
title: 'Datengrößen umrechnen: KB, KiB, Mbit/s'
description: 'Bytes, KB und KiB, MB und MiB, Bits und Mbit/s exakt umrechnen, Übertragungsdauer berechnen. Sagt, wie KB, MB, GB gelesen wurden. Nichts wird gesendet.'
draft: true
keywords: [datengrößen umrechnen, kb in kib, mb in mib, gib in gb, mbit/s in mb/s, bytes umrechnen, übertragungsdauer berechnen]
params:
  keyphrases: [datengrößen umrechnen, übertragungsdauer berechnen]
---

# Datengrößen umrechnen, KB und KiB, Mbit/s in MB/s

{{facts.summary}}

{{media.demo}}

Das Tool Datengrößen rechnet eine Größe oder eine Rate auf einmal in alle Einheiten um: dezimal (kB, MB, GB) und binär (KiB, MiB, GiB), Bytes und Bits. Die Zahlen sind exakt, mit ganzen Zahlen und Brüchen berechnet, nicht mit Gleitkomma. Es berechnet auch die Dauer einer Übertragung, die dafür nötige Rate oder die Größe, die sie bewegt.

Es arbeitet im Browser-Tab, offline. Nichts, was Sie eingeben, wird irgendwohin gesendet.

## So funktioniert es {#how}

Tippen Sie in {{ui:tasks.convert}} einen Wert in {{ui:fields.value}} ein: eine Größe wie `1.5 GiB` oder `250 MB` oder eine Rate wie `100 Mbps` oder `12.5 MB/s`. Eine Zahl allein sind Bytes; ein kleines `b` ist ein Bit, ein großes `B` ein Byte, und ein Hinweis sagt, wie eine zweifelhafte Einheit gelesen wurde. Darunter steht jede Einheit, jede Zeile mit eigener Kopierschaltfläche; kopiert wird die Zahl ohne Zifferngruppen.

KB, MB und GB bedeuten für die einen Potenzen von 1000 und für andere Potenzen von 1024 (unter anderem für Windows). {{ui:options.reading}} wählt, was gilt, und eine Zeile unter dem Feld sagt, was die andere Lesart ergäbe.

{{ui:tasks.transfer}} nimmt zwei von Größe, Rate und Zeit und berechnet die dritte; {{ui:fields.overhead}} zieht einen Anteil der Rate für den Protokoll-Overhead ab. {{ui:tasks.suffixes}} ist eine Tabelle, wie Programme wie dd, Kubernetes, die JVM und Redis Größensuffixe lesen.

## Schritt für Schritt {#steps}

### Eine Größe umrechnen {#tour.main}

1. Größe einfügen: alle Einheiten auf einmal, dezimal und binär, exakt bis zur letzten Ziffer. {#step.main.value}
2. Darunter dieselbe Größe in Bits. {#step.main.bits}
3. Jede Zeile kopiert ihre Zahl, ohne Zifferngruppen. {#step.main.copy}

### Wie MB gelesen wird {#tour.reading}

1. `250 MB` wird dezimal gelesen: 250.000.000 Byte. Die Zeile unter dem Feld sagt, was binär ergäbe. {#step.reading.decimal}
2. Mit {{ui:readings.binary}} bedeutet MB 1.048.576 Byte, und 250 MB sind genau 250 MiB. {#step.reading.binary}

### Wie lange eine Übertragung dauert {#tour.transfer}

{{media.shot.transfer}}

1. 4,7 GB bei 100 Mbit/s dauern 6 Minuten 16 Sekunden. {#step.transfer.rate}
2. Jede Zeile kopiert für sich: hier die Zeit als h:mm:ss. {#step.transfer.copy}

## Einstellungen {#settings}

{{facts.settings}}

- Was das Tool tut: einen Wert umrechnen, eine Übertragung berechnen oder zeigen, wie Programme Größensuffixe lesen. {#setting.task}
- Ob KB, MB, GB Potenzen von 1000 (SI) oder von 1024 (JEDEC, Windows) sind. KiB, MiB, GiB und kB sind nie zweifelhaft. {#setting.reading}
- {{ui:digits.exact}} zeigt jede Ziffer; eine Zahl signifikanter Stellen rundet die langen, mit ≈ markiert. {#setting.digits}
- Was von Größe, Rate und Zeit {{ui:tasks.transfer}} aus den anderen beiden berechnet. {#setting.solve}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Vom neuen Tab aus {#new-tab}

{{facts.newTab}}

## Fragen und Antworten {#faq}

### Was ist der Unterschied zwischen MB und MiB? {#faq.mib}

kB, MB und GB tragen die SI-Präfixe Kilo, Mega und Giga, die Potenzen von 1000 sind ([SI-Präfixe](https://www.bipm.org/en/measurement-units/si-prefixes)): 1 MB sind 1.000.000 Byte. KiB, MiB und GiB sind die binären Präfixe der IEC, Potenzen von 1024: 1 MiB sind 1.048.576 Byte. KB, MB und GB werden auch für Potenzen von 1024 verwendet, unter anderem von Windows, daher liest das Tool sie nach {{ui:options.reading}}, standardmäßig {{facts.defaults.reading}}, und die Zeile unter dem Feld sagt, was die andere Lesart ergibt: `250 MB` sind 250.000.000 Byte oder, binär, 262.144.000 Byte. Ein kleines `k`, wie in `kB`, ist immer 1000, und Einheiten mit `i` sind immer binär.

### Warum zeigt eine 1-TB-Festplatte 931 GB? {#faq.drive}

1 TB dezimal gelesen sind 1.000.000.000.000 Byte, das sind 931,322574615478515625 GiB. Ein Programm, das in Potenzen von 1024 zählt und das Ergebnis als GB schreibt, zeigt das als 931 GB. Tippen Sie `1 TB` ein, um es in jeder Einheit zu sehen.

### Wie rechne ich Mbit/s in MB/s um? {#faq.mbps}

Durch 8 teilen: Ein Byte hat 8 Bit. `100 Mbps` sind 12,5 MB/s oder 11,920928955078125 MiB/s. Eine Bitrate folgt nicht {{ui:options.reading}}: Verbindungsgeschwindigkeiten sind SI, `100 Mbps` sind also immer 100.000.000 Bit pro Sekunde, während `MB/s` wie bei Größen der Lesart folgt. In einer Einheit ist ein kleines `b` ein Bit und ein großes `B` ein Byte: `20mb` wird als Megabit gelesen, und ein Hinweis sagt das und wie man Megabyte schreibt. Raten gelten pro Sekunde: `Mbps`, `Mbit/s`, `MB/s`, `MiB/s`; `5 MB/h` wird abgelehnt, und das Tool verlangt `MB/s`.

### Wie lange dauert eine Übertragung? {#faq.transfer}

{{ui:tasks.transfer}} nimmt zwei von Größe, Rate und Zeit und berechnet die dritte: `4.7 GB` bei `100 Mbps` dauern 6 Minuten 16 Sekunden. Eine Zeit kann als {{ui:placeholders.time}} geschrieben werden. {{ui:fields.overhead}} zieht einen Anteil der Rate für den Protokoll-Overhead ab: Bei 12,5 % beträgt die effektive Rate 87,5 Mbit/s, und dieselbe Übertragung dauert etwa 7 Minuten 9,714 Sekunden.

### Wie liest es Kommas und Punkte in einer Zahl? {#faq.numbers}

Eine Zahl wie `1,500` oder `1.500`, mit einem Zeichen und genau drei Ziffern danach, kann beides bedeuten, daher sagt das Tool, wie es sie gelesen hat: `1,500 MB` als 1500 (ein Komma zwischen Tausendern) und `1.500 MB` als 1,5 (ein Dezimalpunkt), jeweils mit einem Hinweis, wie man das andere schreibt. Sonst ist ein einzelnes Zeichen das Dezimalzeichen: `1,5 GB` sind 1,5 GB. Bei beiden ist das letzte das Dezimalzeichen: `1,234.5` und `1.234,5` sind dasselbe. Leerzeichen und `_` können Ziffern gruppieren, und `1e9 B` ist ein Exponent. Eine Zahl allein sind Bytes: {{ui:notes.noUnit}}

### Was bedeuten die Fehlermeldungen? {#faq.messages}

Die meisten nennen die Spalte, in der das Problem liegt.

- `512m`, `4K` oder `256Mi`: Ein Präfix ohne `B` oder `bit` ist keine Einheit. Das Tool bietet die drei Lesarten an, etwa `4 kB`, `4 KiB` oder `4 kbit`, und verweist auf {{ui:tasks.suffixes}}.
- Eine unbekannte Einheit wie `XB` wird mit einer Liste der Einheiten abgelehnt, die das Tool kennt.
- {{ui:errors.negative}} {{ui:errors.sign}}
- {{ui:errors.noNumber}} {{ui:errors.leadingMark}}
- {{ui:errors.zeroRate}}
- Ein Wert mit mehr als {{facts.limits.MAX_TEXT}} Zeichen wird abgelehnt.

### Was bedeuten K, M und G in dd, Kubernetes oder der JVM? {#faq.suffixes}

Das hängt vom Programm ab. {{ui:tasks.suffixes}} listet, wie neun Programme Größensuffixe lesen, jeweils nach ihrer eigenen Dokumentation. Die JVM: {{ui:suffixes.rows.jvm.means}}. Redis: {{ui:suffixes.rows.redis.means}}. Kubernetes-Speicher: {{ui:suffixes.rows.kubernetes.means}}.

### Sind die Zahlen exakt? {#faq.exact}

Ja. Das Tool arbeitet mit ganzen Zahlen und Brüchen, nicht mit Gleitkomma, daher sind `1.5 GiB` genau 1.610.612.736 Byte, und ein kleiner Wert wird mit jeder Ziffer geschrieben, nie mit einem Exponenten. Ein Bruch, der nie endet, wird gerundet und mit `≈` markiert; eine Übertragungsdauer nennt auch den exakten Bruch, etwa 3008/7 Sekunden. {{ui:options.digits}} rundet lange Zahlen auf weniger signifikante Stellen; der ganze Teil wird nie gekürzt.

### Wird irgendetwas, das ich eingebe, irgendwohin gesendet? {#faq.sent}

Nein. Das Tool berechnet alles im Browser-Tab, und sein Code stellt keine Netzwerkanfrage, es funktioniert also auch offline. Mit Pro speichert der Verlauf in diesem Browser die umgerechneten Werte und die Felder einer Übertragung, mit der Lesart von KB, MB, GB, im Klartext: Ein Master-Passwort verschlüsselt sie nicht.

## Verwandte Tools {#related}

{{facts.related}}

{{facts.checked}}
