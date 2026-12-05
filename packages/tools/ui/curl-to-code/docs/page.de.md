---
title: curl in Code für fetch, Python und Go
description: 'curl-Befehl in Code für fetch, axios, Python, Java, C#, PHP, Go, Rust u. a. umwandeln. Der Befehl wird nur gelesen; nichts wird gesendet oder ausgeführt.'
draft: true
keywords: [curl in code, curl konverter, curl zu python, curl zu fetch, curl zu go, als curl kopieren]
params:
  keyphrases: [curl in code umwandeln, curl konverter]
---

# curl in Code für fetch, Python, Go und mehr umwandeln

{{facts.summary}}

{{media.demo}}

cURL to Code nimmt einen curl-Befehl, aus „Copy as cURL“ in den Entwicklertools des Browsers, aus der Dokumentation einer API oder aus einem Terminal, und schreibt Code, der dieselbe Anfrage sendet: die Methode, die Adresse, die Header, den Body, die Zugangsdaten und das Zeitlimit. Was der gewählte Client nicht ausdrücken kann, wird nicht stillschweigend weggelassen: Eine Liste unter dem Code sagt, was ausgelassen wurde.

Der Befehl wird nur gelesen. Nichts wird gesendet, keine Adresse wird geöffnet, und der Code wird nie ausgeführt.

## So funktioniert es {#how}

Fügen Sie einen Befehl in {{ui:panes.command}} ein. Der Code erscheint beim Tippen in {{ui:panes.code}}, für den in {{ui:options.target}} gewählten Client. Das Tool liest den Befehl so, wie eine Shell es täte: einfache und doppelte Anführungszeichen, `$'…'`-Strings, mit einem Backslash fortgesetzte Zeilen und die Zirkumflexe eines für Windows-`cmd` kopierten Befehls.

Lässt sich der Befehl nicht lesen, nennt die Zeile darunter Zeile und Spalte des Problems; klicken Sie darauf, um den Cursor dorthin zu setzen. Enthält der Code ein Passwort oder ein Token aus dem Befehl, sagt ein Hinweis unter dem Code es.

Ein Befehl bis {{facts.limits.LIVE_INPUT}} Zeichen wird bei jeder Änderung umgewandelt. Ein größerer wartet auf {{ui:buttons.convert}} (Strg+Eingabe) und wird in einem Hintergrund-Worker umgewandelt.

## Schritt für Schritt {#steps}

### Eine Anfrage in Code umwandeln {#tour.main}

1. curl-Befehl einfügen: Dieselbe Anfrage erscheint als JavaScript-fetch-Code. {#step.main.paste}
2. In {{ui:options.target}} Python (requests) wählen: die Anfrage in Python. {#step.main.python}
3. {{kit:copy.copy}} legt den Code in die Zwischenablage. {#step.main.copy}

### Shell-Variablen und Zugangsdaten {#tour.variables}

{{media.shot.variables}}

1. Eine Shell-Variable bleibt im Code wie geschrieben, und ein Hinweis sagt, dass der Code Zugangsdaten enthält. {#step.variables.paste}

### Kein curl-Befehl {#tour.error}

1. Ein Befehl, der kein curl ist, wird abgelehnt, und der Code bleibt leer. {#step.error.paste}

## Einstellungen {#settings}

{{facts.settings}}

- Die Sprache und der HTTP-Client, für die der Code geschrieben wird. {#setting.target}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Vom neuen Tab aus {#new-tab}

{{facts.newTab}}

## Fragen und Antworten {#faq}

### Ist es sicher, einen Befehl mit Token oder Cookies einzufügen? {#faq.safe}

Der Befehl bleibt im Tab: Das Tool liest ihn nur, sendet die Anfrage nie, öffnet die Adresse nie und führt den Code nie aus, und sein eigener Code stellt keine Netzwerkanfrage, es funktioniert also auch offline. Enthält der Code Zugangsdaten aus dem Befehl, aus einem `Authorization`-, `Cookie`- oder `Proxy-Authorization`-Header oder aus `-u`, sagt ein Hinweis darunter {{ui:credentials.note}} Die Warnungen unter dem Code wiederholen nie ein Passwort oder den Wert eines solchen Headers. Mit Pro speichert der Verlauf Befehle und ihren Code nur mit einem Master-Passwort verschlüsselt; ohne ein entsperrtes Master-Passwort werden Befehle nicht gespeichert.

### Welche Sprachen und Clients kann es schreiben? {#faq.targets}

Siebzehn, gewählt in {{ui:options.target}}: {{logic:JavaScript (fetch)}}, {{logic:Node.js (fetch)}}, {{logic:Node.js (axios)}}, {{logic:Python (requests)}}, {{logic:Python (http.client)}}, {{logic:HTTPie}}, {{logic:wget}}, {{logic:Java (HttpClient)}}, {{logic:C# (HttpClient)}}, {{logic:PHP (cURL)}}, {{logic:PowerShell (Invoke-WebRequest)}}, {{logic:Go (net/http)}}, {{logic:Rust (reqwest)}}, {{logic:Kotlin (OkHttp)}}, {{logic:Dart (http)}}, {{logic:Ruby (Net::HTTP)}} und {{logic:Swift (URLSession)}}. Das Tool öffnet mit {{facts.defaults.target}} und merkt sich den zuletzt gewählten.

### Welche curl-Optionen übersetzt es? {#faq.options}

Die, die die Anfrage ausmachen ([Handbuch von curl](https://curl.se/docs/manpage.html)): die Methode (`-X`, `-G`, `-I`), Header (`-H`, `-A`, `-e`, `-b`, `--oauth2-bearer`), den Body (`-d`, `--data-raw`, `--data-binary`, `--data-urlencode`, `--json`, `-F`, `--form-string`, `-T`), Zugangsdaten (`-u`), `-k`, `-m`, `--compressed` und `-L`. `-u user:password` wird als Basic-Zugangsdaten in einem `Authorization`-Header gesendet ([RFC 7617, Abschnitt 2](https://www.rfc-editor.org/rfc/rfc7617.html#section-2)), jeder Client auf seine Weise. Optionen, die nur ändern, was curl selbst ausgibt, wie `-s`, `-v`, `-i` oder `-o`, werden ohne ein Wort weggelassen. Jede andere Option, die curl kennt, etwa ein Proxy oder ein Clientzertifikat, wird unter dem Code als nicht übersetzt genannt, und eine Option, die curl nicht kennt, als unbekannt.

### Warum sendet der Code POST, obwohl der Befehl kein -X hat? {#faq.method}

Weil curl es tut. `-d` und seine Verwandten senden die Daten mit POST und dem Typ `application/x-www-form-urlencoded` ([Handbuch von curl, -d](https://curl.se/docs/manpage.html#-d)); mehrere `-d` werden mit `&` verbunden. `--json` fügt die Header `Content-Type` und `Accept` für `application/json` hinzu ([--json](https://curl.se/docs/manpage.html#--json)). `-F` sendet `multipart/form-data` ([-F](https://curl.se/docs/manpage.html#-F)); der Client schreibt diesen Typ samt Boundary selbst, ein `Content-Type` aus dem Befehl wird daher weggelassen: {{ui:warnings.contentTypeLeftOut}} `-G` setzt die Daten in die Adresse und sendet GET ([-G](https://curl.se/docs/manpage.html#-G)), `-I` sendet HEAD und `-T` PUT. Ein Header oder eine Methode, die Sie im Befehl angeben, gewinnt, wie in curl. Eine Adresse ohne Schema erhält `http://`.

### Kann ich „Copy as cURL“ aus den Entwicklertools des Browsers einfügen? {#faq.copy}

Ja, in beiden Formen. Die Bash-Form mit einfachen Anführungszeichen, `$'…'`-Strings und mit einem Backslash fortgesetzten Zeilen und die Form für Windows-`cmd` mit `^"` um jeden Wert und `^` am Zeilenende ergeben dieselbe Anfrage. Ein vorangestelltes `$ `-Prompt und `curl.exe` werden ebenfalls akzeptiert. Ein solcher Befehl trägt oft die Cookies des Browsers: Mit {{logic:JavaScript (fetch)}} behält der Code den `Cookie`-Header, und die Liste unter dem Code sagt, dass ein Browser fetch ihn nicht setzen lässt ([verbotene Request-Header](https://developer.mozilla.org/en-US/docs/Glossary/Forbidden_request_header)); Node.js tut es.

### Was geschieht mit Shell-Variablen wie $TOKEN? {#faq.variables}

Sie werden nicht aufgelöst, weil nichts ausgeführt wird: {{ui:warnings.shellVariables}} Dasselbe gilt für `$(…)` und für `%NAME%` in einem Befehl für Windows-`cmd`.

### Liest es Dateien, die mit @ genannt werden? {#faq.files}

Nein, das Tool liest nie Ihre Dateien. Ist der ganze Body eine Datei (`-d @data.json`, `--json @body.json`), ist ein Formularfeld eine Datei (`-F photo=@photo.png`) oder lädt `-T` eine hoch, liest der Code diese Datei, wenn Sie ihn ausführen. Mit {{logic:JavaScript (fetch)}} sagt er {{logic:The code reads files with node:fs: run it in Node.}} Eine Datei, die der Code nicht lesen kann, etwa die Standardeingabe (`@-`), eine Datei unter anderen `-d`-Teilen oder eine `-b`-Cookie-Datei, wird weggelassen und unter dem Code genannt.

### Warum fehlt etwas aus meinem Befehl im Code? {#faq.missing}

Nicht jeder Client kann alles, was curl kann, und das Tool sagt es, statt es wegzulassen: Jede Option, jeder Header und jeder Teil des Bodys, den es nicht schreiben konnte, wird in einer Liste unter dem Code genannt. Zum Beispiel schaltet `-k` in Python, Go und Rust die Zertifikatsprüfung ab, aber bei fetch des Browsers sagt die Liste {{logic:-k: fetch cannot skip certificate checks; left out.}} Mit {{logic:wget}} und einem Formular: {{logic:wget cannot send a multipart form (-F); the form is left out.}}

### Was bedeuten die Fehlermeldungen? {#faq.errors}

Die Zeile unter dem Befehl nennt Zeile und Spalte des Problems; klicken Sie darauf, um den Cursor dorthin zu setzen.

- {{ui:errors.notCurl}}: Das erste Wort, nach einem `$ `-Prompt, falls vorhanden, ist nicht `curl` oder `curl.exe`.
- {{ui:errors.noUrl}}: Es gibt keine Adresse, an die die Anfrage gesendet werden könnte.
- {{ui:errors.unterminatedSingle}}, {{ui:errors.unterminatedDouble}} oder {{ui:errors.unterminatedAnsi}}: Ein Anführungszeichen wird geöffnet und nie geschlossen, oft weil der Befehl beim Kopieren abgeschnitten wurde.
- Eine Option ganz am Ende des Befehls, die einen Wert braucht, etwa `-H` ohne etwas danach.

### Wie groß darf ein Befehl sein? {#faq.limits}

Bis {{facts.limits.MAX_INPUT}} Zeichen; darüber sagt das Tool {{ui:status.tooLarge max=MAX_INPUT}} Bis {{facts.limits.LIVE_INPUT}} Zeichen folgt der Code jeder Änderung. Ein größerer Befehl sagt {{ui:status.large}} und wird in einem Hintergrund-Worker umgewandelt, die Seite bleibt also bedienbar.

## Verwandte Tools {#related}

{{facts.related}}

{{facts.checked}}
