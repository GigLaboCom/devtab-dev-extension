---
title: 'Inspector de cadenas: bytes e invisibles'
description: 'Cuenta caracteres, puntos de código y bytes UTF-8 de una cadena, y encuentra caracteres invisibles, controles de dirección y homoglifos. Nada sale de tu equipo.'
draft: true
keywords: [contador de caracteres, longitud de cadena, contador de bytes utf-8, caracteres invisibles, espacio de ancho cero, detector de homoglifos, inspector unicode]
params:
  keyphrases: [longitud de cadena, detector de caracteres invisibles]
---

# Inspector de cadenas: caracteres, bytes y caracteres invisibles

{{facts.summary}}

{{media.demo}}

El inspector de cadenas dice cuánto mide un texto en todos los sentidos que importan a un programador: caracteres tal
como los ve un lector, puntos de código Unicode, unidades de código UTF-16, bytes UTF-8 y UTF-16, palabras y líneas.
También muestra lo que el ojo no ve: espacios de ancho cero, marcas de orden de bytes, controles que reordenan el texto
y letras de otras escrituras que se parecen a las latinas.

Se ejecuta en la pestaña del navegador y funciona sin conexión: el texto no se envía nunca a ningún sitio. Los
recuentos siguen los datos Unicode de este navegador, y la herramienta dice qué versión es.

## Cómo funciona {#how}

Pega o escribe una cadena en {{ui:panes.text}}. {{ui:panes.summary}} da los recuentos al instante e indica si el texto
ya está en la forma de normalización NFC o NFD. Cuando algo del texto resulta sospechoso, una línea bajo el resumen dice
qué: caracteres invisibles, controles bidireccionales, palabras que mezclan escrituras, caracteres que parecen ASCII,
sustitutos sueltos, puntos de código de uso privado o sin asignar.

{{ui:panes.visible}} muestra el texto con cada carácter invisible sustituido por una pequeña marca con su nombre corto,
como ZWSP o RLO. Ningún control de dirección llega a la página, así que uno oculto no puede reordenar lo que lees.
Debajo, {{ui:panes.characters}} tiene una fila por punto de código: su número, categoría, escritura, bytes UTF-8 y
UTF-16 y una secuencia de escape para código. Se dan nombres para el ASCII imprimible y para los caracteres que la
herramienta marca.

{{ui:panes.copySummary}} y {{ui:panes.copyTable}} copian los recuentos y la tabla, esta como texto separado por
tabuladores.

Un texto de hasta {{facts.limits.LIVE_INPUT}} unidades de código UTF-16 se inspecciona en cada cambio; uno más largo, un
momento después de la última edición, en un worker en segundo plano, así que la página sigue respondiendo. La
herramienta admite hasta {{facts.limits.MAX_INPUT}} unidades de código.

## Paso a paso {#steps}

### Cuenta una cadena y encuentra lo que se esconde en ella {#tour.main}

1. Pega un texto: 10 caracteres ocupan 19 bytes en UTF-8. {#step.main.counts}
2. Un carácter invisible recibe un aviso y una marca en el texto. {#step.main.invisible}
3. La tabla muestra cada punto de código: su número, escritura y bytes. {#step.main.table}

### Controles de dirección {#tour.bidi}

{{media.shot.bidi}}

1. Se nombran los controles que reordenan el texto, como en Trojan Source. {#step.bidi.controls}

### Caracteres parecidos {#tour.lookalikes}

1. Se listan las comillas y rayas tipográficas que parecen ASCII. {#step.lookalikes.quotes}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Desde la pestaña nueva {#new-tab}

{{facts.newTab}}

## Preguntas y respuestas {#faq}

### ¿Por qué el número de caracteres difiere de la longitud en JavaScript? {#faq.length}

Cuentan cosas distintas, y la herramienta da cada una. {{ui:summary.graphemes}} son lo que un lector ve como un solo
carácter ([UAX #29, grapheme clusters](https://www.unicode.org/reports/tr29/#Grapheme_Cluster_Boundaries)).
{{ui:summary.codePoints}} son caracteres Unicode. {{ui:summary.utf16Units}} es lo que da
[`String.length`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/length) en
JavaScript. Un pulgar hacia arriba 👍 es 1 carácter, 1 punto de código y 2 unidades de código UTF-16. Con un tono de
piel 👍🏽 sigue siendo 1 carácter, pero 2 puntos de código y 4 unidades de código. Una `é` escrita como `e` y un acento
combinante es 1 carácter y 2 puntos de código.

### ¿Cuántos bytes ocupa una cadena en UTF-8? {#faq.bytes}

{{ui:summary.utf8Bytes}} lo da. Un punto de código ocupa de 1 a 4 bytes en UTF-8 ([RFC 3629, sección
3](https://www.rfc-editor.org/rfc/rfc3629.html#section-3)): ASCII 1, cirílico 2, chino 3, y un punto de código por
encima de U+FFFF, como lo son la mayoría de los emoji, 4. Así, `Привет мир`, 10 caracteres, ocupa 19 bytes.
{{ui:summary.utf16Bytes}} son siempre el doble de las unidades de código UTF-16. Un sustituto suelto, la mitad de un
par UTF-16, no es Unicode válido: la herramienta lo avisa y lo cuenta en UTF-8 como U+FFFD, 3 bytes, como lo escribe el
codificador del navegador.

### ¿Cómo encuentro un espacio de ancho cero u otros caracteres invisibles? {#faq.invisible}

Pega el texto. Un aviso lista los caracteres invisibles por sus nombres cortos y cuántas veces aparece cada uno, y
{{ui:panes.visible}} muestra cada uno en su lugar como una marca: ZWSP para un espacio de ancho cero, BOM para U+FEFF,
NBSP para un espacio de no separación, TAB, CR, SHY para un guion blando. Se marcan los caracteres de control, los
espacios distintos del espacio normal, los caracteres de formato, los unidores, los controles de dirección, los
rellenos, los selectores de variación y los caracteres de etiqueta. El espacio normal y el salto de línea nunca se
marcan. Un unidor o un selector de variación dentro de un emoji es parte del emoji y no se marca. La herramienta no
cambia el texto, y no hay ningún botón que los elimine: {{ui:panes.characters}} da la {{ui:table.escape}} de cada
carácter, como `​`, para buscarla en tu código.

### ¿Qué es el carácter BOM al principio de un texto? {#faq.bom}

U+FEFF, la marca de orden de bytes. Algunos programas la escriben al principio de un archivo UTF-8, como un CSV, a modo
de firma ([RFC 3629, sección 6](https://www.rfc-editor.org/rfc/rfc3629.html#section-6)); un programa que no la espera
la lee como parte del primer valor. La herramienta la marca como BOM, la avisa como carácter invisible y la cuenta como
1 punto de código y 3 bytes UTF-8.

### ¿Qué son los controles bidireccionales y por qué los avisa la herramienta? {#faq.bidi}

Son caracteres invisibles que cambian el orden en que se muestra el texto, como RLO, la anulación de derecha a
izquierda, y los aislantes LRI, RLI, FSI y PDI
([UAX #9, sección 2](https://www.unicode.org/reports/tr9/#Directional_Formatting_Characters)). Ocultos en el código
fuente, pueden hacer que se lea distinto de lo que hace, como en el ataque Trojan Source. La herramienta nombra cada uno
que encuentra. Ninguno llega a la página: {{ui:panes.visible}} muestra una marca en su lugar, así que uno oculto no
puede reordenar lo que lees.

### ¿Puede detectar caracteres parecidos? {#faq.lookalikes}

Sí, de dos clases. Los caracteres que parecen ASCII se listan con el carácter al que se parecen: comillas y rayas
tipográficas y el signo menos, y formas de ancho completo como `Ａ`. Una palabra que mezcla letras latinas, cirílicas,
griegas o armenias, como `pаypal` con una `а` cirílica, se cita con las escrituras que mezcla. Una palabra totalmente en
cirílico o griego es texto normal y no recibe aviso. En {{ui:panes.characters}}, la columna {{ui:table.script}} muestra
a qué escritura pertenece cada letra.

### ¿Qué significan NFC y NFD? {#faq.normalization}

Son las formas de normalización de Unicode ([UAX #15](https://www.unicode.org/reports/tr15/#Norm_Forms)). Una `é`
puede ser un solo punto de código, U+00E9 (NFC), o una `e` seguida de U+0301 (NFD): las dos se ven igual, pero se
comparan como cadenas distintas. La línea {{ui:summary.normalization}} dice si el texto ya está en NFC, en NFD, en
{{ui:summary.nfcAndNfd}} o en {{ui:summary.neither}}. Una línea bajo el resumen dice qué cambiarían NFC, NFD, NFKC y
NFKD, en puntos de código y bytes UTF-8. NFKC y NFKD también sustituyen los caracteres de compatibilidad, como una `Ａ`
de ancho completo por `A`. Una racha de más de {{facts.limits.MAX_MARK_RUN}} marcas combinantes queda
{{ui:summary.notChecked}}: normalizarla bloquearía la herramienta durante segundos.

### ¿Qué longitud de texto admite? {#faq.limits}

Hasta {{facts.limits.MAX_INPUT}} unidades de código UTF-16; por encima, la herramienta dice
{{ui:panes.tooLarge max=MAX_INPUT}} Hasta {{facts.limits.LIVE_INPUT}} unidades de código se inspeccionan en cada
cambio. Un texto más largo se inspecciona un momento después de la última edición, en un worker en segundo plano, y
mientras tanto se muestra {{ui:panes.counting}}. Los recuentos y los avisos abarcan todo el texto;
{{ui:panes.visible}} muestra los primeros {{facts.limits.MAX_VISIBLE}} puntos de código y {{ui:panes.characters}} los
primeros {{facts.limits.MAX_ROWS}}.

### ¿Se envía a algún sitio el texto que pego? {#faq.sent}

No. La herramienta cuenta en la pestaña del navegador, su código no hace ninguna petición de red, y la tabla de nombres
de caracteres forma parte de la herramienta, así que también funciona sin conexión. Con Pro, el historial guarda en este
navegador el texto que inspeccionaste, en claro: una contraseña maestra no lo cifra. La lista del Historial muestra solo
los recuentos, nunca el texto.

### ¿Qué estándares y qué versión de Unicode sigue? {#faq.standards}

Los datos Unicode de este navegador, y el resumen dice qué versión es. Los caracteres y las palabras siguen
[UAX #29](https://www.unicode.org/reports/tr29/), la normalización [UAX #15](https://www.unicode.org/reports/tr15/), los
controles de dirección [UAX #9](https://www.unicode.org/reports/tr9/), y la columna {{ui:table.category}} los valores de
General Category de [UAX #44](https://www.unicode.org/reports/tr44/#General_Category_Values). Los bytes se cuentan como
los definen [RFC 3629](https://www.rfc-editor.org/rfc/rfc3629.html#section-3) (UTF-8) y
[RFC 2781](https://www.rfc-editor.org/rfc/rfc2781.html#section-2) (UTF-16). Un punto de código de uso privado, sin
asignar en la versión de Unicode de este navegador, o un no-carácter recibe un aviso propio.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
