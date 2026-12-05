---
title: Calculadora de fechas y zonas horarias
description: 'Cuenta el tiempo entre dos fechas, suma o resta una duración y ve un instante en varias zonas horarias. Los cambios de hora se tienen en cuenta y se nombran.'
draft: true
keywords: [calculadora de fechas, días entre fechas, diferencia entre fechas, sumar días a una fecha, conversor de zonas horarias, duración iso 8601]
params:
  keyphrases: [calculadora de fechas, días entre fechas]
---

# Calculadora de fechas y conversor de zonas horarias

{{facts.summary}}

{{media.demo}}

La calculadora de fechas tiene tres partes en una misma página: {{ui:parts.difference}}, {{ui:parts.shift}} y
{{ui:parts.zones}}. Cada campo de instante tiene su propia zona horaria y un botón {{ui:moment.now}}. Funciona en la
pestaña del navegador y sin conexión.

Cuenta con las reglas de zona horaria de tu navegador. Cuando el reloj cambia entre dos instantes, la herramienta lo
dice y muestra en qué se separan los días de calendario y el tiempo exacto.

## Cómo funciona {#how}

Un campo de instante acepta una fecha (`2024-03-31`), una fecha y hora (`2024-03-31T14:30`), un instante con
desfase o zona (`2024-03-31T14:30:00Z`) o una marca de tiempo Unix en segundos o milisegundos. Una fecha y hora sin
desfase se lee en la zona elegida junto al campo. Bajo el campo, la herramienta dice cómo leyó el texto, o por qué no
pudo.

{{ui:parts.difference}} da la distancia de {{ui:fields.from}} a {{ui:fields.to}} de tres maneras:
{{ui:rows.calendar}} en años, meses y días, {{ui:rows.calendarDays}} y {{ui:rows.exact}} en días de 24 horas.
Debajo están los totales en una sola unidad cada uno y dos duraciones ISO 8601. Las unidades de calendario se cuentan
con el reloj de la zona de {{ui:fields.from}}.

{{ui:parts.shift}} mueve {{ui:fields.start}} una {{ui:fields.duration}}: `1h30m`, `90 min`, `2 weeks`, `-3d` o ISO
8601, como `P3DT4H`. Un día es un día de calendario, así que un día a través de un cambio de hora puede durar 23 o 25
horas. Un mes desde el 31 de enero termina el último día de febrero, y la herramienta lo avisa.

{{ui:parts.zones}} muestra un instante en cada zona de tu lista: la hora local, el desfase y si está en vigor el
horario de verano. La lista la armas tú y puedes reordenarla.

Nada sigue al reloj: un campo vacío sigue vacío y {{ui:moment.now}} escribe el segundo actual una sola vez.

## Paso a paso {#steps}

### Tiempo entre dos instantes {#tour.main}

1. Escribe el primer instante en {{ui:fields.from}}; se dice cómo se leyó. {#step.main.from}
2. Escribe el segundo en {{ui:fields.to}}: la diferencia aparece en unidades de calendario y en tiempo exacto. {#step.main.to}
3. Los totales dan la misma distancia en una sola unidad. {#step.main.totals}
4. Copia cualquier fila, aquí la duración ISO. {#step.main.copy}

### Sumar o restar una duración {#tour.shift}

1. {{ui:moment.now}} escribe el instante actual en {{ui:fields.start}}, al segundo. {#step.shift.now}
2. Escribe una duración. Un mes desde el 31 de enero acaba el último día de febrero, y se avisa. {#step.shift.duration}
3. {{ui:operation.subtract}} retrocede la misma duración. {#step.shift.subtract}

### Un instante en varias zonas horarias {#tour.zones}

{{media.shot.zones}}

1. Escribe un instante en {{ui:fields.moment}}: cada zona muestra su hora local. {#step.zones.moment}
2. Busca una zona en {{ui:fields.addZone}} y pulsa Intro para añadirla. {#step.zones.add}
3. {{ui:table.copyAll}} copia el instante en cada zona, una por línea. {#step.zones.copyAll}

## Ajustes {#settings}

{{facts.settings}}

- Las zonas de la parte {{ui:parts.zones}}, en tu orden: al principio, la zona de tu navegador y UTC. {#setting.zones}
- Si {{ui:parts.shift}} suma la duración o la resta. {#setting.operation}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Desde la pestaña nueva {#new-tab}

{{facts.newTab}}

## Preguntas y respuestas {#faq}

### ¿El recuento de días incluye el último día? {#faq.inclusive}

No. {{ui:parts.difference}} cuenta de {{ui:fields.from}} a {{ui:fields.to}} como lo hace un reloj: del 2024-01-31
al 2024-02-29 hay 29 días, y la misma fecha en ambos campos da 0. Una fecha sin hora es la medianoche de la zona junto
al campo. Para un recuento que incluya la primera y la última fecha, suma un día.

### ¿Qué diferencia hay entre {{ui:rows.calendar}}, {{ui:rows.calendarDays}} y {{ui:rows.exact}}? {#faq.rows}

{{ui:rows.calendar}} da años, meses y días, y luego el tiempo restante; {{ui:rows.calendarDays}} da la misma distancia
con los días como unidad mayor. Ambos se cuentan con el reloj de la zona de {{ui:fields.from}}. {{ui:rows.exact}} es
el tiempo transcurrido, en días de 24 horas. Se separan cuando el reloj cambió entre medias: del 1 de marzo al 1 de
abril de 2024 en Europe/Berlin hay 1 mes, 31 días de calendario y 30 días 23 horas exactas. Los totales dan el tiempo
exacto en una sola unidad; un total que no termina en seis decimales se redondea y se marca con `≈`.
{{ui:rows.isoExact}} cuenta en horas, `PT743H`, porque un día de una duración ISO 8601 es un día de calendario, no 24
horas.

### ¿Qué es un mes después del 31 de enero? {#faq.months}

El último día de febrero: 2024-01-31 más un mes es 2024-02-29, 2023-01-31 más un mes es 2023-02-28, y una nota avisa
de que el día 31 no existe en febrero y se usa el último día. El 29 de febrero de 2024 más un año es el 28 de febrero
de 2025. Por eso sumar un mes y volver a restarlo no siempre devuelve al punto de partida: 2024-02-29 menos un mes es
2024-01-29. Primero se suman años y meses, después semanas y días, y por último horas y unidades menores: `P1M1D` desde
2023-01-30 es 2023-03-01. Son las reglas de [Temporal](https://tc39.es/proposal-temporal/), la propuesta del TC39 para
las fechas en JavaScript, escritas en el código de la propia herramienta.

### ¿Cómo trata el horario de verano? {#faq.dst}

Con las reglas de zona horaria de tu navegador. Un día es un día de calendario: un día después del 30 de marzo de 2024
a las 12:00 en Europe/Berlin es el 31 de marzo a las 12:00, 23 horas más tarde, mientras que `24h` da las 13:00. Cuando
el reloj cambia entre {{ui:fields.from}} y {{ui:fields.to}}, o entre {{ui:fields.start}} y el resultado, una nota
nombra la zona, sus desfases en ambos extremos y cada cambio. En {{ui:parts.zones}}, la columna {{ui:table.dst}}
compara el desfase de una zona con el más bajo que tiene ese año: por encima de él rige el horario de verano.
{{ui:table.footnote}}

### ¿Qué pasa si una hora no existe o se repite? {#faq.gap}

Cuando el reloj se adelanta, las horas del salto no existen: las 02:30 del 2024-03-31 en Europe/Berlin se leen como
las 03:30, adelantadas por la duración del salto. Cuando el reloj se atrasa, una hora se repite: la herramienta toma
la primera, y su nota da la segunda con su desfase, `2024-10-27T02:30:00+01:00`, para que la escribas en su lugar. Un
resultado de {{ui:parts.shift}} que cae ahí se trata igual, y una nota lo dice cada vez. Es la opción `compatible` de
Temporal. Un instante escrito con desfase o `Z` nunca es ambiguo.

### ¿Qué fechas y horas puedo escribir? {#faq.formats}

ISO 8601 tal como lo escribe [RFC 3339](https://www.rfc-editor.org/rfc/rfc3339.html): una fecha (`2024-03-31`), una
fecha y hora (`2024-03-31T14:30` o con un espacio en lugar de `T`), con segundos y fracción, con desfase o `Z`, y con
una zona entre corchetes como la añade [RFC 9557](https://www.rfc-editor.org/rfc/rfc9557.html)
(`2023-11-14T23:13:20+01:00[Europe/Berlin]`). Una marca de tiempo Unix de hasta 11 dígitos se lee como segundos, de 12
a 14 dígitos como milisegundos, y la herramienta dice cuál; con más dígitos se rechaza, y {{tool:unix-time}} los lee.
El tiempo se cuenta en milisegundos enteros: {{ui:says.finerDropped}} {{ui:says.leapSecond}} Una fecha que no existe,
como 2023-02-29, se rechaza indicando los días de su mes. Otras formas de escribir también se rechazan:

- {{ui:says.slashed}}
- {{ui:says.notAMoment}}

### ¿Qué duraciones puedo escribir? {#faq.durations}

Como las escribe la gente — `1h30m`, `90 min`, `2 weeks`, `1 year, 2 months and 3 days`, `-3d` — o como duraciones ISO
8601, por ejemplo `P3DT4H` y `PT1.5H` ([RFC 3339, apéndice A](https://www.rfc-editor.org/rfc/rfc3339.html#appendix-A)).
Bajo el campo, la herramienta dice cómo leyó la duración, en ISO 8601 y con palabras. Las unidades no se convierten en
otras mayores: `90 min` sigue siendo 90 minutos. Las sorpresas habituales, con las palabras de la herramienta:

- {{ui:says.mIsMinutes}}
- {{ui:says.wholeNumbers}}
- {{ui:says.signAtStart}}
- {{ui:says.isoTimeAfterT}}
- {{ui:says.isoOrder}}

### ¿Puede contar días laborables o saltarse los fines de semana? {#faq.business}

No. Cuenta días de calendario y tiempo exacto, y no conoce fines de semana ni festivos. Sí nombra los días de la
semana: un campo de instante dice el día de la semana de lo que leyó, y {{ui:parts.shift}} muestra el
{{ui:rows.weekday}} del resultado.

### ¿Qué longitud puede tener una entrada y qué fechas están en el rango? {#faq.limits}

Un instante o una duración admite hasta {{facts.limits.MAX_INPUT}} caracteres, y la lista de {{ui:parts.zones}} admite
hasta {{facts.limits.MAX_ZONES}} zonas. El rango es el de una fecha de JavaScript
([ECMA-262, time values](https://tc39.es/ecma262/#sec-time-values-and-time-range)): {{ui:says.outOfRange}} Los cambios
de hora se listan uno a uno en intervalos de hasta {{facts.limits.MAX_SCAN_DAYS}} días; en un intervalo más largo, la
nota da solo los desfases en ambos extremos.

### ¿Lo que escribo se envía a algún sitio? {#faq.sent}

No. La herramienta cuenta en la pestaña del navegador con los datos de zonas horarias del propio navegador, su código
no hace ninguna petición de red y funciona sin conexión. Con Pro, el historial guarda los instantes, las duraciones y
las zonas que introdujiste, en claro: una contraseña maestra no los cifra.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
