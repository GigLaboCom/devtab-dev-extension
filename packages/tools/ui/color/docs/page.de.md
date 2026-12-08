---
title: 'Farben umrechnen: Hex, RGB, HSL, Kontrast'
description: 'Farben umrechnen zwischen Hex, RGB, HSL, OKLCH, LAB und Display P3, den nächsten Namen sehen und den WCAG-Kontrast prüfen. Nichts verlässt Ihren Computer.'
draft: true
keywords: [farben umrechnen, farbkonverter, hex in rgb, rgb in hex, hex zu oklch, hsl umrechnen, kontrastprüfer, wcag kontrast, color converter]
params:
  keyphrases: [farbkonverter, kontrastprüfer]
---

# Farben umrechnen und CSS-Kontrast prüfen

{{facts.summary}}

{{media.demo}}

Das Farb-Tool liest eine Farbe in jeder Schreibweise von CSS Color 4 und schreibt sie in allen anderen: HEX, RGB, HSL, HWB, LAB, LCH, OKLAB, OKLCH und Display P3, dazu den CSS-Namen der Farbe oder den nächstliegenden. Darunter prüft es die Farbe als Text auf einem Hintergrund gegen die Kontraststufen der WCAG.

Es arbeitet im Browser-Tab, offline. Nichts, was Sie eingeben, wird irgendwohin gesendet.

## So funktioniert es {#how}

Tippen oder fügen Sie eine Farbe in {{ui:panes.color}} ein oder wählen Sie eine mit {{ui:options.pickColor}}. Wo Chrome es erlaubt, übernimmt {{ui:options.pickFromScreen}} die Farbe eines beliebigen Pixels auf dem Bildschirm. Ein Hex ohne `#`, etwa `ff8800`, wird als Hex gelesen, und das Tool sagt es unter dem Feld.

Die Tabelle zeigt die Farbe in jeder Schreibweise, jeweils mit eigener Schaltfläche {{kit:copy.copy}}. LAB, LCH, OKLAB und OKLCH beschreiben die Farbe wie geschrieben. HEX, RGB, HSL und HWB sind sRGB: Eine Farbe außerhalb von sRGB wird per Gamut-Mapping von CSS Color 4 hineingebracht, und eine Zeile unter der Farbfläche sagt das und nennt die Farbe, die ein Browser stattdessen malen würde.

{{ui:panes.contrast}} nimmt die Farbe als Text und {{ui:options.background}} als das, was dahinter liegt, zunächst Weiß. Es zeigt ein Beispiel, das Kontrastverhältnis und fünf WCAG-Prüfungen. Eine halbtransparente Farbe wird zuerst gemischt, und ein Hinweis nennt, womit. {{ui:options.swap}} tauscht die beiden Felder.

## Schritt für Schritt {#steps}

### Eine Farbe umrechnen und ihren Kontrast prüfen {#tour.main}

1. Farbe einfügen: Alle Schreibweisen werden sofort berechnet, samt nächstem CSS-Namen. {#step.main.color}
2. Jede Zeile hat {{kit:copy.copy}}. {#step.main.copy}
3. Auf Schwarz beträgt der Kontrast 8,77:1, und alle WCAG-Prüfungen bestehen. {#step.main.background}

### Gerade genug Kontrast {#tour.contrast}

1. Grau `#777777` auf Weiß ergibt 4,47:1: zu wenig für normalen Text auf Stufe AA. {#step.contrast.grey}
2. Eine Stufe dunkler ergibt `#767676` 4,54:1 und besteht. {#step.contrast.darker}

### Eine Farbe außerhalb von sRGB {#tour.gamut}

{{media.shot.gamut}}

1. Eine Farbe, die kein sRGB-Bildschirm zeigen kann: Die Fläche zeigt sie wie geschrieben neben der nächsten sRGB-Farbe. {#step.gamut.wide}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Vom neuen Tab aus {#new-tab}

{{facts.newTab}}

## Fragen und Antworten {#faq}

### Welche Schreibweisen kann ich eingeben? {#faq.notations}

Jede Schreibweise von [CSS Color 4](https://www.w3.org/TR/css-color-4/): Hex mit 3, 4, 6 oder 8 Ziffern, die CSS-Namen und `transparent`, `rgb()`, `rgba()`, `hsl()`, `hsla()`, `hwb()`, `lab()`, `lch()`, `oklab()`, `oklch()` und `color()` mit den Farbräumen {{logic:srgb}}, {{logic:srgb-linear}}, {{logic:display-p3}}, {{logic:a98-rgb}}, {{logic:prophoto-rgb}}, {{logic:rec2020}}, {{logic:xyz}}, {{logic:xyz-d50}} und {{logic:xyz-d65}} ([Abschnitt 10.1](https://www.w3.org/TR/css-color-4/#color-function)). Die moderne Syntax mit Leerzeichen und die alte mit Kommas werden beide gelesen, in beliebiger Groß- und Kleinschreibung. Ein Wert außerhalb des Bereichs wird so begrenzt, wie CSS ihn begrenzt: `rgb(300 -5 0)` ist Rot; in `color()` wird nichts begrenzt. Ein Hex ohne `#`, etwa `ff8800` oder `f80`, wird als Hex gelesen, und die Zeile unter dem Feld sagt es.

### Warum heißt es, der Text sei keine CSS-Farbe? {#faq.invalid}

{{ui:errors.notAColour}} Das Tool lehnt ab, was CSS ablehnt: ein Hex mit 5 Ziffern oder mit einem Buchstaben nach `f` (`#12345`, `#ggg`), eine nicht geschlossene Funktion, `rgb(255, 136, 0 / 0.5)` mit Kommas und Schrägstrich gemischt, `calc()` in einer Funktion, ein Wort, das kein Farbname ist, oder zwei Farben auf einmal. Die übrigen Meldungen:

- {{ui:errors.unsupported}}
- `currentcolor`, `inherit`, `initial`, `unset`, `revert` und `revert-layer` beziehen ihre Farbe von der Seite, das Tool verlangt daher stattdessen eine konkrete Farbe.
- Eine Farbe mit mehr als {{facts.limits.MAX_INPUT}} Zeichen wird abgelehnt; Leerzeichen an den Rändern zählen nicht.

### Wie wird Transparenz in Hex geschrieben? {#faq.alpha}

Mit 8 Ziffern, `#RRGGBBAA`, oder 4, `#RGBA`: Das letzte Paar ist der Alphakanal, `00` ganz durchsichtig und `ff` deckend ([CSS Color 4, Abschnitt 5.2](https://www.w3.org/TR/css-color-4/#hex-notation)). Das Tool schreibt HEX nur dann mit Alphakanal, wenn die Farbe nicht deckend ist, und die anderen Schreibweisen mit ` / ` und dem Alphawert auf drei Stellen: `#ff880080` ist `rgb(255 136 0 / 0.502)`. Auch ein Alphawert in Prozent wird gelesen: `rgb(255 136 0 / 50%)` ist `#ff880080`.

### Was bedeutet es, wenn eine Farbe außerhalb von sRGB liegt? {#faq.gamut}

OKLCH, OKLAB, LAB, LCH und `color()` können Farben beschreiben, die ein sRGB-Bildschirm nicht zeigen kann. HEX, RGB, HSL und HWB sind sRGB, daher bringt das Tool eine solche Farbe per Gamut-Mapping von CSS Color 4 in sRGB: Helligkeit und Farbton bleiben, die Buntheit wird gesenkt ([Abschnitt 14.2](https://www.w3.org/TR/css-color-4/#css-gamut-mapping)). Die Zeile unter der Farbfläche sagt, ob die Farbe noch innerhalb von Display P3 liegt, nennt das abgebildete Hex und das Hex, das Browser stattdessen malen, weil sie jeden Kanal beschneiden: `oklch(70% 0.4 150)` wird auf `#00c248` abgebildet und auf `#00d600` beschnitten. Die Fläche zeigt die Farbe wie geschrieben neben ihrer sRGB-Farbe. LAB, LCH, OKLAB und OKLCH behalten die Farbe wie geschrieben; Display P3 wird auf dieselbe Weise in seinen eigenen Gamut abgebildet. Eine Farbe, die weniger als einen halben 8-Bit-Schritt außerhalb von sRGB liegt, gilt als innerhalb.

### Wie wird das Kontrastverhältnis berechnet? {#faq.ratio}

Nach WCAG 2.2: die [relative Luminanz](https://www.w3.org/TR/WCAG22/#dfn-relative-luminance) beider Farben als 8-Bit-sRGB, dann `(L1 + 0.05) / (L2 + 0.05)` mit der helleren oben ([Kontrastverhältnis](https://www.w3.org/TR/WCAG22/#dfn-contrast-ratio)), von 1:1 bis 21:1. Vertauschen Sie die Farben, ergibt sich dasselbe Verhältnis. Das Verhältnis wird auf zwei Stellen abgeschnitten, nie aufgerundet, und die Prüfungen verwenden das exakte Verhältnis: `#777777` auf Weiß ist 4,478, wird als 4,47:1 gezeigt und besteht 4,5:1 nicht; `#767676` ergibt 4,54:1 und besteht. Eine Farbe außerhalb von sRGB wird anhand ihrer abgebildeten sRGB-Farbe gemessen.

### Was bedeuten die fünf WCAG-Prüfungen? {#faq.checks}

- {{ui:checks.aaNormal}}: mindestens 4,5:1, und {{ui:checks.aaLarge}}: mindestens 3:1 ([Erfolgskriterium 1.4.3](https://www.w3.org/TR/WCAG22/#contrast-minimum)).
- {{ui:checks.aaaNormal}}: mindestens 7:1, und {{ui:checks.aaaLarge}}: mindestens 4,5:1 ([Erfolgskriterium 1.4.6](https://www.w3.org/TR/WCAG22/#contrast-enhanced)).
- {{ui:checks.nonText}}: mindestens 3:1 für das, was Menschen sehen müssen, um ein Bedienelement zu benutzen oder eine Grafik zu verstehen ([Erfolgskriterium 1.4.11](https://www.w3.org/TR/WCAG22/#non-text-contrast)).

Großer Text ist mindestens 18 Punkt oder 14 Punkt fett ([WCAG 2.2](https://www.w3.org/TR/WCAG22/#dfn-large-scale)).

### Wie prüft es eine halbtransparente Farbe? {#faq.translucent}

Kontrast wird zwischen deckenden Farben gemessen, daher mischt das Tool zuerst: einen halbtransparenten Hintergrund über Weiß, dann eine halbtransparente Textfarbe über diesen Hintergrund. Ein Hinweis unter dem Verhältnis sagt das und nennt die gemischte Farbe. Schwarz bei halber Deckkraft, `#00000080`, wird als Text auf Weiß als `#7f7f7f` gemessen: 4,00:1.

### Wie findet es den Namen der Farbe? {#faq.name}

Die letzte Zeile der Tabelle nennt den CSS-Namen der Farbe ([CSS Color 4, Abschnitt 6.1](https://www.w3.org/TR/css-color-4/#named-colors)), und jeden Namen, wenn es zwei gibt: `#00ffff` ist `aqua / cyan`. Sonst nennt sie den nächsten Namen, mit `≈` markiert, und seinem Abstand ΔE in OKLab: `#123456` ist `≈ midnightblue (ΔE 0.087)`. Eine halbtransparente oder abgebildete Farbe wird nach ihrem 8-Bit-sRGB-Wert benannt; nur `#00000000` ist `transparent`.

### Kann ich eine Farbe vom Bildschirm aufnehmen? {#faq.pick}

Ja, wo der Browser es erlaubt. {{ui:options.pickFromScreen}} nutzt die [EyeDropper API](https://developer.mozilla.org/en-US/docs/Web/API/EyeDropper_API) und übernimmt die Farbe eines beliebigen Pixels auf dem Bildschirm; die Schaltfläche gibt es nur, wenn der Browser sie hat, und Esc schließt ohne Änderung. {{ui:options.pickColor}} öffnet die eigene Farbauswahl des Browsers; sie zeigt das Hex der Farbe ohne Alphakanal.

### Wird die eingegebene Farbe irgendwohin gesendet? {#faq.sent}

Nein. Das Tool rechnet um und prüft im Browser-Tab, die Farbauswahl gehört dem Browser, und sein Code stellt keine Netzwerkanfrage, es funktioniert also auch offline. Mit Pro speichert der Verlauf in diesem Browser die Farbe und den Hintergrund, wie Sie sie eingegeben haben, im Klartext: Ein Master-Passwort verschlüsselt sie nicht.

## Verwandte Tools {#related}

{{facts.related}}

{{facts.checked}}
