---
title: URL-Encoder, -Decoder und -Parser
description: 'Text prozentkodieren und dekodieren, eine URL in ihre Teile zerlegen und ihre Query-Parameter als Tabelle oder JSON lesen. Läuft im Tab: nichts wird gesendet.'
draft: true
keywords: [url encoder, url decoder, prozent kodierung, urlencode, url parser, query string parser]
params:
  keyphrases: [url encoder, url decoder, url parser]
---

# URL-Encoder, -Decoder und -Parser

{{facts.summary}}

{{media.demo}}

Das URL-Tool hat drei Modi. {{ui:options.encode}} kodiert Text als UTF-8 in Prozentschreibweise, {{ui:options.decode}} macht aus `%XX` wieder Zeichen, und {{ui:options.parse}} zerlegt eine URL in ihre Teile und listet die Parameter ihrer Query auf.

Es arbeitet im Browser-Tab, offline. Nichts, was Sie tippen, wird zu einem Link, und keine Adresse wird geöffnet oder abgerufen.

## So funktioniert es {#how}

Tippen oder fügen Sie in {{ui:options.encode}} und {{ui:options.decode}} etwas in {{ui:panes.input}} ein; {{ui:panes.result}} ändert sich beim Tippen. {{ui:options.swap}} verschiebt das Ergebnis in die Eingabe und wechselt zwischen den beiden Modi. Beim Dekodieren bleibt ein `%` ohne zwei Hex-Ziffern dahinter, wie es ist, und Bytes, die kein UTF-8 sind, werden zu U+FFFD; eine Zeile unter dem Ergebnis sagt es.

Fügen Sie in {{ui:options.parse}} eine URL in {{ui:panes.url}} ein. Das Tool liest sie wie der Browser und zeigt {{ui:parse.normalized}}, dann jeden Teil mit eigener Kopierschaltfläche: Ein Standardport wird markiert, ein kodierter Pfad wird auch dekodiert gezeigt. Die Query wird in eine Tabelle aus Namen und Werten dekodiert, in ihrer Reihenfolge; ein Name, der sich wiederholt, behält jeden Wert. {{ui:parse.copyJson}} kopiert die Parameter als JSON, mit den Werten eines wiederholten Namens in einer Liste. Ein Text, der keine absolute URL ist, wird mit dem Grund abgelehnt.

## Schritt für Schritt {#steps}

### Eine URL parsen {#tour.main}

1. {{ui:options.parse}} wählen. {#step.main.parse}
2. URL einfügen: Jeder Teil erhält eine eigene Zeile. {#step.main.paste}
3. Die Query ist dekodiert: eine Zeile pro Parameter. {#step.main.query}
4. {{ui:parse.copyJson}}: Ein wiederholter Name wird zur Liste. {#step.main.json}

### Eine URL kodieren {#tour.encode}

1. {{ui:options.styleComponent}} kodiert auch Schrägstriche und Doppelpunkt: Das Ergebnis passt in einen Query-Parameter. {#step.encode.component}
2. {{ui:options.styleWhole}} behält sie und kodiert den Rest. {#step.encode.whole}

### Einen Formularwert dekodieren {#tour.decode}

{{media.shot.plus-as-space}}

1. {{ui:options.decode}} macht aus `%XX` wieder Zeichen. {#step.decode.mode}
2. Ein Pluszeichen bleibt ein Pluszeichen. {#step.decode.text}
3. Mit {{ui:options.plusAsSpace}} werden Pluszeichen zu Leerzeichen, wie in einem Formular. {#step.decode.plus}

## Einstellungen {#settings}

{{facts.settings}}

- {{ui:options.encode}}, {{ui:options.decode}} oder {{ui:options.parse}}. {#setting.mode}
- Was {{ui:options.encode}} unverändert lässt. {{ui:options.styleComponent}} behält nur Buchstaben, Ziffern und `-._~`, für einen Wert innerhalb einer URL. {{ui:options.styleForm}} schreibt ein Leerzeichen als `+`, wie ein Formular. {{ui:options.styleWhole}} behält auch die Zeichen, die eine URL aufbauen, etwa `:/?&=#`, und die schon vorhandenen `%XX`. {#setting.style}
- Liest im Modus {{ui:options.decode}} `+` als Leerzeichen, wie in den Daten eines Formulars. {#setting.plusAsSpace}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Vom neuen Tab aus {#new-tab}

{{facts.newTab}}

## Fragen und Antworten {#faq}

### Soll ein Leerzeichen %20 oder + sein? {#faq.space}

`+` bedeutet nur in Formulardaten ein Leerzeichen ([application/x-www-form-urlencoded](https://url.spec.whatwg.org/#application/x-www-form-urlencoded)), so wie ein Query-String meist gelesen wird. Im Pfad und im Fragment ist `+` ein Pluszeichen und ein Leerzeichen ist `%20`. {{ui:options.styleComponent}} und {{ui:options.styleWhole}} schreiben ein Leerzeichen als `%20`, {{ui:options.styleForm}} als `+`. {{ui:options.decode}} lässt `+` unverändert, sofern {{ui:options.plusAsSpace}} nicht eingeschaltet ist; ein kodiertes Plus, `%2B`, bleibt in beiden Fällen ein Plus. In {{ui:options.parse}} werden die Query-Parameter als Formulardaten gelesen, `+` ist darin also ein Leerzeichen; im Pfad und im Fragment bleibt es ein Plus.

### Ist es encodeURIComponent oder encodeURI? {#faq.builtins}

Das hängt von {{ui:options.encodeAs}} ab. {{ui:options.styleComponent}} ist für einen einzelnen Wert, etwa einen Query-Parameter oder ein Pfadsegment. Es ist etwas strenger als [encodeURIComponent](https://tc39.es/ecma262/#sec-encodeuricomponent-uricomponent): Es kodiert auch `!'()*`, die [RFC 3986](https://www.rfc-editor.org/rfc/rfc3986.html#section-2.2) reserviert, und behält nur Buchstaben, Ziffern und `-._~` ([Abschnitt 2.3](https://www.rfc-editor.org/rfc/rfc3986.html#section-2.3)). {{ui:options.styleWhole}} ist für eine ganze Adresse und liefert, was [encodeURI](https://tc39.es/ecma262/#sec-encodeuri-uri) liefert, außer dass es `[` und `]` behält, die ein IPv6-Host wie `[::1]` braucht, und ein schon vorhandenes Escape behält, statt sein `%` erneut zu kodieren. {{ui:options.styleForm}} liefert, was `URLSearchParams` schreibt. Wo die eingebauten Funktionen bei einem kaputten Zeichen (einem einzelnen Surrogat) einen Fehler werfen, schreibt das Tool das Ersatzzeichen `%EF%BF%BD`.

### Wie setze ich ein Passwort mit @ oder : in eine URL? {#faq.password}

Kodieren Sie Benutzername und Passwort einzeln mit {{ui:options.styleComponent}}: `@`, `:`, `/`, `?` und `#` werden zu `%40`, `%3A`, `%2F`, `%3F` und `%23`, sodass ein Parser sie als Teil des Passworts liest und nicht als die Zeichen, die die URL zerlegen ([RFC 3986, Abschnitt 3.2.1](https://www.rfc-editor.org/rfc/rfc3986.html#section-3.2.1)). {{ui:options.parse}} zeigt ein solches Passwort sowohl wie geschrieben als auch dekodiert: `p%40ss` ist `p@ss`. Eine URL mit Benutzername oder Passwort wird im Verlauf nur mit einem Master-Passwort verschlüsselt gespeichert.

### Wie dekodiere ich eine doppelt kodierte URL? {#faq.double}

{{ui:options.decode}} dekodiert einmal: `%2541` ergibt `%41`, nicht `A`, und `%2520` ergibt `%20`. Mehrfaches Dekodieren kann ein `%`, das Daten ist, in ein Escape verwandeln, wovor [RFC 3986, Abschnitt 2.4](https://www.rfc-editor.org/rfc/rfc3986.html#section-2.4) warnt. Wurde der Text zweimal kodiert, kopieren Sie das Ergebnis in die Eingabe und dekodieren Sie erneut. ({{ui:options.swap}} wechselt zu {{ui:options.encode}}.)

### Warum enthält dekodierter Text noch %-Zeichen oder U+FFFD? {#faq.notes}

Ein `%` ohne zwei Hex-Ziffern dahinter, wie in `100%` oder `%zz`, ist kein Escape: Es bleibt wie geschrieben, und ein Hinweis unter dem Ergebnis zählt solche Folgen. {{ui:messages.invalidUtf8}} bedeutet, dass die Escapes zu Bytes dekodieren, die kein UTF-8 sind, etwa `%E9` von einer Latin-1-Seite: Das Tool liest die Bytes als UTF-8 ([RFC 3986, Abschnitt 2.5](https://www.rfc-editor.org/rfc/rfc3986.html#section-2.5)) und setzt U+FFFD, das Ersatzzeichen, dorthin, wo sie standen.

### Warum lehnt {{ui:options.parse}} meine URL ab? {#faq.refused}

- {{ui:errors.notAbsolute}} Ein Text wie `example.com/path` oder `/relative/path` hat kein Schema, und das Tool hat keine Basisadresse, gegen die es ihn auflösen könnte.
- {{ui:errors.notValid}} Der Text hat ein Schema, aber der URL-Parser lehnt ihn ab: ein Leerzeichen im Host, nichts nach `https://`, ein zu großer Port wie `99999`, eine IPv6-Adresse ohne schließendes `]` ([URL Standard, URL parsing](https://url.spec.whatwg.org/#url-parsing)).
- {{ui:messages.removedWhitespace}} Das ist kein Fehler: Eine über mehrere Zeilen kopierte URL funktioniert weiter, da auch der Browser Tabulatoren und Zeilenumbrüche entfernt.

### Was sind die Teile einer URL, und warum weicht {{ui:parse.normalized}} ab? {#faq.parts}

{{ui:options.parse}} zeigt {{ui:parse.partNames.protocol}}, {{ui:parse.partNames.username}}, {{ui:parse.partNames.password}}, {{ui:parse.partNames.hostname}}, {{ui:parse.partNames.port}}, {{ui:parse.partNames.origin}}, {{ui:parse.partNames.pathname}}, {{ui:parse.partNames.search}} und {{ui:parse.partNames.hash}}, jeden mit eigener Kopierschaltfläche. Es liest die URL wie der Browser ([URL Standard](https://url.spec.whatwg.org/#url-parsing)), die normalisierte URL ist also die, die der Browser verwenden würde: Schema und Host in Kleinbuchstaben, ein Standardport wie `:443` entfernt (die Portzeile sagt {{ui:parse.default}}), `.`- und `..`-Segmente aufgelöst, Backslashes in Schrägstriche verwandelt, Zeichen wie ein Leerzeichen kodiert und eine internationale Domain in Punycode geschrieben: `münchen.de` wird zu `xn--mnchen-3ya.de` ([IDNA](https://url.spec.whatwg.org/#idna)). Die Schreibweise der Escapes bleibt wie geschrieben.

### Wie liest es Query-Parameter? {#faq.query}

Jedes Paar `name=value` wird eine Zeile, in seiner Reihenfolge, als Formulardaten dekodiert ([URL Standard](https://url.spec.whatwg.org/#urlencoded-parsing)): `+` ist ein Leerzeichen, und `%XX` wird dekodiert. Ein Name, der sich wiederholt, behält jeden Wert. {{ui:parse.copyJson}} kopiert ein Objekt, in dem ein solcher Name eine Liste enthält und ein Name ohne Wert einen leeren String. Ein `?` nach `#` gehört zum Fragment, `#/route?x=1` ergibt also keine Parameter. Bis zu {{facts.limits.MAX_PARAM_ROWS}} Zeilen werden gezeigt; {{ui:parse.copyJson}} kopiert alle.

### Wie lang darf ein Text sein? {#faq.limits}

{{ui:options.encode}} und {{ui:options.decode}} nehmen bis {{facts.limits.MAX_INPUT}} Zeichen; darüber sagt das Tool {{ui:messages.tooLarge max=MAX_INPUT}} Bis {{facts.limits.LIVE_INPUT}} Zeichen ändert sich das Ergebnis beim Tippen; ein längerer Text wird einen Moment, nachdem Sie aufgehört haben zu tippen, verarbeitet. {{ui:options.parse}} nimmt bis {{facts.limits.MAX_PARSE_INPUT}} Zeichen: {{ui:messages.tooLong max=MAX_PARSE_INPUT}}

### Wird die eingefügte URL gesendet oder geöffnet? {#faq.sent}

Nein. Das Tool kodiert, dekodiert und parst im Browser-Tab, sein Code stellt keine Netzwerkanfrage, und es funktioniert offline. Eine URL wird nur geparst: Sie wird nie geöffnet, abgerufen oder zu einem Link gemacht, und `javascript:`-Code darin läuft nicht. Mit Pro speichert der Verlauf in diesem Browser, woran Sie arbeiten. Eine URL mit Benutzername oder Passwort wird nur mit einem Master-Passwort verschlüsselt gespeichert und ohne eines gar nicht; ein Token in einem Query-Parameter wird nicht erkannt und so gespeichert, wie es getippt wurde.

## Verwandte Tools {#related}

{{facts.related}}

{{facts.checked}}
