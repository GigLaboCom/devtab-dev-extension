---
title: Lorem-ipsum-Generator
description: 'Lorem-ipsum-Platzhaltertext erzeugen: Wörter, Sätze oder Absätze, als reiner Text oder HTML. Er entsteht im Tab, offline, und wird nirgendwohin gesendet.'
draft: true
keywords: [lorem ipsum, lorem ipsum generator, blindtext, blindtext generator, platzhaltertext, dummy text]
params:
  keyphrases: [lorem ipsum generator, blindtext]
---

# Lorem-ipsum-Generator

{{facts.summary}}

{{media.demo}}

Das Lorem-Ipsum-Werkzeug erzeugt Platzhaltertext in der Länge, die Sie brauchen: für ein Layout, eine E-Mail-Vorlage,
einen Seitentest oder eine Datenbankzeile. Niemand hält ihn für echten Text.

Die Wörter stammen aus dem klassischen Lorem-ipsum-Absatz und werden zufällig zusammengesetzt. Der Text entsteht im
Browser-Tab und funktioniert offline.

## So funktioniert es {#how}

Das Werkzeug öffnet sich mit drei fertigen Absätzen. Wählen Sie {{ui:units.words}}, {{ui:units.sentences}} oder
{{ui:units.paragraphs}} und tippen Sie in {{ui:options.count}} die Anzahl: Der Text folgt sofort. Die Zeile unter dem
Ergebnis zählt seine Wörter und Zeichen.

Eine Änderung an einer Einstellung behält die bisherigen Zufallsentscheidungen. Verlangen Sie vier statt drei Absätze,
bleiben die ersten drei, wie sie waren. {{ui:options.generate}} erzeugt einen neuen Text mit denselben Einstellungen.
{{kit:copy.copy}} legt das ganze Ergebnis in die Zwischenablage.

## Schritt für Schritt {#steps}

### Wörter, der klassische Anfang und ein zufälliger {#tour.main}

1. {{ui:units.words}}: drei Wörter, vom klassischen Anfang. {#step.main.words}
2. Mehr Wörter: Nach dem Anfang sind sie zufällig. {#step.main.count}
3. {{ui:options.startWithLorem}} ausschalten: alles zufällig. {#step.main.opening}
4. {{kit:copy.copy}} übernimmt den ganzen Text. {#step.main.copy}

### Eine Anzahl außerhalb des Bereichs {#tour.count}

1. Mehr als {{facts.limits.MAX_PARAGRAPHS}} Absätze werden abgelehnt: Der Text bleibt, wie er war. {#step.count.tooMany}
2. Wieder im Bereich: Der erste Absatz ist derselbe. {#step.count.inRange}
3. {{ui:options.generate}} erzeugt einen neuen Text mit denselben Einstellungen. {#step.count.generate}

## Einstellungen {#settings}

{{facts.settings}}

- Was die Anzahl zählt: Wörter, Sätze oder Absätze. Eine Anzahl über dem Limit der neuen Einheit wird auf dieses Limit
  gesetzt. {#setting.unit}
- Wie viele Wörter, Sätze oder Absätze erzeugt werden. {#setting.count}
- Beginnt den Text mit `Lorem ipsum dolor sit amet, consectetur adipiscing elit.` Ausgeschaltet ist jedes Wort
  zufällig. {#setting.startWithLorem}
- {{ui:formats.plain}} setzt eine Leerzeile zwischen die Absätze. HTML setzt jeden Absatz in ein `<p>`-Tag.
  {#setting.format}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Fragen und Antworten {#faq}

### Was bedeutet Lorem ipsum? {#faq.meaning}

Als Ganzes nichts. Der klassische Absatz ist eine verstümmelte Passage aus Ciceros „De finibus bonorum et malorum“
(Abschnitte 1.32–33, 45 v. Chr.): lateinische Wörter, zerschnitten und verändert, die keine Sätze mehr ergeben. Er füllt
ein Layout wie echter Text, und niemand bleibt stehen, um ihn zu lesen.

### Welche Wörter verwendet es? {#faq.words}

Nur die Wörter des klassischen Absatzes, der mit `Lorem ipsum dolor sit amet` beginnt, jedes einmal gezählt, in
Kleinschreibung. Das Werkzeug wählt sie zufällig, alle gleich wahrscheinlich, und nie dasselbe Wort zweimal hintereinander.
Jeder Text beginnt mit den Wörtern des klassischen ersten Satzes, `Lorem ipsum dolor sit amet, consectetur adipiscing elit.`,
es sei denn, {{ui:options.startWithLorem}} ist ausgeschaltet.

### Wie lang sind seine Sätze und Absätze? {#faq.length}

Ein Satz hat 5 bis 14 Wörter, mit einem Komma irgendwo in der Mitte, wenn er 9 oder mehr hat. Ein Absatz hat 3 bis 6
Sätze. Für eine exakte Länge wählen Sie {{ui:units.words}}: Die Zeile unter dem Ergebnis zählt Wörter und Zeichen.

### Wie viel Text kann es erzeugen? {#faq.limits}

Bis zu {{facts.limits.MAX_WORDS}} Wörter, {{facts.limits.MAX_SENTENCES}} Sätze oder {{facts.limits.MAX_PARAGRAPHS}}
Absätze. Eine Anzahl über dem Limit wird mit einer Meldung unter {{ui:options.count}} abgelehnt; der Wechsel zu einer
Einheit mit kleinerem Limit senkt die Anzahl auf dieses Limit.

### Kann es HTML erzeugen? {#faq.html}

Ja. Ist {{ui:options.format}} auf HTML gesetzt, steht jeder Absatz in einem `<p>`-Tag, ein Absatz pro Zeile.
{{ui:formats.plain}} setzt stattdessen eine Leerzeile zwischen die Absätze. Die Wörter sind in beiden gleich.

### Warum ändert sich der Text, wenn ich eine Einstellung ändere, und wann nicht? {#faq.random}

Eine Änderung an einer Einstellung behält die bisherigen Zufallsentscheidungen: Verlangen Sie vier statt drei Absätze,
bleiben die ersten drei, wie sie waren. {{ui:options.generate}} erzeugt einen neuen Text mit denselben Einstellungen. Die
Entscheidungen stammen vom kryptografischen Zufallsgenerator des Browsers. Mit Pro speichert der Verlauf die
Einstellungen, nicht den Text: Ein Eintrag öffnet sich mit einem neuen Text.

## Ähnliche Werkzeuge {#related}

{{facts.related}}

{{facts.checked}}
