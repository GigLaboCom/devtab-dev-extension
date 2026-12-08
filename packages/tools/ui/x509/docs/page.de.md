---
title: X.509-Zertifikat-Decoder für PEM und DER
description: 'PEM- oder DER-Zertifikat im Tab lesen: Inhaber, Aussteller, Gültigkeit, öffentlicher Schlüssel, Erweiterungen, Fingerabdrücke. Nichts verlässt den Computer.'
draft: true
keywords: [x509 decoder, zertifikat decoder, pem decoder, ssl zertifikat prüfen, crt anzeigen, zertifikat fingerabdruck]
params:
  keyphrases: [zertifikat decoder, x509 decoder]
---

# X.509-Zertifikat-Decoder für PEM und DER

{{facts.summary}}

{{media.demo}}

Das Tool X.509-Zertifikat liest ein Zertifikat und zeigt, was darin steht: den Inhaber und den Aussteller, den Zeitraum, in dem es gültig ist, den öffentlichen Schlüssel, jede Erweiterung und die Fingerabdrücke. Mehrere Zertifikate in einem Text, etwa eine Kette, werden zusammen gelesen.

Es liest und nicht mehr. Es prüft keine Signatur, befragt keinen Vertrauensspeicher und fragt nicht nach Sperrungen. Es läuft im Browser-Tab und stellt keine Netzwerkanfrage: Die Adressen in einem Zertifikat werden als Text gezeigt, nicht als Links.

Private Schlüssel werden nie gelesen. Ein mit einem Zertifikat eingefügter Block mit einem privaten Schlüssel wird übersprungen, und das Tool bittet Sie, ihn aus dem Feld zu entfernen; der Verlauf speichert ihn nie.

## So funktioniert es {#how}

Fügen Sie einen PEM-Block oder Base64-DER in {{ui:panes.input}} ein oder öffnen Sie eine .pem-, .crt-, .cer- oder .der-Datei mit {{ui:panes.openFile}} oder durch Ablegen. Text um die Blöcke, etwa die Ausgabe von openssl s_client -showcerts, wird übersprungen. Das Zertifikat wird beim Tippen gelesen.

Die Zusammenfassung nennt den Common Name des Inhabers und sagt, ob das Zertifikat gültig, abgelaufen oder noch nicht gültig ist, und wie lange. Darunter folgen der Inhaber und der Aussteller, Attribut für Attribut und als RFC-4514-String; die beiden Daten in UTC, in Ortszeit und relativ zu jetzt; der öffentliche Schlüssel mit seinem SPKI-SHA-256-Pin; die Erweiterungen, dekodiert; die Fingerabdrücke SHA-256 und SHA-1; und die Version, die Seriennummer und der Signaturalgorithmus. Jeder Wert, der sich zu nehmen lohnt, hat eine eigene Kopierschaltfläche, und {{ui:details.copyPem}} gibt das Zertifikat als PEM zurück.

Bei zwei oder mehr Zertifikaten zeigen nummerierte Schaltflächen eines nach dem anderen, und eine Zeile sagt, ob das nächste Zertifikat es ausgestellt hat. Das wird allein an den Namen entschieden: Die Signatur wird nicht geprüft.

Das Tool warnt vor dem, was RFC 5280 nicht erlaubt, etwa einer negativen Seriennummer oder einer Erweiterung, die doppelt vorkommt, sowie vor schwachen Schlüsseln und Signaturalgorithmen.

## Schritt für Schritt {#steps}

### Ein Zertifikat lesen {#tour.main}

1. Zertifikat einfügen: Die Zusammenfassung sagt, wie lange es gültig bleibt. {#step.main.paste}
2. Jedes Datum wird in UTC, in Ortszeit und ab jetzt gezeigt. {#step.main.validity}
3. Die Fingerabdrücke werden im Tab berechnet, bereit zum Kopieren. {#step.main.fingerprint}

### Zwei Zertifikate in einem Text {#tour.chain}

{{media.shot.expired}}

1. Zwei Zertifikate einfügen: Das erste wird gezeigt, und seine Zeile sagt, dass das zweite es nicht ausgestellt hat. {#step.chain.paste}
2. Zum zweiten wechseln: Es ist abgelaufen, und das Tool sagt, wann. {#step.chain.second}

## Grenzen {#limits}

{{facts.limits}}

## Was auf Ihrem Computer bleibt {#privacy}

{{facts.history}}

## Vom neuen Tab aus {#new-tab}

{{facts.newTab}}

## Fragen und Antworten {#faq}

### Ist es sicher, hier ein Zertifikat einzufügen? {#faq.safe}

Das Zertifikat bleibt im Tab: Das Tool liest es und berechnet die Fingerabdrücke mit der Web Crypto des Browsers, sein Code stellt keine Netzwerkanfrage, und es funktioniert offline. Es verbindet sich nicht mit einer Website, und die Adressen, die ein Zertifikat enthält (OCSP, CA-Aussteller, CRLs), werden als Text gezeigt, nie abgerufen. Private Schlüssel werden nie gelesen: Ein mit einem Zertifikat eingefügter Block mit einem privaten Schlüssel wird übersprungen, ohne dekodiert zu werden, und das Tool sagt {{ui:reasons.privateKeyBlock}} Mit Pro speichert der Verlauf die gelesenen Zertifikate, wieder als PEM geschrieben, im Klartext: Zertifikate sind öffentlich. Er speichert nie einen privaten Schlüssel oder den Text um die Zertifikate.

### Welche Formate kann es lesen: PEM, DER, .crt oder .cer? {#faq.formats}

Alle. Als Text liest es PEM-Blöcke mit dem Label CERTIFICATE, dem älteren X509 CERTIFICATE und X.509 CERTIFICATE sowie TRUSTED CERTIFICATE von OpenSSL ([RFC 7468, Abschnitt 5.1](https://www.rfc-editor.org/rfc/rfc7468.html#section-5.1)); Text um die Blöcke wird übersprungen ([Abschnitt 5.2](https://www.rfc-editor.org/rfc/rfc7468.html#section-5.2)). Es liest auch Base64-DER allein, ohne die PEM-Zeilen, und ein aus JSON kopiertes PEM, dessen Zeilenumbrüche als `\n` geschrieben sind. Eine Datei wird als DER gelesen, wenn ihr erstes Byte 0x30 ist, der Anfang einer DER-SEQUENCE, und sonst als Text, unabhängig von ihrer Endung: .crt und .cer werden für beide Kodierungen verwendet ([RFC 7468, Abschnitt 5.3](https://www.rfc-editor.org/rfc/rfc7468.html#section-5.3)).

### Prüft es, ob einem Zertifikat vertraut wird? {#faq.trust}

Nein. {{ui:panes.hint}} Ob ein Zertifikat gültig, abgelaufen oder noch nicht gültig ist, entscheiden allein seine Daten. Bei zwei oder mehr Zertifikaten vergleicht die Zeile unter jedem seinen Aussteller mit dem Inhaber des nächsten, Byte für Byte; weichen sie ab, sagt sie {{ui:summary.notIssuedBy}} Übereinstimmende Namen beweisen die Signatur nicht. Die Zertifikate behalten die Reihenfolge, in der Sie sie eingefügt haben, eine Kette in der Reihenfolge, in der TLS sie sendet, das Zertifikat des Servers zuerst und jedes weitere das vorige beglaubigend ([RFC 8446, Abschnitt 4.4.2](https://www.rfc-editor.org/rfc/rfc8446.html#section-4.4.2)), ist also in jeder Zeile außer der letzten verknüpft. {{ui:summary.selfIssued}} heißt, dass Aussteller und Inhaber derselbe Name sind; ob das Zertifikat sich selbst signiert hat, wird nicht geprüft.

### Wie sehe ich, wann ein Zertifikat abläuft? {#faq.expiry}

Fügen Sie es ein: Die Zusammenfassung sagt, ob es gültig, abgelaufen oder noch nicht gültig ist, und wie lange. {{ui:validity.title}} nennt {{ui:validity.notBefore}} und {{ui:validity.notAfter}} in UTC (ISO 8601), in Ortszeit und relativ zu jetzt und die {{ui:validity.period}} in Tagen. Beide Daten gehören zum Zeitraum ([RFC 5280, Abschnitt 4.1.2.5](https://www.rfc-editor.org/rfc/rfc5280.html#section-4.1.2.5)). Ein notAfter von 99991231235959Z sagt {{ui:validity.noExpiry}} Eine Zeit, die nicht der Form von RFC 5280 entspricht, wird wie geschrieben gezeigt, markiert mit {{ui:validity.notRfc5280}}.

### Wie erhalte ich den SHA-256-Fingerabdruck eines Zertifikats? {#faq.fingerprint}

{{ui:sections.fingerprints}} liefert {{logic:SHA-256}} und {{logic:SHA-1}} des DER des Zertifikats in Hex-Großbuchstaben mit Doppelpunkten, in der Form, die `openssl x509 -fingerprint -sha256` ausgibt; die Tests des Tools vergleichen sie mit denen von OpenSSL. Jeder hat eine Kopierschaltfläche. Eine PEM-Datei und dasselbe Zertifikat als DER haben dieselben Fingerabdrücke, weil sie vom DER genommen werden. {{ui:sections.publicKey}} fügt den SPKI-SHA-256-Pin hinzu: das SHA-256 des DER des öffentlichen Schlüssels in Base64 ([RFC 7469, Abschnitt 2.4](https://www.rfc-editor.org/rfc/rfc7469.html#section-2.4)).

### Zeigt es die Subject Alternative Names? {#faq.san}

Ja. {{ui:sections.extensions}} dekodiert {{logic:Subject alternative names}} Eintrag für Eintrag: DNS-Namen, IP-Adressen, E-Mails, URIs und Verzeichnisnamen; ein DNS-Name in Punycode (`xn--`) wird auch in Unicode gezeigt ([RFC 5280, Abschnitt 4.2.1.6](https://www.rfc-editor.org/rfc/rfc5280.html#section-4.2.1.6)). Es dekodiert außerdem {{logic:Basic constraints}}, {{logic:Key usage}}, {{logic:Extended key usage}}, {{logic:Subject key identifier}}, {{logic:Authority key identifier}}, {{logic:Authority information access}}, {{logic:CRL distribution points}}, {{logic:Certificate policies}}, {{logic:Name constraints}}, {{logic:Issuer alternative names}}, {{logic:Signed certificate timestamps}} und {{logic:TLS feature}}. Eine kritische Erweiterung wird mit {{ui:extensions.critical}} markiert. Jede andere Erweiterung wird in Hex gezeigt, ebenso eine, die sich nicht dekodieren lässt, mit {{logic:Could not decode this extension.}}

### Was bedeuten seine Meldungen? {#faq.messages}

- {{ui:reasons.noCertificate}} Der Text hat keine PEM-BEGIN-Zeile und ist kein Base64-DER.
- {{ui:reasons.csr}}
- {{ui:reasons.derPkcs7}}
- {{ui:reasons.derPkcs12}}
- {{ui:reasons.derPublicKey}} Oder {{ui:reasons.derCrl}}
- Eine Meldung, die mit einer Bytenummer beginnt, nennt die Stelle, an der das DER bricht. {{logic:the element is longer than the data left}} kommt mit der Vermutung, dass das Zertifikat abgeschnitten ist: Die Kopie hat ihr Ende verloren. {{logic:indefinite length is BER, not DER}}: Ein Zertifikat wird in DER kodiert ([RFC 5280, Abschnitt 4.1](https://www.rfc-editor.org/rfc/rfc5280.html#section-4.1)).
- Ein Block, der kein gültiges Base64 ist, wird mit Zeile und Spalte des ersten falschen Zeichens genannt. Ein Block ohne END-Zeile oder mit der END-Zeile eines anderen Labels wird ebenfalls genannt.
- {{ui:reasons.trustSettings}} Auch Bytes nach einem Zertifikat werden vermerkt; das Zertifikat wird trotzdem gelesen.

Bei mehreren Blöcken beginnt jede Meldung mit der Zeile ihres Blocks.

### Was bedeuten die Warnungen? {#faq.warnings}

Sie weisen auf das hin, was RFC 5280 nicht erlaubt oder was schwach ist; das Zertifikat wird trotzdem vollständig gezeigt.

- {{ui:warnings.negativeSerial}}
- {{ui:warnings.longSerial}}
- {{ui:warnings.algorithmsDiffer}}
- {{ui:warnings.weakSignature}} Sie wird gegeben für {{logic:RSA PKCS#1 v1.5 with MD5}}, {{logic:RSA PKCS#1 v1.5 with SHA-1}}, {{logic:ECDSA with SHA-1}} und RSASSA-PSS mit {{logic:SHA-1}}, was auch PSS-Parameter bedeuten, die keinen Hash nennen ([RFC 4055, Abschnitt 3.1](https://www.rfc-editor.org/rfc/rfc4055.html#section-3.1)).
- {{ui:warnings.weakRsa}}
- Eine Erweiterung, die doppelt vorkommt ([RFC 5280, Abschnitt 4.2](https://www.rfc-editor.org/rfc/rfc5280.html#section-4.2)), eine Erweiterung, die „critical: false“ ausschreibt, Erweiterungen in einem v1- oder v2-Zertifikat und ein Name, dessen Strings ihren Typ verletzen, werden ebenfalls gewarnt.

### Wie viele Zertifikate kann es auf einmal lesen? {#faq.limits}

Bis zu {{facts.limits.MAX_CERTIFICATES}} Zertifikate aus einer Eingabe, in der angegebenen Reihenfolge, und bis zu {{facts.limits.MAX_BLOCKS}} PEM-Blöcke beliebiger Art; darüber sagt ein Hinweis, dass nur die ersten gelesen wurden. Ein Text mit mehr als {{facts.limits.MAX_INPUT_BYTES}} Zeichen wird nicht gelesen: {{ui:messages.textTooLarge max=MAX_INPUT_BYTES}} Ebenso wenig eine Datei mit mehr als {{facts.limits.MAX_INPUT_BYTES}} Byte: {{ui:messages.fileTooLarge max=MAX_INPUT_BYTES}}

### Welchen Standards folgt es? {#faq.standards}

[RFC 5280](https://www.rfc-editor.org/rfc/rfc5280.html) (das Zertifikat und seine Erweiterungen; die Warnungen nennen seine Abschnitte), [RFC 7468](https://www.rfc-editor.org/rfc/rfc7468.html) (PEM), [RFC 4514](https://www.rfc-editor.org/rfc/rfc4514.html) (Inhaber und Aussteller als String), [RFC 7469](https://www.rfc-editor.org/rfc/rfc7469.html#section-2.4) (der SPKI-Pin), [RFC 6962](https://www.rfc-editor.org/rfc/rfc6962.html) (Signed Certificate Timestamps und Precertificates) und [RFC 7633](https://www.rfc-editor.org/rfc/rfc7633.html) (die TLS-Feature-Erweiterung).

### Kann es eine CSR dekodieren? {#faq.csr}

Noch nicht. Er dekodiert Zertifikate; bei einer Zertifikatsanfrage (CSR) erscheint: {{ui:reasons.csr}}

## Verwandte Tools {#related}

{{facts.related}}

{{facts.checked}}
