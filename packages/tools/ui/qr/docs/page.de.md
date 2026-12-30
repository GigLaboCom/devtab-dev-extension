---
title: QR-Code erstellen ohne Anmeldung
description: 'QR-Code aus Text oder WLAN-Daten erstellen, ohne Anmeldung, als SVG oder PNG speichern oder den Code in einem Bild lesen. Alles im Tab: nichts wird hochgeladen.'
keywords: [qr-code erstellen ohne anmeldung, qr code generator, qr code leser, wlan qr code, qr code svg, qr code aus bild lesen, qr code dekodieren]
params:
  keyphrases: [qr code generator, qr code leser]
---

# QR-Code erstellen ohne Anmeldung und QR-Code lesen

{{facts.summary}}

{{media.demo}}

Das QR-Code-Tool erzeugt einen Code aus beliebigem Text, etwa einem Link oder einem Token, oder aus den Daten eines WLAN-Netzwerks. Es liest auch den Code in einem Screenshot oder Foto und zeigt, was er enthält.

Es arbeitet im Browser-Tab, offline. Der Text, das WLAN-Passwort und die Bilder, die Sie ihm geben, werden nie hochgeladen.

## So funktioniert es {#how}

Tippen oder fügen Sie im Modus {{ui:mode.generate}} Text in {{ui:make.text}} ein. Der Code wird beim Tippen gezeichnet, und die Zeile darunter nennt Version, Größe, Stufe und Länge. Speichern Sie ihn mit {{ui:make.downloadSvg}} oder {{ui:make.downloadPng}}, legen Sie ihn mit {{ui:make.copyImage}} in die Zwischenablage oder kopieren Sie mit {{ui:make.copyText}}, was er enthält. Für ein Netzwerk wechseln Sie zu WLAN und füllen {{ui:make.networkName}}, {{ui:make.security}} und {{ui:make.password}} aus: Das Tool schreibt den WLAN-String, den ein Telefon versteht, und zeichnet seinen Code.

Legen Sie im Modus {{ui:mode.read}} ein Bild auf der Seite ab, fügen Sie es ein oder klicken Sie auf {{ui:read.choose}}. Das Tool findet den Code und zeigt seinen Text in {{ui:read.content}}. Ein Link wird als Text gezeigt und nie geöffnet. Ein WLAN-Code wird zusätzlich als Tabelle gezeigt, das Passwort bleibt verborgen, bis Sie es verlangen.

## Schritt für Schritt {#steps}

### Einen Code erzeugen und einen lesen {#tour.main}

1. Link einfügen: Sein Code erscheint sofort. {#step.main.text}
2. Stufe H übersteht mehr Schaden; der Code wird größer. {#step.main.level}
3. {{ui:mode.read}} zeigt den Text des Codes in einem Bild. {#step.main.image}
4. {{kit:copy.copy}} nimmt den Text. {#step.main.copy}

## Einstellungen {#settings}

{{facts.settings}}

- {{ui:mode.generate}} erzeugt einen Code; {{ui:mode.read}} liest einen aus einem Bild. {#setting.mode}
- Woraus ein Code entsteht: beliebiger Text oder die Daten eines WLAN-Netzwerks. {#setting.content}
- Wie viel des Codes beschädigt oder verdeckt sein darf und trotzdem lesbar bleibt. Eine höhere Stufe ergibt einen größeren Code. {#setting.level}
- Der weiße Rand um den Code, in Modulen. Scanner erwarten 4; manche scheitern mit weniger. {#setting.quiet}
- Pixel pro Modul der PNG-Datei und des kopierten Bildes. {#setting.px}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Als Chrome-Erweiterung nutzen {#extension}

DevTab.Dev ist eine Erweiterung für Chrome, Edge und Firefox, und dieser QR-Code-Generator ist eines ihrer Werkzeuge. Aus dem Chrome Web Store, Microsoft Edge Add-ons oder Firefox Add-ons installiert, öffnet sie sich in einem Browser-Tab ohne diese Website, funktioniert offline und belässt QR-Codes auf Ihrem Computer.

## Fragen und Antworten {#faq}

### Läuft ein hier erzeugter QR-Code ab? {#faq.expire}

Nein. Der Code enthält Ihren Text selbst, etwa einen Link oder einen WLAN-String, ohne etwas dazwischen: Es gibt keinen Kurzlink und keine Weiterleitung, die ausfallen könnte, und nichts zählt die Scans. Ein Link im Code funktioniert, solange die Seite funktioniert, auf die er zeigt.

### Wie viel Text passt in einen QR-Code? {#faq.capacity}

Das hängt von den Zeichen und der Stufe ab. Das Tool schreibt den ganzen Text in einem Modus: nur Ziffern im numerischen Modus; Ziffern, Großbuchstaben, das Leerzeichen und `$ % * + - . / :` im alphanumerischen Modus; alles andere im Byte-Modus, in UTF-8-Byte gezählt. Bei Stufe L fasst ein Code bis zu 7.089 Ziffern, 4.296 alphanumerische Zeichen oder 2.953 Byte; bei Stufe H bis zu 3.057, 1.852 oder 1.273. Die Zeile unter dem Code nennt Version, Größe, Stufe und Länge, und ein Text, der nicht passt, erhält eine Meldung mit der Grenze seines Modus und seiner Stufe.

### Was bedeuten die Stufen der Fehlerkorrektur? {#faq.levels}

Wie viel des Codes beschädigt oder verdeckt sein darf und trotzdem lesbar bleibt: {{ui:levels.L}}, {{ui:levels.M}}, {{ui:levels.Q}} oder {{ui:levels.H}}. Eine höhere Stufe fügt mehr Korrektur hinzu, derselbe Text ergibt also einen größeren Code; das Tool beginnt bei {{facts.defaults.level}}.

### Wie erzeuge ich einen QR-Code für WLAN? {#faq.wifi}

Stellen Sie {{ui:make.content}} auf WLAN und füllen Sie {{ui:make.networkName}}, {{ui:make.security}} und {{ui:make.password}} aus und haken Sie {{ui:make.hiddenNetwork}} an, wenn das Netzwerk seinen Namen nicht zeigt. Das Tool schreibt den String, den ein Telefon liest, etwa `WIFI:T:WPA;S:name;P:password;;`, mit einem Backslash vor `\`, `;`, `,`, `:` und `"` in Name und Passwort, und zeichnet seinen Code. Es warnt vor einem Passwort, das ein Telefon möglicherweise ablehnt:

- {{ui:notes.wpaLength}}
- {{ui:notes.wpaRawKey}}
- {{ui:notes.noPassword}}

### Warum kann es mein Bild nicht lesen? {#faq.read}

- {{ui:problems.notFound}}
- {{ui:problems.unreadable}}
- {{ui:problems.svg}}
- {{ui:problems.tooLarge}}

Ein größeres Bild wird vor dem Lesen auf {{facts.limits.MAX_SIDE}} Pixel an der längsten Seite verkleinert. Enthält ein Bild mehrere Codes, wird der erste gefundene gezeigt, und das Tool sagt, wie viele es sind.

### Ist es sicher, hier einen QR-Code zu lesen? {#faq.safe}

Das Lesen öffnet nichts: {{ui:read.linkNote}} Sie sehen, wohin ein Link führt, bevor Sie entscheiden, ihn zu besuchen. Ein aus einem Code gelesenes WLAN-Passwort bleibt verborgen, bis Sie es verlangen.

### Wird etwas hochgeladen, und braucht es das Internet? {#faq.sent}

Nein. Codes werden im Browser-Tab erzeugt und gelesen, der Code des Tools stellt keine Netzwerkanfrage, und es funktioniert offline. Bilder werden nie hochgeladen und nie gespeichert. Mit Pro speichert der Verlauf den Text der Codes, die Sie erzeugen und lesen; WLAN-Daten und Schlüssel für Einmalpasswörter nur verschlüsselt, mit einem Master-Passwort.

### Was ist die Ruhezone? {#faq.quiet}

Der weiße Rand um den Code, in Modulen gezählt, den Quadraten, aus denen der Code besteht. {{ui:make.quietNote}} Das Tool beginnt bei {{facts.defaults.quiet}}.

### SVG oder PNG? {#faq.formats}

{{ui:make.downloadSvg}} liefert eine Zeichnung, die in jeder Größe scharf bleibt, für den Druck. {{ui:make.downloadPng}} liefert Pixel: {{ui:make.pngSize}} legt fest, wie viele pro Modul, und das Bild ist höchstens {{facts.limits.MAX_PNG_SIDE}} Pixel an einer Seite. Der Code ist in jedem Design der Seite immer schwarz auf weiß, weil er für das Lesen durch eine Kamera gemacht ist.

### Gibt es einen QR-Code-Generator als Chrome-Erweiterung? {#faq.extension}

Ja: DevTab.Dev. Fügen Sie die Erweiterung im Chrome Web Store zu Chrome, in Microsoft Edge Add-ons zu Edge oder in Firefox Add-ons zu Firefox hinzu, und derselbe QR-Code-Generator öffnet sich im neuen Tab, offline, ohne dass etwas irgendwohin gesendet wird.

## Verwandte Tools {#related}

{{facts.related}}

{{facts.checked}}
