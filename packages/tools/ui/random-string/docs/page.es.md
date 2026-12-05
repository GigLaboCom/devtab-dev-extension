---
title: Generador de cadenas aleatorias y tokens
description: 'Genera cadenas aleatorias de un alfabeto a tu elección, o bytes en hex o Base64, para tokens, claves y datos de prueba. Todo en la pestaña.'
draft: true
keywords: [generador de cadenas aleatorias, token aleatorio, hex aleatorio, bytes aleatorios, generador de claves de API, generador de secretos]
params:
  keyphrases: [generador de cadenas aleatorias, generador de hex aleatorio]
---

# Generador de cadenas aleatorias y tokens

{{facts.summary}}

{{media.demo}}

La herramienta Random String crea cadenas para programas: tokens, secretos, identificadores, datos de prueba. Toma los
caracteres de un alfabeto ya preparado o del tuyo, o toma bytes en bruto escritos en hex o Base64. Una cadena o miles a
la vez.

Todo se genera en la pestaña del navegador con el generador aleatorio criptográfico del navegador. No se envía nada a
ningún sitio y la herramienta funciona sin conexión.

## Cómo funciona {#how}

La herramienta se abre con cadenas ya listas. En el modo {{ui:mode.characters}} elige el {{ui:options.alphabet}} y la
{{ui:options.length}}; en el modo {{ui:mode.bytes}} elige cuántos {{ui:options.bytes}} y la {{ui:options.encoding}}.
Cada cambio genera cadenas nuevas al instante, y {{ui:result.generate}} genera otras nuevas con los mismos ajustes. Una
línea bajo los botones da la entropía de cada cadena en bits.

En cada cambio se generan hasta {{facts.limits.LIVE_TOTAL}} caracteres en total; un lote mayor se genera un momento
después de que dejes de escribir. Un lote largo se muestra en un solo campo, listo para copiar.

## Paso a paso {#steps}

### Cadenas y luego una clave en hex {#tour.main}

1. Diez cadenas de letras y dígitos están listas al instante. {#step.main.strings}
2. {{ui:mode.bytes}} da en su lugar bytes aleatorios en hex. {#step.main.bytes}
3. Pon {{ui:options.count}} en 1 para una sola clave. {#step.main.count}
4. {{ui:result.copy}} la copia al portapapeles. {#step.main.copy}

### Elige el alfabeto {#tour.alphabet}

1. {{ui:presets.crockford}} omite I, L, O y U. {#step.alphabet.crockford}
2. Una {{ui:options.length}} menor da códigos fáciles de dictar. {#step.alphabet.length}
3. {{ui:presets.custom}} acepta los caracteres que escribas. {#step.alphabet.custom}
4. Cuatro letras: dos bits de entropía por carácter. {#step.alphabet.acgt}

## Ajustes {#settings}

{{facts.settings}}

- {{ui:mode.characters}} toma los caracteres de un alfabeto. {{ui:mode.bytes}} toma bytes aleatorios y los escribe en
  una codificación. {#setting.mode}
- Los caracteres de los que tomar: un alfabeto ya preparado, o {{ui:presets.custom}}. {#setting.preset}
- Tu propio alfabeto para {{ui:presets.custom}}: al menos dos caracteres distintos, sin espacios. Un carácter repetido
  se usa una vez. {#setting.custom}
- Cuántos caracteres tiene cada cadena, en el modo {{ui:mode.characters}}. {#setting.length}
- Cuántos bytes aleatorios contiene cada cadena, en el modo {{ui:mode.bytes}}. {#setting.bytes}
- Cómo se escriben los bytes. {#setting.encoding}
- Cuántas cadenas crear a la vez, una por línea al copiar. {#setting.count}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Preguntas y respuestas {#faq}

### ¿Son las cadenas lo bastante seguras para tokens y secretos? {#faq.secure}

Salen del generador aleatorio criptográfico del navegador
([`crypto.getRandomValues`](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues)), no de
`Math.random`, que no está pensado para la seguridad
([MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math/random)). Cada carácter
se elige con muestreo por rechazo, de modo que todos los caracteres del alfabeto son igual de probables, sea cual sea
su tamaño; en el modo {{ui:mode.bytes}} los bytes se escriben tal como los entrega el generador. El código de la
herramienta no hace ninguna petición de red y funciona sin conexión.

### ¿Cuántos bits de entropía tiene una cadena? {#faq.entropy}

La línea bajo los botones la da para cada cadena. En el modo {{ui:mode.characters}} es la longitud por el log2 del
tamaño del alfabeto: un carácter hex da 4 bits, uno de {{ui:presets.base64url}} da 6. En el modo {{ui:mode.bytes}}
cada byte da 8 bits, sea cual sea la codificación. Cuantos más bits, más difícil es adivinar la cadena: cada bit
duplica el número de cadenas que alguien tendría que probar.

### ¿Qué diferencia hay entre {{ui:mode.characters}} y {{ui:mode.bytes}}? {#faq.modes}

{{ui:mode.characters}} toma cada carácter de un alfabeto, así que eliges la longitud de la cadena. {{ui:mode.bytes}}
toma bytes aleatorios y los escribe en una codificación, así que eliges cuánta aleatoriedad contiene: hex escribe cada
byte como dos caracteres, Base64 como uno y un tercio aproximadamente ([RFC 4648](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)), con relleno `=`
al final cuando los bytes no completan un grupo. Base64url usa `-` y `_` en lugar de `+` y `/` y no tiene relleno, de
modo que la cadena puede ir en una URL o en un nombre de archivo
([RFC 4648, sección 5](https://www.rfc-editor.org/rfc/rfc4648.html#section-5)).

### ¿Qué es Crockford Base32? {#faq.crockford}

Un alfabeto de los dígitos y las letras mayúsculas sin `I`, `L`, `O` ni `U`. En una cadena copiada a mano no hay una
`O` que se confunda con `0`, ni una `I` o una `L` que se confundan con `1`.

### ¿Pueden dos cadenas ser iguales? {#faq.repeat}

Sí, en principio: cada cadena se genera por su cuenta y la herramienta no elimina repeticiones. Con pocos bits, como
una cadena corta de {{ui:presets.digits}}, una repetición en un lote grande es probable; con muchos bits no cabe
esperarla.

### ¿Qué acepta un alfabeto propio? {#faq.custom}

Al menos dos caracteres distintos y ningún espacio ni salto de línea; un carácter escrito dos veces se usa una vez.

- {{ui:errors.customEmpty}}
- {{ui:errors.customTwo}}
- {{ui:errors.customSpace}}
- Se rechaza una marca combinante o la mitad de un par sustituto: no es un carácter completo, o se une al carácter
  vecino.

### ¿Cuántas cadenas puede crear a la vez? {#faq.limits}

Hasta {{facts.limits.LIMITS.count}} cadenas, cada una de hasta {{facts.limits.LIMITS.length}} caracteres o
{{facts.limits.LIMITS.bytes}} bytes, y {{facts.limits.LIMITS.total}} caracteres o bytes en total. Un alfabeto propio
tiene hasta {{facts.limits.LIMITS.alphabet}} caracteres. En cada cambio se generan hasta {{facts.limits.LIVE_TOTAL}}
caracteres en total; un lote mayor se genera {{facts.limits.SETTLE_MS}} ms después de que dejes de escribir.

### ¿Guarda la herramienta las cadenas? {#faq.kept}

Solo con Pro, con una contraseña maestra establecida y el historial desbloqueado, y entonces solo cifradas. Sin
contraseña maestra, o mientras el historial está bloqueado, no se guarda nada, y un lote de más de 1 MiB nunca se
guarda.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
