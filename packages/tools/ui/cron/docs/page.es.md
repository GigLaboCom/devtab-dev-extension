---
title: Explicador de cron con próximas ejecuciones
description: 'Explica una expresión cron con palabras y lista sus próximas ejecuciones en cualquier zona horaria. Unix cron, cron con segundos y Quartz, todo en la pestaña.'
draft: true
keywords: [expresión cron, crontab, explicador de cron, próxima ejecución cron, cron quartz, programación cron]
params:
  keyphrases: [explicador de expresiones cron, próximas ejecuciones de cron]
---

# Explicador de expresiones cron con próximas ejecuciones

{{facts.summary}}

{{media.demo}}

La herramienta Cron lee una expresión cron, dice con qué dialecto la ha entendido, describe la programación con palabras
y lista las próximas veces que se ejecuta, con cuánto falta para cada una.

Funciona en la pestaña del navegador, sin conexión. Nada de lo que escribes se envía a ningún sitio.

## Cómo funciona {#how}

Escribe o pega una expresión en {{ui:options.expression}}. Bajo el campo, la herramienta dice cómo la ha leído: Unix
cron con 5 campos, cron con segundos con 6, o Quartz con 6 o 7. Una macro como `@daily` se expande, y se acepta una
línea entera de crontab: el comando que sigue al quinto campo se ignora. Un error nombra la columna donde está.

Debajo vienen la descripción con palabras, notas sobre los puntos donde las reglas de cron se leen mal con facilidad, y
la tabla de las próximas ejecuciones en la {{ui:options.timeZone}} elegida. Alrededor de un cambio de horario de verano,
la tabla marca las ejecuciones que se mueven, y una línea explica qué hace cron entonces. {{ui:buttons.copyDescription}}
y {{ui:buttons.copyRuns}} ponen una u otras en el portapapeles; las ejecuciones se copian como horas ISO 8601 con su
desplazamiento.

## Paso a paso {#steps}

### Leer una expresión y sus próximas ejecuciones {#tour.main}

1. Pega una expresión: la herramienta dice cómo la leyó y la describe con palabras. {#step.main.expression}
2. Las próximas ejecuciones, con cuánto falta: la primera es dentro de 14 horas. {#step.main.runs}
3. {{ui:buttons.copyRuns}} las copia como horas ISO 8601. {#step.main.copy}

### Día del mes o día de la semana {#tour.dayOr}

1. Con ambos campos de día, cron corre en cualquiera, y una nota lo dice. {#step.dayOr.both}

### Una línea de un crontab {#tour.crontab}

{{media.shot.crontab}}

1. También se lee una línea entera de crontab: el comando tras el quinto campo se ignora. {#step.crontab.line}

## Ajustes {#settings}

{{facts.settings}}

- Cómo se leen los campos. {{ui:dialects.auto}} se guía por su número: 5 es Unix cron, 7 es Quartz, y 6 es Quartz cuando
  un campo de día es `?`, y cron con segundos si no. Elige un dialecto para leer la expresión solo con sus reglas.
  {#setting.dialect}
- La zona en la que se cuentan y se muestran las próximas ejecuciones. Tu propia zona y UTC están arriba de la lista.
  {#setting.timeZone}
- Cuántas próximas ejecuciones lista la tabla. {#setting.runs}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Desde la pestaña nueva {#new-tab}

{{facts.newTab}}

## Preguntas y respuestas {#faq}

### ¿Qué significan los mensajes de error? {#faq.errors}

Un error empieza por la columna del elemento erróneo, contada en caracteres desde 1. Los más habituales:

- Un número fuera de su campo nombra el campo y su rango: minuto 0–59, hora 0–23, día del mes 1–31, mes 1–12, día de la
  semana 0–7 (1–7 en Quartz) y año {{facts.limits.MIN_YEAR}}–{{facts.limits.MAX_YEAR}}. Los cinco primeros son los
  rangos de [POSIX crontab](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/crontab.html#tag_20_25_07), con
  el 7 añadido para el domingo.
- Un rango debe ir hacia arriba: `22-2` va hacia atrás, porque un rango no pasa de la medianoche ni del fin de la
  semana. Escribe dos rangos: `22-23,0-2`.
- Un paso tras `/` debe ser un número entero desde 1: `*/0` y `*/x` se rechazan.
- {{ui:errors.emptyItem}}: dos comas seguidas, o una coma en cualquiera de los extremos de una lista.
- Una expresión de más de {{facts.limits.MAX_INPUT}} caracteres se rechaza antes de leerla.

### ¿Qué significa ? en una expresión cron? {#faq.question}

`?` significa cualquier día, y deja la elección del día al otro campo de día. Solo lo admiten los dos campos de día, y
solo como campo entero: si no, la herramienta dice {{ui:errors.questionDaysOnly}} o {{ui:errors.questionWhole}}. Quartz
lo exige en exactamente uno de ellos: {{ui:errors.quartzNeedsQuestion}} cuando ninguno lo tiene, y
{{ui:errors.quartzOneQuestion}} cuando lo tienen los dos. En Unix cron y en cron con segundos, `?` se lee como `*`.

### ¿Qué significan 5, 6 y 7 campos? {#faq.fields}

Cinco campos son Unix cron: minuto, hora, día del mes, mes y día de la semana
([POSIX crontab](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/crontab.html#tag_20_25_07)). Seis campos
ponen los segundos primero, como hace Spring. Quartz admite seis o siete: los segundos primero y un año opcional al
final. Con {{ui:options.dialect}} en {{ui:dialects.auto}}, seis campos se leen como Quartz cuando un campo de día es
`?`, y como cron con segundos si no; bajo el campo, la herramienta dice cómo leyó la expresión. Elige un dialecto para
leer la expresión solo con sus reglas: entonces admite solo su propio número de campos. Seis campos con el año al final
y sin segundos no son ninguno de estos: `0 12 * * ? *` dice {{ui:errors.questionDaysOnly}}.

### ¿El domingo es 0 o 7? {#faq.sunday}

Ambos, en Unix cron y en cron con segundos:
[POSIX crontab](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/crontab.html#tag_20_25_07) numera los días de
0 a 6 desde el domingo, y la herramienta toma también el 7 como domingo, así que `5-7` es de viernes a domingo. Quartz
numera los días desde 1 = domingo hasta 7 = sábado, y allí 0 está fuera de rango. Con seis o siete campos y un número en
el día de la semana, una nota dice cómo se leyó. Con segundos: {{ui:notes.secondsDowNumbers}} Quartz:
{{ui:notes.quartzDowNumbers}} Nombres como `MON` o `fri` significan el mismo día en todos los dialectos.

### ¿Cómo se combinan el día del mes y el día de la semana? {#faq.days}

Cuando los dos campos de día están definidos, un día que coincide con cualquiera de ellos es día de ejecución: es la
regla de cron ([POSIX crontab](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/crontab.html#tag_20_25_07)).
Así, `0 0 1 * MON` se ejecuta el día 1 de cada mes y todos los lunes, y la herramienta dice {{ui:notes.or}} Cuando uno de
los dos campos empieza por `*`, un día debe coincidir con ambos: `0 0 1 * */2` se ejecuta el día 1 solo si es domingo,
martes, jueves o sábado, y la herramienta dice {{ui:notes.andStar}} En Quartz un campo de día es siempre `?`, así que
decide el otro por sí solo.

### ¿Lee L, W y #? {#faq.special}

Sí, en todos los dialectos y en mayúsculas o minúsculas, cada uno como campo de día entero:

- `L` es el último día del mes, `L-3` tres días antes, `LW` el último día laborable (de lunes a viernes).
- `15W` es el día laborable más cercano al 15, nunca de otro mes: cuando el 1 es sábado, `1W` es el lunes 3.
- `FRIL` es el último viernes del mes y `MON#2` el segundo lunes. `MON#5` se ejecuta solo en los meses que tienen un
  quinto lunes.

En una lista con otros valores se rechazan: {{ui:errors.domWhole}} o {{ui:errors.dowWhole}}. `L` solo en el día de la
semana dice {{ui:errors.dowLAlone}}.

### ¿Cómo trata las zonas horarias y el horario de verano? {#faq.dst}

Las ejecuciones se cuentan en los relojes de la zona de {{ui:options.timeZone}}: {{facts.defaults.timeZone}} hasta que
elijas otra, con tu propia zona arriba de la lista. {{ui:buttons.copyRuns}} las copia como horas ISO 8601 con su
desplazamiento. Cuando cambian los relojes, la tabla marca las ejecuciones que se mueven, {{ui:runs.afterGap}} o
{{ui:runs.repeated}}, y dice: {{ui:runs.dst}} Una hora fija significa que ni el campo de minuto ni el de hora empiezan
por `*`. En Europe/Berlin, `30 2 * * *` se ejecuta a las 03:00 la noche en que los relojes se adelantan, y
`*/30 2 * * *` no se ejecuta esa noche.

### ¿Por qué dice que la expresión nunca se ejecuta? {#faq.never}

La herramienta busca ejecuciones día a día, hasta {{facts.limits.HORIZON_YEARS}} años por delante (un ciclo completo de
calendario), y cuando no encuentra ninguna dice por qué:

- Ningún mes elegido tiene ese día: `0 0 30 2 *` pide el 30 de febrero.
- El campo de año solo tiene años ya pasados.
- Ningún día coincide en absoluto: {{ui:noRuns.never years=HORIZON_YEARS}}

La descripción con palabras sigue mostrando lo que pide la expresión.

### ¿Puedo pegar una línea de un crontab? {#faq.crontab}

Sí. Cuando la sexta palabra es un comando o un nombre de usuario, y no un campo cron, la herramienta lee los cinco
primeros campos como Unix cron y dice {{ui:readAs.crontab}}. Las macros `@yearly`, `@annually`, `@monthly`, `@weekly`,
`@daily`, `@midnight` y `@hourly` se expanden a sus cinco campos, en mayúsculas o minúsculas. `@reboot` no tiene horas
que listar: {{ui:errors.reboot}}

### ¿Se envía la expresión a algún sitio? {#faq.sent}

No. La herramienta lee la expresión, la describe y calcula las ejecuciones en la pestaña del navegador; su código no
hace ninguna petición de red, así que funciona también sin conexión. Con Pro, el historial guarda en este navegador las
expresiones que escribiste o pegaste, con el dialecto, la zona horaria y el número de ejecuciones, en claro. Las
ejecuciones se calculan de nuevo cuando se abre una entrada.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
