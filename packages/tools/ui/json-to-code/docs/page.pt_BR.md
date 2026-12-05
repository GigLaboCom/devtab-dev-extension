---
title: JSON para tipos TypeScript, Go, Rust e Python
description: 'Gere interfaces TypeScript, structs Go, structs Rust (serde) ou TypedDicts Python a partir de um exemplo de JSON. O exemplo nunca sai do seu computador.'
draft: true
keywords:
  [json para typescript, json para go, json para rust, json para python, json para interface, json para struct, typeddict, gerar tipos a partir de json]
params:
  keyphrases: [json para typescript, json para struct go]
---

# JSON para tipos TypeScript, Go, Rust e Python

{{facts.summary}}

{{media.demo}}

O JSON to Code lê um exemplo de JSON, como a resposta de uma API ou um registro de log, e escreve as declarações de tipo
que o descrevem: interfaces TypeScript, structs Go com tags `json`, structs Rust para `serde` ou um `TypedDict` Python.
Ele roda na guia do navegador e funciona offline: o exemplo nunca é enviado a lugar nenhum.

Os tipos vêm só do exemplo. Um inteiro continua inteiro e uma fração vira float, então um id de 20 dígitos é um inteiro
de 64 bits sem sinal em Go e Rust, não um número arredondado. Strings continuam strings, mesmo quando parecem datas.

## Como funciona {#how}

Cole ou digite o JSON em {{ui:panes.sample}}. As declarações aparecem em {{ui:panes.result}} na hora. Cada objeto
aninhado vira um tipo próprio, com o nome da sua chave; o de cima recebe o nome de {{ui:options.rootType}}. Escolha a
linguagem em {{ui:options.language}}; {{ui:options.declaration}} e {{ui:options.export}} valem só para TypeScript e
mantêm seus valores enquanto outra linguagem está escolhida.

Vários valores JSON em sequência, como em JSON Lines, são exemplos de um mesmo tipo. Uma chave que falta em alguns deles
vira opcional, e um valor que é `null` em alguns faz o tipo aceitar `null`; uma nota abaixo do resultado diz quantos
exemplos foram combinados. Comentários e vírgulas finais são aceitos, como num arquivo de configuração. Quando o exemplo
não é um JSON válido, a linha abaixo dele informa a linha e a coluna do erro; clique nela para levar o cursor até lá.

Um exemplo de até {{facts.limits.LIVE_INPUT}} caracteres é lido a cada alteração. Um maior espera por
{{ui:options.generate}} (Ctrl+Enter) e é lido em um worker em segundo plano, então a página continua respondendo. A
ferramenta aceita até {{facts.limits.MAX_INPUT}} caracteres.

## Passo a passo {#steps}

### De um exemplo a structs Go {#tour.main}

1. Cole o JSON: os tipos TypeScript aparecem na hora. {#step.main.paste}
2. {{ui:options.rootType}} dá nome ao tipo de cima. {#step.main.root}
3. Escolha Go para structs com tags json. {#step.main.go}
4. {{kit:copy.copy}} leva o resultado. {#step.main.copy}

### Vários exemplos {#tour.merge}

{{media.shot.merged}}

1. Cole dois exemplos: a chave que falta em um deles vira opcional. {#step.merge.samples}
2. Desative {{ui:options.export}} para tirar a palavra export. {#step.merge.export}

## Configurações {#settings}

{{facts.settings}}

- A linguagem do resultado: interfaces TypeScript, structs Go com tags `json`, structs Rust com atributos `serde` ou
  classes Python `TypedDict`. {#setting.language}
- Só TypeScript: escrever cada objeto como uma `interface` ou como um alias `type`. {#setting.declaration}
- Só TypeScript: colocar `export` antes de cada declaração. {#setting.exportTypes}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## Perguntas e respostas {#faq}

### Como ele escolhe o tipo de um número? {#faq.numbers}

Pelo número como está escrito, não pelo seu valor em JavaScript. Um número inteiro é um inteiro de 64 bits: `int64` em
Go, `i64` em Rust, `int` em Python. Um inteiro acima do intervalo de 64 bits com sinal que cabe em um sem sinal, como
`12345678901234567890`, é `uint64` em Go e `u64` em Rust. Um número com fração ou expoente, `1.0` e `2e3` entre eles, é
um float: `float64`, `f64`, `float`; o mesmo vale para um inteiro grande demais para os dois. Quando uma chave tem vários
tipos nos exemplos, vence o mais amplo. O TypeScript tem um só tipo para todos eles, `number`.

### Por que um campo é opcional, ou por que aceita null? {#faq.optional}

Vários exemplos, como valores JSON em sequência ou os objetos de um mesmo array, são combinados em um só tipo. Uma chave
que falta em alguns deles vira opcional: `?` em TypeScript, `omitempty` na tag Go, `Option` com `skip_serializing_if` em
Rust, `NotRequired` em Python. Um valor que é `null` em alguns faz o tipo aceitar `null`: `| null` em TypeScript, um
ponteiro em Go, `Option` em Rust, `| None` em Python. Os dois casos ficam separados, porque uma chave ausente e uma chave
com valor `null` são JSONs diferentes. Uma nota abaixo do resultado diz quantos exemplos foram combinados.

### Que tipo recebe um array vazio, um objeto vazio ou um array misto? {#faq.empty}

Um array vazio não diz nada sobre seus itens: é `unknown[]` em TypeScript, `[]any` em Go, `Vec<serde_json::Value>` em
Rust e `list[Any]` em Python. Um objeto vazio é um mapa: `Record<string, unknown>`, `map[string]any`,
`serde_json::Map<String, serde_json::Value>`, `dict[str, Any]`. Valores de vários tipos no mesmo lugar formam uma união
em TypeScript e Python, como `(string | number | boolean | null)[]`, e um valor qualquer em Go e Rust (`any`,
`serde_json::Value`). Quando outro exemplo tem itens ou chaves no mesmo lugar, o vazio não decide nada, então
acrescentar um exemplo mais completo dá um tipo de verdade.

### Por que uma data é uma string? {#faq.dates}

O JSON não tem tipo de data: seus valores são objetos, arrays, números, strings, `true`, `false` e `null`
([RFC 8259, seção 3](https://www.rfc-editor.org/rfc/rfc8259.html#section-3)). Uma data é uma string, e a ferramenta a
mantém como string, mesmo quando parece `2026-11-19T10:00:00Z`. Ela não adivinha pelo aspecto de uma string, então ids,
UUIDs e valores de enum também são strings.

### Qual é a diferença entre interface e type? {#faq.declaration}

Em TypeScript, {{ui:options.declaration}} escreve cada objeto como `interface Root { … }` ou como o alias
`type Root = { … };`. Os campos são os mesmos nos dois. Uma raiz que não é um objeto com chaves, como um array, é sempre
um alias `type`. {{ui:options.export}} coloca `export` antes de cada declaração.

### Como os tipos são nomeados? {#faq.names}

O tipo de cima recebe o nome de {{ui:options.rootType}}, em PascalCase, e é `Root` quando o campo está vazio. Cada
objeto aninhado é um tipo com o nome da sua chave: `owner` dá `Owner`. O item de um array usa o singular da chave do
array, então `categories` dá `Category` e `addresses` dá `Address`, ou `Item` acrescentado onde não há um singular
simples: `data` dá `DataItem`. Dois objetos com o mesmo nome e a mesma estrutura compartilham um tipo; dois diferentes
são numerados, `User` e `User2`. O Go escreve suas siglas em maiúsculas, como `ID` e `URL`.

### O que acontece com chaves que não são nomes válidos na linguagem? {#faq.keys}

A chave do JSON é sempre mantida exatamente. O TypeScript coloca essa chave entre aspas: `"first-name": string`. O Go
faz o nome do campo com as palavras, `FirstName`, e mantém a chave na tag `json`. O Rust faz um campo em snake case,
`first_name`, com `#[serde(rename = "first-name")]`, e escreve uma palavra-chave como identificador bruto, como
`r#type`. O Python passa para a forma funcional do `TypedDict`, que aceita qualquer string como chave.

### O que significam as mensagens abaixo do exemplo? {#faq.messages}

- Uma linha e uma coluna com uma mensagem: o exemplo não é um JSON válido ali; clique nela para levar o cursor até o
  lugar. As mensagens são as de {{tool:json}}, por exemplo {{logic:unexpected end of input}} quando um objeto ou um array
  não é fechado. Comentários e vírgulas finais não são erros aqui.
- Uma chave duplicada: uma chave se repete em um objeto. O tipo segue o último valor, como faz o `JSON.parse`.
- {{ui:messages.large}} O exemplo tem mais de {{facts.limits.LIVE_INPUT}} caracteres, então é lido quando você pede.
- {{ui:messages.tooLarge max=MAX_INPUT}}

### Que tamanho de exemplo ele aceita? {#faq.limits}

Até {{facts.limits.MAX_INPUT}} caracteres. Até {{facts.limits.LIVE_INPUT}} caracteres são lidos a cada alteração; um
exemplo maior espera por {{ui:options.generate}} e é lido em um worker em segundo plano, então a página continua
respondendo.

### Meu JSON é enviado a algum lugar? {#faq.sent}

Não. Os tipos são escritos na guia do navegador, o código da ferramenta não faz nenhuma requisição de rede e ela
funciona offline. Com o Pro, o histórico guarda os exemplos neste navegador, em texto claro: a senha mestra não os
criptografa.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
