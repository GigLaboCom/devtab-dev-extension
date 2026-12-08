---
title: Decodificar URL y codificar texto
description: 'Decodificar URL y codificar texto con porcentajes, dividir una URL en partes y leer sus parámetros como tabla o JSON. Funciona en la pestaña: no se envía nada.'
draft: true
keywords: [decodificar url, codificador de url, decodificador de url, codificación con porcentajes, urlencode, analizador de url, analizador de query string]
params:
  keyphrases: [codificador de url, decodificador de url, analizador de url]
---

# Decodificar URL, codificar y analizar URL

{{facts.summary}}

{{media.demo}}

La herramienta URL tiene tres modos. {{ui:options.encode}} codifica texto con porcentajes en UTF-8, {{ui:options.decode}}
convierte `%XX` de nuevo en caracteres, y {{ui:options.parse}} divide una URL en sus partes y lista los parámetros de su
consulta.

Funciona en la pestaña del navegador, sin conexión. Nada de lo que escribes se convierte en enlace, y no se abre ni se
descarga ninguna dirección.

## Cómo funciona {#how}

En {{ui:options.encode}} y {{ui:options.decode}}, escribe o pega en {{ui:panes.input}}; {{ui:panes.result}} cambia mientras
escribes. {{ui:options.swap}} mueve el resultado a la entrada y cambia entre los dos modos. Al decodificar, un `%` sin dos
dígitos hex detrás se deja como está, y los bytes que no son UTF-8 se convierten en U+FFFD; una línea bajo el resultado lo
dice.

En {{ui:options.parse}}, pega una URL en {{ui:panes.url}}. La herramienta la lee como lo hace el navegador y muestra
{{ui:parse.normalized}}, luego cada parte con su propio botón de copiar: un puerto por defecto se marca, y una ruta
codificada se muestra también decodificada. La consulta se decodifica en una tabla de nombres y valores, en su orden; un
nombre que se repite conserva todos sus valores. {{ui:parse.copyJson}} copia los parámetros como JSON, con los valores de
un nombre repetido en una lista. Un texto que no es una URL absoluta se rechaza con el motivo.

## Paso a paso {#steps}

### Analizar una URL {#tour.main}

1. Elige {{ui:options.parse}}. {#step.main.parse}
2. Pega una URL: cada parte tiene su propia fila. {#step.main.paste}
3. La consulta se decodifica: una fila por parámetro. {#step.main.query}
4. {{ui:parse.copyJson}}: un nombre repetido se convierte en lista. {#step.main.json}

### Codificar una URL {#tour.encode}

1. {{ui:options.styleComponent}} codifica también las barras y los dos puntos: el resultado cabe en un parámetro de
   consulta. {#step.encode.component}
2. {{ui:options.styleWhole}} los conserva y codifica el resto. {#step.encode.whole}

### Decodificar un valor de formulario {#tour.decode}

{{media.shot.plus-as-space}}

1. {{ui:options.decode}} convierte `%XX` de nuevo en caracteres. {#step.decode.mode}
2. Un signo más sigue siendo un signo más. {#step.decode.text}
3. Con {{ui:options.plusAsSpace}}, los signos más pasan a espacios, como en un formulario. {#step.decode.plus}

## Ajustes {#settings}

{{facts.settings}}

- {{ui:options.encode}}, {{ui:options.decode}} o {{ui:options.parse}}. {#setting.mode}
- Lo que {{ui:options.encode}} deja como está. {{ui:options.styleComponent}} conserva solo letras, dígitos y `-._~`, para
  un valor dentro de una URL. {{ui:options.styleForm}} escribe un espacio como `+`, como hace un formulario.
  {{ui:options.styleWhole}} conserva también los caracteres que construyen una URL, como `:/?&=#`, y los `%XX` que ya
  hay. {#setting.style}
- En el modo {{ui:options.decode}}, lee `+` como un espacio, como en los datos de un formulario. {#setting.plusAsSpace}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Desde la pestaña nueva {#new-tab}

{{facts.newTab}}

## Preguntas y respuestas {#faq}

### ¿Un espacio debe ser %20 o +? {#faq.space}

`+` significa un espacio solo en los datos de formulario
([application/x-www-form-urlencoded](https://url.spec.whatwg.org/#application/x-www-form-urlencoded)), que es como suele
leerse una cadena de consulta. En la ruta y el fragmento, `+` es un signo más y un espacio es `%20`.
{{ui:options.styleComponent}} y {{ui:options.styleWhole}} escriben un espacio como `%20`, {{ui:options.styleForm}} como
`+`. {{ui:options.decode}} deja `+` como está salvo que {{ui:options.plusAsSpace}} esté activado; un más codificado,
`%2B`, sigue siendo un más en ambos casos. En {{ui:options.parse}}, los parámetros de consulta se leen como datos de
formulario, así que `+` en ellos es un espacio; en la ruta y el fragmento sigue siendo un más.

### ¿Es encodeURIComponent o encodeURI? {#faq.builtins}

Depende de {{ui:options.encodeAs}}. {{ui:options.styleComponent}} es para un solo valor, como un parámetro de consulta o un
segmento de ruta. Es algo más estricto que
[encodeURIComponent](https://tc39.es/ecma262/#sec-encodeuricomponent-uricomponent): codifica también `!'()*`, que la [RFC
3986](https://www.rfc-editor.org/rfc/rfc3986.html#section-2.2) reserva, y conserva solo letras, dígitos y `-._~`
([sección 2.3](https://www.rfc-editor.org/rfc/rfc3986.html#section-2.3)). {{ui:options.styleWhole}} es para una dirección
entera y da lo que da [encodeURI](https://tc39.es/ecma262/#sec-encodeuri-uri), salvo que conserva `[` y `]`, que necesita
un host IPv6 como `[::1]`, y conserva un escape que ya hay en lugar de codificar de nuevo su `%`. {{ui:options.styleForm}}
da lo que escribe `URLSearchParams`. Donde las funciones incorporadas lanzan un error ante un carácter roto (un sustituto
suelto), la herramienta escribe el carácter de reemplazo, `%EF%BF%BD`.

### ¿Cómo pongo en una URL una contraseña con @ o :? {#faq.password}

Codifica por separado el nombre de usuario y la contraseña con {{ui:options.styleComponent}}: `@`, `:`, `/`, `?` y `#` se
convierten en `%40`, `%3A`, `%2F`, `%3F` y `%23`, de modo que un analizador los lee como parte de la contraseña, no como
los caracteres que dividen la URL ([RFC 3986, sección 3.2.1](https://www.rfc-editor.org/rfc/rfc3986.html#section-3.2.1)).
{{ui:options.parse}} muestra una contraseña así tanto como está escrita como decodificada: `p%40ss` es `p@ss`. Una URL con
un nombre de usuario o una contraseña se guarda en el historial solo cifrada, con una contraseña maestra.

### ¿Cómo decodifico una URL codificada dos veces? {#faq.double}

{{ui:options.decode}} decodifica una vez: `%2541` da `%41`, no `A`, y `%2520` da `%20`. Decodificar más de una vez puede
convertir en escape un `%` que son datos, algo de lo que advierte la
[RFC 3986, sección 2.4](https://www.rfc-editor.org/rfc/rfc3986.html#section-2.4). Cuando el texto se codificó dos veces,
copia el resultado a la entrada y decodifícalo otra vez. ({{ui:options.swap}} cambia a {{ui:options.encode}}.)

### ¿Por qué el texto decodificado sigue teniendo signos % o U+FFFD? {#faq.notes}

Un `%` que no va seguido de dos dígitos hex, como en `100%` o `%zz`, no es un escape: se conserva como está escrito, y una
nota bajo el resultado cuenta esas secuencias. {{ui:messages.invalidUtf8}} significa que los escapes se decodifican en
bytes que no son UTF-8, como `%E9` de una página Latin-1: la herramienta lee los bytes como UTF-8
([RFC 3986, sección 2.5](https://www.rfc-editor.org/rfc/rfc3986.html#section-2.5)) y pone U+FFFD, el carácter de
reemplazo, donde estaban.

### ¿Por qué {{ui:options.parse}} rechaza mi URL? {#faq.refused}

- {{ui:errors.notAbsolute}} Un texto como `example.com/path` o `/relative/path` no tiene esquema, y la herramienta no
  tiene una dirección base con la que resolverlo.
- {{ui:errors.notValid}} El texto tiene un esquema, pero el analizador de URL lo rechaza: un espacio en el host, nada tras
  `https://`, un puerto demasiado grande como `99999`, una dirección IPv6 sin su `]` de cierre ([URL Standard, URL
  parsing](https://url.spec.whatwg.org/#url-parsing)).
- {{ui:messages.removedWhitespace}} Esto no es un error: una URL copiada a lo largo de varias líneas sigue funcionando,
  porque el navegador también quita tabuladores y saltos de línea.

### ¿Cuáles son las partes de una URL, y por qué es distinta la {{ui:parse.normalized}}? {#faq.parts}

{{ui:options.parse}} muestra {{ui:parse.partNames.protocol}}, {{ui:parse.partNames.username}},
{{ui:parse.partNames.password}}, {{ui:parse.partNames.hostname}}, {{ui:parse.partNames.port}},
{{ui:parse.partNames.origin}}, {{ui:parse.partNames.pathname}}, {{ui:parse.partNames.search}} y
{{ui:parse.partNames.hash}}, cada una con su propio botón de copiar. Lee la URL como lo hace el navegador
([URL Standard](https://url.spec.whatwg.org/#url-parsing)), así que la URL normalizada es la que usaría el navegador: el
esquema y el host en minúsculas, un puerto por defecto como `:443` omitido (la fila del puerto dice {{ui:parse.default}}),
los segmentos `.` y `..` resueltos, las barras invertidas convertidas en barras, caracteres como un espacio codificados, y
un dominio internacional escrito en Punycode: `münchen.de` se convierte en `xn--mnchen-3ya.de`
([IDNA](https://url.spec.whatwg.org/#idna)). Las mayúsculas o minúsculas de los escapes se conservan como están escritas.

### ¿Cómo lee los parámetros de consulta? {#faq.query}

Cada par `name=value` se convierte en una fila, en su orden, decodificado como datos de formulario ([URL
Standard](https://url.spec.whatwg.org/#urlencoded-parsing)): `+` es un espacio y `%XX` se decodifica. Un nombre que se
repite conserva todos sus valores. {{ui:parse.copyJson}} copia un objeto en el que un nombre así contiene una lista, y un
nombre sin valor contiene una cadena vacía. Un `?` tras `#` pertenece al fragmento, así que `#/route?x=1` no da
parámetros. Se muestran hasta {{facts.limits.MAX_PARAM_ROWS}} filas; {{ui:parse.copyJson}} copia todas.

### ¿Qué longitud de texto admite? {#faq.limits}

{{ui:options.encode}} y {{ui:options.decode}} admiten hasta {{facts.limits.MAX_INPUT}} caracteres; por encima, la
herramienta dice {{ui:messages.tooLarge max=MAX_INPUT}} Hasta {{facts.limits.LIVE_INPUT}} caracteres el resultado cambia
mientras escribes; un texto más largo se procesa un momento después de que dejas de escribir. {{ui:options.parse}} admite
hasta {{facts.limits.MAX_PARSE_INPUT}} caracteres: {{ui:messages.tooLong max=MAX_PARSE_INPUT}}

### ¿Se envía o se abre la URL que pego? {#faq.sent}

No. La herramienta codifica, decodifica y analiza en la pestaña del navegador, su código no hace ninguna petición de red,
y funciona sin conexión. Una URL solo se analiza: nunca se abre, se descarga ni se convierte en enlace, y el código
`javascript:` que lleve no se ejecuta. Con Pro, el historial guarda en este navegador aquello en lo que trabajas. Una URL
con un nombre de usuario o una contraseña se guarda solo cifrada con una contraseña maestra, y no se guarda en absoluto
sin una; un token en un parámetro de consulta no se reconoce y se guarda tal como se escribió.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
