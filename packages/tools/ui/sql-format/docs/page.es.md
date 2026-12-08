---
title: Formatear SQL para 14 dialectos
description: 'Formatear SQL para leerlo: una cláusula por línea, palabras clave en mayúsculas e indentación, 14 dialectos. Todo en la pestaña: no se envía nada.'
draft: true
keywords: [formatear sql, formateador sql, formatear sql, embellecedor de sql, formatear consulta sql, formateador postgresql, formateador mysql]
params:
  keyphrases: [formateador sql, formatear sql]
---

# Formatear SQL online: formateador para 14 dialectos

{{facts.summary}}

{{media.demo}}

El formateador de SQL dispone una consulta para leerla: cada cláusula en su propia línea, las columnas y condiciones
indentadas debajo, las palabras clave en las mayúsculas que elijas. Se ejecuta en la pestaña del navegador y funciona
sin conexión: la consulta no se envía nunca a ningún sitio, algo que importa cuando contiene nombres, datos o una
contraseña.

Cambia la disposición y nada más. Los comentarios se quedan donde estaban, y los nombres y las cadenas se conservan tal
como están escritos. El formateo no comprueba que la consulta sea válida: se puede dar formato a una consulta que la
base de datos rechazaría.

## Cómo funciona {#how}

Pega o escribe una consulta en el campo de la izquierda, o abre un archivo `.sql` con {{ui:options.openFile}}. La
consulta formateada aparece en {{ui:panes.formatted}} un momento después de la última edición. {{kit:copy.copy}} la
copia al portapapeles, {{ui:options.save}} la guarda como archivo.

Elige el {{ui:options.dialect}} que habla tu base de datos: el `::` de PostgreSQL, las comillas invertidas de MySQL o
los corchetes de SQL Server son errores en {{ui:dialects.standard}}. Cuando la consulta no se puede analizar, el mensaje
que aparece debajo indica la línea y la columna; púlsalo para llevar el cursor allí. Cuando la sintaxis es de otros
dialectos, el mensaje los nombra.

El formateo se ejecuta en un worker en segundo plano, así que la página sigue respondiendo. Una consulta de hasta
{{facts.limits.LIVE_INPUT}} caracteres se formatea mientras escribes; una mayor espera a {{ui:options.run}}
(Ctrl+Intro). La herramienta admite hasta {{facts.limits.MAX_INPUT}} caracteres.

## Paso a paso {#steps}

### Formatea una consulta {#tour.main}

1. Pega una consulta: una cláusula por línea, al instante. {#step.main.paste}
2. Elige {{ui:keywordCases.lower}} para palabras clave en minúsculas. {#step.main.lower}
3. {{ui:layouts.tabularLeft}} alinea las palabras clave en una columna. {#step.main.layout}
4. {{kit:copy.copy}} copia el resultado al portapapeles. {#step.main.copy}

### Un paréntesis sin cerrar {#tour.unclosed}

1. Un paréntesis sin cerrar: el mensaje indica la línea y la columna. {#step.unclosed.error}

### Elige el dialecto {#tour.dialect}

{{media.shot.dialect-error}}

1. {{ui:dialects.standard}} no tiene `::`; el mensaje nombra dialectos que sí. {#step.dialect.error}
2. Elige PostgreSQL en {{ui:options.dialect}}: la consulta se formatea. {#step.dialect.choose}

## Ajustes {#settings}

{{facts.settings}}

- El dialecto SQL de la consulta: qué palabras clave, comillas y operadores conoce el formateador. {#setting.dialect}
- Cómo se escriben las palabras clave y los tipos de datos. {{ui:keywordCases.preserve}} los deja como se escribieron.
  Los nombres de tablas, columnas y funciones no se cambian nunca. {#setting.keywordCase}
- Cuánto se indenta cada nivel: 2 o 4 espacios, o un tabulador. {{ui:indents.tab}} no se ofrece con una disposición
  tabular, que alinea con espacios. {#setting.indent}
- {{ui:layouts.standard}} pone el contenido de cada cláusula en las líneas de debajo. {{ui:layouts.tabularLeft}} y
  {{ui:layouts.tabularRight}} ponen las palabras clave en una columna propia, alineadas a la izquierda o a la derecha,
  y el contenido a su lado. {#setting.layout}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Desde la pestaña nueva {#new-tab}

{{facts.newTab}}

## Preguntas y respuestas {#faq}

### ¿Comprueba que mi SQL sea válido? {#faq.valid}

No: {{ui:panes.notChecked}} El formateador lee la consulta solo hasta donde necesita para disponerla. Una consulta que
la base de datos rechazaría, con una columna que no existe o incluso palabras que no son SQL, se formatea igualmente.
Solo lo detiene lo que no puede leer en el {{ui:options.dialect}} elegido, con un mensaje que indica la línea y la
columna.

### ¿Qué significan los mensajes de error? {#faq.errors}

Cada mensaje empieza con la línea y la columna; púlsalo para llevar el cursor allí.

- {{ui:errors.endsTooEarly}}: la consulta termina antes de que se cierre un paréntesis, un `CASE` o una sentencia.
- Un fragmento inesperado de la consulta, entre comillas: el formateador no puede leerlo aquí. Un paréntesis de cierre
  de más es `")"`; un `CASE` sin `END` se detiene en la palabra que le sigue; una cadena sin su comilla de cierre se
  muestra desde la comilla.
- {{ui:errors.unclosedComment}}: un comentario de bloque que nunca se cierra.
- Los paréntesis anidados a más de {{facts.limits.MAX_NESTING}} niveles de profundidad se rechazan antes de formatear,
  porque tardaría demasiado; {{ui:errors.tooDeep}} se dice cuando al formateador se le acaba la pila con un anidado
  profundo.
- {{ui:errors.changed}}: el resultado diferiría de tu consulta en algo más que espacios, saltos de línea y mayúsculas
  de las palabras clave, así que no se muestra.
- {{ui:messages.notUtf8}} Un archivo debe estar en UTF-8.

### ¿Por qué dice que el SQL estándar no tiene esta sintaxis? {#faq.dialect}

{{ui:dialects.standard}} no tiene la sintaxis de ninguna base de datos concreta. Cuando la consulta no se puede
analizar ahí y muestra un indicio de otro dialecto fuera de sus cadenas y comentarios, el mensaje nombra los dialectos
que puedes probar:

- una comilla invertida: {{logic:MySQL}}, {{logic:MariaDB}}, {{logic:BigQuery}}, {{logic:Spark}}, {{logic:ClickHouse}};
- `::`: {{logic:PostgreSQL}}, {{logic:Redshift}}, {{logic:DuckDB}}, {{logic:Snowflake}};
- un nombre entre corchetes: {{logic:SQL Server}};
- `#` al principio de una línea: {{logic:MySQL}}, {{logic:MariaDB}};
- `$1`: {{logic:PostgreSQL}}, {{logic:DuckDB}}.

Elige tu base de datos en {{ui:options.dialect}} y la consulta se formatea.

### ¿Qué dialectos de SQL admite? {#faq.dialects}

{{ui:dialects.standard}}, {{logic:PostgreSQL}}, {{logic:MySQL}}, {{logic:MariaDB}}, {{logic:SQLite}}, {{logic:SQL
Server}} (T-SQL), {{logic:Oracle PL/SQL}}, {{logic:BigQuery}}, {{logic:Snowflake}}, {{logic:Redshift}}, {{logic:Spark}},
{{logic:Trino}}, {{logic:DuckDB}} y {{logic:ClickHouse}}; {{facts.defaults.dialect}} por defecto. El dialecto decide
qué comillas, comentarios, operadores y palabras clave conoce el formateador. `#`, por ejemplo, inicia un comentario en
{{logic:MySQL}}, {{logic:MariaDB}}, {{logic:BigQuery}} y {{logic:ClickHouse}}, es un operador en {{logic:PostgreSQL}},
{{logic:SQL Server}} y {{logic:Redshift}}, y es un error en los demás. Los parámetros de la consulta se quedan como
están escritos: `?`, `:name`, `@name`, `$1`, o el `{id:UInt32}` de {{logic:ClickHouse}}.

### ¿Cambiará el formato mi consulta? {#faq.changes}

Solo su disposición y, salvo que elijas {{ui:keywordCases.preserve}}, las mayúsculas de las palabras clave y los tipos
de datos. Los comentarios se quedan donde estaban, un comentario de bloque de varias líneas sale byte por byte igual,
y las cadenas, los nombres entrecomillados y los números se conservan tal como están escritos. Los nombres de tablas,
columnas y funciones conservan sus mayúsculas. Antes de mostrar el resultado, se compara con tu consulta palabra por
palabra; si algo más difiere, la herramienta dice {{ui:errors.changed}} en su lugar. Los saltos de línea del
resultado son saltos de línea LF, mientras que un salto de línea dentro de una cadena se conserva como estaba.

### ¿En qué se diferencian las disposiciones y las mayúsculas de las palabras clave? {#faq.modes}

{{ui:layouts.standard}}, la predeterminada, pone cada cláusula en su propia línea y sus columnas y condiciones
indentadas debajo. {{ui:layouts.tabularLeft}} y {{ui:layouts.tabularRight}} ponen las palabras clave en una columna
propia, alineadas a la izquierda o a la derecha, con su contenido al lado; alinean con espacios, así que
{{ui:indents.tab}} no se ofrece con ellas. {{ui:options.keywordCase}} es {{facts.defaults.keywordCase}} por defecto, o
{{ui:keywordCases.lower}}, o {{ui:keywordCases.preserve}} para dejar las palabras clave como se escribieron. Una coma
se queda al final de su línea: no hay opción para poner las comas al principio.

### ¿Puede formatear varias sentencias a la vez? {#faq.statements}

Sí. Las sentencias separadas por `;` se disponen una tras otra, con una línea vacía entre ellas. En
{{logic:Oracle PL/SQL}}, las sentencias entre `BEGIN` y `END` se disponen cada una por su cuenta, sin indentarlas bajo
el bloque.

### ¿Puedo dejar una parte de una consulta como está? {#faq.disable}

Sí. El texto entre los comentarios `/* sql-formatter-disable */` y `/* sql-formatter-enable */` sale tal como está.

### ¿Qué tamaño de consulta admite? {#faq.limits}

Hasta {{facts.limits.MAX_INPUT}} caracteres; por encima, la herramienta dice {{ui:messages.tooLarge max=MAX_INPUT}} Una
consulta de hasta {{facts.limits.LIVE_INPUT}} caracteres se formatea mientras escribes. Una mayor dice
{{ui:messages.large}} El formateo se ejecuta en un worker en segundo plano, así que la página sigue respondiendo, y una
ejecución que tarda demasiado se detiene. Un resultado muy largo no se muestra en el campo, pero {{kit:copy.copy}} y
{{ui:options.save}} siguen tomándolo entero.

### ¿Se envía mi consulta a algún sitio? {#faq.sent}

No. La consulta se formatea en un worker de la pestaña del navegador, y el código de la herramienta no hace ninguna
petición de red, así que también funciona sin conexión. Con Pro, el historial guarda en este navegador la consulta, las
opciones y el resultado. Una consulta con una contraseña o una clave secreta escrita, como `IDENTIFIED BY` o
`PASSWORD '…'`, solo se guarda cifrada con una contraseña maestra, y no se guarda en absoluto sin ella o mientras el
historial está bloqueado. Los demás datos de una consulta se guardan como se escribieron.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
