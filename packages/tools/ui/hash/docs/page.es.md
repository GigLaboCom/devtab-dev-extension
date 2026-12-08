---
title: Generador SHA256 y generar hash MD5
description: 'Generador SHA256 y MD5, SHA-1, SHA-384, SHA-512 y HMAC con tu clave: generar hash md5 de un texto o archivo y compararlo. No se envía nada.'
draft: true
keywords: [generador sha256, generar hash md5, generador de hash, hash sha256, hash md5, hash sha1, sha512, generador hmac, suma de verificación, hash de archivo]
params:
  keyphrases: [generador de hash, hash sha256]
---

# Generador SHA256 y generar hash MD5, también HMAC

{{facts.summary}}

{{media.demo}}

La herramienta Hash calcula cinco hashes a la vez: MD5, SHA-1, SHA-256, SHA-384 y SHA-512. Calcula el hash de un texto,
de bytes escritos en hex o Base64, o de un archivo de cualquier tamaño. Con {{ui:options.hmac}} activado, calcula el
HMAC de cada uno con tu clave.

Funciona en la pestaña del navegador, sin conexión. Ni la entrada ni la clave se envían a ningún sitio.

## Cómo funciona {#how}

Elige qué es {{ui:options.input}}: {{ui:options.modeText}}, Hex, Base64 o {{ui:options.modeFile}}. El texto se
procesa como UTF-8, exactamente como está en el campo: los espacios y los saltos de línea también son bytes. La
herramienta avisa cuando el texto termina con un salto de línea o empieza o termina con un espacio. Un texto de hasta
{{facts.limits.LIVE_BYTES}} bytes se procesa en cada cambio; una entrada mayor espera a una pausa al escribir. El
texto, el hex y el Base64 admiten hasta {{facts.limits.MAX_INPUT_BYTES}} bytes.

Un archivo se lee por partes en segundo plano, con el porcentaje, la velocidad y el tiempo restante. Su tamaño no
tiene límite y su contenido nunca pasa al historial.

Pega un hash esperado en {{ui:panes.compare}}: hex en mayúsculas o minúsculas, o Base64, también con un nombre de
archivo detrás, como lo escriben los archivos de sumas de verificación. La fila que coincide se marca con
{{ui:compare.match}}.

MD5 y SHA-1 no resisten colisiones: úsalos solo para comparar con sumas de verificación existentes.

## Paso a paso {#steps}

### Calcular el hash de un texto y comprobarlo {#tour.main}

1. Escribe o pega un texto: salen sus cinco hashes a la vez. {#step.main.text}
2. Un salto de línea final cuenta como bytes, y la herramienta lo avisa. {#step.main.newline}
3. Pega el hash esperado en {{ui:panes.compare}}: la fila que coincide se marca. {#step.main.compare}
4. Copia el hash que necesites. {#step.main.copy}

### HMAC con una clave {#tour.hmac}

{{media.shot.hmac}}

1. Escribe el mensaje. {#step.hmac.text}
2. Activa {{ui:options.hmac}}: los hashes esperan una clave. {#step.hmac.on}
3. Escribe la clave: cada fila muestra su HMAC. {#step.hmac.key}

## Ajustes {#settings}

{{facts.settings}}

- Cómo se lee la entrada: como texto UTF-8, como bytes escritos en hex o Base64, o como un archivo. {#setting.inputFormat}
- Cómo se escriben los hashes: hex en minúsculas o mayúsculas, o Base64. Cambiarlo no vuelve a calcular el hash.
  {#setting.output}
- Calcula el HMAC de cada algoritmo con la clave en lugar del hash simple. Los ajustes guardados nunca incluyen la
  clave; solo el historial la guarda, cifrada, cuando hay una contraseña maestra. {#setting.hmac}
- Cómo se lee la clave del HMAC: como texto UTF-8, hex o Base64. {#setting.keyFormat}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Preguntas y respuestas {#faq}

### ¿Se puede descifrar o invertir un hash? {#faq.reverse}

No. Un hash no es un cifrado: no hay clave ni nada que descifrar, y esta herramienta solo calcula hashes. Los
algoritmos SHA-2 se consideran seguros porque es computacionalmente inviable encontrar un mensaje que dé un resumen
conocido ([RFC 6234, sección 1](https://www.rfc-editor.org/rfc/rfc6234.html#section-1)). Aun así, el hash de una
contraseña corta o común se puede encontrar calculando hashes de intentos hasta que uno coincida, por lo que una
contraseña necesita un hash de contraseñas lento: {{tool:password-hash}} genera hashes bcrypt, Argon2, scrypt y
PBKDF2.

### ¿Siguen siendo seguros {{logic:MD5}} y {{logic:SHA-1}}? {#faq.weak}

Para sumas de verificación, sí; para seguridad, no. La herramienta dice {{ui:notes.weak}} Los ataques publicados
contra ambos muestran que no deben usarse donde se necesita resistencia a colisiones, es decir, donde dos entradas con
un mismo hash causarían daño, como en las firmas
([RFC 6151, sección 2](https://www.rfc-editor.org/rfc/rfc6151.html#section-2),
[RFC 6194, sección 1](https://www.rfc-editor.org/rfc/rfc6194.html#section-1)). Una suma de verificación que solo
protege contra errores sigue siendo un uso aceptable de {{logic:MD5}}
([RFC 6151, sección 1](https://www.rfc-editor.org/rfc/rfc6151.html#section-1)). Para algo nuevo, usa
{{logic:SHA-256}} o más largo.

### ¿Por qué mi hash es distinto del de sha256sum u otra herramienta? {#faq.different}

Porque los bytes son distintos. La herramienta calcula el hash del texto exactamente como está en el campo, como UTF-8,
sin añadir, recortar ni normalizar nada. `echo` en una shell añade un salto de línea, que también es un byte; la
herramienta dice {{ui:messages.trailingNewline}} o {{ui:messages.edgeSpace}} cuando el texto tiene un byte así en un
extremo. Un texto que parece hex o Base64 se procesa como caracteres: para calcular el hash de los bytes que
representa, pon {{ui:options.input}} en Hex o Base64. Un hash en Base64 y el mismo hash en hex son los mismos bytes
escritos de dos maneras.

### ¿Cómo verifico la suma de verificación de un archivo descargado? {#faq.checksum}

Pon {{ui:options.input}} en {{ui:options.modeFile}} y elige el archivo, luego pega el hash publicado en
{{ui:panes.compare}}. Admite hex en mayúsculas o minúsculas, también con dos puntos entre los bytes, Base64, y una
línea de un archivo de sumas de verificación como la escriben `sha256sum` (el hash y luego el nombre del archivo) o BSD
(`SHA256 (file) = …`). La fila cuyo hash coincide se marca con {{ui:compare.match}}; si no, la herramienta dice
{{ui:compare.noMatch}} El archivo se lee por partes en segundo plano, con el porcentaje, la velocidad y el tiempo
restante, y su tamaño no tiene límite.

### ¿Qué es {{ui:options.hmac}} y en qué se diferencia de un hash? {#faq.hmac}

HMAC es un hash calculado con una clave secreta ([RFC 2104](https://www.rfc-editor.org/rfc/rfc2104.html)): solo quien
tiene la clave puede calcularlo, así que demuestra que un mensaje viene de quien posee la clave y no se ha modificado.
Un hash simple lo puede calcular cualquiera. Con {{ui:options.hmac}} activado, cada fila muestra el HMAC de su
algoritmo; mientras no escribas una {{ui:options.key}}, las filas dicen {{ui:messages.enterKey}}
{{ui:options.keyFormat}} indica cómo se lee la clave: como texto UTF-8, hex o Base64. Un JWT firmado con HS256 lleva el
HMAC de {{logic:SHA-256}}: {{tool:jwt}} comprueba uno con su secreto.

### ¿Por qué un hash {{logic:SHA-256}} tiene 64 caracteres? {#faq.length}

Un resumen {{logic:SHA-256}} son 32 bytes, y el hex escribe cada byte con dos dígitos. Los resúmenes son de 16 bytes
para {{logic:MD5}}, 20 para {{logic:SHA-1}}, 32 para {{logic:SHA-256}}, 48 para {{logic:SHA-384}} y 64 para
{{logic:SHA-512}}: 32, 40, 64, 96 y 128 dígitos hex. {{ui:options.output}} los escribe como hex en minúsculas o
mayúsculas, o como Base64 con relleno ([RFC 4648, sección 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)),
más corto: 44 caracteres para {{logic:SHA-256}}. Cambiarlo no vuelve a calcular el hash.

### ¿Cuál es el hash de una cadena vacía? {#faq.empty}

Sin nada en el campo, la herramienta dice {{ui:messages.empty}} y muestra los hashes de cero bytes: para
{{logic:SHA-256}} `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`, para {{logic:MD5}}
`d41d8cd98f00b204e9800998ecf8427e` ([RFC 1321, apéndice A.5](https://www.rfc-editor.org/rfc/rfc1321.html#appendix-A.5)).
Si ves uno de estos donde esperabas el hash de otra cosa, la entrada estaba vacía. Un archivo vacío da lo mismo.

### ¿Qué tamaño de entrada puede procesar? {#faq.limits}

Texto, hex y Base64 hasta {{facts.limits.MAX_INPUT_BYTES}} bytes; por encima, la herramienta dice
{{ui:messages.tooLarge}} Hasta {{facts.limits.LIVE_BYTES}} bytes se procesan en cada cambio, y una entrada mayor tras
una pausa al escribir. Un archivo no tiene límite: se lee una parte cada vez, así que un archivo de varios gigabytes no
usa más memoria que uno pequeño, y {{ui:messages.cancel}} lo detiene.

### ¿Lo que proceso se envía a algún sitio? {#faq.sent}

No. La herramienta calcula los hashes en la pestaña del navegador: {{logic:SHA-1}} y SHA-2 de un texto con la Web
Crypto del navegador, {{logic:MD5}} y todos los hashes de un archivo con WebAssembly incluido en la herramienta. Su
código no hace ninguna petición de red, así que funciona también sin conexión. Con Pro, el historial guarda lo que
procesas solo con una contraseña maestra, cifrado, y nunca el contenido de un archivo; sin contraseña maestra no guarda
nada. Las opciones guardadas nunca incluyen la clave.

### ¿Qué algoritmos y estándares usa? {#faq.standards}

{{logic:MD5}} ([RFC 1321](https://www.rfc-editor.org/rfc/rfc1321.html)), {{logic:SHA-1}}
([RFC 3174](https://www.rfc-editor.org/rfc/rfc3174.html)), {{logic:SHA-256}}, {{logic:SHA-384}} y {{logic:SHA-512}}
([RFC 6234](https://www.rfc-editor.org/rfc/rfc6234.html)), los cinco a la vez, y su HMAC
([RFC 2104](https://www.rfc-editor.org/rfc/rfc2104.html)). Se prueban con los ejemplos de estas RFC y con los casos de
prueba de HMAC de [RFC 2202](https://www.rfc-editor.org/rfc/rfc2202.html) y [RFC 4231](https://www.rfc-editor.org/rfc/rfc4231.html).
SHA-224, SHA-3 y CRC32 no están entre ellos.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
