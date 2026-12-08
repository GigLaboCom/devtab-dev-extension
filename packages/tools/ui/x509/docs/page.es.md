---
title: Decodificador de certificados X.509 PEM y DER
description: 'Lee un certificado PEM o DER en una pestaña: sujeto, emisor, validez, clave pública, extensiones y huellas. Nada de lo que pegas sale de tu ordenador.'
draft: true
keywords: [decodificador x509, decodificador de certificados, decodificador pem, comprobador de certificado ssl, visor de crt, huella de certificado]
params:
  keyphrases: [decodificador de certificados, decodificador x509]
---

# Decodificador de certificados X.509 PEM y DER

{{facts.summary}}

{{media.demo}}

La herramienta X.509 Certificate lee un certificado y muestra lo que contiene: el sujeto y el emisor, las fechas entre las
que es válido, la clave pública, cada extensión y las huellas. Varios certificados en un mismo texto, como una cadena, se
leen juntos.

Lee y nada más. No comprueba ninguna firma, no consulta ningún almacén de confianza y no pregunta por la revocación.
Funciona en la pestaña del navegador y no hace ninguna petición de red: las direcciones de un certificado se muestran como
texto, no como enlaces.

Las claves privadas nunca se leen. Un bloque de clave privada pegado con un certificado se omite, y la herramienta te pide
que lo quites del campo; el historial nunca lo guarda.

## Cómo funciona {#how}

Pega un bloque PEM o DER en Base64 en {{ui:panes.input}}, o abre un archivo .pem, .crt, .cer o .der con
{{ui:panes.openFile}} o soltándolo. El texto alrededor de los bloques, como la salida de openssl s_client -showcerts, se
omite. El certificado se lee mientras escribes.

El resumen da el nombre común del sujeto y dice si el certificado es válido, ha caducado o aún no es válido, y por cuánto
tiempo. Debajo vienen el sujeto y el emisor, atributo por atributo y como cadena RFC 4514; las dos fechas en UTC, en hora
local y relativas a ahora; la clave pública con su pin SPKI SHA-256; las extensiones, decodificadas; las huellas SHA-256 y
SHA-1; y la versión, el número de serie y el algoritmo de firma. Cada valor que merece la pena llevarse tiene su propio
botón de copiar, y {{ui:details.copyPem}} devuelve el certificado como PEM.

Con dos o más certificados, unos botones numerados muestran uno a la vez, y una línea dice si el siguiente certificado lo
emitió. Eso lo deciden solo los nombres: la firma no se comprueba.

La herramienta avisa de lo que la RFC 5280 no permite, como un número de serie negativo o una extensión que aparece dos
veces, y de claves y algoritmos de firma débiles.

## Paso a paso {#steps}

### Leer un certificado {#tour.main}

1. Pega un certificado: el resumen dice cuánto tiempo sigue siendo válido. {#step.main.paste}
2. Cada fecha se muestra en UTC, en hora local y desde ahora. {#step.main.validity}
3. Las huellas se calculan en la pestaña, listas para copiar. {#step.main.fingerprint}

### Dos certificados en un texto {#tour.chain}

{{media.shot.expired}}

1. Pega dos certificados: se muestra el primero, y su línea dice que el segundo no lo emitió. {#step.chain.paste}
2. Cambia al segundo: ha caducado, y la herramienta dice cuándo. {#step.chain.second}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Desde la pestaña nueva {#new-tab}

{{facts.newTab}}

## Preguntas y respuestas {#faq}

### ¿Es seguro pegar un certificado aquí? {#faq.safe}

El certificado se queda en la pestaña: la herramienta lo lee y calcula las huellas con el Web Crypto del navegador, su
código no hace ninguna petición de red, y funciona sin conexión. No se conecta a ningún sitio web, y las direcciones que
contiene un certificado (OCSP, emisores de la CA, CRL) se muestran como texto, nunca se descargan. Las claves privadas
nunca se leen: un bloque de clave privada pegado con un certificado se omite sin decodificarse, y la herramienta dice
{{ui:reasons.privateKeyBlock}} Con Pro, el historial guarda los certificados que lees, escritos de nuevo como PEM, en
claro: los certificados son públicos. Nunca guarda una clave privada ni el texto alrededor de los certificados.

### ¿Qué formatos puede leer: PEM, DER, .crt o .cer? {#faq.formats}

Todos. En texto, lee bloques PEM con la etiqueta CERTIFICATE, las más antiguas X509 CERTIFICATE y X.509 CERTIFICATE, y el
TRUSTED CERTIFICATE de OpenSSL ([RFC 7468, sección 5.1](https://www.rfc-editor.org/rfc/rfc7468.html#section-5.1)); el
texto alrededor de los bloques se omite ([sección 5.2](https://www.rfc-editor.org/rfc/rfc7468.html#section-5.2)). También
lee DER en Base64 solo, sin las líneas PEM, y un PEM copiado de JSON con sus saltos de línea escritos como `\n`. Un archivo
se lee como DER cuando su primer byte es 0x30, el comienzo de una SEQUENCE DER, y como texto en caso contrario, sea cual
sea su extensión: .crt y .cer se usan para ambas codificaciones
([RFC 7468, sección 5.3](https://www.rfc-editor.org/rfc/rfc7468.html#section-5.3)).

### ¿Comprueba si un certificado es de confianza? {#faq.trust}

No. {{ui:panes.hint}} Que un certificado sea válido, haya caducado o aún no sea válido lo deciden solo sus fechas. Con dos
o más certificados, la línea bajo cada uno compara su emisor con el sujeto del siguiente, byte a byte; cuando difieren,
dice {{ui:summary.notIssuedBy}} Que los nombres coincidan no prueba la firma. Los certificados conservan el orden en que
los pegaste, así que una cadena en el orden en que la envía TLS, con el certificado del servidor primero y cada siguiente
certificando al anterior ([RFC 8446, sección 4.4.2](https://www.rfc-editor.org/rfc/rfc8446.html#section-4.4.2)), queda
enlazada en todas las líneas salvo la última. {{ui:summary.selfIssued}} significa que el emisor y el sujeto son el mismo
nombre; no se comprueba si el certificado se firmó a sí mismo.

### ¿Cómo veo cuándo caduca un certificado? {#faq.expiry}

Pégalo: el resumen dice si es válido, ha caducado o aún no es válido, y por cuánto tiempo. {{ui:validity.title}} da
{{ui:validity.notBefore}} y {{ui:validity.notAfter}} en UTC (ISO 8601), en hora local y relativas a ahora, y el
{{ui:validity.period}} en días. Ambas fechas pertenecen al periodo
([RFC 5280, sección 4.1.2.5](https://www.rfc-editor.org/rfc/rfc5280.html#section-4.1.2.5)). Un notAfter de
99991231235959Z dice {{ui:validity.noExpiry}} Una hora que no está en la forma de la RFC 5280 se muestra como está
escrita, marcada {{ui:validity.notRfc5280}}.

### ¿Cómo obtengo la huella SHA-256 de un certificado? {#faq.fingerprint}

{{ui:sections.fingerprints}} da {{logic:SHA-256}} y {{logic:SHA-1}} del DER del certificado en hex en mayúsculas con dos
puntos, la forma que imprime `openssl x509 -fingerprint -sha256`; las pruebas de la herramienta las comparan con las de
OpenSSL. Cada una tiene un botón de copiar. Un archivo PEM y el mismo certificado en DER tienen las mismas huellas, porque
se calculan sobre el DER. {{ui:sections.publicKey}} añade el pin SPKI SHA-256: el SHA-256 del DER de la clave pública en
Base64 ([RFC 7469, sección 2.4](https://www.rfc-editor.org/rfc/rfc7469.html#section-2.4)).

### ¿Muestra los nombres alternativos del sujeto? {#faq.san}

Sí. {{ui:sections.extensions}} decodifica {{logic:Subject alternative names}} entrada por entrada: nombres DNS,
direcciones IP, correos, URI y nombres de directorio; un nombre DNS en Punycode (`xn--`) se muestra también en Unicode
([RFC 5280, sección 4.2.1.6](https://www.rfc-editor.org/rfc/rfc5280.html#section-4.2.1.6)). También decodifica
{{logic:Basic constraints}}, {{logic:Key usage}}, {{logic:Extended key usage}}, {{logic:Subject key identifier}},
{{logic:Authority key identifier}}, {{logic:Authority information access}}, {{logic:CRL distribution points}},
{{logic:Certificate policies}}, {{logic:Name constraints}}, {{logic:Issuer alternative names}},
{{logic:Signed certificate timestamps}} y {{logic:TLS feature}}. Una extensión crítica se marca
{{ui:extensions.critical}}. Cualquier otra extensión se muestra en hex, y también una que no se decodifica, con
{{logic:Could not decode this extension.}}

### ¿Qué significan sus mensajes? {#faq.messages}

- {{ui:reasons.noCertificate}} El texto no tiene línea PEM BEGIN y no es DER en Base64.
- {{ui:reasons.csr}}
- {{ui:reasons.derPkcs7}}
- {{ui:reasons.derPkcs12}}
- {{ui:reasons.derPublicKey}} O {{ui:reasons.derCrl}}
- Un mensaje que empieza con un número de byte indica dónde se rompe el DER.
  {{logic:the element is longer than the data left}} viene con la suposición de que el certificado está truncado: la copia
  perdió su final. {{logic:indefinite length is BER, not DER}}: un certificado se codifica en DER
  ([RFC 5280, sección 4.1](https://www.rfc-editor.org/rfc/rfc5280.html#section-4.1)).
- Un bloque que no es Base64 válido se nombra con la línea y la columna del primer carácter incorrecto. También se nombra
  un bloque sin su línea END, o con la línea END de otra etiqueta.
- {{ui:reasons.trustSettings}} Los bytes que sobran tras un certificado también se anotan; el certificado se lee igualmente.

Con varios bloques, cada mensaje empieza con la línea de su bloque.

### ¿Qué significan los avisos? {#faq.warnings}

Señalan lo que la RFC 5280 no permite o lo que es débil; el certificado se muestra igualmente completo.

- {{ui:warnings.negativeSerial}}
- {{ui:warnings.longSerial}}
- {{ui:warnings.algorithmsDiffer}}
- {{ui:warnings.weakSignature}} Se da para {{logic:RSA PKCS#1 v1.5 with MD5}}, {{logic:RSA PKCS#1 v1.5 with SHA-1}},
  {{logic:ECDSA with SHA-1}} y RSASSA-PSS con {{logic:SHA-1}}, que es también lo que significan unos parámetros PSS que no
  nombran ningún hash ([RFC 4055, sección 3.1](https://www.rfc-editor.org/rfc/rfc4055.html#section-3.1)).
- {{ui:warnings.weakRsa}}
- También se avisa de una extensión que aparece dos veces
  ([RFC 5280, sección 4.2](https://www.rfc-editor.org/rfc/rfc5280.html#section-4.2)), una extensión que escribe
  «critical: false», extensiones en un certificado v1 o v2, y un nombre cuyas cadenas rompen su tipo.

### ¿Cuántos certificados puede leer a la vez? {#faq.limits}

Hasta {{facts.limits.MAX_CERTIFICATES}} certificados de una entrada, en el orden dado, y hasta {{facts.limits.MAX_BLOCKS}}
bloques PEM de cualquier clase; pasado uno de los dos, una nota dice que solo se leyeron los primeros. Un texto de más de
{{facts.limits.MAX_INPUT_BYTES}} caracteres no se lee: {{ui:messages.textTooLarge max=MAX_INPUT_BYTES}} Tampoco un archivo
de más de {{facts.limits.MAX_INPUT_BYTES}} bytes: {{ui:messages.fileTooLarge max=MAX_INPUT_BYTES}}

### ¿Qué estándares sigue? {#faq.standards}

[RFC 5280](https://www.rfc-editor.org/rfc/rfc5280.html) (el certificado y sus extensiones; los avisos nombran sus
secciones), [RFC 7468](https://www.rfc-editor.org/rfc/rfc7468.html) (PEM), [RFC 4514](https://www.rfc-editor.org/rfc/rfc4514.html)
(el sujeto y el emisor como cadena), [RFC 7469](https://www.rfc-editor.org/rfc/rfc7469.html#section-2.4) (el pin SPKI),
[RFC 6962](https://www.rfc-editor.org/rfc/rfc6962.html) (marcas de tiempo de certificado firmadas y precertificados) y
[RFC 7633](https://www.rfc-editor.org/rfc/rfc7633.html) (la extensión TLS feature).

### ¿Puede decodificar una CSR? {#faq.csr}

Todavía no. Decodifica certificados; ante una solicitud de certificado (CSR) muestra: {{ui:reasons.csr}}

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
