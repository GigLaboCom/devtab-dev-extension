---
title: Conversor de JSON a CSV y de CSV a JSON
description: 'Convierte un array JSON en CSV para Excel o Google Sheets, y CSV de vuelta en JSON. Los números se respetan y la tabla no sale de tu ordenador.'
draft: true
keywords: [json a csv, csv a json, convertir json a csv, json a excel, conversor csv a json, tsv a json]
params:
  keyphrases: [json a csv, csv a json]
---

# De JSON a CSV y de CSV a JSON

{{facts.summary}}

{{media.demo}}

La herramienta JSON y CSV convierte un array JSON en una tabla que abre una hoja de cálculo, y un archivo CSV de vuelta
en JSON. Funciona en la pestaña del navegador y sin conexión: los datos no se envían a ningún sitio.

Los números conservan los dígitos con que se escribieron, así que un id de 20 dígitos no se redondea. Las columnas siguen
el orden en que aparecen las claves por primera vez, y un objeto anidado se convierte en columnas con nombres con puntos,
como `address.city`.

## Cómo funciona {#how}

Elige {{ui:history.kinds.to-csv}} o {{ui:history.kinds.to-json}}, luego pega el texto o abre un archivo con
{{ui:options.openFile}}. Un archivo `.json` cambia a {{ui:history.kinds.to-csv}}, uno `.csv` o `.tsv` a
{{ui:history.kinds.to-json}}. El resultado aparece al instante. Bajo la entrada, la herramienta dice si es válida o
nombra la línea y la columna del primer error. Las notas bajo el resultado dan el tamaño de la tabla y dicen qué no puede
conservar CSV.

{{ui:options.swap}} pone el resultado en la entrada y da la vuelta a la dirección, con el mismo delimitador. Una entrada
de hasta {{facts.limits.LIVE_INPUT}} caracteres se convierte con cada cambio; una mayor espera a {{ui:options.run}} y se
convierte en un worker en segundo plano. La herramienta admite hasta {{facts.limits.MAX_INPUT}} caracteres.

## Paso a paso {#steps}

### De JSON a CSV y de vuelta {#tour.main}

1. Pega un array JSON: cada clave es una columna, las anidadas con puntos. {#step.main.paste}
2. Elige {{ui:delimiters.semicolon}} para una hoja que lee comas decimales. {#step.main.delimiter}
3. {{ui:options.swap}} devuelve el CSV a JSON. {#step.main.swap}
4. {{ui:options.nest}} reconstruye el objeto anidado. {#step.main.nest}

### Abrir un archivo CSV de una hoja de cálculo {#tour.file}

1. Abre un CSV: se halla el delimitador y un código postal conserva su cero inicial. {#step.file.open}
2. Sin {{ui:options.detectTypes}}, todo valor sigue siendo una cadena. {#step.file.types}

## Ajustes {#settings}

{{facts.settings}}

- En qué dirección convierte la herramienta. Abrir un archivo la elige solo para esa visita. {#setting.direction}
- En {{ui:history.kinds.to-csv}}, escribe los nombres de columna como primera línea. En {{ui:history.kinds.to-json}}, lee
  la primera línea como los nombres; sin esto, cada fila se convierte en un array. {#setting.header}
- El carácter entre los campos del CSV que escribe la herramienta. {#setting.csvDelimiter}
- Convierte un objeto anidado en columnas con nombres con puntos. Desactivado, el objeto se escribe en una celda como
  texto JSON. {#setting.csvFlatten}
- Qué termina cada línea del CSV. CRLF es lo que pide el estándar CSV (RFC 4180). {#setting.csvNewline}
- Pone todos los campos entre comillas, no solo los que lo necesitan. {#setting.csvQuoteAll}
- Una celda que empieza por = + - @ o un tabulador lleva un ' delante, para que una hoja de cálculo la muestre como texto
  y no la ejecute como fórmula. {#setting.csvProtectFormulas}
- Añade una marca de orden de bytes al principio del archivo guardado, para que Excel lo lea como UTF-8.
  {{kit:copy.copy}} no cambia. {#setting.csvBom}
- El delimitador del CSV que lee la herramienta. {{ui:delimiters.auto}} lo halla a partir del texto y dice cuál eligió.
  {#setting.jsonDelimiter}
- Escribe números y true o false como valores JSON. Un número con cero inicial, como 01234, sigue siendo una cadena.
  {#setting.jsonDetectTypes}
- En qué se convierte una celda vacía: null, una cadena vacía o ninguna clave. {#setting.jsonEmpty}
- Convierte una columna como `address.city` en un objeto anidado. {#setting.jsonNest}
- Cómo se sangra el resultado JSON, o una línea sin espacios. {#setting.jsonIndent}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Desde la pestaña nueva {#new-tab}

{{facts.newTab}}

## Preguntas y respuestas {#faq}

### ¿Qué JSON puede convertir en CSV? {#faq.shapes}

- Un array de objetos: cada objeto es una fila, y las columnas son todas sus claves, en el orden en que cada clave
  aparece por primera vez. Una clave que una fila no tiene es una celda vacía.
- Un objeto: una fila.
- Un array de arrays: cada array es una fila tal cual, y las filas pueden tener longitudes distintas.
- Un array de valores simples: una columna llamada `value`.

Cualquier otro JSON, como un número en la raíz, dice {{ui:reasons.rootShape}}. Los elementos del array deben ser todos del
mismo tipo; cuando uno difiere, la herramienta nombra el tipo del primer elemento y del que difiere, con su línea y
columna. Un array vacío dice {{ui:notes.emptyArray}}

### ¿Cómo se convierten los objetos y arrays anidados? {#faq.nested}

Con {{ui:options.flatten}} activado, un objeto anidado se convierte en columnas con nombres con puntos, en todos los
niveles: `address.city`, `address.geo.lat`. Un array va en una celda como texto JSON compacto, como `["a","b"]`, y lo
mismo un objeto vacío `{}`. Con {{ui:options.flatten}} desactivado, un objeto anidado también es texto JSON en una
celda. Una fila que tiene a la vez una clave con punto, como `"a.b"`, y un objeto anidado que da la misma columna es un
error, porque una fila no puede tener dos valores para una columna.

Al volver, {{ui:options.nest}} convierte las columnas con puntos de nuevo en objetos anidados. El texto JSON de un array
se lee de vuelta como cadena.

### ¿Qué significan los mensajes de error? {#faq.messages}

Cada error nombra la línea y la columna; púlsalo para poner el cursor ahí.

- {{ui:reasons.unclosedQuote}}: un campo que empieza por `"` no tiene comilla de cierre, así que el resto del archivo
  sería un solo campo. El lugar nombrado es la comilla de apertura.
- {{ui:reasons.textAfterQuote}}: en CSV una comilla dentro de un campo entrecomillado se escribe dos veces
  ([RFC 4180, sección 2](https://www.rfc-editor.org/rfc/rfc4180.html#section-2), regla 7).
- Una fila con más campos que la fila de encabezado es un error al comienzo de esa fila. Una fila con menos campos no lo
  es: sus celdas que faltan quedan vacías, y una nota cuenta esas filas.
- Una clave repetida en un objeto del JSON: una fila no puede tener dos valores para una columna
  ([RFC 8259, sección 4](https://www.rfc-editor.org/rfc/rfc8259.html#section-4)).
- Con {{ui:options.nest}} activado, una columna como `a` junto a `a.b`: `a` sería a la vez un valor y un objeto.
- El JSON que no es válido recibe los mismos mensajes que {{tool:json}}.

### ¿Cómo elige el delimitador? {#faq.delimiter}

El CSV que escribe usa {{ui:options.delimiter}}: {{facts.defaults.csvDelimiter}} por defecto, o
{{ui:delimiters.semicolon}}, {{ui:delimiters.tab}} o {{ui:delimiters.pipe}}. Un campo se entrecomilla cuando contiene ese
delimitador, una comilla o un salto de línea, así que con {{ui:delimiters.semicolon}} una coma decimal como `1,5` no
necesita comillas.

Al leer CSV con {{ui:delimiters.auto}}, la herramienta lee los primeros registros con cada uno de los cuatro. Un
delimitador sirve cuando todos esos registros tienen el mismo número de campos, al menos dos; gana el que da más campos.
Una nota nombra el delimitador que eligió. Cuando ninguno sirve, dice {{ui:notes.fallback}} Un archivo `.tsv` se lee con
{{ui:delimiters.tab}}.

### ¿Por qué un número sigue siendo una cadena en el JSON? {#faq.types}

Con {{ui:options.detectTypes}} activado, una celda se convierte en número JSON solo cuando está escrita como número JSON
([RFC 8259, sección 6](https://www.rfc-editor.org/rfc/rfc8259.html#section-6)). Así, `007` y un código postal como
`01234` conservan su cero inicial como cadenas, y lo mismo `+1`, `1,5`, `.5`, `1 000` y las fechas. `true` y `false`,
también como `True`, `TRUE`, `False` y `FALSE`, se convierten en true y false de JSON; el texto `null` sigue siendo una
cadena. Un número se copia con sus dígitos tal como están escritos, así que un id de 20 dígitos no se redondea. Con
{{ui:options.detectTypes}} desactivado, toda celda es una cadena.

### ¿De CSV y de vuelta obtengo el mismo JSON? {#faq.roundtrip}

No siempre, y la herramienta dice qué será distinto: una nota bajo el CSV lista lo que CSV no conserva.

- `null`, una cadena vacía y una clave que falta se convierten en una celda vacía. Al volver, {{ui:options.emptyCells}}
  decide en qué se convierte una celda vacía: {{ui:empties.null}}, {{ui:empties.string}} o {{ui:empties.omit}}.
- Una cadena que parece un número o true o false, como `"42"`, se lee de vuelta como tal.
- Un array, o un objeto con {{ui:options.flatten}} desactivado, se lee de vuelta como una cadena de texto JSON.
- El anidamiento vuelve solo con {{ui:options.nest}}.
- Una clave vacía se convierte en una columna sin nombre, que se lee de vuelta como `column_N`.

### ¿Qué hace {{ui:options.bom}}? {#faq.bom}

Pone una marca de orden de bytes, U+FEFF, al principio del archivo que escribe {{ui:options.save}}, que marca el texto
como UTF-8 ([RFC 3629, sección 6](https://www.rfc-editor.org/rfc/rfc3629.html#section-6)). {{kit:copy.copy}} copia el
texto sin ella. Al abrir un archivo, la herramienta lee solo UTF-8; un archivo en otra codificación dice
{{ui:status.notUtf8}} Una marca de orden de bytes al principio de un CSV o un JSON se omite.

### ¿Qué tamaño de archivo admite? {#faq.limits}

Hasta {{facts.limits.MAX_INPUT}} caracteres; por encima, {{ui:status.tooLarge max=MAX_INPUT}} Un archivo de más bytes que
eso no se lee: {{ui:status.fileTooLarge max=MAX_INPUT}} Una entrada de hasta {{facts.limits.LIVE_INPUT}} caracteres se
convierte con cada cambio. Una mayor dice {{ui:status.large}} y se convierte en un worker en segundo plano. Un JSON
anidado a más de {{facts.limits.MAX_DEPTH}} niveles se rechaza, y también un nombre de columna con puntos de tantos
niveles con {{ui:options.nest}} activado.

### ¿Se envían mis datos a algún sitio? {#faq.sent}

No. La herramienta convierte en la pestaña del navegador, y su código no hace ninguna petición de red, así que funciona
también sin conexión. Con Pro, el historial guarda en este navegador tablas de hasta {{facts.limits.LIVE_INPUT}}
caracteres, en claro: una contraseña maestra no las cifra. Una tabla mayor no se guarda en absoluto, ni siquiera sus
opciones.

### ¿Qué estándares sigue? {#faq.standards}

La [RFC 4180](https://www.rfc-editor.org/rfc/rfc4180.html) para CSV: un campo con el delimitador, una comilla o un salto
de línea se entrecomilla, una comilla dentro se duplica, y las líneas terminan con {{facts.defaults.csvNewline}} salvo
que elijas LF en {{ui:options.lineBreaks}}. Al leer, también acepta líneas que terminan en LF o CR solos, omite las
líneas en blanco y conserva los espacios alrededor de un valor como parte de él.
La [RFC 8259](https://www.rfc-editor.org/rfc/rfc8259.html) para JSON.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
