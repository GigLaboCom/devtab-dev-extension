---
title: Code-Formatierer für JavaScript, CSS, HTML, XML
description: 'JavaScript, TypeScript, CSS, HTML, XML, Markdown und YAML im Browser-Tab mit Prettier formatieren. Fehler nennen die Zeile; der Code wird nie gesendet.'
draft: true
keywords: [code formatter, prettier formatter, javascript formatter, css formatter, html formatter, xml formatter, code formatieren, code verschönern]
params:
  keyphrases: [code formatter, prettier formatter]
---

# Code-Formatierer für JavaScript, CSS, HTML, XML und mehr

{{facts.summary}}

{{media.demo}}

Der Code-Formatierer bringt Code in Form, der in einer einzigen Zeile oder im Stil eines anderen vorliegt. Acht seiner Sprachen formatiert Prettier, XML der eigene Drucker des Tools nach einer strengen Prüfung auf Wohlgeformtheit. Er läuft im Browser-Tab und funktioniert offline: Der Code wird nie irgendwohin gesendet.

Er ändert das Layout, nicht die Bedeutung. In XML bleibt ein Element mit Text in einer Zeile, weil ein Zeilenumbruch dort den Text verändern würde.

## So funktioniert es {#how}

Fügen Sie Code in {{ui:panes.code}} ein oder tippen Sie ihn ein, oder öffnen Sie eine Datei mit {{ui:options.openFile}}. Steht {{ui:options.language}} auf {{ui:options.auto}}, erkennt das Tool die Sprache am Text und nennt sie in der Liste. Das Ergebnis erscheint in {{ui:panes.formatted}}. Lässt sich der Code nicht parsen, nennt die Zeile darunter Zeile und Spalte des ersten Fehlers; klicken Sie darauf, um den Cursor dorthin zu setzen.

Code bis {{facts.limits.LIVE_INPUT}} Zeichen wird einen Moment nach dem letzten Tastenanschlag formatiert, nach einer Änderung der Optionen sofort. Größerer Code wartet auf {{ui:options.run}} (Strg+Eingabe), und {{ui:options.cancel}} bricht ab. Jede Sprache hat eine eigene Obergrenze; Code darüber wird abgelehnt. Die Arbeit läuft in einem Hintergrund-Worker, die Seite bleibt also bedienbar.

Unter der Sprachliste zeigt eine zweite Zeile nur die Optionen der gewählten Sprache. {{kit:copy.copy}} und {{ui:buttons.save}} übernehmen das Ergebnis; eine gespeicherte Datei erhält die Endung der Sprache.

## Schritt für Schritt {#steps}

### Eine Funktion in den Stil Ihres Projekts bringen {#tour.main}

1. Code einfügen. {{ui:options.auto}} erkennt JavaScript, der Code wird sofort formatiert. {#step.main.paste}
2. {{ui:options.quoteSingle}} wählen: Nur die Strings ändern sich. {#step.main.quotes}
3. {{ui:options.semicolons}} ausschalten: Die Anweisungen enden ohne Semikolon. {#step.main.semicolons}

### Einen Syntaxfehler finden {#tour.error}

{{media.shot.error}}

1. Ein Syntaxfehler wird mit Zeile und Spalte genannt. Ein Klick setzt den Cursor dorthin. {#step.error.paste}

### XML einrücken {#tour.xml}

1. XML in einer Zeile: Jedes Element beginnt eine Zeile, ein Element mit Text bleibt ganz. {#step.xml.paste}
2. In {{ui:options.indent}} {{ui:options.spaces4}} wählen. {#step.xml.indent}

## Einstellungen {#settings}

{{facts.settings}}

Das Tool hält einen Satz Optionen für alle Sprachen: Die für JavaScript gewählten {{ui:options.quotes}} gelten auch für CSS.

- {{ui:options.auto}} erkennt die Sprache am Textanfang. Wählen Sie eine Sprache, wenn das Tool sie nicht erkennt oder wenn der Text als eine andere formatiert werden soll. {#setting.language}
- Wie weit jede Ebene eingerückt wird. YAML erlaubt keine Tabulatoren: Bei gewähltem {{ui:options.tab}} erhält YAML 2 Leerzeichen. {#setting.indent}
- Die Breite, in der Prettier die Zeilen hält, wenn es kann. XML hat keine Zeilenbreite. {#setting.lineWidth}
- JavaScript und TypeScript: Anweisungen mit Semikolon beenden. {#setting.semi}
- Strings in {{ui:options.quoteDouble}} oder {{ui:options.quoteSingle}} Anführungszeichen: JavaScript, TypeScript, CSS, SCSS, LESS und YAML. {#setting.singleQuote}
- JavaScript und TypeScript, in einer Liste über mehrere Zeilen: ein Komma nach dem letzten Eintrag, wo die Syntax es erlaubt ({{ui:options.trailingAll}}), nur in Arrays und Objekten ({{ui:options.trailingEs5}}) oder nie ({{ui:options.trailingNone}}). {#setting.trailingComma}
- HTML: wie Leerraum zwischen Tags behandelt wird. {{ui:options.whitespaceCss}} folgt dem CSS-display jedes Elements, {{ui:options.whitespaceStrict}} behandelt jedes Leerzeichen als bedeutsam, {{ui:options.whitespaceIgnore}} als Layout. {#setting.whitespace}
- Markdown: ob lange Textzeilen an der Zeilenbreite umgebrochen, zusammengefügt oder wie geschrieben belassen werden. {#setting.proseWrap}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Vom neuen Tab aus {#new-tab}

{{facts.newTab}}

## Fragen und Antworten {#faq}

### Welche Sprachen kann er formatieren? {#faq.languages}

JavaScript (einschließlich JSX), TypeScript (einschließlich TSX), CSS, SCSS, LESS, HTML, Markdown und YAML mit Prettier sowie XML mit dem eigenen Drucker des Tools. In HTML wird auch Code in `<script>`, `<style>` und `style`-Attributen formatiert. In Markdown bleiben Codeblöcke wie geschrieben. JSON gehört nicht zu seinen Sprachen: {{tool:json}} formatiert es.

### Warum erkennt er meinen Code nicht? {#faq.undetected}

Steht {{ui:options.language}} auf {{ui:options.auto}}, sieht das Tool den Textanfang an. Erkennt es keine seiner Sprachen, sagt es {{ui:status.undetected}} Wählen Sie die Sprache in der Liste, dann wird der Code als diese Sprache formatiert. JSON erhält dieselbe Meldung: Dieses Tool überlässt es {{tool:json}}.

### Wie finde ich einen Syntaxfehler? {#faq.errors}

Lässt sich der Code nicht parsen, nennt die Zeile darunter Zeile und Spalte des ersten Fehlers mit der Meldung des Parsers, etwa `Unexpected token` in JavaScript oder `unclosed tag: b` in XML. Ein Klick setzt den Cursor dorthin. HTML wird nach den Regeln von HTML gelesen, nicht von XML: `<div><p>x</div>` ist kein Fehler, das Ergebnis ist `<div><p>x</p></div>`.

### Warum meldet XML „undefined entity“? {#faq.entity}

Eine Entität wie `&nbsp;` ist in XML nicht definiert, das nur fünf benannte Entitäten kennt: `&amp;`, `&lt;`, `&gt;`, `&apos;` und `&quot;` ([XML 1.0, Abschnitt 4.6](https://www.w3.org/TR/xml/#sec-predefined-ent)). `&nbsp;` gehört zu HTML. Schreiben Sie stattdessen `&#160;` oder deklarieren Sie die Entität im DOCTYPE, zwischen dessen Klammern: Das Tool kennt die dort deklarierten Entitäten. Vor dem Drucken prüft das Tool, ob das XML wohlgeformt ist ([XML 1.0, Abschnitt 2.1](https://www.w3.org/TR/xml/#sec-well-formed)); gegen eine DTD validiert es nicht.

### Warum bleibt ein Element mit Text in einer Zeile? {#faq.xml}

Weil ein Zeilenumbruch darin seinen Text verändern würde: Ein XML-Prozessor reicht jedes Zeichen, das kein Markup ist, an die Anwendung weiter ([XML 1.0, Abschnitt 2.10](https://www.w3.org/TR/xml/#sec-white-space)). Ein Element, das nur andere Elemente enthält, erhält pro Kind eine Zeile, eine Ebene tiefer. Ein Element mit Text, CDATA oder `xml:space="preserve"` bleibt mit seinem Inhalt wie geschrieben in einer Zeile, Leerzeichen im Text bleiben erhalten.

### Kann ich in JavaScript einfache und in CSS doppelte Anführungszeichen verwenden? {#faq.quotes}

Nein. Das Tool hält einen Satz Optionen für alle Sprachen, die für JavaScript gewählten {{ui:options.quotes}} gelten also auch für CSS, SCSS, LESS und YAML. Mit {{ui:options.quoteSingle}} ändern sich die Anführungszeichen der Strings, sonst nichts.

### Was bedeuten die Auswahlmöglichkeiten von {{ui:options.trailingCommas}}? {#faq.trailing}

Sie gelten für JavaScript und TypeScript und nur für eine Liste, die über mehrere Zeilen umgebrochen ist; eine Liste, die in eine Zeile passt, erhält kein Komma am Ende. {{ui:options.trailingAll}} setzt ein Komma nach dem letzten Eintrag, wo die Syntax es erlaubt, auch bei den Argumenten eines Funktionsaufrufs. {{ui:options.trailingEs5}} setzt es nur in Arrays und Objekten. {{ui:options.trailingNone}} setzt es nie.

### Warum erhält YAML Leerzeichen, wenn ich {{ui:options.tab}} wähle? {#faq.yaml}

YAML erlaubt keine Tabulatoren in der Einrückung ([YAML 1.2.2, Abschnitt 6.1](https://yaml.org/spec/1.2.2/#61-indentation-spaces)). Bei gewähltem {{ui:options.tab}} wird YAML mit {{ui:options.spaces2}} eingerückt, Ihre Wahl bleibt für die anderen Sprachen bestehen.

### Wird der eingefügte Code irgendwohin gesendet? {#faq.sent}

Nein. Das Tool formatiert im Browser-Tab, sein Code stellt keine Netzwerkanfrage, es funktioniert also auch offline. Die Module von Prettier werden mit dem Tool ausgeliefert und von dort geladen, nur für die Sprache, die Sie formatieren. Mit Pro speichert der Verlauf in diesem Browser den Code, seine Sprache, die Optionen und das Ergebnis im Klartext wie geschrieben, Geheimnisse darin eingeschlossen: Ein Master-Passwort verschlüsselt ihn nicht.

### Wie groß darf eine Datei sein? {#faq.limits}

Bis {{facts.limits.LIVE_INPUT}} Zeichen wird der Code einen Moment nach dem letzten Tastenanschlag formatiert. Größerer Code wartet: {{ui:status.large}} Jede Sprache hat eine eigene Obergrenze, niedriger bei Markdown und LESS, deren Formatierung mit wachsendem Code schneller langsamer wird; darüber sagt das Tool, wie viel es verarbeitet. Eine Formatierung, die zu lange läuft, wird abgebrochen, und zu tief verschachtelter Code meldet {{ui:status.tooDeep}}

## Verwandte Tools {#related}

{{facts.related}}

{{facts.checked}}
