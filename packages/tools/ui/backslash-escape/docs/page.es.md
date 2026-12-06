---
title: 'Escapar cadenas: JSON, JS, Python y C'
description: 'Escapa texto para un literal de cadena o revierte \n, \" y \u a texto, con las reglas de JSON, JavaScript, Python o C. Nada sale de la pestaña.'
draft: true
keywords: [escapar cadena, revertir escape de cadena, escapar json, desescapar json, escape con barra invertida, literal de cadena, escapar comillas]
params:
  keyphrases: [escapar cadena, desescapar cadena]
---

# Escapar y revertir el escape de cadenas

{{facts.summary}}

{{media.demo}}

{{facts.title}} escribe texto como el interior de un literal de cadena, o lee un literal de vuelta como texto. Los
saltos de línea, las tabulaciones, las comillas y las barras invertidas reciben los escapes que usa el lenguaje
elegido, y un error indica la línea y la columna del escape incorrecto.

Funciona en la pestaña del navegador, sin conexión: el texto no se envía a ningún sitio.

## Cómo funciona {#how}

Elige {{ui:options.escape}} o {{ui:options.unescape}} y el {{ui:options.dialect}}: JSON, JavaScript, Python o
C / C++. Cada uno tiene su propio conjunto de escapes, y el resultado es lo que ese lenguaje escribiría o leería.
Escribe o pega en {{ui:panes.input}}; el resultado aparece en {{ui:panes.result}} mientras escribes.

En el modo {{ui:options.unescape}}, un escape que el dialecto no conoce es un error, que se muestra bajo la entrada con
su línea y su columna, y el resultado queda vacío. Cuando el escape existe en otro dialecto, el mensaje dice en cuál.
Python conserva un escape desconocido con su barra invertida, como hace Python, y una nota bajo el resultado lo avisa.

{{ui:options.swap}} pasa el resultado a la entrada y cambia al otro modo, para comprobar que el texto vuelve igual.
Una entrada de hasta {{facts.limits.LIVE_INPUT}} caracteres se procesa mientras escribes; una mayor, un momento después
de que pares, en un worker en segundo plano. La herramienta acepta hasta {{facts.limits.MAX_INPUT}} caracteres.

## Paso a paso {#steps}

### Escapar texto y recuperarlo {#tour.main}

1. Pega texto: el salto de línea y las comillas se escapan para una cadena JSON. {#step.main.paste}
2. {{ui:options.nonAscii}} escribe € como `€`. {#step.main.ascii}
3. {{ui:options.swap}} revierte el escape del resultado: es el mismo texto del principio. {#step.main.swap}

### Un escape sin terminar {#tour.unescape}

{{media.shot.error}}

1. `\u` necesita cuatro dígitos hex: el error indica la línea y la columna. {#step.unescape.broken}
2. Añade el dígito que falta y aparece el resultado. {#step.unescape.fix}

## Ajustes {#settings}

{{facts.settings}}

- {{ui:options.escape}} convierte texto en el interior de un literal. {{ui:options.unescape}} lee un literal de vuelta
  como texto. {#setting.mode}
- Qué reglas seguir: qué escapes se escriben y cuáles se leen. {#setting.dialect}
- En el modo {{ui:options.escape}}, la comilla que recibe una barra invertida y que, con {{ui:options.withQuotes}}, rodea
  el resultado. Solo JavaScript y Python permiten elegir; un dialecto nuevo empieza con las comillas dobles.
  {#setting.quote}
- En el modo {{ui:options.escape}}, escribe como escape todo carácter por encima de U+007F, de modo que el resultado es
  ASCII puro. {#setting.nonAscii}
- {{ui:options.escape}} pone comillas alrededor del resultado. {{ui:options.unescape}} espera la entrada entre comillas
  y las quita. {#setting.withQuotes}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Desde la nueva pestaña {#new-tab}

{{facts.newTab}}

## Preguntas y respuestas {#faq}

### ¿Qué caracteres escapa JSON? {#faq.json}

Una cadena JSON debe escapar las comillas, la barra invertida y los caracteres de control de U+0000 a U+001F
([RFC 8259, sección 7](https://www.rfc-editor.org/rfc/rfc8259.html#section-7)). Con JSON en el modo {{ui:options.escape}}, la
herramienta escribe `\"`, `\\`, las formas cortas `\b`, `\f`, `\n`, `\r` y `\t`, y `\u` con cuatro dígitos hex para los
demás caracteres de control, como `\u0007`. Todo lo demás se queda como está: el resultado es lo que
[JSON.stringify](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/JSON/stringify) de
JavaScript escribe entre sus comillas. {{ui:options.withQuotes}} pone las comillas alrededor.

### ¿Por qué a veces se escapa la barra normal? {#faq.slash}

JSON permite `\/` pero no lo exige: `/` no es uno de los caracteres que deben escaparse
([RFC 8259, sección 7](https://www.rfc-editor.org/rfc/rfc8259.html#section-7)). La herramienta nunca escribe `\/`, y en
el modo {{ui:options.unescape}} lo lee de vuelta como `/`, en JSON y en JavaScript. Python conserva `\/` con su barra
invertida, y C / C++ no lo conoce.

### ¿Cómo escribo € o un emoji como escape? {#faq.unicode}

Activa {{ui:options.nonAscii}}: todo carácter por encima de U+007F se convierte en un escape, y el resultado es ASCII
puro: con JSON, € pasa a ser `€`. Cada dialecto escribe `café 😀` a su manera:

- JSON y JavaScript: `café 😀`. Un carácter por encima de U+FFFF son dos escapes `\u`, un par
  sustituto.
- Python: `caf\xe9 \U0001f600`.
- C / C++: `caf\303\251 \360\237\230\200`, los bytes UTF-8 del carácter en octal.

En el modo {{ui:options.unescape}} la herramienta lee estos escapes de vuelta como los caracteres.

### ¿Qué significa «escape desconocido»? {#faq.unknown}

La entrada tiene una barra invertida delante de un carácter para el que el dialecto elegido no tiene escape. El error
indica la línea, la columna y el escape, y dice en qué otro dialecto es un escape: `\x41` con JSON da
`unknown escape "\x" in JSON. It is an escape in JavaScript, Python, C / C++.` JSON solo conoce `\"`, `\\`, `\/`, `\b`,
`\f`, `\n`, `\r`, `\t` y `\u` con cuatro dígitos hex ([RFC 8259, sección 7](https://www.rfc-editor.org/rfc/rfc8259.html#section-7)),
así que `\'` es un error en JSON. C / C++ también rechaza un escape desconocido. JavaScript lee cualquier otro carácter
tras una barra invertida como el propio carácter, así que `\q` es `q`
([ECMA-262, String Literals](https://tc39.es/ecma262/#sec-literals-string-literals)).

### ¿Por qué Python conserva un escape desconocido con su barra invertida? {#faq.python}

Python mismo conserva tal cual un escape que no conoce: `\d` se queda como una barra invertida y una `d`. La
herramienta hace lo mismo, y una nota bajo el resultado enumera los escapes que conservó, para que los veas.

### ¿Qué significan los demás mensajes de error? {#faq.messages}

Cada error indica la línea y la columna de la barra invertida, y el resultado queda vacío hasta que se corrige.

- {{ui:errors.u4}}: `\u` va seguido de menos de cuatro dígitos hex, como `\u00e`.
- {{ui:errors.loneBackslash}}: el último carácter es una barra invertida sin nada que escapar.
- {{ui:errors.jsonLineBreak}}: JavaScript, Python y C / C++ leen una barra invertida antes de un salto de línea como una
  continuación de línea; JSON no.
- {{ui:errors.octalJs}}: `\101` o `\8` en JavaScript, donde no se permiten los escapes octales.
- {{ui:errors.u8}}: en Python y C / C++, `\U` toma exactamente ocho dígitos hex, como `\U0001F600`.
- {{ui:errors.named}}: el `\N{BULLET}` de Python nombra un carácter, y la herramienta no sabe leer nombres.
- {{ui:errors.xByte}} y {{ui:errors.octalByte}}: en C / C++ un escape así es un byte.
- Con {{ui:options.withQuotes}} activado en el modo {{ui:options.unescape}}, una entrada que no empieza y termina con la
  misma comilla del dialecto es un error.

### ¿En qué se diferencian los escapes de JSON, JavaScript, Python y C? {#faq.dialects}

Cada dialecto escribe lo que escribe ese lenguaje:

- JSON: solo los escapes que tiene JSON, y las comillas dobles.
- JavaScript: también `\v`, `\0` y `\x` con dos dígitos hex para otros caracteres de control; la comilla puede ser
  {{ui:quotes.double}}, {{ui:quotes.single}} o {{ui:quotes.backtick}}, y en una plantilla también se escapa `${`.
- Python: de las formas cortas solo `\t`, `\n` y `\r`, y `\x` para los demás caracteres de control; la comilla puede ser
  {{ui:quotes.double}} o {{ui:quotes.single}}.
- C / C++: las formas cortas con `\a`, los demás caracteres de control como tres dígitos octales, y las comillas dobles.

En el modo {{ui:options.unescape}} los dialectos también leen de forma distinta: mira los escapes desconocidos más arriba.

### ¿Qué diferencia hay entre {{ui:options.escape}} y {{ui:options.unescape}}? {#faq.modes}

{{ui:options.escape}} convierte texto en el interior de un literal de cadena; acepta cualquier texto y no tiene errores.
{{ui:options.unescape}} lee un literal de vuelta como texto y nombra el primer escape que no puede leer. {{ui:options.swap}}
pasa el resultado a la entrada y cambia al otro modo: el texto vuelve igual.

### ¿Se envía a algún sitio el texto que pego? {#faq.sent}

No. La herramienta escapa y revierte el escape en la pestaña del navegador, y su código no hace ninguna petición de red,
así que funciona también sin conexión. En el modo {{ui:options.unescape}} la herramienta lee los escapes por sí misma:
tu texto nunca se ejecuta como código. Con Pro, el historial guarda en este navegador el texto, las opciones y el
resultado, en claro: una contraseña maestra no los cifra.

### ¿Cuánto texto acepta? {#faq.limits}

Hasta {{facts.limits.MAX_INPUT}} caracteres; por encima, la herramienta dice {{ui:messages.tooLarge max=MAX_INPUT}} Hasta
{{facts.limits.LIVE_INPUT}} caracteres se procesan mientras escribes. Una entrada mayor se procesa un momento después
de que pares, en un worker en segundo plano, así que la página sigue respondiendo.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
