---
title: Generador e inspector de claves SSH y JWK
description: 'Genera pares de claves Ed25519, ECDSA y RSA, convierte claves entre PEM, JWK y OpenSSH y compara huellas en una pestaña. Las claves privadas nunca se guardan.'
draft: true
keywords:
  [generador de claves ssh, generador de claves ed25519, generar par de claves rsa, pem a jwk, jwk a pem, pem a openssh, huella de clave ssh, huella jwk]
params:
  keyphrases: [generador de claves ssh, pem a jwk]
---

# Generador de pares de claves SSH y JWK e inspector de claves

{{facts.summary}}

{{media.demo}}

Key Pairs crea pares de claves nuevos y lee las claves que ya tienes. Escribe una clave en las formas que se necesitan,
PEM, OpenSSH y JWK, y muestra las huellas que se comparan. Funciona en la pestaña del navegador, sin conexión: ninguna
clave se envía a ningún sitio.

Un par nuevo lo crea la propia Web Crypto del navegador, solo cuando lo pides. La clave privada vive en la memoria de la
página: desaparece cuando sales de la página o pulsas {{ui:options.clear}}, y nunca se guarda, ni en el historial ni en
los ajustes.

## Cómo funciona {#how}

En el modo {{ui:options.generate}}, elige el {{ui:options.algorithm}}: Ed25519, ECDSA P-256, P-384 o P-521, RSA o
X25519 (donde el navegador lo tenga). Para RSA, elige el {{ui:options.size}} y el {{ui:options.jwkAlgorithm}} que
nombran las formas JWK. Un {{ui:options.comment}} va al final de la línea OpenSSH. Pulsa {{ui:options.generate}}: la
herramienta muestra la clave pública, las huellas y la clave privada, oculta hasta {{ui:key.showPrivate}}.
{{kit:copy.copy}} y {{ui:key.save}} funcionan sin mostrarla, y {{ui:key.save}} usa los nombres de archivo habituales,
como `id_ed25519` y `id_ed25519.pub`.

En el modo {{ui:options.inspect}}, pega una clave: un bloque PEM (clave pública, PKCS#1, PKCS#8, SEC1 o un archivo de
clave privada de OpenSSH), un JWK o un JWK Set, líneas de clave pública de OpenSSH o DER en Base64 sin más. La
herramienta dice qué es la clave, muestra la clave pública en todas las formas y las huellas, y de una clave privada, la
clave privada en todas las formas. Se leen hasta {{facts.limits.MAX_KEYS}} claves a la vez, con un selector entre ellas.
Una clave cifrada con contraseña se reconoce y se nombra, pero no se descifra.

Las huellas son las que imprimen otros programas: el `SHA256:` de OpenSSH de `ssh-keygen -l`, el `MD5:` heredado, el
SHA-256 del SubjectPublicKeyInfo en hex y Base64, y la huella JWK de la RFC 7638.

## Paso a paso {#steps}

### Lee una clave que tienes {#tour.main}

1. {{ui:options.inspect}} lee una clave que ya tienes. {#step.main.inspect}
2. Pega una clave PEM: se muestra como línea OpenSSH. {#step.main.paste}
3. {{ui:key.fingerprints}} para comparar con ssh-keygen -l y un JWKS. {#step.main.fingerprints}
4. {{kit:copy.copy}} se lleva la línea OpenSSH. {#step.main.copy}

### Genera un par {#tour.generate}

1. Un {{ui:options.comment}} va al final de la línea OpenSSH. {#step.generate.comment}
2. {{ui:options.generate}}: el navegador crea el par; la clave privada queda oculta. {#step.generate.generate}

## Ajustes {#settings}

{{facts.settings}}

- {{ui:options.generate}} crea un par nuevo; {{ui:options.inspect}} lee una clave que pegas. Una clave abierta desde la
  pestaña nueva se abre en {{ui:options.inspect}}. {#setting.mode}
- El tipo de par que crea {{ui:options.generate}}. Ed25519 es el predeterminado; X25519 sirve para acordar claves, no
  para firmar. {#setting.algorithm}
- La longitud de una clave RSA nueva, en bits. {#setting.size}
- El `alg` que nombran las formas JWK de una clave RSA nueva, y el uso para el que se crea: firmas (RS256, PS256) o
  cifrado (RSA-OAEP-256). {#setting.rsaAlg}
- Añade un `kid` a las formas JWK: la huella RFC 7638 de la clave. {#setting.addKid}
- La forma de la clave pública que se muestra, se copia y se guarda. Una clave que no tiene esa forma muestra la primera.
  {#setting.publicForm}
- La forma de la clave privada que se muestra, se copia y se guarda: PKCS#8, el PEM tradicional del tipo de la clave, un
  archivo de clave privada de OpenSSH o un JWK. {#setting.privateForm}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Desde la pestaña nueva {#new-tab}

{{facts.newTab}}

## Preguntas y respuestas {#faq}

### ¿Es seguro generar una clave privada en una pestaña del navegador? {#faq.safe}

El par lo crea la propia Web Crypto del navegador
([`generateKey`](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/generateKey)); la herramienta no añade
aleatoriedad ni aritmética propias. Su código no hace ninguna petición de red y funciona sin conexión. La clave privada
vive solo en la memoria de la página: desaparece cuando sales de la página o pulsas {{ui:options.clear}}, y el historial
nunca guarda una clave privada, en ninguna forma, ni siquiera con una contraseña maestra. Está oculta hasta
{{ui:key.showPrivate}}, y {{kit:copy.copy}} y {{ui:key.save}} funcionan sin mostrarla.

### ¿Qué diferencia hay entre Ed25519, ECDSA, RSA y X25519? {#faq.algorithms}

Ed25519 ([RFC 8032](https://www.rfc-editor.org/rfc/rfc8032.html)) es el predeterminado: una clave corta para firmas,
usada por SSH ([RFC 8709](https://www.rfc-editor.org/rfc/rfc8709.html)) y por JWT como EdDSA
([RFC 8037](https://www.rfc-editor.org/rfc/rfc8037.html)). ECDSA P-256, P-384 y P-521 también firman; en JWT son ES256,
ES384 y ES512 ([RFC 7518, sección 3.4](https://www.rfc-editor.org/rfc/rfc7518.html#section-3.4)). Las claves RSA son
mucho más largas, y {{ui:options.jwkAlgorithm}} dice si el JWK es para firmas o para cifrado. X25519
([RFC 7748](https://www.rfc-editor.org/rfc/rfc7748.html)) sirve para acordar claves, no para firmar, y no tiene forma
OpenSSH.

### ¿Qué diferencia hay entre PEM, PKCS#1, PKCS#8, SEC1, OpenSSH y JWK? {#faq.forms}

Son maneras de escribir la misma clave, y la herramienta lee y escribe todas:

- `BEGIN PUBLIC KEY`: una clave pública de cualquier tipo, SubjectPublicKeyInfo, en PEM
  ([RFC 7468](https://www.rfc-editor.org/rfc/rfc7468.html)).
- `BEGIN RSA PUBLIC KEY` y `BEGIN RSA PRIVATE KEY`: PKCS#1, solo RSA
  ([RFC 8017, apéndice A.1](https://www.rfc-editor.org/rfc/rfc8017.html#appendix-A.1)).
- `BEGIN PRIVATE KEY`: PKCS#8, una clave privada de cualquier tipo ([RFC 5958](https://www.rfc-editor.org/rfc/rfc5958.html)).
- `BEGIN EC PRIVATE KEY`: SEC1, una clave privada EC ([RFC 5915](https://www.rfc-editor.org/rfc/rfc5915.html)).
- `ssh-ed25519 AAAA… comment`: una línea de clave pública de OpenSSH
  ([RFC 4253, sección 6.6](https://www.rfc-editor.org/rfc/rfc4253.html#section-6.6)); `BEGIN OPENSSH PRIVATE KEY` es el
  archivo de clave privada de OpenSSH.
- Un objeto JSON con `kty`: un JWK, y una lista de ellos bajo `keys`, un JWK Set
  ([RFC 7517](https://www.rfc-editor.org/rfc/rfc7517.html)).

Para convertir una clave, pégala en el modo {{ui:options.inspect}} y elige la {{ui:key.publicForm}} o la
{{ui:key.privateForm}}.

### ¿Puede obtener la clave pública a partir de una clave privada? {#faq.public}

Sí. Pega la clave privada en el modo {{ui:options.inspect}}: la herramienta muestra su clave pública en todas las
formas, con las huellas, junto a la clave privada. Cuando un archivo de clave privada contiene también su clave pública,
la herramienta comprueba que las dos van juntas. En un navegador cuya Web Crypto no tiene el algoritmo, dice que la clave
pública no se puede derivar aquí.

### ¿Por qué la misma clave tiene varias huellas distintas? {#faq.fingerprints}

Cada una calcula el hash de otra codificación de la clave, así que cada una coincide solo con las de su tipo. El
`SHA256:` de OpenSSH calcula el hash de los datos de clave de OpenSSH y es lo que imprime `ssh-keygen -l`; `MD5:` es la
forma antigua de OpenSSH. El SHA-256 de SPKI calcula el hash del DER de la clave pública, en hex como lo escribe
`openssl dgst -sha256` y en Base64 como pin de clave ([RFC 7469](https://www.rfc-editor.org/rfc/rfc7469.html)). La huella
JWK calcula el hash de los miembros obligatorios del JWK de la clave
([RFC 7638](https://www.rfc-editor.org/rfc/rfc7638.html)). Una clave X25519 no tiene huellas OpenSSH.

### ¿Puede leer una clave protegida con contraseña? {#faq.encrypted}

La reconoce y la nombra: una clave PKCS#8 cifrada con su esquema, una clave PEM tradicional con su `DEK-Info`, una clave
OpenSSH con su cifrado y su derivación de clave. No descifra claves, y lo dice:
{{logic:This tool does not decrypt keys: nothing of it was read.}}

### ¿Qué claves no puede leer? {#faq.unsupported}

Lee claves RSA, EC P-256, P-384 y P-521, Ed25519 y X25519. Las demás se nombran y se rechazan:

- {{ui:reasons.certificate}}
- {{ui:reasons.pgp}}
- Claves DSA.
- Claves Ed448 y X448, y claves EC en otras curvas, como secp256k1 o las curvas Brainpool: la Web Crypto del navegador no
  tiene ninguna.
- {{ui:reasons.sshFido}}
- {{ui:reasons.multiPrime}}
- {{ui:reasons.rsaPss}}
- {{ui:reasons.spellsOutCurve}}

### ¿Qué significan los demás mensajes? {#faq.messages}

- {{ui:reasons.noKey}}
- {{ui:reasons.sshOptions}} Una línea de `authorized_keys` puede empezar con opciones como `from=…`.
- {{ui:reasons.rsaWeak}}
- {{ui:reasons.storedPublicMismatch}} El archivo está dañado, o sus dos partes vienen de claves distintas.
- {{ui:reasons.jwkOct}}
- {{ui:reasons.compressedPoint}}

### ¿Por qué dice que Ed25519 o X25519 no está en este navegador? {#faq.browser}

La herramienta crea y comprueba claves con la Web Crypto del navegador, y las versiones antiguas de Chrome no tienen
Ed25519 ni X25519 en ella. La lista marca ese algoritmo como no disponible en este navegador, y la herramienta nombra la
versión de Chrome que lo tiene.

### ¿Qué tamaño puede tener una clave que lea? {#faq.limits}

Un texto de hasta {{facts.limits.MAX_INPUT}} caracteres; uno mayor: {{ui:reasons.tooLarge max=MAX_INPUT}} Se leen hasta
{{facts.limits.MAX_KEYS}} claves a la vez, con un selector entre ellas, y claves RSA de hasta
{{facts.limits.MAX_RSA_BITS}} bits.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
