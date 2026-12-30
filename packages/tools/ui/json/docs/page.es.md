---
title: Formatear y validar JSON, extensión Chrome
description: 'Formatear json, validar json y minificar en una pestaña o como extensión de Chrome. Números y orden de claves se respetan, y nada sale de tu equipo.'
keywords: [formatear json, validar json, formateador json, validador json, embellecedor json, minificar json, ordenar claves json, jsonc]
params:
  keyphrases: [formateador json, validador json]
---

# Formatear JSON y validar JSON, también extensión de Chrome

{{facts.summary}}

{{media.demo}}

La herramienta JSON formatea, comprueba y minifica JSON mientras lo pegas. Funciona en la pestaña del navegador y sin
conexión: el texto no se envía a ningún sitio.

Cambia la disposición y nada más. Los números se quedan como están escritos, así que un id de 20 dígitos no se redondea.
Las claves conservan su orden salvo que pidas ordenarlas, y una clave repetida se conserva y se señala.

## Cómo funciona {#how}

Pega o escribe JSON en {{ui:panes.input}}, o abre un archivo con {{ui:options.openFile}}. El resultado aparece en
{{ui:panes.result}} al instante. Bajo la entrada, la herramienta dice {{ui:messages.valid}} o nombra la línea y la
columna del primer error; púlsalo para poner el cursor ahí.

Una entrada de hasta {{facts.limits.LIVE_INPUT}} caracteres se comprueba con cada cambio. Una mayor espera a
{{ui:options.run}} y se procesa en un worker en segundo plano, así que la página sigue respondiendo. La herramienta
admite hasta {{facts.limits.MAX_INPUT}} caracteres.

## Paso a paso {#steps}

### Formatear, ordenar y minificar {#tour.main}

1. Pega JSON. Se formatea al instante: {{ui:messages.valid}}. {#step.main.paste}
2. Activa {{ui:options.sortKeys}}: claves en orden alfabético; los arrays no cambian. {#step.main.sort}
3. Elige {{ui:options.minify}} para una línea sin espacios. {#step.main.minify}
4. {{kit:copy.copy}} copia el resultado. {#step.main.copy}

### JSON con comentarios {#tour.comments}

{{media.shot.comment-refused}}

1. Un comentario no es JSON: se nombran línea y columna. {#step.comments.refused}
2. Con {{ui:options.allowComments}}, el resultado es JSON estricto, sin comentario ni coma final. {#step.comments.allowed}

## Ajustes {#settings}

{{facts.settings}}

- {{ui:options.format}} imprime el JSON con sangría. {{ui:options.minify}} quita todos los espacios y saltos de línea
  que la sintaxis no necesita. {#setting.mode}
- Cuánto se sangra cada nivel en el modo {{ui:options.format}}. {#setting.indent}
- Pone las claves de cada objeto en orden alfabético, en todos los niveles. Los arrays conservan su orden. Útil antes de
  comparar dos documentos. {#setting.sortKeys}
- Admite JSON con comentarios y comas finales, como un tsconfig.json. El resultado es JSON estricto: los comentarios y
  las comas finales se quitan, y una nota dice cuántos. {#setting.allowComments}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Desde la pestaña nueva {#new-tab}

{{facts.newTab}}

## Úsalo como extensión de Chrome {#extension}

DevTab.Dev es una extensión para Chrome, Edge y Firefox, y este formateador de JSON es una de sus herramientas. Instalada desde Chrome Web Store, Microsoft Edge Add-ons o Firefox Add-ons, se abre en una pestaña del navegador sin este sitio, funciona sin conexión y mantiene el JSON en tu ordenador.

## Preguntas y respuestas {#faq}

### ¿Por qué mi JSON no es válido? {#faq.invalid}

La herramienta nombra la línea y la columna del primer error y dice qué falla; púlsalo para poner el cursor ahí. Las
causas habituales, con las palabras de la herramienta:

- {{logic:trailing comma}}: una coma tras el último elemento de un objeto o un array. JSON no la admite
  ([RFC 8259, secciones 4 y 5](https://www.rfc-editor.org/rfc/rfc8259.html#section-4)).
- {{logic:strings must be in double quotes}} o {{logic:property names must be in double quotes}}: las comillas simples son
  JavaScript, no JSON ([RFC 8259, sección 7](https://www.rfc-editor.org/rfc/rfc8259.html#section-7)).
- {{logic:expected a property name in double quotes}}: una clave sin comillas.
- {{ui:messages.commentsNotAllowed}}: un comentario.

### ¿Qué significan los demás mensajes de error? {#faq.messages}

- {{logic:unexpected end of input}}: el texto se acaba antes de cerrar un objeto, un array o una cadena.
- {{logic:unexpected text after the JSON value: several values, one per line, are JSON Lines, which this tool does not read}}:
  la herramienta lee un solo valor JSON.
- {{logic:leading zeros are not allowed}}: un número como `01`
  ([RFC 8259, sección 6](https://www.rfc-editor.org/rfc/rfc8259.html#section-6)).
- {{logic:empty input}}: no hay nada, o solo espacios y saltos de línea.
- Un carácter que no se ve, como un espacio duro copiado de una página web, se nombra por su punto de código y
  {{logic:(an invisible character)}}.
- {{ui:messages.notUtf8}}: un archivo debe ser UTF-8 ([RFC 8259, sección 8.1](https://www.rfc-editor.org/rfc/rfc8259.html#section-8.1)).

### ¿Puede JSON tener comentarios? {#faq.comments}

No el JSON estricto: la [RFC 8259](https://www.rfc-editor.org/rfc/rfc8259.html) no tiene comentarios, y la herramienta
dice {{ui:messages.commentsNotAllowed}}. Archivos como tsconfig.json son JSON con comentarios y comas finales. Con
{{ui:options.allowComments}} activado, la herramienta dice {{ui:messages.validWithComments}}, y el resultado es JSON
estricto sin los comentarios ni las comas finales; una nota dice cuántos se quitaron.

### ¿Cambiará mis números o el orden de las claves? {#faq.numbers}

No. Los números se copian como están escritos, así que `12345678901234567890` no se redondea y `1.0` sigue siendo `1.0`.
Cuando un número no se puede guardar exactamente en un double, una nota dice que `JSON.parse` en JavaScript lo
cambiaría ([RFC 8259, sección 6](https://www.rfc-editor.org/rfc/rfc8259.html#section-6)). Las claves conservan su orden
salvo que {{ui:options.sortKeys}} esté activado. Una clave repetida se conserva y se señala: los analizadores no se ponen
de acuerdo en cuál gana ([RFC 8259, sección 4](https://www.rfc-editor.org/rfc/rfc8259.html#section-4)).

### ¿Qué diferencia hay entre {{ui:options.format}} y {{ui:options.minify}}? {#faq.modes}

{{ui:options.format}} imprime el JSON con sangría: {{facts.defaults.indent}} por defecto, o {{ui:indents.spaces4}} o
{{ui:indents.tab}} en {{ui:options.indent}}. {{ui:options.minify}} quita todos los espacios y saltos de línea que la
sintaxis no necesita y da una sola línea. Ambos comprueban el JSON igual y copian números, cadenas y sus escapes tal
como están escritos.

### ¿Qué tamaño de JSON admite? {#faq.limits}

Hasta {{facts.limits.MAX_INPUT}} caracteres; por encima, la herramienta dice {{ui:messages.tooLarge max=MAX_INPUT}} Un
archivo de más bytes que eso no se lee: {{ui:messages.fileTooLarge max=MAX_INPUT}} Hasta {{facts.limits.LIVE_INPUT}}
caracteres se comprueban con cada cambio. Una entrada mayor dice {{ui:messages.large}} y se procesa en un worker en
segundo plano, así que la página sigue respondiendo. Un anidamiento de más de {{facts.limits.MAX_DEPTH}} niveles detiene
la comprobación.

### ¿Se envía a algún sitio el JSON que pego? {#faq.sent}

No. La herramienta formatea y comprueba en la pestaña del navegador, y su código no hace ninguna petición de red, así
que funciona también sin conexión. Con Pro, el historial guarda en este navegador aquello en lo que trabajas, y guarda
el JSON en claro: una contraseña maestra no lo cifra.

### ¿Puede validar JSON con un esquema? {#faq.schema}

No, esta herramienta solo comprueba la sintaxis. {{tool:json-schema}} comprueba JSON con un JSON Schema.

### ¿Qué estándar sigue? {#faq.standard}

La [RFC 8259](https://www.rfc-editor.org/rfc/rfc8259.html), el estándar de JSON. Sus notas nombran las secciones en las
que se apoyan: una marca de orden de bytes al principio se omite con {{ui:notes.bom}}

### ¿Existe un formateador de JSON como extensión de Chrome? {#faq.extension}

Sí: DevTab.Dev. Añádela a Chrome desde Chrome Web Store, a Edge desde Microsoft Edge Add-ons o a Firefox desde Firefox Add-ons, y el mismo formateador de JSON se abre desde la nueva pestaña, sin conexión y sin enviar nada a ningún sitio.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
