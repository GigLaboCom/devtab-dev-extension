---
title: Conversor de SVG a data URI para CSS
description: 'Convierte un SVG en un data URI para background-image o mask-image de CSS, con codificación URL o Base64 y vista previa. Todo en la pestaña: no se envía nada.'
draft: true
keywords: [svg a css, svg a data uri, svg background-image, svg mask-image, codificar svg para css, codificador url de svg]
params:
  keyphrases: [svg a css, svg data uri]
---

# Conversor de SVG a data URI para CSS

{{facts.summary}}

{{media.demo}}

La herramienta SVG to CSS convierte un SVG en un URI `data:` y lo escribe como una línea de CSS: un `background-image`, un
`mask-image`, un `url()` suelto o solo el URI. Muestra la longitud del URI en ambas codificaciones y una vista previa de la
imagen.

Funciona en la pestaña del navegador, sin conexión: el SVG no se envía a ningún sitio. La vista previa muestra el SVG como
imagen, así que un script dentro no se ejecuta y un archivo externo no se carga.

## Cómo funciona {#how}

Pega o escribe un SVG en el campo de la izquierda, suelta un archivo sobre él o abre uno con {{ui:options.openFile}}. El
CSS aparece a la derecha al instante, con una línea que da su longitud y la longitud en la otra codificación. Debajo, una
vista previa muestra la imagen sobre un damero, y para `mask-image` también la forma como máscara.

Con {{ui:options.minify}} activado, la herramienta quita lo que un navegador no necesita: la declaración XML, los
comentarios, el doctype y el espacio en blanco entre etiquetas. El texto, los valores de atributos y el `viewBox` se
quedan como están. Si el elemento raíz no tiene el espacio de nombres SVG, la herramienta lo añade, ya que un data URI no
se dibuja sin él, y una nota lo dice.

Si el SVG no es XML bien formado, la línea bajo la entrada nombra la línea y la columna del error; púlsala para poner el
cursor ahí. Un SVG de hasta {{facts.limits.LIVE_INPUT}} caracteres se convierte con cada edición, uno mayor un momento
después de que dejas de escribir, en un worker en segundo plano. La herramienta admite hasta {{facts.limits.MAX_INPUT}}
caracteres.

## Paso a paso {#steps}

### Convertir un SVG para CSS {#tour.main}

1. Pega un SVG: el CSS está listo al instante, sin la cabecera XML ni el comentario. {#step.main.paste}
2. En Base64 este URI es más largo; la línea de abajo da ambas longitudes. {#step.main.base64}
3. {{kit:copy.copy}} pone el CSS en el portapapeles. {#step.main.copy}

### Un icono como máscara {#tour.mask}

1. Como `mask-image`, la vista previa muestra también la forma pintada con el color del texto. {#step.mask.output}

### Correcciones y errores {#tour.errors}

1. Un SVG copiado de una página web suele carecer de su espacio de nombres: la herramienta lo añade y lo dice.
   {#step.errors.xmlns}
2. Una etiqueta sin cerrar: la herramienta nombra la línea y la columna, y no da CSS. {#step.errors.broken}

## Ajustes {#settings}

{{facts.settings}}

- Qué es el resultado: una declaración `background-image` o `mask-image` entera, un valor `url()` o el data URI solo.
  {#setting.output}
- Cómo se escribe el SVG en el URI. La codificación URL lo mantiene legible y suele ser más corta para ASCII sencillo;
  Base64 puede ser más corto cuando el SVG contiene mucho texto en otros alfabetos. {#setting.encoding}
- Quita lo que no cambia la imagen: la declaración XML, los comentarios, el doctype y el espacio en blanco entre
  etiquetas. {#setting.minify}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Desde la pestaña nueva {#new-tab}

{{facts.newTab}}

## Preguntas y respuestas {#faq}

### ¿Cómo uso un SVG como imagen de fondo en CSS? {#faq.background}

Pega el SVG y deja {{ui:options.output}} en `background-image`. La herramienta escribe una declaración entera, como
`background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' …");`, y {{kit:copy.copy}} la pone
en el portapapeles. La imagen va dentro del CSS como un URI `data:`
([RFC 2397, sección 3](https://www.rfc-editor.org/rfc/rfc2397.html#section-3)), así que la página no necesita un archivo
aparte. Para otra propiedad, elige `url()` y pon el valor donde lo necesites; `Data URI` da el URI solo, para el `src` de
un `<img>`, por ejemplo.

### ¿Debo usar codificación URL o Base64? {#faq.encoding}

La que sea más corta, y la línea bajo el resultado lo dice: da la longitud en la codificación actual y en la otra, y marca
la otra como más corta cuando lo es. Para un SVG en ASCII sencillo, la codificación URL suele ser más corta y sigue siendo
legible: un icono pequeño ocupa 144 caracteres codificado en URL y 174 en Base64. Base64 escribe 4 caracteres por cada 3
bytes ([RFC 4648, sección 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)), mientras que la codificación URL
escribe 3 por cada byte de una letra fuera de ASCII, así que para un SVG con mucho texto en otro alfabeto Base64 puede ser
más corto.

### ¿Qué caracteres codifica, y por qué # se escribe %23? {#faq.characters}

Solo lo que hay que codificar, como `%` y dos dígitos hex
([RFC 3986, sección 2.1](https://www.rfc-editor.org/rfc/rfc3986.html#section-2.1)): `%`; `#`, que empezaría el fragmento y
cortaría el resto del URI ([RFC 3986, sección 3.5](https://www.rfc-editor.org/rfc/rfc3986.html#section-3.5)); `"`, que
terminaría `url("…")`; `\`, que en CSS inicia un escape; `&`, para un atributo HTML; `<` y `>`; los caracteres de control,
entre ellos saltos de línea y tabuladores; y todo carácter fuera de ASCII, como los bytes de su UTF-8. Los espacios, `'`,
`=`, `/` y el resto se quedan como están. Los valores de atributos entre comillas dobles se reescriben entre comillas
simples, para que no necesiten codificación dentro de `url("…")`; un valor que contiene un apóstrofo conserva sus comillas
dobles, escritas como `%22`.

### ¿Por qué no se muestra mi imagen de fondo SVG? {#faq.not-showing}

Las causas habituales son las que corrige la herramienta. Un SVG sin el espacio de nombres SVG en su raíz, como suele
pasar con uno copiado de una página web, no se dibuja desde un data URI: la herramienta lo añade y dice
{{ui:notes.addedXmlns}} Un SVG que usa `xlink:href` sin declarar el prefijo: {{ui:notes.addedXlink}} Un `#` sin codificar,
como en un color `#ff0000`, corta el URI; la herramienta lo escribe como `%23`. Un script y un archivo al que se refiere
el SVG no funcionan en absoluto en una imagen de CSS: {{ui:notes.activeContent}}

### ¿Por qué dice que mi SVG no es XML bien formado? {#faq.invalid}

Un data URI se lee como XML, así que la herramienta comprueba el SVG como XML
([XML 1.0, sección 2.1](https://www.w3.org/TR/xml/#sec-well-formed)). Cuando no lo es, la herramienta dice
{{ui:errors.notWellFormed}} Cuando el analizador del navegador nombra un lugar, el mensaje da la línea y la columna;
púlsalo para poner el cursor ahí. Las causas habituales son una etiqueta sin cerrar, dos elementos raíz, un prefijo como
`inkscape:` usado sin su declaración y una entidad como `&nbsp;` que XML no define
([XML 1.0, Entity Declared](https://www.w3.org/TR/xml/#wf-entdeclared)). Un documento cuya raíz no es `<svg>`, como un SVG
copiado con el HTML que lo rodea, se rechaza con el nombre de su raíz.

### ¿Cómo cambio el color de un icono SVG en CSS? {#faq.color}

O cambias el `fill` en el SVG y lo conviertes otra vez, o eliges `mask-image` en {{ui:options.output}}. Como máscara, la
forma muestra el fondo propio del elemento donde el SVG es opaco
([CSS Masking, mask-image](https://www.w3.org/TR/css-masking-1/#the-mask-image)), así que `background-color: currentColor`
la pinta con el color del texto. La vista previa muestra entonces la forma una segunda vez, pintada así.

### ¿Qué quita {{ui:options.minify}}? {#faq.minify}

Lo que un navegador no dibuja: la declaración XML, los comentarios, el doctype y el espacio en blanco entre etiquetas.
Dentro de las etiquetas deja un espacio entre atributos, y escribe un salto de línea o un tabulador en un valor como el
espacio con que lo lee XML ([XML 1.0, sección 3.3.3](https://www.w3.org/TR/xml/#AVNormalize)). El espacio en blanco dentro
de `<text>`, `<foreignObject>`, `<style>` y `<script>` se queda, y también un doctype que declara entidades. No redondea
números, no reescribe rutas ni cambia los valores de atributos, su orden, el `viewBox`, `width` o `height`, así que la
imagen conserva su tamaño y proporciones; el tamaño con que se dibuja depende de CSS, como
[`background-size`](https://www.w3.org/TR/css-backgrounds-3/#background-size).

### ¿Qué tamaño de SVG admite? {#faq.limits}

Hasta {{facts.limits.MAX_INPUT}} caracteres, o un archivo de tantos bytes; por encima, la herramienta dice
{{ui:messages.tooLarge max=MAX_INPUT}} Un archivo mayor: {{ui:messages.fileTooLarge max=MAX_INPUT}} Hasta
{{facts.limits.LIVE_INPUT}} caracteres se convierten con cada edición. Un SVG mayor se convierte un momento después de que
dejas de escribir, en un worker en segundo plano, y mientras tanto se muestra {{ui:messages.working}}. Un resultado muy
largo se muestra en parte, y {{kit:copy.copy}} sigue tomándolo entero.

### ¿Se envía a algún sitio el SVG que pego? {#faq.sent}

No. La herramienta convierte en la pestaña del navegador y su código no hace ninguna petición de red, así que funciona
también sin conexión. La vista previa muestra el SVG como imagen, así que un script dentro no se ejecuta y un archivo al
que se refiere no se carga. Con Pro, el historial guarda el SVG y el resultado en este navegador, en claro: una
contraseña maestra no lo cifra. Nunca guarda el nombre de un archivo que abriste, y un SVG grande no se guarda en
absoluto: {{ui:messages.notKept}}

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
