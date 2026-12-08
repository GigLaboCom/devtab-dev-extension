---
title: Generador UUID y decodificador de ULID
description: 'Generador UUID de v4, v7, v5 y v3 o ULID, uno o mil a la vez, con decodificador: versión, variante y la hora que lleva dentro. Funciona en la pestaña.'
draft: true
keywords: [generador uuid, generador de uuid, uuid v4, uuid v7, generador de ulid, decodificador de uuid, generador de guid, uuid v5]
params:
  keyphrases: [generador de uuid, decodificador de uuid]
---

# Generador UUID y ULID, con decodificador

{{facts.summary}}

{{media.demo}}

La herramienta UUID / ULID crea identificadores y los lee. {{ui:generate.title}} crea UUID de las versiones 4, 7, 5 y 3,
el UUID nulo y el máximo, y ULID, uno a uno o por lotes. {{ui:inspect.title}} lee un UUID o un ULID que pegas: su versión,
su variante, la hora que lleva dentro y los mismos 128 bits escritos de la otra manera.

Funciona en la pestaña del navegador y sin conexión. Los bits aleatorios vienen del generador criptográfico del
navegador, y no se envía nada a ningún sitio.

## Cómo funciona {#how}

Elige qué crear en {{ui:generate.type}}. Para {{ui:types.v4}}, {{ui:types.v7}} y {{ui:types.ulid}} se crea un lote nuevo
cuando se abre la herramienta, cuando cambias el tipo o {{ui:generate.count}}, y cuando pulsas {{ui:generate.generate}}.
{{ui:generate.format}} y {{ui:generate.uppercase}} reescriben los identificadores mostrados y no crean otros nuevos.
{{ui:generate.copy}}, o {{ui:generate.copyAll}} para un lote, los copia uno por línea.

UUID v7 y ULID empiezan con la hora en milisegundos, así que se ordenan en el orden en que se crearon. En una misma página
cada UUID v7 nuevo es mayor que el anterior, incluso dentro del mismo milisegundo.

{{ui:types.v5}} y {{ui:types.v3}} se crean a partir de un {{ui:generate.namespace}} y un {{ui:generate.name}}: el mismo
par da siempre el mismo UUID. {{ui:types.nil}} y {{ui:types.max}} son los dos valores fijos de la RFC 9562.

Pega un identificador en {{ui:inspect.paste}}: con o sin guiones, entre llaves, con el prefijo urn:uuid:, en mayúsculas o
minúsculas. La tabla nombra su clase, versión y variante, muestra la hora de UUID v1, v6, v7 y ULID en UTC, en hora local
y relativa a ahora, y da el mismo identificador como ULID o como UUID. Una longitud o un carácter erróneo se nombra con su
posición.

## Paso a paso {#steps}

### Un lote de UUID v7 y luego uno inspeccionado {#tour.main}

1. Elige {{ui:types.v7}}. {#step.main.type}
2. Crea cinco: se ordenan en el orden en que se crearon. {#step.main.count}
3. {{ui:generate.copyAll}} los copia, uno por línea. {#step.main.copy}
4. Pega uno en {{ui:inspect.title}}: muestra cuándo se creó. {#step.main.inspect}

### UUID basados en un nombre {#tour.named}

{{media.shot.v5}}

1. Elige {{ui:types.v5}}: aparecen el espacio de nombres y el nombre. {#step.named.type}
2. El mismo espacio de nombres y nombre dan siempre el mismo UUID. {#step.named.name}
3. {{ui:types.v3}} usa MD5 en lugar de SHA-1; se prefiere v5. {#step.named.md5}

## Ajustes {#settings}

{{facts.settings}}

- Qué se crea. {{ui:types.v4}} son 122 bits aleatorios; {{ui:types.v7}} y {{ui:types.ulid}} empiezan con la hora;
  {{ui:types.v5}} y {{ui:types.v3}} salen de un espacio de nombres y un nombre. {#setting.type}
- Cuántos identificadores de un tipo aleatorio se crean a la vez, uno por línea. {#setting.count}
- Cómo se escribe un UUID: con guiones, sin ellos, entre llaves o como URN. Un ULID tiene una sola forma. {#setting.format}
- Escribe en mayúsculas los dígitos hex de un UUID. El prefijo urn:uuid: se queda en minúsculas. {#setting.uppercase}
- El espacio de nombres de UUID v5 y v3: uno de los cuatro que define la RFC 9562, o el tuyo. {#setting.namespace}
- Tu propio espacio de nombres, un UUID, que se usa con {{ui:namespaces.custom}}. Se guarda para la próxima vez.
  {#setting.customNamespace}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Desde la pestaña nueva {#new-tab}

{{facts.newTab}}

## Preguntas y respuestas {#faq}

### ¿Qué diferencia hay entre UUID v4, UUID v7 y ULID? {#faq.modes}

{{ui:types.v4}} son 122 bits aleatorios y nada más
([RFC 9562, sección 5.4](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.4)). {{ui:types.v7}} empieza con la hora en
milisegundos en sus primeros 48 bits, luego un contador y bits aleatorios
([RFC 9562, sección 5.7](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.7)). {{ui:types.ulid}} tiene los mismos 48
bits de hora y 80 bits aleatorios, escritos en 26 caracteres. Como la hora va primero, UUID v7 y ULID se ordenan en el
orden en que se crearon, como texto y como bytes, lo que mantiene cerca en un índice las claves nuevas de una base de
datos ([RFC 9562, sección 6.11](https://www.rfc-editor.org/rfc/rfc9562.html#section-6.11)). En una misma página cada UUID
v7 nuevo es mayor que el anterior, incluso dentro del mismo milisegundo; un ULID creado en el mismo milisegundo es el
anterior más uno.

### ¿Pueden dos UUID ser iguales? {#faq.collision}

Un UUID v4 son 122 bits aleatorios de
[`crypto.getRandomValues`](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues) del navegador, un
generador criptográficamente seguro, como pide la RFC 9562
([sección 6.9](https://www.rfc-editor.org/rfc/rfc9562.html#section-6.9)). Una repetición es posible en principio, y la RFC
pide que valores lo que costaría una en tu aplicación ([sección 6.7](https://www.rfc-editor.org/rfc/rfc9562.html#section-6.7)).
UUID v7 y ULID creados en una misma página nunca se repiten: cada uno es mayor que el anterior. UUID v5 y v3 se repiten a
propósito: el mismo espacio de nombres y nombre dan el mismo UUID.

### ¿Cómo funcionan UUID v5 y v3? {#faq.named}

Calculan el hash de un {{ui:generate.namespace}} y un {{ui:generate.name}}: SHA-1 para v5, MD5 para v3
([RFC 9562, sección 5.5](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.5) y
[sección 5.3](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.3)). El mismo par da siempre el mismo UUID: el espacio
de nombres DNS y `www.example.com` dan `2ed6657d-e927-568b-95e1-2665a8aea6a2`, el ejemplo del
[apéndice A.4 de la RFC 9562](https://www.rfc-editor.org/rfc/rfc9562.html#appendix-A.4). El nombre se toma tal como se
escribe, en UTF-8: un espacio delante da otro UUID. DNS, URL, OID y X.500 son los espacios de nombres de la
[sección 6.6](https://www.rfc-editor.org/rfc/rfc9562.html#section-6.6); con {{ui:namespaces.custom}} cualquier UUID es un
espacio de nombres, y cualquier otra cosa dice {{ui:errors.namespace}} {{ui:generate.v3Hint}}

### ¿Es un GUID lo mismo que un UUID? {#faq.guid}

Sí. La RFC 9562 define los UUID, también conocidos como GUID
([sección 1](https://www.rfc-editor.org/rfc/rfc9562.html#section-1)). La herramienta lee un GUID entre llaves y en
mayúsculas, y escribe uno con {{ui:formats.braces}} y {{ui:generate.uppercase}}.

### ¿Qué longitud tiene un UUID, y va en mayúsculas o minúsculas? {#faq.format}

128 bits, escritos como 32 dígitos hex, o 36 caracteres con los cuatro guiones
([RFC 9562, sección 4](https://www.rfc-editor.org/rfc/rfc9562.html#section-4)). Mayúsculas, minúsculas y una mezcla son el
mismo UUID. {{ui:generate.format}} lo escribe como {{ui:formats.standard}}, {{ui:formats.noHyphens}},
{{ui:formats.braces}} o {{ui:formats.urn}} con `urn:uuid:`, y {{ui:generate.uppercase}} cambia solo los dígitos hex.
{{ui:types.nil}} son todo ceros y {{ui:types.max}} todo unos
([secciones 5.9](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.9) y
[5.10](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.10)). Un ULID son 26 caracteres en una sola forma.

### ¿Puedo sacar la hora de un UUID? {#faq.time}

De UUID v1, v6 y v7 y de un ULID, sí. Pégalo en {{ui:inspect.title}}: la fila {{ui:inspect.rows.time}} muestra cuándo se
creó, en UTC, en hora local y relativa a ahora. UUID v1 y v6 cuentan intervalos de 100 nanosegundos desde 1582-10-15
([RFC 9562, sección 5.1](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.1)); UUID v7 y ULID cuentan milisegundos
desde 1970. Para v1 y v6 la herramienta muestra además la {{ui:inspect.rows.clockSequence}} y el
{{ui:inspect.rows.node}}. UUID v4 no tiene hora: su fila {{ui:inspect.rows.fields}} dice
{{ui:inspect.values.fields.random}}. De v5 y v3: {{ui:inspect.values.fields.nameBased}}

### ¿Puede convertir un UUID en un ULID y al revés? {#faq.convert}

Sí: ambos son 128 bits. {{ui:inspect.title}} muestra {{ui:inspect.rows.asUlid}} para un UUID y
{{ui:inspect.rows.asUuid}} para un ULID, cada uno con un botón de copiar. {{ui:inspect.notes.asUlid}} Para un ULID cuyos
bits no forman un UUID v7, la nota dice {{ui:inspect.notes.asUuid}}

### ¿Qué significan los mensajes de {{ui:inspect.title}}? {#faq.messages}

- Una longitud errónea: un UUID tiene 36 caracteres con guiones o 32 sin ellos, un ULID tiene 26. La herramienta dice
  cuántos recibió. Los espacios de los bordes, el prefijo `urn:uuid:` y las llaves se quitan antes.
- Un guion que falta o un carácter que no es un dígito hex se nombra con su posición, contada desde 1.
- Un ULID usa Base32 de Crockford, sin las letras I, L, O y U; otro carácter se nombra con su posición.
- {{ui:inspect.errors.ulidFirst}}
- {{ui:inspect.errors.onePerLine}} El texto tiene más de una línea.

### ¿Cuántos puede crear a la vez? {#faq.limits}

Hasta {{facts.limits.MAX_COUNT}} en un lote; si no, {{ui:errors.count max=MAX_COUNT}} El nombre de UUID v5 y v3 admite hasta
{{facts.limits.MAX_NAME}} caracteres. Dos mensajes son raros: {{ui:errors.ulidOverflow}} Los 80 bits aleatorios de un ULID
se incrementan dentro de un milisegundo, y la cuenta pasó de su final. {{ui:errors.clockRange}} Los 48 bits de hora
guardan milisegundos hasta el año 10889.

### ¿Es seguro generar UUID aquí? {#faq.safe}

Los bits aleatorios vienen del generador criptográfico del navegador, SHA-1 para v5 de su Web Crypto, y el código de la
herramienta no hace ninguna petición de red, así que funciona sin conexión. Con Pro, el historial guarda los
identificadores que generaste o inspeccionaste, con el espacio de nombres y el nombre de UUID v5 y v3, en claro: una
contraseña maestra no los cifra. Un UUID es un identificador, no un secreto: la RFC 9562 dice que no se suponga que los
UUID son difíciles de adivinar ni se usen como capacidades de seguridad
([sección 8](https://www.rfc-editor.org/rfc/rfc9562.html#section-8)).

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
