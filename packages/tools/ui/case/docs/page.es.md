---
title: Convertir mayúsculas a minúsculas, camelCase
description: 'Convertir mayúsculas a minúsculas y al revés, o nombres y texto a camelCase, PascalCase, snake_case, kebab-case y Title Case, línea por línea, en una pestaña.'
draft: true
keywords: [convertir mayúsculas a minúsculas, conversor de mayúsculas, conversor camelcase, conversor snake case, kebab case, pascal case, title case, cambiar mayúsculas y minúsculas]
params:
  keyphrases: [conversor de mayúsculas, camelcase a snake_case]
---

# Convertir mayúsculas a minúsculas, camelCase y snake_case

{{facts.summary}}

{{media.demo}}

{{facts.title}} muestra un nombre o un texto en trece formatos a la vez, de camelCase a UPPER CASE, cada uno con su
propio botón {{kit:copy.copy}}. No hay nada que elegir: pega y copia el formato que necesites.

Funciona en la pestaña del navegador, sin conexión: el texto no se envía a ningún sitio.

## Cómo funciona {#how}

Escribe o pega en {{ui:panes.text}}. Cada línea se convierte por separado, así que una lista de nombres sigue siendo una
lista. Un nombre se corta en palabras en los espacios, en la puntuación, en `_ - . /` y donde cambia entre mayúsculas y
minúsculas; las letras en mayúsculas seguidas forman una sola palabra, así que `XMLHttpRequest` es `XML`, `Http` y
`Request`, y un dígito se queda con la palabra anterior.

Los formatos construidos con palabras quitan la puntuación que hay entre ellas. lower case y UPPER CASE solo cambian las
letras y dejan todo lo demás como está. Una línea sin palabras da un formato vacío, y su {{kit:copy.copy}} queda
desactivado.

El texto de hasta {{facts.limits.LIVE_INPUT}} caracteres se convierte mientras escribes; uno mayor, un momento después
de que pares. La herramienta acepta hasta {{facts.limits.MAX_INPUT}} caracteres.

## Paso a paso {#steps}

### Convertir un nombre {#tour.main}

1. Pega un nombre: todos los formatos salen a la vez, uno bajo otro. {#step.main.paste}
2. Title Case deja tal cual una palabra en mayúsculas: `XML Http Request`. {#step.main.title}
3. Cada formato tiene su propio botón {{kit:copy.copy}}. {#step.main.copy}

### Convertir una lista {#tour.lines}

{{media.shot.lines}}

1. Pega varios nombres, uno por línea: cada línea se convierte por separado. {#step.lines.paste}
2. {{kit:copy.copy}} toma todas las líneas del formato. {#step.lines.copy}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Preguntas y respuestas {#faq}

### ¿Qué diferencia hay entre camelCase, PascalCase, snake_case y kebab-case? {#faq.cases}

Unen las mismas palabras de maneras distintas. Para `user id`:

- {{logic:camelCase}}: la primera palabra en minúsculas, las demás con mayúscula inicial, sin nada entre ellas: `userId`.
- {{logic:PascalCase}}: todas las palabras con mayúscula inicial: `UserId`.
- {{logic:snake_case}} y {{logic:CONSTANT_CASE}}: palabras unidas con `_`, en minúsculas o en mayúsculas: `user_id`,
  `USER_ID`.
- {{logic:kebab-case}}, {{logic:UPPER-KEBAB-CASE}} y {{logic:Train-Case}}: palabras unidas con `-`: `user-id`,
  `USER-ID`, `User-Id`.
- {{logic:dot.case}} y {{logic:path/case}}: palabras unidas con `.` o `/`: `user.id`, `user/id`.
- {{logic:Title Case}} y {{logic:Sentence case}}: palabras con espacios, para texto: `User Id`, `User id`.
- {{logic:lower case}} y {{logic:UPPER CASE}}: toda la línea con solo sus letras cambiadas.

La herramienta los muestra todos a la vez.

### ¿Cómo divide un nombre en palabras? {#faq.words}

En los espacios, en la puntuación, en `_ - . /` y donde cambia entre mayúsculas y minúsculas: `firstName` es `first` y
`Name`. Varias mayúsculas seguidas son una palabra, y la última de ellas empieza la palabra siguiente cuando va seguida
de una minúscula: `XMLHttpRequest` es `XML`, `Http` y `Request`. Un dígito se queda con las letras anteriores:
`base64Encode` es `base64` y `Encode`, y `v2Api` es `v2` y `Api`. Los separadores al principio o al final, o varios
seguidos, no crean palabras vacías, así que `_private` da `private`.

### ¿Qué pasa con siglas como ID o HTTP? {#faq.acronyms}

En los formatos para código una sigla pasa a ser una palabra como las demás: `getID` da `getId` en {{logic:camelCase}}
y `get_id` en {{logic:snake_case}}; `HTTPServer` da `httpServer` y `HttpServer`. {{logic:Title Case}} y
{{logic:Sentence case}} dejan la sigla en mayúsculas: `Get ID`, `HTTP server`. Una línea escrita toda en mayúsculas no
se conserva así: `USE HTTP` da `Use Http` en {{logic:Title Case}}.

### ¿Qué palabras deja Title Case en minúsculas? {#faq.title}

Dentro de una línea, los artículos `a`, `an` y `the`; las conjunciones `and`, `but`, `or`, `nor`, `for`, `so` y `yet`; y
las preposiciones cortas `as`, `at`, `by`, `in`, `of`, `off`, `on`, `per`, `to`, `up`, `via` y `vs`. La primera y la
última palabra siempre llevan mayúscula: `of mice and men` da `Of Mice and Men`. {{logic:Sentence case}} pone mayúscula
solo en la primera palabra y no añade punto final.

### ¿Puedo convertir camelCase de vuelta a snake_case? {#faq.back}

Sí: pega el nombre en camelCase y {{logic:snake_case}} está entre los formatos. Algunos nombres no vuelven exactamente,
porque unir palabras sin nada entre ellas pierde el sitio donde se juntaron: `a b c` en {{logic:camelCase}} es `aBC`,
que se lee de vuelta como `a` y `BC`, y `version 2` es `version2`, una sola palabra.

### ¿Puede convertir una lista de nombres a la vez? {#faq.lines}

Sí. Cada línea se convierte por separado, y los saltos de línea se quedan donde estaban, así que una lista sigue siendo
una lista. Las líneas vacías también se quedan; en los formatos construidos con palabras, los espacios al principio de
una línea desaparecen. {{kit:copy.copy}} toma todas las líneas del formato.

### ¿Qué pasa con los apóstrofos, la puntuación y los emoji? {#faq.punctuation}

Los formatos construidos con palabras conservan solo las palabras. Un apóstrofo dentro de una palabra se queda en
{{logic:Title Case}} y {{logic:Sentence case}} y desaparece en los formatos para código: `don't` da `DONT` en
{{logic:CONSTANT_CASE}}. Un emoji u otro signo entre letras separa palabras: `foo😀bar` da `fooBar`.
{{logic:lower case}} y {{logic:UPPER CASE}} cambian solo las letras y conservan todo lo demás, emoji incluidos.

### ¿Funciona con letras que no son inglesas? {#faq.unicode}

Sí. Las letras de cualquier escritura son caracteres de palabra, así que `привет мир` da `приветМир` en
{{logic:camelCase}}. Las letras se cambian con las correspondencias de mayúsculas de Unicode, iguales en todos los
idiomas ([ECMA-262, String.prototype.toLowerCase](https://tc39.es/ecma262/#sec-string.prototype.tolowercase)):
`istanbul` da `ISTANBUL`, no el turco `İSTANBUL`, y el griego `ΟΣ` da `Ος` con su sigma final. Las letras sin
mayúsculas, como el chino, no se dividen por mayúsculas.

### ¿Se envía a algún sitio el texto que pego? {#faq.sent}

No. La herramienta convierte en la pestaña del navegador, y su código no hace ninguna petición de red, así que
funciona también sin conexión. Con Pro, el historial guarda en este navegador el texto que escribiste o pegaste y el
formato que copiaste; los formatos convertidos nunca se guardan, se calculan de nuevo a partir del texto.

### ¿Cuánto texto acepta? {#faq.limits}

Hasta {{facts.limits.MAX_INPUT}} caracteres; por encima, la herramienta dice {{ui:messages.tooLarge max=MAX_INPUT}} Hasta
{{facts.limits.LIVE_INPUT}} caracteres se convierten mientras escribes, y un texto mayor, un momento después de que
pares.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
