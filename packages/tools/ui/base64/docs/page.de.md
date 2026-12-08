---
title: Base64 dekodieren und kodieren, URL-sicher
description: 'Base64 dekodieren oder Text in Base64 kodieren, im Standard- oder URL-sicheren Alphabet, mit oder ohne Padding. Alles im Tab: Nichts wird gesendet.'
draft: true
keywords: [base64 dekodieren, base64 kodieren, base64 kodieren, base64 dekodieren, base64 decode, base64 encode, base64url, url-sicheres base64, base64 konverter, base64 in text umwandeln]
params:
  keyphrases: [base64 kodieren, base64 dekodieren]
---

# Base64 dekodieren und Base64 kodieren, auch URL-sicher

{{facts.summary}}

{{media.demo}}

Das Base64-Tool macht aus Text Base64 und aus Base64 wieder Text. Der Text gilt als UTF-8, sodass jede Sprache und jedes
Emoji unverändert zurückkommen.

Es arbeitet im Browser-Tab, auch offline: Weder der Text noch das Base64 wird irgendwohin gesendet.

## So funktioniert es {#how}

Im Modus {{ui:options.encode}} tippen oder fügen Sie Text in {{ui:panes.input}} ein; das Base64 erscheint während der
Eingabe in {{ui:panes.result}}. Wählen Sie das {{ui:options.alphabet}}, ob {{ui:options.padding}} angehängt wird, und
eine {{ui:options.lineLength}}, falls das Base64 in Zeilen geteilt werden soll.

Im Modus {{ui:options.decode}} gibt es nichts zu wählen: Das Tool nimmt beide Alphabete, mit oder ohne Padding, und
überspringt Leerzeichen und Zeilenumbrüche, sodass ein aus einer PEM-Datei kopierter Block vollständig dekodiert wird.
Ein Fehler nennt Zeile und Spalte des ersten falschen Zeichens, und das Ergebnis bleibt leer. Bytes, die kein UTF-8-Text
sind, werden als Hex angezeigt, und ein Hinweis sagt das.

{{ui:options.swap}} verschiebt das Ergebnis in die Eingabe und wechselt in den anderen Modus. Eingaben bis
{{facts.limits.LIVE_INPUT}} Zeichen werden während der Eingabe verarbeitet, größere einen Moment nach der letzten
Eingabe. Das Tool nimmt bis zu {{facts.limits.MAX_INPUT}} Zeichen.

## Schritt für Schritt {#steps}

### Kodieren, URL-sicher machen, zurück dekodieren {#tour.main}

1. Text einfügen: Er wird sofort kodiert. {#step.main.paste}
2. {{ui:options.urlSafe}} schreibt `-` und `_` statt `+` und `/` und schaltet {{ui:options.padding}} aus.
   {#step.main.alphabet}
3. {{ui:options.swap}} dekodiert das Ergebnis: derselbe Text kommt zurück. {#step.main.swap}

### Dekodieren und ein falsches Zeichen {#tour.decode}

{{media.shot.error}}

1. Im Modus {{ui:options.decode}} Base64 einfügen: Der Text erscheint. {#step.decode.paste}
2. Ein `=`, wo kein Padding hingehört: Der Fehler nennt Zeile und Spalte. {#step.decode.padding}

## Einstellungen {#settings}

{{facts.settings}}

- {{ui:options.encode}} macht aus Text Base64, {{ui:options.decode}} macht aus Base64 wieder Text. {#setting.mode}
- {{ui:options.standard}} verwendet `+` und `/`. {{ui:options.urlSafe}} verwendet `-` und `_`, die ohne Maskierung in
  einer Webadresse oder einem Dateinamen stehen können. Beim Wechsel wird auch {{ui:options.padding}} so gesetzt, wie es
  dieses Alphabet üblicherweise hat. {#setting.alphabet}
- Hängt `=` an, sodass die Länge ein Vielfaches von vier ist. {#setting.padding}
- Teilt das Base64 in Zeilen von 64 Zeichen (wie in PEM-Dateien) oder 76 (wie in E-Mails) oder lässt es in einer Zeile.
  {#setting.lineLength}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Vom neuen Tab aus {#new-tab}

{{facts.newTab}}

## Fragen und Antworten {#faq}

### Ist Base64 eine Verschlüsselung? {#faq.encryption}

Nein. Base64 schreibt Bytes mit 64 druckbaren Zeichen, und jeder kann es ohne Schlüssel zurückwandeln: Fügen Sie
`YWRtaW46c2VjcmV0` im Modus {{ui:options.decode}} ein, und `admin:secret` erscheint. Der Standard sagt es selbst: Base64
verbirgt leicht erkennbare Informationen wie Passwörter vor dem Auge, bietet aber keine Vertraulichkeit
([RFC 4648, Abschnitt 12](https://www.rfc-editor.org/rfc/rfc4648.html#section-12)).

### Wird der eingefügte Text irgendwohin gesendet? {#faq.sent}

Nein. Das Tool kodiert und dekodiert im Browser-Tab, sein Code stellt keine Netzwerkanfrage, es funktioniert also auch
offline. Mit Pro speichert der Verlauf Text oder Base64, Optionen und Ergebnis in diesem Browser, unverschlüsselt: Ein
Master-Passwort verschlüsselt sie nicht. Eine Eingabe, die größer ist, als das Tool nimmt, wird nicht gespeichert.

### Was ist der Unterschied zwischen {{ui:options.standard}} und {{ui:options.urlSafe}}? {#faq.alphabets}

Nur zwei Zeichen. {{ui:options.standard}} verwendet `+` und `/`
([RFC 4648, Abschnitt 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)); {{ui:options.urlSafe}}, auch
base64url genannt, verwendet `-` und `_`, die ohne Maskierung in einer Webadresse oder einem Dateinamen stehen können
([RFC 4648, Abschnitt 5](https://www.rfc-editor.org/rfc/rfc4648.html#section-5)). Die Teile eines JSON Web Tokens sind
base64url ([RFC 7515, Abschnitt 2](https://www.rfc-editor.org/rfc/rfc7515.html#section-2)). Die Wahl des Alphabets setzt
auch {{ui:options.padding}}: ein für {{ui:options.standard}}, aus für {{ui:options.urlSafe}}. Im Modus
{{ui:options.decode}} nimmt das Tool beide Alphabete, sogar gemischt in einer Eingabe.

### Was ist das = am Ende, und kann ich es weglassen? {#faq.padding}

Base64 macht aus je 3 Bytes 4 Zeichen. Hat die letzte Gruppe nur 1 oder 2 Bytes, endet sie mit `==` oder `=`, sodass
die Länge ein Vielfaches von vier ist ([RFC 4648, Abschnitt 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)).
Das Padding kann entfallen, wenn die Länge auf andere Weise bekannt ist, wie bei base64url in Adressen üblich
([RFC 4648, Abschnitte 3.2 und 5](https://www.rfc-editor.org/rfc/rfc4648.html#section-3.2)). {{ui:options.padding}}
entscheidet beim Kodieren darüber; beim Dekodieren wird Base64 mit oder ohne Padding genommen.

### Was bedeuten die Fehlermeldungen? {#faq.messages}

Ein Fehler nennt Zeile und Spalte des ersten falschen Zeichens, und das Ergebnis bleibt leer.

- {{ui:errors.misplacedPadding}}: Ein `=` steht vor dem Ende, oder die Länge samt `=` ist kein Vielfaches von vier. Gibt
  man `=` hinter `YWRtaW46c2VjcmV0` ein, erscheint er in Zeile 1, Spalte 17.
- {{ui:errors.oneTooMany}}: Nach den Vierergruppen bleibt ein Zeichen übrig. Ein Zeichen fasst 6 Bit, weniger als ein
  Byte ([RFC 4648, Abschnitt 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)), also ging ein Zeichen verloren
  oder kam hinzu.
- Ein ungültiges Zeichen, in Anführungszeichen genannt: Es steht in keinem der beiden Alphabete, und dann muss Base64
  abgelehnt werden ([RFC 4648, Abschnitt 3.3](https://www.rfc-editor.org/rfc/rfc4648.html#section-3.3)). Leerzeichen,
  Tabulatoren und Zeilenumbrüche werden übersprungen; ein unsichtbares Zeichen, etwa ein geschütztes Leerzeichen, wird
  mit seinem Codepunkt genannt (`U+00A0`).
- {{ui:errors.dataUrl}} Die Eingabe beginnt mit `data:`; {{tool:base64-image}} zeigt das Bild darin.

### Warum wird das Ergebnis als Hex angezeigt? {#faq.hex}

Die dekodierten Bytes sind kein UTF-8-Text: ein Bild, ein Archiv, ein Schlüssel oder eine fehlerhafte UTF-8-Folge. Das
Tool zeigt sie als Hex, und ein Hinweis sagt das und zählt die Bytes. {{tool:base64-file}} speichert solche Bytes als
Datei. Beginnt der Text mit einer Byte-Reihenfolge-Marke, bleibt sie im Text, und das Tool sagt {{ui:messages.bom}}

### Funktioniert es mit Emoji und Text in jeder Sprache? {#faq.unicode}

Ja. Der Text gilt in beiden Richtungen als UTF-8, sodass jede Sprache und jedes Emoji nach einem Hin und Zurück
unverändert bleiben. Ein einzelnes Surrogat, die Hälfte eines Zeichens, die UTF-8 nicht schreiben kann, wird als U+FFFD
kodiert, das Ersatzzeichen.

### Warum Base64 in Zeilen von 64 oder 76 Zeichen teilen? {#faq.lines}

Manche Formate verlangen es: PEM-Dateien nutzen Zeilen von 64 Zeichen, MIME-E-Mails von 76. Sonst sollte Base64 keine
Zeilenumbrüche haben ([RFC 4648, Abschnitt 3.1](https://www.rfc-editor.org/rfc/rfc4648.html#section-3.1)), daher ist
{{ui:options.lineLength}} standardmäßig {{facts.defaults.lineLength}}. Beim Dekodieren werden Zeilenumbrüche
übersprungen, ein aus einer PEM-Datei kopierter Block wird also vollständig dekodiert.

### Wie langen Text verarbeitet es? {#faq.limits}

Bis zu {{facts.limits.MAX_INPUT}} Zeichen; darüber sagt das Tool {{ui:messages.tooLarge max=MAX_INPUT}} Bis zu
{{facts.limits.LIVE_INPUT}} Zeichen werden während der Eingabe verarbeitet, eine größere Eingabe einen Moment nach der
letzten Eingabe.

### Welchem Standard folgt es? {#faq.standard}

[RFC 4648](https://www.rfc-editor.org/rfc/rfc4648.html): Base64 in Abschnitt 4, base64url in Abschnitt 5, Padding in
Abschnitt 3.2. Die Tests des Tools prüfen die Testvektoren des Standards
([Abschnitt 10](https://www.rfc-editor.org/rfc/rfc4648.html#section-10)) in beide Richtungen und in beiden Alphabeten.

## Ähnliche Tools {#related}

{{facts.related}}

{{facts.checked}}
