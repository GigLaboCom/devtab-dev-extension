---
title: Markdown-Vorschau, offline und sicher
description: 'Sehen Sie, wie Markdown aussieht: Überschriften, Tabellen, Code, Aufgabenlisten. Nichts wird geladen oder ausgeführt, der Text bleibt auf Ihrem Computer.'
keywords: [markdown vorschau, markdown viewer, markdown in html, readme vorschau, gfm vorschau, markdown editor]
params:
  keyphrases: [markdown vorschau, markdown in html]
---

# Markdown-Vorschau

{{facts.summary}}

{{media.demo}}

Das Tool Markdown-Vorschau zeigt, wie eine README, die Beschreibung eines Pull Requests oder eine Antwort aussieht, bevor Sie sie absenden: Überschriften, Listen, Tabellen, Code, Zitate, Links und Aufgabenlisten.

Die Vorschau lädt nichts und führt nichts aus. Ein Bild wird nicht abgerufen, ein Skript nicht ausgeführt, und ein Link öffnet sich nur, wenn Sie ihn anklicken, in einem neuen Tab. Der Text bleibt im Browser-Tab, und das Tool funktioniert offline.

## So funktioniert es {#how}

Tippen oder fügen Sie Markdown links ein. Die Vorschau rechts folgt jeder Änderung. Text über {{facts.limits.LIVE_INPUT}} Zeichen wird einen Moment, nachdem Sie aufgehört haben zu tippen, in einem Hintergrund-Worker gezeichnet, die Seite bleibt also bedienbar. Das Tool nimmt bis {{facts.limits.MAX_INPUT}} Zeichen.

Anstelle eines Bildes zeichnet die Vorschau einen Rahmen mit dem Text des Bildes; fahren Sie darüber, um die Adresse zu sehen, die nicht geladen wurde. Ein Link auf eine andere Datei eines Repositorys, etwa `./CONTRIBUTING.md`, wird gezeigt, öffnet sich aber nicht. In Markdown geschriebenes HTML wird als Text gezeigt, nicht ausgeführt.

{{ui:panes.copyHtml}} kopiert das HTML der Vorschau, wie es gezeichnet ist, zum Einfügen in eine E-Mail oder ein CMS.

## Schritt für Schritt {#steps}

### Eine README in der Vorschau ansehen und ihr HTML kopieren {#tour.main}

1. Markdown einfügen: Die Vorschau zeichnet es sofort. {#step.main.paste}
2. Das Bild wird nicht geladen: Ein Rahmen zeigt stattdessen seinen Text. {#step.main.image}
3. {{ui:panes.copyHtml}} kopiert das HTML der Vorschau. {#step.main.copy}

### HTML in Markdown {#tour.raw}

{{media.shot.raw-html}}

1. HTML-Tags im Markdown werden als Text gezeigt, nicht ausgeführt. {#step.raw.paste}
2. Das kopierte HTML enthält sie ebenfalls als Text. {#step.raw.copy}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Als Chrome-Erweiterung nutzen {#extension}

DevTab.Dev ist eine Erweiterung für Chrome, Edge und Firefox, und diese Markdown-Vorschau ist eines ihrer Werkzeuge. Aus dem Chrome Web Store, Microsoft Edge Add-ons oder Firefox Add-ons installiert, öffnet sie sich in einem Browser-Tab ohne diese Website, funktioniert offline und belässt Markdown auf Ihrem Computer.

## Fragen und Antworten {#faq}

### Welchem Markdown folgt es? {#faq.flavour}

[CommonMark 0.31.2](https://spec.commonmark.org/0.31.2/), mit Tabellen, Durchstreichen mit zwei Tilden (`~~text~~`) und Aufgabenlisten aus [GitHub Flavored Markdown](https://github.github.com/gfm/). Eine Adresse mit `https://` oder `http://` und eine E-Mail-Adresse werden zu Links; `www.example.com` ohne Schema bleibt Text. Die Tests des Tools führen jedes Beispiel der CommonMark-Spezifikation aus: Sie werden so dargestellt, wie die Spezifikation es sagt, außer wo das Tool HTML als Text zeigt, ein Bild als Rahmen zeichnet oder aus einer Adresse einen Link macht. Fußnoten, Mathematik, Diagramme, Überschrift-IDs und Farben im Code werden nicht unterstützt: Eine Fußnotenmarke wie `[^1]` erscheint als Link, der sich nicht öffnet, und ein Codeblock behält seine Sprache nur als Klasse.

### Warum wird ein einzelner Zeilenumbruch ignoriert? {#faq.breaks}

In einem Absatz ist ein einzelner Zeilenumbruch ein weicher Umbruch und erscheint als Leerzeichen ([CommonMark, soft line breaks](https://spec.commonmark.org/0.31.2/#soft-line-breaks)). Um die Zeile umzubrechen, beenden Sie sie mit zwei Leerzeichen oder einem Backslash ([hard line breaks](https://spec.commonmark.org/0.31.2/#hard-line-breaks)); eine leere Zeile beginnt einen neuen Absatz. `<br>` ist HTML, und die Vorschau zeigt es als Text.

### Warum wird meine Tabelle nicht als Tabelle gezeigt? {#faq.tables}

Eine Tabelle braucht eine Kopfzeile und direkt darunter eine Trennzeile wie `|---|---|` mit ebenso vielen Zellen wie der Kopf ([GitHub Flavored Markdown, Tabellen](https://github.github.com/gfm/#tables-extension-)). Ohne die Trennzeile oder mit einer anderen Zahl von Zellen bleiben die Zeilen ein Absatz. Die senkrechten Striche an den Enden einer Zeile dürfen entfallen, Doppelpunkte in der Trennzeile richten eine Spalte aus, und eine Tabelle darf hier ohne Leerzeile auf eine Textzeile folgen. Ein senkrechter Strich in einer Zelle wird `\|` geschrieben, auch in Code. Eine Zelle kann keinen Zeilenumbruch enthalten: `<br>` erscheint als Text.

### Warum wird meine Überschrift oder Liste nicht gezeigt? {#faq.blocks}

- `#Titel` ist Text: Eine Überschrift braucht ein Leerzeichen nach dem `#` ([CommonMark, ATX headings](https://spec.commonmark.org/0.31.2/#atx-headings)).
- Eine nummerierte Liste, die direkt nach einer Textzeile beginnt, muss mit `1.` beginnen; `2.` ist dort Teil des Absatzes ([CommonMark, lists](https://spec.commonmark.org/0.31.2/#lists)).
- Ein verschachtelter Eintrag wird so weit eingerückt wie der Text des Eintrags darüber, zwei Leerzeichen unter `- `; mit einem Leerzeichen ist er der nächste Eintrag derselben Liste ([CommonMark, list items](https://spec.commonmark.org/0.31.2/#list-items)).

### Warum werden Bilder nicht gezeigt? {#faq.images}

Die Vorschau lädt nichts, daher nimmt das Öffnen eines Textes nie Kontakt zu einem Server auf. Anstelle eines Bildes zeichnet sie einen Rahmen mit dem Alternativtext des Bildes; fahren Sie über den Rahmen, um die Adresse zu sehen, die nicht geladen wurde. Auch die Größe eines Bildes lässt sich nicht festlegen: Das `<img>`-Tag, das sie festlegen würde, ist HTML und wird als Text gezeigt.

### Warum wird mein HTML als Text gezeigt? {#faq.html}

In Markdown geschriebenes HTML wird nie ausgeführt, ein eingefügter Text kann also kein Skript ausführen oder etwas laden. Ein Tag, ein Kommentar `<!-- … -->`, `<details>` oder `<br>` erscheint als der Text, den Sie geschrieben haben. CommonMark erlaubt solches HTML ([HTML blocks](https://spec.commonmark.org/0.31.2/#html-blocks)); diese Vorschau schaltet es absichtlich ab.

### Warum öffnet sich ein Link nicht? {#faq.links}

Nur Links mit `https:`, `http:` und `mailto:` öffnen sich, in einem neuen Tab, wenn Sie sie anklicken. Ein Link auf eine andere Datei eines Repositorys, etwa `./CONTRIBUTING.md`, und ein Link auf eine Überschrift, etwa `#install`, werden gezeigt, öffnen sich aber nicht; fahren Sie darüber, um die Adresse zu sehen. Ein `javascript:`- oder `data:`-Link bleibt der Text, den Sie geschrieben haben.

### Was kopiert {{ui:panes.copyHtml}}? {#faq.copy}

Das HTML der Vorschau, wie es gezeichnet ist: nur die Elemente und Attribute, die die Vorschau behält, Links mit `target="_blank"` und `rel="noopener noreferrer"`, Bilder als Rahmen und Spaltenausrichtung als Klassen statt Styles. Es ist bereit zum Einfügen in eine E-Mail oder ein CMS.

### Wie groß darf ein Text sein? {#faq.limits}

Bis {{facts.limits.MAX_INPUT}} Zeichen; ein größerer: {{ui:errors.tooLarge max=MAX_INPUT}} Bis {{facts.limits.LIVE_INPUT}} Zeichen folgt die Vorschau jeder Änderung; ein längerer Text wird {{facts.limits.SETTLE_MS}} ms, nachdem Sie aufgehört haben zu tippen, in einem Hintergrund-Worker gezeichnet.

### Wird mein Text irgendwohin gesendet? {#faq.sent}

Nein. Die Vorschau wird im Browser-Tab gezeichnet, der Code des Tools stellt keine Netzwerkanfrage, lädt kein Bild und führt kein Skript aus, und es funktioniert offline. Mit Pro speichert der Verlauf das Markdown in diesem Browser im Klartext: Ein Master-Passwort verschlüsselt es nicht.

### Gibt es eine Markdown-Vorschau als Chrome-Erweiterung? {#faq.extension}

Ja: DevTab.Dev. Fügen Sie die Erweiterung im Chrome Web Store zu Chrome, in Microsoft Edge Add-ons zu Edge oder in Firefox Add-ons zu Firefox hinzu, und dieselbe Markdown-Vorschau öffnet sich im neuen Tab, offline, ohne dass etwas irgendwohin gesendet wird.

## Verwandte Tools {#related}

{{facts.related}}

{{facts.checked}}
