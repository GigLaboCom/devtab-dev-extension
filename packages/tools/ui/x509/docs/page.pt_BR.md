---
title: Decodificador de certificado X.509 (PEM e DER)
description: 'Leia um certificado PEM ou DER na guia do navegador: titular, emissor, validade, chave pública, extensões e impressões digitais. Nada sai do computador.'
draft: true
keywords: [decodificador x509, decodificador de certificado, decodificador pem, verificador de certificado ssl, visualizador de crt, impressão digital de certificado]
params:
  keyphrases: [decodificador de certificado, decodificador x509]
---

# Decodificador de certificado X.509 (PEM e DER)

{{facts.summary}}

{{media.demo}}

A ferramenta X.509 Certificate lê um certificado e mostra o que há nele: o titular e o emissor, as datas entre as quais ele
é válido, a chave pública, todas as extensões e as impressões digitais. Vários certificados em um texto, como uma cadeia,
são lidos juntos.

Ela só lê, e nada mais. Não confere nenhuma assinatura, não consulta nenhum repositório de confiança e não pergunta sobre
revogação. Roda na guia do navegador e não faz nenhuma requisição de rede: os endereços em um certificado são mostrados como
texto, e não como links.

As chaves privadas nunca são lidas. Um bloco de chave privada colado junto com um certificado é ignorado, e a ferramenta
pede que você o remova do campo; o histórico nunca o guarda.

## Como funciona {#how}

Cole um bloco PEM ou um DER em Base64 em {{ui:panes.input}}, ou abra um arquivo .pem, .crt, .cer ou .der com
{{ui:panes.openFile}} ou soltando-o. O texto em volta dos blocos, como a saída de openssl s_client -showcerts, é ignorado. O
certificado é lido enquanto você digita.

O resumo dá o nome comum do titular e diz se o certificado é válido, expirou ou ainda não é válido, e por quanto tempo.
Abaixo vêm o titular e o emissor, atributo por atributo e como uma string da RFC 4514; as duas datas em UTC, em horário
local e em relação a agora; a chave pública com o seu pin SPKI SHA-256; as extensões, decodificadas; as impressões digitais
SHA-256 e SHA-1; e a versão, o número de série e o algoritmo de assinatura. Cada valor que vale a pena levar tem o seu botão
de copiar, e {{ui:details.copyPem}} devolve o certificado como PEM.

Com dois ou mais certificados, botões numerados mostram um de cada vez, e uma linha diz se o certificado seguinte o emitiu.
Isso é decidido só pelos nomes: a assinatura não é conferida.

A ferramenta avisa sobre o que a RFC 5280 não permite, como um número de série negativo ou uma extensão que aparece duas
vezes, e sobre chaves e algoritmos de assinatura fracos.

## Passo a passo {#steps}

### Ler um certificado {#tour.main}

1. Cole um certificado: o resumo diz por quanto tempo ele continua válido. {#step.main.paste}
2. Cada data aparece em UTC, em horário local e em relação a agora. {#step.main.validity}
3. As impressões digitais são calculadas na guia, prontas para copiar. {#step.main.fingerprint}

### Dois certificados em um texto {#tour.chain}

{{media.shot.expired}}

1. Cole dois certificados: o primeiro aparece, e a linha dele diz que o segundo não o emitiu. {#step.chain.paste}
2. Mude para o segundo: ele expirou, e a ferramenta diz quando. {#step.chain.second}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## Da nova guia {#new-tab}

{{facts.newTab}}

## Perguntas e respostas {#faq}

### É seguro colar um certificado aqui? {#faq.safe}

O certificado fica na guia: a ferramenta o lê e calcula as impressões digitais com o Web Crypto do navegador, o código dela
não faz nenhuma requisição de rede, e ela funciona offline. Ela não se conecta a nenhum site, e os endereços que um
certificado contém (OCSP, emissores de CA, CRLs) são mostrados como texto, nunca buscados. As chaves privadas nunca são
lidas: um bloco de chave privada colado junto com um certificado é ignorado sem ser decodificado, e a ferramenta diz
{{ui:reasons.privateKeyBlock}} Com o Pro, o histórico guarda os certificados que você leu, escritos de novo como PEM, em
texto aberto: certificados são públicos. Ele nunca guarda uma chave privada nem o texto em volta dos certificados.

### Que formatos ele lê: PEM, DER, .crt ou .cer? {#faq.formats}

Todos. Em texto, ele lê blocos PEM com o rótulo CERTIFICATE, os mais antigos X509 CERTIFICATE e X.509 CERTIFICATE, e o
TRUSTED CERTIFICATE do OpenSSL ([RFC 7468, seção 5.1](https://www.rfc-editor.org/rfc/rfc7468.html#section-5.1)); o texto em
volta dos blocos é ignorado ([seção 5.2](https://www.rfc-editor.org/rfc/rfc7468.html#section-5.2)). Ele também lê um DER em
Base64 sozinho, sem as linhas do PEM, e um PEM copiado de um JSON com as quebras de linha escritas como `\n`. Um arquivo é
lido como DER quando o seu primeiro byte é 0x30, o início de uma SEQUENCE DER, e como texto nos outros casos, seja qual for a
extensão: .crt e .cer são usados para as duas codificações
([RFC 7468, seção 5.3](https://www.rfc-editor.org/rfc/rfc7468.html#section-5.3)).

### Ele confere se um certificado é confiável? {#faq.trust}

Não. {{ui:panes.hint}} Se um certificado é válido, expirou ou ainda não é válido é decidido só pelas datas dele. Com dois ou
mais certificados, a linha abaixo de cada um compara o emissor dele com o titular do seguinte, byte a byte; quando diferem,
ela diz {{ui:summary.notIssuedBy}} Nomes iguais não provam a assinatura. Os certificados mantêm a ordem em que você os colou,
então uma cadeia na ordem em que o TLS a envia, com o certificado do servidor primeiro e cada seguinte certificando o
anterior ([RFC 8446, seção 4.4.2](https://www.rfc-editor.org/rfc/rfc8446.html#section-4.4.2)), é ligada em todas as linhas
menos a última. {{ui:summary.selfIssued}} significa que o emissor e o titular são o mesmo nome; se o certificado assinou a si
mesmo não é conferido.

### Como vejo quando um certificado expira? {#faq.expiry}

Cole-o: o resumo diz se ele é válido, expirou ou ainda não é válido, e por quanto tempo. {{ui:validity.title}} dá
{{ui:validity.notBefore}} e {{ui:validity.notAfter}} em UTC (ISO 8601), em horário local e em relação a agora, e o
{{ui:validity.period}} em dias. As duas datas pertencem ao período
([RFC 5280, seção 4.1.2.5](https://www.rfc-editor.org/rfc/rfc5280.html#section-4.1.2.5)). Um notAfter de 99991231235959Z
diz {{ui:validity.noExpiry}} Um horário que não está na forma da RFC 5280 é mostrado como escrito, marcado com
{{ui:validity.notRfc5280}}.

### Como obtenho a impressão digital SHA-256 de um certificado? {#faq.fingerprint}

{{ui:sections.fingerprints}} dá {{logic:SHA-256}} e {{logic:SHA-1}} do DER do certificado em hex maiúsculo com dois-pontos, a
forma que `openssl x509 -fingerprint -sha256` imprime; os testes da ferramenta as comparam com as do OpenSSL. Cada uma tem um
botão de copiar. Um arquivo PEM e o mesmo certificado em DER têm as mesmas impressões digitais, porque elas são tiradas do
DER. {{ui:sections.publicKey}} acrescenta o pin SPKI SHA-256: o SHA-256 do DER da chave pública em Base64
([RFC 7469, seção 2.4](https://www.rfc-editor.org/rfc/rfc7469.html#section-2.4)).

### Ele mostra os nomes alternativos do titular? {#faq.san}

Sim. {{ui:sections.extensions}} decodifica {{logic:Subject alternative names}} entrada por entrada: nomes DNS, endereços IP,
e-mails, URIs e nomes de diretório; um nome DNS em Punycode (`xn--`) também é mostrado em Unicode
([RFC 5280, seção 4.2.1.6](https://www.rfc-editor.org/rfc/rfc5280.html#section-4.2.1.6)). Ele também decodifica
{{logic:Basic constraints}}, {{logic:Key usage}}, {{logic:Extended key usage}}, {{logic:Subject key identifier}},
{{logic:Authority key identifier}}, {{logic:Authority information access}}, {{logic:CRL distribution points}},
{{logic:Certificate policies}}, {{logic:Name constraints}}, {{logic:Issuer alternative names}},
{{logic:Signed certificate timestamps}} e {{logic:TLS feature}}. Uma extensão crítica é marcada com
{{ui:extensions.critical}}. Qualquer outra extensão é mostrada em hex, e também uma que não decodifica, com
{{logic:Could not decode this extension.}}

### O que significam as mensagens dele? {#faq.messages}

- {{ui:reasons.noCertificate}} O texto não tem uma linha PEM BEGIN e não é um DER em Base64.
- {{ui:reasons.csr}}
- {{ui:reasons.derPkcs7}}
- {{ui:reasons.derPkcs12}}
- {{ui:reasons.derPublicKey}} Ou {{ui:reasons.derCrl}}
- Uma mensagem que começa com um número de byte indica onde o DER se quebra.
  {{logic:the element is longer than the data left}} vem com o palpite de que o certificado está truncado: a cópia perdeu o
  fim. {{logic:indefinite length is BER, not DER}}: um certificado é codificado em DER
  ([RFC 5280, seção 4.1](https://www.rfc-editor.org/rfc/rfc5280.html#section-4.1)).
- Um bloco que não é Base64 válido é nomeado com a linha e a coluna do primeiro caractere errado. Um bloco sem a linha END,
  ou com a linha END de outro rótulo, também é nomeado.
- {{ui:reasons.trustSettings}} Bytes que sobram depois de um certificado também são notados; o certificado ainda é lido.

Com vários blocos, cada mensagem começa com a linha do seu bloco.

### O que significam os avisos? {#faq.warnings}

Eles apontam o que a RFC 5280 não permite ou o que é fraco; o certificado continua sendo mostrado por inteiro.

- {{ui:warnings.negativeSerial}}
- {{ui:warnings.longSerial}}
- {{ui:warnings.algorithmsDiffer}}
- {{ui:warnings.weakSignature}} Ele aparece para {{logic:RSA PKCS#1 v1.5 with MD5}}, {{logic:RSA PKCS#1 v1.5 with SHA-1}},
  {{logic:ECDSA with SHA-1}} e RSASSA-PSS com {{logic:SHA-1}}, que é também o que significam parâmetros PSS que não nomeiam
  nenhum hash ([RFC 4055, seção 3.1](https://www.rfc-editor.org/rfc/rfc4055.html#section-3.1)).
- {{ui:warnings.weakRsa}}
- Uma extensão que aparece duas vezes ([RFC 5280, seção 4.2](https://www.rfc-editor.org/rfc/rfc5280.html#section-4.2)), uma
  extensão que escreve “critical: false”, extensões em um certificado v1 ou v2 e um nome cujas strings quebram o seu tipo
  também são avisados.

### Quantos certificados ele lê de uma vez? {#faq.limits}

Até {{facts.limits.MAX_CERTIFICATES}} certificados de uma entrada, na ordem dada, e até {{facts.limits.MAX_BLOCKS}} blocos
PEM de qualquer tipo; passando de qualquer um, uma nota diz que só os primeiros foram lidos. Um texto com mais de
{{facts.limits.MAX_INPUT_BYTES}} caracteres não é lido: {{ui:messages.textTooLarge max=MAX_INPUT_BYTES}} Um arquivo maior que
{{facts.limits.MAX_INPUT_BYTES}} bytes também não: {{ui:messages.fileTooLarge max=MAX_INPUT_BYTES}}

### Que padrões ele segue? {#faq.standards}

[RFC 5280](https://www.rfc-editor.org/rfc/rfc5280.html) (o certificado e as suas extensões; os avisos nomeiam as suas
seções), [RFC 7468](https://www.rfc-editor.org/rfc/rfc7468.html) (PEM), [RFC 4514](https://www.rfc-editor.org/rfc/rfc4514.html)
(o titular e o emissor como string), [RFC 7469](https://www.rfc-editor.org/rfc/rfc7469.html#section-2.4) (o pin SPKI),
[RFC 6962](https://www.rfc-editor.org/rfc/rfc6962.html) (carimbos de data e hora de certificado assinados e pré-certificados)
e [RFC 7633](https://www.rfc-editor.org/rfc/rfc7633.html) (a extensão TLS feature).

### Ele consegue decodificar uma CSR? {#faq.csr}

Ainda não. Ele decodifica certificados; diante de uma solicitação de certificado (CSR), mostra: {{ui:reasons.csr}}

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
