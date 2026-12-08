---
title: Generador Lorem ipsum online
description: 'Generador Lorem ipsum de texto de relleno: un número de palabras, frases o párrafos, en texto plano o HTML. Se hace en la pestaña, sin conexión.'
draft: true
keywords: [generador lorem ipsum, lorem ipsum, generador de lorem ipsum, texto de relleno, texto de ejemplo, texto de prueba]
params:
  keyphrases: [generador de lorem ipsum, texto de relleno]
---

# Generador Lorem ipsum: texto de relleno

{{facts.summary}}

{{media.demo}}

La herramienta Lorem Ipsum genera texto de relleno de la longitud que necesitas: para una maqueta, una plantilla de
correo, una prueba de página o una fila de una base de datos. Nadie lo tomará por texto de verdad.

Las palabras salen del clásico párrafo de Lorem ipsum, combinadas al azar. El texto se genera en la pestaña del
navegador y funciona sin conexión.

## Cómo funciona {#how}

La herramienta se abre con tres párrafos ya generados. Elige {{ui:units.words}}, {{ui:units.sentences}} o
{{ui:units.paragraphs}} y escribe cuántos en {{ui:options.count}}: el texto sigue al instante. La línea bajo el resultado
cuenta sus palabras y caracteres.

Un cambio de ajuste conserva las elecciones aleatorias hechas hasta ahora. Pide cuatro párrafos en lugar de tres, y los
tres primeros se quedan como estaban. {{ui:options.generate}} genera un texto nuevo con los mismos ajustes.
{{kit:copy.copy}} pone todo el resultado en el portapapeles.

## Paso a paso {#steps}

### Palabras, el comienzo clásico y uno aleatorio {#tour.main}

1. {{ui:units.words}}: tres palabras, del comienzo clásico. {#step.main.words}
2. Más palabras: tras el comienzo, son aleatorias. {#step.main.count}
3. Desactiva {{ui:options.startWithLorem}}: todo aleatorio. {#step.main.opening}
4. {{kit:copy.copy}} toma todo el texto. {#step.main.copy}

### Una cantidad fuera de rango {#tour.count}

1. Más de {{facts.limits.MAX_PARAGRAPHS}} párrafos se rechaza: el texto se queda como estaba. {#step.count.tooMany}
2. De nuevo en rango: el primer párrafo es el mismo. {#step.count.inRange}
3. {{ui:options.generate}} genera un texto nuevo con los mismos ajustes. {#step.count.generate}

## Ajustes {#settings}

{{facts.settings}}

- Qué cuenta la cantidad: palabras, frases o párrafos. Una cantidad por encima del límite de la nueva unidad pasa a ser
  ese límite. {#setting.unit}
- Cuántas palabras, frases o párrafos generar. {#setting.count}
- Empieza el texto con `Lorem ipsum dolor sit amet, consectetur adipiscing elit.` Desactivado, todas las palabras son
  aleatorias. {#setting.startWithLorem}
- {{ui:formats.plain}} pone una línea vacía entre párrafos. HTML pone cada párrafo en una etiqueta `<p>`. {#setting.format}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Preguntas y respuestas {#faq}

### ¿Qué significa Lorem ipsum? {#faq.meaning}

Nada en conjunto. El párrafo clásico es un pasaje alterado del «De finibus bonorum et malorum» de Cicerón (secciones
1.32–33, 45 a. C.): palabras latinas, cortadas y cambiadas, que ya no forman frases. Llena una maqueta como un texto
real, y nadie se detiene a leerlo.

### ¿Qué palabras usa? {#faq.words}

Solo las palabras del párrafo clásico que empieza por `Lorem ipsum dolor sit amet`, cada una contada una vez, en
minúsculas. La herramienta las elige al azar, todas con la misma probabilidad, y nunca la misma palabra dos veces
seguidas. Todo texto empieza por las palabras de la primera frase clásica,
`Lorem ipsum dolor sit amet, consectetur adipiscing elit.`, salvo que {{ui:options.startWithLorem}} esté desactivado.

### ¿Cuánto miden sus frases y párrafos? {#faq.length}

Una frase tiene de 5 a 14 palabras, con una coma en algún punto del medio cuando tiene 9 o más. Un párrafo tiene de 3 a 6
frases. Para una longitud exacta, elige {{ui:units.words}}: la línea bajo el resultado cuenta las palabras y los
caracteres.

### ¿Cuánto texto puede generar? {#faq.limits}

Hasta {{facts.limits.MAX_WORDS}} palabras, {{facts.limits.MAX_SENTENCES}} frases o {{facts.limits.MAX_PARAGRAPHS}}
párrafos. Una cantidad por encima del límite se rechaza con un mensaje bajo {{ui:options.count}}; un cambio a una unidad
con un límite menor baja la cantidad a ese límite.

### ¿Puede generar HTML? {#faq.html}

Sí. Con {{ui:options.format}} en HTML, cada párrafo va en una etiqueta `<p>`, un párrafo por línea. {{ui:formats.plain}}
pone en su lugar una línea vacía entre párrafos. Las palabras son las mismas en ambos.

### ¿Por qué cambia el texto cuando cambio un ajuste, y cuándo no? {#faq.random}

Un cambio de ajuste conserva las elecciones aleatorias hechas hasta ahora: pide cuatro párrafos en lugar de tres, y los
tres primeros se quedan como estaban. {{ui:options.generate}} genera un texto nuevo con los mismos ajustes. Las
elecciones vienen del generador aleatorio criptográfico del navegador. Con Pro, el historial guarda los ajustes, no el
texto: una entrada se abre con un texto nuevo.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
