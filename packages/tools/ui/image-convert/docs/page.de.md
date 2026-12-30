---
title: PNG in WebP und WebP in PNG umwandeln
description: 'PNG in WebP umwandeln und WebP in PNG umwandeln, auch JPEG; skalieren, SVG zeichnen, favicon.ico erzeugen. Die Bilder bleiben auf Ihrem Computer.'
keywords: [png in webp umwandeln, webp in png umwandeln, bildkonverter, png in webp, png in jpg, webp in png, bildgröße ändern, svg in png, favicon generator, ico konverter]
params:
  keyphrases: [bildkonverter, png in webp, favicon generator]
---

# PNG in WebP umwandeln und WebP in PNG umwandeln, JPEG, Favicons

{{facts.summary}}

{{media.demo}}

Der Bildkonverter ändert Format und Größe von Bildern, zeichnet ein SVG in der gewählten Größe und erzeugt aus einem Bild eine favicon.ico und Sets von PNG-Icons. Er arbeitet im Browser-Tab, offline: Die Bilder werden nie irgendwohin gesendet.

Er liest PNG, JPEG, WebP, GIF, BMP, ICO, AVIF und SVG und schreibt PNG, JPEG und WebP. Der Typ einer Datei wird an ihren ersten Bytes erkannt, nicht an ihrem Namen.

## So funktioniert es {#how}

Fügen Sie im Modus {{ui:options.convert}} bis zu {{facts.limits.MAX_FILES}} Bilder mit {{ui:drop.imagesChoose}} hinzu, durch Ablegen auf der Seite oder durch Einfügen eines Bildes. Jede Datei wird mit ihrem Typ, ihrer Größe in Pixeln und ihrer Größe in Byte aufgelistet; eine Datei, die das Tool nicht lesen kann, nennt sofort den Grund. Wählen Sie das Format und die Größe und klicken Sie dann auf {{ui:options.convert}}. Die Bilder werden nacheinander in einem Hintergrund-Worker umgewandelt, und jedes Ergebnis zeigt eine Vorschau, seine Größe und seinen Anteil am Original, mit {{ui:options.save}}. Zwei oder mehr Ergebnisse lassen sich mit {{ui:options.saveAll}} gemeinsam speichern.

Metadaten werden nicht übernommen: EXIF (mit der Kamera, dem Datum und dem GPS-Standort), Kommentare und Farbprofile entfallen, und Farben werden nach sRGB umgerechnet. Ein Foto wird vor der Umwandlung aufgerichtet.

Geben Sie im Modus {{ui:options.icons}} ein Bild an – ein Quadrat ab 512 px oder ein SVG – und klicken Sie auf {{ui:options.makeIcons}}. Das Tool erzeugt favicon.ico mit den angehakten Größen und die gewählten PNG-Sets und schreibt die HTML- oder Manifest-Zeilen, die sie verknüpfen, in {{ui:options.markup}}.

## Schritt für Schritt {#steps}

### Einen Screenshot in WebP umwandeln {#tour.main}

1. Ein Bild zum Umwandeln wählen. {#step.main.choose}
2. In {{ui:options.format}} WebP wählen. {#step.main.format}
3. Unter {{ui:options.size}} {{ui:sizeModes.width}} wählen. {#step.main.size}
4. Die Breite eintippen; die Höhe folgt. {#step.main.width}
5. {{ui:options.convert}} erzeugt das WebP-Bild, bereit zum Speichern. {#step.main.convert}

### Ein Favicon aus einem SVG erzeugen {#tour.icons}

1. {{ui:options.icons}}: Icons aus einem Bild erzeugen. {#step.icons.task}
2. Ein SVG wählen: Es wird für jede Icon-Größe neu gezeichnet. {#step.icons.source}
3. {{ui:options.makeIcons}} erzeugt Dateien und das HTML dazu. {#step.icons.make}

## Einstellungen {#settings}

{{facts.settings}}

- Bilder umwandeln oder Icons aus einem Bild erzeugen. {#setting.task}
- Das Format der Ergebnisse. PNG ist verlustfrei; JPEG hat keine Transparenz; WebP behält Transparenz und kann verlustfrei sein. {#setting.format}
- Die Qualität des JPEG-Encoders, von 1 bis 100. Niedriger ergibt kleinere Dateien mit mehr Artefakten. {#setting.jpegQuality}
- Die Qualität des WebP-Encoders, getrennt von der für JPEG. {#setting.webpQuality}
- Schreibt WebP ohne Verlust; das Qualitätsfeld ist dann aus. {#setting.lossless}
- Die Farbe, die transparente Bereiche füllt: in einem JPEG und in apple-touch-icon.png des Favicon-Sets. {#setting.background}
- Wie die neue Größe gewählt wird: die Originalgröße, eine Breite oder eine Höhe bei gleichen Proportionen, beides oder ein Prozentwert. {#setting.sizeMode}
- Die Breite der Ergebnisse in Pixeln. {#setting.width}
- Die Höhe der Ergebnisse in Pixeln. {#setting.height}
- Der Maßstab in Prozent. Bei einem SVG der Maßstab seiner eigenen Größe. {#setting.percent}
- Bei Breite und Höhe zugleich: das Bild hineinpassen, sie füllen und die Ränder beschneiden oder es strecken. {#setting.fit}
- Lässt ein Bild größer werden, als es ist. Ohne das behält das Tool die Originalgröße und sagt es. Ein SVG wird auch ohne das in jeder Größe gezeichnet. {#setting.enlarge}
- Die Größen in favicon.ico, von 16 bis 256 Pixel. Ist keine angehakt, entsteht keine favicon.ico. {#setting.icoSizes}
- Wie die Bilder in favicon.ico geschrieben werden: alle als PNG oder BMP bis 48 px für Programme, die PNG in einer .ico nicht lesen können, etwa Windows XP. {#setting.icoImages}
- Die zu erzeugenden PNG-Icon-Sets: die Favicons einer Website, die Icons einer Browser-Erweiterung, die Icons einer installierbaren Web-App. {#setting.sets}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Als Chrome-Erweiterung nutzen {#extension}

DevTab.Dev ist eine Erweiterung für Chrome, Edge und Firefox, und dieser Bildkonverter ist eines ihrer Werkzeuge. Aus dem Chrome Web Store, Microsoft Edge Add-ons oder Firefox Add-ons installiert, öffnet sie sich in einem Browser-Tab ohne diese Website, funktioniert offline und belässt Bilder, auch WebP zu PNG, auf Ihrem Computer.

## Fragen und Antworten {#faq}

### Welche Formate kann es lesen und schreiben? {#faq.formats}

Es liest PNG, JPEG, WebP, GIF, BMP, ICO, AVIF und SVG und schreibt PNG, JPEG und WebP; {{ui:options.icons}} schreibt außerdem favicon.ico ([MDN: Bilddateitypen](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Image_types)). Der Typ wird an den ersten Bytes der Datei erkannt, nicht an ihrem Namen: JPEG-Bytes in einer Datei namens .png werden als JPEG gelesen. HEIC und TIFF werden erkannt und mit Namen abgelehnt, weil Chrome sie nicht dekodieren kann. Alles andere: {{ui:says.notAnImage}}

### Was bedeuten die Hinweise unter einer Datei? {#faq.notes}

- {{ui:says.animated}} Das Ergebnis ist ein Standbild.
- {{ui:says.depth16}}
- {{ui:says.cmyk}}
- Eine ICO enthält mehrere Bilder: Das, das Chrome dekodiert, wird umgewandelt, und der Hinweis nennt seine Größe.
- {{ui:says.undecodable}}
- {{ui:says.sizeUnknown}} Die Größe wird geprüft, bevor etwas dekodiert wird.

### Bleibt die Transparenz bei der Umwandlung in JPEG erhalten? {#faq.transparency}

Nein: JPEG hat keinen Alphakanal ([MDN: JPEG](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Image_types#jpeg_joint_photographic_experts_group_image)). Das Tool sagt {{ui:says.jpegAlpha}} Die Farbe ist {{ui:options.background}}, standardmäßig {{facts.defaults.background}} (Weiß). PNG und WebP behalten die Transparenz, auch verlustbehaftetes WebP.

### Geht bei der Umwandlung Qualität verloren? {#faq.quality}

PNG ist verlustfrei, ebenso WebP mit {{ui:options.lossless}}: Die Pixel eines deckenden Bildes kommen genau so heraus, wie sie dekodiert wurden. JPEG und verlustbehaftetes WebP tauschen Detail gegen Größe über {{ui:options.quality}}, von {{facts.limits.MIN_QUALITY}} bis {{facts.limits.MAX_QUALITY}}: standardmäßig {{facts.defaults.jpegQuality}} für JPEG und {{facts.defaults.webpQuality}} für WebP, jeweils für sich gemerkt. Die Zahl geht als Bruchteil von eins an den Encoder von Chrome ([MDN: convertToBlob](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas/convertToBlob)). Bei eingeschaltetem {{ui:options.lossless}} ist {{ui:options.quality}} aus.

### Entfernt es EXIF-Daten und den GPS-Standort? {#faq.metadata}

Ja. {{ui:messages.metadata}} Ein Foto mit EXIF-Ausrichtung wird zuerst aufgerichtet, das Ergebnis sieht also ohne sie gleich aus, und ein Hinweis unter der Datei sagt es.

### Werden meine Bilder hochgeladen? {#faq.sent}

Nein. Die Bilder werden im Browser-Tab und in seinem Hintergrund-Worker gelesen, dekodiert, skaliert und kodiert; der Code des Tools stellt keine Netzwerkanfrage, es funktioniert also auch offline. Ein SVG wird nur als Bild gezeichnet: Seine Skripte laufen nicht, und nichts, worauf es verweist, wird geladen. Für ein solches SVG sagt das Tool {{ui:says.svgActive}} Mit Pro: {{ui:messages.keeping}}

### Kann es ein SVG in ein großes PNG umwandeln? {#faq.svg}

Ja. Ein SVG wird in der gewählten Größe neu gezeichnet, bleibt also scharf, und braucht kein {{ui:options.enlarge}}. Seine eigene Größe stammt aus Breite und Höhe, sonst aus seiner viewBox; hat es beides nicht, {{ui:says.svgDefault}} Ein SVG bis {{facts.limits.MAX_SVG_BYTES}} Byte wird gelesen. Ein Fall wird abgelehnt: {{ui:says.svgForeignObject}}

### Warum ist mein Bild nach dem Skalieren nicht größer? {#faq.enlarge}

Ein Bild wird nie stillschweigend vergrößert. Ohne {{ui:options.enlarge}} behält das Tool die Originalgröße und sagt es; mit der Option sagt der Hinweis, dass Vergrößern kein Detail hinzufügt. Bei {{ui:sizeModes.both}} bestimmt {{ui:options.fit}} die Form: {{ui:fits.contain}} behält die Proportionen innerhalb des Rahmens, {{ui:fits.cover}} füllt ihn und beschneidet die Ränder, und {{ui:fits.exact}} streckt das Bild darauf.

### Was erzeugt es für ein Favicon? {#faq.favicon}

favicon.ico mit den angehakten Größen, von 16 bis 256 Pixel, ihre Bilder geschrieben als {{ui:icoImageKinds.png}} oder als {{ui:icoImageKinds.bmp}}. Das Set {{ui:iconSets.favicon}} fügt favicon-16x16.png, favicon-32x32.png und apple-touch-icon.png mit 180 Pixeln hinzu, gefüllt mit {{ui:options.background}}; {{ui:iconSets.extension}} erzeugt icon16.png, icon32.png, icon48.png und icon128.png; {{ui:iconSets.pwa}} erzeugt icon-192.png und icon-512.png. {{ui:options.markup}} liefert die `<link rel="icon">`-Zeilen ([MDN: rel](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/rel)) und die `icons` des Manifests einer Erweiterung oder Web-App ([W3C Web Application Manifest](https://www.w3.org/TR/appmanifest/)). Bei einer nicht quadratischen Quelle: {{ui:says.notSquare}}

### Wie groß darf ein Bild sein? {#faq.limits}

Bis zu {{facts.limits.MAX_FILES}} Dateien auf einmal; die übrigen werden mit einem Hinweis ausgelassen. Eine Datei bis {{facts.limits.MAX_FILE_BYTES}} Byte und ein Bild, dessen Header höchstens {{facts.limits.MAX_SOURCE_PIXELS}} Pixel angibt: Eine größere Angabe wird vor dem Dekodieren abgelehnt. Ein Ergebnis hat höchstens {{facts.limits.MAX_OUTPUT_PIXELS}} Pixel und {{facts.limits.MAX_SIDE}} Pixel je Seite, die größte Zeichenfläche, die Chrome erzeugt.

### Gibt es einen Bildkonverter als Chrome-Erweiterung? {#faq.extension}

Ja: DevTab.Dev. Fügen Sie die Erweiterung im Chrome Web Store zu Chrome, in Microsoft Edge Add-ons zu Edge oder in Firefox Add-ons zu Firefox hinzu, und derselbe Bildkonverter öffnet sich im neuen Tab, offline, ohne dass etwas irgendwohin gesendet wird.

## Verwandte Tools {#related}

{{facts.related}}

{{facts.checked}}
