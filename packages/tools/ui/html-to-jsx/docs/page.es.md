---
title: Conversor de HTML a JSX
description: 'Convierte HTML o SVG a JSX para React: className, htmlFor, objetos de estilo, etiquetas autocerradas y manejadores. Funciona en la pestaña, sin conexión.'
draft: true
keywords: [html a jsx, html a react, convertir html a jsx, svg a jsx, conversor jsx, classname]
params:
  keyphrases: [html a jsx, svg a jsx]
---

# Conversor de HTML a JSX

{{facts.summary}}

{{media.demo}}

La herramienta HTML a JSX convierte un trozo de marcado — un diseño de una maqueta, un icono, un ejemplo de la
documentación — en JSX que puedes poner en un componente de React. Funciona en la pestaña del navegador y sin
conexión: el marcado nunca se envía a ningún sitio.

El marcado lo lee el propio analizador de HTML del navegador, así que las etiquetas sin cerrar o mal colocadas se
corrigen como las corrige una página. Nada de lo que contiene se ejecuta y nada se carga.

## Cómo funciona {#how}

Pega o escribe HTML o SVG a la izquierda. El JSX aparece enseguida a la derecha:

- `class` pasa a `className`, `for` a `htmlFor`, `tabindex` a `tabIndex`, `stroke-width` a `strokeWidth`; `data-*` y
  `aria-*` se quedan como están.
- `style="…"` pasa a un objeto de estilo, y `<br>` pasa a `<br />`.
- `checked` y `value` en un campo de formulario pasan a `defaultChecked` y `defaultValue`, para que React no avise de
  un campo sin `onChange`.
- Un manejador en línea como `onclick="save()"` pasa a una función flecha con el mismo código. Una nota te pide que lo
  revises.
- Los comentarios pasan a `{/* … */}`, y las llaves en el texto se escapan.
- Varios elementos juntos se envuelven en `<>…</>`. Una página entera da el contenido de su `<body>`.

Las notas bajo el resultado dicen qué cambió además de los nombres, o qué se dejó fuera.

Una entrada de hasta {{facts.limits.LIVE_INPUT}} caracteres se convierte en cada cambio. Una mayor espera a
{{ui:options.convert}} (Ctrl+Intro). La herramienta admite hasta {{facts.limits.MAX_INPUT}} caracteres.

## Paso a paso {#steps}

### Convertir un campo de formulario y envolverlo en un componente {#tour.main}

1. Pega HTML. `class`, `for` y `style` pasan a JSX al instante, y una nota pide revisar el manejador.
   {#step.main.paste}
2. Activa {{ui:options.component}}: el JSX va en un componente. {#step.main.component}
3. {{kit:copy.copy}} copia el resultado. {#step.main.copy}

### Una página entera con un icono SVG {#tour.page}

{{media.shot.document}}

1. Pega una página entera: sale el contenido del body, y los atributos SVG toman nombres de React. {#step.page.document}

## Ajustes {#settings}

{{facts.settings}}

- Envuelve el JSX en `export default function Component() { return (…); }`, listo para guardarlo como archivo.
  {#setting.component}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Preguntas y respuestas {#faq}

### ¿Qué atributos renombra? {#faq.attributes}

Aquellos cuyo nombre en React es distinto, según la tabla de nombres del propio React: `class` pasa a `className`,
`for` a `htmlFor`, `tabindex` a `tabIndex`, `charset` a `charSet`, `stroke-width` a `strokeWidth`, `xlink:href` a
`xlinkHref`, `viewbox` a `viewBox`. `id`, `href`, `role`, `data-*`, `aria-*` y los nombres que React no conoce, como
`hx-get`, se quedan como se escribieron. Además de los nombres:

- Un indicador como `disabled` u `open` se escribe sin valor, sea cual sea su valor: en HTML lo que cuenta es su
  presencia, así que `disabled="false"` sigue estando desactivado
  ([MDN](https://developer.mozilla.org/en-US/docs/Glossary/Boolean/HTML)).
- Un número pasa a `{2}` en una propiedad que React tipa como número, como `colSpan` o `tabIndex`, solo cuando está
  escrito como lo escribe JavaScript; `007` se queda como cadena.
- En un elemento personalizado, como `<my-el>`, todos los nombres se quedan como se escribieron salvo `class`.
- Un nombre que JSX no puede escribir, como `@click` o `:class`, va a un objeto de propagación:
  `{...{ '@click': 'go()' }}`.

### ¿Cómo convierte el atributo style? {#faq.style}

`style="…"` ([MDN](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/style)) pasa a un
objeto: `margin-top` pasa a `marginTop`, `-webkit-line-clamp` a `WebkitLineClamp`, `-ms-flex` a `msFlex`, y una
propiedad personalizada como `--gap` se queda como clave entre comillas. Los valores se quedan como cadenas, como se
escribieron, salvo `0` y los números en las propiedades en las que React no añade unidad, como `opacity`, `zIndex` o
`lineHeight`. Un punto y coma dentro de comillas o de `url(…)` no divide una declaración. Cuando una propiedad se
repite, gana la última, como en CSS. Un objeto de estilo de React no puede llevar `!important`, así que se descarta, y
la herramienta dice {{ui:notes.important}}

### ¿Por qué cada etiqueta vacía termina en />? {#faq.self-closing}

JSX cierra cada elemento. Un elemento vacío como `<br>`, `<img>` o `<input>`
([MDN](https://developer.mozilla.org/en-US/docs/Glossary/Void_element)) pasa a `<br />`, y cualquier elemento sin
hijos se escribe igual: `<div></div>` pasa a `<div />`.

### ¿Por qué value pasó a defaultValue? {#faq.default-value}

En `<input>`, `<select>` y `<textarea>`, `value` pasa a `defaultValue` y `checked` pasa a `defaultChecked`, para que el
campo empiece con ese valor y la persona aún pueda cambiarlo. El texto dentro de un `<textarea>` pasa a su
`defaultValue`. Una `<option>` marcada con `selected` se traslada a su `<select>`, y la herramienta dice
{{ui:notes.selected}} Un select simple toma la última opción marcada como seleccionada, que es la que muestra un
navegador; uno con `multiple` las toma todas, como un array. En otros elementos, como `<button>`, `value` sigue siendo
`value`.

### ¿Qué pasa con onclick y otros manejadores en línea? {#faq.handlers}

Un atributo de evento que React conoce pasa a una función flecha con el mismo código: `onclick="save()"` pasa a
`onClick={() => { save() }}`, con `(event)` cuando el código usa `event`. `ondblclick` pasa a `onDoubleClick`,
`onfocusin` a `onFocus`, `onfocusout` a `onBlur`. Una nota cuenta los manejadores y te pide que los revises, porque el
código no se reescribe. Un atributo de evento que React no conoce se deja fuera, y también el código cuyos paréntesis,
comillas o comentarios no se cierran; las notas los nombran. Un `<script>` guarda su código en una plantilla literal, y
la herramienta dice {{ui:notes.script}}

### ¿Cómo se escriben los comentarios, el texto y los espacios? {#faq.text}

Un comentario pasa a `{/* … */}`; un `*/` dentro de él pasa a `* /`, para que no pueda terminar el comentario antes de
tiempo. `{`, `}`, `<` y `>` en el texto pasan a `{'{'}` y similares, y un espacio de no separación pasa a `&nbsp;`. Los
demás caracteres, como `©`, el cirílico o los emojis, se quedan como están. Los espacios y los saltos de línea se
conservan como los muestra un navegador: una tira de ellos es un solo espacio, y los de los bordes de un bloque se
eliminan. El texto de un `<pre>` se conserva exactamente, en una plantilla literal.

### ¿Puede convertir una página entera o un archivo SVG? {#faq.document}

Sí. Una entrada que empieza por `<!doctype` o `<html` da el contenido de su `<body>`, y la herramienta dice
{{ui:notes.document}} Los atributos SVG toman sus nombres de React, y los espacios entre formas, que son solo
maquetación, se eliminan. Varios elementos juntos se envuelven en un fragmento, `<>…</>`, y {{ui:options.component}}
pone el resultado dentro de un componente de función. Una fila o una celda de tabla pegada sola se lee dentro de una
tabla, así que no se pierde.

### ¿Y si mi HTML está roto? {#faq.broken}

El marcado lo lee el propio analizador de HTML del navegador, así que se corrige como lo corrige una página: un `<div>`
sin cerrar se cierra, y las etiquetas mal anidadas como `<b><i>x</b></i>` pasan a `<b><i>x</i></b>`. No hay mensaje de
error; el resultado es lo que construyó el navegador. Un elemento cuyo nombre JSX no puede escribir se deja fuera,
conservando su contenido, y una nota lo nombra.

### ¿El HTML pegado ejecuta o carga algo? {#faq.safe}

No. La herramienta analiza el marcado con el `DOMParser` del navegador en un documento que nunca se muestra
([MDN](https://developer.mozilla.org/en-US/docs/Web/API/DOMParser/parseFromString)): sus scripts y manejadores no se
ejecutan, y sus imágenes, marcos, archivos enlazados y `url()` en los estilos no se descargan — las pruebas de
navegador de la herramienta comprueban que no se hace ninguna petición. El código de la propia herramienta no hace
ninguna petición de red, así que funciona sin conexión. Con Pro, el historial guarda en este navegador el HTML y el
JSX, en claro: una contraseña maestra no los cifra.

### ¿Qué tamaño de entrada admite? {#faq.limits}

Hasta {{facts.limits.MAX_INPUT}} caracteres; por encima, {{ui:status.tooLarge max=MAX_INPUT}} Hasta
{{facts.limits.LIVE_INPUT}} caracteres se convierten en cada cambio; una entrada mayor dice {{ui:status.large}} Un
marcado que anida elementos a más de {{facts.limits.MAX_NESTING}} niveles, contando `<html>` y `<body>`, se rechaza
antes de analizarlo: más allá, el analizador de Chrome deja de anidar, y el resultado no sería el anidamiento que
escribiste.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
