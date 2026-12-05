---
title: Calculadora de subredes IPv4 e IPv6
description: 'Calcula red, máscara, rango y número de hosts de un bloque CIDR IPv4 o IPv6, divídelo, asocia direcciones y resume listas, sin conexión en una pestaña.'
draft: true
keywords: [calculadora de subredes, calculadora cidr, subred ip, calculadora de máscara de red, subred ipv6, dividir subred, resumir cidr]
params:
  keyphrases: [calculadora de subredes, calculadora cidr]
---

# Calculadora de subredes IPv4 e IPv6

{{facts.summary}}

{{media.demo}}

La calculadora de subredes lee un bloque IPv4 o IPv6 y muestra lo que contiene: la red, la máscara de red y la máscara
wildcard, la primera y la última dirección, la dirección de broadcast, los hosts utilizables y los bits en binario.
Divide un bloque en otros más pequeños, dice en qué bloque cae cada dirección de una lista y convierte una lista de
bloques y rangos en el menor número de bloques que los cubren.

Aquí una dirección es solo un número: la herramienta funciona sin conexión en la pestaña del navegador, no se envía nada
y no se consulta nada.

## Cómo funciona {#how}

Elige una tarea en {{ui:tasks.label}}. En {{ui:tasks.explain}}, escribe un bloque en {{ui:fields.block}}: un bloque CIDR,
una dirección con una máscara de red o una máscara wildcard, o una sola dirección. Las filas siguen cada edición, cada una
con su propio botón de copiar. Una dirección con bits de host activados se lee como su bloque, y una nota bajo el campo lo
dice.

{{ui:tasks.split}} conserva el mismo bloque y lo divide por una nueva longitud de prefijo o por un número de subredes.
La tabla está paginada, y una división de hasta {{facts.limits.MAX_COPY_ROWS}} subredes se puede copiar entera.
{{ui:tasks.match}} toma una lista de direcciones y una lista de bloques y da a cada dirección el bloque más estrecho que
la contiene. {{ui:tasks.summarize}} fusiona bloques, direcciones y rangos en el menor número posible de bloques.

Una lista de hasta {{facts.limits.LIVE_ENTRIES}} entradas se calcula con cada edición. Una más larga se procesa en un
worker en segundo plano un momento después de que dejas de escribir, así que la página sigue respondiendo.

## Paso a paso {#steps}

### Explicar un bloque y dividirlo {#tour.main}

1. Pega una dirección con su prefijo: se explica su bloque. {#step.main.paste}
2. {{ui:tasks.split}} conserva el bloque. {#step.main.split}
3. Un prefijo nuevo de 24 lo corta en cuatro subredes. {#step.main.prefix}
4. {{ui:split.copySubnets}} las pone en el portapapeles. {#step.main.copy}

### Dividir en un número de subredes {#tour.count}

1. {{ui:fields.byCount}} pregunta cuántas subredes necesitas. {#step.count.by}
2. Para tres, el bloque se corta en cuatro iguales: la potencia de dos más cercana. {#step.count.number}

### Asociar direcciones a bloques {#tour.match}

1. Pega las direcciones, una por línea. {#step.match.addresses}
2. Pega los bloques: cada dirección recibe el bloque más estrecho que la contiene. {#step.match.blocks}
3. {{ui:match.copyOutside}} copia las direcciones que no están en ningún bloque. {#step.match.outside}

### Resumir una lista {#tour.summarize}

1. Pega bloques, uno por línea: los vecinos se fusionan en uno. {#step.summarize.list}
2. {{ui:summarize.copyAll}} pone el resultado en el portapapeles. {#step.summarize.copy}

## Ajustes {#settings}

{{facts.settings}}

- La tarea con la que se abre la herramienta: la que usaste la última vez. {#setting.task}
- Cómo divide {{ui:tasks.split}} un bloque: en subredes de una nueva longitud de prefijo, o en al menos un número de
  subredes. {#setting.by}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Desde la pestaña nueva {#new-tab}

{{facts.newTab}}

## Preguntas y respuestas {#faq}

### ¿Cuántos hosts utilizables hay en una subred? {#faq.hosts}

Un bloque de longitud de prefijo n tiene 2^(32 − n) direcciones IPv4, o 2^(128 − n) direcciones IPv6. En
{{ui:tasks.explain}}, {{ui:rows.addresses}} da el número exacto, y {{ui:rows.hostCount}} da los hosts utilizables con la
regla debajo:

- IPv4: {{ui:explain.hostsAllBut4}} Un /24 tiene 256 direcciones y 254 hosts utilizables, un /30 tiene 4 y 2.
- Un /31: {{ui:explain.hostsPointToPoint4}} ([RFC 3021, sección 2](https://www.rfc-editor.org/rfc/rfc3021.html#section-2))
- Un /32 o un /128: {{ui:explain.hostsOne}}
- IPv6: {{ui:explain.hostsAllBut6}} ([RFC 4291, sección 2.6.1](https://www.rfc-editor.org/rfc/rfc4291.html#section-2.6.1))
- Un /127: {{ui:explain.hostsPointToPoint6}} ([RFC 6164, sección 5](https://www.rfc-editor.org/rfc/rfc6164.html#section-5))

Un /64 de IPv6 tiene 2^64 direcciones. Un bloque más corto que /64 muestra además {{ui:rows.networks64}}: cuántas redes /64
contiene.

### ¿Qué son las direcciones de red y de broadcast? {#faq.broadcast}

La dirección de red es la primera dirección del bloque, con todos los bits de host a 0; la herramienta la muestra en
{{ui:rows.network}} con la longitud de prefijo, y en {{ui:rows.first}}. La dirección de broadcast de un bloque IPv4 es la
última dirección, con todos los bits de host a 1, que también se muestra en {{ui:rows.last}}. Un /31 y un /32 no la
tienen. Para un /31 la fila dice {{ui:explain.noBroadcast31}} Para un /32: {{ui:explain.noBroadcast32}} IPv6 no tiene
dirección de broadcast, así que un bloque IPv6 no tiene esa fila.

### ¿Cómo convierto un bloque CIDR en un rango de direcciones, y un rango en bloques? {#faq.range}

El rango de un bloque es su {{ui:rows.first}} y su {{ui:rows.last}} en {{ui:tasks.explain}}; {{ui:rows.hosts}} da el rango
que puede tomar un host. En el otro sentido, escribe el rango como `a - b` en {{ui:tasks.summarize}}: da el menor número
de bloques CIDR que cubren exactamente esas direcciones. Un rango escrito en {{ui:fields.block}} recibe como respuesta
{{ui:messages.rangeNotBlock}} {{ui:fields.summarizeRange}} lo lleva allí. {{ui:tasks.summarize}} también fusiona una lista
entera: bloques, direcciones y rangos, uno por línea o separados por comas; los que se solapan o son contiguos se
convierten en uno, y IPv4 e IPv6 se resumen por separado.

### ¿Qué es una máscara wildcard? {#faq.wildcard}

Una máscara de red al revés: ceros para los bits de red, unos para los bits de host, como la escribe Cisco. La máscara
wildcard de un /24 (255.255.255.0) es 0.0.0.255. {{ui:tasks.explain}} muestra {{ui:rows.wildcard}} para cada bloque IPv4.
En {{ui:fields.block}} puedes dar cualquiera de las dos máscaras tras la dirección: unos y luego ceros se lee como máscara
de red, ceros y luego unos como máscara wildcard, y una nota dice cuál. Una máscara que no es ninguna de las dos, como
255.0.255.0, se rechaza por no ser contigua. Dos máscaras que se pueden leer de ambas maneras se toman como máscaras de
red, con una nota, como
{{logic:0.0.0.0 is read as a netmask (/0). As a wildcard mask (Cisco) it would mean one address: write /32 for that.}}

### ¿Una dirección es privada o pública? {#faq.private}

{{ui:rows.kind}} nombra la entrada más estrecha de los registros de direcciones de IANA que contiene el bloque, como los
de propósito especial ([IPv4](https://www.iana.org/assignments/iana-ipv4-special-registry),
[IPv6](https://www.iana.org/assignments/iana-ipv6-special-registry)), con su RFC y si el registro lo marca como alcanzable
globalmente. 10.0.0.0/8, 172.16.0.0/12 y 192.168.0.0/16 son {{logic:Private-Use}}
([RFC 1918, sección 3](https://www.rfc-editor.org/rfc/rfc1918.html#section-3)); 100.64.0.0/10 es
{{logic:Shared Address Space (carrier-grade NAT)}}; fc00::/7 es {{logic:Unique-Local}}. Un bloque IPv4 que no está en
ningún rango especial es {{logic:Global unicast}}, y un bloque que contiene rangos especiales sin estar dentro de uno es
{{logic:Mixed}}. Los registros están copiados en la herramienta, tal como se leyeron el {{logic:2026-11-22}}: no se
consulta nada.

### ¿Por qué dice que hay bits de host activados? {#faq.host-bits}

`10.0.12.5/22` es una dirección dentro de un bloque, no el bloque: sus bits de host no son todos 0. La herramienta los
borra, explica el bloque `10.0.12.0/22`, y una nota bajo {{ui:fields.block}} dice cómo lo leyó. La dirección que
escribiste conserva su propia fila {{ui:rows.address}}, y {{ui:rows.binary}} muestra sus bits. En una lista, esas líneas se
leen igual, con una sola nota para todas.

### ¿Qué formatos puedo escribir, y por qué se rechaza 010.0.0.1? {#faq.formats}

{{ui:fields.blockHint}} Un bloque IPv6 admite solo una longitud de prefijo:
{{logic:An IPv6 block takes a prefix length (/48), not a mask.}} Una dirección IPv6 puede escribirse en cualquier forma de
la [RFC 4291, sección 2.2](https://www.rfc-editor.org/rfc/rfc4291.html#section-2.2), y puede llevar un índice de zona
tras `%` ([RFC 4007, sección 11](https://www.rfc-editor.org/rfc/rfc4007.html#section-11)); entre corchetes la zona se
escribe `%25` ([RFC 6874, sección 2](https://www.rfc-editor.org/rfc/rfc6874.html#section-2)). Un puerto tras una dirección
(`192.0.2.1:443`, `[2001:db8::1]:443`) se comprueba y se aparta, con una nota.

IPv4 se lee como cuatro partes decimales de 0 a 255, nada más. Las formas antiguas que los programas leen de otra manera
se rechazan, y el mensaje dice qué haría con ellas un programa así: una parte con un cero inicial, que
[`inet_addr`](https://pubs.opengroup.org/onlinepubs/9799919799/functions/inet_addr.html) lee como octal (`010.0.0.1`
puede ser 10.0.0.1 u 8.0.0.1); una parte hexadecimal (`0x0a`); una dirección de dos o tres partes, donde se rellenan
ceros (`10.1` se lee como 10.0.0.1); un solo número. El mensaje nombra la columna del error (en una lista, la línea).

### ¿Qué diferencia hay entre {{ui:tasks.split}} y {{ui:tasks.match}}? {#faq.modes}

{{ui:tasks.split}} corta el bloque de {{ui:fields.block}} en subredes iguales. Por {{ui:fields.byPrefix}}, un /22 dividido
en /24 da cuatro subredes /24. Por {{ui:fields.byCount}}, la herramienta toma la siguiente potencia de dos: tres subredes
dan cuatro, y la línea de resumen dice cuántas sobran. {{ui:tasks.match}} toma una lista de direcciones y una lista de
bloques, y da a cada dirección el bloque más estrecho que la contiene, como elige un router el prefijo más largo;
{{ui:tables.inBlocks}} dice cuántos bloques la contienen. Una dirección IPv4 solo coincide con bloques IPv4:
`::ffff:10.0.0.1` es una dirección IPv6 y no está en 10.0.0.0/8.

### ¿Qué tamaño de lista admite? {#faq.limits}

{{ui:fields.block}} admite hasta {{facts.limits.MAX_FIELD}} caracteres. Una lista de {{ui:tasks.match}} o
{{ui:tasks.summarize}} admite hasta {{facts.limits.MAX_ENTRIES}} entradas y {{facts.limits.MAX_LIST_CHARS}} caracteres;
por encima, la herramienta dice {{ui:lists.tooMany max=MAX_ENTRIES}} o {{ui:lists.tooLong max=MAX_LIST_CHARS}} Hasta
{{facts.limits.LIVE_ENTRIES}} entradas se calculan con cada edición; una lista más larga va a un worker en segundo plano,
así que la página sigue respondiendo. Una división de cualquier tamaño se muestra página a página, y se pueden copiar de
una vez hasta {{facts.limits.MAX_COPY_ROWS}} subredes.

### ¿Funciona sin conexión? ¿Se envía algo? {#faq.sent}

Sí, funciona sin conexión, y no se envía nada: cada cálculo se hace en la pestaña del navegador, y el código de la
herramienta no hace ninguna petición de red. {{ui:rows.reverse}} solo se escribe: {{ui:explain.reverseNote}} Con Pro, el
historial guarda en este navegador los bloques y listas con los que trabajas, en claro: una contraseña maestra no lo
cifra.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
