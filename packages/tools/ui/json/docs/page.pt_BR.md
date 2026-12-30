---
title: Formatador e validador de JSON
description: 'Formate, valide e minifique JSON na guia do navegador. Números e ordem das chaves ficam como escritos, erros nomeiam a linha, e nada sai do computador.'
keywords: [formatador de json, validador de json, embelezador de json, minificar json, ordenar chaves json, jsonc]
params:
  keyphrases: [formatador de json, validador de json]
---

# Formatador e validador de JSON

{{facts.summary}}

{{media.demo}}

A ferramenta JSON formata, confere e minifica JSON enquanto você cola. Roda na guia do navegador e funciona offline: o
texto nunca é enviado a lugar nenhum.

Ela muda o layout e nada mais. Os números ficam como escritos, então um id de 20 dígitos não é arredondado. As chaves mantêm
a ordem, a menos que você peça para ordená-las, e uma chave que se repete é mantida e apontada.

## Como funciona {#how}

Cole ou digite JSON em {{ui:panes.input}}, ou abra um arquivo com {{ui:options.openFile}}. O resultado aparece em
{{ui:panes.result}} na hora. Abaixo da entrada, a ferramenta diz {{ui:messages.valid}} ou nomeia a linha e a coluna do
primeiro erro; clique no erro para levar o cursor até lá.

Uma entrada de até {{facts.limits.LIVE_INPUT}} caracteres é conferida a cada alteração. Uma maior espera por
{{ui:options.run}} e é processada em um worker em segundo plano, para que a página continue respondendo. A ferramenta aceita
até {{facts.limits.MAX_INPUT}} caracteres.

## Passo a passo {#steps}

### Formatar, ordenar e minificar {#tour.main}

1. Cole JSON: ele é formatado na hora, e vem {{ui:messages.valid}}. {#step.main.paste}
2. Ligue {{ui:options.sortKeys}}: chaves em ordem alfabética, arrays intactos. {#step.main.sort}
3. Escolha {{ui:options.minify}} para uma linha sem espaços. {#step.main.minify}
4. {{kit:copy.copy}} copia o resultado. {#step.main.copy}

### JSON com comentários {#tour.comments}

{{media.shot.comment-refused}}

1. Comentário não é JSON: a ferramenta nomeia a linha e a coluna. {#step.comments.refused}
2. Com {{ui:options.allowComments}}, sai JSON estrito, sem comentário nem vírgula final.
   {#step.comments.allowed}

## Configurações {#settings}

{{facts.settings}}

- {{ui:options.format}} escreve o JSON com recuo. {{ui:options.minify}} remove todo espaço e quebra de linha que a sintaxe
  não exige. {#setting.mode}
- Quanto cada nível é recuado no modo {{ui:options.format}}. {#setting.indent}
- Põe as chaves de todo objeto em ordem alfabética, em todos os níveis. Os arrays mantêm a ordem. Útil antes de comparar dois
  documentos. {#setting.sortKeys}
- Aceita JSON com comentários e vírgulas finais, como um tsconfig.json. O resultado é JSON estrito: os comentários e as
  vírgulas finais são removidos, e uma nota diz quantos. {#setting.allowComments}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## Da nova guia {#new-tab}

{{facts.newTab}}

## Use como extensão do Chrome {#extension}

O DevTab.Dev é uma extensão para Chrome, Edge e Firefox, e este formatador de JSON é uma de suas ferramentas. Instalada pela Chrome Web Store, pelo Microsoft Edge Add-ons ou pelo Firefox Add-ons, ela abre em uma guia do navegador sem este site, funciona offline e mantém o JSON no seu computador.

## Perguntas e respostas {#faq}

### Por que o meu JSON é inválido? {#faq.invalid}

A ferramenta nomeia a linha e a coluna do primeiro erro e diz o que há de errado; clique no erro para levar o cursor até
lá. As causas comuns, nas palavras da ferramenta:

- {{logic:trailing comma}}: uma vírgula depois do último item de um objeto ou de um array. O JSON não tem nenhuma
  ([RFC 8259, seções 4 e 5](https://www.rfc-editor.org/rfc/rfc8259.html#section-4)).
- {{logic:strings must be in double quotes}} ou {{logic:property names must be in double quotes}}: aspas simples são
  JavaScript, e não JSON ([RFC 8259, seção 7](https://www.rfc-editor.org/rfc/rfc8259.html#section-7)).
- {{logic:expected a property name in double quotes}}: uma chave sem aspas.
- {{ui:messages.commentsNotAllowed}}: um comentário.

### O que significam as outras mensagens de erro? {#faq.messages}

- {{logic:unexpected end of input}}: o texto termina antes de um objeto, um array ou uma string ser fechado.
- {{logic:unexpected text after the JSON value: several values, one per line, are JSON Lines, which this tool does not read}}:
  a ferramenta lê um valor JSON.
- {{logic:leading zeros are not allowed}}: um número como `01`
  ([RFC 8259, seção 6](https://www.rfc-editor.org/rfc/rfc8259.html#section-6)).
- {{logic:empty input}}: não há nada, ou só espaços e quebras de linha.
- Um caractere que você não vê, como um espaço não separável copiado de uma página web, é nomeado pelo seu ponto de código e
  por {{logic:(an invisible character)}}.
- {{ui:messages.notUtf8}}: um arquivo deve ser UTF-8 ([RFC 8259, seção 8.1](https://www.rfc-editor.org/rfc/rfc8259.html#section-8.1)).

### O JSON pode ter comentários? {#faq.comments}

Não o JSON estrito: a [RFC 8259](https://www.rfc-editor.org/rfc/rfc8259.html) não tem comentários, e a ferramenta diz
{{ui:messages.commentsNotAllowed}}. Arquivos como tsconfig.json são JSON com comentários e vírgulas finais. Com
{{ui:options.allowComments}} ligado, a ferramenta diz {{ui:messages.validWithComments}}, e o resultado é JSON estrito sem os
comentários e sem as vírgulas finais; uma nota diz quantos foram removidos.

### Ele muda os meus números ou a ordem das chaves? {#faq.numbers}

Não. Os números são copiados como escritos, então `12345678901234567890` não é arredondado e `1.0` continua `1.0`. Quando um
número não pode ser guardado com exatidão por um double, uma nota diz que o `JSON.parse` do JavaScript o mudaria
([RFC 8259, seção 6](https://www.rfc-editor.org/rfc/rfc8259.html#section-6)). As chaves mantêm a ordem, a menos que
{{ui:options.sortKeys}} esteja ligado. Uma chave que se repete é mantida e apontada: os parsers discordam sobre qual delas
vale ([RFC 8259, seção 4](https://www.rfc-editor.org/rfc/rfc8259.html#section-4)).

### Qual é a diferença entre {{ui:options.format}} e {{ui:options.minify}}? {#faq.modes}

{{ui:options.format}} escreve o JSON com recuo: {{facts.defaults.indent}} por padrão, ou {{ui:indents.spaces4}} ou
{{ui:indents.tab}} em {{ui:options.indent}}. {{ui:options.minify}} remove todo espaço e quebra de linha que a sintaxe não
exige e dá uma linha. Os dois conferem o JSON do mesmo jeito e copiam números, strings e os escapes delas como escritos.

### Que tamanho de JSON ele aceita? {#faq.limits}

Até {{facts.limits.MAX_INPUT}} caracteres; acima disso a ferramenta diz {{ui:messages.tooLarge max=MAX_INPUT}} Um arquivo com
mais bytes que isso não é lido: {{ui:messages.fileTooLarge max=MAX_INPUT}} Até {{facts.limits.LIVE_INPUT}} caracteres são
conferidos a cada alteração. Uma entrada maior diz {{ui:messages.large}}, e é processada em um worker em segundo plano, para
que a página continue respondendo. Um aninhamento mais fundo que {{facts.limits.MAX_DEPTH}} níveis interrompe a
conferência.

### O JSON que eu colo é enviado a algum lugar? {#faq.sent}

Não. A ferramenta formata e confere na guia do navegador, e o código dela não faz nenhuma requisição de rede, então
funciona offline também. Com o Pro, o histórico guarda neste navegador o que você trabalha, e guarda o JSON em texto aberto:
uma senha mestra não o criptografa.

### Ele consegue validar JSON com um esquema? {#faq.schema}

Não, esta ferramenta confere só a sintaxe. {{tool:json-schema}} confere o JSON com um JSON Schema.

### Que padrão ele segue? {#faq.standard}

A [RFC 8259](https://www.rfc-editor.org/rfc/rfc8259.html), o padrão do JSON. As notas dela nomeiam as seções em que se
apoiam: uma marca de ordem de bytes no início é ignorada com {{ui:notes.bom}}

### Existe um formatador de JSON como extensão do Chrome? {#faq.extension}

Sim: o DevTab.Dev. Adicione-o ao Chrome pela Chrome Web Store, ao Edge pelo Microsoft Edge Add-ons ou ao Firefox pelo Firefox Add-ons, e o mesmo formatador de JSON abre na nova guia, offline, sem enviar nada para lugar nenhum.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
