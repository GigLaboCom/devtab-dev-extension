---
title: 'Regex tester: probar expresiones regulares'
description: 'Regex tester para probar expresiones regulares de JavaScript sobre tu texto: coincidencias resaltadas, grupos por número y nombre, y reemplazo.'
draft: true
keywords: [regex tester, probar expresiones regulares, probador de regex, probador de regexp, regex javascript, expresión regular, reemplazo con regex, grupos con nombre]
params:
  keyphrases: [probador de regex, probador de regex javascript]
---

# Regex tester para probar expresiones regulares de JavaScript

{{facts.summary}}

{{media.demo}}

La herramienta RegExp ejecuta una expresión regular sobre un texto y muestra cada coincidencia, los grupos de cada
coincidencia y, si lo pides, el texto tras un reemplazo. Se ejecuta en la pestaña del navegador y funciona sin
conexión: el patrón y el texto no se envían nunca a ningún sitio.

La expresión es la del propio navegador: lo que `new RegExp` de JavaScript acepta en este navegador funciona aquí, y
nada más. No hay emulación de otros dialectos (PCRE, Python, Java).

## Cómo funciona {#how}

Escribe el patrón en {{ui:panes.pattern}} sin las barras, y pega el texto en {{ui:panes.testText}}. Activa y desactiva
los flags con los botones junto a {{ui:options.flags}}. El patrón se comprueba mientras escribes: un error de sintaxis
se muestra al instante bajo el campo.

Las coincidencias aparecen un momento después de la última edición: resaltadas en {{ui:panes.matchesInText}} y listadas
en {{ui:panes.matches}} con su línea, columna e intervalo. Elige una coincidencia en cualquiera de los dos sitios para
ver sus grupos en {{ui:panes.groups}}, por número y por nombre. Un grupo que no participó en la coincidencia dice
{{ui:table.noMatch}}.

La búsqueda se ejecuta en un worker en segundo plano. Un patrón que tarda demasiado sobre el texto, como `(a+)+`, se
detiene y la página sigue respondiendo; puedes dejarlo correr más tiempo una vez.

Activa {{ui:options.replace}} para escribir un reemplazo: `$1` o `$<name>` es un grupo, `$&` es la coincidencia
completa. El resultado aparece debajo. {{ui:options.copyRegex}} copia el patrón como literal, `/source/flags`;
{{ui:options.copyMatches}} copia todas las coincidencias, una por línea.

## Paso a paso {#steps}

### Busca fechas y reordénalas {#tour.main}

1. Pega un texto. {#step.main.text}
2. Escribe un patrón: se resaltan las dos fechas. {#step.main.pattern}
3. Elige la segunda coincidencia para ver sus grupos. {#step.main.select}
4. Con {{ui:options.replace}} activado, $3.$2.$1 pone el día primero. {#step.main.replacement}

### Grupos con nombre {#tour.named}

1. Los grupos con nombre muestran sus nombres en {{ui:panes.groups}}. {#step.named.pattern}
2. En el reemplazo, $<host> y $<user> toman los grupos por nombre. {#step.named.replacement}

### Un patrón que tarda demasiado {#tour.stopped}

{{media.shot.stopped}}

1. Un patrón que retrocede sin fin se detiene y la página sigue respondiendo. {#step.stopped.pattern}

## Ajustes {#settings}

{{facts.settings}}

- Los flags de la expresión: {{ui:flags.g}}, {{ui:flags.i}}, {{ui:flags.m}}, {{ui:flags.s}}, {{ui:flags.u}},
  {{ui:flags.v}} y {{ui:flags.y}}. `u` y `v` no pueden estar activados a la vez: activar uno desactiva el otro.
  {#setting.flags}
- Muestra el campo de reemplazo y el resultado del reemplazo. {#setting.replace}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Preguntas y respuestas {#faq}

### ¿Qué variante de regex usa? {#faq.flavor}

La de JavaScript, tal como la tiene el navegador en el que la ejecutas: el patrón va al `RegExp` del propio navegador
([ECMAScript, objetos RegExp](https://tc39.es/ecma262/#sec-regexp-regular-expression-objects)), y no se analiza ni se
emula nada por encima. Los grupos con nombre `(?<name>…)`, el lookahead y el lookbehind funcionan. La sintaxis más
reciente, como el mismo nombre de grupo en dos ramas o modificadores como `(?i:…)`, funciona donde el navegador la
tiene; un navegador más antiguo la rechaza con su propio mensaje de error. La sintaxis de PCRE, Python o Java que
JavaScript no tiene es un error o significa otra cosa aquí.

### ¿Qué hacen los flags? {#faq.flags}

Son los flags de JavaScript
([MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Regular_expressions#advanced_searching_with_flags)):

- `g`, {{ui:flags.g}}: todas las coincidencias. Sin él, la herramienta encuentra solo la primera coincidencia, y un
  reemplazo cambia solo esa. Está activado por defecto. Cada búsqueda empieza de nuevo desde el principio del texto,
  así que el `lastIndex` de una búsqueda anterior nunca se arrastra, como sí ocurre cuando en el código se reutiliza
  un mismo `RegExp` con `g`.
- `i`, {{ui:flags.i}}: no importan las mayúsculas y minúsculas.
- `m`, {{ui:flags.m}}: `^` y `$` coinciden al principio y al final de cada línea, no solo del texto entero.
- `s`, {{ui:flags.s}}: el punto `.` coincide también con un salto de línea.
- `u`, {{ui:flags.u}}: el patrón trabaja con caracteres completos, así que un emoji es un carácter, y `\p{…}` es una
  propiedad Unicode.
- `v`, {{ui:flags.v}}: `u` y más: operaciones de conjuntos en las clases, como `[\p{L}--[a-z]]`
  ([MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp/unicodeSets#description)).
  `u` y `v` se excluyen entre sí: activar uno desactiva el otro.
- `y`, {{ui:flags.y}}: cada coincidencia debe empezar justo donde terminó la anterior, desde el principio del texto; la
  búsqueda se detiene en el primer hueco
  ([MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp/sticky#description)).

### ¿Qué significan los mensajes de error? {#faq.errors}

Un error en el patrón es el mensaje del propio navegador, que se muestra bajo el campo en cuanto escribes, sin el
comienzo `Invalid regular expression: /…/:`. En Chrome, por ejemplo, `a**` dice `Nothing to repeat`, `(` dice
`Unterminated group`, `a)` dice `Unmatched ')'` y `[a` dice `Unterminated character class`: un cuantificador sin nada
delante, un grupo o una clase sin cerrar. Los mensajes propios de la herramienta:

- {{ui:errors.patternTooLong max=MAX_PATTERN}}
- {{ui:messages.textTooLong max=MAX_TEXT}}
- {{ui:messages.resultTooLarge max=MAX_RESULT}} Las coincidencias se siguen mostrando; solo el reemplazo no.

### ¿Por qué se detuvo mi patrón? {#faq.stopped}

La búsqueda se ejecuta en un worker en segundo plano. Cuando tarda más de {{facts.limits.TIMEOUT_MS}} milisegundos, el
worker se detiene y la herramienta lo dice, de modo que un patrón nunca puede congelar la página. Suele ser
backtracking catastrófico: los cuantificadores anidados como `(a+)+` prueban un número de caminos que crece de forma
exponencial con el texto. Un botón deja que el mismo patrón corra hasta {{facts.limits.LONG_TIMEOUT_MS}} milisegundos
una vez; tu siguiente edición vuelve al límite corto. El patrón en sí se comprueba al instante en cada edición: se
analiza, no se ejecuta, así que incluso un patrón así muestra sus errores mientras escribes.

### ¿Cómo uso los grupos en el reemplazo? {#faq.replace}

Activa {{ui:options.replace}}. En {{ui:panes.replaceWith}}, `$1` a `$99` es un grupo por número, `$<name>` un grupo por
nombre, `$&` la coincidencia completa, `` $` `` el texto anterior a la coincidencia, `$'` el texto posterior y `$$` un
signo de dólar, tal como los lee el `replace` de JavaScript ([ECMAScript, GetSubstitution](https://tc39.es/ecma262/#sec-getsubstitution);
[MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/replace#specifying_a_string_as_the_replacement)).
Un grupo que no participó en la coincidencia no da nada. `$10` con un solo grupo es el grupo 1 y un `0`. `\n` es una
barra invertida y una `n`, no un salto de línea: pulsa Intro para poner uno. Sin `g`, solo se reemplaza la primera
coincidencia.

### ¿Puedo pegar una regex con barras, como /abc/gi? {#faq.literal}

Sí. Pégala en un {{ui:panes.pattern}} vacío, o sobre todo su texto, y la herramienta toma el patrón de entre las barras
y activa los flags que van después: {{ui:hints.pasted}} Si querías las barras como parte del patrón,
{{ui:options.keepAsPasted}} devuelve el texto tal como lo pegaste. Escrito a mano, el patrón va sin las barras.
{{ui:options.copyRegex}} hace el camino inverso: copia `/pattern/flags`, listo para código JavaScript.

### ¿Por qué \p{L} no coincide con letras? {#faq.property}

{{ui:hints.property}} Activa `u` o `v`, y `\p{L}` coincide con cualquier letra, `\p{Script=Cyrillic}` con cualquiera
cirílica
([MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Regular_expressions/Unicode_character_class_escape#description)).

### ¿Por qué las posiciones cuentan un emoji como dos? {#faq.positions}

Las posiciones y las columnas se cuentan en unidades de código UTF-16, como las cuenta JavaScript, y un carácter fuera
del Plano Multilingüe Básico, como la mayoría de los emoji, ocupa dos
([MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String#utf-16_characters_unicode_code_points_and_grapheme_clusters)).
Sin `u` ni `v`, el punto toma la mitad de un carácter así, y la herramienta avisa: {{ui:hints.splitsPair}} Las líneas
se cuentan solo por el salto de línea (LF).

### ¿Qué tamaño de texto admite? {#faq.limits}

Un patrón de hasta {{facts.limits.MAX_PATTERN}} caracteres y un texto de hasta {{facts.limits.MAX_TEXT}}. Se encuentran
y resaltan las primeras {{facts.limits.MAX_MATCHES}} coincidencias, y la línea de estado avisa cuando hay más; la tabla
lista las primeras {{facts.limits.MAX_TABLE_ROWS}}. Un reemplazo recorre igualmente todas las coincidencias, también
las que no figuran en la lista, y su resultado puede tener hasta {{facts.limits.MAX_RESULT}} caracteres.

### ¿Se envía mi texto a algún sitio? {#faq.sent}

No. El patrón se ejecuta en un worker de la pestaña del navegador, y el código de la herramienta no hace ninguna
petición de red, así que también funciona sin conexión. Con Pro, el historial guarda en este navegador el patrón, los
flags, el texto y el reemplazo, en claro: una contraseña maestra no los cifra.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
