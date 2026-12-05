---
title: HTML-Entitäten kodieren und dekodieren
description: 'Text für HTML maskieren und &amp;, &eacute; und &#233; wieder in Zeichen umwandeln, so wie ein Browser sie liest. Läuft im Browser-Tab, auch ohne Netz.'
draft: true
keywords: [html entities, html kodieren, html dekodieren, html escape, html unescape, html-entitäten dekodieren, html-entitäten kodieren, sonderzeichen html]
params:
  keyphrases: [html entities, html entitäten dekodieren, html kodieren]
---

# HTML-Entitäten kodieren und dekodieren

{{facts.summary}}

{{media.demo}}

Das Werkzeug HTML-Entitäten wandelt Text in Text um, der sicher in HTML stehen kann, und wandelt Zeichenreferenzen
zurück in Text. Es läuft im Browser-Tab und funktioniert auch ohne Netz: Der Text wird nie irgendwohin gesendet.

„{{ui:options.decode}}“ liest Referenzen so, wie ein Browser den Text einer Seite liest: benannte wie `&eacute;`, Zahlen
wie `&#233;` und `&#xE9;` und die alten Namen, die ein Browser ohne Semikolon akzeptiert, etwa `&copy 2024`.

## So funktioniert es {#how}

Wählen Sie „{{ui:options.encode}}“ oder „{{ui:options.decode}}“ und fügen Sie dann etwas in {{ui:panes.input}} ein oder
tippen Sie es. Das Ergebnis erscheint sofort in {{ui:panes.result}}.

„{{ui:options.encode}}“ ersetzt `&`, `<`, `>`, `"` und `'` durch Referenzen. Mit „{{ui:scopes.nonAscii}}“ schreibt es
außerdem jedes Zeichen außerhalb von ASCII als Zahl. Hinweise unter dem Ergebnis sagen, was zu prüfen ist: Referenzen
in der Eingabe, die erneut kodiert wurden, oder Namen, die „{{ui:options.decode}}“ nicht kennt und die deshalb bleiben,
wie sie sind.

„{{ui:options.swap}}“ setzt das Ergebnis in die Eingabe und ändert die Richtung, sodass Sie den Rückweg prüfen können.

Eingaben bis zu {{facts.limits.LIVE_INPUT}} Zeichen werden bei jeder Änderung verarbeitet, größere einen Moment, nachdem
Sie aufgehört haben zu tippen. Das Werkzeug nimmt bis zu {{facts.limits.MAX_INPUT}} Zeichen.

## Schritt für Schritt {#steps}

### Text für HTML maskieren {#tour.main}

1. Text einfügen: Markup-Zeichen werden sofort zu Referenzen. {#step.main.paste}
2. Mit „{{ui:scopes.nonAscii}}“ wird auch jedes Nicht-ASCII-Zeichen zur Zahl. {#step.main.scope}
3. {{ui:formats.hex}} schreibt die Zahlen hexadezimal. {#step.main.format}
4. „{{kit:copy.copy}}“ kopiert das Ergebnis. {#step.main.copy}

### Referenzen dekodieren {#tour.decode}

{{media.shot.decoded}}

1. Schon maskierter Text wird erneut maskiert, ein Hinweis sagt es. {#step.decode.again}
2. „{{ui:options.decode}}“ gibt den Text zurück. Ein unbekannter Name bleibt, und ein Hinweis nennt ihn.
   {#step.decode.decode}

## Einstellungen {#settings}

{{facts.settings}}

- „{{ui:options.encode}}“ maskiert Text für HTML. „{{ui:options.decode}}“ wandelt Referenzen zurück in Zeichen.
  {#setting.mode}
- „{{ui:scopes.special}}“ ersetzt nur die Zeichen, die HTML als Markup behandelt. „{{ui:scopes.nonAscii}}“ schreibt
  außerdem jedes andere Zeichen außerhalb von ASCII als numerische Referenz, für eine Seite oder E-Mail, die reines ASCII
  bleiben muss. {#setting.scope}
- Wie „{{ui:scopes.nonAscii}}“ die Zahlen schreibt: `&#233;` oder `&#xE9;`. {#setting.format}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Vom neuen Tab aus {#new-tab}

{{facts.newTab}}

## Fragen und Antworten {#faq}

### Welche Zeichen maskiert es? {#faq.which}

„{{ui:options.encode}}“ ersetzt immer `&` durch `&amp;`, `<` durch `&lt;`, `>` durch `&gt;`, `"` durch `&quot;` und `'`
durch `&#39;`: `<` beginnt ein Tag, `&` beginnt eine Referenz, und die Anführungszeichen beenden einen Attributwert
([MDN: Character reference](https://developer.mozilla.org/en-US/docs/Glossary/Character_reference)). Jedes andere Zeichen
bleibt, wie es ist. Mit „{{ui:scopes.nonAscii}}“ wird auch jedes Zeichen außerhalb von ASCII zur Zahl, für eine Seite
oder E-Mail, die reines ASCII bleiben muss; die Steuerzeichen U+0080–U+009F bleiben, wie sie sind, und ein Hinweis
zählt sie, weil HTML dafür keine Referenz hat.

### Warum `&#39;` und nicht `&apos;`? {#faq.apos}

`&apos;` gibt es in HTML 4 nicht ([HTML 4.01, character entity references](https://www.w3.org/TR/html401/sgml/entities.html)),
in XML dagegen schon ([XML 1.0, Abschnitt 4.6](https://www.w3.org/TR/xml/#sec-predefined-ent)); `&#39;` liest jedes
HTML und XML. Über die fünf hinaus schreibt „{{ui:options.encode}}“ Zahlen, nie Namen: Ein Zeichen hat oft mehrere
Namen, und eine Zahl lesen HTML und XML gleichermaßen. „{{ui:options.decode}}“ liest auch `&apos;`.

### Ist das Ergebnis sicher für eine Seite? {#faq.safe}

Im Text eines Elements und in einem Attributwert in doppelten oder einfachen Anführungszeichen ja: Die fünf Zeichen, die
HTML als Markup behandelt, werden alle ersetzt, der Text kann also kein Tag öffnen, keine Referenz beginnen und den Wert
nicht beenden. Das Werkzeug weiß nicht, wohin der Text kommt, und maskiert nur für diese beiden Stellen.

### Warum wird `&copy 2024` ohne Semikolon dekodiert? {#faq.semicolon}

Browser lesen 106 alte Namen ohne Semikolon, und „{{ui:options.decode}}“ liest Text so, wie ein Browser den Text einer
Seite liest: `&copy 2024` ist `© 2024`, und `&notin` ist `¬in`, der längste passende alte Name. Andere Namen brauchen das
Semikolon: `&hellip` bleibt, wie es ist. Ein Link, der im Seitentext als `?a=1&copy=2` steht, wird daher als `?a=1©=2`
gelesen: Schreiben Sie `&` in einer Adresse als `&amp;`.

### Warum bleibt eine Referenz unverändert? {#faq.unknown}

„{{ui:options.decode}}“ kennt jede benannte Referenz des HTML-Standards, 2.125 Namen. Ein unbekannter Name bleibt, wie
er geschrieben ist, und ein Hinweis unter dem Ergebnis führt ihn auf. Namen unterscheiden Groß- und Kleinschreibung:
`&eacute;` ist `é`, `&Eacute;` ist `É`, und `&EACUTE;` ist kein Name. Ein Tippfehler wie `&nbps;` bleibt ebenfalls.

### Warum sehe ich nach dem Dekodieren noch `&amp;`? {#faq.again}

Der Text wurde zweimal maskiert: `&amp;amp;` wird einmal dekodiert, wie es ein Browser tut, zu `&amp;`. Fügen Sie das
Ergebnis in {{ui:panes.input}} ein und dekodieren Sie es erneut. In der Gegenrichtung, wenn Sie Text kodieren, der schon
Referenzen enthält, sagt das Werkzeug {{ui:notes.encodedAgain}}

### Was ist der Unterschied zwischen {{ui:formats.decimal}} und {{ui:formats.hex}}? {#faq.numbers}

Nur die Schreibweise der Zahl: `é` ist `&#233;` in {{ui:formats.decimal}} und `&#xE9;` in {{ui:formats.hex}}, ohne
führende Nullen und mit Großbuchstaben. Beide meinen dasselbe Zeichen
([MDN: Character reference](https://developer.mozilla.org/en-US/docs/Glossary/Character_reference)). Ein Zeichen
außerhalb der Basic Multilingual Plane, etwa ein Emoji, ist eine Referenz, nie zwei Hälften eines Surrogatpaars.

### Warum wird `&#150;` zu einem Strich dekodiert? {#faq.c1}

Eine Zahl von 128 bis 159 wird als das Windows-1252-Zeichen mit diesem Code gelesen, wie es ein Browser tut (die fünf
Codes, die Windows-1252 leer lässt, bleiben Steuerzeichen): `&#128;` ist `€` und `&#150;` ist `–`. Eine Zahl, die kein
Zeichen ist — 0, ein Surrogat oder eine Zahl über U+10FFFF — wird zu `�`.

### Wird der eingefügte Text irgendwohin gesendet? {#faq.sent}

Nein. Das Werkzeug kodiert und dekodiert im Browser-Tab, sein Code stellt keine Netzwerkanfrage, und die Namenstabelle
kommt mit der Erweiterung, daher funktioniert es auch ohne Netz. Mit Pro speichert der Verlauf Text und Ergebnis in
diesem Browser im Klartext: Ein Master-Passwort verschlüsselt sie nicht.

### Wie großen Text kann es verarbeiten? {#faq.limits}

Bis zu {{facts.limits.MAX_INPUT}} Zeichen; darüber sagt das Werkzeug {{ui:errors.tooLarge max=MAX_INPUT}} Bis zu
{{facts.limits.LIVE_INPUT}} Zeichen folgt das Ergebnis jeder Änderung; ein größerer Text wird einen Moment verarbeitet,
nachdem Sie aufgehört haben zu tippen.

## Ähnliche Tools {#related}

{{facts.related}}

{{facts.checked}}
