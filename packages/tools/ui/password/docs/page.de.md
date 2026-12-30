---
title: Passwort- und Passphrase-Generator
description: 'Starke Passwörter aus Zufallszeichen oder Passphrasen aus Zufallswörtern erzeugen und ihre Stärke in Bit sehen. Im Tab erzeugt, nie irgendwohin gesendet.'
keywords: [passwort generator, passphrase generator, zufälliges passwort, starkes passwort, diceware, passwort entropie]
params:
  keyphrases: [passwort generator, passphrase generator]
---

# Passwort- und Passphrase-Generator

{{facts.summary}}

{{media.demo}}

Der Passwort-Generator erzeugt Passwörter aus Zufallszeichen oder Passphrasen aus Zufallswörtern. Er zeigt ihre Stärke in Bit Entropie und kopiert sie mit einem Klick.

Die Passwörter entstehen im Browser-Tab mit dem kryptografischen Zufallsgenerator des Browsers. Sie werden nie irgendwohin gesendet, und das Tool funktioniert offline.

## So funktioniert es {#how}

Ein Passwort ist fertig, sobald das Tool sich öffnet. Wählen Sie {{ui:options.length}} und die Zeichensätze: Jeder gewählte Satz liefert mindestens ein Zeichen jedes Passworts. Jede Änderung einer Einstellung erzeugt sofort neue Passwörter, das gezeigte Passwort passt also immer zu den gezeigten Einstellungen. {{ui:result.generate}} erzeugt neue mit denselben Einstellungen.

Unter dem Passwort nennt eine Zeile seine Stärke: die Entropie der Einstellungen in Bit und woraus sie berechnet ist. Es ist die Stärke der Einstellungen, nicht eines einzelnen Passworts: Wer sie kennt, muss bis zu so viele Versuche machen.

Der Modus {{ui:mode.words}} erzeugt eine Passphrase aus der EFF Large Wordlist mit {{facts.limits.WORD_LIST_SIZE}} Wörtern, die sich leichter merken und tippen lässt.

## Schritt für Schritt {#steps}

### Ein Passwort oder eine Passphrase erzeugen {#tour.main}

1. Ein Passwort ist sofort fertig, mit seiner Stärke. {#step.main.password}
2. {{ui:mode.words}} erzeugt eine Passphrase aus Zufallswörtern. {#step.main.words}
3. {{ui:options.capitalize}} fügt die Großbuchstaben hinzu. {#step.main.capitalize}
4. {{kit:copy.copy}} legt es ab. {#step.main.copy}

### Nur die Sonderzeichen, die eine Website akzeptiert {#tour.symbols}

1. Nur die Sonderzeichen behalten, die die Website akzeptiert: Die Stärke wird neu berechnet. {#step.symbols.allowed}
2. {{ui:options.avoidLookAlike}} lässt sie weg. {#step.symbols.lookAlike}

### Mehrere Passwörter auf einmal {#tour.several}

1. {{ui:options.count}} erzeugt mehrere Passwörter zur Auswahl. {#step.several.count}
2. {{ui:result.copyAll}} kopiert sie, eines pro Zeile. {#step.several.copyAll}

## Einstellungen {#settings}

{{facts.settings}}

- {{ui:mode.chars}} baut ein Passwort aus den Zeichensätzen. {{ui:mode.words}} baut eine Passphrase aus Zufallswörtern. {#setting.mode}
- Wie viele Zeichen ein Passwort hat. {#setting.length}
- Nutzt die Großbuchstaben A bis Z. {#setting.setsUpper}
- Nutzt die Kleinbuchstaben a bis z. {#setting.setsLower}
- Nutzt die Ziffern 0 bis 9. {#setting.setsDigits}
- Nutzt die in {{ui:options.symbolsToUse}} aufgeführten Sonderzeichen. {#setting.setsSymbols}
- Die Sonderzeichen, aus denen gezogen wird: zunächst alle 32 ASCII-Satzzeichen. Entfernen Sie die, die eine Website nicht akzeptiert; {{ui:options.resetSymbols}} bringt alle zurück. {#setting.symbols}
- Lässt 0, O, 1, I, l und | weg, die sich leicht verwechseln lassen, wenn ein Passwort vom Bildschirm gelesen wird. {#setting.avoidLookAlike}
- Wie viele Wörter eine Passphrase hat. {#setting.words}
- Was zwischen den Wörtern einer Passphrase steht. {#setting.separator}
- Beginnt jedes Wort einer Passphrase mit einem Großbuchstaben. Es fügt keine Stärke hinzu. {#setting.capitalize}
- Wie viele Passwörter auf einmal erzeugt werden. Jedes hat eine eigene Kopierschaltfläche, und {{ui:result.copyAll}} kopiert alle. {#setting.count}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Als Chrome-Erweiterung nutzen {#extension}

DevTab.Dev ist eine Erweiterung für Chrome, Edge und Firefox, und dieser Passwort-Generator ist eines ihrer Werkzeuge. Aus dem Chrome Web Store, Microsoft Edge Add-ons oder Firefox Add-ons installiert, öffnet sie sich in einem Browser-Tab ohne diese Website, funktioniert offline und belässt Passwörter auf Ihrem Computer.

## Fragen und Antworten {#faq}

### Ist es sicher, hier ein Passwort zu erzeugen? {#faq.safe}

Das Passwort entsteht im Browser-Tab mit dem kryptografischen Zufallsgenerator des Browsers ([`crypto.getRandomValues`](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues)), und der Code des Tools stellt keine Netzwerkanfrage, es funktioniert also offline. Jedes Zeichen und jedes Wort wird mit Rejection Sampling gezogen: Jedes ist gleich wahrscheinlich, ohne Verzerrung zum Anfang eines Satzes hin. Mit Pro speichert der Verlauf Passwörter nur mit einem Master-Passwort verschlüsselt und nie im Klartext.

### Was bedeutet „Bit Entropie“? {#faq.entropy}

Wie viele Versuche jemand braucht, der Ihre Einstellungen kennt, aber nicht das Passwort: bis zu 2 hoch dieser Zahl. Jedes Bit verdoppelt die Versuche. Das Tool zählt jedes Passwort, das die Einstellungen ergeben können, die Zahl ist also die Stärke der Einstellungen, nicht des einen gezeigten Passworts, und sie wird abgerundet, damit sie nie mehr aussagt, als sie ist.

### Wie verändern Länge und Zeichensätze die Stärke? {#faq.length}

Ein längeres Passwort und mehr Sätze geben beide mehr Bit, und die Stärkezeile zeigt das Ergebnis sofort. Ein Zeichen mehr vervielfacht die Versuche etwa um die Größe aller gewählten Sätze zusammen; ein Satz mehr macht diese Größe größer. {{ui:options.avoidLookAlike}} macht die Sätze kleiner, und die Zeile zählt auch das.

### Warum hat jedes Passwort eine Ziffer und ein Sonderzeichen? {#faq.sets}

Jeder gewählte Satz liefert mindestens ein Zeichen jedes Passworts. Das Tool erzeugt ganze Passwörter und verwirft die, denen ein Satz fehlt, sodass jedes behaltene Passwort gleich wahrscheinlich ist. Die Stärkezeile zählt nur Passwörter mit jedem Satz, weshalb sie etwas niedriger ist als bei gleicher Länge ohne die Regel.

### Eine Website akzeptiert einige Sonderzeichen nicht. Was kann ich tun? {#faq.symbols}

Entfernen Sie sie aus {{ui:options.symbolsToUse}}: Das Tool zieht nur aus den dort verbliebenen Sonderzeichen, und {{ui:options.resetSymbols}} bringt alle zurück. Dort lassen sich nur ASCII-Satzzeichen verwenden. Nimmt die Website gar keine Sonderzeichen, schalten Sie {{ui:options.symbols}} aus.

### Passwort oder Passphrase? {#faq.passphrase}

{{ui:mode.words}} erzeugt eine Passphrase aus Zufallswörtern der EFF Large Wordlist mit {{facts.limits.WORD_LIST_SIZE}} Wörtern: Jedes Wort vervielfacht die Versuche mit {{facts.limits.WORD_LIST_SIZE}}. Eine Passphrase lässt sich leichter merken und tippen als Zufallszeichen. Die Wörter werden unabhängig gezogen, ein Wort kann sich also wiederholen. Das Trennzeichen und {{ui:options.capitalize}} sind nicht zufällig und fügen keine Stärke hinzu.

### Was bedeuten die Meldungen? {#faq.messages}

- {{ui:errors.sets}}
- {{ui:errors.symbolsEmpty}}
- {{ui:errors.symbolsLookAlike}}
- {{ui:errors.generation}} Ein kurzes Passwort mit vielen Sätzen hat selten ein Zeichen jedes Satzes, und das Tool hält nach {{facts.limits.MAX_REJECTED}} Versuchen in Folge an.
- {{ui:errors.random}}

### Behält das Tool meine Passwörter? {#faq.kept}

Nur mit Pro, gesetztem Master-Passwort und entsperrtem Verlauf, und dann nur verschlüsselt. Ohne Master-Passwort oder bei gesperrtem Verlauf wird nichts gespeichert. Ein kopiertes Passwort bleibt in der Zwischenablage, bis Sie etwas anderes kopieren.

### Gibt es einen Passwort-Generator als Chrome-Erweiterung? {#faq.extension}

Ja: DevTab.Dev. Fügen Sie die Erweiterung im Chrome Web Store zu Chrome, in Microsoft Edge Add-ons zu Edge oder in Firefox Add-ons zu Firefox hinzu, und derselbe Passwort-Generator öffnet sich im neuen Tab, offline, ohne dass etwas irgendwohin gesendet wird.

## Verwandte Tools {#related}

{{facts.related}}

{{facts.checked}}
