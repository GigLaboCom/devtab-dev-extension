---
title: Convertir PNG a WebP, JPEG y favicon
description: 'Convertir PNG a WebP, JPEG y WebP a PNG, cambiar el tamaño, dibujar SVG y crear favicon.ico, aquí o como extensión de Chrome. Nada sale de tu ordenador.'
keywords: [convertir png a webp, conversor de imágenes, png a webp, png a jpg, webp a png, cambiar tamaño de imagen, svg a png, generador de favicon, conversor ico]
params:
  keyphrases: [conversor de imágenes, png a webp, generador de favicon]
---

# Convertir PNG a WebP y otros formatos de imagen

{{facts.summary}}

{{media.demo}}

El conversor de imágenes cambia el formato y el tamaño de las imágenes, dibuja un SVG al tamaño que elijas y crea un
favicon.ico y conjuntos de iconos PNG a partir de una imagen. Funciona en la pestaña del navegador, sin conexión: las
imágenes nunca se envían a ningún sitio.

Lee PNG, JPEG, WebP, GIF, BMP, ICO, AVIF y SVG, y escribe PNG, JPEG y WebP. El tipo de un archivo se lee de sus
primeros bytes, no de su nombre.

## Cómo funciona {#how}

En el modo {{ui:options.convert}}, añade hasta {{facts.limits.MAX_FILES}} imágenes con {{ui:drop.imagesChoose}},
soltándolas sobre la página o pegando una. Cada archivo aparece en la lista con su tipo, su tamaño en píxeles y su
tamaño en bytes; un archivo que la herramienta no puede leer dice por qué enseguida. Elige el formato y el tamaño, y
pulsa {{ui:options.convert}}. Las imágenes se convierten una a una en un worker en segundo plano, y cada resultado
muestra una vista previa, su tamaño y su proporción respecto al original, con {{ui:options.save}}. Dos resultados o
más se pueden guardar juntos con {{ui:options.saveAll}}.

Los metadatos no se copian: EXIF (con la cámara, la fecha y la ubicación GPS), los comentarios y los perfiles de color
se dejan fuera, y los colores se convierten a sRGB. Una foto se endereza antes de convertirla.

En el modo {{ui:options.icons}}, da una imagen — un cuadrado de 512 px o más, o un SVG — y pulsa
{{ui:options.makeIcons}}. La herramienta crea favicon.ico con los tamaños que marques y los conjuntos PNG que elijas, y
escribe en {{ui:options.markup}} las líneas de HTML o de manifiesto que los enlazan.

## Paso a paso {#steps}

### Convertir una captura de pantalla a WebP {#tour.main}

1. Elige una imagen para convertir. {#step.main.choose}
2. Elige WebP en {{ui:options.format}}. {#step.main.format}
3. En {{ui:options.size}}, elige {{ui:sizeModes.width}}. {#step.main.size}
4. Escribe el ancho; el alto lo sigue. {#step.main.width}
5. {{ui:options.convert}} crea la imagen WebP, lista para guardar. {#step.main.convert}

### Crear un favicon a partir de un SVG {#tour.icons}

1. {{ui:options.icons}} crea iconos a partir de una imagen. {#step.icons.task}
2. Elige un SVG: se dibuja de nuevo al tamaño de cada icono. {#step.icons.source}
3. {{ui:options.makeIcons}} crea los archivos y el HTML que los enlaza. {#step.icons.make}

## Ajustes {#settings}

{{facts.settings}}

- Convertir imágenes, o crear iconos a partir de una imagen. {#setting.task}
- El formato de los resultados. PNG no tiene pérdida; JPEG no tiene transparencia; WebP conserva la transparencia y
  puede no tener pérdida. {#setting.format}
- La calidad del codificador JPEG, de 1 a 100. Menos calidad da archivos más pequeños con más artefactos.
  {#setting.jpegQuality}
- La calidad del codificador WebP, independiente de la de JPEG. {#setting.webpQuality}
- Escribe WebP sin pérdida; el campo de calidad queda entonces desactivado. {#setting.lossless}
- El color que rellena las zonas transparentes: en un JPEG, y en apple-touch-icon.png del conjunto de favicons.
  {#setting.background}
- Cómo se elige el nuevo tamaño: el tamaño original, un ancho o un alto con las proporciones conservadas, ambos, o un
  porcentaje. {#setting.sizeMode}
- El ancho de los resultados en píxeles. {#setting.width}
- El alto de los resultados en píxeles. {#setting.height}
- La escala en porcentaje. En un SVG, la escala de su propio tamaño. {#setting.percent}
- Con ancho y alto a la vez: ajustar la imagen dentro de ellos, llenarlos y recortar los bordes, o estirarla.
  {#setting.fit}
- Permite que una imagen crezca más de lo que es. Sin esto, la herramienta conserva el tamaño original y lo dice. Un
  SVG se dibuja a cualquier tamaño sin esto. {#setting.enlarge}
- Los tamaños dentro de favicon.ico, de 16 a 256 píxeles. Si no marcas ninguno, no se crea favicon.ico.
  {#setting.icoSizes}
- Cómo se escriben las imágenes dentro de favicon.ico: todas como PNG, o BMP hasta 48 px para los programas que no
  pueden leer PNG dentro de un .ico, como Windows XP. {#setting.icoImages}
- Los conjuntos de iconos PNG que crear: los favicons de un sitio, los iconos de una extensión del navegador, los
  iconos de una aplicación web instalable. {#setting.sets}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Úsalo como extensión de Chrome {#extension}

DevTab.Dev es una extensión para Chrome, Edge y Firefox, y este conversor de imágenes es una de sus herramientas. Instalada desde Chrome Web Store, Microsoft Edge Add-ons o Firefox Add-ons, se abre en una pestaña del navegador sin este sitio, funciona sin conexión y mantiene las imágenes, también de WebP a PNG, en tu ordenador.

## Preguntas y respuestas {#faq}

### ¿Qué formatos puede leer y escribir? {#faq.formats}

Lee PNG, JPEG, WebP, GIF, BMP, ICO, AVIF y SVG, y escribe PNG, JPEG y WebP; {{ui:options.icons}} escribe también
favicon.ico ([MDN: image file types](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Image_types)).
El tipo se lee de los primeros bytes del archivo, no de su nombre: unos bytes JPEG en un archivo llamado .png se leen
como JPEG. HEIC y TIFF se reconocen y se rechazan por su nombre, porque Chrome no puede decodificarlos. Cualquier otra
cosa: {{ui:says.notAnImage}}

### ¿Qué significan las notas bajo un archivo? {#faq.notes}

- {{ui:says.animated}} El resultado es una imagen fija.
- {{ui:says.depth16}}
- {{ui:says.cmyk}}
- Un ICO contiene varias imágenes: se convierte la que decodifica Chrome, y la nota nombra su tamaño.
- {{ui:says.undecodable}}
- {{ui:says.sizeUnknown}} El tamaño se comprueba antes de decodificar nada.

### ¿Convertir a JPEG conserva la transparencia? {#faq.transparency}

No: JPEG no tiene canal alfa
([MDN: JPEG](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Image_types#jpeg_joint_photographic_experts_group_image)).
La herramienta dice {{ui:says.jpegAlpha}} El color es {{ui:options.background}}, {{facts.defaults.background}} (blanco)
por defecto. PNG y WebP conservan la transparencia, también el WebP con pérdida.

### ¿Convertir pierde calidad? {#faq.quality}

PNG no tiene pérdida, y WebP con {{ui:options.lossless}} tampoco: los píxeles de una imagen opaca salen exactamente
como se decodificaron. JPEG y el WebP con pérdida cambian detalle por tamaño según {{ui:options.quality}}, de
{{facts.limits.MIN_QUALITY}} a {{facts.limits.MAX_QUALITY}}: {{facts.defaults.jpegQuality}} por defecto en JPEG y
{{facts.defaults.webpQuality}} en WebP, cada una guardada por separado. El número llega al codificador de Chrome como
una fracción de uno ([MDN: convertToBlob](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas/convertToBlob)).
Con {{ui:options.lossless}} activado, {{ui:options.quality}} queda desactivada.

### ¿Elimina los datos EXIF y la ubicación GPS? {#faq.metadata}

Sí. {{ui:messages.metadata}} Una foto que lleva una orientación EXIF se endereza primero, para que el resultado se vea
igual sin ella, y una nota bajo el archivo lo dice.

### ¿Se suben mis imágenes? {#faq.sent}

No. Las imágenes se leen, se decodifican, se redimensionan y se codifican en la pestaña del navegador y en su worker en
segundo plano; el código de la herramienta no hace ninguna petición de red, así que funciona también sin conexión. Un
SVG se dibuja solo como imagen: sus scripts no se ejecutan y no se carga nada de lo que enlaza. Para un SVG así, la
herramienta dice {{ui:says.svgActive}} Con Pro: {{ui:messages.keeping}}

### ¿Puede convertir un SVG en un PNG grande? {#faq.svg}

Sí. Un SVG se dibuja de nuevo al tamaño que elijas, así que se mantiene nítido, y no necesita {{ui:options.enlarge}}.
Su propio tamaño viene de su width y height, o si no de su viewBox; sin ninguno de los dos, {{ui:says.svgDefault}} Se
lee un SVG de hasta {{facts.limits.MAX_SVG_BYTES}} bytes. Un caso se rechaza: {{ui:says.svgForeignObject}}

### ¿Por qué mi imagen no es más grande tras cambiar el tamaño? {#faq.enlarge}

Una imagen nunca se amplía en silencio. Sin {{ui:options.enlarge}}, la herramienta conserva el tamaño original y lo
dice; con ello, la nota dice que ampliar no añade detalle. Con {{ui:sizeModes.both}}, {{ui:options.fit}} decide la
forma: {{ui:fits.contain}} conserva las proporciones dentro del cuadro, {{ui:fits.cover}} lo llena y recorta los
bordes, y {{ui:fits.exact}} estira la imagen hasta él.

### ¿Qué crea para un favicon? {#faq.favicon}

favicon.ico con los tamaños que marques, de 16 a 256 píxeles, con sus imágenes escritas como
{{ui:icoImageKinds.png}} o como {{ui:icoImageKinds.bmp}}. El conjunto {{ui:iconSets.favicon}} añade
favicon-16x16.png, favicon-32x32.png y apple-touch-icon.png de 180 píxeles, relleno con {{ui:options.background}};
{{ui:iconSets.extension}} crea icon16.png, icon32.png, icon48.png e icon128.png; {{ui:iconSets.pwa}} crea
icon-192.png e icon-512.png. {{ui:options.markup}} da las líneas `<link rel="icon">`
([MDN: rel](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/rel)) y los `icons` del manifiesto
de una extensión o de una aplicación web ([W3C Web Application Manifest](https://www.w3.org/TR/appmanifest/)).
Desde un origen que no es cuadrado: {{ui:says.notSquare}}

### ¿Qué tamaño de imagen admite? {#faq.limits}

Hasta {{facts.limits.MAX_FILES}} archivos a la vez; el resto se deja fuera con una nota. Un archivo de hasta
{{facts.limits.MAX_FILE_BYTES}} bytes, y una imagen cuya cabecera declare como máximo
{{facts.limits.MAX_SOURCE_PIXELS}} píxeles: una declaración mayor se rechaza antes de decodificar. Un resultado tiene
como máximo {{facts.limits.MAX_OUTPUT_PIXELS}} píxeles y {{facts.limits.MAX_SIDE}} píxeles por lado, el lienzo más
grande que crea Chrome.

### ¿Existe un conversor de imágenes como extensión de Chrome? {#faq.extension}

Sí: DevTab.Dev. Añádela a Chrome desde Chrome Web Store, a Edge desde Microsoft Edge Add-ons o a Firefox desde Firefox Add-ons, y el mismo conversor de imágenes se abre desde la nueva pestaña, sin conexión y sin enviar nada a ningún sitio.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
