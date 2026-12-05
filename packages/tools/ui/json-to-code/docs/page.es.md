---
title: JSON a tipos de TypeScript, Go, Rust y Python
description: 'Genera interfaces de TypeScript, structs de Go, structs serde de Rust o TypedDict de Python a partir de un JSON de ejemplo. El ejemplo no sale de tu ordenador.'
draft: true
keywords:
  [json a typescript, json a go, json a rust, json a python, json a interface, json a struct, typeddict, generar tipos desde json]
params:
  keyphrases: [json a typescript, json a struct de go]
---

# JSON a tipos de TypeScript, Go, Rust y Python

{{facts.summary}}

{{media.demo}}

JSON to Code lee un ejemplo de JSON, como la respuesta de una API o un registro de log, y escribe las declaraciones de
tipos que lo describen: interfaces de TypeScript, structs de Go con etiquetas `json`, structs de Rust para `serde` o un
`TypedDict` de Python. Funciona en la pestaña del navegador, sin conexión: el ejemplo no se envía a ningún sitio.

Los tipos salen solo del ejemplo. Un entero sigue siendo entero y una fracción se vuelve float, así que un id de 20
cifras es un entero de 64 bits sin signo en Go y Rust, no un número redondeado. Las cadenas siguen siendo cadenas,
aunque parezcan fechas.

## Cómo funciona {#how}

Pega o escribe JSON en {{ui:panes.sample}}. Las declaraciones aparecen en {{ui:panes.result}} al instante. Cada objeto
anidado se convierte en un tipo propio, con el nombre de su clave; el de arriba lo nombra {{ui:options.rootType}}. Elige
el lenguaje en {{ui:options.language}}; {{ui:options.declaration}} y {{ui:options.export}} se aplican solo a TypeScript
y conservan su valor mientras eliges otro lenguaje.

Varios valores JSON seguidos, como JSON Lines, son ejemplos de un mismo tipo. Una clave que le falta a alguno se vuelve
opcional, y un valor que es `null` en alguno hace que su tipo admita `null`; una nota bajo el resultado dice cuántos
ejemplos se fusionaron. Los comentarios y las comas finales se aceptan, como en un archivo de configuración. Cuando el
ejemplo no es JSON válido, la línea bajo él indica la línea y la columna del error; púlsala para llevar el cursor allí.

Un ejemplo de hasta {{facts.limits.LIVE_INPUT}} caracteres se lee en cada cambio. Uno mayor espera a
{{ui:options.generate}} (Ctrl+Enter) y se lee en un worker en segundo plano, así que la página sigue respondiendo. La
herramienta admite hasta {{facts.limits.MAX_INPUT}} caracteres.

## Paso a paso {#steps}

### De un ejemplo a structs de Go {#tour.main}

1. Pega JSON: sus tipos de TypeScript aparecen al instante. {#step.main.paste}
2. {{ui:options.rootType}} da nombre al tipo de arriba. {#step.main.root}
3. Elige Go para structs con etiquetas json. {#step.main.go}
4. {{kit:copy.copy}} se lleva el resultado. {#step.main.copy}

### Varios ejemplos {#tour.merge}

{{media.shot.merged}}

1. Pega dos ejemplos: una clave que le falta a uno se vuelve opcional. {#step.merge.samples}
2. Desactiva {{ui:options.export}} para quitar la palabra export. {#step.merge.export}

## Ajustes {#settings}

{{facts.settings}}

- El lenguaje del resultado: interfaces de TypeScript, structs de Go con etiquetas `json`, structs de Rust con
  atributos `serde` o clases `TypedDict` de Python. {#setting.language}
- Solo TypeScript: escribe cada objeto como `interface` o como alias `type`. {#setting.declaration}
- Solo TypeScript: pone `export` antes de cada declaración. {#setting.exportTypes}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Preguntas y respuestas {#faq}

### ¿Cómo elige el tipo de un número? {#faq.numbers}

Por el número tal como está escrito, no por su valor en JavaScript. Un número entero es un entero de 64 bits: `int64` en
Go, `i64` en Rust, `int` en Python. Un número entero por encima del rango de 64 bits con signo que cabe en uno sin signo,
como `12345678901234567890`, es `uint64` en Go y `u64` en Rust. Un número con fracción o exponente, entre ellos `1.0` y
`2e3`, es un float: `float64`, `f64`, `float`; también lo es un entero demasiado grande para ambos. Cuando una clave
tiene varios tipos de número en los ejemplos, gana el más ancho. TypeScript tiene un único tipo para todos, `number`.

### ¿Por qué un campo es opcional o admite null? {#faq.optional}

Varios ejemplos, como valores JSON seguidos o los objetos de un array, se fusionan en un solo tipo. Una clave que le
falta a alguno se vuelve opcional: `?` en TypeScript, `omitempty` en la etiqueta de Go, `Option` con
`skip_serializing_if` en Rust, `NotRequired` en Python. Un valor que es `null` en alguno hace que el tipo admita `null`:
`| null` en TypeScript, un puntero en Go, `Option` en Rust, `| None` en Python. Los dos casos se mantienen separados,
porque una clave ausente y una clave con valor `null` son JSON distintos. Una nota bajo el resultado dice cuántos
ejemplos se fusionaron.

### ¿Qué tipo recibe un array vacío, un objeto vacío o un array mixto? {#faq.empty}

Un array vacío no dice nada de sus elementos: es `unknown[]` en TypeScript, `[]any` en Go, `Vec<serde_json::Value>` en
Rust y `list[Any]` en Python. Un objeto vacío es un mapa: `Record<string, unknown>`, `map[string]any`,
`serde_json::Map<String, serde_json::Value>`, `dict[str, Any]`. Valores de varios tipos en un mismo lugar son una unión
en TypeScript y Python, como `(string | number | boolean | null)[]`, y cualquier valor en Go y Rust (`any`,
`serde_json::Value`). Cuando otro ejemplo tiene elementos o claves en el mismo lugar, el vacío no decide nada, así que
añadir un ejemplo más completo da un tipo real.

### ¿Por qué una fecha es una cadena? {#faq.dates}

JSON no tiene tipo fecha: sus valores son objetos, arrays, números, cadenas, `true`, `false` y `null`
([RFC 8259, sección 3](https://www.rfc-editor.org/rfc/rfc8259.html#section-3)). Una fecha es una cadena, y la
herramienta la mantiene como cadena, aunque parezca `2026-11-19T10:00:00Z`. No adivina por el aspecto de una cadena, así
que los ids, los UUID y los valores de enumeraciones también son cadenas.

### ¿Cuál es la diferencia entre interface y type? {#faq.declaration}

En TypeScript, {{ui:options.declaration}} escribe cada objeto como `interface Root { … }` o como el alias
`type Root = { … };`. Los campos son los mismos en ambos. Una raíz que no es un objeto con claves, como un array, es
siempre un alias `type`. {{ui:options.export}} pone `export` antes de cada declaración.

### ¿Cómo se nombran los tipos? {#faq.names}

El tipo de arriba lo nombra {{ui:options.rootType}}, en PascalCase, y es `Root` cuando el campo está vacío. Cada objeto
anidado es un tipo con el nombre de su clave: `owner` da `Owner`. El elemento de un array toma el singular de la clave
del array, así que `categories` da `Category` y `addresses` da `Address`, o se añade `Item` donde no hay un singular
sencillo: `data` da `DataItem`. Dos objetos con el mismo nombre y la misma estructura comparten un tipo; dos distintos se
numeran, `User` y `User2`. Go escribe sus siglas en mayúsculas, como `ID` y `URL`.

### ¿Qué pasa con las claves que no son nombres válidos en el lenguaje? {#faq.keys}

La clave JSON se conserva siempre exactamente. TypeScript pone esa clave entre comillas: `"first-name": string`. Go forma
el nombre del campo con sus palabras, `FirstName`, y conserva la clave en la etiqueta `json`. Rust crea un campo en
snake case, `first_name`, con `#[serde(rename = "first-name")]`, y escribe una palabra reservada como identificador sin
procesar, por ejemplo `r#type`. Python cambia a la forma funcional de `TypedDict`, que admite cualquier cadena como
clave.

### ¿Qué significan los mensajes bajo el ejemplo? {#faq.messages}

- Una línea y una columna con un mensaje: el ejemplo no es JSON válido ahí; púlsalo para llevar el cursor al lugar. Los
  mensajes son los de {{tool:json}}, por ejemplo {{logic:unexpected end of input}} cuando un objeto o un array no se
  cierra. Los comentarios y las comas finales no son errores aquí.
- Una clave duplicada: una clave se repite en un objeto. El tipo sigue su último valor, como hace `JSON.parse`.
- {{ui:messages.large}} El ejemplo tiene más de {{facts.limits.LIVE_INPUT}} caracteres, así que se lee cuando lo pides.
- {{ui:messages.tooLarge max=MAX_INPUT}}

### ¿Qué tamaño puede tener un ejemplo? {#faq.limits}

Hasta {{facts.limits.MAX_INPUT}} caracteres. Hasta {{facts.limits.LIVE_INPUT}} caracteres se leen en cada cambio; un
ejemplo mayor espera a {{ui:options.generate}} y se lee en un worker en segundo plano, así que la página sigue
respondiendo.

### ¿Se envía mi JSON a algún sitio? {#faq.sent}

No. Los tipos se escriben en la pestaña del navegador, el código de la herramienta no hace ninguna petición de red y
funciona sin conexión. Con Pro, el historial guarda los ejemplos en este navegador, en claro: una contraseña maestra no
los cifra.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
