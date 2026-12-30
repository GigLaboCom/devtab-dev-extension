---
title: Visor Markdown con vista previa
description: 'Visor Markdown para ver cómo se muestra: títulos, tablas, código, listas de tareas. No se carga ni se ejecuta nada, y el texto no sale de tu ordenador.'
keywords: [visor markdown, vista previa de markdown, visor de markdown, markdown a html, vista previa de readme, vista previa gfm, editor de markdown]
params:
  keyphrases: [vista previa de markdown, markdown a html]
---

# Visor Markdown: vista previa, sin conexión y segura

{{facts.summary}}

{{media.demo}}

La herramienta Markdown Preview muestra cómo se ve un README, la descripción de una pull request o una respuesta antes de
enviarlos: títulos, listas, tablas, código, citas, enlaces y listas de tareas.

La vista previa no carga nada ni ejecuta nada. Una imagen no se descarga, un script no se ejecuta, y un enlace solo se
abre cuando haces clic, en una pestaña nueva. El texto se queda en la pestaña del navegador y la herramienta funciona sin
conexión.

## Cómo funciona {#how}

Escribe o pega Markdown a la izquierda. La vista previa de la derecha sigue cada edición. Un texto de más de
{{facts.limits.LIVE_INPUT}} caracteres se dibuja un momento después de que dejas de escribir, en un worker en segundo
plano, así que la página sigue respondiendo. La herramienta admite hasta {{facts.limits.MAX_INPUT}} caracteres.

En lugar de una imagen, la vista previa dibuja un marco con el texto de la imagen; pasa el cursor por encima para ver la
dirección que no se cargó. Un enlace a otro archivo de un repositorio, como `./CONTRIBUTING.md`, se muestra pero no se
abre. El HTML escrito dentro del Markdown se muestra como texto, no se ejecuta.

{{ui:panes.copyHtml}} copia el HTML de la vista previa tal como está dibujada, para pegarlo en un correo o un CMS.

## Paso a paso {#steps}

### Ver un README y copiar su HTML {#tour.main}

1. Pega Markdown: la vista previa lo dibuja al instante. {#step.main.paste}
2. La imagen no se carga: un marco muestra su texto. {#step.main.image}
3. {{ui:panes.copyHtml}} copia el HTML de la vista previa. {#step.main.copy}

### HTML dentro de Markdown {#tour.raw}

{{media.shot.raw-html}}

1. Las etiquetas HTML del Markdown se muestran como texto, no se ejecutan. {#step.raw.paste}
2. El HTML copiado también las lleva como texto. {#step.raw.copy}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Úsalo como extensión de Chrome {#extension}

DevTab.Dev es una extensión para Chrome, Edge y Firefox, y esta vista previa de Markdown es una de sus herramientas. Instalada desde Chrome Web Store, Microsoft Edge Add-ons o Firefox Add-ons, se abre en una pestaña del navegador sin este sitio, funciona sin conexión y mantiene el Markdown en tu ordenador.

## Preguntas y respuestas {#faq}

### ¿Qué Markdown sigue? {#faq.flavour}

[CommonMark 0.31.2](https://spec.commonmark.org/0.31.2/), con las tablas, el tachado con dos virgulillas (`~~texto~~`) y
las listas de tareas de [GitHub Flavored Markdown](https://github.github.com/gfm/). Una dirección con `https://` o
`http://` y una dirección de correo se convierten en enlaces; `www.example.com` sin esquema se queda como texto. Las
pruebas de la herramienta ejecutan todos los ejemplos de la especificación de CommonMark: se dibujan como dice la
especificación, salvo donde la herramienta muestra HTML como texto, dibuja una imagen como un marco o convierte una
dirección en enlace. Las notas al pie, las fórmulas, los diagramas, los ids de títulos y los colores en el código no
están admitidos: una marca de nota al pie como `[^1]` se muestra como un enlace que no se abre, y un bloque delimitado
conserva su lenguaje solo como clase.

### ¿Por qué se ignora un salto de línea simple? {#faq.breaks}

Dentro de un párrafo, un salto de línea simple es un salto suave y se muestra como un espacio
([CommonMark, saltos de línea suaves](https://spec.commonmark.org/0.31.2/#soft-line-breaks)). Para romper la línea,
termínala con dos espacios o una barra invertida
([saltos de línea duros](https://spec.commonmark.org/0.31.2/#hard-line-breaks)); una línea vacía empieza un párrafo
nuevo. `<br>` es HTML, y la vista previa lo muestra como texto.

### ¿Por qué mi tabla no se muestra como tabla? {#faq.tables}

Una tabla necesita una fila de encabezado y, justo debajo, una fila delimitadora como `|---|---|` con tantas celdas como
el encabezado ([GitHub Flavored Markdown, tablas](https://github.github.com/gfm/#tables-extension-)). Sin la fila
delimitadora, o con otro número de celdas en ella, las líneas siguen siendo un párrafo. Las barras verticales de los
extremos de una fila pueden omitirse, los dos puntos de la fila delimitadora alinean una columna, y aquí una tabla puede
seguir a una línea de texto sin línea vacía entre ellas. Una barra vertical dentro de una celda se escribe `\|`, también
en código. Una celda no puede contener un salto de línea: `<br>` se muestra como texto.

### ¿Por qué no se muestra mi título o mi lista? {#faq.blocks}

- `#Título` es texto: un título necesita un espacio tras el `#`
  ([CommonMark, títulos ATX](https://spec.commonmark.org/0.31.2/#atx-headings)).
- Una lista numerada que empieza justo después de una línea de texto debe empezar por `1.`; un `2.` ahí es parte del
  párrafo ([CommonMark, listas](https://spec.commonmark.org/0.31.2/#lists)).
- Un elemento anidado se sangra tanto como el texto del elemento de arriba, dos espacios bajo `- `; con un espacio es el
  siguiente elemento de la misma lista ([CommonMark, elementos de lista](https://spec.commonmark.org/0.31.2/#list-items)).

### ¿Por qué no se muestran las imágenes? {#faq.images}

La vista previa no carga nada, así que abrir un texto nunca contacta con un servidor. En lugar de una imagen dibuja un
marco con el texto alternativo de la imagen; pasa el cursor por el marco para ver la dirección que no se cargó. Tampoco
se puede fijar el tamaño de una imagen: la etiqueta `<img>` que lo haría es HTML, mostrado como texto.

### ¿Por qué mi HTML se muestra como texto? {#faq.html}

El HTML escrito dentro del Markdown nunca se ejecuta, así que un texto pegado no puede ejecutar un script ni cargar nada.
Una etiqueta, un comentario `<!-- … -->`, `<details>` o `<br>` se muestran como el texto que escribiste. CommonMark
permite ese HTML ([bloques HTML](https://spec.commonmark.org/0.31.2/#html-blocks)); esta vista previa lo desactiva a
propósito.

### ¿Por qué no se abre un enlace? {#faq.links}

Solo se abren los enlaces `https:`, `http:` y `mailto:`, en una pestaña nueva, cuando haces clic. Un enlace a otro
archivo de un repositorio, como `./CONTRIBUTING.md`, y un enlace a un título, como `#install`, se muestran pero no se
abren; pasa el cursor para ver la dirección. Un enlace `javascript:` o `data:` se queda como el texto que escribiste.

### ¿Qué copia {{ui:panes.copyHtml}}? {#faq.copy}

El HTML de la vista previa tal como está dibujada: solo los elementos y atributos que conserva la vista previa, los
enlaces con `target="_blank"` y `rel="noopener noreferrer"`, las imágenes como marcos y la alineación de columnas como
clases en lugar de estilos. Está listo para pegarlo en un correo o un CMS.

### ¿Qué tamaño de texto admite? {#faq.limits}

Hasta {{facts.limits.MAX_INPUT}} caracteres; uno mayor: {{ui:errors.tooLarge max=MAX_INPUT}} Hasta
{{facts.limits.LIVE_INPUT}} caracteres la vista previa sigue cada edición; un texto más largo se dibuja
{{facts.limits.SETTLE_MS}} ms después de que dejas de escribir, en un worker en segundo plano.

### ¿Se envía mi texto a algún sitio? {#faq.sent}

No. La vista previa se dibuja en la pestaña del navegador, el código de la herramienta no hace ninguna petición de red,
no carga ninguna imagen ni ejecuta ningún script, y funciona sin conexión. Con Pro, el historial guarda el Markdown en
este navegador, en claro: una contraseña maestra no lo cifra.

### ¿Existe una vista previa de Markdown como extensión de Chrome? {#faq.extension}

Sí: DevTab.Dev. Añádela a Chrome desde Chrome Web Store, a Edge desde Microsoft Edge Add-ons o a Firefox desde Firefox Add-ons, y la misma vista previa de Markdown se abre desde la nueva pestaña, sin conexión y sin enviar nada a ningún sitio.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
