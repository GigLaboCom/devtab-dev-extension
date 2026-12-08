---
title: Convertir hexadecimal a decimal y binario
description: 'Convertir hexadecimal a decimal, binario, octal y cualquier base hasta 36, con complemento a dos y bytes. Exacto de cualquier longitud, sin conexión.'
draft: true
keywords: [convertir hexadecimal a decimal, conversor de bases numéricas, conversor binario, hex a decimal, decimal a binario, calculadora de complemento a dos, conversor de base]
params:
  keyphrases: [conversor de bases numéricas, hex a decimal]
---

# Convertir hexadecimal a decimal, binario y octal

{{facts.summary}}

{{media.demo}}

La herramienta Number Bases muestra un número entero en binario, octal, decimal, hexadecimal y una base más a tu
elección, hasta 36. Lee los números negativos con signo menos o en complemento a dos, y muestra los bytes del número.

Los números son exactos de cualquier longitud: un número de 30 dígitos no se redondea. Todo ocurre en la pestaña del
navegador, sin conexión.

## Cómo funciona {#how}

Escribe o pega un número en cualquier campo: {{ui:fields.binary}}, {{ui:fields.octal}}, {{ui:fields.decimal}},
{{ui:fields.hexadecimal}} o {{ui:fields.base}}. Ese campo conserva tu texto tal como lo escribiste; los otros cuatro
muestran el número en su base. La base del último campo es el número junto a su nombre, de {{facts.limits.MIN_RADIX}} a
{{facts.limits.MAX_RADIX}}.

Un prefijo como `0x`, `0o` o `0b` se entiende en su propio campo. Los espacios, `_` y `'` entre dígitos se omiten, y
también las comas entre millares en {{ui:fields.decimal}}. Cuando un carácter no corresponde, el mensaje bajo el campo
nombra su columna y dice por qué.

Bajo los campos, {{ui:details.label}} muestra la longitud en bits y bytes y los bytes en ambos órdenes. Con
{{ui:options.twos}} muestra además el número leído como {{ui:details.signed}} y como {{ui:details.unsigned}}. Cada campo
y cada fila tiene su propio botón de copiar.

## Paso a paso {#steps}

### Convertir un número, y uno negativo en complemento a dos {#tour.main}

1. Pega un número hex: se muestra en todas las bases. {#step.main.hex}
2. Elige {{ui:options.twos}} para números negativos. {#step.main.twos}
3. Un número negativo pasa a su patrón de 32 bits. {#step.main.decimal}
4. Cada campo tiene su propio botón de copiar. {#step.main.copy}

### Comas y grupos de dígitos {#tour.grouping}

1. Se aceptan comas entre grupos de tres dígitos. {#step.grouping.commas}
2. {{ui:options.grouped}} divide el binario en grupos de cuatro. {#step.grouping.group}

### Lo que no es un número entero {#tour.errors}

{{media.shot.fraction}}

1. Una fracción se rechaza, y el mensaje nombra la columna. {#step.errors.fraction}
2. También la notación exponencial: solo se leen enteros. {#step.errors.exponent}

## Ajustes {#settings}

{{facts.settings}}

- {{ui:options.sign}} lee y escribe `-255`. {{ui:options.twos}} escribe un número negativo como el patrón de bits que
  guarda un ordenador, y lee como negativo un patrón con el bit superior activado. {#setting.negative}
- El número de bits en el modo {{ui:options.twos}}: 8, 16, 32 o 64. Un número que no cabe se rechaza, y el mensaje da el
  rango. {#setting.width}
- Escribe los dígitos por encima de 9 como letras mayúsculas: `FF` en lugar de `ff`. {#setting.uppercase}
- Divide los dígitos en grupos: cuatro en binario y hex, tres en octal, millares con comas en decimal. Copiar toma el
  número sin ellos. {#setting.grouped}
- Escribe `0b`, `0o` y `0x` delante de los números binarios, octales y hex. {#setting.prefixes}
- La base del último campo, de {{facts.limits.MIN_RADIX}} a {{facts.limits.MAX_RADIX}}. {#setting.radix}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Desde la pestaña nueva {#new-tab}

{{facts.newTab}}

## Preguntas y respuestas {#faq}

### ¿Cómo escribe un número negativo en binario o hex? {#faq.negative}

De dos maneras, que se eligen en {{ui:options.negative}}. {{ui:options.sign}} escribe el menos en todas las bases: `-255`
es `-ff` en hex. {{ui:options.twos}} escribe el patrón de bits que guarda un ordenador en el {{ui:options.width}}
elegido: `-1` es `ff` en 8 bits y `ffffffff` en 32 bits, y {{ui:fields.binary}} y {{ui:fields.hexadecimal}} se rellenan
hasta el ancho completo. {{ui:fields.decimal}} sigue mostrando el número con signo.

### ¿Cómo leo FFFF como un número negativo? {#faq.signed}

Activa {{ui:options.twos}}, elige el {{ui:options.width}} en que se guardó el valor y escríbelo en
{{ui:fields.hexadecimal}}. Un patrón con el bit superior activado se lee como negativo: `ffff` en 16 bits es `-1`. Bajo
{{ui:details.label}} la herramienta muestra los mismos bits leídos de ambas maneras, {{ui:details.signed}} y
{{ui:details.unsigned}}. Un número que no cabe en el ancho se rechaza, y el mensaje da el rango.

### ¿Puede convertir fracciones o números como 1e3? {#faq.fractions}

No. La herramienta convierte solo números enteros, y dice {{ui:errors.fraction}} para `1.5` y {{ui:errors.exponent}} para
`1e3`.

### ¿Qué prefijos y separadores entiende? {#faq.prefixes}

`0x`, `0o` y `0b`, en mayúsculas o minúsculas, cada uno en su propio campo: {{ui:fields.hexadecimal}},
{{ui:fields.octal}} y {{ui:fields.binary}}. El prefijo de otro campo, como `0x` en {{ui:fields.decimal}}, recibe un
mensaje que nombra el campo correcto. {{ui:fields.decimal}} no admite prefijo, así que un cero inicial ahí es solo un
cero: `010` es diez. Los espacios, `_` y `'` entre dígitos se omiten, y también las comas entre millares en
{{ui:fields.decimal}}; {{ui:options.prefixes}} y {{ui:options.grouped}} los escriben en los resultados.

### ¿Qué significan los mensajes de error? {#faq.messages}

Cada uno nombra la columna del primer carácter que no corresponde.

- Un carácter que no es un dígito de la base del campo, como `g` en hex o `2` en binario.
- {{ui:errors.noDigits}}
- {{ui:errors.commas}}
- {{ui:errors.comma}}
- {{ui:errors.radix}}

### ¿Qué tamaño de número admite? {#faq.limits}

Hasta {{facts.limits.MAX_DIGITS}} dígitos, y cada dígito es exacto: la herramienta cuenta con enteros grandes, así que un
número de 30 dígitos no se redondea. Bajo {{ui:details.label}} se escriben hasta {{facts.limits.MAX_SHOWN_BYTES}} bytes, y
un número más largo da la cuenta.

### ¿Qué son los bytes big-endian y little-endian? {#faq.bytes}

Los mismos bytes del número en dos órdenes. {{ui:details.bytesBigEndian}} pone primero el byte más significativo, como se
escribe el número; {{ui:details.bytesLittleEndian}} pone primero el menos significativo. Un número negativo tiene bytes
solo en el modo {{ui:options.twos}}: {{ui:details.noBytes}}

### ¿Qué dígitos usa una base superior a 16? {#faq.digits}

Tras `0`–`9` vienen las letras de la `a` a la `z`, así que la base 36 las usa todas. Las mayúsculas y las minúsculas se
leen igual; {{ui:options.uppercase}} escribe los resultados en mayúsculas.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
