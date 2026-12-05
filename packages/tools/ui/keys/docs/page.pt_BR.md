---
title: Gerador e leitor de chaves SSH e JWK
description: 'Gere pares de chaves Ed25519, ECDSA e RSA, converta chaves entre PEM, JWK e OpenSSH e compare fingerprints. Chaves privadas nunca são guardadas.'
draft: true
keywords:
  [gerador de chave ssh, gerador de chave ed25519, gerador de par de chaves rsa, pem para jwk, jwk para pem, pem para openssh, fingerprint de chave ssh, thumbprint jwk]
params:
  keyphrases: [gerador de chave ssh, pem para jwk]
---

# Gerador de pares de chaves SSH e JWK e leitor de chaves

{{facts.summary}}

{{media.demo}}

O Key Pairs cria novos pares de chaves e lê as chaves que você já tem. Ele escreve uma chave nas formas de que as pessoas
precisam, PEM, OpenSSH e JWK, e mostra os fingerprints que se costuma comparar. Roda na guia do navegador e funciona
offline: nenhuma chave é enviada a lugar nenhum.

Um novo par é criado pela Web Crypto do próprio navegador, só quando você pede. A chave privada fica na memória da
página: ela some quando você sai da página ou aperta {{ui:options.clear}}, e nunca é salva, nem no histórico nem nas
configurações.

## Como funciona {#how}

No modo {{ui:options.generate}}, escolha o {{ui:options.algorithm}}: Ed25519, ECDSA P-256, P-384 ou P-521, RSA ou X25519
(onde o navegador a tem). Para RSA, escolha o {{ui:options.size}} e o {{ui:options.jwkAlgorithm}} que as formas JWK
citam. Um {{ui:options.comment}} vai no fim da linha OpenSSH. Clique em {{ui:options.generate}}: a ferramenta mostra a
chave pública, os fingerprints e a chave privada, oculta até {{ui:key.showPrivate}}. {{kit:copy.copy}} e {{ui:key.save}}
funcionam sem mostrá-la, e {{ui:key.save}} usa os nomes de arquivo habituais, como `id_ed25519` e `id_ed25519.pub`.

No modo {{ui:options.inspect}}, cole uma chave: um bloco PEM (chave pública, PKCS#1, PKCS#8, SEC1 ou um arquivo de chave
privada OpenSSH), um JWK ou um JWK Set, linhas de chave pública OpenSSH ou DER em Base64 puro. A ferramenta diz o que é a
chave, mostra a chave pública em todas as formas e os fingerprints, e, para uma chave privada, a chave privada em todas
as formas. Até {{facts.limits.MAX_KEYS}} chaves são lidas de uma vez, com um seletor entre elas. Uma chave protegida por
senha é reconhecida e nomeada, mas não é descriptografada.

Os fingerprints são os que outros programas mostram: o `SHA256:` do OpenSSH, de `ssh-keygen -l`, o `MD5:` antigo, o
SHA-256 do SubjectPublicKeyInfo em hex e em Base64, e o thumbprint JWK da RFC 7638.

## Passo a passo {#steps}

### Ler uma chave que você tem {#tour.main}

1. {{ui:options.inspect}} lê uma chave que você já tem. {#step.main.inspect}
2. Cole uma chave PEM: ela aparece como linha OpenSSH. {#step.main.paste}
3. {{ui:key.fingerprints}} para comparar com ssh-keygen -l e um JWKS. {#step.main.fingerprints}
4. {{kit:copy.copy}} leva a linha OpenSSH. {#step.main.copy}

### Gerar um par {#tour.generate}

1. Um {{ui:options.comment}} vai no fim da linha OpenSSH. {#step.generate.comment}
2. {{ui:options.generate}}: o navegador cria o par; a chave privada fica oculta. {#step.generate.generate}

## Configurações {#settings}

{{facts.settings}}

- {{ui:options.generate}} cria um novo par; {{ui:options.inspect}} lê uma chave que você cola. Uma chave aberta pela nova
  guia abre em {{ui:options.inspect}}. {#setting.mode}
- O tipo de par que {{ui:options.generate}} cria. Ed25519 é o padrão; X25519 serve para acordo de chaves, não para
  assinaturas. {#setting.algorithm}
- O tamanho de uma nova chave RSA, em bits. {#setting.size}
- O `alg` que as formas JWK de uma nova chave RSA citam, e o uso para o qual ela é feita: assinaturas (RS256, PS256) ou
  criptografia (RSA-OAEP-256). {#setting.rsaAlg}
- Acrescenta um `kid` às formas JWK: o thumbprint da chave segundo a RFC 7638. {#setting.addKid}
- A forma da chave pública mostrada, copiada e salva. Uma chave que não tem essa forma mostra a primeira que tiver.
  {#setting.publicForm}
- A forma da chave privada mostrada, copiada e salva: PKCS#8, o PEM tradicional do tipo da chave, um arquivo de chave
  privada OpenSSH ou um JWK. {#setting.privateForm}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## A partir da nova guia {#new-tab}

{{facts.newTab}}

## Perguntas e respostas {#faq}

### É seguro gerar uma chave privada numa guia do navegador? {#faq.safe}

O par é criado pela Web Crypto do próprio navegador
([`generateKey`](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/generateKey)); a ferramenta não acrescenta
aleatoriedade nem aritmética própria. O código dela não faz nenhuma requisição de rede e ela funciona offline. A chave
privada fica só na memória da página: some quando você sai da página ou aperta {{ui:options.clear}}, e o histórico nunca
guarda uma chave privada, em forma alguma, nem com senha mestra. Ela fica oculta até {{ui:key.showPrivate}}, e
{{kit:copy.copy}} e {{ui:key.save}} funcionam sem mostrá-la.

### Qual é a diferença entre Ed25519, ECDSA, RSA e X25519? {#faq.algorithms}

O Ed25519 ([RFC 8032](https://www.rfc-editor.org/rfc/rfc8032.html)) é o padrão: uma chave curta para assinaturas, usada
pelo SSH ([RFC 8709](https://www.rfc-editor.org/rfc/rfc8709.html)) e pelo JWT como EdDSA
([RFC 8037](https://www.rfc-editor.org/rfc/rfc8037.html)). O ECDSA P-256, P-384 e P-521 também assinam; no JWT são ES256,
ES384 e ES512 ([RFC 7518, seção 3.4](https://www.rfc-editor.org/rfc/rfc7518.html#section-3.4)). Chaves RSA são muito mais
longas, e {{ui:options.jwkAlgorithm}} diz se o JWK é para assinaturas ou para criptografia. O X25519
([RFC 7748](https://www.rfc-editor.org/rfc/rfc7748.html)) serve para acordo de chaves, não para assinaturas, e não tem
forma OpenSSH.

### Qual é a diferença entre PEM, PKCS#1, PKCS#8, SEC1, OpenSSH e JWK? {#faq.forms}

São maneiras de escrever a mesma chave, e a ferramenta lê e escreve todas elas:

- `BEGIN PUBLIC KEY`: uma chave pública de qualquer tipo, SubjectPublicKeyInfo, em PEM
  ([RFC 7468](https://www.rfc-editor.org/rfc/rfc7468.html)).
- `BEGIN RSA PUBLIC KEY` e `BEGIN RSA PRIVATE KEY`: PKCS#1, só RSA
  ([RFC 8017, apêndice A.1](https://www.rfc-editor.org/rfc/rfc8017.html#appendix-A.1)).
- `BEGIN PRIVATE KEY`: PKCS#8, uma chave privada de qualquer tipo ([RFC 5958](https://www.rfc-editor.org/rfc/rfc5958.html)).
- `BEGIN EC PRIVATE KEY`: SEC1, uma chave privada EC ([RFC 5915](https://www.rfc-editor.org/rfc/rfc5915.html)).
- `ssh-ed25519 AAAA… comment`: uma linha de chave pública OpenSSH
  ([RFC 4253, seção 6.6](https://www.rfc-editor.org/rfc/rfc4253.html#section-6.6)); `BEGIN OPENSSH PRIVATE KEY` é o
  arquivo de chave privada do OpenSSH.
- Um objeto JSON com `kty`: um JWK, e uma lista deles em `keys` é um JWK Set
  ([RFC 7517](https://www.rfc-editor.org/rfc/rfc7517.html)).

Para converter uma chave, cole-a no modo {{ui:options.inspect}} e escolha {{ui:key.publicForm}} ou
{{ui:key.privateForm}}.

### Ele consegue obter a chave pública a partir de uma chave privada? {#faq.public}

Sim. Cole a chave privada no modo {{ui:options.inspect}}: a ferramenta mostra a chave pública em todas as formas, com os
fingerprints, ao lado da chave privada. Quando um arquivo de chave privada também contém a chave pública, a ferramenta
confere se as duas pertencem uma à outra. Num navegador cuja Web Crypto não tem o algoritmo, ela diz que a chave pública
não pode ser derivada ali.

### Por que a mesma chave tem vários fingerprints diferentes? {#faq.fingerprints}

Cada um calcula o hash de outra codificação da chave, então cada um só confere com o seu tipo. O `SHA256:` do OpenSSH faz
o hash dos dados da chave OpenSSH e é o que `ssh-keygen -l` mostra; `MD5:` é a forma mais antiga do OpenSSH. O SHA-256
do SPKI faz o hash do DER da chave pública, em hex como o `openssl dgst -sha256` escreve e em Base64 como um pin de
chave ([RFC 7469](https://www.rfc-editor.org/rfc/rfc7469.html)). O thumbprint JWK faz o hash dos membros obrigatórios do
JWK ([RFC 7638](https://www.rfc-editor.org/rfc/rfc7638.html)). Uma chave X25519 não tem fingerprints OpenSSH.

### Ele consegue ler uma chave protegida por senha? {#faq.encrypted}

Ele a reconhece e a nomeia: uma chave PKCS#8 criptografada com seu esquema, uma chave PEM tradicional com seu
`DEK-Info`, uma chave OpenSSH com sua cifra e sua derivação de chave. Ele não descriptografa chaves, e diz isso:
{{logic:This tool does not decrypt keys: nothing of it was read.}}

### Quais chaves ele não consegue ler? {#faq.unsupported}

Ele lê chaves RSA, EC P-256, P-384 e P-521, Ed25519 e X25519. As demais são nomeadas e recusadas:

- {{ui:reasons.certificate}}
- {{ui:reasons.pgp}}
- Chaves DSA.
- Chaves Ed448 e X448, e chaves EC em outras curvas, como secp256k1 ou as curvas Brainpool: a Web Crypto do navegador não
  tem nenhuma delas.
- {{ui:reasons.sshFido}}
- {{ui:reasons.multiPrime}}
- {{ui:reasons.rsaPss}}
- {{ui:reasons.spellsOutCurve}}

### O que significam as outras mensagens? {#faq.messages}

- {{ui:reasons.noKey}}
- {{ui:reasons.sshOptions}} Uma linha de `authorized_keys` pode começar com opções como `from=…`.
- {{ui:reasons.rsaWeak}}
- {{ui:reasons.storedPublicMismatch}} O arquivo está danificado, ou suas duas partes vêm de chaves diferentes.
- {{ui:reasons.jwkOct}}
- {{ui:reasons.compressedPoint}}

### Por que aparece que Ed25519 ou X25519 não está neste navegador? {#faq.browser}

A ferramenta cria e verifica chaves com a Web Crypto do navegador, e versões mais antigas do Chrome não têm Ed25519 nem
X25519 nela. A lista marca esse algoritmo como ausente neste navegador, e a ferramenta nomeia a versão do Chrome que o
tem.

### Que tamanho de chave ele consegue ler? {#faq.limits}

Um texto de até {{facts.limits.MAX_INPUT}} caracteres; um maior: {{ui:reasons.tooLarge max=MAX_INPUT}} Até
{{facts.limits.MAX_KEYS}} chaves são lidas de uma vez, com um seletor entre elas, e chaves RSA de até
{{facts.limits.MAX_RSA_BITS}} bits.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
