---
title: Descomprimir gzip, zlib, zstd y brotli
description: 'Descomprime gzip, zlib, deflate, zstd o brotli desde Base64, hex o un archivo, y comprime texto para pruebas. Todo ocurre en la pestaña: no se sube nada.'
draft: true
keywords: [descomprimir gzip, gunzip, descomprimir gzip base64, zlib inflate, descomprimir zstd, decodificar brotli, comprimir gzip]
params:
  keyphrases: [descomprimir gzip, descomprimir gzip base64]
---

# Descomprimir gzip, zlib, zstd y brotli sin conexión

{{facts.summary}}

{{media.demo}}

La herramienta abre valores comprimidos que aparecen en un registro, una cookie, una cola de mensajes o el cuerpo de una
respuesta (`H4sI…`, `eJz…`, `KLUv/…`) y muestra lo que contienen, con los tamaños antes y después. También funciona al
revés y prepara un valor así para una prueba.

Funciona en la pestaña del navegador, sin conexión. Ni la entrada ni el resultado se envían a ningún sitio.

## Cómo funciona {#how}

En el modo {{ui:options.decompress}}, pega Base64 o hex en {{ui:panes.input}}, o dale un archivo: elige
{{ui:inputs.file}} y suelta uno, o pega un archivo en cualquier parte de la página. Con el formato en {{ui:formats.auto}},
gzip, zlib y zstd se reconocen por sus primeros bytes. Deflate sin formato y brotli no tienen firma: elígelos en
{{ui:options.format}}.

El resultado se muestra como texto cuando sus bytes son texto UTF-8; si no, en hex. {{ui:options.view}} cambia entre
ambos. La línea bajo los paneles da el formato, los tamaños y la proporción, y en gzip siguen los campos de su
cabecera. Cuando el resultado son a su vez datos comprimidos, {{ui:buttons.decompressAgain}} los abre del mismo modo.

Un resultado demasiado grande para mostrarse se ve en vista previa, y {{ui:buttons.save}} lo escribe en un archivo a
medida que se genera. El trabajo se hace en workers en segundo plano, así que la página sigue respondiendo. La
herramienta se detiene en {{facts.limits.MAX_OUTPUT}} bytes de salida, de modo que una bomba de descompresión no pueda
llenar la memoria.

En el modo {{ui:options.compress}}, texto, hex, Base64 o un archivo se convierte en gzip, zlib, deflate sin formato,
zstd o brotli, que se muestra en Base64 o hex. La misma entrada siempre da los mismos bytes: la cabecera gzip no lleva
nombre ni hora salvo que los pidas.

## Paso a paso {#steps}

### Descomprimir un valor gzip {#tour.main}

1. Pega Base64. gzip se reconoce por sus primeros bytes y se muestra el texto de dentro. {#step.main.paste}
2. La cabecera gzip: aquí sin nombre de archivo ni hora, escrita en Unix. {#step.main.header}
3. {{kit:copy.copy}} pone el texto en el portapapeles. {#step.main.copy}

### Brotli no tiene firma {#tour.brotli}

{{media.shot.not-recognised}}

1. brotli no tiene firma, así que el formato no se reconoce. {#step.brotli.paste}
2. Elige brotli en {{ui:options.format}}: aparece el texto. {#step.brotli.choose}

### Comprimir texto {#tour.compress}

1. Cambia a {{ui:options.compress}}. {#step.compress.direction}
2. Escribe texto: los datos gzip salen en Base64, con sus tamaños. {#step.compress.text}

## Ajustes {#settings}

{{facts.settings}}

- En qué dirección trabaja la herramienta. Cada dirección conserva su propia entrada. {#setting.direction}
- {{ui:options.decompress}}: el formato de los datos. {{ui:formats.auto}} lee los primeros bytes. {#setting.dFormat}
- {{ui:options.compress}}: el formato que se escribe. {#setting.cFormat}
- Solo zstd: un nivel más alto da datos más pequeños y tarda más. {#setting.zstdLevel}
- Solo brotli: una calidad más alta da datos más pequeños y tarda más. {#setting.brotliQuality}
- Solo gzip de un archivo: escribe en la cabecera el nombre y la fecha de modificación del archivo, como hace gzip por
  defecto. {#setting.keepName}
- {{ui:options.decompress}}: cómo está escrita la entrada, o un archivo. {#setting.dInput}
- {{ui:options.compress}}: cómo está escrita la entrada, o un archivo. {#setting.cInput}
- {{ui:options.decompress}}: cómo se muestra el resultado. Texto cuando sus bytes son texto UTF-8; si no, hex, salvo que
  elijas otra cosa. {#setting.view}
- {{ui:options.compress}}: cómo se escriben los bytes comprimidos. {#setting.encoding}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Desde la pestaña nueva {#new-tab}

{{facts.newTab}}

## Preguntas y respuestas {#faq}

### ¿Por qué dice que no reconoce el formato? {#faq.unrecognised}

{{ui:formats.auto}} solo mira los primeros bytes: gzip empieza por `1f 8b`
([RFC 1952, sección 2](https://www.rfc-editor.org/rfc/rfc1952.html#section-2)), zlib por una cabecera de dos bytes cuya
comprobación se cumple ([RFC 1950, sección 2](https://www.rfc-editor.org/rfc/rfc1950.html#section-2)), zstd por
`28 b5 2f fd` ([RFC 8878, sección 3.1.1](https://www.rfc-editor.org/rfc/rfc8878.html#section-3.1.1)). Deflate sin
formato y brotli no empiezan por bytes así, de modo que la herramienta dice {{ui:errors.notRecognised}} Elige el formato
en {{ui:options.format}}. Si la entrada está escrita de la otra manera, la herramienta dice {{ui:hints.base64}} o
{{ui:hints.hex}}

### ¿Qué significan H4sI, eJz y KLUv/ al principio? {#faq.prefixes}

Son los primeros bytes de un formato escrito en Base64. El `1f 8b 08` de gzip se convierte en `H4sI`, la cabecera
habitual de zlib `78 9c` en `eJ`, como en `eJz…`, y el `28 b5 2f fd` de zstd en `KLUv/`. Pega un valor así con
{{ui:options.inputEncoding}} en Base64 y {{ui:formats.auto}} encuentra el formato.

### ¿Qué diferencia hay entre gzip, zlib y deflate sin formato? {#faq.wrappers}

Los tres contienen los mismos datos deflate ([RFC 1951](https://www.rfc-editor.org/rfc/rfc1951.html)). Deflate sin
formato es solo esos datos. zlib añade una cabecera de dos bytes y una suma de comprobación Adler-32 al final
([RFC 1950](https://www.rfc-editor.org/rfc/rfc1950.html#section-2)). gzip añade una cabecera más larga, que puede llevar
un nombre de archivo y una hora, y al final un CRC-32 y la longitud
([RFC 1952](https://www.rfc-editor.org/rfc/rfc1952.html#section-2)); la herramienta muestra los campos de la cabecera
bajo el resultado. La codificación HTTP llamada `deflate` es zlib, no deflate sin formato
([RFC 9110, sección 8.4.1.2](https://www.rfc-editor.org/rfc/rfc9110.html#section-8.4.1.2)).

### ¿Qué significan los mensajes de error? {#faq.messages}

- {{ui:errors.truncated}} zstd y brotli lo dicen con sus propias palabras: {{ui:errors.zstdTruncated}}
  {{ui:errors.brotliTruncated}}
- {{ui:errors.gzipCrc}} {{ui:errors.gzipLength}} {{ui:errors.zlibAdler}} {{ui:errors.zstdChecksum}} La suma de
  comprobación del final es la verificación del propio formato de que los datos llegaron enteros.
- {{ui:errors.invalidDeflate}}
- {{ui:errors.notGzip}} {{ui:errors.notZstd}} El formato se eligió a mano y los datos empiezan de otra manera.
- Un flujo zlib puede necesitar un diccionario predefinido que no forma parte de los datos; la herramienta nombra su id
  y no puede continuar.
- Un error en el Base64 o el hex nombra la línea y la columna del primer carácter incorrecto.

### ¿Por qué se detuvo la descompresión? {#faq.bomb}

Unos pocos datos comprimidos pueden expandirse hasta un resultado enorme. La herramienta se detiene en
{{facts.limits.MAX_OUTPUT}} bytes de salida y dice cuánta entrada dio tanta salida, y con qué proporción, para que una
página nunca llene la memoria. Por la misma razón rechaza un marco zstd que pide una ventana grande:
{{ui:errors.zstdWindow}}

### ¿Por qué el resultado se muestra en hex y no como texto? {#faq.hex}

El resultado se muestra como texto solo cuando sus bytes son UTF-8 válido; si no, es hex, y una nota dice desde qué byte
deja de ser texto, o dónde hay un byte NUL. {{ui:options.view}} lo muestra como texto, hex o Base64 de todos modos.
Cuando el resultado son a su vez datos comprimidos, una nota lo dice y {{ui:buttons.decompressAgain}} los abre.

### ¿Puedo elegir el nivel de compresión? {#faq.level}

En zstd, elige su {{ui:options.level}}, {{facts.defaults.zstdLevel}} por defecto; en brotli, su
{{ui:options.quality}}, {{facts.defaults.brotliQuality}} por defecto. gzip, zlib y deflate sin formato los genera el
[CompressionStream](https://developer.mozilla.org/en-US/docs/Web/API/CompressionStream/CompressionStream) del navegador,
que no admite nivel. La misma entrada siempre da los mismos bytes: la cabecera gzip no lleva nombre ni hora salvo que
{{ui:options.keepName}} esté activado.

### ¿Qué tamaño de entrada admite? {#faq.limits}

En el campo de texto, hasta {{facts.limits.MAX_TEXT_INPUT}} caracteres; por encima, la herramienta dice
{{ui:errors.textTooLarge max=MAX_TEXT_INPUT}} Un archivo no tiene ese límite: se lee por partes. La salida se detiene en
{{facts.limits.MAX_OUTPUT}} bytes. La compresión brotli es la excepción: {{ui:errors.brotliTooLarge}} Hasta
{{facts.limits.LIVE_INPUT}} caracteres el resultado sigue cada cambio; una entrada mayor se procesa cuando dejas de
escribir.

### ¿Se sube mi información a algún sitio? {#faq.sent}

No. La herramienta descomprime y comprime en la pestaña del navegador, en workers en segundo plano; el código de zstd y
brotli forma parte de la herramienta y no hace ninguna petición de red, así que también funciona sin conexión. Con Pro,
el historial guarda en este navegador lo que descomprimiste o comprimiste, el formato, las opciones y los tamaños, en
claro: una contraseña maestra no los cifra. Una entrada de más de {{facts.limits.MAX_KEPT_INPUT}} bytes, el nombre de un
archivo y el resultado nunca se guardan.

### ¿Qué estándares sigue? {#faq.standards}

[RFC 1951](https://www.rfc-editor.org/rfc/rfc1951.html) (deflate), [RFC 1950](https://www.rfc-editor.org/rfc/rfc1950.html)
(zlib), [RFC 1952](https://www.rfc-editor.org/rfc/rfc1952.html) (gzip), [RFC 8878](https://www.rfc-editor.org/rfc/rfc8878.html)
(zstd) y [RFC 7932](https://www.rfc-editor.org/rfc/rfc7932.html) (brotli). Varios miembros gzip se descomprimen uno tras
otro, y los bytes posteriores al final de los datos se ignoran con una nota.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
