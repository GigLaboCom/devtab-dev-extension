---
title: Validador e gerador de JSON Schema
description: 'Valide JSON com um JSON Schema (draft 4 a 2020-12) na guia do navegador, veja cada violação no lugar, ou gere um esquema a partir de exemplos. Offline.'
draft: true
keywords: [validador de json schema, validar json schema, gerador de json schema, gerar json schema, json schema 2020-12, esquema openapi]
params:
  keyphrases: [validador de json schema, gerador de json schema]
---

# Validador e gerador de JSON Schema

{{facts.summary}}

{{media.demo}}

O JSON Schema confere um documento JSON com um esquema e lista cada violação: onde está no documento, o que há de errado e
qual palavra-chave do esquema diz isso. Também faz o inverso: escreve um esquema a partir de um ou mais documentos de
exemplo. Roda na guia do navegador e funciona offline, e nunca busca nada: os esquemas para os quais um `$ref` aponta são
colados na página.

Os números são comparados com exatidão: 0,3 é múltiplo de 0,1, e um número de 20 dígitos não é arredondado. Quando uma
chave se repete no documento, cada valor é conferido.

## Como funciona {#how}

Em {{ui:options.validate}}, cole o esquema em {{ui:panes.schema}} e o documento em {{ui:panes.document}}. Não há botão para
apertar: a conferência roda um instante depois que você para de digitar. A linha abaixo do esquema nomeia o seu draft, lido
de `$schema`, ou de {{ui:options.draftWithoutSchema}} quando o esquema não tem um.

O esquema é conferido primeiro com o seu metaesquema. Se tiver erros, eles são listados em {{ui:panes.problems}}, e o
documento é conferido quando o esquema for válido.

Do contrário, a ferramenta diz {{ui:messages.valid}} ou lista as {{ui:panes.violations}}. Cada linha traz o lugar no
documento (um JSON Pointer com a sua linha e coluna), uma frase sobre o que corrigir e o lugar da palavra-chave no
esquema. Um `anyOf` ou `oneOf` que falhou mostra abaixo dele a causa em cada ramo. Clique no lugar para levar o cursor até
lá. {{ui:panes.copyViolations}} copia todas como texto, uma por linha.

Um `$ref` para outro arquivo nunca é buscado: a ferramenta o nomeia. {{ui:options.addReferenced}} abre um campo para esse
esquema; ele é encontrado pelo seu `$id`.

{{ui:options.generateSchema}} recebe um ou mais valores JSON em {{ui:panes.samples}}, um após o outro (JSON Lines
funciona). O esquema recebe os tipos que viu; uma propriedade é obrigatória quando todos os exemplos a têm.
{{ui:options.validateWithIt}} leva o esquema para {{ui:options.validate}}.

O trabalho roda em um worker em segundo plano, então a página continua respondendo. Uma conferência que leva mais de
{{facts.limits.TIMEOUT_MS}} ms é interrompida; um botão ao lado da mensagem a executa mais uma vez com um limite maior.

## Passo a passo {#steps}

### Descobrir o que quebra um documento {#tour.main}

1. Cole um esquema. A linha abaixo nomeia o draft. {#step.main.schema}
2. Cole o documento: cada violação mostra onde está e o que corrigir. {#step.main.document}
3. Clique no lugar para levar o cursor até lá. {#step.main.place}
4. Corrija o valor: o documento é válido. {#step.main.fix}

### Gerar um esquema a partir de exemplos {#tour.generate}

{{media.shot.generated}}

1. Escolha {{ui:options.generateSchema}}. {#step.generate.task}
2. Cole exemplos: o esquema traz os tipos deles; o que todos têm é obrigatório. {#step.generate.samples}
3. {{ui:options.validateWithIt}} leva o esquema para {{ui:options.validate}}. {#step.generate.validate}

## Configurações {#settings}

{{facts.settings}}

- {{ui:options.validate}} confere um documento com um esquema; {{ui:options.generateSchema}} escreve um esquema a partir de
  exemplos. {#setting.task}
- O draft para um esquema sem `$schema`. Um esquema que nomeia o seu draft é lido por esse draft. {#setting.draft}
- Confere o `format` (datas, endereços de e-mail, nomes de host, endereços IP, URIs, UUIDs e o resto) em vez de tratá-lo
  como uma nota, em todos os drafts. {#setting.formats}
- O draft para o qual o esquema gerado é escrito: o seu `$schema` e as palavras-chave que ele pode usar.
  {#setting.inferDraft}
- Uma posição que só tem strings, com até {{facts.limits.MAX_ENUM}} valores diferentes, recebe um `enum` (um valor único
  recebe um `const`). {#setting.enums}
- Uma posição de strings que compartilham um formato recebe esse `format`. {#setting.inferFormats}
- Acrescenta `"additionalProperties": false` a todo objeto. {#setting.closed}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## Da nova guia {#new-tab}

{{facts.newTab}}

## Perguntas e respostas {#faq}

### Por que meu documento é válido se um valor quebra o seu `format`? {#faq.format}

Porque o `format` é uma nota até você pedir a conferência: o padrão diz que a validação de formato deve ficar desligada por
padrão ([JSON Schema 2020-12 Validation, seção 7.2.1](https://datatracker.ietf.org/doc/html/draft-bhutton-json-schema-validation-01#section-7.2.1)).
Ligue {{ui:options.checkFormats}}, e `date-time`, `date`, `time`, `duration`, `email`, `hostname`, `ipv4`, `ipv6`, `uri`,
`uuid`, `regex` e os outros formatos do padrão são conferidos, em todos os drafts. Um esquema cujo metaesquema nomeia o
vocabulário format-assertion tem os seus formatos conferidos mesmo com a chave desligada. Um formato que o padrão não
define nunca é conferido. Nomes de host internacionalizados são conferidos sem a regra Bidi da
[RFC 5893](https://www.rfc-editor.org/rfc/rfc5893.html).

### Por que ele diz que uma propriedade não é permitida? {#faq.additional}

Duas palavras-chave proíbem propriedades, e a violação nomeia a que o fez. `additionalProperties` vê só `properties` e
`patternProperties` do mesmo objeto de esquema
([JSON Schema 2020-12, seção 10.3.2.3](https://datatracker.ietf.org/doc/html/draft-bhutton-json-schema-01#section-10.3.2.3)):
uma propriedade declarada em um ramo de `allOf` ou em um esquema para o qual um `$ref` aponta é adicional para ele. A partir
do 2019-09, `unevaluatedProperties` vê toda propriedade que os subesquemas aplicados no lugar avaliaram, inclusive as de
`allOf` e `$ref` ([seção 11.3](https://datatracker.ietf.org/doc/html/draft-bhutton-json-schema-01#section-11.3)). Para
estender um esquema fechado com `allOf`, escreva `"unevaluatedProperties": false` uma vez no topo, em vez de
`"additionalProperties": false` em cada parte.

### O que significa uma violação de `oneOf` ou `anyOf`? {#faq.oneof}

`anyOf` exige que pelo menos um dos seus esquemas corresponda, `oneOf` exatamente um
([JSON Schema 2020-12, seção 10.2.1](https://datatracker.ietf.org/doc/html/draft-bhutton-json-schema-01#section-10.2.1)).
Quando um valor corresponde a mais de um esquema de um `oneOf`, a violação diz quantos e quais, contados a partir de 0
como no lugar da palavra-chave: os esquemas se sobrepõem, e talvez `anyOf` seja o que você queria. Quando não corresponde
a nenhum, as causas de cada ramo são listadas abaixo da violação. Se só um ramo tem o tipo do valor, as violações dele
aparecem no lugar, pois esse é o ramo que você queria.

### Por que um `$ref` não é resolvido? {#faq.ref}

A ferramenta nunca busca um esquema: um `$ref` para outro arquivo é um identificador, e o padrão diz que um validador não
deve presumir uma requisição de rede
([JSON Schema 2020-12, seção 8.2.3](https://datatracker.ietf.org/doc/html/draft-bhutton-json-schema-01#section-8.2.3)).
Uma referência assim é listada em {{ui:panes.problems}} com o `$id` que o esquema ausente deve ter. Pressione
{{ui:options.addReferenced}}: {{ui:messages.referencedHint}} Você pode acrescentar até {{facts.limits.MAX_REFERENCED}}. Um
esquema referenciado sem `$id` diz {{ui:notes.noId}} Um `$ref` dentro do esquema que não aponta para nada nele também é um
problema do esquema.

### Que drafts ele aceita, e como escolhe um? {#faq.drafts}

[2020-12](https://datatracker.ietf.org/doc/html/draft-bhutton-json-schema-01),
[2019-09](https://datatracker.ietf.org/doc/html/draft-handrews-json-schema-02),
[draft 7](https://datatracker.ietf.org/doc/html/draft-handrews-json-schema-01),
[draft 6](https://datatracker.ietf.org/doc/html/draft-wright-json-schema-01) e
[draft 4](https://datatracker.ietf.org/doc/html/draft-zyp-json-schema-04). O draft é lido do `$schema` do esquema, com
http ou https, com ou sem o `#` final; um esquema sem `$schema` é lido por {{ui:options.draftWithoutSchema}},
{{facts.defaults.draft}} por padrão. A linha abaixo do esquema diz qual é o draft e de onde veio. O esquema é conferido
primeiro com o metaesquema desse draft, e os seus erros são listados em {{ui:panes.problems}}. Todo teste obrigatório da
JSON-Schema-Test-Suite oficial passa nos cinco drafts.

### Por que `pattern` corresponde a um valor que não deveria? {#faq.pattern}

Um padrão não é ancorado: `[a-z]+` corresponde a `"abc1"`, porque uma parte dele corresponde. Escreva `^[a-z]+$` para
corresponder ao valor inteiro. Os padrões são expressões regulares JavaScript com a flag `u`
([JSON Schema 2020-12, seção 6.4](https://datatracker.ietf.org/doc/html/draft-bhutton-json-schema-01#section-6.4)). Um
padrão que não é uma expressão regular válida é um problema do esquema, com o motivo dado pelo navegador.

### Por que ele diz que a validação demora demais? {#faq.slow}

Uma conferência que roda mais de {{facts.limits.TIMEOUT_MS}} ms é interrompida, para que a página continue respondendo. A
causa comum é um `pattern` como `(a+)+`, que algumas strings fazem uma expressão regular tentar por muito tempo. O botão ao
lado da mensagem executa a conferência mais uma vez com um limite de {{facts.limits.LONG_TIMEOUT_MS}} ms. As conferências de
formato levam tempo proporcional à string.

### Que tamanho de esquema e de documento ele aceita? {#faq.limits}

Um esquema, e cada esquema referenciado, de até {{facts.limits.MAX_SCHEMA}} caracteres; um documento, ou exemplos, de até
{{facts.limits.MAX_DOCUMENT}}. A página mostra as primeiras {{facts.limits.MAX_ROWS}} violações, e
{{ui:panes.copyViolations}} copia até {{facts.limits.MAX_VIOLATIONS}}; depois disso a lista para e avisa, e a decisão sobre
o documento ser válido continua sendo tomada.

### Meu esquema e meu documento são enviados a algum lugar? {#faq.sent}

Não. A conferência roda em um worker em segundo plano da guia do navegador, o código dela não faz nenhuma requisição de
rede, e um `$ref` nunca é buscado, então funciona offline também. Com o Pro, o histórico guarda neste navegador o esquema,
o documento, os esquemas referenciados e os exemplos, em texto aberto: uma senha mestra não os criptografa.

### Como ele gera um esquema a partir de JSON? {#faq.generate}

{{ui:options.generateSchema}} lê um ou mais valores JSON em {{ui:panes.samples}}. Cada posição recebe os tipos que os seus
valores têm: `integer` quando todo número é inteiro. Os objetos são mesclados, e uma propriedade é obrigatória quando todo
objeto naquele lugar a tem. `enum`, `format` e `"additionalProperties": false` só são acrescentados quando você liga
{{ui:options.enums}}, {{ui:options.formats}} ou {{ui:options.noAdditional}}; uma posição com mais de
{{facts.limits.MAX_ENUM}} strings diferentes não recebe `enum`. Todo exemplo é válido para o esquema feito a partir dele, e
{{ui:options.validateWithIt}} permite conferir mais documentos com ele.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
