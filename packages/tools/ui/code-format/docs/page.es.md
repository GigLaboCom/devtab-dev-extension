---
title: 'Formateador de código: JS, CSS, HTML, XML'
description: 'Formatea JavaScript, TypeScript, CSS, HTML, XML, Markdown y YAML con Prettier en una pestaña del navegador. Los errores indican la línea; no se envía nada.'
draft: true
keywords: [formateador de código, formatear código, formateador prettier, formatear javascript, formatear css, formatear html, formatear xml, embellecer código]
params:
  keyphrases: [formateador de código, formateador prettier]
---

# Formateador de código para JavaScript, CSS, HTML, XML y más

{{facts.summary}}

{{media.demo}}

El formateador de código ordena código que llegó en una sola línea o con el estilo de otra persona. Ocho de sus
lenguajes los formatea Prettier; XML, el impresor propio de la herramienta tras una comprobación estricta de que está
bien formado. Se ejecuta en la pestaña del navegador y funciona sin conexión: el código no se envía a ningún sitio.

Cambia la disposición, no el significado. En XML, un elemento con texto se queda en una sola línea, porque un salto de
línea ahí cambiaría el texto.

## Cómo funciona {#how}

Pega o escribe código en {{ui:panes.code}}, o abre un archivo con {{ui:options.openFile}}. Con {{ui:options.language}}
en {{ui:options.auto}}, la herramienta reconoce el lenguaje por el texto y lo nombra en la lista. El resultado aparece
en {{ui:panes.formatted}}. Cuando el código no se puede analizar, la línea que hay debajo indica la línea y la columna
del primer error; púlsala para poner el cursor ahí.

El código de hasta {{facts.limits.LIVE_INPUT}} caracteres se formatea un momento después de que dejes de escribir, y al
instante cuando cambia una opción. El código mayor espera a {{ui:options.run}} (Ctrl+Enter), y {{ui:options.cancel}} lo
detiene. Cada lenguaje tiene su propio límite superior; el código que lo supera se rechaza. El trabajo se hace en un
worker en segundo plano, así que la página sigue respondiendo.

Bajo la lista de lenguajes, una segunda fila muestra solo las opciones del lenguaje elegido. {{kit:copy.copy}} y
{{ui:buttons.save}} toman el resultado; un archivo guardado recibe la extensión del lenguaje.

## Paso a paso {#steps}

### Poner una función en el estilo de tu proyecto {#tour.main}

1. Pega código. {{ui:options.auto}} reconoce JavaScript, y el código se formatea al instante. {#step.main.paste}
2. Elige las comillas {{ui:options.quoteSingle}}: cambian las cadenas, nada más. {#step.main.quotes}
3. Desactiva {{ui:options.semicolons}}: las sentencias terminan sin ellos. {#step.main.semicolons}

### Encontrar un error de sintaxis {#tour.error}

{{media.shot.error}}

1. Un error de sintaxis se nombra con su línea y su columna. Púlsalo para poner el cursor ahí. {#step.error.paste}

### Dar sangría a XML {#tour.xml}

1. XML en una línea: cada elemento empieza una línea, y un elemento con texto se queda entero. {#step.xml.paste}
2. Elige {{ui:options.spaces4}} en {{ui:options.indent}}. {#step.xml.indent}

## Ajustes {#settings}

{{facts.settings}}

La herramienta guarda un único conjunto de opciones para todos los lenguajes: las {{ui:options.quotes}} elegidas para
JavaScript también valen para CSS.

- {{ui:options.auto}} reconoce el lenguaje por el principio del texto. Elige un lenguaje cuando la herramienta no pueda
  saberlo, o para formatear el texto como otro. {#setting.language}
- Cuánto se sangra cada nivel. YAML no admite tabulaciones: con {{ui:options.tab}} elegido, YAML recibe 2 espacios.
  {#setting.indent}
- El ancho dentro del cual Prettier mantiene las líneas cuando puede. XML no tiene ancho de línea. {#setting.lineWidth}
- JavaScript y TypeScript: terminar las sentencias con punto y coma. {#setting.semi}
- Las cadenas con comillas {{ui:options.quoteDouble}} o {{ui:options.quoteSingle}}: JavaScript, TypeScript, CSS, SCSS,
  LESS y YAML. {#setting.singleQuote}
- JavaScript y TypeScript, en una lista que ocupa varias líneas: una coma tras el último elemento dondequiera que la
  sintaxis lo permita ({{ui:options.trailingAll}}), solo en arrays y objetos ({{ui:options.trailingEs5}}), o nunca
  ({{ui:options.trailingNone}}). {#setting.trailingComma}
- HTML: cómo se tratan los espacios entre etiquetas. {{ui:options.whitespaceCss}} sigue el display de CSS de cada
  elemento, {{ui:options.whitespaceStrict}} conserva todo espacio como significativo, {{ui:options.whitespaceIgnore}} los
  trata como disposición. {#setting.whitespace}
- Markdown: si las líneas largas de texto se ajustan al ancho de línea, se unen o se dejan como están escritas.
  {#setting.proseWrap}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Desde la nueva pestaña {#new-tab}

{{facts.newTab}}

## Preguntas y respuestas {#faq}

### ¿Qué lenguajes puede formatear? {#faq.languages}

JavaScript (JSX incluido), TypeScript (TSX incluido), CSS, SCSS, LESS, HTML, Markdown y YAML, con Prettier, y XML con
el impresor propio de la herramienta. En HTML, también se formatea el código dentro de `<script>`, `<style>` y los
atributos `style`. En Markdown, los bloques de código se quedan como están escritos. JSON no es uno de sus lenguajes:
{{tool:json}} lo formatea.

### ¿Por qué no reconoce mi código? {#faq.undetected}

Con {{ui:options.language}} en {{ui:options.auto}}, la herramienta mira el principio del texto. Cuando no reconoce
ninguno de sus lenguajes, dice {{ui:status.undetected}} Elige el lenguaje en la lista, y el código se formatea como ese
lenguaje. JSON recibe el mismo mensaje: esta herramienta se lo deja a {{tool:json}}.

### ¿Cómo encuentro un error de sintaxis? {#faq.errors}

Cuando el código no se puede analizar, la línea que hay debajo indica la línea y la columna del primer error con el
mensaje del analizador, como `Unexpected token` en JavaScript o `unclosed tag: b` en XML. Púlsala para poner el cursor
ahí. HTML se lee con las reglas de HTML, no con las de XML: `<div><p>x</div>` no es un error, y el resultado es
`<div><p>x</p></div>`.

### ¿Por qué dice «undefined entity» en XML? {#faq.entity}

Una entidad como `&nbsp;` no está definida en XML, que solo tiene cinco entidades con nombre: `&amp;`, `&lt;`, `&gt;`,
`&apos;` y `&quot;` ([XML 1.0, sección 4.6](https://www.w3.org/TR/xml/#sec-predefined-ent)). `&nbsp;` es de HTML.
Escribe `&#160;` en su lugar, o declara la entidad en el DOCTYPE, entre sus corchetes: la herramienta conoce las
entidades declaradas ahí. Antes de imprimir, la herramienta comprueba que el XML está bien formado
([XML 1.0, sección 2.1](https://www.w3.org/TR/xml/#sec-well-formed)); no lo valida contra un DTD.

### ¿Por qué un elemento con texto se queda en una sola línea? {#faq.xml}

Porque un salto de línea dentro cambiaría su texto: un procesador XML pasa a la aplicación todo carácter que no es
marcado ([XML 1.0, sección 2.10](https://www.w3.org/TR/xml/#sec-white-space)). Un elemento que solo contiene otros
elementos recibe un hijo por línea, un nivel más adentro. Un elemento con texto, CDATA o `xml:space="preserve"` se queda
en una sola línea con su contenido tal como está escrito, y los espacios dentro del texto se conservan.

### ¿Puedo usar comillas simples en JavaScript y dobles en CSS? {#faq.quotes}

No. La herramienta guarda un único conjunto de opciones para todos los lenguajes, así que las {{ui:options.quotes}}
elegidas para JavaScript también valen para CSS, SCSS, LESS y YAML. Elegir {{ui:options.quoteSingle}} cambia las
comillas de las cadenas, nada más.

### ¿Qué significan las opciones de {{ui:options.trailingCommas}}? {#faq.trailing}

Valen para JavaScript y TypeScript, y solo para una lista que se parte en varias líneas; una lista que cabe en una línea
no recibe coma final. {{ui:options.trailingAll}} pone una coma tras el último elemento dondequiera que la sintaxis lo
permita, incluidos los argumentos de una llamada a función. {{ui:options.trailingEs5}} la pone solo en arrays y
objetos. {{ui:options.trailingNone}} nunca la pone.

### ¿Por qué YAML recibe espacios cuando elijo {{ui:options.tab}}? {#faq.yaml}

YAML no admite tabulaciones en la sangría ([YAML 1.2.2, sección 6.1](https://yaml.org/spec/1.2.2/#61-indentation-spaces)).
Con {{ui:options.tab}} elegido, YAML se sangra con {{ui:options.spaces2}}, y tu elección se mantiene para los demás
lenguajes.

### ¿Se envía a algún sitio el código que pego? {#faq.sent}

No. La herramienta formatea en la pestaña del navegador, y su código no hace ninguna petición de red, así que funciona
también sin conexión. Los módulos de Prettier vienen con la herramienta y se cargan desde ella, solo para el lenguaje
que formateas. Con Pro, el historial guarda en este navegador el código, su lenguaje, las opciones y el resultado, en
claro tal como está escrito, con los secretos que contenga: una contraseña maestra no lo cifra.

### ¿De qué tamaño puede ser el archivo que formatea? {#faq.limits}

Hasta {{facts.limits.LIVE_INPUT}} caracteres, el código se formatea un momento después de que dejes de escribir. El
código mayor espera: {{ui:status.large}} Cada lenguaje tiene su propio límite superior, más bajo para Markdown y LESS,
cuyo formateo se ralentiza más deprisa a medida que crece el código; por encima, la herramienta dice cuánto acepta. Un
formateo que dura demasiado se detiene, y el código con un anidamiento demasiado profundo dice {{ui:status.tooDeep}}

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
