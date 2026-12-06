---
title: 'De curl a código: fetch, Python, Go y más'
description: 'Convierte un comando curl en código para fetch, axios, Python, Java, C#, PHP, Go, Rust y otros clientes. El comando se lee en la pestaña; nada se envía.'
draft: true
keywords: [curl a código, conversor de curl, curl a python, curl a fetch, curl a go, copiar como curl]
params:
  keyphrases: [curl a código, conversor de curl]
---

# Convertir curl en código para fetch, Python, Go y más

{{facts.summary}}

{{media.demo}}

cURL to Code toma un comando curl, de «Copy as cURL» en las herramientas de desarrollo del navegador, de la
documentación de una API o de una terminal, y escribe código que envía la misma petición: el método, la dirección, las
cabeceras, el cuerpo, las credenciales y el tiempo de espera. Lo que el cliente elegido no puede expresar no se descarta
en silencio: una lista bajo el código dice qué se dejó fuera.

El comando solo se lee. No se envía nada, no se abre ninguna dirección y el código nunca se ejecuta.

## Cómo funciona {#how}

Pega un comando en {{ui:panes.command}}. El código aparece en {{ui:panes.code}} mientras escribes, para el cliente
elegido en {{ui:options.target}}. La herramienta lee el comando como lo haría un shell: comillas simples y dobles,
cadenas `$'…'`, líneas continuadas con una barra invertida y los acentos circunflejos de un comando copiado para `cmd`
de Windows.

Cuando el comando no se puede leer, la línea bajo él nombra la línea y la columna del problema; púlsala para poner el
cursor ahí. Cuando el código contiene una contraseña o un token del comando, una nota bajo el código lo dice.

Un comando de hasta {{facts.limits.LIVE_INPUT}} caracteres se convierte con cada cambio. Uno mayor espera a
{{ui:buttons.convert}} (Ctrl+Enter) y se convierte en un worker en segundo plano.

## Paso a paso {#steps}

### Convertir una petición en código {#tour.main}

1. Pega un comando curl: la misma petición aparece como código fetch de JavaScript. {#step.main.paste}
2. Elige Python (requests) en {{ui:options.target}}: la petición en Python. {#step.main.python}
3. {{kit:copy.copy}} pone el código en el portapapeles. {#step.main.copy}

### Variables de shell y credenciales {#tour.variables}

{{media.shot.variables}}

1. Una variable de shell queda en el código tal cual, y una nota avisa de que lleva credenciales. {#step.variables.paste}

### Algo que no es un comando curl {#tour.error}

1. Un comando que no es curl se rechaza y el código queda vacío. {#step.error.paste}

## Ajustes {#settings}

{{facts.settings}}

- El lenguaje y el cliente HTTP para el que se escribe el código. {#setting.target}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Desde la pestaña nueva {#new-tab}

{{facts.newTab}}

## Preguntas y respuestas {#faq}

### ¿Es seguro pegar un comando con un token o cookies? {#faq.safe}

El comando se queda en la pestaña: la herramienta solo lo lee, nunca envía la petición, nunca abre la dirección y nunca
ejecuta el código, y su propio código no hace ninguna petición de red, así que funciona sin conexión. Cuando el código
contiene credenciales del comando, de una cabecera `Authorization`, `Cookie` o `Proxy-Authorization` o de `-u`, una nota
bajo él dice {{ui:credentials.note}} Los avisos bajo el código nunca repiten una contraseña ni el valor de una cabecera
así. Con Pro, el historial guarda los comandos y su código solo cifrados con una contraseña maestra; sin una contraseña
maestra desbloqueada, los comandos no se guardan.

### ¿Qué lenguajes y clientes puede escribir? {#faq.targets}

Diecisiete, elegidos en {{ui:options.target}}: {{logic:JavaScript (fetch)}}, {{logic:Node.js (fetch)}},
{{logic:Node.js (axios)}}, {{logic:Python (requests)}}, {{logic:Python (http.client)}}, {{logic:HTTPie}}, {{logic:wget}},
{{logic:Java (HttpClient)}}, {{logic:C# (HttpClient)}}, {{logic:PHP (cURL)}},
{{logic:PowerShell (Invoke-WebRequest)}}, {{logic:Go (net/http)}}, {{logic:Rust (reqwest)}}, {{logic:Kotlin (OkHttp)}},
{{logic:Dart (http)}}, {{logic:Ruby (Net::HTTP)}} y {{logic:Swift (URLSession)}}. La herramienta se abre en
{{facts.defaults.target}} y recuerda el último que elegiste.

### ¿Qué opciones de curl traduce? {#faq.options}

Las que forman la petición ([manual de curl](https://curl.se/docs/manpage.html)): el método (`-X`, `-G`, `-I`), las
cabeceras (`-H`, `-A`, `-e`, `-b`, `--oauth2-bearer`), el cuerpo (`-d`, `--data-raw`, `--data-binary`,
`--data-urlencode`, `--json`, `-F`, `--form-string`, `-T`), las credenciales (`-u`), `-k`, `-m`, `--compressed` y `-L`.
`-u usuario:contraseña` se envía como credenciales Basic en una cabecera `Authorization`
([RFC 7617, sección 2](https://www.rfc-editor.org/rfc/rfc7617.html#section-2)), cada cliente a su manera. Las opciones
que solo cambian lo que imprime el propio curl, como `-s`, `-v`, `-i` o `-o`, se descartan sin decir nada. Cualquier otra
opción que curl conoce, como un proxy o un certificado de cliente, se nombra bajo el código como no traducida, y una
opción que curl no conoce se nombra como desconocida.

### ¿Por qué el código envía POST si el comando no tiene -X? {#faq.method}

Porque curl lo hace. `-d` y sus parientes envían los datos con POST y el tipo `application/x-www-form-urlencoded`
([manual de curl, -d](https://curl.se/docs/manpage.html#-d)); varios `-d` se unen con `&`. `--json` añade cabeceras
`Content-Type` y `Accept` para `application/json` ([--json](https://curl.se/docs/manpage.html#--json)). `-F` envía
`multipart/form-data` ([-F](https://curl.se/docs/manpage.html#-F)); el cliente escribe ese tipo él mismo, con su
frontera, así que un `Content-Type` del comando se deja fuera: {{ui:warnings.contentTypeLeftOut}} `-G` pone los datos en
la dirección y envía GET ([-G](https://curl.se/docs/manpage.html#-G)), `-I` envía HEAD y `-T` PUT. Una cabecera o un
método que das en el comando gana, como en curl. A una dirección sin esquema se le añade `http://`.

### ¿Puedo pegar «Copy as cURL» de las herramientas de desarrollo del navegador? {#faq.copy}

Sí, en cualquiera de las dos formas. La forma bash, con comillas simples, cadenas `$'…'` y líneas continuadas con una
barra invertida, y la forma para `cmd` de Windows, con `^"` alrededor de cada valor y `^` al final de la línea, dan la
misma petición. También se aceptan un prompt `$ ` delante y `curl.exe`. Un comando así suele llevar las cookies del
navegador: con {{logic:JavaScript (fetch)}} el código conserva la cabecera `Cookie`, y la lista bajo el código dice que
un navegador no deja que fetch la establezca
([cabeceras de petición prohibidas](https://developer.mozilla.org/en-US/docs/Glossary/Forbidden_request_header));
Node.js sí.

### ¿Qué pasa con variables de shell como $TOKEN? {#faq.variables}

No se expanden, porque no se ejecuta nada: {{ui:warnings.shellVariables}} Lo mismo vale para `$(…)` y para `%NOMBRE%`
en un comando para `cmd` de Windows.

### ¿Lee los archivos nombrados con @? {#faq.files}

No, la herramienta nunca lee tus archivos. Cuando todo el cuerpo es un archivo (`-d @data.json`, `--json @body.json`),
un campo de formulario es un archivo (`-F photo=@photo.png`) o `-T` sube uno, el código lee ese archivo cuando lo
ejecutas. Con {{logic:JavaScript (fetch)}} dice {{logic:The code reads files with node:fs: run it in Node.}} Un archivo
que el código no puede leer, como la entrada estándar (`@-`), un archivo entre otras partes de `-d` o un archivo de
cookies de `-b`, se deja fuera y se nombra bajo el código.

### ¿Por qué falta algo de mi comando en el código? {#faq.missing}

No todos los clientes pueden hacer todo lo que hace curl, y la herramienta lo dice en lugar de descartarlo: cada opción,
cabecera o parte del cuerpo que no pudo escribir se nombra en una lista bajo el código. Por ejemplo, `-k` desactiva la
comprobación de certificados en Python, Go y Rust, pero en el fetch del navegador la lista dice
{{logic:-k: fetch cannot skip certificate checks; left out.}} Con {{logic:wget}} y un formulario:
{{logic:wget cannot send a multipart form (-F); the form is left out.}}

### ¿Qué significan los mensajes de error? {#faq.errors}

La línea bajo el comando nombra la línea y la columna del problema; púlsala para poner el cursor ahí.

- {{ui:errors.notCurl}}: la primera palabra, tras un prompt `$ ` si lo hay, no es `curl` ni `curl.exe`.
- {{ui:errors.noUrl}}: no hay dirección a la que enviar la petición.
- {{ui:errors.unterminatedSingle}}, {{ui:errors.unterminatedDouble}} o {{ui:errors.unterminatedAnsi}}: una comilla se
  abre y nunca se cierra, a menudo porque el comando se cortó al copiarlo.
- Una opción al final del comando que necesita un valor, como `-H` sin nada detrás.

### ¿Qué tamaño de comando admite? {#faq.limits}

Hasta {{facts.limits.MAX_INPUT}} caracteres; por encima, la herramienta dice {{ui:status.tooLarge max=MAX_INPUT}} Hasta
{{facts.limits.LIVE_INPUT}} caracteres el código sigue cada cambio. Un comando mayor dice {{ui:status.large}} y se
convierte en un worker en segundo plano, así que la página sigue respondiendo.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
