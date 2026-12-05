---
title: Decodificador JWT e verificação de assinatura
description: 'Decodifique um JSON Web Token, leia seus claims e horários e verifique a assinatura com seu segredo ou chave pública. Tudo acontece na guia: nada é enviado.'
draft: true
keywords: [decodificador jwt, decodificar jwt, verificar assinatura jwt, assinatura jwt, json web token, jwt decoder]
params:
  keyphrases: [decodificador jwt, verificação de assinatura jwt]
---

# Decodificador JWT e verificação de assinatura

{{facts.summary}}

{{media.demo}}

A ferramenta JWT divide um JSON Web Token em cabeçalho, payload e assinatura, dá nome aos claims registrados, converte
os horários que eles trazem em datas e verifica a assinatura com a chave que você fornecer.

Ela funciona na guia do navegador, offline. Nem o token nem a chave são enviados a lugar nenhum.

## Como funciona {#how}

Cole um token em {{ui:options.token}}. O cabeçalho e o payload aparecem na hora, e uma linha diz por quanto tempo o token
ainda é válido. Enquanto você não fornece uma chave, a ferramenta diz {{ui:status.noKey}}: só decodificar não prova quem
criou o token.

Para um token assinado com um segredo compartilhado, digite o segredo em {{ui:options.secret}} e escolha como ele está
escrito em {{ui:options.secretFormat}}. Para um token assinado com uma chave privada, cole a chave pública
correspondente em {{ui:options.publicKey}}. Quando a assinatura confere, a ferramenta diz {{ui:status.valid}}.

O modo {{ui:options.sign}} faz o caminho inverso: edite o cabeçalho e o payload, forneça uma chave, e o token assinado é
montado enquanto você digita.

## Passo a passo {#steps}

### Decodificar um token e verificar a assinatura {#tour.main}

1. Cole um token: ele é decodificado na hora. Sem chave, aparece {{ui:status.noKey}}. {#step.main.token}
2. Cada claim tem nome, e cada horário vira data. {#step.main.claims}
3. Com o segredo: {{ui:status.valid}}. {#step.main.secret}

### Assinar um token {#tour.sign}

1. {{ui:options.sign}} abre o cabeçalho e o payload para edição. {#step.sign.mode}
2. Com uma chave em {{ui:options.signingSecret}}, o token assinado aparece abaixo. {#step.sign.key}

## Configurações {#settings}

{{facts.settings}}

- Como o segredo está escrito: como texto, Base64, hex ou JWK. {#setting.secretFormat}
- No modo {{ui:options.sign}}, assina o JSON sem espaços e quebras de linha. {#setting.compact}
- O mesmo para o segredo de assinatura no modo {{ui:options.sign}}, escolhido à parte do segredo do modo
  {{ui:options.decode}}. {#setting.signSecretFormat}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## A partir da nova guia {#new-tab}

{{facts.newTab}}

## Perguntas e respostas {#faq}

### É seguro colar um token aqui? {#faq.safe}

O token e a chave ficam na guia: a ferramenta os decodifica e verifica a assinatura com a Web Crypto do navegador, o
código dela não faz nenhuma requisição de rede e ela funciona offline. Uma chave ou um endereço de chave presente no
cabeçalho do token nunca é buscado: {{ui:reasons.headerKey}} Com o Pro, o histórico guarda tokens apenas criptografados
com uma senha mestra, e nunca a chave com que o token foi assinado. Se você colar uma chave privada para verificar, a
ferramenta diz {{ui:reasons.privateKey}}

### Posso decodificar um JWT sem o segredo? {#faq.decode}

Sim. Um token assinado não é criptografado: seu cabeçalho e seu payload são JSON em Base64url
([RFC 4648, seção 5](https://www.rfc-editor.org/rfc/rfc4648.html#section-5)), e qualquer pessoa com o token pode lê-los.
A ferramenta os mostra assim que você cola, e diz {{ui:status.noKey}} até você fornecer uma chave:
{{ui:status.noKeyDetail}} Um token criptografado é outra coisa: {{ui:reasons.jwe}}

### De qual chave preciso: um segredo ou uma chave pública? {#faq.key}

O `alg` do token decide ([RFC 7518, seção 3.1](https://www.rfc-editor.org/rfc/rfc7518.html#section-3.1)).
{{logic:HS256}}, {{logic:HS384}} e {{logic:HS512}} são HMAC com um segredo compartilhado: digite-o em
{{ui:options.secret}} e escolha o {{ui:options.secretFormat}} dele. Os algoritmos RS, PS e ES e o EdDSA assinam com uma
chave privada e são verificados com a chave pública correspondente em {{ui:options.publicKey}}: PEM, um certificado, um
JWK ou um JWKS. Se o tipo de chave estiver errado, a ferramenta diz qual tipo o algoritmo exige.

### Por que aparece {{ui:status.invalid}}? {#faq.mismatch}

{{ui:status.invalid}} significa que esta chave não gerou esta assinatura: é outra chave, o token mudou depois de
assinado, ou o segredo está sendo lido no {{ui:options.secretFormat}} errado — um segredo escrito em Base64 e lido como
{{ui:options.textUtf8}} são outros bytes. Para um token HMAC verificado com algo que parece uma chave pública, a
ferramenta avisa sobre confusão de algoritmos, um ataque conhecido.

### O que significam as outras mensagens? {#faq.messages}

- {{ui:status.unsecured}} O cabeçalho diz `"alg": "none"`
  ([RFC 7519, seção 6](https://www.rfc-editor.org/rfc/rfc7519.html#section-6)).
- Um caractere que não é usado em Base64url, com o segmento e a posição: um token em Base64 padrão tem `+` e `/` onde o
  Base64url tem `-` e `_` ([RFC 4648, seção 5](https://www.rfc-editor.org/rfc/rfc4648.html#section-5)).
- Um segmento com preenchimento `=`: o JWT não o usa ([RFC 7515, seção 2](https://www.rfc-editor.org/rfc/rfc7515.html#section-2)).
- {{ui:reasons.signatureDer}}
- {{ui:reasons.shortRsa}}
- {{ui:reasons.removedBearer}} Você pode colar o valor inteiro do cabeçalho `Authorization`: a ferramenta tira o
  `Bearer`, os espaços e as quebras de linha, e avisa.

### O que significam exp, nbf e iat? {#faq.times}

São claims registrados ([RFC 7519, seção 4.1](https://www.rfc-editor.org/rfc/rfc7519.html#section-4.1)): `exp` é
{{ui:claims.exp}}, `nbf` {{ui:claims.nbf}} e `iat` {{ui:claims.iat}}, cada um em segundos desde 1970-01-01 UTC
([RFC 7519, seção 2](https://www.rfc-editor.org/rfc/rfc7519.html#section-2)). A ferramenta mostra cada um como data e
diz por quanto tempo o token continua válido, com exatidão, sem tolerância para diferença de relógio. Sem `exp`, ela diz
{{ui:times.noExpiry}}; um horário que não é número diz {{ui:times.notNumericDate}}; um horário que parece estar em
milissegundos é apontado.

### Quais algoritmos ele aceita? {#faq.algorithms}

Ele verifica e assina {{logic:HS256}}, {{logic:HS384}}, {{logic:HS512}}, {{logic:RS256}}, {{logic:RS384}},
{{logic:RS512}}, {{logic:PS256}}, {{logic:PS384}}, {{logic:PS512}}, {{logic:ES256}}, {{logic:ES384}}, {{logic:ES512}},
{{logic:EdDSA}} e {{logic:Ed25519}} ([RFC 7518](https://www.rfc-editor.org/rfc/rfc7518.html),
[RFC 8037](https://www.rfc-editor.org/rfc/rfc8037.html)). {{ui:reasons.unavailableEs256k}}
{{ui:reasons.unavailableEd448}}

### Qual é a diferença entre {{ui:options.decode}} e {{ui:options.sign}}? {#faq.modes}

{{ui:options.decode}} lê um token e verifica a assinatura. {{ui:options.sign}} faz o caminho inverso: você edita o
cabeçalho e o payload, fornece um segredo ou uma chave privada, e o token assinado é montado enquanto você digita; com
{{ui:options.compact}}, o JSON é assinado sem espaços e quebras de linha. Assinar sempre exige uma chave:
{{ui:reasons.noneRefused}} A chave com que você assina nunca é guardada.

### Que tamanho de token ele aceita? {#faq.limits}

Até {{facts.limits.MAX_TOKEN}} caracteres. Um token maior: {{ui:messages.tooLarge max=MAX_TOKEN}}

### Quais padrões ele segue? {#faq.standards}

[RFC 7519](https://www.rfc-editor.org/rfc/rfc7519.html) (JSON Web Token), [RFC 7515](https://www.rfc-editor.org/rfc/rfc7515.html)
(a assinatura, JWS), [RFC 7518](https://www.rfc-editor.org/rfc/rfc7518.html) (os algoritmos),
[RFC 7517](https://www.rfc-editor.org/rfc/rfc7517.html) (chaves como JWK e JWKS), [RFC 8037](https://www.rfc-editor.org/rfc/rfc8037.html)
(EdDSA) e [RFC 4648](https://www.rfc-editor.org/rfc/rfc4648.html#section-5) (Base64url). Suas mensagens citam as seções
em que se baseiam.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
