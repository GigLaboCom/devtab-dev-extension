---
title: Conversor de YAML a JSON y de JSON a YAML
description: 'Convierte YAML a JSON y JSON a YAML en una pestaña. Los errores nombran línea y columna, los anclajes se expanden y nada de lo que pegas sale de tu ordenador.'
draft: true
keywords: [yaml a json, json a yaml, conversor de yaml, validador de yaml, analizador de yaml, convertir yaml]
params:
  keyphrases: [yaml a json, json a yaml]
---

# Conversor de YAML a JSON y de JSON a YAML

{{facts.summary}}

{{media.demo}}

La herramienta YAML y JSON convierte YAML a JSON y JSON a YAML mientras escribes. Lee YAML 1.2 o 1.1, expande anclajes y
claves de combinación, convierte varios documentos YAML en un array JSON, y nombra la línea y la columna de un error.

Funciona en la pestaña del navegador, en un worker en segundo plano, y sin conexión: el texto no se envía a ningún sitio.
Los números se quedan como están escritos, así que un id de 20 dígitos no se redondea, y las claves conservan su orden.

## Cómo funciona {#how}

Elige la dirección arriba, luego pega o escribe en el panel izquierdo, o abre un archivo .yaml, .yml o .json con
{{ui:options.openFile}}. El resultado aparece a la derecha, y la línea bajo la entrada dice si el texto es válido. Un
error nombra su línea y columna; púlsalo para poner el cursor ahí.

Una entrada de hasta {{facts.limits.LIVE_INPUT}} caracteres se convierte mientras escribes. Una mayor espera a
{{ui:options.run}} (Ctrl+Enter), y {{ui:options.cancel}} la detiene. La herramienta admite hasta
{{facts.limits.MAX_INPUT}} caracteres.

JSON no tiene comentarios, anclajes, etiquetas ni estilos de YAML. Las notas bajo el resultado dicen qué no se trasladó,
que los alias se expandieron, cuántos documentos se convirtieron en un array y qué números no puede guardar con exactitud
un double de JavaScript.

De JSON a YAML, una cadena que un analizador YAML 1.1 leería como otra cosa, como «yes» u «on», se escribe entre comillas,
para que los analizadores antiguos la lean de vuelta como la misma cadena.

{{ui:options.swap}} pone el resultado en la entrada y da la vuelta a la dirección. {{kit:copy.copy}} y {{ui:options.save}}
toman el resultado.

## Paso a paso {#steps}

### Convertir, minificar, intercambiar {#tour.main}

1. Pega YAML: se convierte en JSON mientras escribes. {#step.main.paste}
2. Elige {{ui:options.minified}} en {{ui:options.indent}} para JSON en una línea. {#step.main.minify}
3. {{ui:options.swap}} devuelve el resultado a YAML. {#step.main.swap}

### Anclajes y claves de combinación {#tour.anchors}

1. Cada alias se expande y cada clave de combinación se aplica; las claves propias del servicio ganan. {#step.anchors.merge}

### Un error {#tour.error}

{{media.shot.error}}

1. Una clave fuera de línea: la herramienta nombra la línea y la columna. {#step.error.indent}

## Ajustes {#settings}

{{facts.settings}}

- En qué dirección se convierte el texto. {{ui:options.swap}} le da la vuelta y se lleva el resultado. {#setting.direction}
- Cómo se lee YAML. YAML 1.1 lee yes, no, on y off como booleanos y 010 como número octal, como hacen los analizadores
  antiguos. Una directiva %YAML del documento gana a este ajuste. {#setting.version}
- La sangría del JSON en espacios, un tabulador, o {{ui:options.minified}}: una línea sin espacios. {#setting.jsonIndent}
- La sangría del YAML en espacios, de JSON a YAML. {#setting.yamlIndent}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Desde la pestaña nueva {#new-tab}

{{facts.newTab}}

## Preguntas y respuestas {#faq}

### ¿Por qué mi YAML no es válido? {#faq.invalid}

La herramienta nombra la línea y la columna del primer error, y cuántos más hay; púlsalo para poner el cursor ahí. El
mensaje es el del propio analizador YAML, en inglés. Las causas habituales:

- Un tabulador usado para sangrar: YAML sangra solo con espacios
  ([YAML 1.2.2, sección 6.1](https://yaml.org/spec/1.2.2/#61-indentation-spaces)).
- Claves de un mismo mapa que no empiezan en la misma columna.
- Un valor con `: ` dentro, como en `a: b: c`: pon ese valor entre comillas.
- Una comilla o un `[` que nunca se cierra.
- La misma clave dos veces en un mapa: las claves deben ser únicas
  ([YAML 1.2.2, sección 3.2.1.3](https://yaml.org/spec/1.2.2/#3213-node-comparison)).

### ¿Qué significan los errores propios de la herramienta? {#faq.errors}

Algunos YAML válidos no tienen forma JSON, y la herramienta se detiene en lugar de cambiar los datos:

- `.inf` y `.nan`: los números JSON son finitos ([RFC 8259, sección 6](https://www.rfc-editor.org/rfc/rfc8259.html#section-6)).
- {{ui:errors.complexKey}}
- Dos claves que difieren en YAML pero son el mismo texto en JSON, como `1` y `"1"`.
- Un alias sin un anclaje antes, o uno que apunta al nodo que lo contiene: JSON no tiene ciclos.
- {{ui:errors.mergeNeedsMaps}}
- Un valor que no encaja en su etiqueta, como `!!int "abc"`.
- Alias que se expanden a demasiados nodos: la herramienta lo toma por una bomba de alias y se detiene.

De JSON a YAML, el JSON se lee estrictamente: {{logic:trailing comma}} o {{logic:comments are not allowed in JSON}} lo
detienen, y una clave repetida se rechaza, porque YAML exige claves únicas.

### ¿Por qué yes se convierte en true, o 010 en 8? {#faq.booleans}

Depende de {{ui:options.version}}. YAML 1.2, el predeterminado, lee como booleanos solo `true` y `false` ([YAML 1.2.2,
sección 10.3.2](https://yaml.org/spec/1.2.2/#1032-tag-resolution)): `yes`, `no`, `on`, `off` y `y` se quedan como cadenas,
`010` es el número 10 y `0o10` es 8. YAML 1.1, que siguen muchos analizadores antiguos, lee `yes`, `no`, `on`, `off` e `y`
como booleanos ([booleanos de YAML 1.1](https://yaml.org/type/bool.html)), así que el código de país `NO` se convierte en
`false`; allí `010` es el número octal 8, `0b101` es 5 y `1:20` es 80. Una directiva `%YAML` del documento gana al ajuste.
Las claves se quedan como están escritas en ambas versiones, y un valor entre comillas es siempre una cadena. De JSON a
YAML, una cadena como `"yes"`, `"on"`, `"010"` o `"2024-01-15"` se escribe entre comillas, para que los analizadores YAML
1.1 y 1.2 la lean de vuelta como la misma cadena.

### ¿Cambiará mis números, fechas o el orden de las claves? {#faq.numbers}

No. Los números se copian como están escritos: `12345678901234567890` no se redondea, `1.50` sigue siendo `1.50` y `1e400`
se queda como está. Cuando un número no se puede guardar exactamente en un double, una nota dice que `JSON.parse` en
JavaScript lo cambiaría. Un número escrito en una forma que JSON no tiene se reescribe dígito a dígito: `0x1F` se
convierte en `31` y `.5` en `0.5`. Las claves conservan su orden, también las que parecen números. Las fechas como
`2024-01-15` siguen siendo cadenas en ambas versiones de YAML.

### ¿Cómo se convierten las cadenas de varias líneas? {#faq.multiline}

Como dicen los estilos de bloque de YAML ([YAML 1.2.2, sección 8.1](https://yaml.org/spec/1.2.2/#81-block-scalar-styles)):
`|` conserva cada salto de línea, así que la cadena JSON lleva `\n` entre las líneas; `>` pliega las líneas en una, unidas
por espacios; `|-` quita el salto de línea del final. De JSON a YAML, una cadena de varias líneas se escribe como un
bloque `|`, y una línea larga nunca se parte.

### ¿Cómo se convierten los anclajes, alias y claves de combinación? {#faq.anchors}

JSON no tiene referencias, así que cada alias `*name` se convierte en una copia del nodo que marca su anclaje `&name`
([YAML 1.2.2, sección 3.2.2.2](https://yaml.org/spec/1.2.2/#3222-anchors-and-aliases)), y cada clave de combinación `<<`
([clave de combinación](https://yaml.org/type/merge.html)) se aplica en ambas versiones de YAML: las claves propias del
mapa ganan a las combinadas, y en `<<: [*a, *b]` gana el mapa anterior. Una nota dice {{ui:notes.aliasesExpanded}}

### ¿Qué se pierde cuando YAML se convierte en JSON? {#faq.lost}

{{ui:notes.lostInJson}} Una etiqueta del propio YAML, como `!!str` o `!!int`, se aplica. Una etiqueta personalizada, como
`!Ref` o `!Sub` en una plantilla de CloudFormation, se descarta y su valor se conserva como YAML simple; una nota nombra la
primera con su línea y columna. `!!binary` se queda como su texto Base64. Varios documentos separados por `---` se
convierten en un array JSON con un elemento por documento, y un documento vacío es `null`. Un texto con solo comentarios
da {{ui:messages.noDocument}}

### ¿Es JSON un YAML válido? {#faq.json}

Sí en YAML 1.2, que se hizo un superconjunto estricto de JSON
([YAML 1.2.2, sección 1.2](https://yaml.org/spec/1.2.2/#12-yaml-history)): JSON pegado en YAML → JSON se convierte tal
cual. En el otro sentido, el YAML escrito desde JSON lo leen como los mismos datos los analizadores YAML 1.2 y YAML 1.1.

### ¿Qué tamaño de archivo puede convertir? {#faq.limits}

Hasta {{facts.limits.MAX_INPUT}} caracteres, o un archivo de tantos bytes; por encima, la herramienta dice
{{ui:messages.tooLarge max=MAX_INPUT}} Un archivo mayor: {{ui:messages.fileTooLarge max=MAX_INPUT}} Hasta
{{facts.limits.LIVE_INPUT}} caracteres se convierten mientras escribes. Una entrada mayor dice {{ui:messages.large}} y
{{ui:options.cancel}} detiene una conversión en curso. Un anidamiento de más de {{facts.limits.MAX_DEPTH}} niveles la
detiene. Un resultado demasiado grande para mostrarse se resume por su tamaño y sus líneas; {{kit:copy.copy}} y
{{ui:options.save}} siguen tomándolo entero.

### ¿Se envía a algún sitio el YAML que pego? {#faq.sent}

No. La conversión se ejecuta en un worker en segundo plano en la pestaña del navegador, su código no hace ninguna petición
de red, y funciona sin conexión. Un archivo que abres se lee en la pestaña y debe ser UTF-8: {{ui:messages.notUtf8}} Con
Pro, el historial guarda en este navegador lo que conviertes, en claro: una contraseña maestra no lo cifra, así que los
secretos de un archivo de configuración se guardan tal como están escritos.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
