---
title: Eliminar líneas duplicadas y ordenar
description: 'Eliminar líneas duplicadas y en blanco, ordenar, recortar, filtrar, numerar y unir una lista en la pestaña. Nueve pasos, un resultado; sin salir de tu PC.'
draft: true
keywords:
  [eliminar líneas duplicadas, ordenar líneas, quitar líneas duplicadas, orden natural, quitar líneas en blanco, recortar líneas, numerar líneas, unir líneas, contar repeticiones]
params:
  keyphrases: [ordenar líneas, quitar líneas duplicadas]
---

# Eliminar líneas duplicadas, ordenar y limpiar texto

{{facts.summary}}

{{media.demo}}

Lines toma una lista, como direcciones, ids, nombres de archivo o líneas de log, y la pasa por los pasos que actives:
dividir, recortar, filtrar, quitar líneas en blanco, tratar duplicados, ordenar, añadir prefijo y sufijo, numerar y unir.
Funciona en la pestaña del navegador, sin conexión: el texto no se envía a ningún sitio.

## Cómo funciona {#how}

Pega o escribe el texto en {{ui:panes.input}}. El resultado aparece en {{ui:panes.result}} al instante y sigue cada
cambio. Cada paso bajo {{ui:steps.title}} es una casilla con sus opciones; los pasos se aplican de arriba abajo, en el
orden que muestra la página. Con todos los pasos desactivados, el resultado es la entrada.

Los pasos que cambian el número de líneas, {{ui:steps.split}}, {{ui:steps.filter}}, {{ui:steps.blank}} y
{{ui:steps.duplicates}}, dicen cuántas líneas añadieron o quitaron. Bajo el resultado, la herramienta dice cuántas
líneas entraron y cuántas salieron. {{ui:panes.useAsInput}} pone el resultado en la entrada y desactiva todos los pasos,
para una segunda pasada en otro orden.

Un texto de hasta {{facts.limits.LIMITS.liveLines}} líneas y {{facts.limits.LIMITS.liveChars}} caracteres se procesa en
cada cambio. Uno mayor se procesa en un worker en segundo plano {{facts.limits.SETTLE_MS}} ms después del último
cambio, así que la página sigue respondiendo. La herramienta admite hasta {{facts.limits.LIMITS.maxLines}} líneas y
{{facts.limits.LIMITS.maxChars}} caracteres.

## Paso a paso {#steps}

### Limpia una lista de direcciones {#tour.main}

1. Pega una lista, un elemento por línea. {#step.main.paste}
2. {{ui:steps.trim}} quita los espacios de ambos extremos. {#step.main.trim}
3. {{ui:steps.duplicates}} quita las repeticiones y las cuenta. {#step.main.duplicates}
4. {{ui:steps.order}} ordena lo que queda de la A a la Z. {#step.main.order}

### Orden natural {#tour.natural}

{{media.shot.natural}}

1. Pega nombres de archivo. {#step.natural.paste}
2. {{ui:steps.order}} los ordena carácter a carácter: file10 antes que file2. {#step.natural.order}
3. {{ui:choices.sortBy.natural}} lee los números como números. {#step.natural.natural}

### Una lista para SQL {#tour.sql}

{{media.shot.joined}}

1. Pega ids, uno por línea. {#step.sql.paste}
2. Activa {{ui:steps.affix}}. {#step.sql.affix}
3. Pon una comilla en {{ui:options.prefix}}. {#step.sql.prefix}
4. Y otra en {{ui:options.suffix}}. {#step.sql.suffix}
5. {{ui:steps.join}}: la lista para un IN (…) de SQL. {#step.sql.join}

## Ajustes {#settings}

{{facts.settings}}

- Divide cada línea en un separador, así que una lista separada por comas pasa a tener un elemento por línea.
  {#setting.splitEnabled}
- El separador por el que corta {{ui:steps.split}}. {#setting.splitOn}
- El separador de {{ui:choices.splitOn.custom}}, tomado literalmente. {#setting.splitCustom}
- Quita espacios, tabuladores y otros caracteres en blanco en los extremos de cada línea. {#setting.trimEnabled}
- Qué extremos limpia {{ui:steps.trim}}. {#setting.trimEnds}
- También convierte cada serie de espacios dentro de una línea en un solo espacio. {#setting.trimCollapse}
- Conserva o quita las líneas que contienen un texto. El texto en sí no se guarda. {#setting.filterEnabled}
- Si {{ui:steps.filter}} conserva o quita las líneas que coinciden. {#setting.filterMode}
- Distingue mayúsculas de minúsculas cuando {{ui:steps.filter}} busca su texto. {#setting.filterMatchCase}
- Quita las líneas vacías y las que solo tienen espacios. {#setting.blankEnabled}
- Todas las líneas en blanco, o solo la segunda y las siguientes de cada serie. {#setting.blankMode}
- Encuentra líneas que se repiten en cualquier parte de la lista, no solo una junto a otra. {#setting.duplicatesEnabled}
- Qué conservar: la primera de cada línea, solo las líneas que se repiten, solo las que no, o cada línea una vez con el
  número de veces que aparece y un tabulador delante. {#setting.duplicatesMode}
- Trata Apple y apple como la misma línea. {#setting.duplicatesIgnoreCase}
- Trata como la misma línea las que solo se diferencian en espacios y tabuladores. {#setting.duplicatesIgnoreWhitespace}
- Ordena, invierte o mezcla las líneas. {#setting.orderEnabled}
- {{ui:choices.orderKind.sort}}, {{ui:choices.orderKind.reverse}} o {{ui:choices.orderKind.shuffle}}. Una mezcla se
  mantiene mientras editas otros pasos; {{ui:options.shuffleAgain}} saca una nueva. {#setting.orderKind}
- Cómo compara líneas {{ui:choices.orderKind.sort}}: como texto, con los números de dentro leídos como números, por el
  número del principio, por longitud o por punto de código Unicode (el orden de `LC_ALL=C sort`). Las líneas que
  comparan igual conservan su orden. {#setting.orderSort}
- Ordena desde el final: de la Z a la A, el número mayor primero. {#setting.orderDescending}
- Para {{ui:choices.sortBy.alphabetical}} y {{ui:choices.sortBy.natural}}: cuando dos líneas solo se diferencian en las
  mayúsculas, va primero la que tiene la mayúscula. {#setting.orderUppercaseFirst}
- Añade un texto antes y después de cada línea. {#setting.affixEnabled}
- El texto antes de cada línea, tomado literalmente. {#setting.affixPrefix}
- El texto después de cada línea, tomado literalmente. {#setting.affixSuffix}
- Pone un número al principio de cada línea. {#setting.numberEnabled}
- Lo que sigue al número. {#setting.numberFormat}
- El primer número. {#setting.numberStart}
- Alinea los números cuando tienen anchos distintos. {#setting.numberPad}
- Une todas las líneas en una, con un separador entre ellas. {#setting.joinEnabled}
- El separador que {{ui:steps.join}} pone entre las líneas. {#setting.joinWith}
- El separador de {{ui:choices.joinWith.custom}}, tomado literalmente. {#setting.joinCustom}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Preguntas y respuestas {#faq}

### ¿Quita duplicados sin ordenar, y no solo los contiguos? {#faq.duplicates}

{{ui:steps.duplicates}} encuentra una línea que se repite en cualquier parte de la lista, no solo junto a su gemela, y
conserva la primera de cada una en su sitio: el orden queda como estaba salvo que {{ui:steps.order}} también esté
activado. {{ui:options.ignoreCase}} y {{ui:options.ignoreWhitespace}} amplían lo que cuenta como la misma línea; se
conserva la primera grafía. Las líneas que se ven iguales pero se escriben con puntos de código distintos, como `é` en
un solo carácter o como `e` con un acento, cuentan como la misma. {{ui:choices.duplicatesMode.count}} escribe cada línea
una vez con el número de veces que aparece y un tabulador delante.

### ¿Por qué file10 va antes que file2? {#faq.natural}

{{ui:choices.sortBy.alphabetical}} compara las líneas como texto, carácter a carácter, y `1` va antes que `2`.
{{ui:choices.sortBy.natural}} lee como números los números de dentro de una línea.

### ¿Qué diferencia hay entre los órdenes? {#faq.sort}

- {{ui:choices.sortBy.alphabetical}}: el orden de un diccionario, con el
  [`Intl.Collator`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Collator) del
  navegador configurado en inglés, así que es igual en cualquier idioma del navegador. Las mayúsculas y las minúsculas
  cuentan como la misma letra salvo que {{ui:options.uppercaseFirst}} esté activado.
- {{ui:choices.sortBy.natural}}: lo mismo, con los números de dentro de la línea leídos como números.
- {{ui:choices.sortBy.numeric}}: por el número del principio de la línea. Las líneas que no empiezan con un número van
  después de las demás, en su orden, en cualquier sentido.
- {{ui:choices.sortBy.length}}: por el número de caracteres.
- {{ui:choices.sortBy.codepoint}}: por punto de código Unicode, el orden de `LC_ALL=C sort`: las mayúsculas antes que
  las minúsculas.

Las líneas que comparan igual conservan su orden. {{ui:choices.direction.descending}} invierte la comparación.

### ¿Conserva los finales de línea de Windows? {#faq.endings}

Una línea termina en `\r\n`, `\n` o un `\r` suelto, así que un texto de Windows, Linux o un Mac antiguo se lee igual. El
resultado tiene `\n` entre sus líneas; un salto de línea al final de la entrada se queda al final del resultado. U+2028,
U+2029, un salto de página y un tabulador vertical no terminan una línea.

### ¿La mezcla es aleatoria? {#faq.shuffle}

Sí. {{ui:choices.orderKind.shuffle}} es la mezcla de Fisher–Yates con el generador aleatorio criptográfico del
navegador ([`crypto.getRandomValues`](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues)): todos
los órdenes son igual de probables, y las líneas iguales no se mantienen juntas. Una mezcla se mantiene mientras editas
otros pasos; {{ui:options.shuffleAgain}} saca una nueva.

### ¿En qué orden se aplican los pasos? {#faq.order}

Siempre de arriba abajo, en el orden que muestra la página: {{ui:steps.split}}, {{ui:steps.trim}}, {{ui:steps.filter}},
{{ui:steps.blank}}, {{ui:steps.duplicates}}, {{ui:steps.order}}, {{ui:steps.affix}}, {{ui:steps.number}},
{{ui:steps.join}}. Así, las líneas se recortan antes de buscar duplicados y se ordenan antes de numerarse. Para otro
orden, pulsa {{ui:panes.useAsInput}}: el resultado pasa a ser la entrada, todos los pasos se desactivan y puedes hacer
una segunda pasada.

### ¿Puede {{ui:steps.filter}} aceptar una expresión regular? {#faq.filter}

No. {{ui:steps.filter}} conserva o quita las líneas que contienen su texto tal como está escrito, con mayúsculas y
minúsculas iguales salvo que {{ui:options.matchCase}} esté activado. {{tool:regexp}} prueba una expresión regular.

### ¿Cuánto texto admite? {#faq.limits}

Hasta {{facts.limits.LIMITS.maxLines}} líneas y {{facts.limits.LIMITS.maxChars}} caracteres; también se rechaza una
división que daría más líneas. Hasta {{facts.limits.LIMITS.liveLines}} líneas y {{facts.limits.LIMITS.liveChars}}
caracteres se procesan en cada cambio. Un texto mayor se procesa en un worker en segundo plano
{{facts.limits.SETTLE_MS}} ms después del último cambio, así que la página sigue respondiendo.

### ¿Se envía mi texto a algún sitio? {#faq.sent}

No. Los pasos se ejecutan en la pestaña del navegador, el código de la herramienta no hace ninguna petición de red y
funciona sin conexión. Con Pro, el historial guarda las líneas en este navegador, en claro: una contraseña maestra no
las cifra.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
