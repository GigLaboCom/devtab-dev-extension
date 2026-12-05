---
title: Codificador y decodificador Base64 de archivos
description: 'Convierte cualquier archivo en Base64 o data URI, y Base64 de vuelta en archivo. Nombra el tipo por sus bytes; el archivo no sale de tu ordenador.'
draft: true
keywords: [base64 archivo, archivo a base64, base64 a archivo, data uri, decodificar base64 a archivo, base64 pdf]
params:
  keyphrases: [archivo a base64, base64 a archivo]
---

# Codificador y decodificador Base64 de archivos

{{facts.summary}}

{{media.demo}}

Base64 File codifica un archivo de cualquier tipo como Base64 o como data URI, y convierte Base64 de vuelta en un
archivo que puedes guardar. Sirve para un certificado, un archivo comprimido, un PDF o una fuente que debe ir dentro de
JSON, YAML, una variable de entorno o un secreto de Kubernetes, o que salió de uno de ellos.

Funciona en la pestaña del navegador, sin conexión. El archivo se lee en tu ordenador y no se envía a ningún sitio. Lo
que se decodifica nunca se muestra, ni se ejecuta, ni se carga: solo se nombra y se guarda.

## Cómo funciona {#how}

En el modo {{ui:options.encode}}, suelta un archivo en la página, pégalo o pulsa {{ui:drop.choose}}. La herramienta
nombra su tipo por los primeros bytes; cuando los bytes no dicen nada, por la extensión del archivo. Muestra el tipo, el
tamaño y la longitud del Base64, y el Base64 en {{ui:panes.result}}. Un nombre que no coincide con los bytes, como un
PDF llamado photo.png, recibe una nota.

En el modo {{ui:options.decode}}, pega Base64 en cualquiera de los dos alfabetos, con o sin relleno y saltos de línea,
un data URI o un bloque PEM, o abre un archivo de texto con {{ui:buttons.openTextFile}}. La herramienta nombra el tipo
y el tamaño de los bytes y propone un {{ui:options.fileName}} con la extensión correcta; {{ui:buttons.saveFile}} los
guarda. Si es texto, {{ui:buttons.showText}} lo muestra en un campo de solo lectura.

Un archivo grande se lee por partes en un worker en segundo plano, así que la página sigue respondiendo.
{{kit:copy.copy}} acepta un resultado de hasta {{facts.limits.COPY_MAX_CHARS}} caracteres; uno más largo se guarda como
archivo de texto con {{ui:buttons.save}}.

## Paso a paso {#steps}

### Codificar un archivo {#tour.main}

1. Elige un archivo: la herramienta nombra su tipo por los bytes y muestra su Base64. {#step.main.file}
2. Elige {{ui:options.dataUri}} en {{ui:options.output}}: el Base64 lleva delante el tipo del archivo. {#step.main.dataUri}
3. {{kit:copy.copy}} pone el resultado en el portapapeles. {#step.main.copy}

### Decodificar Base64 a un archivo {#tour.decode}

{{media.shot.decoded}}

1. {{ui:options.decode}} acepta Base64 o un data URI. {#step.decode.mode}
2. Pega un data URI: la herramienta nombra el archivo y toma su nombre del URI. {#step.decode.paste}

## Ajustes {#settings}

{{facts.settings}}

- {{ui:options.encode}} convierte un archivo en Base64; {{ui:options.decode}} convierte Base64 en un archivo. {#setting.mode}
- Solo Base64, o un data URI: `data:`, el tipo, `;base64,` y el Base64. El tipo se puede corregir en
  {{ui:options.type}}. Un data URI siempre usa el alfabeto estándar con relleno y sin saltos de línea, así que las demás
  opciones se ocultan. {#setting.form}
- {{ui:options.urlSafe}} escribe `-` y `_` en lugar de `+` y `/`, para direcciones y nombres de archivo. Al cambiarlo,
  {{ui:options.padding}} pasa a lo habitual de ese alfabeto. {#setting.alphabet}
- Añade `=` al final para que la longitud sea múltiplo de 4. {#setting.padding}
- Parte el Base64 en líneas: de 64 caracteres, como en PEM, o de 76, como en el correo. {#setting.lineLength}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Desde la nueva pestaña {#new-tab}

{{facts.newTab}}

## Preguntas y respuestas {#faq}

### ¿Se sube mi archivo a algún sitio? {#faq.sent}

No. El archivo se lee en la pestaña del navegador, y el código de la herramienta no hace ninguna petición de red, así
que funciona también sin conexión. Una dirección pegada en el modo {{ui:options.decode}} no se descarga:
{{ui:errors.address}} Con Pro, el historial guarda en este navegador el archivo, de hasta 1 MiB, con su tipo, su tamaño
y las opciones; los bytes de un tipo desconocido, que pueden ser una clave, solo con una contraseña maestra. Nunca
guarda una clave privada, el nombre del archivo ni el texto Base64.

### ¿Cómo convierto Base64 de vuelta en un PDF u otro archivo? {#faq.to-file}

En el modo {{ui:options.decode}}, pega el Base64, un data URI o un bloque PEM, o abre un archivo de texto con
{{ui:buttons.openTextFile}}. La herramienta nombra el tipo por los bytes, por ejemplo un PDF por su encabezado `%PDF-`,
propone un {{ui:options.fileName}} con la extensión correcta, y {{ui:buttons.saveFile}} guarda el archivo. El parámetro
`name` o `filename` de un data URI pasa a ser el nombre del archivo.

### ¿Cómo sabe qué tipo de archivo es? {#faq.type}

Por los bytes, no por el nombre: los primeros bytes de la mayoría de los formatos son una firma fija. Los archivos
comprimidos como DOCX, XLSX, EPUB o JAR se distinguen por el directorio ZIP que llevan dentro; los certificados y las
claves, por su estructura; SVG, HTML, XML, JSON y texto plano, por su texto. Solo cuando los bytes no dicen nada lo
nombra la extensión del archivo, o el tipo que declara un data URI. Un nombre o un tipo declarado que no coincide con
los bytes recibe una nota: un PDF llamado photo.png es un PDF. Los bytes de un tipo no conocido son
{{ui:types.unknown}}.

### ¿Es seguro decodificar un archivo que me han enviado? {#faq.safe}

La herramienta nunca muestra, ejecuta ni carga lo que decodifica: nombra los bytes y los guarda como descarga. Solo el
texto se puede mostrar, con {{ui:buttons.showText}}, en un campo de solo lectura. Al nombre propuesto se le quita todo
lo que podría llevar el guardado a otra carpeta u ocultarse en un nombre: separadores de ruta, caracteres de control e
invisibles, nombres que Windows reserva. Abrir el archivo guardado depende de ti.

### ¿Qué es un data URI? {#faq.data-uri}

Un archivo escrito dentro de una dirección: `data:`, el tipo, `;base64,` y el Base64
([RFC 2397, sección 3](https://www.rfc-editor.org/rfc/rfc2397.html#section-3)). Elige {{ui:options.dataUri}} en
{{ui:options.output}}, y el tipo que nombró la herramienta va delante; puedes corregirlo en {{ui:options.type}}, donde
un tipo debe tener la forma `type/subtype`. Un data URI siempre usa el alfabeto estándar con relleno y sin saltos de
línea. Si es una imagen, {{tool:base64-image}} también muestra el dibujo.

### ¿Por qué el Base64 es más grande que el archivo? {#faq.size}

Base64 escribe cada 3 bytes como 4 caracteres ([RFC 4648, sección 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)), así que
es aproximadamente un tercio más largo que el archivo, y más con saltos de línea o con el prefijo del data URI. La
herramienta muestra ambos: {{ui:facts.size}} y {{ui:facts.base64Length}}. El PDF de 21 bytes de los pasos anteriores
pasa a ser 28 caracteres.

### ¿Qué significan los mensajes de error? {#faq.messages}

Un error en el Base64 indica la línea y la columna del primer carácter incorrecto.

- Un carácter no válido, entre comillas: no está en ninguno de los dos alfabetos. Los espacios, las tabulaciones y los
  saltos de línea se omiten; un carácter invisible se nombra por su punto de código.
- {{ui:errors.misplacedPadding}}: hay un `=` antes del final, o la longitud con él no es múltiplo de cuatro.
- {{ui:errors.oneTooMany}}: sobra un carácter después de los grupos de cuatro, así que se perdió o se añadió un
  carácter al copiar ([RFC 4648, sección 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)).
- {{ui:errors.noComma}}: la entrada empieza con `data:`, pero nada separa el tipo de los datos.
- {{ui:errors.pemBegin}}: la línea BEGIN de un bloque PEM está rota
  ([RFC 7468, sección 2](https://www.rfc-editor.org/rfc/rfc7468.html#section-2)).
- Ese texto PEM necesita su línea END, con la etiqueta: el bloque está cortado antes de su línea END, o la línea END
  lleva otra etiqueta.
- {{ui:errors.address}}

### ¿Puede decodificar un certificado o una clave PEM? {#faq.pem}

Sí. De un bloque PEM la herramienta toma el Base64 que hay entre la línea BEGIN y la línea END
([RFC 7468, sección 2](https://www.rfc-editor.org/rfc/rfc7468.html#section-2)), nombra lo que es, como
{{ui:types.x509}} o {{ui:types.pkcs8}}, y guarda los bytes; la etiqueta da el nombre del archivo. Una clave privada
nunca se guarda en el historial. {{tool:x509}} lee los campos de un certificado.

### ¿De qué tamaño puede ser el archivo? {#faq.limits}

Hasta {{facts.limits.MAX_FILE_BYTES}} bytes para codificar, y un archivo de texto con Base64 de hasta
{{facts.limits.MAX_TEXT_BYTES}} bytes para decodificar. Un archivo grande se lee por partes en un worker en segundo
plano, así que la página sigue respondiendo, y {{ui:buttons.cancel}} lo detiene. El Base64 pegado, de hasta
{{facts.limits.LIVE_CHARS}} caracteres, se decodifica en cada cambio. Un resultado demasiado largo para el portapapeles
se guarda como archivo de texto con {{ui:buttons.save}}.

### ¿Qué estándares sigue? {#faq.standards}

[RFC 4648](https://www.rfc-editor.org/rfc/rfc4648.html) para Base64 (sección 4) y base64url (sección 5),
[RFC 2397](https://www.rfc-editor.org/rfc/rfc2397.html) para los data URI y [RFC 7468](https://www.rfc-editor.org/rfc/rfc7468.html)
para los bloques PEM.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
