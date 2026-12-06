---
title: HTML in JSX umwandeln
description: 'HTML- oder SVG-Markup in JSX für React umwandeln: className, htmlFor, Style-Objekte, selbstschließende Tags und Handler. Läuft im Browser-Tab, offline.'
draft: true
keywords: [html in jsx, html zu react, html in jsx umwandeln, svg in jsx, jsx konverter, classname]
params:
  keyphrases: [html in jsx, svg in jsx]
---

# HTML-in-JSX-Konverter

{{facts.summary}}

{{media.demo}}

Das Tool HTML in JSX macht aus einem Stück Markup – einem Layout aus einem Entwurf, einem Icon, einem Beispiel aus der Dokumentation – JSX, das Sie in eine React-Komponente setzen können. Es läuft im Browser-Tab und funktioniert offline: Das Markup wird nie irgendwohin gesendet.

Das Markup wird vom HTML-Parser des Browsers gelesen, nicht geschlossene und falsch platzierte Tags werden also so repariert, wie eine Seite sie repariert. Nichts darin wird ausgeführt, und nichts wird geladen.

## So funktioniert es {#how}

Fügen Sie links HTML oder SVG ein oder tippen Sie es ein. Rechts erscheint sofort das JSX:

- `class` wird zu `className`, `for` zu `htmlFor`, `tabindex` zu `tabIndex`, `stroke-width` zu `strokeWidth`; `data-*` und `aria-*` bleiben, wie sie sind.
- `style="…"` wird zu einem Style-Objekt, und `<br>` wird zu `<br />`.
- `checked` und `value` an einem Formularfeld werden zu `defaultChecked` und `defaultValue`, damit React nicht vor einem Feld ohne `onChange` warnt.
- Ein Inline-Handler wie `onclick="save()"` wird zu einer Pfeilfunktion mit demselben Code. Ein Hinweis bittet Sie, ihn zu prüfen.
- Kommentare werden zu `{/* … */}`, und geschweifte Klammern im Text werden maskiert.
- Mehrere Elemente nebeneinander werden in `<>…</>` gepackt. Eine ganze Seite ergibt den Inhalt ihres `<body>`.

Hinweise unter dem Ergebnis sagen, was sich über die Namen hinaus geändert hat oder was ausgelassen wurde.

Eingaben bis {{facts.limits.LIVE_INPUT}} Zeichen werden bei jeder Änderung umgewandelt. Eine größere wartet auf {{ui:options.convert}} (Strg+Eingabe). Das Tool nimmt bis {{facts.limits.MAX_INPUT}} Zeichen.

## Schritt für Schritt {#steps}

### Ein Formularfeld umwandeln und in eine Komponente packen {#tour.main}

1. HTML einfügen: `class`, `for`, `style` werden zu JSX, ein Hinweis nennt den Handler. {#step.main.paste}
2. {{ui:options.component}} an: Das JSX kommt in eine Funktion. {#step.main.component}
3. {{kit:copy.copy}} nimmt das Ergebnis. {#step.main.copy}

### Eine ganze Seite mit einem SVG-Icon {#tour.page}

{{media.shot.document}}

1. Ganze Seite einfügen: Ergebnis ist ihr body, SVG-Attribute erhalten React-Namen. {#step.page.document}

## Einstellungen {#settings}

{{facts.settings}}

- Packt das JSX in `export default function Component() { return (…); }`, bereit zum Speichern als Datei. {#setting.component}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Fragen und Antworten {#faq}

### Welche Attribute benennt es um? {#faq.attributes}

Die, deren React-Name abweicht, nach der eigenen Namenstabelle von React: `class` wird zu `className`, `for` zu `htmlFor`, `tabindex` zu `tabIndex`, `charset` zu `charSet`, `stroke-width` zu `strokeWidth`, `xlink:href` zu `xlinkHref`, `viewbox` zu `viewBox`. `id`, `href`, `role`, `data-*`, `aria-*` und Namen, die React nicht kennt, wie `hx-get`, bleiben wie geschrieben. Außer den Namen gilt:

- Ein Flag wie `disabled` oder `open` wird unabhängig von seinem Wert ohne Wert geschrieben: In HTML zählt sein Vorhandensein, daher ist `disabled="false"` weiterhin deaktiviert ([MDN](https://developer.mozilla.org/en-US/docs/Glossary/Boolean/HTML)).
- Eine Zahl wird zu `{2}` in einer Eigenschaft, die React als Zahl typisiert, etwa `colSpan` oder `tabIndex`, nur wenn sie so geschrieben ist, wie JavaScript sie schreibt; `007` bleibt ein String.
- An einem benutzerdefinierten Element wie `<my-el>` bleibt jeder Name wie geschrieben, außer `class`.
- Ein Name, den JSX nicht schreiben kann, wie `@click` oder `:class`, kommt in ein Spread-Objekt: `{...{ '@click': 'go()' }}`.

### Wie wandelt es das style-Attribut um? {#faq.style}

`style="…"` ([MDN](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/style)) wird zu einem Objekt: `margin-top` wird zu `marginTop`, `-webkit-line-clamp` zu `WebkitLineClamp`, `-ms-flex` zu `msFlex`, und eine benutzerdefinierte Eigenschaft wie `--gap` bleibt ein Schlüssel in Anführungszeichen. Werte bleiben Strings, wie geschrieben, außer `0` und Zahlen bei Eigenschaften, bei denen React keine Einheit ergänzt, wie `opacity`, `zIndex` oder `lineHeight`. Ein Semikolon in Anführungszeichen oder in `url(…)` trennt keine Deklaration. Wiederholt sich eine Eigenschaft, gewinnt die letzte, wie in CSS. Ein React-Style-Objekt kann kein `!important` tragen, es entfällt, und das Tool sagt {{ui:notes.important}}

### Warum endet jedes leere Tag mit />? {#faq.self-closing}

JSX schließt jedes Element. Ein Void-Element wie `<br>`, `<img>` oder `<input>` ([MDN](https://developer.mozilla.org/en-US/docs/Glossary/Void_element)) wird zu `<br />`, und jedes Element ohne Kinder wird genauso geschrieben: `<div></div>` wird zu `<div />`.

### Warum wurde value zu defaultValue? {#faq.default-value}

An `<input>`, `<select>` und `<textarea>` wird `value` zu `defaultValue` und `checked` zu `defaultChecked`, damit das Feld mit diesem Wert beginnt und die Person es weiterhin ändern kann. Der Text in einem `<textarea>` wird zu dessen `defaultValue`. Eine mit `selected` markierte `<option>` wandert zu ihrem `<select>`, und das Tool sagt {{ui:notes.selected}} Ein einfaches Select nimmt die letzte als selected markierte Option, die ein Browser auch zeigt; ein `multiple`-Select nimmt alle, als Array. An anderen Elementen, etwa `<button>`, bleibt `value` ein `value`.

### Was geschieht mit onclick und anderen Inline-Handlern? {#faq.handlers}

Ein Ereignisattribut, das React kennt, wird zu einer Pfeilfunktion mit demselben Code: `onclick="save()"` wird zu `onClick={() => { save() }}`, mit `(event)`, wenn der Code `event` verwendet. `ondblclick` wird zu `onDoubleClick`, `onfocusin` zu `onFocus`, `onfocusout` zu `onBlur`. Ein Hinweis zählt die Handler und bittet, sie zu prüfen, weil der Code nicht umgeschrieben wird. Ein Ereignisattribut, das React nicht kennt, wird ausgelassen, ebenso Code, dessen Klammern, Anführungszeichen oder Kommentare nicht schließen; Hinweise nennen sie. Ein `<script>` behält seinen Code in einem Template-Literal, und das Tool sagt {{ui:notes.script}}

### Wie werden Kommentare, Text und Leerraum geschrieben? {#faq.text}

Ein Kommentar wird zu `{/* … */}`; ein `*/` darin wird zu `* /`, damit er den Kommentar nicht vorzeitig beendet. `{`, `}`, `<` und `>` im Text werden zu `{'{'}` und Ähnlichem, ein geschütztes Leerzeichen wird zu `&nbsp;`. Andere Zeichen wie `©`, Kyrillisch oder Emoji bleiben, wie sie sind. Leerraum wird so behalten, wie ein Browser ihn zeigt: Eine Folge davon ist ein Leerzeichen, und die an den Rändern eines Blocks entfallen. Der Text eines `<pre>` bleibt exakt erhalten, in einem Template-Literal.

### Kann es eine ganze Seite oder eine SVG-Datei umwandeln? {#faq.document}

Ja. Eine Eingabe, die mit `<!doctype` oder `<html` beginnt, ergibt den Inhalt ihres `<body>`, und das Tool sagt {{ui:notes.document}} SVG-Attribute erhalten ihre React-Namen, und der Leerraum zwischen Formen, der nur Layout ist, entfällt. Mehrere Elemente nebeneinander werden in ein Fragment `<>…</>` gepackt, und {{ui:options.component}} setzt das Ergebnis in eine Funktionskomponente. Eine allein eingefügte Tabellenzeile oder -zelle wird innerhalb einer Tabelle gelesen und geht daher nicht verloren.

### Was, wenn mein HTML kaputt ist? {#faq.broken}

Das Markup wird vom HTML-Parser des Browsers gelesen und so repariert, wie eine Seite es repariert: Ein nicht geschlossenes `<div>` wird geschlossen, und falsch verschachtelte Tags wie `<b><i>x</b></i>` werden zu `<b><i>x</i></b>`. Es gibt keine Fehlermeldung; das Ergebnis ist das, was der Browser gebaut hat. Ein Element, dessen Namen JSX nicht schreiben kann, wird ausgelassen, sein Inhalt bleibt, und ein Hinweis nennt es.

### Führt eingefügtes HTML etwas aus oder lädt es etwas? {#faq.safe}

Nein. Das Tool parst das Markup mit dem `DOMParser` des Browsers in ein Dokument, das nie angezeigt wird ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/DOMParser/parseFromString)): Seine Skripte und Handler laufen nicht, und seine Bilder, Frames, verlinkten Dateien und `url()` in Styles werden nicht geladen – die Browsertests des Tools prüfen, dass keine Anfrage gestellt wird. Der eigene Code des Tools stellt keine Netzwerkanfrage, es funktioniert also offline. Mit Pro speichert der Verlauf in diesem Browser das HTML und das JSX im Klartext: Ein Master-Passwort verschlüsselt sie nicht.

### Wie groß darf eine Eingabe sein? {#faq.limits}

Bis {{facts.limits.MAX_INPUT}} Zeichen; darüber {{ui:status.tooLarge max=MAX_INPUT}} Bis {{facts.limits.LIVE_INPUT}} Zeichen werden bei jeder Änderung umgewandelt; eine größere Eingabe sagt {{ui:status.large}} Markup, das Elemente tiefer als {{facts.limits.MAX_NESTING}} Ebenen verschachtelt, `<html>` und `<body>` mitgezählt, wird vor dem Parsen abgelehnt: Darüber hinaus verschachtelt der Parser von Chrome nicht weiter, und das Ergebnis wäre nicht die Verschachtelung, die Sie geschrieben haben.

## Verwandte Tools {#related}

{{facts.related}}

{{facts.checked}}
