---
title: Vista previa de HTML sin scripts
description: 'Mira cómo se ve el HTML pegado con sus estilos: un correo, una plantilla, una respuesta del servidor. Los scripts no se ejecutan y no se carga nada de la red.'
draft: true
keywords: [vista previa html, visor html, renderizar html, vista previa de correo html, previsualizar html, ver html]
params:
  keyphrases: [vista previa html, visor html]
---

# Vista previa de HTML sin scripts

{{facts.summary}}

{{media.demo}}

La herramienta Vista previa de HTML muestra cómo se ve un trozo de HTML con sus estilos: un fragmento de correo, una
plantilla, una parte de una página, la respuesta de un servidor. Funciona en la pestaña del navegador: el HTML nunca se
envía a ningún sitio y no se carga nada de lo que nombra.

## Cómo funciona {#how}

Pega o escribe HTML a la izquierda. La vista previa de la derecha sigue cada cambio. Conserva los estilos propios del
HTML — un elemento `<style>` y los atributos `style` — y deja fuera todo lo que se ejecutaría o cargaría:

- los scripts y los manejadores de eventos se eliminan;
- una imagen se muestra como un marco con su texto `alt` y el tamaño de su `width` y `height`;
- las hojas de estilo externas, `@import` y `url(…)` en CSS no se cargan;
- los marcos incrustados y los objetos se eliminan, y las fuentes de medios no se cargan;
- un enlace solo se abre con un clic, en una pestaña nueva, y solo para direcciones `http`, `https` y `mailto`.

La línea sobre la vista previa dice qué no se mostró. La vista previa es un marco aislado en un entorno protegido, sin
scripts y con una política que no deja cargar nada; aunque algo se colara en la comprobación, no podría ejecutarse.

{{ui:options.copy}} copia el HTML comprobado como un solo documento: lo que muestra la vista previa, sin scripts ni
manejadores, con los marcos de imagen en lugar de las imágenes.

Una entrada de hasta {{facts.limits.LIVE_INPUT}} caracteres se dibuja en cada cambio; una mayor, un momento después de
que dejes de escribir. La herramienta admite hasta {{facts.limits.MAX_INPUT}} caracteres.

## Paso a paso {#steps}

### Mirar un correo {#tour.main}

1. Pega HTML. La vista previa conserva sus estilos y la línea de arriba dice qué falta. {#step.main.paste}
2. Un {{ui:options.width}} más estrecho muestra cómo se ve el diseño en un móvil. {#step.main.width}
3. {{ui:options.copy}} copia el HTML comprobado, sin el script y con un marco para la imagen.
   {#step.main.copy}

## Ajustes {#settings}

{{facts.settings}}

- Qué ancho tiene la vista previa. {{ui:options.fit}} toma el ancho de la columna; un ancho fijo mayor que la columna
  se desplaza hacia los lados. {#setting.width}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Desde la pestaña nueva {#new-tab}

{{facts.newTab}}

## Preguntas y respuestas {#faq}

### ¿Es seguro pegar HTML aquí? {#faq.safe}

Sí: la herramienta está hecha para mostrar HTML en el que no confías. Entre él y tu navegador hay tres capas. Primero,
la herramienta comprueba el HTML y elimina los scripts, los manejadores de eventos, los marcos y los objetos, y todo
atributo que cargaría o enviaría algo. Después, la vista previa es un [iframe con sandbox](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe#sandbox)
que solo permite `allow-same-origin`, para que la página pueda poner dentro el HTML comprobado, y `allow-popups` con
`allow-popups-to-escape-sandbox`, para que un enlace se abra en una pestaña normal. Sin `allow-scripts` nada en el marco
se ejecuta; sin `allow-forms` no se envía ningún formulario. Por último, el marco tiene su propia
[Content Security Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy),
`default-src 'none'`: no puede cargarse ningún script, hoja de estilo, imagen, fuente, medio, marco ni conexión. Aunque
algo se colara en la comprobación, no podría ni ejecutarse ni cargar. El HTML nunca se envía a ningún sitio y la
herramienta funciona sin conexión. Con Pro, el historial guarda en claro el HTML que escribiste o pegaste: una
contraseña maestra no lo cifra.

### ¿La vista previa carga imágenes, fuentes o cualquier otra cosa de la red? {#faq.load}

No. Una imagen, también una escrita como dirección `data:`, se muestra como un marco de línea discontinua con su texto
`alt` y el tamaño de su `width` y `height`; pasa el cursor sobre el marco para ver la dirección que no se cargó. Las
hojas de estilo externas, `@import`, `url(…)` en CSS, las fuentes de `@font-face`, las fuentes de vídeo y audio, los
marcos y los objetos se dejan fuera; una fuente instalada en tu ordenador se sigue usando por su nombre. Un enlace no
carga nada hasta que haces clic. La línea sobre la vista previa cuenta lo que no se mostró, y la línea bajo ella dice:
{{ui:hint}}

### ¿Por qué no se ejecuta mi JavaScript? {#faq.scripts}

La herramienta muestra el HTML sin ejecutarlo: los elementos `<script>` y los manejadores de eventos `on…` se
eliminan y se cuentan en la línea sobre la vista previa, y un enlace `javascript:` no se abre. Los botones y los campos
se quedan, y puedes escribir en un campo, pero un formulario nunca se envía: su `action` se elimina, y una pulsación
que lo enviaría se retiene.

### ¿Por qué no se aplican mis estilos? {#faq.css}

Los elementos `<style>` y los atributos `style` se conservan y se aplican. Una hoja de estilo enlazada con
`<link rel="stylesheet">` o `@import` no se carga, así que faltan sus reglas; el CSS pegado en un elemento `<style>`
funciona. Una declaración o una regla que contiene `url(…)`, `image-set()` u otra forma de cargar se corta entera, y el
resto se conserva como está escrito. El CSS se lee como lo lee un navegador, según
[CSS Syntax Level 3](https://www.w3.org/TR/css-syntax-3/), así que también se encuentra una dirección escondida tras un
escape. La vista previa es una página clara sea cual sea el tema de DevTab.Dev, como un navegador muestra el HTML sin
estilos.

### ¿Qué enlaces se abren? {#faq.links}

Los enlaces a direcciones `http`, `https` y `mailto` se abren con un clic, en una pestaña nueva, sin opener y sin
referrer. Cualquier otro enlace — una dirección relativa, un ancla como `#top`, una dirección `javascript:` — se
muestra como texto que no se abre; pasa el cursor sobre él para ver su dirección. Estos enlaces se cuentan en la línea
sobre la vista previa.

### ¿Un correo se verá igual que en un cliente de correo? {#faq.clients}

La vista previa es tu navegador dibujando el HTML con sus propios estilos; no imita a ningún cliente de correo. Un
{{ui:options.width}} más estrecho muestra el diseño con el ancho de un móvil: las media queries del HTML siguen el
ancho de la vista previa.

### ¿Qué copia {{ui:options.copy}}? {#faq.copy}

El HTML comprobado como un solo documento: `<!doctype html>`, un elemento `<style>` con las hojas de estilo y el
cuerpo con sus atributos `style` — lo que muestra la vista previa, sin scripts ni manejadores, con los marcos de imagen
en lugar de las imágenes. Un comentario que contiene marcado, como un comentario condicional para Outlook, se deja
fuera.

### ¿Qué tamaño de HTML admite? {#faq.limits}

Hasta {{facts.limits.MAX_INPUT}} caracteres; por encima, la herramienta dice {{ui:errors.tooLarge max=MAX_INPUT}}
Hasta {{facts.limits.LIVE_INPUT}} caracteres la vista previa sigue cada cambio; una entrada mayor se dibuja
{{facts.limits.SETTLE_MS}} ms después de que dejes de escribir. Elementos anidados a más de {{facts.limits.MAX_DEPTH}}
niveles: {{ui:errors.tooDeep max=MAX_DEPTH}}

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
