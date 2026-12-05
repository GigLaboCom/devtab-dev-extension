---
title: Conversor de hex a texto y de texto a hex
description: 'Convierte texto en bytes hex y hex en texto, en UTF-8, UTF-16 o ISO-8859-1. Formatos con espacios, array de C o volcado, recuento de bytes; no se envía nada.'
draft: true
keywords: [hex a texto, texto a hex, hex a ascii, ascii a hex, decodificador hex, utf-8 a hex, hexdump]
params:
  keyphrases: [hex a texto, texto a hex]
---

# Conversor de hex a texto y de texto a hex

{{facts.summary}}

{{media.demo}}

La herramienta Hex y texto muestra en hex los bytes de un texto y lee hex como texto. Cuenta los bytes, indica dónde
los bytes no son válidos en la codificación elegida y muestra los caracteres de control como símbolos.

Funciona en la pestaña del navegador, sin conexión: nada de lo que pegas se envía a ningún sitio.

## Cómo funciona {#how}

En el modo {{ui:options.toHex}}, el texto se convierte en bytes en la {{ui:options.encoding}} elegida y se escribe en
hex con el {{ui:options.format}} elegido. El texto se toma tal cual, sin recortar; un salto de línea es el byte `0a`.

En el modo {{ui:options.toText}}, la herramienta lee hex en muchas formas: `48656c6c6f`, `48 65 6c`, `0x48, 0x65`,
`\x48\x65`, un array de C con sus llaves. Los espacios, las comas y los saltos de línea separan bytes. Un error nombra
la línea y la columna. Los bytes que no son válidos en la codificación se muestran como U+FFFD, y una nota nombra el
primero.

{{ui:options.swap}} pasa el resultado a la entrada e invierte la dirección. El resultado sigue cada edición hasta
{{facts.limits.LIVE_INPUT}} caracteres; una entrada mayor se convierte tras una breve pausa.

## Paso a paso {#steps}

### De texto a hex y de vuelta {#tour.main}

1. Escribe un texto: sus bytes aparecen en hex, con su recuento. {#step.main.text}
2. {{ui:options.format}} da los bytes con espacios, con dos puntos, array de C o volcado. {#step.main.format}
3. {{ui:options.swap}} lee el hex de nuevo como texto. {#step.main.swap}
4. Copia el resultado. {#step.main.copy}

### Bytes de otra codificación {#tour.encoding}

{{media.shot.not-utf8}}

1. {{ui:options.toText}} lee bytes escritos en hex. {#step.encoding.direction}
2. Un byte que no es UTF-8 se ve como U+FFFD, y una nota indica dónde. {#step.encoding.bytes}
3. En ISO-8859-1 cada byte es un carácter. {#step.encoding.latin1}

## Ajustes {#settings}

{{facts.settings}}

- Si la herramienta convierte texto en hex o hex en texto. {{ui:options.swap}} también lo cambia. {#setting.mode}
- Cómo se convierte el texto en bytes y viceversa. Una misma codificación sirve para ambas direcciones. {#setting.encoding}
- Cómo escribe {{ui:options.toHex}} los bytes: juntos, con espacios, con dos puntos o comas, como array de C, como
  escapes `\x` o como un volcado con desplazamientos y texto. {#setting.format}
- Escribe los dígitos hex en mayúsculas. {#setting.uppercase}
- Parte el hex en líneas de tantos bytes. No lo usa {{ui:formats.dump}}, que siempre tiene 16. {#setting.bytesPerLine}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Desde la pestaña nueva {#new-tab}

{{facts.newTab}}

## Preguntas y respuestas {#faq}

### ¿Por qué el texto muestra � en lugar de algunos caracteres? {#faq.replacement}

Los bytes no son un texto válido en la {{ui:options.encoding}} elegida. Cada secuencia no válida se muestra como
U+FFFD, el carácter de reemplazo, y una nota nombra el byte donde empieza el problema. En UTF-8 puede ser un texto
escrito en otra codificación, como `e9` para é en ISO-8859-1, o un carácter cortado por la mitad
([RFC 3629, sección 3](https://www.rfc-editor.org/rfc/rfc3629.html#section-3)). En UTF-16 es un sustituto sin pareja o
un último byte impar ([RFC 2781, sección 2](https://www.rfc-editor.org/rfc/rfc2781.html#section-2)). Elige ISO-8859-1
para ver cada byte como un carácter.

### ¿Qué formas de hex puede leer? {#faq.input}

Dígitos juntos (`48656c6c6f`) o en grupos, con `0x` antes de cada byte o de toda una tira, escapes `\x` y un array de C
con sus llaves. Los espacios, los saltos de línea, las comas, los dos puntos, los puntos y coma, los guiones y los
corchetes separan bytes, y las formas se pueden mezclar; se leen tanto mayúsculas como minúsculas. La salida de `xxd` o
`hexdump -C` no: {{ui:errors.dump}}

### ¿Qué significan los mensajes de error? {#faq.errors}

Cada error nombra la línea y la columna.

- Un carácter no es un dígito hex: una errata o una letra después de `f`. Un carácter que nadie ve se nombra por su
  punto de código, como U+200B.
- Un número impar de dígitos hex: a un grupo le falta medio byte, y el error cita el grupo.
- {{ui:errors.prefixEmpty}}, {{ui:errors.escapeEmpty}}: un prefijo sin nada detrás.
- En {{ui:options.toHex}}, un carácter no está en ISO-8859-1: esa codificación solo tiene los primeros 256 puntos de
  código. Elige UTF-8 o UTF-16 para él.

### ¿Qué diferencia hay entre hex y texto? {#faq.bytes}

El texto son caracteres; un archivo o un mensaje contiene bytes, y el hex escribe cada byte con dos dígitos de `00` a
`ff`. Una codificación pasa de uno a otro. Un carácter ASCII ([RFC 20](https://www.rfc-editor.org/rfc/rfc20.html)) es un
byte en UTF-8 y en ISO-8859-1: `H` es `48`. Los demás caracteres ocupan de dos a cuatro bytes en UTF-8, así que `é€😀`
son 9 bytes. En UTF-16 cada carácter ocupa dos o cuatro. La herramienta cuenta los bytes bajo el hex.

### ¿Qué codificación debo elegir? {#faq.encodings}

Aquella en la que se escribieron los bytes. UTF-8 ([RFC 3629](https://www.rfc-editor.org/rfc/rfc3629.html)) es la
predeterminada. UTF-16 LE y BE ([RFC 2781](https://www.rfc-editor.org/rfc/rfc2781.html)) se diferencian en el orden de
los dos bytes de cada unidad de código; {{ui:options.toHex}} los escribe sin marca de orden de bytes. ISO-8859-1 hace
de cada byte un carácter, byte por punto de código; no es windows-1252, que es lo que los navegadores entienden con la
etiqueta `latin1` ([MDN: encodings](https://developer.mozilla.org/en-US/docs/Web/API/Encoding_API/Encodings)).
{{ui:options.toText}} conserva una marca de orden de bytes al principio y dice {{ui:notes.bom}}

### ¿Por qué algunos caracteres se ven como símbolos? {#faq.controls}

Son caracteres de control, como NUL, un retorno de carro o DEL, que no tienen forma propia. El resultado los muestra
como símbolos como ␀ y ␍, y una nota dice cuántos; los tabuladores y los saltos de línea se quedan como están. Los
caracteres de control C1 (U+0080 a U+009F) no tienen símbolos y siguen invisibles. {{kit:copy.copy}} y
{{ui:options.swap}} toman los caracteres reales, no los símbolos.

### ¿Puede convertir un número hex a decimal? {#faq.number}

No: lee el hex como bytes de texto. {{tool:number-base}} convierte un número entre hex, decimal y otras bases.

### ¿Qué tamaño de entrada admite? {#faq.limits}

{{ui:options.toHex}} admite hasta {{facts.limits.MAX_TEXT_INPUT}} caracteres; con más, la herramienta dice
{{ui:errors.textTooLarge max=MAX_TEXT_INPUT}} {{ui:options.toText}} admite hasta {{facts.limits.MAX_HEX_INPUT}}
caracteres; con más: {{ui:errors.hexTooLarge max=MAX_HEX_INPUT}} El resultado sigue cada edición hasta
{{facts.limits.LIVE_INPUT}} caracteres, y una entrada mayor se convierte {{facts.limits.SETTLE_MS}} ms después de la
última edición.

### ¿Lo que pego se envía a algún sitio? {#faq.sent}

No. La herramienta convierte en la pestaña del navegador y su código no hace ninguna petición de red, así que funciona
también sin conexión. Con Pro, el historial guarda en este navegador el texto o el hex que escribiste, con las
opciones y el resultado. Se guardan en claro: una contraseña maestra no los cifra. Una entrada que supera los límites
no se guarda.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
