---
title: Validador y generador de JSON Schema
description: 'Valida JSON con un JSON Schema (borrador 4 a 2020-12), ve cada incumplimiento en su sitio o genera un esquema a partir de ejemplos. Sin conexión.'
draft: true
keywords: [validador json schema, validar json schema, generador json schema, generar json schema, json schema 2020-12, esquema openapi]
params:
  keyphrases: [validador json schema, generador json schema]
---

# Validador y generador de JSON Schema

{{facts.summary}}

{{media.demo}}

JSON Schema comprueba un documento JSON con un esquema y enumera cada incumplimiento: dónde está en el documento, qué
falla y qué palabra clave del esquema lo dice. También hace lo contrario: escribe un esquema a partir de uno o varios
documentos de ejemplo. Funciona en la pestaña del navegador, sin conexión, y nunca descarga nada: los esquemas a los que
apunta un `$ref` se pegan en la página.

Los números se comparan con exactitud: 0.3 es múltiplo de 0.1 y un número de 20 cifras no se redondea. Si una clave se
repite en el documento, se comprueban todos sus valores.

## Cómo funciona {#how}

En {{ui:options.validate}}, pega el esquema en {{ui:panes.schema}} y el documento en {{ui:panes.document}}. No hay
ningún botón que pulsar: la comprobación se ejecuta un instante después de que dejes de escribir. La línea bajo el
esquema indica su borrador, leído de `$schema`, o de {{ui:options.draftWithoutSchema}} cuando el esquema no lo tiene.

Primero se comprueba el esquema con su metaesquema. Si tiene errores, aparecen en {{ui:panes.problems}}, y el documento
se comprueba cuando el esquema es válido.

Si no, la herramienta dice {{ui:messages.valid}} o enumera las {{ui:panes.violations}}. Cada fila muestra el lugar en el
documento (un JSON Pointer con su línea y columna), una frase sobre qué corregir y el lugar de la palabra clave en el
esquema. Un `anyOf` o `oneOf` fallido muestra debajo la causa en cada rama. Haz clic en el lugar para llevar el cursor
allí. {{ui:panes.copyViolations}} las copia todas como texto, una por línea.

Un `$ref` a otro archivo nunca se descarga: la herramienta lo nombra. {{ui:options.addReferenced}} abre un campo para
ese esquema; se encuentra por su `$id`.

{{ui:options.generateSchema}} toma uno o varios valores JSON en {{ui:panes.samples}}, uno tras otro (JSON Lines
funciona). El esquema recibe los tipos que ha visto; una propiedad es obligatoria cuando todos los ejemplos la tienen.
{{ui:options.validateWithIt}} lleva el esquema a {{ui:options.validate}}.

El trabajo se ejecuta en un worker en segundo plano, así que la página sigue respondiendo. Una comprobación que tarde más
de {{facts.limits.TIMEOUT_MS}} ms se detiene; un botón junto al mensaje la ejecuta otra vez con un límite mayor.

## Paso a paso {#steps}

### Encuentra qué rompe un documento {#tour.main}

1. Pega un esquema: debajo se ve su borrador. {#step.main.schema}
2. Pega el documento: cada incumplimiento muestra dónde está y qué corregir. {#step.main.document}
3. Haz clic en el lugar para llevar el cursor allí. {#step.main.place}
4. Corrige el valor: el documento es válido. {#step.main.fix}

### Genera un esquema a partir de ejemplos {#tour.generate}

{{media.shot.generated}}

1. Elige {{ui:options.generateSchema}}. {#step.generate.task}
2. Pega ejemplos: el esquema tiene sus tipos; lo que todos comparten es obligatorio. {#step.generate.samples}
3. {{ui:options.validateWithIt}} lleva el esquema a {{ui:options.validate}}. {#step.generate.validate}

## Ajustes {#settings}

{{facts.settings}}

- {{ui:options.validate}} comprueba un documento con un esquema; {{ui:options.generateSchema}} escribe un esquema a
  partir de ejemplos. {#setting.task}
- El borrador para un esquema sin `$schema`. Un esquema que indica su borrador se lee con ese borrador. {#setting.draft}
- Comprueba `format` (fechas, direcciones de correo, nombres de host, direcciones IP, URI, UUID y el resto) en lugar de
  tratarlo como una nota, en todos los borradores. {#setting.formats}
- El borrador para el que se escribe el esquema generado: su `$schema` y las palabras clave que puede usar.
  {#setting.inferDraft}
- Una posición que contiene solo cadenas, con hasta {{facts.limits.MAX_ENUM}} valores distintos, recibe un `enum` (un
  único valor recibe un `const`). {#setting.enums}
- Una posición de cadenas que comparten un formato recibe ese `format`. {#setting.inferFormats}
- Añade `"additionalProperties": false` a cada objeto. {#setting.closed}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Desde la pestaña nueva {#new-tab}

{{facts.newTab}}

## Preguntas y respuestas {#faq}

### ¿Por qué mi documento es válido cuando un valor incumple su `format`? {#faq.format}

Porque `format` es una nota hasta que pides la comprobación: el estándar dice que la validación de formatos debe estar
desactivada por defecto
([JSON Schema 2020-12 Validation, sección 7.2.1](https://datatracker.ietf.org/doc/html/draft-bhutton-json-schema-validation-01#section-7.2.1)).
Activa {{ui:options.checkFormats}} y se comprueban `date-time`, `date`, `time`, `duration`, `email`, `hostname`,
`ipv4`, `ipv6`, `uri`, `uuid`, `regex` y los demás formatos del estándar, en todos los borradores. Un esquema cuyo
metaesquema nombra el vocabulario format-assertion también tiene sus formatos comprobados con el interruptor apagado. Un
formato que el estándar no define nunca se comprueba. Los nombres de host internacionalizados se comprueban sin la regla
Bidi de [RFC 5893](https://www.rfc-editor.org/rfc/rfc5893.html).

### ¿Por qué dice que una propiedad no está permitida? {#faq.additional}

Dos palabras clave prohíben propiedades, y el incumplimiento nombra la que lo hizo. `additionalProperties` solo ve
`properties` y `patternProperties` del mismo objeto de esquema
([JSON Schema 2020-12, sección 10.3.2.3](https://datatracker.ietf.org/doc/html/draft-bhutton-json-schema-01#section-10.3.2.3)):
una propiedad declarada en una rama de `allOf` o en un esquema al que apunta un `$ref` es adicional para él. Desde
2019-09, `unevaluatedProperties` ve todas las propiedades que han evaluado los subesquemas aplicados en el lugar,
incluidas las de `allOf` y `$ref`
([sección 11.3](https://datatracker.ietf.org/doc/html/draft-bhutton-json-schema-01#section-11.3)). Para ampliar un
esquema cerrado con `allOf`, escribe `"unevaluatedProperties": false` una vez arriba en lugar de
`"additionalProperties": false` en cada parte.

### ¿Qué significa un incumplimiento de `oneOf` o `anyOf`? {#faq.oneof}

`anyOf` necesita que coincida al menos uno de sus esquemas, `oneOf` exactamente uno
([JSON Schema 2020-12, sección 10.2.1](https://datatracker.ietf.org/doc/html/draft-bhutton-json-schema-01#section-10.2.1)).
Cuando un valor coincide con más de un esquema de un `oneOf`, el incumplimiento dice cuántos y cuáles, contados desde 0
como en el lugar de la palabra clave: los esquemas se solapan, y quizá querías `anyOf`. Cuando no coincide con ninguno,
las causas de cada rama se enumeran bajo el incumplimiento. Si solo una rama tiene el tipo del valor, se muestran sus
propios incumplimientos, porque es la rama que querías.

### ¿Por qué no se resuelve un `$ref`? {#faq.ref}

La herramienta nunca descarga un esquema: un `$ref` a otro archivo es un identificador, y el estándar dice que un
validador no debe suponer una petición de red
([JSON Schema 2020-12, sección 8.2.3](https://datatracker.ietf.org/doc/html/draft-bhutton-json-schema-01#section-8.2.3)).
Esa referencia aparece en {{ui:panes.problems}} con el `$id` que debe tener el esquema que falta. Pulsa
{{ui:options.addReferenced}}:
{{ui:messages.referencedHint}} Puedes añadir hasta {{facts.limits.MAX_REFERENCED}}. Un esquema referenciado sin `$id`
dice {{ui:notes.noId}} Un `$ref` dentro del esquema que no apunta a nada de él también es un problema del esquema.

### ¿Qué borradores admite y cómo elige uno? {#faq.drafts}

[2020-12](https://datatracker.ietf.org/doc/html/draft-bhutton-json-schema-01),
[2019-09](https://datatracker.ietf.org/doc/html/draft-handrews-json-schema-02),
[borrador 7](https://datatracker.ietf.org/doc/html/draft-handrews-json-schema-01),
[borrador 6](https://datatracker.ietf.org/doc/html/draft-wright-json-schema-01) y
[borrador 4](https://datatracker.ietf.org/doc/html/draft-zyp-json-schema-04). El borrador se lee del `$schema` del
esquema, con http o https, con o sin el `#` final; un esquema sin `$schema` se lee con
{{ui:options.draftWithoutSchema}}, {{facts.defaults.draft}} por defecto. La línea bajo el esquema dice cuál es su
borrador y de dónde viene. El esquema se comprueba primero con el metaesquema de ese borrador, y sus errores se
enumeran en {{ui:panes.problems}}. Todas las pruebas obligatorias de la JSON-Schema-Test-Suite oficial pasan en los
cinco borradores.

### ¿Por qué `pattern` coincide con un valor que no debería? {#faq.pattern}

Un patrón no está anclado: `[a-z]+` coincide con `"abc1"`, porque coincide una parte. Escribe `^[a-z]+$` para que
coincida con el valor entero. Los patrones son expresiones regulares de JavaScript con la bandera `u`
([JSON Schema 2020-12, sección 6.4](https://datatracker.ietf.org/doc/html/draft-bhutton-json-schema-01#section-6.4)).
Un patrón que no es una expresión regular válida es un problema del esquema, con el motivo que da el navegador.

### ¿Por qué dice que la validación tarda demasiado? {#faq.slow}

Una comprobación que se ejecuta más de {{facts.limits.TIMEOUT_MS}} ms se detiene, para que la página siga respondiendo.
La causa habitual es un `pattern` como `(a+)+`, con el que algunas cadenas hacen que una expresión regular lo intente
durante muchísimo tiempo. El botón junto al mensaje ejecuta la comprobación otra vez con un límite de
{{facts.limits.LONG_TIMEOUT_MS}} ms. Las comprobaciones de formatos tardan en proporción a la cadena.

### ¿Qué tamaño pueden tener el esquema y el documento? {#faq.limits}

Un esquema, y cada esquema referenciado, de hasta {{facts.limits.MAX_SCHEMA}} caracteres; un documento, o ejemplos, de
hasta {{facts.limits.MAX_DOCUMENT}}. La página muestra los primeros {{facts.limits.MAX_ROWS}} incumplimientos, y
{{ui:panes.copyViolations}} copia hasta {{facts.limits.MAX_VIOLATIONS}}; más allá la lista se corta y lo dice, y aun así
se decide si el documento es válido.

### ¿Se envían mi esquema y mi documento a algún sitio? {#faq.sent}

No. La comprobación se ejecuta en un worker en segundo plano de la pestaña del navegador, su código no hace ninguna
petición de red y un `$ref` nunca se descarga, así que funciona también sin conexión. Con Pro, el historial guarda el
esquema, el documento, los esquemas referenciados y los ejemplos en este navegador, en claro: una contraseña maestra no
los cifra.

### ¿Cómo genera un esquema a partir de JSON? {#faq.generate}

{{ui:options.generateSchema}} lee uno o varios valores JSON en {{ui:panes.samples}}. Cada posición recibe los tipos que
tienen sus valores: `integer` cuando todos los números son enteros. Los objetos se fusionan, y una propiedad es
obligatoria cuando todos los objetos de ese lugar la tienen. `enum`, `format` y `"additionalProperties": false` se
añaden solo cuando activas {{ui:options.enums}}, {{ui:options.formats}} o {{ui:options.noAdditional}}; una posición con
más de {{facts.limits.MAX_ENUM}} cadenas distintas no recibe `enum`. Cada ejemplo es válido con el esquema hecho a
partir de él, y {{ui:options.validateWithIt}} te permite comprobar más documentos con él.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
