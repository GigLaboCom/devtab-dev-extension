---
title: SQL formatieren für 14 Dialekte
description: 'SQL formatieren und Abfragen lesbar machen: eine Klausel pro Zeile, Schreibweise der Schlüsselwörter, Einrückung, 14 Dialekte. Nichts wird gesendet.'
draft: true
keywords: [sql formatieren, sql formatter, sql formatieren, sql beautifier, sql online formatieren, postgresql formatter, mysql formatter]
params:
  keyphrases: [sql formatter, sql formatieren]
---

# SQL formatieren online: SQL-Formatter für 14 Dialekte

{{facts.summary}}

{{media.demo}}

Der SQL-Formatter legt eine Abfrage zum Lesen aus: jede Klausel in einer eigenen Zeile, die Spalten und Bedingungen
darunter eingerückt, die Schlüsselwörter in der Schreibweise, die Sie wählen. Er läuft im Browser-Tab und funktioniert
offline: Die Abfrage wird nie irgendwohin gesendet, was wichtig ist, wenn sie Namen, Daten oder ein Passwort enthält.

Er ändert das Layout und sonst nichts. Kommentare bleiben, wo sie waren, und Namen und Strings bleiben so, wie sie
geschrieben sind. Das Formatieren prüft nicht, ob die Abfrage gültig ist: Auch eine Abfrage, die die Datenbank ablehnen
würde, lässt sich formatieren.

## So funktioniert es {#how}

Fügen Sie eine Abfrage in das Feld links ein oder tippen Sie sie, oder öffnen Sie eine `.sql`-Datei mit
{{ui:options.openFile}}. Die formatierte Abfrage erscheint einen Moment nach der letzten Änderung in
{{ui:panes.formatted}}. {{kit:copy.copy}} legt sie in die Zwischenablage, {{ui:options.save}} speichert sie als Datei.

Wählen Sie den {{ui:options.dialect}}, den Ihre Datenbank spricht: das `::` von PostgreSQL, die Backticks von MySQL oder
die eckigen Klammern von SQL Server sind in {{ui:dialects.standard}} Fehler. Lässt sich die Abfrage nicht lesen, nennt
die Meldung darunter Zeile und Spalte; klicken Sie darauf, um den Cursor dorthin zu setzen. Gehört die Syntax zu anderen
Dialekten, nennt die Meldung sie.

Das Formatieren läuft in einem Hintergrund-Worker, die Seite reagiert also weiter. Eine Abfrage mit bis zu
{{facts.limits.LIVE_INPUT}} Zeichen wird beim Tippen formatiert; eine größere wartet auf {{ui:options.run}} (Strg+Enter).
Das Werkzeug nimmt bis zu {{facts.limits.MAX_INPUT}} Zeichen.

## Schritt für Schritt {#steps}

### Eine Abfrage formatieren {#tour.main}

1. Abfrage einfügen: sofort eine Klausel pro Zeile. {#step.main.paste}
2. {{ui:keywordCases.lower}} schreibt Schlüsselwörter klein. {#step.main.lower}
3. {{ui:layouts.tabularLeft}} richtet Schlüsselwörter in einer Spalte aus. {#step.main.layout}
4. {{kit:copy.copy}} legt das Ergebnis in die Zwischenablage. {#step.main.copy}

### Eine nicht geschlossene Klammer {#tour.unclosed}

1. Nicht geschlossene Klammer: Die Meldung nennt Zeile und Spalte. {#step.unclosed.error}

### Den Dialekt wählen {#tour.dialect}

{{media.shot.dialect-error}}

1. {{ui:dialects.standard}} kennt kein `::`; die Meldung nennt Dialekte, die es haben. {#step.dialect.error}
2. PostgreSQL in {{ui:options.dialect}} wählen: Die Abfrage wird formatiert. {#step.dialect.choose}

## Einstellungen {#settings}

{{facts.settings}}

- Der SQL-Dialekt der Abfrage: welche Schlüsselwörter, Anführungszeichen und Operatoren der Formatter kennt.
  {#setting.dialect}
- Wie Schlüsselwörter und Datentypen geschrieben werden. {{ui:keywordCases.preserve}} behält sie wie getippt. Namen von
  Tabellen, Spalten und Funktionen werden nie geändert. {#setting.keywordCase}
- Wie weit jede Ebene eingerückt wird: 2 oder 4 Leerzeichen oder ein Tabulator. {{ui:indents.tab}} wird bei einem
  tabellarischen Layout nicht angeboten, das mit Leerzeichen ausrichtet. {#setting.indent}
- {{ui:layouts.standard}} setzt den Inhalt jeder Klausel in die Zeilen darunter. {{ui:layouts.tabularLeft}} und
  {{ui:layouts.tabularRight}} setzen die Schlüsselwörter in eine eigene Spalte, links oder rechts ausgerichtet, und den
  Inhalt daneben. {#setting.layout}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Vom neuen Tab aus {#new-tab}

{{facts.newTab}}

## Fragen und Antworten {#faq}

### Prüft es, ob mein SQL gültig ist? {#faq.valid}

Nein: {{ui:panes.notChecked}} Der Formatter liest die Abfrage nur so weit, wie er sie zum Formatieren braucht. Eine
Abfrage, die die Datenbank ablehnen würde, mit einer Spalte, die es nicht gibt, oder sogar mit Wörtern, die kein SQL
sind, wird trotzdem formatiert. Nur was er im gewählten {{ui:options.dialect}} nicht lesen kann, hält ihn auf, mit einer
Meldung, die Zeile und Spalte nennt.

### Was bedeuten die Fehlermeldungen? {#faq.errors}

Jede Meldung beginnt mit Zeile und Spalte; klicken Sie darauf, um den Cursor dorthin zu setzen.

- {{ui:errors.endsTooEarly}}: Die Abfrage endet, bevor eine Klammer, ein `CASE` oder eine Anweisung geschlossen ist.
- Ein unerwartetes Stück der Abfrage, in Anführungszeichen: Der Formatter kann es an dieser Stelle nicht lesen. Eine
  schließende Klammer zu viel ist `")"`; ein `CASE` ohne `END` hält bei dem Wort danach an; ein String ohne schließendes
  Anführungszeichen wird ab dem Anführungszeichen gezeigt.
- {{ui:errors.unclosedComment}}: ein Blockkommentar, der nie schließt.
- Klammern, die tiefer als {{facts.limits.MAX_NESTING}} Ebenen verschachtelt sind, werden vor dem Formatieren abgelehnt,
  das zu lange dauern würde; {{ui:errors.tooDeep}} wird gesagt, wenn dem Formatter bei tiefer Verschachtelung der Stack
  ausgeht.
- {{ui:errors.changed}}: Das Ergebnis würde sich von Ihrer Abfrage in mehr als Leerzeichen, Zeilenumbrüchen und der
  Schreibweise der Schlüsselwörter unterscheiden, deshalb wird es nicht gezeigt.
- {{ui:messages.notUtf8}} Eine Datei muss UTF-8 sein.

### Warum heißt es, Standard SQL habe diese Syntax nicht? {#faq.dialect}

{{ui:dialects.standard}} hat keine Syntax einer bestimmten Datenbank. Lässt sich die Abfrage dort nicht lesen und zeigt
außerhalb ihrer Strings und Kommentare ein Zeichen eines anderen Dialekts, nennt die Meldung die Dialekte, die Sie
versuchen können:

- ein Backtick: {{logic:MySQL}}, {{logic:MariaDB}}, {{logic:BigQuery}}, {{logic:Spark}}, {{logic:ClickHouse}};
- `::`: {{logic:PostgreSQL}}, {{logic:Redshift}}, {{logic:DuckDB}}, {{logic:Snowflake}};
- ein Name in eckigen Klammern: {{logic:SQL Server}};
- `#` am Zeilenanfang: {{logic:MySQL}}, {{logic:MariaDB}};
- `$1`: {{logic:PostgreSQL}}, {{logic:DuckDB}}.

Wählen Sie Ihre Datenbank in {{ui:options.dialect}}, und die Abfrage wird formatiert.

### Welche SQL-Dialekte unterstützt es? {#faq.dialects}

{{ui:dialects.standard}}, {{logic:PostgreSQL}}, {{logic:MySQL}}, {{logic:MariaDB}}, {{logic:SQLite}}, {{logic:SQL
Server}} (T-SQL), {{logic:Oracle PL/SQL}}, {{logic:BigQuery}}, {{logic:Snowflake}}, {{logic:Redshift}}, {{logic:Spark}},
{{logic:Trino}}, {{logic:DuckDB}} und {{logic:ClickHouse}}; standardmäßig {{facts.defaults.dialect}}. Der Dialekt
bestimmt, welche Anführungszeichen, Kommentare, Operatoren und Schlüsselwörter der Formatter kennt. `#` beginnt zum
Beispiel in {{logic:MySQL}}, {{logic:MariaDB}}, {{logic:BigQuery}} und {{logic:ClickHouse}} einen Kommentar, ist in
{{logic:PostgreSQL}}, {{logic:SQL Server}} und {{logic:Redshift}} ein Operator und in den übrigen ein Fehler.
Abfrageparameter bleiben, wie sie geschrieben sind: `?`, `:name`, `@name`, `$1` oder `{id:UInt32}` von
{{logic:ClickHouse}}.

### Ändert das Formatieren meine Abfrage? {#faq.changes}

Nur ihr Layout und, sofern Sie nicht {{ui:keywordCases.preserve}} wählen, die Schreibweise von Schlüsselwörtern und
Datentypen. Kommentare bleiben, wo sie waren, ein mehrzeiliger Blockkommentar kommt Byte für Byte heraus, und Strings,
in Anführungszeichen gesetzte Namen und Zahlen bleiben so, wie sie geschrieben sind. Namen von Tabellen, Spalten und
Funktionen behalten ihre Schreibweise. Bevor das Ergebnis gezeigt wird, wird es Wort für Wort mit Ihrer Abfrage
verglichen; unterscheidet sich etwas anderes, sagt das Werkzeug stattdessen {{ui:errors.changed}} Zeilenumbrüche im
Ergebnis sind Zeilenvorschübe, ein Zeilenumbruch innerhalb eines Strings bleibt, wie er war.

### Wie unterscheiden sich die Layouts und die Schreibweise der Schlüsselwörter? {#faq.modes}

{{ui:layouts.standard}}, die Voreinstellung, setzt jede Klausel in eine eigene Zeile und ihre Spalten und Bedingungen
darunter eingerückt. {{ui:layouts.tabularLeft}} und {{ui:layouts.tabularRight}} setzen die Schlüsselwörter in eine
eigene Spalte, links oder rechts ausgerichtet, und ihren Inhalt daneben; sie richten mit Leerzeichen aus, daher wird
{{ui:indents.tab}} dabei nicht angeboten. {{ui:options.keywordCase}} ist standardmäßig {{facts.defaults.keywordCase}},
oder {{ui:keywordCases.lower}}, oder {{ui:keywordCases.preserve}}, um Schlüsselwörter wie getippt zu behalten. Ein Komma
bleibt am Ende seiner Zeile: Es gibt keine Option, Kommas an den Anfang zu setzen.

### Kann es mehrere Anweisungen auf einmal formatieren? {#faq.statements}

Ja. Durch `;` getrennte Anweisungen werden nacheinander formatiert, mit einer Leerzeile dazwischen. In
{{logic:Oracle PL/SQL}} werden die Anweisungen zwischen `BEGIN` und `END` jede für sich formatiert, ohne unter dem Block
eingerückt zu werden.

### Kann ich einen Teil einer Abfrage unverändert lassen? {#faq.disable}

Ja. Text zwischen den Kommentaren `/* sql-formatter-disable */` und `/* sql-formatter-enable */` kommt so heraus, wie er
dasteht.

### Wie groß darf eine Abfrage sein? {#faq.limits}

Bis zu {{facts.limits.MAX_INPUT}} Zeichen; darüber sagt das Werkzeug {{ui:messages.tooLarge max=MAX_INPUT}} Eine Abfrage
mit bis zu {{facts.limits.LIVE_INPUT}} Zeichen wird beim Tippen formatiert. Eine größere sagt {{ui:messages.large}} Das
Formatieren läuft in einem Hintergrund-Worker, die Seite reagiert also weiter, und ein Lauf, der zu lange dauert, wird
angehalten. Ein sehr langes Ergebnis wird nicht im Feld gezeigt, aber {{kit:copy.copy}} und {{ui:options.save}} nehmen
trotzdem alles.

### Wird meine Abfrage irgendwohin gesendet? {#faq.sent}

Nein. Die Abfrage wird in einem Worker des Browser-Tabs formatiert, und der Code des Werkzeugs sendet keine
Netzwerkanfrage, daher funktioniert es auch offline. Mit Pro speichert der Verlauf Abfrage, Optionen und Ergebnis in
diesem Browser. Eine Abfrage mit einem darin geschriebenen Passwort oder geheimen Schlüssel, etwa `IDENTIFIED BY` oder
`PASSWORD '…'`, wird nur mit einem Master-Passwort verschlüsselt gespeichert, und ohne eines oder bei gesperrtem Verlauf
gar nicht. Andere Daten in einer Abfrage werden so gespeichert, wie sie getippt sind.

## Ähnliche Werkzeuge {#related}

{{facts.related}}

{{facts.checked}}
