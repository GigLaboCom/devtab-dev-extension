---
title: Codificador y decodificador de entidades HTML
description: 'Escapa texto para HTML y decodifica &amp;, &eacute; y &#233; a caracteres, como los lee un navegador. Funciona en una pestaña del navegador, sin conexión.'
draft: true
keywords: [entidades html, codificar html, decodificar html, escapar html, decodificar entidades html, codificar entidades html]
params:
  keyphrases: [entidades html, decodificar html, codificar html]
---

# Codificador y decodificador de entidades HTML

{{facts.summary}}

{{media.demo}}

La herramienta Entidades HTML convierte un texto en otro que se puede poner con seguridad en HTML, y convierte las
referencias de caracteres de nuevo en texto. Funciona en la pestaña del navegador y sin conexión: el texto nunca se
envía a ningún sitio.

{{ui:options.decode}} lee las referencias como un navegador lee el texto de una página: las que tienen nombre, como
`&eacute;`, los números, como `&#233;` y `&#xE9;`, y los nombres antiguos que un navegador acepta sin punto y coma,
como `&copy 2024`.

## Cómo funciona {#how}

Elige {{ui:options.encode}} o {{ui:options.decode}}, y luego pega o escribe en {{ui:panes.input}}. El resultado
aparece enseguida en {{ui:panes.result}}.

{{ui:options.encode}} sustituye `&`, `<`, `>`, `"` y `'` por referencias. Con {{ui:scopes.nonAscii}} escribe además
como número cada carácter que no es ASCII. Las notas bajo el resultado dicen qué revisar: referencias de la entrada
que se codificaron otra vez, o nombres que {{ui:options.decode}} no conoce, que se quedan como están.

{{ui:options.swap}} pasa el resultado a la entrada y cambia la dirección, para que puedas comprobar el camino de
vuelta.

Una entrada de hasta {{facts.limits.LIVE_INPUT}} caracteres se procesa en cada cambio; una mayor, un momento después
de que dejes de escribir. La herramienta admite hasta {{facts.limits.MAX_INPUT}} caracteres.

## Paso a paso {#steps}

### Escapar texto para HTML {#tour.main}

1. Pega un texto. Lo que HTML trata como marcado pasa enseguida a referencias. {#step.main.paste}
2. Con {{ui:scopes.nonAscii}}, cada carácter no ASCII pasa también a número. {#step.main.scope}
3. {{ui:formats.hex}} escribe los números en hexadecimal. {#step.main.format}
4. {{kit:copy.copy}} copia el resultado. {#step.main.copy}

### Decodificar referencias {#tour.decode}

{{media.shot.decoded}}

1. Un texto ya escapado se escapa otra vez, y una nota lo avisa. {#step.decode.again}
2. {{ui:options.decode}} devuelve el texto. Un nombre desconocido se queda como está, y una nota lo dice. {#step.decode.decode}

## Ajustes {#settings}

{{facts.settings}}

- {{ui:options.encode}} escapa el texto para HTML. {{ui:options.decode}} convierte las referencias de nuevo en
  caracteres. {#setting.mode}
- {{ui:scopes.special}} sustituye solo los caracteres que HTML trata como marcado. {{ui:scopes.nonAscii}} escribe
  además cada otro carácter que no es ASCII como referencia numérica, para una página o un correo que debe seguir
  siendo ASCII puro. {#setting.scope}
- Cómo escribe {{ui:scopes.nonAscii}} los números: `&#233;` o `&#xE9;`. {#setting.format}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Desde la pestaña nueva {#new-tab}

{{facts.newTab}}

## Preguntas y respuestas {#faq}

### ¿Qué caracteres escapa? {#faq.which}

{{ui:options.encode}} sustituye siempre `&` por `&amp;`, `<` por `&lt;`, `>` por `&gt;`, `"` por `&quot;` y `'` por
`&#39;`: `<` abre una etiqueta, `&` abre una referencia y las comillas cierran el valor de un atributo
([MDN: Character reference](https://developer.mozilla.org/en-US/docs/Glossary/Character_reference)). Los demás
caracteres se quedan como están. Con {{ui:scopes.nonAscii}}, cada carácter que no es ASCII pasa también a número, para
una página o un correo que debe seguir siendo ASCII puro; los controles U+0080–U+009F se quedan como están, y una nota
los cuenta, porque HTML no tiene referencia para ellos.

### ¿Por qué `&#39;` y no `&apos;`? {#faq.apos}

`&apos;` no está en HTML 4 ([HTML 4.01, character entity references](https://www.w3.org/TR/html401/sgml/entities.html)),
mientras que XML sí lo tiene ([XML 1.0, sección 4.6](https://www.w3.org/TR/xml/#sec-predefined-ent)); `&#39;` lo lee
cualquier HTML y XML. Más allá de los cinco, {{ui:options.encode}} escribe números, nunca nombres: un carácter suele
tener varios nombres, y un número lo leen por igual HTML y XML. {{ui:options.decode}} lee también `&apos;`.

### ¿Es seguro poner el resultado en una página? {#faq.safe}

En el texto de un elemento y en el valor de un atributo entre comillas dobles o simples, sí: los cinco caracteres que
HTML trata como marcado se sustituyen todos, así que el texto no puede abrir una etiqueta, iniciar una referencia ni
cerrar el valor. La herramienta no sabe adónde va el texto, y escapa solo para estos dos sitios.

### ¿Por qué `&copy 2024` se decodifica sin punto y coma? {#faq.semicolon}

Los navegadores leen 106 nombres antiguos sin el punto y coma, y {{ui:options.decode}} lee el texto como un navegador
lee el texto de una página: `&copy 2024` es `© 2024`, y `&notin` es `¬in`, el nombre antiguo más largo que encaja. Los
demás nombres necesitan el punto y coma: `&hellip` se queda como está. Por eso un enlace escrito en el texto de una
página como `?a=1&copy=2` se lee `?a=1©=2`: escribe `&` en una dirección como `&amp;`.

### ¿Por qué una referencia se queda como está? {#faq.unknown}

{{ui:options.decode}} conoce todas las referencias con nombre del estándar HTML, 2125 nombres. Un nombre que no conoce
se conserva como se escribió, y una nota bajo el resultado lo enumera. Los nombres distinguen mayúsculas: `&eacute;`
es `é`, `&Eacute;` es `É` y `&EACUTE;` no es un nombre. Una errata como `&nbps;` también se queda.

### ¿Por qué sigo viendo `&amp;` después de decodificar? {#faq.again}

El texto estaba escapado dos veces: `&amp;amp;` se decodifica una vez, como hace un navegador, en `&amp;`. Pega el
resultado en {{ui:panes.input}} y decodifícalo otra vez. Al revés, si codificas un texto que ya tiene referencias, la
herramienta dice {{ui:notes.encodedAgain}}

### ¿Qué diferencia hay entre {{ui:formats.decimal}} y {{ui:formats.hex}}? {#faq.numbers}

Solo la forma de escribir el número: `é` es `&#233;` en {{ui:formats.decimal}} y `&#xE9;` en {{ui:formats.hex}}, sin
ceros a la izquierda y con letras mayúsculas. Ambos significan el mismo carácter
([MDN: Character reference](https://developer.mozilla.org/en-US/docs/Glossary/Character_reference)). Un carácter
fuera del plano multilingüe básico, como un emoji, es una sola referencia, nunca las dos mitades de un par sustituto.

### ¿Por qué `&#150;` se decodifica como un guion? {#faq.c1}

Un número de 128 a 159 se lee como el carácter de Windows-1252 con ese código, como lo lee un navegador (los cinco
códigos que Windows-1252 deja vacíos siguen siendo controles): `&#128;` es `€` y `&#150;` es `–`. Un número que no es
un carácter — 0, un sustituto o uno por encima de U+10FFFF — se convierte en `�`.

### ¿El texto que pego se envía a algún sitio? {#faq.sent}

No. La herramienta codifica y decodifica en la pestaña del navegador, su código no hace ninguna petición de red y la
tabla de nombres viene con la extensión, así que funciona sin conexión. Con Pro, el historial guarda en este
navegador el texto y el resultado, en claro: una contraseña maestra no los cifra.

### ¿Qué tamaño de texto admite? {#faq.limits}

Hasta {{facts.limits.MAX_INPUT}} caracteres; por encima, la herramienta dice {{ui:errors.tooLarge max=MAX_INPUT}}
Hasta {{facts.limits.LIVE_INPUT}} caracteres el resultado sigue cada cambio; un texto mayor se procesa un momento
después de que dejes de escribir.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
