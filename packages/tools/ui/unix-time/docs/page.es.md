---
title: Convertir timestamp a fecha y a Unix
description: 'Convertir timestamp a fecha: un timestamp Unix (segundos, milisegundos o nanosegundos) en fecha, o una fecha en timestamp, en cualquier zona horaria.'
draft: true
keywords: [convertir timestamp a fecha, conversor de timestamp unix, conversor de epoch, tiempo unix, timestamp a fecha, fecha a timestamp, epoch en milisegundos]
params:
  keyphrases: [conversor de timestamp unix, conversor de epoch]
---

# Convertir timestamp a fecha: conversor de timestamp Unix

{{facts.summary}}

{{media.demo}}

La herramienta Unix Time lee un solo campo: un timestamp Unix o una fecha escrita como texto. Muestra ese momento en todas
las formas habituales a la vez: el número en cuatro unidades, ISO 8601, RFC 2822, la fecha HTTP, una fecha legible, el día
de la semana y del año, la semana ISO y cuánto hace de ello. Cada valor tiene su propio botón de copiar.

Funciona en la pestaña del navegador, sin conexión, y conserva todos los dígitos: un timestamp en nanosegundos no se
redondea.

## Cómo funciona {#how}

Escribe o pega en {{ui:field.label}}. Un número es un timestamp; su unidad se adivina por el número de dígitos, y la línea
bajo el campo dice cómo se leyó. Elige tú la unidad en {{ui:options.unit}} cuando la suposición falle. Una fecha se lee
como ISO 8601, RFC 2822, una fecha HTTP o el texto que imprime el `Date` de JavaScript. Una fecha sin desplazamiento se lee
en la zona horaria elegida.

{{ui:options.timeZone}} añade una fila con el momento en ISO 8601 en esa zona; la fecha RFC 2822 y la fecha legible se
muestran también en ella. Escribe parte de un nombre para hallar una zona. Hasta que elijas una, la herramienta usa la
zona horaria de tu ordenador.

Un campo vacío muestra la hora de ahora, y las filas cambian cada segundo. {{ui:field.now}} escribe el momento actual en el
campo y lo deja ahí. Un texto que la herramienta no puede leer se nombra bajo el campo con el motivo, a menudo con la
manera de escribirlo.

## Paso a paso {#steps}

### Leer un timestamp en otra zona horaria {#tour.main}

1. Pega un timestamp: la herramienta dice cómo lo leyó y muestra todas las formas. {#step.main.paste}
2. Elige una zona horaria: una fila muestra el momento allí. {#step.main.pick}
3. Cada fila tiene su propio botón de copiar. {#step.main.copy}

### Elegir la unidad {#tour.unit}

1. Diez dígitos se leen como segundos. {#step.unit.guess}
2. Elige {{ui:options.units.ms}}: el mismo número es ahora un momento de 1970. {#step.unit.milliseconds}

### Una fecha con barras {#tour.slashes}

{{media.shot.slashes-refused}}

1. Una fecha con barras se rechaza, con la misma fecha escrita con guiones. {#step.slashes.refused}

## Ajustes {#settings}

{{facts.settings}}

- Cómo se lee un número. {{ui:options.units.auto}} adivina por el número de dígitos: hasta 11 son segundos, hasta 14
  milisegundos, hasta 17 microsegundos, hasta 20 nanosegundos. {#setting.unit}
- La zona en que se muestra el momento y en que se lee una fecha sin desplazamiento. Por defecto, la de tu ordenador.
  {#setting.timeZone}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Desde la pestaña nueva {#new-tab}

{{facts.newTab}}

## Preguntas y respuestas {#faq}

### ¿Mi timestamp está en segundos o en milisegundos? {#faq.unit}

Con {{ui:options.unit}} en {{ui:options.units.auto}}, la herramienta adivina por el número de dígitos: hasta 11 son
segundos, hasta 14 milisegundos, hasta 17 microsegundos y hasta 20 nanosegundos. Así, `1700000000`, diez dígitos, son
segundos, y `1700000000000`, trece dígitos, son milisegundos: el mismo momento. La línea bajo el campo dice cómo se leyó
el número. Cuando la suposición falla, elige tú la unidad, y el mismo número pasa a ser otro momento. Más de 20 dígitos se
rechaza. {{ui:options.unit}} se aplica solo a números y se desactiva mientras el campo contiene una fecha.

### ¿Qué es un timestamp Unix? {#faq.what}

El número de segundos desde la época, 1970-01-01T00:00:00Z, como lo define POSIX ([POSIX, 4.19 Seconds Since the
Epoch](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/V1_chap04.html#tag_04_19)). Puede ser negativo: `-1` es
1969-12-31T23:59:59Z, y las fechas anteriores son números negativos mayores. Puede tener una fracción: `1700000000.5` es
medio segundo después de `1700000000`.

### ¿Cuenta el tiempo Unix los segundos intercalares? {#faq.leap}

No. POSIX cuenta cada día como exactamente 86,400 segundos ([POSIX,
4.19](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/V1_chap04.html#tag_04_19)), así que un segundo
intercalar no tiene número propio. Una fecha con el segundo 60, como `2016-12-31T23:59:60Z`, dice
{{ui:notes.leapSecond}}

### ¿Tiene zona horaria un timestamp Unix? {#faq.zone}

No. Cuenta desde un momento en UTC, así que el mismo número es el mismo momento en todas partes. La zona horaria cambia
solo cómo se escribe ese momento: {{ui:options.timeZone}} añade una fila con ISO 8601 en esa zona, y la fecha RFC 2822, la
fecha legible, el día de la semana, el día del año y la semana ISO la siguen. Los cuatro números, ISO 8601 en UTC y la
fecha HTTP no cambian. Hasta que elijas una zona, la herramienta usa la de tu ordenador.

Una fecha escrita sin desplazamiento se lee en la zona elegida, y una nota bajo el campo lo dice. Una zona entre
corchetes, como en `2023-11-14T23:13:20[Europe/Berlin]` ([RFC 9557](https://www.rfc-editor.org/rfc/rfc9557.html)), se usa
en su lugar. Una hora que los relojes saltan o repiten al cambiar se señala: para una hora que ocurre dos veces, la
herramienta muestra la primera y da la segunda.

### ¿Qué formatos de fecha puede leer? {#faq.formats}

- ISO 8601 y RFC 3339, como `2023-11-14T22:13:20Z` o `2023-11-14 23:13:20+01:00`, o una fecha sola ([RFC 3339,
  sección 5.6](https://www.rfc-editor.org/rfc/rfc3339.html#section-5.6)).
- RFC 2822, como `Tue, 14 Nov 2023 22:13:20 GMT` ([RFC 5322, sección
  3.3](https://www.rfc-editor.org/rfc/rfc5322.html#section-3.3)).
- La fecha HTTP en sus tres formas, también las dos obsoletas ([RFC 9110, sección
  5.6.7](https://www.rfc-editor.org/rfc/rfc9110.html#section-5.6.7)).
- El texto que imprime el `Date` de JavaScript, como `Tue Nov 14 2023 23:13:20 GMT+0100 (Central European Standard Time)`.

Las comillas alrededor de todo el texto, como las que tiene un valor copiado de JSON o de código, se quitan.

### ¿Por qué se rechaza una fecha con barras? {#faq.slashes}

El orden del día y el mes difiere entre países: `03/04/2023` es el 4 de marzo en uno y el 3 de abril en otro. Por eso la
herramienta no lee ninguna fecha con `/` o `.` y dice cómo escribirla con guiones, AAAA-MM-DD. Cuando son posibles ambas
lecturas, nombra las dos. Cuando los números no encajan en ninguna, dice {{ui:errors.notReadSlashed}}

### ¿Qué significan los demás mensajes? {#faq.messages}

- {{ui:errors.exponent}} Un número como `1.7e9`.
- {{ui:errors.decimalComma}} Un número como `1700000000,5`.
- Un número con separadores de dígitos, como `1,700,000,000`: la herramienta lo devuelve sin ellos.
- {{ui:notes.finerDropped}} Una fracción con más dígitos de los que alcanzan un nanosegundo, como `1.0000000001`
  segundos.
- Un número de ocho dígitos que es también una fecha de 1900 a 2099, como `20231114`, se lee como timestamp, y una nota
  dice que escribas la fecha con guiones.
- Un día de la semana que no coincide con la fecha se señala, y se usa la fecha.
- {{ui:errors.hours}} {{ui:errors.minutes}} También se nombra un mes o un día que no existe.

### ¿Puede convertir nanosegundos sin redondear? {#faq.precision}

Sí. La herramienta cuenta nanosegundos enteros en enteros grandes, no en un `Date` de JavaScript, cuyo valor de tiempo
guarda milisegundos ([ECMAScript, Time Values and Time Range](https://tc39.es/ecma262/#sec-time-values-and-time-range)).
Así, `1700000000123456789` conserva todos los dígitos en {{ui:results.rows.nanoseconds}} y da
`2023-11-14T22:13:20.123456789Z` en {{ui:results.rows.isoUtc}}.

### ¿Cómo obtengo el timestamp Unix actual? {#faq.now}

Deja el campo vacío: {{ui:field.showingNow}} Las filas cambian cada segundo. {{ui:field.now}} escribe el momento actual en
el campo y lo deja ahí: en milisegundos con {{ui:options.units.auto}} o {{ui:options.units.ms}}, en segundos enteros con
{{ui:options.units.s}}. Con {{ui:options.units.us}} o {{ui:options.units.ns}} escribe los milisegundos seguidos de ceros.

### ¿Cuál es el mayor timestamp que lee, y funciona después de 2038? {#faq.limits}

Funciona después de 2038: `2147483647` es 2038-01-19T03:14:07Z, y los segundos posteriores se leen como cualquier otro. El
rango es el de los valores de tiempo de JavaScript ([ECMAScript, Time Values and Time
Range](https://tc39.es/ecma262/#sec-time-values-and-time-range)); más allá, la herramienta dice {{ui:errors.outOfRange}}
Dos filas tienen un rango más estrecho: fuera de él, la fecha RFC 2822 y la fecha HTTP dicen {{ui:results.years}} La
fecha legible dice {{ui:results.beforeAd}} El campo admite hasta {{facts.limits.MAX_INPUT}} caracteres.

### ¿Se envía a algún sitio lo que escribo? {#faq.sent}

No. La herramienta lee y convierte en la pestaña del navegador, y su código no hace ninguna petición de red, así que
funciona también sin conexión. Con Pro, el historial guarda los timestamps y fechas que escribiste, con la unidad, la zona
horaria y el instante leído, en claro: una contraseña maestra no los cifra. La unidad y la zona horaria se recuerdan para
la próxima vez.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
