---
title: 'Conversor de tamaños: KB y KiB, Mbps a MB/s'
description: 'Convierte bytes, KB y KiB, MB y MiB, bits y Mbps con exactitud, y calcula cuánto tarda una transferencia. Dice cómo se leyeron KB, MB y GB. No se envía nada.'
draft: true
keywords: [conversor de tamaños, kb a kib, mb a mib, gib a gb, mbps a mb/s, conversor de bytes, calculadora de tiempo de transferencia]
params:
  keyphrases: [conversor de tamaños de datos, calculadora de tiempo de transferencia]
---

# Conversor de tamaños de datos, KB y KiB, Mbps a MB/s

{{facts.summary}}

{{media.demo}}

La herramienta Data Units convierte un tamaño o una velocidad a todas las unidades a la vez: decimales (kB, MB, GB) y
binarias (KiB, MiB, GiB), bytes y bits. Los números son exactos, calculados con enteros y fracciones, no con coma
flotante. También calcula el tiempo que tarda una transferencia, la velocidad que necesita o el tamaño que mueve.

Funciona en la pestaña del navegador, sin conexión. Nada de lo que escribes se envía a ningún sitio.

## Cómo funciona {#how}

En {{ui:tasks.convert}}, escribe un valor en {{ui:fields.value}}: un tamaño como `1.5 GiB` o `250 MB`, o una velocidad
como `100 Mbps` o `12.5 MB/s`. Un número solo son bytes; una `b` minúscula es un bit, una `B` mayúscula un byte, y una
nota dice cómo se leyó una unidad dudosa. Debajo se listan todas las unidades, cada fila con su propio botón de copiar;
lo copiado es el número sin separadores de miles.

KB, MB y GB significan potencias de 1,000 para unos y potencias de 1,024 para otros (Windows entre ellos).
{{ui:options.reading}} elige cuál, y una línea bajo el campo dice qué daría la otra lectura.

{{ui:tasks.transfer}} toma dos de entre un tamaño, una velocidad y un tiempo y calcula el tercero; {{ui:fields.overhead}}
resta una parte de la velocidad por la sobrecarga del protocolo. {{ui:tasks.suffixes}} es una tabla de cómo leen los
sufijos de tamaño programas como dd, Kubernetes, la JVM y Redis.

## Paso a paso {#steps}

### Convertir un tamaño {#tour.main}

1. Pega un tamaño: todas las unidades a la vez, decimales y binarias, exactas. {#step.main.value}
2. Debajo, el mismo tamaño en bits. {#step.main.bits}
3. Cada fila copia su número, sin los separadores de miles. {#step.main.copy}

### Cómo se lee MB {#tour.reading}

1. `250 MB` se lee como decimal: 250,000,000 bytes. La línea bajo el campo dice qué daría binario.
   {#step.reading.decimal}
2. Con {{ui:readings.binary}}, MB son 1,048,576 bytes, y 250 MB son exactamente 250 MiB. {#step.reading.binary}

### Cuánto tarda una transferencia {#tour.transfer}

{{media.shot.transfer}}

1. 4.7 GB a 100 Mbps tardan 6 minutos y 16 segundos. {#step.transfer.rate}
2. Cada línea se copia por separado: aquí el tiempo como h:mm:ss. {#step.transfer.copy}

## Ajustes {#settings}

{{facts.settings}}

- Qué hace la herramienta: convertir un valor, calcular una transferencia o mostrar cómo leen los programas los sufijos
  de tamaño. {#setting.task}
- Si KB, MB y GB son potencias de 1,000 (SI) o de 1,024 (JEDEC, Windows). KiB, MiB, GiB y kB nunca ofrecen duda.
  {#setting.reading}
- {{ui:digits.exact}} muestra todos los dígitos; un número de cifras significativas redondea los largos, marcados con ≈.
  {#setting.digits}
- Cuál de tamaño, velocidad y tiempo calcula {{ui:tasks.transfer}} a partir de los otros dos. {#setting.solve}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Desde la pestaña nueva {#new-tab}

{{facts.newTab}}

## Preguntas y respuestas {#faq}

### ¿Qué diferencia hay entre MB y MiB? {#faq.mib}

kB, MB y GB llevan los prefijos SI kilo, mega y giga, que son potencias de 1,000
([prefijos SI](https://www.bipm.org/en/measurement-units/si-prefixes)): 1 MB son 1,000,000 bytes. KiB, MiB y GiB son los
prefijos binarios de la IEC, potencias de 1,024: 1 MiB son 1,048,576 bytes. KB, MB y GB se usan también para potencias de
1,024, en Windows entre otros, así que la herramienta los lee según {{ui:options.reading}}, {{facts.defaults.reading}}
por defecto, y la línea bajo el campo dice qué da la otra lectura: `250 MB` son 250,000,000 bytes, o 262,144,000 bytes en
binario. Una `k` minúscula, como en `kB`, es siempre 1,000, y las unidades con `i` son siempre binarias.

### ¿Por qué un disco de 1 TB aparece como 931 GB? {#faq.drive}

1 TB leído como decimal son 1,000,000,000,000 bytes, que son 931.322574615478515625 GiB. Un programa que cuenta en
potencias de 1,024 y escribe el resultado como GB lo muestra como 931 GB. Escribe `1 TB` para verlo en todas las
unidades.

### ¿Cómo convierto Mbps a MB/s? {#faq.mbps}

Divide entre 8: un byte son 8 bits. `100 Mbps` son 12.5 MB/s, u 11.920928955078125 MiB/s. Una velocidad en bits no sigue
{{ui:options.reading}}: las velocidades de enlace son SI, así que `100 Mbps` son siempre 100,000,000 bits por segundo,
mientras que `MB/s` sigue la lectura igual que los tamaños. En una unidad, una `b` minúscula es un bit y una `B`
mayúscula un byte: `20mb` se lee como megabits, y una nota lo dice y cómo escribir megabytes. Las velocidades son por
segundo: `Mbps`, `Mbit/s`, `MB/s`, `MiB/s`; `5 MB/h` se rechaza y la herramienta pide `MB/s`.

### ¿Cuánto tardará una transferencia? {#faq.transfer}

{{ui:tasks.transfer}} toma dos de entre un tamaño, una velocidad y un tiempo y calcula el tercero: `4.7 GB` a `100 Mbps`
tardan 6 minutos y 16 segundos. Un tiempo se puede escribir como {{ui:placeholders.time}}. {{ui:fields.overhead}} resta
una parte de la velocidad por la sobrecarga del protocolo: con 12.5 % la velocidad efectiva es 87.5 Mbps, y la misma
transferencia tarda unos 7 minutos y 9.714 segundos.

### ¿Cómo lee las comas y los puntos de un número? {#faq.numbers}

Un número como `1,500` o `1.500`, con una marca y exactamente tres dígitos después, puede significar dos cosas, así que
la herramienta dice cómo lo leyó: `1,500 MB` como 1500 (una coma entre millares) y `1.500 MB` como 1.5 (un punto
decimal), cada uno con una nota sobre cómo escribir el otro. Si no, una sola marca es la marca decimal: `1,5 GB` es
1.5 GB. Con las dos, la última es la marca decimal: `1,234.5` y `1.234,5` son lo mismo. Los espacios y `_` pueden agrupar
dígitos, y `1e9 B` es un exponente. Un número solo son bytes: {{ui:notes.noUnit}}

### ¿Qué significan los mensajes de error? {#faq.messages}

La mayoría nombra la columna donde está el problema.

- `512m`, `4K` o `256Mi`: un prefijo sin `B` ni `bit` no es una unidad. La herramienta ofrece las tres lecturas, como
  `4 kB`, `4 KiB` o `4 kbit`, y remite a {{ui:tasks.suffixes}}.
- Una unidad desconocida, como `XB`, se rechaza con una lista de las unidades que la herramienta conoce.
- {{ui:errors.negative}} {{ui:errors.sign}}
- {{ui:errors.noNumber}} {{ui:errors.leadingMark}}
- {{ui:errors.zeroRate}}
- Un valor de más de {{facts.limits.MAX_TEXT}} caracteres se rechaza.

### ¿Qué significan K, M y G en dd, Kubernetes o la JVM? {#faq.suffixes}

Depende del programa. {{ui:tasks.suffixes}} lista cómo leen nueve programas los sufijos de tamaño, cada uno según su
propia documentación. La JVM: {{ui:suffixes.rows.jvm.means}}. Redis: {{ui:suffixes.rows.redis.means}}. La memoria de
Kubernetes: {{ui:suffixes.rows.kubernetes.means}}.

### ¿Son exactos los números? {#faq.exact}

Sí. La herramienta trabaja con enteros y fracciones, no con coma flotante, así que `1.5 GiB` son exactamente
1,610,612,736 bytes, y un valor pequeño se escribe con todos sus dígitos, nunca con exponente. Una fracción que no
termina se redondea y se marca con `≈`; el tiempo de una transferencia da también la fracción exacta, como 3008/7
segundos. {{ui:options.digits}} redondea los números largos a menos cifras significativas; la parte entera nunca se
acorta.

### ¿Se envía a algún sitio lo que escribo? {#faq.sent}

No. La herramienta calcula todo en la pestaña del navegador, y su código no hace ninguna petición de red, así que
funciona también sin conexión. Con Pro, el historial guarda en este navegador los valores que convertiste y los campos de
una transferencia, con cómo se leyeron KB, MB y GB, en claro: una contraseña maestra no los cifra.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
