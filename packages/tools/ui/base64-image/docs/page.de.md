---
title: Bild in Base64 und Data-URI dekodieren
description: 'Bild in Data-URI, Base64, img-Tag oder CSS-url() umwandeln, Data-URI zurück in ein Bild zum Ansehen und Speichern. Nichts verlässt Ihren Rechner.'
draft: true
keywords: [bild in base64, base64 in bild, data uri, png in base64, svg in data uri, css background base64, base64 bild anzeigen, base64 image decoder]
params:
  keyphrases: [bild in base64, base64 in bild]
---

# Bild in Base64 und Data-URI dekodieren

{{facts.summary}}

{{media.demo}}

Base64 Image bringt ein Icon oder ein Bild als Text in HTML, CSS oder JSON und zeigt das Bild, das in einer Data-URI
steckt. Es nimmt PNG, JPEG, GIF, WebP, AVIF, BMP, ICO und SVG.

Es arbeitet im Browser-Tab, auch offline. Das Bild wird auf Ihrem Computer gelesen und nirgendwohin gesendet, und das
Tool ruft nie eine Adresse ab.

## So funktioniert es {#how}

Im Modus {{ui:options.encode}} ziehen Sie ein Bild auf die Seite, fügen es ein oder drücken {{ui:drop.choose}}. Das Tool
erkennt das Format an den Bytes, nicht am Dateinamen, und zeigt eine Vorschau mit Typ, Abmessungen, Größe und Länge des
Base64. {{ui:panes.result}} enthält das Bild in der unter {{ui:options.output}} gewählten Form.

Im Modus {{ui:options.decode}} fügen Sie eine Data-URI oder nacktes Base64 ein; auch ein `url(…)` aus CSS oder ein
`<img>`-Tag mit seinem `src` funktioniert. Das Tool zeigt das Bild mit denselben Angaben. Gibt die Data-URI einen anderen
Typ an, als die Bytes haben, sagt es das. {{ui:buttons.saveImage}} speichert das Bild mit der richtigen Endung,
{{ui:buttons.copyDataUri}} kopiert es als Data-URI mit dem wahren Typ, und {{ui:buttons.copyImage}} kopiert das Bild
selbst.

Ein SVG wird als Bild angezeigt: Seine Skripte laufen nicht, und seine Links werden nicht geladen. Enthält es welche,
warnt ein Hinweis, dass sie laufen können, wenn die gespeicherte Datei in einem Browser geöffnet wird.

## Schritt für Schritt {#steps}

### Ein Icon in CSS einbetten {#tour.main}

1. Bild wählen: Es wird mit Typ, Größe und Data-URI angezeigt. {#step.main.image}
2. Unter {{ui:options.output}} verpackt CSS url() die Data-URI für ein Stylesheet. {#step.main.css}
3. {{kit:copy.copy}} kopiert das Ergebnis. {#step.main.copy}

### Das Bild in einer Data-URI sehen {#tour.decode}

{{media.shot.declared}}

1. {{ui:options.decode}} nimmt eine Data-URI oder Base64. {#step.decode.mode}
2. Data-URI einfügen: Das Bild wird gezeigt, ein falscher angegebener Typ benannt. {#step.decode.paste}

## Einstellungen {#settings}

{{facts.settings}}

- {{ui:options.encode}} macht aus einem Bild Text; {{ui:options.decode}} macht aus Text wieder ein Bild. {#setting.mode}
- In welcher Form {{ui:panes.result}} das Bild enthält: als Data-URI, als nacktes Base64, als HTML-`<img>`-Tag mit Breite
  und Höhe oder als CSS-`url()`. {#setting.form}
- Für nacktes Base64: eine Zeile oder Zeilen von 64 oder 76 Zeichen. {#setting.lineLength}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Vom neuen Tab aus {#new-tab}

{{facts.newTab}}

## Fragen und Antworten {#faq}

### Wie bette ich ein Base64-Bild in HTML oder CSS ein? {#faq.embed}

Wählen Sie im Modus {{ui:options.encode}} das Bild und dann die Form unter {{ui:options.output}}. HTML `<img>` ergibt
`<img src="data:image/png;base64,…" width="…" height="…" alt="">`, mit Breite und Höhe aus dem Bild (weggelassen, wenn
das Bild sie nicht angibt). CSS `url()` ergibt `url("data:…")` für ein Stylesheet. Beide enthalten eine Data-URI, das in
die Adresse geschriebene Bild ([MDN: data: URLs](https://developer.mozilla.org/en-US/docs/Web/URI/Reference/Schemes/data)).
Für ein SVG als CSS-`background-image` oder `mask-image` gibt es außerdem {{tool:svg-to-css}}.

### Wie sehe ich das Bild in einer Data-URI? {#faq.decode}

Fügen Sie im Modus {{ui:options.decode}} die Data-URI, nacktes Base64, ein CSS-`url(…)` oder ein ganzes `<img>`-Tag
ein. Das Tool zeigt das Bild mit Typ, Abmessungen und Größe. {{ui:buttons.saveImage}} speichert es mit der Endung seines
wahren Typs, {{ui:buttons.copyDataUri}} kopiert es als Data-URI mit diesem Typ, und {{ui:buttons.copyImage}} kopiert das
Bild als PNG. Gibt die Data-URI einen anderen Typ an, als die Bytes haben, etwa `image/gif` für ein PNG, sagt ein Hinweis
das.

### Welche Bildformate nimmt es? {#faq.formats}

PNG, JPEG, GIF, WebP, AVIF, BMP, ICO und SVG, erkannt an den Bytes und nie am Namen: Ein JPEG namens logo.png ist ein
JPEG. TIFF und HEIC werden beim Namen abgelehnt, weil Chrome sie nicht anzeigen kann. Alles andere, ein PDF oder reiner
Text, ist {{ui:errors.notAnImage}}. {{tool:base64-file}} nimmt eine Datei beliebiger Art.

### Ist es sicher, ein SVG aus einer Data-URI zu öffnen? {#faq.svg}

Hier ja: Das Tool zeigt ein SVG nur als Bild, wo ein Browser kein Skript ausführt und keine externe Datei lädt
([MDN: SVG as an image](https://developer.mozilla.org/en-US/docs/Web/SVG/Guides/SVG_as_an_image)). Die Tests der
Erweiterung fügen feindliche SVGs ein und prüfen, dass kein Skript läuft und keine Anfrage den Browser verlässt. Als
Dokument geöffnet, kann die gespeicherte Datei handeln; hat das SVG Skripte oder externe Verweise, sagt das Tool:
{{ui:messages.activeSvg}}

### Wird mein Bild irgendwohin gesendet? {#faq.sent}

Nein. Das Bild wird im Browser-Tab gelesen, und der Code des Tools stellt keine Netzwerkanfrage, es funktioniert also
auch offline. Eine im Modus {{ui:options.decode}} eingefügte Adresse wird nicht abgerufen: {{ui:errors.address}} Mit Pro
speichert der Verlauf das Bild bis 1 MiB in diesem Browser, mit Typ, Größe, Abmessungen und Ausgabeform, unverschlüsselt.
Den Dateinamen oder den Base64-Text speichert er nie.

### Warum ist das Base64 größer als das Bild? {#faq.size}

Base64 schreibt je 3 Bytes als 4 Zeichen ([RFC 4648, Abschnitt 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)),
ist also etwa ein Drittel länger als die Datei: Ein PNG von 78 Bytes sind 104 Zeichen. Das Tool zeigt beides,
{{ui:facts.size}} und {{ui:facts.base64Length}}. Der Standard für Data-URIs nennt das Schema nur für kurze Werte nützlich
([RFC 2397, Abschnitt 2](https://www.rfc-editor.org/rfc/rfc2397.html#section-2)).

### Was bedeuten die Fehlermeldungen? {#faq.messages}

- {{ui:errors.noComma}}: Die Eingabe beginnt mit `data:`, aber nichts trennt den Typ von den Daten.
- {{ui:errors.noSrc}}
- Ein ungültiges Zeichen, in Anführungszeichen genannt, mit Zeile und Spalte: Es steht in keinem Base64-Alphabet.
  Leerzeichen und Zeilenumbrüche werden übersprungen. {{ui:errors.misplacedPadding}} und {{ui:errors.oneTooMany}} heißen,
  dass das Base64 abgeschnitten ist oder überzählige Zeichen hat
  ([RFC 4648, Abschnitt 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)).
- {{ui:errors.notAnImage}}: Die Bytes gehören zu keinem der Formate, die es nimmt.
- {{ui:preview.damaged}} Der Typ wurde erkannt, aber der Browser konnte das Bild nicht zeichnen.
- Keine Vorschau für ein Bild, dessen Header mehr als {{facts.limits.MAX_PREVIEW_PIXELS}} Pixel angibt: Eine kleine Datei
  kann eine riesige Größe angeben, und sie zu dekodieren würde Gigabytes brauchen. Die Meldung nennt die Größe, die der
  Header angibt.

### Wie große Bilder verarbeitet es? {#faq.limits}

Eine Datei bis {{facts.limits.MAX_IMAGE_BYTES}} Byte beim Kodieren und bis {{facts.limits.MAX_INPUT_CHARS}} Zeichen beim
Dekodieren; eine längere Eingabe sagt {{ui:messages.inputTooLarge max=MAX_INPUT_CHARS}} Bis zu
{{facts.limits.LIVE_INPUT_CHARS}} Zeichen werden während der Eingabe dekodiert, eine längere Eingabe einen Moment nach
der letzten Eingabe.

### Welches Base64 schreibt und liest es? {#faq.standard}

Es schreibt das Standard-Alphabet mit Padding ([RFC 4648, Abschnitt 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4))
und die Data-URI mit dem Typ, den die Bytes haben ([RFC 2397](https://www.rfc-editor.org/rfc/rfc2397.html)).
{{ui:options.lineLength}} teilt nur nacktes Base64: Eine Data-URI, ein `<img>`-Tag und ein `url()` bleiben in einer
Zeile. Es liest sowohl das Standard- als auch das URL-sichere Alphabet, mit oder ohne Padding und Zeilenumbrüche, und
eine mit Prozent-Maskierung statt Base64 geschriebene Data-URI.

## Ähnliche Tools {#related}

{{facts.related}}

{{facts.checked}}
