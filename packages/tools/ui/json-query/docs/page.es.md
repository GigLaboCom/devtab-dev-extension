---
title: Probador de JSONPath (RFC 9535)
description: 'Ejecuta una consulta JSONPath (RFC 9535) sobre un documento JSON en una pestaña: cada coincidencia con su ruta y su valor tal cual. Nada sale de tu equipo.'
draft: true
keywords: [jsonpath, probador de jsonpath, evaluador de jsonpath, consulta json, rfc 9535, filtro jsonpath, extraer de json]
params:
  keyphrases: [probador de jsonpath, evaluador de jsonpath]
---

# Probador de JSONPath (RFC 9535)

{{facts.summary}}

{{media.demo}}

JSON Query ejecuta una consulta JSONPath sobre un documento JSON y lista cada nodo que selecciona: su ruta normalizada y
su valor. El lenguaje de consulta es el que define la RFC 9535, con sus cinco funciones: length(), count(), match(),
search() y value(). La herramienta funciona en la pestaña del navegador y sin conexión: el documento no se envía a
ningún sitio.

Los valores se muestran como los escribe el documento. Los números se comparan con exactitud, así que un id de 20 dígitos
ni se redondea ni se confunde con su vecino, y una clave repetida se conserva.

## Cómo funciona {#how}

Pega un documento en {{ui:fields.document}} y escribe una consulta en {{ui:fields.query}}. No hay botón que pulsar: la
consulta se ejecuta un momento después de que dejas de escribir, y {{ui:fields.results}} lista los nodos en el orden que
da la RFC 9535, cada uno con su {{ui:table.path}} y su {{ui:table.value}} en una línea.

La consulta se comprueba con cada tecla. Un error nombra su posición, el lugar se marca bajo el campo, y un clic en el
mensaje lo selecciona. Hasta que la consulta vuelva a ser válida, se quedan los resultados de la última consulta válida,
y la línea sobre ellos lo dice.

{{ui:options.copyValues}} copia cada valor como un array JSON con sangría de dos espacios; {{ui:options.copyPaths}} copia
las rutas, una por línea. Ambos toman todos los resultados, no solo las filas mostradas. Los iconos de cada fila copian
una ruta o un valor.

La consulta se ejecuta en un worker en segundo plano, así que la página sigue respondiendo. Una consulta que tarda más de
{{facts.limits.TIMEOUT_MS}} ms se detiene; un botón junto al mensaje la ejecuta una vez más con un límite mayor.

## Paso a paso {#steps}

### Seleccionar valores de un documento {#tour.main}

1. Pega un documento JSON en {{ui:fields.document}}. {#step.main.document}
2. Escribe una consulta: cada coincidencia sale con ruta y valor. {#step.main.query}
3. Un filtro conserva lo que pasa una prueba: libros de menos de 10. {#step.main.filter}
4. {{ui:options.copyValues}} copia cada valor como un array JSON. {#step.main.copy}

### Números grandes, comparados con exactitud {#tour.exact}

{{media.shot.exact}}

1. Los ids difieren solo en la última cifra. {#step.exact.document}
2. El filtro elige uno, y una nota dice que los números se conservan tal cual. {#step.exact.query}
3. El valor copiado es el número tal cual, sin redondear. {#step.exact.copy}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Desde la pestaña nueva {#new-tab}

{{facts.newTab}}

## Preguntas y respuestas {#faq}

### ¿Qué lenguaje de consulta usa? {#faq.language}

JSONPath tal como lo define la [RFC 9535](https://www.rfc-editor.org/rfc/rfc9535.html), el estándar completo: su
gramática, las reglas de los argumentos de las funciones
([sección 2.4.3](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.4.3)) y sus cinco funciones, length(), count(),
match(), search() y value(). La herramienta pasa todos los casos de la suite de pruebas de conformidad de la RFC 9535,
las consultas válidas y las no válidas. No lee ningún otro lenguaje de consulta: un filtro de jq o una expresión de
JMESPath es un error. El documento es JSON estricto ([RFC 8259](https://www.rfc-editor.org/rfc/rfc8259.html)).

### ¿Cómo filtro por un valor? {#faq.filter}

Con un selector de filtro, `[?…]` ([RFC 9535, sección 2.3.5](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.3.5)):
`$.store.book[?@.price < 10]` conserva los libros de menos de 10, y `@` es el elemento que se prueba. Una cadena va entre
comillas simples o dobles: `[?@.author == 'Tolkien']`. Las condiciones se unen con `&&` y `||`, `!` niega y los
paréntesis agrupan, así que la forma antigua `[?(@.price < 10)]` también funciona. `[?@.isbn]` conserva los elementos que
tienen la clave, `[?!@.isbn]` los que no. No hay operador `contains` ni `in`: `[?search(@.title, 'Ring')]` halla una parte
de una cadena, y `[?@.tags[?@ == 'red']]` conserva los elementos cuyo array contiene el valor. Los valores de tipos
distintos nunca son iguales: `13 == '13'` es falso.

### ¿Por qué no puedo comparar @.* o @..price en un filtro? {#faq.singular}

Una comparación toma un valor a cada lado, así que la RFC 9535 permite solo una consulta que seleccione como mucho un
nodo: nombres e índices, como `@.price` o `@[0]`
([sección 2.3.5.1](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.3.5.1)). Un comodín, `..`, un fragmento o una
lista de selectores puede seleccionar varios, y la herramienta dice {{ui:errors.notComparable}}. Para probar si alguno
coincide, anida un filtro: `[?@.tags[?@ == 'red']]`. Para probar cuántos hay, usa count(): `[?count(@.tags[*]) > 2]`.

### ¿Qué significan los mensajes de error? {#faq.messages}

La herramienta nombra la posición del primer error y la marca bajo el campo. Los más frecuentes:

- {{ui:errors.useEq}}: `=` solo no es un operador, ni tampoco el `=~` de otras bibliotecas JSONPath; un patrón va en
  match() o search().
- {{ui:errors.useAnd}} y {{ui:errors.useOr}}: `&` y `|` solos no son operadores.
- {{ui:errors.dollarStart}}: toda consulta empieza por `$`.
- {{ui:errors.atOutsideFilter}}
- {{ui:errors.literalsLowercase}}
- {{ui:errors.literalAlone}}
- {{ui:errors.notComparison}}
- {{ui:errors.spacesBefore}} y {{ui:errors.spacesAfter}}: la RFC 9535 no permite espacios alrededor de una consulta.

Hasta que la consulta vuelva a ser válida, se quedan los resultados de la última consulta válida.

### ¿Cómo obtengo la longitud de un array o cuento las coincidencias? {#faq.count}

Una consulta JSONPath selecciona nodos del documento; no calcula un número. La herramienta dice cuántos resultados da una
consulta, así que `$.store.book[*]` muestra el número de libros. length() y count() funcionan dentro de un filtro:
`[?length(@.tags) > 2]` conserva los elementos con más de dos etiquetas
([RFC 9535, secciones 2.4.4 y 2.4.5](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.4.4)). `$.store.book.length`
no es la longitud: selecciona un miembro llamado `length`, y no da resultados si no lo hay.

### ¿Cómo obtengo el último elemento de un array? {#faq.last}

Con un índice negativo: `$.store.book[-1]` es el último libro, `[-2]` el anterior. Un fragmento toma varios: `[-2:]` son
los dos últimos, `[0:3]` los tres primeros
([RFC 9535, secciones 2.3.3 y 2.3.4](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.3.3)). La expresión de script
`[(@.length-1)]` de artículos antiguos sobre JSONPath no forma parte de la RFC 9535: la herramienta dice que esperaba un
selector ahí.

### ¿Cómo selecciono una clave con un punto o un espacio, o veo los nombres de las claves? {#faq.names}

Escribe el nombre entre corchetes y comillas: `$['a.b']`, `$['first name']`; dentro de las comillas los escapes son los
de una cadena JSON ([RFC 9535, sección 2.3.1](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.3.1)). La RFC 9535
selecciona valores, no nombres, así que no hay un selector de nombres de clave como `~`. En su lugar, la {{ui:table.path}}
de cada resultado termina con su nombre: `$.config.*` lista los miembros de `config`, y {{ui:options.copyPaths}} copia sus
rutas, una por línea. Las rutas son las rutas normalizadas de la
[sección 2.7](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.7), como `$['store']['book'][0]`.

### ¿Por qué match() con \d no halla nada? {#faq.regex}

match() y search() toman una I-Regexp ([RFC 9485](https://www.rfc-editor.org/rfc/rfc9485.html)), un pequeño lenguaje de
patrones que toda implementación de JSONPath puede ejecutar igual. No tiene `\d`, `\w` ni `\s`, ni grupos `(?:…)`, ni
cuantificadores perezosos. Un patrón fuera de él no es un error: la función es falsa para todos los nodos, y una nota bajo
la consulta nombra el motivo, como {{logic:\d is not part of it (write [0-9])}}. match() prueba la cadena entera y
search() cualquier parte de ella
([RFC 9535, secciones 2.4.6 y 2.4.7](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.4.6)); `.` coincide con
cualquier carácter salvo un salto de línea.

### ¿Qué tamaño de documento admite? {#faq.limits}

Hasta {{facts.limits.MAX_DOCUMENT}} caracteres; por encima, la herramienta dice
{{ui:status.documentTooLong max=MAX_DOCUMENT}} Una consulta tiene hasta {{facts.limits.MAX_QUERY}} caracteres y hasta
{{facts.limits.MAX_NESTING}} niveles de profundidad. Se muestran los primeros {{facts.limits.MAX_ROWS}} resultados; los
botones de copiar toman todos, hasta {{facts.limits.MAX_COPY}} caracteres. Una consulta que selecciona más de
{{facts.limits.MAX_NODES}} nodos se detiene con un mensaje, y una que se ejecuta más de {{facts.limits.TIMEOUT_MS}} ms se
detiene: un botón junto al mensaje la ejecuta una vez más con un límite de {{facts.limits.LONG_TIMEOUT_MS}} ms.

### ¿Se envía a algún sitio el JSON que pego? {#faq.sent}

No. La consulta se ejecuta en un worker en segundo plano de la pestaña del navegador, y el código de la herramienta no
hace ninguna petición de red, así que funciona también sin conexión. Con Pro, el historial guarda el documento y la
consulta en este navegador, en claro: una contraseña maestra no los cifra.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
