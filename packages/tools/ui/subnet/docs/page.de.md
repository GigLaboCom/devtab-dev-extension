---
title: Subnetz-Rechner für IPv4 und IPv6
description: 'Netz, Maske, Bereich und Hostanzahl eines IPv4- oder IPv6-CIDR-Blocks berechnen, ihn aufteilen, Adressen zuordnen und Listen zusammenfassen, offline im Tab.'
draft: true
keywords: [subnetz rechner, cidr rechner, ip subnetz, netzmaske rechner, ipv6 subnetz, subnetz aufteilen, cidr zusammenfassen]
params:
  keyphrases: [subnetz rechner, cidr rechner]
---

# Subnetz-Rechner für IPv4 und IPv6

{{facts.summary}}

{{media.demo}}

Der Subnetz-Rechner liest einen IPv4- oder IPv6-Block und zeigt, was er enthält: das Netz, die Netzmaske und die Wildcard-Maske, die erste und die letzte Adresse, die Broadcast-Adresse, die nutzbaren Hosts und die Bits binär. Er teilt einen Block in kleinere auf, sagt, in welchen Block jede Adresse einer Liste fällt, und macht aus einer Liste von Blöcken und Bereichen die wenigsten Blöcke, die sie abdecken.

Eine Adresse ist hier nur eine Zahl: Das Tool arbeitet offline im Browser-Tab, nichts wird gesendet und nichts nachgeschlagen.

## So funktioniert es {#how}

Wählen Sie eine Aufgabe in {{ui:tasks.label}}. Tippen Sie in {{ui:tasks.explain}} einen Block in {{ui:fields.block}} ein: einen CIDR-Block, eine Adresse mit Netzmaske oder Wildcard-Maske oder eine einzelne Adresse. Die Zeilen folgen jeder Änderung, jede mit eigener Kopierschaltfläche. Eine Adresse mit gesetzten Host-Bits wird als ihr Block gelesen, und ein Hinweis unter dem Feld sagt es.

{{ui:tasks.split}} behält denselben Block und teilt ihn nach einer neuen Präfixlänge oder nach einer Anzahl Subnetze. Die Tabelle ist seitenweise, und eine Aufteilung bis {{facts.limits.MAX_COPY_ROWS}} Subnetze lässt sich ganz kopieren. {{ui:tasks.match}} nimmt eine Liste von Adressen und eine Liste von Blöcken und gibt jeder Adresse den engsten Block, der sie enthält. {{ui:tasks.summarize}} fasst Blöcke, Adressen und Bereiche zu möglichst wenigen Blöcken zusammen.

Eine Liste bis {{facts.limits.LIVE_ENTRIES}} Einträge wird bei jeder Änderung berechnet. Eine längere wird einen Moment, nachdem Sie aufgehört haben zu tippen, in einem Hintergrund-Worker verarbeitet, die Seite bleibt also bedienbar.

## Schritt für Schritt {#steps}

### Einen Block erklären und aufteilen {#tour.main}

1. Adresse mit Präfix einfügen: Ihr Block wird erklärt. {#step.main.paste}
2. {{ui:tasks.split}} behält den Block. {#step.main.split}
3. Ein neues Präfix 24 teilt ihn in vier Subnetze. {#step.main.prefix}
4. {{ui:split.copySubnets}} legt sie in die Zwischenablage. {#step.main.copy}

### In eine Anzahl Subnetze aufteilen {#tour.count}

1. {{ui:fields.byCount}} fragt, wie viele Subnetze Sie brauchen. {#step.count.by}
2. Bei drei wird der Block in vier gleiche geteilt: die nächste Zweierpotenz. {#step.count.number}

### Adressen Blöcken zuordnen {#tour.match}

1. Die Adressen einfügen, eine pro Zeile. {#step.match.addresses}
2. Die Blöcke einfügen: Jede Adresse erhält den engsten Block, der sie enthält. {#step.match.blocks}
3. {{ui:match.copyOutside}} kopiert die Adressen, die in keinem Block liegen. {#step.match.outside}

### Eine Liste zusammenfassen {#tour.summarize}

1. Blöcke einfügen, einen pro Zeile: Nachbarn werden zu einem Block verschmolzen. {#step.summarize.list}
2. {{ui:summarize.copyAll}} legt das Ergebnis in die Zwischenablage. {#step.summarize.copy}

## Einstellungen {#settings}

{{facts.settings}}

- Die Aufgabe, mit der das Tool sich öffnet: die, die Sie zuletzt genutzt haben. {#setting.task}
- Wie {{ui:tasks.split}} einen Block teilt: in Subnetze einer neuen Präfixlänge oder in mindestens eine Anzahl Subnetze. {#setting.by}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Vom neuen Tab aus {#new-tab}

{{facts.newTab}}

## Fragen und Antworten {#faq}

### Wie viele nutzbare Hosts hat ein Subnetz? {#faq.hosts}

Ein Block der Präfixlänge n hat 2^(32 − n) IPv4-Adressen oder 2^(128 − n) IPv6-Adressen. In {{ui:tasks.explain}} gibt {{ui:rows.addresses}} die Zahl exakt an, und {{ui:rows.hostCount}} gibt die nutzbaren Hosts mit der Regel darunter an:

- IPv4: {{ui:explain.hostsAllBut4}} Ein /24 hat 256 Adressen und 254 nutzbare Hosts, ein /30 hat 4 und 2.
- Ein /31: {{ui:explain.hostsPointToPoint4}} ([RFC 3021, Abschnitt 2](https://www.rfc-editor.org/rfc/rfc3021.html#section-2))
- Ein /32 oder ein /128: {{ui:explain.hostsOne}}
- IPv6: {{ui:explain.hostsAllBut6}} ([RFC 4291, Abschnitt 2.6.1](https://www.rfc-editor.org/rfc/rfc4291.html#section-2.6.1))
- Ein /127: {{ui:explain.hostsPointToPoint6}} ([RFC 6164, Abschnitt 5](https://www.rfc-editor.org/rfc/rfc6164.html#section-5))

Ein IPv6-/64 hat 2^64 Adressen. Ein Block, der kürzer als /64 ist, zeigt auch {{ui:rows.networks64}}: wie viele /64-Netze er enthält.

### Was sind die Netz- und die Broadcast-Adresse? {#faq.broadcast}

Die Netzadresse ist die erste Adresse des Blocks, bei der jedes Host-Bit 0 ist; das Tool zeigt sie in {{ui:rows.network}} mit der Präfixlänge und in {{ui:rows.first}}. Die Broadcast-Adresse eines IPv4-Blocks ist die letzte Adresse, bei der jedes Host-Bit 1 ist, auch in {{ui:rows.last}} gezeigt. Ein /31 und ein /32 haben keine. Bei einem /31 sagt die Zeile {{ui:explain.noBroadcast31}} Bei einem /32: {{ui:explain.noBroadcast32}} IPv6 hat keine Broadcast-Adresse, ein IPv6-Block hat also keine solche Zeile.

### Wie mache ich aus einem CIDR-Block einen Adressbereich und aus einem Bereich Blöcke? {#faq.range}

Der Bereich eines Blocks sind sein {{ui:rows.first}} und sein {{ui:rows.last}} in {{ui:tasks.explain}}; {{ui:rows.hosts}} gibt den Bereich an, den ein Host haben darf. Umgekehrt schreiben Sie den Bereich als `a - b` in {{ui:tasks.summarize}}: Es liefert die wenigsten CIDR-Blöcke, die genau diese Adressen abdecken. Ein in {{ui:fields.block}} getippter Bereich wird mit {{ui:messages.rangeNotBlock}} beantwortet; {{ui:fields.summarizeRange}} führt Sie dorthin. {{ui:tasks.summarize}} fasst auch eine ganze Liste zusammen: Blöcke, Adressen und Bereiche, einer pro Zeile oder durch Kommas getrennt; überlappende und angrenzende werden zu einem, und IPv4 und IPv6 werden getrennt zusammengefasst.

### Was ist eine Wildcard-Maske? {#faq.wildcard}

Eine umgedrehte Netzmaske: Nullen für die Netz-Bits, Einsen für die Host-Bits, wie Cisco sie schreibt. Die Wildcard-Maske eines /24 (255.255.255.0) ist 0.0.0.255. {{ui:tasks.explain}} zeigt {{ui:rows.wildcard}} für jeden IPv4-Block. In {{ui:fields.block}} dürfen Sie hinter der Adresse eine der beiden Masken angeben: Einsen, dann Nullen wird als Netzmaske gelesen, Nullen, dann Einsen als Wildcard-Maske, und ein Hinweis sagt, welche. Eine Maske, die keines von beiden ist, etwa 255.0.255.0, wird als nicht zusammenhängend abgelehnt. Zwei Masken, die sich auf beide Arten lesen lassen, werden mit einem Hinweis als Netzmasken genommen, etwa {{logic:0.0.0.0 is read as a netmask (/0). As a wildcard mask (Cisco) it would mean one address: write /32 for that.}}

### Ist eine Adresse privat oder öffentlich? {#faq.private}

{{ui:rows.kind}} nennt den engsten Eintrag der Adressregister der IANA, der den Block enthält, etwa die Special-Purpose-Register ([IPv4](https://www.iana.org/assignments/iana-ipv4-special-registry), [IPv6](https://www.iana.org/assignments/iana-ipv6-special-registry)), mit seinem RFC und ob das Register ihn als global erreichbar markiert. 10.0.0.0/8, 172.16.0.0/12 und 192.168.0.0/16 sind {{logic:Private-Use}} ([RFC 1918, Abschnitt 3](https://www.rfc-editor.org/rfc/rfc1918.html#section-3)); 100.64.0.0/10 ist {{logic:Shared Address Space (carrier-grade NAT)}}; fc00::/7 ist {{logic:Unique-Local}}. Ein IPv4-Block in keinem besonderen Bereich ist {{logic:Global unicast}}, und ein Block, der besondere Bereiche enthält, ohne in einem zu liegen, ist {{logic:Mixed}}. Die Register sind in das Tool kopiert, Stand {{logic:2026-11-22}}: Nichts wird nachgeschlagen.

### Warum heißt es, Host-Bits seien gesetzt? {#faq.host-bits}

`10.0.12.5/22` ist eine Adresse in einem Block, nicht der Block: Ihre Host-Bits sind nicht alle 0. Das Tool löscht sie, erklärt den Block `10.0.12.0/22`, und ein Hinweis unter {{ui:fields.block}} sagt, wie es ihn gelesen hat. Die getippte Adresse behält ihre eigene Zeile {{ui:rows.address}}, und {{ui:rows.binary}} zeigt ihre Bits. In einer Liste werden solche Zeilen genauso gelesen, mit einem Hinweis für alle.

### Welche Formate kann ich tippen, und warum wird 010.0.0.1 abgelehnt? {#faq.formats}

{{ui:fields.blockHint}} Ein IPv6-Block nimmt nur eine Präfixlänge: {{logic:An IPv6 block takes a prefix length (/48), not a mask.}} Eine IPv6-Adresse darf in jeder Form von [RFC 4291, Abschnitt 2.2](https://www.rfc-editor.org/rfc/rfc4291.html#section-2.2) geschrieben sein und einen Zonenindex nach `%` tragen ([RFC 4007, Abschnitt 11](https://www.rfc-editor.org/rfc/rfc4007.html#section-11)); in Klammern wird die Zone `%25` geschrieben ([RFC 6874, Abschnitt 2](https://www.rfc-editor.org/rfc/rfc6874.html#section-2)). Ein Port nach einer Adresse (`192.0.2.1:443`, `[2001:db8::1]:443`) wird geprüft und mit einem Hinweis beiseitegelegt.

IPv4 wird als vier Dezimalteile von 0 bis 255 gelesen, nichts anderes. Ältere Formen, die Programme verschieden lesen, werden abgelehnt, und die Meldung sagt, was ein solches Programm daraus machen würde: ein Teil mit führender Null, den [`inet_addr`](https://pubs.opengroup.org/onlinepubs/9799919799/functions/inet_addr.html) oktal liest (`010.0.0.1` kann 10.0.0.1 oder 8.0.0.1 sein); ein hexadezimaler Teil (`0x0a`); eine Adresse aus zwei oder drei Teilen, in der Nullen aufgefüllt werden (`10.1` wird als 10.0.0.1 gelesen); eine einzelne Zahl. Die Meldung nennt die Spalte des Fehlers (in einer Liste die Zeile).

### Was ist der Unterschied zwischen {{ui:tasks.split}} und {{ui:tasks.match}}? {#faq.modes}

{{ui:tasks.split}} teilt den Block aus {{ui:fields.block}} in gleiche Subnetze. Nach {{ui:fields.byPrefix}} ergibt ein /22, bei /24 geteilt, vier /24-Subnetze. Nach {{ui:fields.byCount}} nimmt das Tool die nächste Zweierpotenz: Drei Subnetze ergeben vier, und die Zusammenfassungszeile sagt, wie viele übrig sind. {{ui:tasks.match}} nimmt eine Liste von Adressen und eine Liste von Blöcken und gibt jeder Adresse den engsten Block, der sie enthält, wie ein Router das längste Präfix wählt; {{ui:tables.inBlocks}} sagt, wie viele Blöcke sie enthalten. Eine IPv4-Adresse passt nur zu IPv4-Blöcken: `::ffff:10.0.0.1` ist eine IPv6-Adresse und liegt nicht in 10.0.0.0/8.

### Wie groß darf eine Liste sein? {#faq.limits}

{{ui:fields.block}} nimmt bis {{facts.limits.MAX_FIELD}} Zeichen. Eine Liste von {{ui:tasks.match}} oder {{ui:tasks.summarize}} nimmt bis {{facts.limits.MAX_ENTRIES}} Einträge und {{facts.limits.MAX_LIST_CHARS}} Zeichen; darüber sagt das Tool {{ui:lists.tooMany max=MAX_ENTRIES}} oder {{ui:lists.tooLong max=MAX_LIST_CHARS}} Bis {{facts.limits.LIVE_ENTRIES}} Einträge werden bei jeder Änderung berechnet; eine längere Liste geht an einen Hintergrund-Worker, die Seite bleibt also bedienbar. Eine Aufteilung beliebiger Größe wird seitenweise gezeigt, und bis {{facts.limits.MAX_COPY_ROWS}} Subnetze lassen sich auf einmal kopieren.

### Funktioniert es offline? Wird etwas gesendet? {#faq.sent}

Ja, es funktioniert offline, und nichts wird gesendet: Jede Berechnung läuft im Browser-Tab, und der Code des Tools stellt keine Netzwerkanfrage. {{ui:rows.reverse}} wird nur ausgeschrieben: {{ui:explain.reverseNote}} Mit Pro speichert der Verlauf die Blöcke und Listen, an denen Sie arbeiten, in diesem Browser im Klartext: Ein Master-Passwort verschlüsselt ihn nicht.

## Verwandte Tools {#related}

{{facts.related}}

{{facts.checked}}
