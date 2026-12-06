---
title: HTML-Vorschau ohne Skripte
description: 'Sehen Sie, wie eingefügtes HTML mit seinen Stilen aussieht: E-Mail, Vorlage, Serverantwort. Skripte laufen nie, und aus dem Netz wird nichts geladen.'
draft: true
keywords: [html vorschau, html viewer, html anzeigen, html rendern, html mail vorschau, html preview, html-e-mail ansehen]
params:
  keyphrases: [html vorschau, html viewer]
---

# HTML-Vorschau ohne Skripte

{{facts.summary}}

{{media.demo}}

Das Werkzeug HTML-Vorschau zeigt, wie ein Stück HTML mit seinen Stilen aussieht: ein Ausschnitt einer E-Mail, eine
Vorlage, ein Teil einer Seite, die Antwort eines Servers. Es läuft im Browser-Tab: Das HTML wird nie irgendwohin
gesendet, und nichts, was es nennt, wird geladen.

## So funktioniert es {#how}

Fügen Sie links HTML ein oder tippen Sie es. Die Vorschau rechts folgt jeder Änderung. Sie behält die eigenen Stile des
HTML — ein `<style>`-Element und `style`-Attribute — und lässt alles weg, was laufen oder laden würde:

- Skripte und Event-Handler werden entfernt;
- ein Bild erscheint als Rahmen mit seinem `alt`-Text und der Größe aus `width` und `height`;
- externe Stylesheets, `@import` und `url(…)` in CSS werden nicht geladen;
- eingebettete Frames und Objekte werden entfernt, und Medienquellen werden nicht geladen;
- ein Link öffnet sich nur per Klick, in einem neuen Tab, und nur für `http`-, `https`- und `mailto`-Adressen.

Die Zeile über der Vorschau sagt, was nicht angezeigt wurde. Die Vorschau ist ein Sandbox-Frame ohne Skripte mit einer
Richtlinie, die nichts laden lässt; selbst wenn etwas durch die Prüfung schlüpfte, könnte es nicht laufen.

„{{ui:options.copy}}“ kopiert das geprüfte HTML als ein Dokument: was die Vorschau zeigt, ohne Skripte und Handler, mit
den Bildrahmen anstelle der Bilder.

Eingaben bis zu {{facts.limits.LIVE_INPUT}} Zeichen werden bei jeder Änderung gezeichnet, größere einen Moment, nachdem
Sie aufgehört haben zu tippen. Das Werkzeug nimmt bis zu {{facts.limits.MAX_INPUT}} Zeichen.

## Schritt für Schritt {#steps}

### Eine E-Mail ansehen {#tour.main}

1. HTML einfügen. Die Vorschau behält die Stile, die Zeile darüber nennt das Weggelassene. {#step.main.paste}
2. Eine schmalere {{ui:options.width}} zeigt das Layout auf dem Handy. {#step.main.width}
3. „{{ui:options.copy}}“ kopiert das geprüfte HTML, ohne Skript und mit Bildrahmen.
   {#step.main.copy}

## Einstellungen {#settings}

{{facts.settings}}

- Wie breit die Vorschau ist. „{{ui:options.fit}}“ nimmt die Breite der Spalte; eine feste Breite, die größer ist als die
  Spalte, scrollt seitwärts. {#setting.width}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Vom neuen Tab aus {#new-tab}

{{facts.newTab}}

## Fragen und Antworten {#faq}

### Ist es sicher, hier HTML einzufügen? {#faq.safe}

Ja: Das Werkzeug ist dafür gebaut, HTML anzuzeigen, dem Sie nicht trauen. Drei Schichten stehen zwischen ihm und Ihrem
Browser. Zuerst prüft das Werkzeug das HTML und entfernt Skripte, Event-Handler, Frames und Objekte sowie jedes
Attribut, das etwas laden oder senden würde. Dann ist die Vorschau ein [iframe mit Sandbox](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe#sandbox),
das nur `allow-same-origin` erlaubt, damit die Seite das geprüfte HTML hineinlegen kann, sowie `allow-popups` mit
`allow-popups-to-escape-sandbox`, damit sich ein Link in einem normalen Tab öffnet. Ohne `allow-scripts` läuft nichts im
Frame; ohne `allow-forms` wird kein Formular gesendet. Zuletzt hat der Frame seine eigene
[Content Security Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy),
`default-src 'none'`: Kein Skript, Stylesheet, Bild, keine Schrift, kein Medium, kein Frame und keine Verbindung darf
laden. Selbst wenn etwas durch die Prüfung schlüpfte, könnte es weder laufen noch laden. Das HTML wird nie irgendwohin
gesendet, und das Werkzeug funktioniert ohne Netz. Mit Pro speichert der Verlauf das getippte oder eingefügte HTML im
Klartext: Ein Master-Passwort verschlüsselt es nicht.

### Lädt die Vorschau Bilder, Schriften oder sonst etwas aus dem Netz? {#faq.load}

Nein. Ein Bild, auch eines mit einer `data:`-Adresse, erscheint als gestrichelter Rahmen mit seinem `alt`-Text und der
Größe aus `width` und `height`; fahren Sie mit der Maus über den Rahmen, um die nicht geladene Adresse zu sehen. Externe
Stylesheets, `@import`, `url(…)` in CSS, die Quellen von `@font-face`, die Quellen von Video und Audio, Frames und
Objekte werden weggelassen; eine auf Ihrem Computer installierte Schrift wird weiterhin unter ihrem Namen verwendet.
Ein Link lädt nichts, bis Sie ihn anklicken. Die Zeile über der Vorschau zählt, was nicht angezeigt wurde, und die Zeile
darunter sagt: {{ui:hint}}

### Warum läuft mein JavaScript nicht? {#faq.scripts}

Das Werkzeug zeigt HTML an, ohne es auszuführen: `<script>`-Elemente und `on…`-Event-Handler werden entfernt und in der
Zeile über der Vorschau gezählt, und ein `javascript:`-Link öffnet sich nicht. Schaltflächen und Felder bleiben, und Sie
können in ein Feld tippen, aber ein Formular wird nie gesendet: Sein `action` wird entfernt, und ein Klick, der es senden
würde, wird zurückgehalten.

### Warum werden meine Stile nicht angewendet? {#faq.css}

`<style>`-Elemente und `style`-Attribute bleiben erhalten und werden angewendet. Ein Stylesheet, das mit
`<link rel="stylesheet">` oder `@import` verlinkt ist, wird nicht geladen, seine Regeln fehlen also; CSS, das in ein
`<style>`-Element eingefügt wurde, funktioniert. Eine Deklaration oder Regel mit `url(…)`, `image-set()` oder einer
anderen Ladeweise wird ganz herausgeschnitten, der Rest bleibt, wie er geschrieben ist. Das CSS wird so gelesen, wie ein
Browser es liest, nach [CSS Syntax Level 3](https://www.w3.org/TR/css-syntax-3/), sodass auch eine hinter einer
Escape-Sequenz versteckte Adresse gefunden wird. Die Vorschau ist eine helle Seite, unabhängig vom Design von DevTab.Dev,
so wie ein Browser HTML ohne Stile zeigt.

### Welche Links öffnen sich? {#faq.links}

Links zu `http`-, `https`- und `mailto`-Adressen öffnen sich per Klick in einem neuen Tab, ohne Opener und ohne Referrer.
Jeder andere Link — eine relative Adresse, ein Anker wie `#top`, eine `javascript:`-Adresse — wird als Text angezeigt, der
sich nicht öffnet; fahren Sie mit der Maus darüber, um seine Adresse zu sehen. Solche Links werden in der Zeile über der
Vorschau gezählt.

### Sieht eine E-Mail so aus wie in einem Mailprogramm? {#faq.clients}

Die Vorschau ist Ihr Browser, der das HTML mit seinen eigenen Stilen zeichnet; sie ahmt kein Mailprogramm nach. Eine
schmalere {{ui:options.width}} zeigt das Layout in der Breite eines Handys: Die Media Queries des HTML folgen der Breite
der Vorschau.

### Was kopiert „{{ui:options.copy}}“? {#faq.copy}

Das geprüfte HTML als ein Dokument: `<!doctype html>`, ein `<style>`-Element mit den Stylesheets und den Body mit seinen
`style`-Attributen — was die Vorschau zeigt, ohne Skripte und Handler, mit den Bildrahmen anstelle der Bilder. Ein
Kommentar, der Markup enthält, etwa ein bedingter Kommentar für Outlook, wird weggelassen.

### Wie großes HTML kann es verarbeiten? {#faq.limits}

Bis zu {{facts.limits.MAX_INPUT}} Zeichen; darüber sagt das Werkzeug {{ui:errors.tooLarge max=MAX_INPUT}} Bis zu
{{facts.limits.LIVE_INPUT}} Zeichen folgt die Vorschau jeder Änderung; eine größere Eingabe wird {{facts.limits.SETTLE_MS}}
ms nach dem Aufhören des Tippens gezeichnet. Elemente, die tiefer als {{facts.limits.MAX_DEPTH}} Ebenen verschachtelt
sind: {{ui:errors.tooDeep max=MAX_DEPTH}}

## Ähnliche Tools {#related}

{{facts.related}}

{{facts.checked}}
