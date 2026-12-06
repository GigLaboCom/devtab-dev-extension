---
title: Base64 de imágenes y decodificador de data URI
description: 'Convierte una imagen en data URI, Base64, etiqueta img o url() de CSS, y un data URI de vuelta en imagen para ver y guardar. Nada sale de tu ordenador.'
draft: true
keywords: [imagen a base64, base64 a imagen, data uri, png a base64, svg a data uri, fondo css base64]
params:
  keyphrases: [imagen a base64, base64 a imagen]
---

# Codificador Base64 de imágenes y decodificador de data URI

{{facts.summary}}

{{media.demo}}

Base64 Image mete un icono o una imagen en HTML, CSS o JSON como texto, y muestra la imagen escondida en un data URI.
Acepta PNG, JPEG, GIF, WebP, AVIF, BMP, ICO y SVG.

Funciona en la pestaña del navegador, sin conexión. La imagen se lee en tu ordenador y no se envía a ningún sitio, y la
herramienta nunca descarga una dirección.

## Cómo funciona {#how}

En el modo {{ui:options.encode}}, suelta una imagen en la página, pégala o pulsa {{ui:drop.choose}}. La herramienta
nombra el formato por los bytes, no por el nombre del archivo, y muestra una vista previa con el tipo, las dimensiones,
el tamaño y la longitud del Base64. {{ui:panes.result}} contiene la imagen en la forma elegida en {{ui:options.output}}.

En el modo {{ui:options.decode}}, pega un data URI o Base64 sin más; también sirve un `url(…)` de CSS o una etiqueta
`<img>` con su `src`. La herramienta muestra la imagen con los mismos datos. Cuando el data URI declara un tipo
distinto del que son los bytes, lo dice. {{ui:buttons.saveImage}} guarda la imagen con la extensión correcta,
{{ui:buttons.copyDataUri}} la copia como data URI con el tipo verdadero, y {{ui:buttons.copyImage}} copia la propia
imagen.

Un SVG se muestra como imagen: sus scripts no se ejecutan y sus enlaces no se cargan. Si los tiene, una nota avisa de
que podrían ejecutarse al abrir el archivo guardado en un navegador.

## Paso a paso {#steps}

### Poner un icono en CSS {#tour.main}

1. Elige una imagen: se muestra con su tipo, su tamaño y su data URI. {#step.main.image}
2. En {{ui:options.output}}, CSS url() envuelve el data URI para una hoja de estilos. {#step.main.css}
3. {{kit:copy.copy}} pone el resultado en el portapapeles. {#step.main.copy}

### Ver la imagen de un data URI {#tour.decode}

{{media.shot.declared}}

1. {{ui:options.decode}} acepta un data URI o Base64. {#step.decode.mode}
2. Pega un data URI: se muestra la imagen, y un tipo declarado incorrecto se nombra. {#step.decode.paste}

## Ajustes {#settings}

{{facts.settings}}

- {{ui:options.encode}} convierte una imagen en texto; {{ui:options.decode}} convierte texto de vuelta en una imagen. {#setting.mode}
- Cómo contiene {{ui:panes.result}} la imagen: un data URI, solo Base64, una etiqueta HTML `<img>` con el ancho y el
  alto, o un `url()` de CSS. {#setting.form}
- Para solo Base64: una línea, o líneas de 64 o 76 caracteres. {#setting.lineLength}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Desde la nueva pestaña {#new-tab}

{{facts.newTab}}

## Preguntas y respuestas {#faq}

### ¿Cómo pongo una imagen Base64 en HTML o CSS? {#faq.embed}

En el modo {{ui:options.encode}}, elige la imagen y luego la forma en {{ui:options.output}}. HTML `<img>` da
`<img src="data:image/png;base64,…" width="…" height="…" alt="">`, con el ancho y el alto leídos de la imagen
(se omiten cuando la imagen no los indica). CSS `url()` da `url("data:…")` para una hoja de estilos. Ambos llevan un
data URI, la imagen escrita dentro de la dirección ([MDN: data: URLs](https://developer.mozilla.org/en-US/docs/Web/URI/Reference/Schemes/data)).
Para un SVG como `background-image` o `mask-image` de CSS, también existe {{tool:svg-to-css}}.

### ¿Cómo veo la imagen de un data URI? {#faq.decode}

En el modo {{ui:options.decode}}, pega el data URI, Base64 sin más, un `url(…)` de CSS o una etiqueta `<img>` entera. La
herramienta muestra la imagen con su tipo, sus dimensiones y su tamaño. {{ui:buttons.saveImage}} la guarda con la
extensión de su tipo real, {{ui:buttons.copyDataUri}} la copia como data URI con ese tipo, y {{ui:buttons.copyImage}}
copia la imagen como PNG. Cuando el data URI declara un tipo distinto del que son los bytes, como `image/gif` para un
PNG, una nota lo dice.

### ¿Qué formatos de imagen acepta? {#faq.formats}

PNG, JPEG, GIF, WebP, AVIF, BMP, ICO y SVG, reconocidos por los bytes y nunca por el nombre: un JPEG llamado logo.png
es un JPEG. TIFF y HEIC se rechazan por su nombre, porque Chrome no puede mostrarlos. Cualquier otra cosa, un PDF o
texto plano, es {{ui:errors.notAnImage}}. {{tool:base64-file}} acepta un archivo de cualquier tipo.

### ¿Es seguro abrir un SVG desde un data URI? {#faq.svg}

Aquí, sí: la herramienta muestra un SVG solo como imagen, donde un navegador no ejecuta ningún script ni carga ningún
archivo externo ([MDN: SVG as an image](https://developer.mozilla.org/en-US/docs/Web/SVG/Guides/SVG_as_an_image)). Las
pruebas de la extensión pegan SVG hostiles y comprueban que no se ejecuta ningún script y que ninguna petición sale del
navegador. Abierto como documento, el archivo guardado puede actuar; si el SVG tiene scripts o referencias externas, la
herramienta dice: {{ui:messages.activeSvg}}

### ¿Se envía mi imagen a algún sitio? {#faq.sent}

No. La imagen se lee en la pestaña del navegador, y el código de la herramienta no hace ninguna petición de red, así
que funciona también sin conexión. Una dirección pegada en el modo {{ui:options.decode}} no se descarga:
{{ui:errors.address}} Con Pro, el historial guarda en este navegador la imagen, de hasta 1 MiB, con su tipo, su tamaño,
sus dimensiones y la forma de salida, sin cifrar. Nunca guarda el nombre del archivo ni el texto Base64.

### ¿Por qué el Base64 es más grande que la imagen? {#faq.size}

Base64 escribe cada 3 bytes como 4 caracteres ([RFC 4648, sección 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)), así que
es aproximadamente un tercio más largo que el archivo: un PNG de 78 bytes son 104 caracteres. La herramienta muestra
ambos, {{ui:facts.size}} y {{ui:facts.base64Length}}. El estándar de los data URI dice que el esquema solo es útil para
valores cortos ([RFC 2397, sección 2](https://www.rfc-editor.org/rfc/rfc2397.html#section-2)).

### ¿Qué significan los mensajes de error? {#faq.messages}

- {{ui:errors.noComma}}: la entrada empieza con `data:`, pero nada separa el tipo de los datos.
- {{ui:errors.noSrc}}
- Un carácter no válido, entre comillas, con su línea y su columna: no está en ningún alfabeto Base64. Los espacios y
  los saltos de línea se omiten. {{ui:errors.misplacedPadding}} y {{ui:errors.oneTooMany}} significan que el Base64
  está cortado o tiene caracteres de más ([RFC 4648, sección 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)).
- {{ui:errors.notAnImage}}: los bytes no son de ninguno de los formatos que acepta.
- {{ui:preview.damaged}} Se reconoció el tipo, pero el navegador no pudo dibujar la imagen.
- No hay vista previa para una imagen cuyo encabezado afirma más de {{facts.limits.MAX_PREVIEW_PIXELS}} píxeles: un
  archivo pequeño puede afirmar un tamaño enorme, y decodificarlo requeriría gigabytes. El mensaje nombra el tamaño que
  afirma el encabezado.

### ¿De qué tamaño puede ser la imagen? {#faq.limits}

Un archivo de hasta {{facts.limits.MAX_IMAGE_BYTES}} bytes para codificar, y hasta {{facts.limits.MAX_INPUT_CHARS}}
caracteres para decodificar; una entrada más larga dice {{ui:messages.inputTooLarge max=MAX_INPUT_CHARS}} Hasta
{{facts.limits.LIVE_INPUT_CHARS}} caracteres se decodifican mientras escribes, y una entrada más larga, un momento
después de que pares.

### ¿Qué Base64 escribe y lee? {#faq.standard}

Escribe el alfabeto estándar con relleno ([RFC 4648, sección 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)),
y el data URI con el tipo que son los bytes ([RFC 2397](https://www.rfc-editor.org/rfc/rfc2397.html)).
{{ui:options.lineLength}} parte solo el Base64 sin más: un data URI, una etiqueta `<img>` y un `url()` se quedan en una
sola línea. Lee tanto el alfabeto estándar como el URL-safe, con o sin relleno y saltos de línea, y un data URI escrito
con escapes de porcentaje en lugar de Base64.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
