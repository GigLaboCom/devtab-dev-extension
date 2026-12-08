---
title: Codificar y decodificar Base64, URL-safe
description: 'Codificar Base64 y decodificar Base64 con el alfabeto estándar o URL-safe, con o sin relleno. Todo ocurre en la pestaña: no se envía nada.'
draft: true
keywords: [codificar base64, decodificar base64, codificar base64, decodificar base64, base64url, base64 url-safe, conversor base64, decodificar base64 a texto]
params:
  keyphrases: [codificar base64, decodificar base64]
---

# Codificar y decodificar Base64, también URL-safe

{{facts.summary}}

{{media.demo}}

La herramienta Base64 convierte texto en Base64 y Base64 de vuelta en texto. El texto se toma como UTF-8, así que
cualquier idioma y cualquier emoji vuelven igual.

Funciona en la pestaña del navegador, sin conexión: ni el texto ni el Base64 se envían a ningún sitio.

## Cómo funciona {#how}

En el modo {{ui:options.encode}}, escribe o pega texto en {{ui:panes.input}}; el Base64 aparece en {{ui:panes.result}}
mientras escribes. Elige el {{ui:options.alphabet}}, si añadir {{ui:options.padding}} y una {{ui:options.lineLength}}
si el Base64 debe partirse en líneas.

En el modo {{ui:options.decode}} no hay nada que elegir: la herramienta acepta ambos alfabetos, con o sin relleno, y
omite los espacios y los saltos de línea, así que un bloque copiado de un archivo PEM se decodifica entero. Un error
indica la línea y la columna del primer carácter incorrecto, y el resultado queda vacío. Los bytes que no son texto
UTF-8 se muestran en hex, y una nota lo avisa.

{{ui:options.swap}} pasa el resultado a la entrada y cambia al otro modo. Una entrada de hasta
{{facts.limits.LIVE_INPUT}} caracteres se procesa mientras escribes; una mayor, un momento después de que pares. La
herramienta acepta hasta {{facts.limits.MAX_INPUT}} caracteres.

## Paso a paso {#steps}

### Codificar, hacerlo URL-safe, decodificar de vuelta {#tour.main}

1. Pega texto: se codifica al instante. {#step.main.paste}
2. {{ui:options.urlSafe}} escribe `-` y `_` en lugar de `+` y `/`, y desactiva {{ui:options.padding}}.
   {#step.main.alphabet}
3. {{ui:options.swap}} decodifica el resultado: vuelve el mismo texto. {#step.main.swap}

### Decodificar, y un carácter incorrecto {#tour.decode}

{{media.shot.error}}

1. En el modo {{ui:options.decode}}, pega Base64: aparece el texto. {#step.decode.paste}
2. Un `=` donde no corresponde relleno: el error indica la línea y la columna. {#step.decode.padding}

## Ajustes {#settings}

{{facts.settings}}

- {{ui:options.encode}} convierte texto en Base64, {{ui:options.decode}} convierte Base64 de vuelta en texto. {#setting.mode}
- {{ui:options.standard}} usa `+` y `/`. {{ui:options.urlSafe}} usa `-` y `_`, que pueden ir en una dirección web o en
  un nombre de archivo sin escapar. Al cambiarlo, {{ui:options.padding}} también se ajusta como suele ir en ese
  alfabeto. {#setting.alphabet}
- Añade `=` al final para que la longitud sea múltiplo de cuatro. {#setting.padding}
- Parte el Base64 en líneas de 64 caracteres (como en los archivos PEM) o de 76 (como en el correo), o lo deja en una
  sola línea. {#setting.lineLength}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Desde la nueva pestaña {#new-tab}

{{facts.newTab}}

## Preguntas y respuestas {#faq}

### ¿Es Base64 un cifrado? {#faq.encryption}

No. Base64 escribe bytes con 64 caracteres imprimibles, y cualquiera puede revertirlo sin clave: pega
`YWRtaW46c2VjcmV0` en el modo {{ui:options.decode}} y aparece `admin:secret`. El estándar lo dice: Base64 oculta a la
vista información fácilmente reconocible, como las contraseñas, pero no da confidencialidad
([RFC 4648, sección 12](https://www.rfc-editor.org/rfc/rfc4648.html#section-12)).

### ¿Se envía a algún sitio el texto que pego? {#faq.sent}

No. La herramienta codifica y decodifica en la pestaña del navegador, y su código no hace ninguna petición de red, así
que funciona también sin conexión. Con Pro, el historial guarda en este navegador el texto o el Base64, las opciones y
el resultado, en claro: una contraseña maestra no los cifra. Una entrada mayor de lo que acepta la herramienta no se
guarda.

### ¿Qué diferencia hay entre {{ui:options.standard}} y {{ui:options.urlSafe}}? {#faq.alphabets}

Solo dos caracteres. {{ui:options.standard}} usa `+` y `/`
([RFC 4648, sección 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)); {{ui:options.urlSafe}}, también llamado
base64url, usa `-` y `_`, que pueden ir en una dirección web o en un nombre de archivo sin escapar
([RFC 4648, sección 5](https://www.rfc-editor.org/rfc/rfc4648.html#section-5)). Las partes de un JSON Web Token son base64url
([RFC 7515, sección 2](https://www.rfc-editor.org/rfc/rfc7515.html#section-2)). Elegir un
alfabeto también ajusta {{ui:options.padding}}: activado para {{ui:options.standard}}, desactivado para {{ui:options.urlSafe}}. En
el modo {{ui:options.decode}} la herramienta acepta ambos alfabetos, incluso mezclados en una misma entrada.

### ¿Qué es el = del final y puedo omitirlo? {#faq.padding}

Base64 convierte cada 3 bytes en 4 caracteres. Cuando el último grupo tiene solo 1 o 2 bytes, termina con `==` o `=`
para que la longitud sea múltiplo de cuatro ([RFC 4648, sección 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)). El relleno puede
omitirse cuando la longitud se conoce de otra manera, como suele hacer base64url en las direcciones
([RFC 4648, secciones 3.2 y 5](https://www.rfc-editor.org/rfc/rfc4648.html#section-3.2)). {{ui:options.padding}} lo decide
al codificar; al decodificar se acepta Base64 con o sin él.

### ¿Qué significan los mensajes de error? {#faq.messages}

Un error indica la línea y la columna del primer carácter incorrecto, y el resultado queda vacío.

- {{ui:errors.misplacedPadding}}: hay un `=` antes del final, o la longitud con él no es múltiplo de cuatro. Si escribes
  `=` después de `YWRtaW46c2VjcmV0`, sale en la línea 1, columna 17.
- {{ui:errors.oneTooMany}}: sobra un carácter después de los grupos de cuatro. Un carácter guarda 6 bits, menos que
  un byte ([RFC 4648, sección 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)), así que se perdió o se añadió un carácter.
- Un carácter no válido, entre comillas: no está en ninguno de los dos alfabetos, y entonces Base64 debe rechazarse
  ([RFC 4648, sección 3.3](https://www.rfc-editor.org/rfc/rfc4648.html#section-3.3)). Los espacios, las tabulaciones y los
  saltos de línea se omiten; un carácter que no se ve, como un espacio de no separación, se nombra por su punto de
  código (`U+00A0`).
- {{ui:errors.dataUrl}} La entrada empieza con `data:`; {{tool:base64-image}} muestra la imagen que contiene.

### ¿Por qué el resultado se muestra en hex? {#faq.hex}

Los bytes decodificados no son texto UTF-8: una imagen, un archivo comprimido, una clave o una secuencia UTF-8 rota.
La herramienta los muestra en hex, y una nota lo avisa y cuenta los bytes. {{tool:base64-file}} guarda esos bytes como
archivo. Cuando el texto empieza con una marca de orden de bytes, esta se queda en el texto y la herramienta dice
{{ui:messages.bom}}

### ¿Funciona con emoji y con texto en cualquier idioma? {#faq.unicode}

Sí. El texto se toma como UTF-8 en ambos sentidos, así que cualquier idioma y cualquier emoji vuelven igual tras ir y
volver. Un sustituto suelto, la mitad de un carácter que UTF-8 no puede escribir, se codifica como U+FFFD, el carácter
de reemplazo.

### ¿Por qué partir Base64 en líneas de 64 o 76 caracteres? {#faq.lines}

Algunos formatos lo piden: los archivos PEM usan líneas de 64 caracteres y el correo MIME, de 76. En otros sitios Base64
no debería llevar saltos de línea ([RFC 4648, sección 3.1](https://www.rfc-editor.org/rfc/rfc4648.html#section-3.1)), así que
{{ui:options.lineLength}} es {{facts.defaults.lineLength}} de forma predeterminada. Al decodificar se omiten los saltos
de línea, así que un bloque copiado de un archivo PEM se decodifica entero.

### ¿Qué longitud de texto acepta? {#faq.limits}

Hasta {{facts.limits.MAX_INPUT}} caracteres; por encima, la herramienta dice {{ui:messages.tooLarge max=MAX_INPUT}} Hasta
{{facts.limits.LIVE_INPUT}} caracteres se procesan mientras escribes, y una entrada mayor, un momento después de que pares.

### ¿Qué estándar sigue? {#faq.standard}

[RFC 4648](https://www.rfc-editor.org/rfc/rfc4648.html): Base64 en la sección 4, base64url en la sección 5, el relleno
en la sección 3.2. Las pruebas de la herramienta comprueban los vectores de prueba del estándar
([sección 10](https://www.rfc-editor.org/rfc/rfc4648.html#section-10)) en ambos sentidos y con ambos alfabetos.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
