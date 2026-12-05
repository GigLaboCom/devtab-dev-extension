---
title: Zufallsstring- und Token-Generator
description: 'Erzeugen Sie Zufallsstrings aus einem Alphabet oder Zufallsbytes als Hex oder Base64, für Tokens, Schlüssel und Testdaten. Im Tab erzeugt, nie gesendet.'
draft: true
keywords: [zufallsstring generator, zufälliges token, zufällige hex-zahl, zufallsbytes, api-key generator, passwort generator, secret generator]
params:
  keyphrases: [zufallsstring generator, hex generator]
---

# Zufallsstring- und Token-Generator

{{facts.summary}}

{{media.demo}}

Das Werkzeug Random String erzeugt Strings für Programme: Tokens, Secrets, Kennungen, Testdaten. Die Zeichen stammen aus
einem fertigen oder eigenen Alphabet, oder Sie nehmen rohe Bytes in Hex oder Base64. Ein String oder Tausende auf einmal.

Alles entsteht im Browser-Tab mit dem kryptografischen Zufallsgenerator des Browsers. Nichts wird irgendwohin gesendet,
und das Werkzeug funktioniert auch offline.

## So funktioniert es {#how}

Das Werkzeug öffnet sich mit fertigen Strings. Im Modus {{ui:mode.characters}} wählen Sie das {{ui:options.alphabet}}
und die {{ui:options.length}}; im Modus {{ui:mode.bytes}} wählen Sie die Anzahl der {{ui:options.bytes}} und die
{{ui:options.encoding}}. Jede Änderung erzeugt sofort neue Strings, und {{ui:result.generate}} erzeugt mit denselben
Einstellungen neue. Eine Zeile unter den Schaltflächen nennt die Entropie jedes Strings in Bit.

Bei jeder Änderung werden insgesamt bis zu {{facts.limits.LIVE_TOTAL}} Zeichen erzeugt; ein größerer Stapel entsteht
einen Moment, nachdem Sie aufgehört haben zu tippen. Ein langer Stapel erscheint in einem Feld, bereit zum Kopieren.

## Schritt für Schritt {#steps}

### Strings, dann ein Schlüssel in Hex {#tour.main}

1. Zehn Strings aus Buchstaben und Ziffern sind sofort da. {#step.main.strings}
2. {{ui:mode.bytes}} liefert stattdessen Zufallsbytes in Hex. {#step.main.bytes}
3. {{ui:options.count}} auf 1: ein einzelner Schlüssel. {#step.main.count}
4. {{ui:result.copy}} legt ihn in die Zwischenablage. {#step.main.copy}

### Das Alphabet wählen {#tour.alphabet}

1. {{ui:presets.crockford}} lässt I, L, O und U weg. {#step.alphabet.crockford}
2. Eine kürzere {{ui:options.length}} ergibt Codes zum Vorlesen. {#step.alphabet.length}
3. {{ui:presets.custom}} nimmt beliebige Zeichen. {#step.alphabet.custom}
4. Vier Buchstaben: zwei Bit Entropie pro Zeichen. {#step.alphabet.acgt}

## Einstellungen {#settings}

{{facts.settings}}

- {{ui:mode.characters}} zieht Zeichen aus einem Alphabet. {{ui:mode.bytes}} nimmt Zufallsbytes und schreibt sie in einer
  Kodierung. {#setting.mode}
- Die Zeichen, aus denen gezogen wird: ein fertiges Alphabet oder {{ui:presets.custom}}. {#setting.preset}
- Ihr eigenes Alphabet für {{ui:presets.custom}}: mindestens zwei verschiedene Zeichen, keine Leerzeichen. Ein
  wiederholtes Zeichen wird einmal verwendet. {#setting.custom}
- Wie viele Zeichen jeder String im Modus {{ui:mode.characters}} hat. {#setting.length}
- Wie viele Zufallsbytes jeder String im Modus {{ui:mode.bytes}} enthält. {#setting.bytes}
- Wie die Bytes geschrieben werden. {#setting.encoding}
- Wie viele Strings auf einmal erzeugt werden, beim Kopieren einer pro Zeile. {#setting.count}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Fragen und Antworten {#faq}

### Sind die Strings sicher genug für Tokens und Secrets? {#faq.secure}

Sie stammen aus dem kryptografischen Zufallsgenerator des Browsers
([`crypto.getRandomValues`](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues)), nicht aus
`Math.random`, das nicht für Sicherheitszwecke gedacht ist
([MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math/random)). Jedes Zeichen wird
mit Rejection Sampling gezogen, sodass jedes Zeichen des Alphabets gleich wahrscheinlich ist, egal wie groß es ist; im
Modus {{ui:mode.bytes}} werden die Bytes so geschrieben, wie der Generator sie liefert. Der Code des Werkzeugs sendet
keine Netzwerkanfrage und funktioniert offline.

### Wie viele Bit Entropie hat ein String? {#faq.entropy}

Die Zeile unter den Schaltflächen nennt sie für jeden String. Im Modus {{ui:mode.characters}} ist es die Länge mal
log2 der Alphabetgröße: Ein Hex-Zeichen ergibt 4 Bit, ein {{ui:presets.base64url}}-Zeichen 6. Im Modus
{{ui:mode.bytes}} ergibt jedes Byte 8 Bit, gleich welche Kodierung. Mehr Bit machen einen String schwerer zu erraten:
Jedes Bit verdoppelt die Zahl der Strings, die jemand ausprobieren müsste.

### Was ist der Unterschied zwischen {{ui:mode.characters}} und {{ui:mode.bytes}}? {#faq.modes}

{{ui:mode.characters}} zieht jedes Zeichen aus einem Alphabet, sodass Sie die Länge des Strings wählen.
{{ui:mode.bytes}} nimmt Zufallsbytes und schreibt sie in einer Kodierung, sodass Sie wählen, wie viel Zufall er enthält:
Hex schreibt jedes Byte als zwei Zeichen, Base64 als vier Zeichen für drei Bytes
([RFC 4648](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)), mit `=` als Auffüllung am Ende, wenn die Bytes keine
volle Gruppe ergeben. Base64url verwendet `-` und `_` statt `+` und `/` und hat keine Auffüllung, sodass der String in
eine URL oder einen Dateinamen passt ([RFC 4648, Abschnitt 5](https://www.rfc-editor.org/rfc/rfc4648.html#section-5)).

### Was ist Crockford Base32? {#faq.crockford}

Ein Alphabet aus den Ziffern und den Großbuchstaben ohne `I`, `L`, `O` und `U`. In einem von Hand abgeschriebenen String
gibt es kein `O`, das man für `0` hält, und kein `I` oder `L`, das man für `1` hält.

### Können zwei Strings gleich sein? {#faq.repeat}

Ja, grundsätzlich: Jeder String wird für sich gezogen, und das Werkzeug entfernt keine Wiederholungen. Bei wenigen Bit,
etwa bei einem kurzen String aus {{ui:presets.digits}}, ist eine Wiederholung in einem großen Stapel wahrscheinlich; bei
vielen Bit ist sie nicht zu erwarten.

### Was akzeptiert ein eigenes Alphabet? {#faq.custom}

Mindestens zwei verschiedene Zeichen und keine Leerzeichen oder Zeilenumbrüche; ein zweimal getipptes Zeichen wird einmal
verwendet.

- {{ui:errors.customEmpty}}
- {{ui:errors.customTwo}}
- {{ui:errors.customSpace}}
- Ein kombinierendes Zeichen oder eine Hälfte eines Surrogatpaars wird abgelehnt: Es ist kein ganzes Zeichen, oder es
  verbindet sich mit dem Zeichen daneben.

### Wie viele Strings kann es auf einmal erzeugen? {#faq.limits}

Bis zu {{facts.limits.LIMITS.count}} Strings mit je bis zu {{facts.limits.LIMITS.length}} Zeichen oder
{{facts.limits.LIMITS.bytes}} Bytes und insgesamt {{facts.limits.LIMITS.total}} Zeichen oder Bytes. Ein eigenes Alphabet
hat bis zu {{facts.limits.LIMITS.alphabet}} Zeichen. Bei jeder Änderung werden insgesamt bis zu
{{facts.limits.LIVE_TOTAL}} Zeichen erzeugt; ein größerer Stapel entsteht {{facts.limits.SETTLE_MS}} ms, nachdem Sie
aufgehört haben zu tippen.

### Speichert das Werkzeug die Strings? {#faq.kept}

Nur mit Pro, gesetztem Master-Passwort und entsperrtem Verlauf, und dann nur verschlüsselt. Ohne Master-Passwort oder
bei gesperrtem Verlauf wird nichts gespeichert, und ein Stapel über 1 MiB wird nie gespeichert.

## Ähnliche Werkzeuge {#related}

{{facts.related}}

{{facts.checked}}
