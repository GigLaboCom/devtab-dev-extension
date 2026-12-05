---
title: Generador y verificador de hashes de contraseña
description: 'Genera y verifica hashes de contraseña bcrypt, Argon2, scrypt y PBKDF2, con los costes recomendados, y lee lo que dice un hash. Nada sale de la pestaña.'
draft: true
keywords: [generador bcrypt, generador de hash argon2, verificar bcrypt, hash de contraseña, generador htpasswd, scrypt, pbkdf2]
params:
  keyphrases: [generador bcrypt, generador de hash argon2, verificador de hash de contraseña]
---

# Generador y verificador de hashes de contraseña

{{facts.summary}}

{{media.demo}}

La herramienta Password Hash genera las cadenas de hash que los programas guardan para las contraseñas: bcrypt, Argon2,
scrypt y PBKDF2, en los formatos de las cadenas PHC, Django, passlib y htpasswd. También comprueba una contraseña con un
hash, y dice con qué algoritmo, parámetros y sal se hizo el hash.

Funciona en la pestaña del navegador, sin conexión. La contraseña nunca se envía a ningún sitio ni se guarda.

## Cómo funciona {#how}

En el modo {{ui:mode.hash}}, escribe la contraseña, elige el {{ui:fields.algorithm}} y pulsa {{ui:buttons.hash}}. El coste
parte de la recomendación actual para el algoritmo, que nombra la línea bajo los campos; un coste menor genera un aviso, y
{{ui:buttons.useRecommended}} devuelve la recomendación. La sal es aleatoria salvo que des la tuya. El hash se calcula en
un worker en segundo plano, así que la página sigue respondiendo; uno lento se puede detener con {{ui:buttons.cancel}}.

En el modo {{ui:mode.verify}}, pega un hash y escribe la contraseña. La herramienta lee el hash al instante: el
algoritmo, el formato, los parámetros y la sal, con un aviso cuando el coste está por debajo del mínimo actual.
{{ui:buttons.verify}} dice si la contraseña da este hash.

En Argon2 se puede añadir una {{ui:fields.secretKey}}. No se escribe en la cadena del hash, así que para comprobar hace
falta la misma clave de nuevo.

## Paso a paso {#steps}

### Calcular el hash de una contraseña y comprobarla {#tour.main}

1. Escribe una contraseña. El coste es el recomendado. {#step.main.password}
2. {{ui:buttons.hash}} lo calcula con una sal aleatoria. {#step.main.hash}
3. En el modo {{ui:mode.verify}} la herramienta lee el hash. {#step.main.verify}
4. {{ui:buttons.verify}} dice que la contraseña coincide. {#step.main.check}

### Una contraseña incorrecta {#tour.wrong}

1. Elige {{ui:mode.verify}}. {#step.wrong.mode}
2. Pega el hash: la herramienta nombra su algoritmo y parámetros. {#step.wrong.hash}
3. Escribe una contraseña. {#step.wrong.password}
4. {{ui:run.noMatch}} Una clave secreta de Argon2 que falta da lo mismo. {#step.wrong.check}

### Un coste fuera de los límites {#tour.cost}

{{media.shot.too-much-memory}}

1. Una memoria por encima del límite se rechaza, y {{ui:buttons.hash}} espera. {#step.cost.memory}
2. {{ui:buttons.useRecommended}} devuelve el coste recomendado. {#step.cost.recommended}

## Ajustes {#settings}

{{facts.settings}}

- {{ui:mode.hash}} calcula un hash; {{ui:mode.verify}} comprueba una contraseña con uno. {#setting.mode}
- El algoritmo de un hash nuevo. Argon2id es el que conviene elegir para sistemas nuevos; los demás están para coincidir
  con los existentes. {#setting.algorithm}
- La memoria de Argon2, en KiB. {#setting.argon2Memory}
- El número de pasadas de Argon2 sobre la memoria. {#setting.argon2Iterations}
- El número de carriles de Argon2. {#setting.argon2Parallelism}
- El coste de bcrypt: cada paso hacia arriba duplica el trabajo. {#setting.bcryptCost}
- El coste de scrypt: N es 2 elevado a esta potencia. {#setting.scryptLogN}
- El tamaño de bloque de scrypt. {#setting.scryptR}
- El paralelismo de scrypt. {#setting.scryptP}
- Las iteraciones de PBKDF2-SHA256. {#setting.pbkdf2Sha256Iterations}
- Las iteraciones de PBKDF2-SHA512. {#setting.pbkdf2Sha512Iterations}
- Cómo se escribe el hash: los formatos que ofrece el algoritmo elegido. {#setting.format}
- Cómo se escribe tu propia sal. {#setting.saltFormat}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Desde la pestaña nueva {#new-tab}

{{facts.newTab}}

## Preguntas y respuestas {#faq}

### ¿Se puede descifrar un hash bcrypt o Argon2? {#faq.decrypt}

No. Un hash de contraseña no es un cifrado: no hay ninguna clave que lo convierta de nuevo en la contraseña. La única
manera de comprobar una contraseña es calcular su hash otra vez con la sal y los parámetros escritos en el hash y comparar
los resultados, y eso es lo que hace {{ui:mode.verify}}: {{ui:run.verdictMatch}} o {{ui:run.verdictNoMatch}}

### ¿Por qué la misma contraseña da un hash distinto cada vez? {#faq.salt}

Cada hash nuevo recibe una sal aleatoria nueva, y la sal se escribe en la cadena del hash, con el algoritmo y los
parámetros. Así, dos hashes de una misma contraseña son distintos, y cada uno sigue verificándose: {{ui:mode.verify}} lee
la sal y los parámetros del hash. La sal es aleatoria salvo que des la tuya.

### ¿Qué algoritmo debo elegir? {#faq.algorithm}

Para un sistema nuevo, Argon2id, la variante principal de Argon2
([RFC 9106](https://www.rfc-editor.org/rfc/rfc9106.html#section-3.1)). {{ui:weaknesses.argon2i}}
{{ui:weaknesses.argon2d}} bcrypt, scrypt ([RFC 7914](https://www.rfc-editor.org/rfc/rfc7914.html)) y PBKDF2
([RFC 8018, sección 5.2](https://www.rfc-editor.org/rfc/rfc8018.html#section-5.2)) están para coincidir con sistemas que
ya los usan. La línea bajo los campos da los parámetros recomendados de cada uno, y la herramienta avisa por debajo del
mínimo:

- {{ui:recommendations.argon2id}}
- {{ui:recommendations.bcrypt}}
- {{ui:recommendations.scrypt}}
- {{ui:recommendations.pbkdf2-sha256}}

### ¿Por qué bcrypt ignora el final de una contraseña larga? {#faq.bcrypt72}

bcrypt lee solo los primeros 72 bytes de una contraseña, contados en UTF-8, donde una letra fuera de ASCII ocupa de dos a
cuatro ([RFC 3629](https://www.rfc-editor.org/rfc/rfc3629.html)). Una contraseña más larga da el mismo hash que sus
primeros 72 bytes, y la herramienta lo dice bajo el campo. bcrypt se detiene también en un carácter NUL:
{{ui:errors.nulNote}} Argon2, scrypt y PBKDF2 leen toda la contraseña.

### ¿Qué significan $2a$, $2b$ y $2y$? {#faq.prefix}

Son versiones del prefijo modular crypt de bcrypt. Para una contraseña en UTF-8 dan el mismo hash, así que la herramienta
verifica las tres, y escribe un hash nuevo como `$2b$` o `$2y$`, lo que elige {{ui:fields.format}}; la línea htpasswd usa
`$2y$`. {{ui:hashErrors.bcrypt2x}} Un hash bcrypt tiene 60 caracteres.

### ¿Qué es la clave secreta (pepper)? {#faq.pepper}

Un segundo secreto que Argon2 mezcla en el hash, su valor secreto K
([RFC 9106, sección 3.1](https://www.rfc-editor.org/rfc/rfc9106.html#section-3.1)), guardado aparte de los hashes.
{{ui:errors.secretNote}} Cuando un hash Argon2 no coincide, la herramienta añade: {{ui:errors.secretUnknown}}

### ¿Qué significan los mensajes del modo {{ui:mode.verify}}? {#faq.messages}

- {{ui:hashErrors.unknown}}
- Un resumen MD5, SHA-1 o SHA-2 simple en hex, como los 64 dígitos de SHA-256: no es un hash de contraseña, y
  {{tool:hash}} lo compara.
- Los hashes MD5-crypt (`$1$`) y Apache MD5 (`$apr1$`) se nombran como esquemas MD5 obsoletos y no se admiten.
- {{ui:hashErrors.argon2V16}}
- {{ui:hashErrors.argon2KeyId}}
- Un hash que parece bcrypt, Argon2, scrypt o PBKDF2 pero no se puede leer: el mensaje nombra qué falla, como
  {{ui:problems.bcryptLength}} o {{ui:problems.argon2Params}}.

### ¿Por qué tarda tanto el cálculo del hash? {#faq.slow}

A propósito: un hash de contraseña se hace lento para que adivinar contraseñas también sea lento
([RFC 8018, sección 4.2](https://www.rfc-editor.org/rfc/rfc8018.html#section-4.2)). El coste de bcrypt duplica el trabajo
con cada paso; Argon2 y scrypt además usan memoria. El hash se calcula en un worker en segundo plano, así que la página
sigue respondiendo, y {{ui:buttons.cancel}} lo detiene. Los parámetros que tardarían demasiado se rechazan, y si el
navegador no puede dar la memoria: {{ui:run.noMemory}}

### ¿Se envía o se guarda mi contraseña? {#faq.sent}

No. {{ui:kept.always}} El código de la herramienta no hace ninguna petición de red, y funciona sin conexión. Con Pro, el
historial guarda los hashes que generas o compruebas, solo cifrados, y nunca la contraseña ni la clave secreta.

### ¿Qué longitud pueden tener la contraseña, la sal o el hash? {#faq.limits}

Una contraseña de hasta {{facts.limits.MAX_PASSWORD_BYTES}} bytes, una sal de hasta {{facts.limits.MAX_SALT_BYTES}}
bytes, una clave secreta de hasta {{facts.limits.MAX_SECRET_BYTES}} bytes y un hash de hasta
{{facts.limits.MAX_HASH_CHARS}} caracteres.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
