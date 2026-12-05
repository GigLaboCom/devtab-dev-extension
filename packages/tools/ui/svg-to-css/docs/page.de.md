---
title: SVG in CSS-Data-URI umwandeln
description: 'Ein SVG in eine Data-URI für CSS background-image oder mask-image umwandeln, URL-kodiert oder als Base64, mit Vorschau. Alles im Tab: nichts wird gesendet.'
draft: true
keywords: [svg in css, svg in data uri, svg background-image, svg mask-image, svg für css kodieren, svg url encoder]
params:
  keyphrases: [svg in css, svg data uri]
---

# SVG in CSS-Data-URI umwandeln

{{facts.summary}}

{{media.demo}}

Das Tool SVG in CSS macht aus einem SVG eine `data:`-URI und schreibt sie als CSS-Zeile: ein `background-image`, ein `mask-image`, ein bloßes `url()` oder nur die URI. Es zeigt die Länge der URI in beiden Kodierungen und eine Vorschau des Bildes.

Es arbeitet im Browser-Tab, offline: Das SVG wird nie irgendwohin gesendet. Die Vorschau zeigt das SVG als Bild, ein Skript darin läuft also nicht, und eine externe Datei wird nicht geladen.

## So funktioniert es {#how}

Fügen Sie ein SVG in das linke Feld ein oder tippen Sie es ein, legen Sie eine Datei darauf ab oder öffnen Sie eine mit {{ui:options.openFile}}. Das CSS erscheint sofort rechts, mit einer Zeile, die seine Länge und die Länge in der anderen Kodierung nennt. Darunter zeigt eine Vorschau das Bild auf einem Schachbrettmuster, bei `mask-image` auch die Form als Maske.

Bei eingeschaltetem {{ui:options.minify}} lässt das Tool weg, was ein Browser nicht braucht: die XML-Deklaration, Kommentare, den Doctype und den Leerraum zwischen Tags. Text, Attributwerte und die `viewBox` bleiben, wie sie sind. Fehlt dem Wurzelelement der SVG-Namensraum, ergänzt das Tool ihn, da eine Data-URI ohne ihn nicht dargestellt wird, und ein Hinweis sagt es.

Ist das SVG kein wohlgeformtes XML, nennt die Zeile unter der Eingabe Zeile und Spalte des Fehlers; klicken Sie darauf, um den Cursor dorthin zu setzen. Ein SVG bis {{facts.limits.LIVE_INPUT}} Zeichen wird bei jeder Änderung umgewandelt, ein größeres einen Moment, nachdem Sie aufgehört haben zu tippen, in einem Hintergrund-Worker. Das Tool nimmt bis {{facts.limits.MAX_INPUT}} Zeichen.

## Schritt für Schritt {#steps}

### Ein SVG für CSS umwandeln {#tour.main}

1. SVG einfügen: Das CSS ist sofort fertig, ohne XML-Kopf und Kommentar. {#step.main.paste}
2. In Base64 ist diese URI länger; die Zeile darunter nennt beide Längen. {#step.main.base64}
3. {{kit:copy.copy}} legt das CSS in die Zwischenablage. {#step.main.copy}

### Ein Icon als Maske {#tour.mask}

1. Als `mask-image` zeigt die Vorschau auch die Form in der Textfarbe gemalt. {#step.mask.output}

### Korrekturen und Fehler {#tour.errors}

1. Einem von einer Webseite kopierten SVG fehlt oft der Namensraum: Das Tool ergänzt ihn und sagt es. {#step.errors.xmlns}
2. Ein offen gelassenes Tag: Das Tool nennt Zeile und Spalte und liefert kein CSS. {#step.errors.broken}

## Einstellungen {#settings}

{{facts.settings}}

- Was das Ergebnis ist: eine ganze `background-image`- oder `mask-image`-Deklaration, ein `url()`-Wert oder die bloße Data-URI. {#setting.output}
- Wie das SVG in der URI geschrieben wird. URL-kodiert bleibt lesbar und ist bei reinem ASCII meist kürzer; Base64 kann kürzer sein, wenn das SVG viel Text in anderen Alphabeten enthält. {#setting.encoding}
- Entfernt, was das Bild nicht verändert: die XML-Deklaration, Kommentare, den Doctype, Leerraum zwischen Tags. {#setting.minify}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Vom neuen Tab aus {#new-tab}

{{facts.newTab}}

## Fragen und Antworten {#faq}

### Wie nutze ich ein SVG als CSS-Hintergrundbild? {#faq.background}

Fügen Sie das SVG ein und lassen Sie {{ui:options.output}} auf `background-image`. Das Tool schreibt eine ganze Deklaration, etwa `background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' …");`, und {{kit:copy.copy}} legt sie in die Zwischenablage. Das Bild steckt als `data:`-URI im CSS ([RFC 2397, Abschnitt 3](https://www.rfc-editor.org/rfc/rfc2397.html#section-3)), die Seite braucht also keine eigene Datei. Für eine andere Eigenschaft wählen Sie `url()` und setzen den Wert dorthin, wo Sie ihn brauchen; `Data URI` liefert die bloße URI, etwa für das `src` eines `<img>`.

### Soll ich URL-Kodierung oder Base64 nehmen? {#faq.encoding}

Was kürzer ist, und die Zeile unter dem Ergebnis sagt es: Sie nennt die Länge in der aktuellen Kodierung und in der anderen und markiert die andere als kürzer, wenn sie es ist. Bei einem SVG in reinem ASCII ist die URL-Kodierung meist kürzer und bleibt lesbar: Ein kleines Icon braucht 144 Zeichen URL-kodiert und 174 in Base64. Base64 schreibt 4 Zeichen für je 3 Bytes ([RFC 4648, Abschnitt 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)), die URL-Kodierung dagegen 3 für jedes Byte eines Buchstabens außerhalb von ASCII, bei einem SVG mit viel Text in einem anderen Alphabet kann Base64 also kürzer sein.

### Welche Zeichen kodiert es, und warum wird # als %23 geschrieben? {#faq.characters}

Nur, was kodiert werden muss, als `%` und zwei Hex-Ziffern ([RFC 3986, Abschnitt 2.1](https://www.rfc-editor.org/rfc/rfc3986.html#section-2.1)): `%`; `#`, das das Fragment beginnen und den Rest der URI abschneiden würde ([RFC 3986, Abschnitt 3.5](https://www.rfc-editor.org/rfc/rfc3986.html#section-3.5)); `"`, das `url("…")` beenden würde; `\`, das in CSS ein Escape beginnt; `&` für ein HTML-Attribut; `<` und `>`; Steuerzeichen, darunter Zeilenumbrüche und Tabulatoren; und jedes Zeichen außerhalb von ASCII, als die Bytes seines UTF-8. Leerzeichen, `'`, `=`, `/` und der Rest bleiben, wie sie sind. Attributwerte in doppelten Anführungszeichen werden in einfachen umgeschrieben, brauchen also in `url("…")` keine Kodierung; ein Wert mit einem Apostroph behält seine doppelten Anführungszeichen, als `%22` geschrieben.

### Warum wird mein SVG-Hintergrundbild nicht angezeigt? {#faq.not-showing}

Die üblichen Ursachen sind das, was das Tool behebt. Ein SVG ohne den SVG-Namensraum am Wurzelelement, wie ein von einer Webseite kopiertes es oft ist, wird aus einer Data-URI nicht gezeichnet: Das Tool ergänzt ihn und sagt {{ui:notes.addedXmlns}} Ein SVG, das `xlink:href` ohne Deklaration des Präfixes nutzt: {{ui:notes.addedXlink}} Ein unkodiertes `#`, wie in der Farbe `#ff0000`, schneidet die URI ab; das Tool schreibt es als `%23`. Ein Skript und eine Datei, auf die das SVG verweist, funktionieren in einem CSS-Bild gar nicht: {{ui:notes.activeContent}}

### Warum heißt es, mein SVG sei kein wohlgeformtes XML? {#faq.invalid}

Eine Data-URI wird als XML gelesen, daher prüft das Tool das SVG als XML ([XML 1.0, Abschnitt 2.1](https://www.w3.org/TR/xml/#sec-well-formed)). Ist es das nicht, sagt das Tool {{ui:errors.notWellFormed}} Nennt der Parser des Browsers eine Stelle, gibt die Meldung Zeile und Spalte an; klicken Sie darauf, um den Cursor dorthin zu setzen. Die üblichen Ursachen sind ein offen gelassenes Tag, zwei Wurzelelemente, ein Präfix wie `inkscape:` ohne Deklaration und eine Entität wie `&nbsp;`, die XML nicht definiert ([XML 1.0, Entity Declared](https://www.w3.org/TR/xml/#wf-entdeclared)). Ein Dokument, dessen Wurzel nicht `<svg>` ist, etwa ein SVG, das mit dem umgebenden HTML kopiert wurde, wird mit dem Namen seiner Wurzel abgelehnt.

### Wie ändere ich die Farbe eines SVG-Icons in CSS? {#faq.color}

Entweder ändern Sie das `fill` im SVG und wandeln es erneut um, oder Sie wählen `mask-image` in {{ui:options.output}}. Als Maske zeigt die Form den eigenen Hintergrund des Elements, wo das SVG deckend ist ([CSS Masking, mask-image](https://www.w3.org/TR/css-masking-1/#the-mask-image)), `background-color: currentColor` malt sie also in der Textfarbe. Die Vorschau zeigt die Form dann ein zweites Mal, so gemalt.

### Was entfernt {{ui:options.minify}}? {#faq.minify}

Was ein Browser nicht zeichnet: die XML-Deklaration, Kommentare, den Doctype und den Leerraum zwischen Tags. In Tags lässt es ein Leerzeichen zwischen Attributen und schreibt einen Zeilenumbruch oder Tabulator in einem Wert als das Leerzeichen, als das XML ihn liest ([XML 1.0, Abschnitt 3.3.3](https://www.w3.org/TR/xml/#AVNormalize)). Leerraum in `<text>`, `<foreignObject>`, `<style>` und `<script>` bleibt, ebenso ein Doctype, der Entitäten deklariert. Es rundet keine Zahlen, schreibt keine Pfade um und ändert weder Attributwerte noch ihre Reihenfolge, noch `viewBox`, `width` oder `height`, das Bild behält also Größe und Proportionen; wie groß es gezeichnet wird, bestimmt CSS, etwa [`background-size`](https://www.w3.org/TR/css-backgrounds-3/#background-size).

### Wie groß darf ein SVG sein? {#faq.limits}

Bis {{facts.limits.MAX_INPUT}} Zeichen oder eine Datei mit so vielen Bytes; darüber sagt das Tool {{ui:messages.tooLarge max=MAX_INPUT}} Eine größere Datei: {{ui:messages.fileTooLarge max=MAX_INPUT}} Bis {{facts.limits.LIVE_INPUT}} Zeichen werden bei jeder Änderung umgewandelt. Ein größeres SVG wird einen Moment, nachdem Sie aufgehört haben zu tippen, in einem Hintergrund-Worker umgewandelt, und {{ui:messages.working}} erscheint währenddessen. Ein sehr langes Ergebnis wird teilweise gezeigt, und {{kit:copy.copy}} nimmt trotzdem alles.

### Wird das eingefügte SVG irgendwohin gesendet? {#faq.sent}

Nein. Das Tool wandelt im Browser-Tab um, und sein Code stellt keine Netzwerkanfrage, es funktioniert also auch offline. Die Vorschau zeigt das SVG als Bild, ein Skript darin läuft also nicht, und eine Datei, auf die es verweist, wird nicht geladen. Mit Pro speichert der Verlauf das SVG und das Ergebnis in diesem Browser im Klartext: Ein Master-Passwort verschlüsselt es nicht. Er speichert nie den Namen einer geöffneten Datei und ein großes SVG gar nicht: {{ui:messages.notKept}}

## Verwandte Tools {#related}

{{facts.related}}

{{facts.checked}}
