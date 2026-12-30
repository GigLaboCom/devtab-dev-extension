---
title: Generador y lector de códigos QR
description: 'Crea un código QR de texto o Wi-Fi en SVG o PNG, o usa el lector para leer código QR desde imagen. Todo en la pestaña: no se sube nada.'
keywords: [leer código qr desde imagen, generador de códigos qr, lector de códigos qr, qr de wifi, código qr svg, leer código qr de una imagen, decodificar código qr]
params:
  keyphrases: [generador de códigos qr, lector de códigos qr]
---

# Generador y lector de códigos QR

{{facts.summary}}

{{media.demo}}

La herramienta QR Code crea un código a partir de cualquier texto, como un enlace o un token, o de los datos de una red
Wi-Fi. También lee el código de una captura de pantalla o una foto y muestra lo que contiene.

Funciona en la pestaña del navegador, sin conexión. El texto, la contraseña de Wi-Fi y las imágenes que le das nunca se
suben.

## Cómo funciona {#how}

En el modo {{ui:mode.generate}}, escribe o pega texto en {{ui:make.text}}. El código se dibuja mientras escribes, y la
línea bajo él da su versión, tamaño, nivel y longitud. Guárdalo con {{ui:make.downloadSvg}} o {{ui:make.downloadPng}},
ponlo en el portapapeles con {{ui:make.copyImage}}, o copia lo que contiene con {{ui:make.copyText}}. Para una red, cambia
a Wi-Fi y rellena {{ui:make.networkName}}, {{ui:make.security}} y {{ui:make.password}}: la herramienta escribe la cadena
Wi-Fi que entiende un teléfono y dibuja su código.

En el modo {{ui:mode.read}}, suelta una imagen en la página, pégala o pulsa {{ui:read.choose}}. La herramienta halla el
código y muestra su texto en {{ui:read.content}}. Un enlace se muestra como texto y nunca se abre. Un código Wi-Fi se
muestra además como una tabla, con la contraseña oculta hasta que la pidas.

## Paso a paso {#steps}

### Crear un código y leer uno {#tour.main}

1. Pega un enlace: su código aparece al instante. {#step.main.text}
2. El nivel H resiste más daño; el código crece. {#step.main.level}
3. {{ui:mode.read}} muestra el texto del código de una imagen. {#step.main.image}
4. {{kit:copy.copy}} toma el texto. {#step.main.copy}

## Ajustes {#settings}

{{facts.settings}}

- {{ui:mode.generate}} crea un código; {{ui:mode.read}} lee uno de una imagen. {#setting.mode}
- De qué se hace un código: cualquier texto, o los datos de una red Wi-Fi. {#setting.content}
- Cuánto del código puede estar dañado o tapado y aun así leerse. Un nivel más alto da un código más grande.
  {#setting.level}
- El borde blanco alrededor del código, en módulos. Los lectores esperan 4; algunos fallan con menos. {#setting.quiet}
- Píxeles por módulo del archivo PNG y de la imagen copiada. {#setting.px}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Úsalo como extensión de Chrome {#extension}

DevTab.Dev es una extensión para Chrome, Edge y Firefox, y este generador de códigos QR es una de sus herramientas. Instalada desde Chrome Web Store, Microsoft Edge Add-ons o Firefox Add-ons, se abre en una pestaña del navegador sin este sitio, funciona sin conexión y mantiene los códigos QR en tu ordenador.

## Preguntas y respuestas {#faq}

### ¿Caduca un código QR hecho aquí? {#faq.expire}

No. El código contiene tu propio texto, como un enlace o una cadena Wi-Fi, sin nada en medio: no hay ningún enlace corto
ni redirección que pueda dejar de funcionar, y nada cuenta las lecturas. Un enlace del código funciona mientras funcione
la página a la que apunta.

### ¿Cuánto texto cabe en un código QR? {#faq.capacity}

Depende de los caracteres y del nivel. La herramienta escribe todo el texto en un solo modo: solo dígitos en modo
numérico; dígitos, letras mayúsculas, el espacio y `$ % * + - . / :` en modo alfanumérico; cualquier otra cosa en modo
byte, contado en bytes UTF-8. En el nivel L un código contiene hasta 7,089 dígitos, 4,296 caracteres alfanuméricos o 2,953
bytes; en el nivel H hasta 3,057, 1,852 o 1,273. La línea bajo el código da su versión, tamaño, nivel y longitud, y un
texto que no cabe recibe un mensaje con el límite de su modo y nivel.

### ¿Qué significan los niveles de corrección de errores? {#faq.levels}

Cuánto del código puede estar dañado o tapado y aun así leerse: {{ui:levels.L}}, {{ui:levels.M}}, {{ui:levels.Q}} o
{{ui:levels.H}}. Un nivel más alto añade más corrección, así que el mismo texto da un código más grande; la herramienta
empieza en {{facts.defaults.level}}.

### ¿Cómo creo un código QR para Wi-Fi? {#faq.wifi}

Cambia {{ui:make.content}} a Wi-Fi y rellena {{ui:make.networkName}}, {{ui:make.security}} y {{ui:make.password}}, y
marca {{ui:make.hiddenNetwork}} si la red no muestra su nombre. La herramienta escribe la cadena que lee un teléfono,
como `WIFI:T:WPA;S:name;P:password;;`, con una barra invertida delante de `\`, `;`, `,`, `:` y `"` en el nombre y la
contraseña, y dibuja su código. Avisa de una contraseña que un teléfono puede rechazar:

- {{ui:notes.wpaLength}}
- {{ui:notes.wpaRawKey}}
- {{ui:notes.noPassword}}

### ¿Por qué no puede leer mi imagen? {#faq.read}

- {{ui:problems.notFound}}
- {{ui:problems.unreadable}}
- {{ui:problems.svg}}
- {{ui:problems.tooLarge}}

Una imagen mayor se reduce a {{facts.limits.MAX_SIDE}} píxeles en su lado más largo antes de leerse. Cuando una imagen
contiene varios códigos, se muestra el primero que se halla y la herramienta dice cuántos hay.

### ¿Es seguro leer un código QR aquí? {#faq.safe}

Leer no abre nada: {{ui:read.linkNote}} Ves adónde lleva un enlace antes de decidir visitarlo. Una contraseña de Wi-Fi
leída de un código queda oculta hasta que la pidas.

### ¿Se sube algo, y hace falta internet? {#faq.sent}

No. Los códigos se crean y se leen en la pestaña del navegador, el código de la herramienta no hace ninguna petición de
red, y funciona sin conexión. Las imágenes nunca se suben ni se guardan. Con Pro, el historial guarda el texto de los
códigos que creas y lees; los datos de Wi-Fi y las claves de contraseñas de un solo uso, solo cifrados, con una
contraseña maestra.

### ¿Qué es la zona de silencio? {#faq.quiet}

El borde blanco alrededor del código, contado en módulos, los cuadrados de los que se compone el código.
{{ui:make.quietNote}} La herramienta empieza en {{facts.defaults.quiet}}.

### ¿SVG o PNG? {#faq.formats}

{{ui:make.downloadSvg}} da un dibujo que se mantiene nítido a cualquier tamaño, para imprimir. {{ui:make.downloadPng}}
da píxeles: {{ui:make.pngSize}} fija cuántos por módulo, y la imagen mide como mucho {{facts.limits.MAX_PNG_SIDE}} píxeles
por lado. El código es siempre negro sobre blanco, en todos los temas de la página, porque está hecho para que lo lea
una cámara.

### ¿Existe un generador de códigos QR como extensión de Chrome? {#faq.extension}

Sí: DevTab.Dev. Añádela a Chrome desde Chrome Web Store, a Edge desde Microsoft Edge Add-ons o a Firefox desde Firefox Add-ons, y el mismo generador de códigos QR se abre desde la nueva pestaña, sin conexión y sin enviar nada a ningún sitio.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
