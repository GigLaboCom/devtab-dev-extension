---
title: Decodificador de JWT y comprobación de firma
description: 'Decodifica un JSON Web Token, lee sus claims y fechas y comprueba su firma con tu secreto o clave pública. Todo ocurre en la pestaña: no se envía nada.'
draft: true
keywords: [decodificador jwt, verificar jwt, decodificar jwt, firma jwt, json web token]
params:
  keyphrases: [decodificador jwt, comprobar firma jwt]
---

# Decodificador de JWT y comprobación de firma

{{facts.summary}}

{{media.demo}}

La herramienta JWT divide un JSON Web Token en su encabezado, su carga y su firma, nombra los claims registrados,
convierte en fechas las horas que contienen y comprueba la firma con la clave que le des.

Funciona en la pestaña del navegador, sin conexión. Ni el token ni la clave se envían a ningún sitio.

## Cómo funciona {#how}

Pega un token en {{ui:options.token}}. El encabezado y la carga se muestran al instante, y una línea dice cuánto tiempo
más es válido el token. Hasta que des una clave, la herramienta dice {{ui:status.noKey}}: decodificar por sí solo no
prueba quién creó el token.

Para un token firmado con un secreto compartido, escribe el secreto en {{ui:options.secret}} y elige cómo está escrito en
{{ui:options.secretFormat}}. Para un token firmado con una clave privada, pega la clave pública correspondiente en
{{ui:options.publicKey}}. Cuando la firma coincide, la herramienta dice {{ui:status.valid}}.

El modo {{ui:options.sign}} va en el otro sentido: edita el encabezado y la carga, da una clave, y el token firmado se
construye mientras escribes.

## Paso a paso {#steps}

### Decodifica un token y comprueba su firma {#tour.main}

1. Pega un token: se decodifica al instante. Sin clave, dice {{ui:status.noKey}}. {#step.main.token}
2. Cada claim lleva su nombre y cada hora sale como fecha. {#step.main.claims}
3. Da el secreto: dice {{ui:status.valid}}. {#step.main.secret}

### Firma un token {#tour.sign}

1. {{ui:options.sign}} abre el encabezado y la carga para editarlos. {#step.sign.mode}
2. Con una clave en {{ui:options.signingSecret}}, abajo aparece el token firmado. {#step.sign.key}

## Ajustes {#settings}

{{facts.settings}}

- Cómo está escrito el secreto: como texto, Base64, hex o un JWK. {#setting.secretFormat}
- En el modo {{ui:options.sign}}, firma el JSON sin espacios ni saltos de línea. {#setting.compact}
- Lo mismo para el secreto de firma en el modo {{ui:options.sign}}, que se elige aparte del del modo
  {{ui:options.decode}}. {#setting.signSecretFormat}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Desde la pestaña nueva {#new-tab}

{{facts.newTab}}

## Preguntas y respuestas {#faq}

### ¿Es seguro pegar aquí un token? {#faq.safe}

El token y la clave se quedan en la pestaña: la herramienta los decodifica y comprueba la firma con la Web Crypto del
navegador, su código no hace ninguna petición de red y funciona sin conexión. Una clave o una dirección de clave que
venga en el encabezado del token nunca se descarga: {{ui:reasons.headerKey}} Con Pro, el historial guarda los tokens solo
cifrados con una contraseña maestra, y nunca la clave con la que se firmó un token. Si pegas una clave privada para
verificar, la herramienta dice {{ui:reasons.privateKey}}

### ¿Puedo decodificar un JWT sin el secreto? {#faq.decode}

Sí. Un token firmado no está cifrado: su encabezado y su carga son JSON en Base64url
([RFC 4648, sección 5](https://www.rfc-editor.org/rfc/rfc4648.html#section-5)), y cualquiera que tenga el token puede
leerlos. La herramienta los muestra en cuanto pegas, y dice {{ui:status.noKey}} hasta que des una clave:
{{ui:status.noKeyDetail}} Un token cifrado es distinto: {{ui:reasons.jwe}}

### ¿Qué clave necesito: un secreto o una clave pública? {#faq.key}

Lo decide el `alg` del token ([RFC 7518, sección 3.1](https://www.rfc-editor.org/rfc/rfc7518.html#section-3.1)).
{{logic:HS256}}, {{logic:HS384}} y {{logic:HS512}} son HMAC con un secreto compartido: escríbelo en
{{ui:options.secret}} y elige su {{ui:options.secretFormat}}. Los algoritmos RS, PS y ES y EdDSA firman con una clave
privada y se comprueban con la clave pública correspondiente en {{ui:options.publicKey}}: PEM, un certificado, un JWK o
un JWKS. Si le das una clave del tipo equivocado, la herramienta dice qué tipo necesita el algoritmo.

### ¿Por qué dice {{ui:status.invalid}}? {#faq.mismatch}

{{ui:status.invalid}} significa que esta clave no creó esta firma: es otra clave, el token cambió después de firmarse, o
el secreto se lee en un {{ui:options.secretFormat}} equivocado: un secreto escrito en Base64 y leído como
{{ui:options.textUtf8}} son otros bytes. Si un token HMAC se comprueba con algo que parece una clave pública, la
herramienta avisa de la confusión de algoritmos, un ataque conocido.

### ¿Qué significan los demás mensajes? {#faq.messages}

- {{ui:status.unsecured}} El encabezado dice `"alg": "none"`
  ([RFC 7519, sección 6](https://www.rfc-editor.org/rfc/rfc7519.html#section-6)).
- Un carácter que no se usa en Base64url, con el segmento y la posición: un token en Base64 estándar tiene `+` y `/`
  donde Base64url tiene `-` y `_` ([RFC 4648, sección 5](https://www.rfc-editor.org/rfc/rfc4648.html#section-5)).
- Un segmento con relleno `=`: JWT no lo usa ([RFC 7515, sección 2](https://www.rfc-editor.org/rfc/rfc7515.html#section-2)).
- {{ui:reasons.signatureDer}}
- {{ui:reasons.shortRsa}}
- {{ui:reasons.removedBearer}} Puedes pegar el valor completo de la cabecera `Authorization`: la herramienta quita
  `Bearer`, los espacios y los saltos de línea, y lo dice.

### ¿Qué significan exp, nbf e iat? {#faq.times}

Son claims registrados ([RFC 7519, sección 4.1](https://www.rfc-editor.org/rfc/rfc7519.html#section-4.1)): `exp` es
{{ui:claims.exp}}, `nbf` {{ui:claims.nbf}} e `iat` {{ui:claims.iat}}, cada uno en segundos desde 1970-01-01 UTC
([RFC 7519, sección 2](https://www.rfc-editor.org/rfc/rfc7519.html#section-2)). La herramienta muestra cada uno como
fecha y dice cuánto tiempo sigue siendo válido el token, con exactitud y sin margen por desfase de reloj. Sin `exp` dice
{{ui:times.noExpiry}}; una hora que no es un número dice {{ui:times.notNumericDate}}; una hora que parece estar en
milisegundos se señala.

### ¿Qué algoritmos admite? {#faq.algorithms}

Comprueba y firma {{logic:HS256}}, {{logic:HS384}}, {{logic:HS512}}, {{logic:RS256}}, {{logic:RS384}}, {{logic:RS512}},
{{logic:PS256}}, {{logic:PS384}}, {{logic:PS512}}, {{logic:ES256}}, {{logic:ES384}}, {{logic:ES512}}, {{logic:EdDSA}} y
{{logic:Ed25519}} ([RFC 7518](https://www.rfc-editor.org/rfc/rfc7518.html),
[RFC 8037](https://www.rfc-editor.org/rfc/rfc8037.html)). {{ui:reasons.unavailableEs256k}}
{{ui:reasons.unavailableEd448}}

### ¿Qué diferencia hay entre {{ui:options.decode}} y {{ui:options.sign}}? {#faq.modes}

{{ui:options.decode}} lee un token y comprueba su firma. {{ui:options.sign}} va en el otro sentido: editas el
encabezado y la carga, das un secreto o una clave privada, y el token firmado se construye mientras escribes; con
{{ui:options.compact}} el JSON se firma sin espacios ni saltos de línea. Firmar siempre requiere una clave:
{{ui:reasons.noneRefused}} La clave con la que firmas nunca se guarda.

### ¿Qué tamaño puede tener un token? {#faq.limits}

Hasta {{facts.limits.MAX_TOKEN}} caracteres. Uno mayor: {{ui:messages.tooLarge max=MAX_TOKEN}}

### ¿Qué estándares sigue? {#faq.standards}

[RFC 7519](https://www.rfc-editor.org/rfc/rfc7519.html) (JSON Web Token), [RFC 7515](https://www.rfc-editor.org/rfc/rfc7515.html)
(la firma, JWS), [RFC 7518](https://www.rfc-editor.org/rfc/rfc7518.html) (los algoritmos),
[RFC 7517](https://www.rfc-editor.org/rfc/rfc7517.html) (claves como JWK y JWKS), [RFC 8037](https://www.rfc-editor.org/rfc/rfc8037.html)
(EdDSA) y [RFC 4648](https://www.rfc-editor.org/rfc/rfc4648.html#section-5) (Base64url). Sus mensajes nombran las
secciones en las que se apoyan.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
