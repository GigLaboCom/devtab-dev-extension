---
title: Texte vergleichen online, nebeneinander
description: 'Texte vergleichen online: zwei Dateien oder eingefügte Texte nebeneinander, mit Syntaxhervorhebung und Live-Bearbeitung. Läuft im Tab; nichts wird gesendet.'
draft: true
keywords: [texte vergleichen online, textvergleich, diff checker, texte vergleichen, code vergleichen, zwei dateien vergleichen, diff nebeneinander, diff tool]
params:
  keyphrases: [textvergleich, code vergleichen, diff checker]
---

# Texte vergleichen online: Code und Dateien nebeneinander

{{facts.summary}}

Der Textvergleich ist der Weg aus den Tools zu „Code vergleichen“: Öffnen Sie ihn aus der Liste der Tools, der Suche oder der Palette, und die Erweiterung geht direkt zu „Code vergleichen“, dem Vergleich zweier Texte. Es gibt in DevTab.Dev einen Vergleich, und er ist derselbe, den Sie für Code nutzen.

„Code vergleichen“ zeigt links das Original und rechts den geänderten Text. Geänderte Blöcke sind eingefärbt, die Zeilen sind auf beiden Seiten nummeriert, und ein Zähler sagt, wie viele Blöcke sich geändert haben und wie viele Zeilen hinzugekommen oder entfernt worden sind. Die Texte werden in der gewählten Sprache hervorgehoben; die Sprache wird am Dateinamen erkannt, wenn es einen gibt.

## So funktioniert es {#how}

Legen Sie eine oder zwei Dateien auf der Seite ab, öffnen Sie sie, fügen Sie auf jeder Seite einen Text ein oder schalten Sie eine Seite auf Bearbeiten und tippen Sie. Werden zwei Dateien auf einmal abgelegt, ist die erste das Original. Der Vergleich folgt jeder Änderung, und eine bearbeitete Seite lässt sich in eine Datei speichern.

Der Vergleich läuft im Browser-Tab, in einem aus Rust kompilierten Modul, und funktioniert offline: Die Texte werden nie irgendwohin gesendet und nicht gespeichert. Bis Sie Ihre eigenen Texte mitbringen, wird ein Beispiel gezeigt.

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Fragen und Antworten {#faq}

### Warum öffnet der Textvergleich „Code vergleichen“? {#faq.opens}

DevTab.Dev hat einen Vergleich zweier Texte, „Code vergleichen“, und der Textvergleich ist der Weg dorthin aus den Tools: Die Liste, die Suche und die Palette finden ihn mit Wörtern wie diff, vergleichen und nebeneinander. Der Textvergleich hat keine eigene Seite; geöffnet, bittet er die Erweiterung, zu „Code vergleichen“ zu gehen.

### Bringt mich „Zurück“ dorthin, wo ich war? {#faq.back}

Ja. Der Textvergleich ersetzt seine eigene Adresse durch die von „Code vergleichen“, statt eine hinzuzufügen, sodass „Zurück“ zur Seite führt, auf der Sie waren, bevor Sie ihn geöffnet haben.

### Ist es sicher, meine Texte einzufügen? {#faq.safe}

Der Textvergleich selbst sieht sie nie: Er nimmt keinen Text, gibt nichts an „Code vergleichen“ weiter, und sein Code stellt keine Netzwerkanfrage. Die Texte bringen Sie zu „Code vergleichen“. Was der Verlauf speichert: {{ui:history.records}}

### Kann ich ihn öffnen, indem ich auf dem neuen Tab einen Text oder ein Diff einfüge? {#faq.paste}

Nein. Ein Vergleich braucht zwei Texte, und der neue Tab sieht nur den, den Sie einfügen, der Textvergleich bietet sich daher für einen eingefügten Text nicht an. Auch ein eingefügtes Unified Diff wird nicht erkannt. Öffnen Sie den Textvergleich oder „Code vergleichen“ und bringen Sie beide Texte dorthin.

### Warum heißt es, er sei hier nicht verfügbar? {#faq.unavailable}

{{ui:messages.unavailable}} Sie sehen diese Zeile, wenn die Seite, die das Tool zeigt, „Code vergleichen“ nicht öffnen kann: Sie hat keinen Vergleich, oder der Wechsel dorthin ist fehlgeschlagen. In der Erweiterung öffnet der Textvergleich „Code vergleichen“ sofort.

## Verwandte Tools {#related}

{{facts.related}}

{{facts.checked}}
