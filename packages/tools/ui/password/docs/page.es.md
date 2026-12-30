---
title: Generador de contraseñas y frases de contraseña
description: 'Genera contraseñas seguras con caracteres aleatorios, o frases con palabras aleatorias, y mira su fuerza en bits. Se hacen en la pestaña y no se envían.'
keywords: [generador de contraseñas, generador de frases de contraseña, contraseña aleatoria, contraseña segura, diceware, entropía de contraseña]
params:
  keyphrases: [generador de contraseñas, generador de frases de contraseña]
---

# Generador de contraseñas y frases de contraseña

{{facts.summary}}

{{media.demo}}

El generador de contraseñas crea contraseñas con caracteres aleatorios, o frases de contraseña con palabras aleatorias.
Muestra su fuerza en bits de entropía y las copia con una pulsación.

Las contraseñas se generan en la pestaña del navegador con el generador aleatorio criptográfico del navegador. Nunca se
envían a ningún sitio, y la herramienta funciona sin conexión.

## Cómo funciona {#how}

Una contraseña está lista en cuanto se abre la herramienta. Elige {{ui:options.length}} y los conjuntos de caracteres:
cada conjunto elegido aporta al menos un carácter a cada contraseña. Cada cambio de ajuste genera contraseñas nuevas al
instante, así que la contraseña mostrada siempre coincide con los ajustes mostrados. {{ui:result.generate}} genera otras
nuevas con los mismos ajustes.

Bajo la contraseña, una línea da su fuerza: la entropía de los ajustes, en bits, y a partir de qué se cuenta. Es la
fuerza de los ajustes, no de una contraseña concreta: quien los conoce aún tiene que probar hasta tantas combinaciones.

El modo {{ui:mode.words}} genera una frase de contraseña con la EFF Large Wordlist de {{facts.limits.WORD_LIST_SIZE}}
palabras, que es más fácil de recordar y de escribir.

## Paso a paso {#steps}

### Generar una contraseña o una frase de contraseña {#tour.main}

1. Una contraseña está lista al instante, con su fuerza. {#step.main.password}
2. {{ui:mode.words}} genera una frase con palabras aleatorias. {#step.main.words}
3. {{ui:options.capitalize}} añade mayúsculas. {#step.main.capitalize}
4. {{kit:copy.copy}} la pone en el portapapeles. {#step.main.copy}

### Solo los símbolos que acepta un sitio {#tour.symbols}

1. Deja solo los símbolos que acepta el sitio: la fuerza se vuelve a contar. {#step.symbols.allowed}
2. {{ui:options.avoidLookAlike}} los deja fuera. {#step.symbols.lookAlike}

### Varias contraseñas a la vez {#tour.several}

1. {{ui:options.count}} genera varias contraseñas para elegir. {#step.several.count}
2. {{ui:result.copyAll}} las copia, una por línea. {#step.several.copyAll}

## Ajustes {#settings}

{{facts.settings}}

- {{ui:mode.chars}} construye una contraseña a partir de los conjuntos de caracteres. {{ui:mode.words}} construye una
  frase de contraseña con palabras aleatorias. {#setting.mode}
- Cuántos caracteres tiene una contraseña. {#setting.length}
- Usa las letras mayúsculas de la A a la Z. {#setting.setsUpper}
- Usa las letras minúsculas de la a a la z. {#setting.setsLower}
- Usa los dígitos del 0 al 9. {#setting.setsDigits}
- Usa los símbolos que figuran en {{ui:options.symbolsToUse}}. {#setting.setsSymbols}
- Los símbolos de los que se elige: al principio, los 32 signos de puntuación ASCII. Quita los que un sitio no acepte;
  {{ui:options.resetSymbols}} los devuelve todos. {#setting.symbols}
- Deja fuera 0, O, 1, I, l y |, que son fáciles de confundir cuando se lee una contraseña en una pantalla.
  {#setting.avoidLookAlike}
- Cuántas palabras tiene una frase de contraseña. {#setting.words}
- Lo que va entre las palabras de una frase de contraseña. {#setting.separator}
- Empieza cada palabra de una frase de contraseña con mayúscula. No añade fuerza. {#setting.capitalize}
- Cuántas contraseñas generar a la vez. Cada una tiene su propio botón de copiar, y {{ui:result.copyAll}} las copia todas.
  {#setting.count}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Úsalo como extensión de Chrome {#extension}

DevTab.Dev es una extensión para Chrome, Edge y Firefox, y este generador de contraseñas es una de sus herramientas. Instalada desde Chrome Web Store, Microsoft Edge Add-ons o Firefox Add-ons, se abre en una pestaña del navegador sin este sitio, funciona sin conexión y mantiene las contraseñas en tu ordenador.

## Preguntas y respuestas {#faq}

### ¿Es seguro generar una contraseña aquí? {#faq.safe}

La contraseña se genera en la pestaña del navegador con el generador aleatorio criptográfico del navegador
([`crypto.getRandomValues`](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues)), y el código de la
herramienta no hace ninguna petición de red, así que funciona sin conexión. Cada carácter o palabra se elige con muestreo
por rechazo: todos son igual de probables, sin sesgo hacia el principio de un conjunto. Con Pro, el historial guarda las
contraseñas solo cifradas con una contraseña maestra, y nunca en claro.

### ¿Qué significan los «bits de entropía»? {#faq.entropy}

Cuántos intentos necesita quien conoce tus ajustes pero no la contraseña: hasta 2 elevado a ese número. Cada bit duplica
los intentos. La herramienta cuenta todas las contraseñas que pueden dar los ajustes, así que el número es la fuerza de
los ajustes, no de la contraseña mostrada, y se redondea hacia abajo para que nunca diga más de lo que es.

### ¿Cómo cambian la fuerza la longitud y los conjuntos de caracteres? {#faq.length}

Una contraseña más larga y más conjuntos dan más bits, y la línea de fuerza muestra el resultado al instante. Un carácter
más multiplica los intentos por aproximadamente el tamaño de todos los conjuntos elegidos juntos; un conjunto más hace
mayor ese tamaño. {{ui:options.avoidLookAlike}} hace más pequeños los conjuntos, y la línea también lo cuenta.

### ¿Por qué cada contraseña tiene un dígito y un símbolo? {#faq.sets}

Cada conjunto elegido aporta al menos un carácter a cada contraseña. La herramienta genera contraseñas enteras y descarta
las que no incluyen algún conjunto, así que toda contraseña que se conserva es igual de probable. La línea de fuerza
cuenta solo las contraseñas con todos los conjuntos, por eso es algo menor que para la misma longitud sin esa regla.

### Un sitio no acepta algunos símbolos. ¿Qué puedo hacer? {#faq.symbols}

Quítalos de {{ui:options.symbolsToUse}}: la herramienta elige solo entre los símbolos que quedan ahí, y
{{ui:options.resetSymbols}} los devuelve todos. Ahí solo se pueden usar signos de puntuación ASCII. Si el sitio no acepta
ningún símbolo, desactiva {{ui:options.symbols}}.

### ¿Contraseña o frase de contraseña? {#faq.passphrase}

{{ui:mode.words}} genera una frase de contraseña con palabras aleatorias de la EFF Large Wordlist de
{{facts.limits.WORD_LIST_SIZE}} palabras: cada palabra multiplica los intentos por {{facts.limits.WORD_LIST_SIZE}}. Una
frase de contraseña es más fácil de recordar y de escribir que caracteres aleatorios. Las palabras se eligen de forma
independiente, así que una palabra puede repetirse. El separador y {{ui:options.capitalize}} no son aleatorios y no
añaden fuerza.

### ¿Qué significan los mensajes? {#faq.messages}

- {{ui:errors.sets}}
- {{ui:errors.symbolsEmpty}}
- {{ui:errors.symbolsLookAlike}}
- {{ui:errors.generation}} Una contraseña corta con muchos conjuntos rara vez tiene un carácter de cada conjunto, y la
  herramienta se detiene tras {{facts.limits.MAX_REJECTED}} intentos seguidos.
- {{ui:errors.random}}

### ¿Guarda la herramienta mis contraseñas? {#faq.kept}

Solo con Pro, con una contraseña maestra definida y el historial desbloqueado, y entonces solo cifradas. Sin contraseña
maestra, o con el historial bloqueado, no se guarda nada. Una contraseña copiada se queda en el portapapeles hasta que
copies otra cosa.

### ¿Existe un generador de contraseñas como extensión de Chrome? {#faq.extension}

Sí: DevTab.Dev. Añádela a Chrome desde Chrome Web Store, a Edge desde Microsoft Edge Add-ons o a Firefox desde Firefox Add-ons, y el mismo generador de contraseñas se abre desde la nueva pestaña, sin conexión y sin enviar nada a ningún sitio.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
