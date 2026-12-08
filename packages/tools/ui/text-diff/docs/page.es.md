---
title: Comparar dos textos o código en paralelo
description: 'Comparar dos textos o dos archivos en paralelo, con resaltado de sintaxis y edición en vivo. La comparación se hace en tu pestaña; no se envía nada.'
draft: true
keywords: [comparar dos textos, diff de texto, comparador diff, comparar texto, comparar código, comparar dos archivos, diff en paralelo, herramienta diff]
params:
  keyphrases: [diff de texto, comparar código, comparador diff]
---

# Comparar dos textos y código: diff en paralelo

{{facts.summary}}

Text Diff es el camino hacia Comparar código desde las herramientas: ábrelo desde la lista de herramientas, la búsqueda o
la paleta, y la extensión va directamente a Comparar código, la comparación de dos textos. En DevTab.Dev hay una sola
comparación, y es la misma que usas para el código.

Comparar código muestra el original a la izquierda y el texto cambiado a la derecha. Los bloques cambiados van en color,
las líneas se numeran en ambos lados, y un contador dice cuántos bloques cambiaron y cuántas líneas se añadieron y
quitaron. Los textos se resaltan en el lenguaje que elijas; el lenguaje se toma del nombre del archivo cuando lo hay.

## Cómo funciona {#how}

Suelta uno o dos archivos en la página, ábrelos, pega un texto en cada lado, o cambia un lado a edición y escribe. Con dos
archivos soltados a la vez, el primero es el original. La comparación sigue cada edición, y un lado que editaste se puede
guardar en un archivo.

La comparación se hace en la pestaña del navegador, en un módulo compilado desde Rust, y funciona sin conexión: los textos
nunca se envían a ningún sitio y no se guardan. Hasta que traigas tus propios textos, se muestra un ejemplo.

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Preguntas y respuestas {#faq}

### ¿Por qué Text Diff abre Comparar código? {#faq.opens}

DevTab.Dev tiene una sola comparación de dos textos, Comparar código, y Text Diff es el camino hacia ella desde las
herramientas: la lista, la búsqueda y la paleta lo encuentran con palabras como diff, comparar y en paralelo. Text Diff no
tiene página propia; al abrirlo, pide a la extensión que vaya a Comparar código.

### ¿Me devuelve Atrás adonde estaba? {#faq.back}

Sí. Text Diff sustituye su propia dirección por la de Comparar código en lugar de añadir una, así que Atrás vuelve a la
página en la que estabas antes de abrirlo.

### ¿Es seguro pegar mis textos? {#faq.safe}

Text Diff en sí nunca los ve: no toma ningún texto, no entrega nada a Comparar código, y su código no hace ninguna
petición de red. Los textos los traes a Comparar código. Qué guarda el historial: {{ui:history.records}}

### ¿Puedo abrirlo pegando un texto o un diff en la pestaña nueva? {#faq.paste}

No. Una comparación necesita dos textos, y la pestaña nueva ve solo el que pegas, así que Text Diff no se ofrece para un
texto pegado. Tampoco se reconoce un diff unificado pegado. Abre Text Diff, o Comparar código, y trae ahí los dos textos.

### ¿Por qué dice que no está disponible aquí? {#faq.unavailable}

{{ui:messages.unavailable}} Ves esta línea cuando la página que muestra la herramienta no puede abrir Comparar código: no
tiene comparación, o ir hasta ella falló. En la extensión, Text Diff abre Comparar código al instante.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
