---
title: Conversor de YAML para JSON e de JSON para YAML
description: 'Converta YAML em JSON e JSON em YAML na guia do navegador. Os erros nomeiam linha e coluna, as âncoras são expandidas, e nada que você cola sai do computador.'
draft: true
keywords: [yaml para json, json para yaml, conversor de yaml, validador de yaml, parser de yaml, converter yaml]
params:
  keyphrases: [yaml para json, json para yaml]
---

# Conversor de YAML para JSON e de JSON para YAML

{{facts.summary}}

{{media.demo}}

A ferramenta YAML and JSON converte YAML em JSON e JSON em YAML enquanto você digita. Ela lê YAML 1.2 ou 1.1, expande
âncoras e chaves de mesclagem, transforma vários documentos YAML em um array JSON e nomeia a linha e a coluna de um erro.

Roda na guia do navegador, em um worker em segundo plano, e funciona offline: o texto nunca é enviado a lugar nenhum. Os
números ficam como escritos, então um id de 20 dígitos não é arredondado, e as chaves mantêm a ordem.

## Como funciona {#how}

Escolha o sentido no topo, depois cole ou digite no painel da esquerda, ou abra um arquivo .yaml, .yml ou .json com
{{ui:options.openFile}}. O resultado aparece à direita, e a linha abaixo da entrada diz se o texto é válido. Um erro nomeia a
linha e a coluna; clique nele para levar o cursor até lá.

Uma entrada de até {{facts.limits.LIVE_INPUT}} caracteres é convertida enquanto você digita. Uma maior espera por
{{ui:options.run}} (Ctrl+Enter), e {{ui:options.cancel}} a interrompe. A ferramenta aceita até {{facts.limits.MAX_INPUT}}
caracteres.

O JSON não tem comentários, âncoras, tags nem estilos do YAML. Notas abaixo do resultado dizem o que não foi levado, que os
aliases foram expandidos, quantos documentos viraram um array e quais números um double do JavaScript não consegue guardar
com exatidão.

De JSON para YAML, uma string que um parser YAML 1.1 leria como outra coisa, como “yes” ou “on”, é escrita entre aspas, para
que parsers mais antigos a leiam de volta como a mesma string.

{{ui:options.swap}} põe o resultado na entrada e inverte o sentido. {{kit:copy.copy}} e {{ui:options.save}} levam o
resultado.

## Passo a passo {#steps}

### Converter, minificar, trocar {#tour.main}

1. Cole YAML: ele vira JSON enquanto você digita. {#step.main.paste}
2. Escolha {{ui:options.minified}} em {{ui:options.indent}} para JSON em uma linha. {#step.main.minify}
3. {{ui:options.swap}} transforma o resultado de volta em YAML. {#step.main.swap}

### Âncoras e chaves de mesclagem {#tour.anchors}

1. Cada alias é expandido e cada chave de mesclagem aplicada; as chaves do próprio serviço vencem. {#step.anchors.merge}

### Um erro {#tour.error}

{{media.shot.error}}

1. Uma chave fora de linha: a ferramenta nomeia a linha e a coluna. {#step.error.indent}

## Configurações {#settings}

{{facts.settings}}

- Em que sentido o texto é convertido. {{ui:options.swap}} o inverte e leva o resultado junto. {#setting.direction}
- Como o YAML é lido. O YAML 1.1 lê yes, no, on e off como booleanos e 010 como um número octal, como os parsers mais
  antigos. Uma diretiva %YAML no documento vence esta configuração. {#setting.version}
- O recuo do JSON em espaços, uma tabulação, ou {{ui:options.minified}}: uma linha sem espaços. {#setting.jsonIndent}
- O recuo do YAML em espaços, de JSON para YAML. {#setting.yamlIndent}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## Da nova guia {#new-tab}

{{facts.newTab}}

## Perguntas e respostas {#faq}

### Por que o meu YAML é inválido? {#faq.invalid}

A ferramenta nomeia a linha e a coluna do primeiro erro, e quantos mais há; clique no erro para levar o cursor até lá. A
mensagem é a do próprio parser YAML, em inglês. As causas comuns:

- Uma tabulação usada no recuo: o YAML recua só com espaços
  ([YAML 1.2.2, seção 6.1](https://yaml.org/spec/1.2.2/#61-indentation-spaces)).
- Chaves de um mesmo mapeamento que não começam na mesma coluna.
- Um valor com `: ` dentro, como em `a: b: c`: ponha esse valor entre aspas.
- Uma aspa ou um `[` que nunca é fechado.
- A mesma chave duas vezes em um mapeamento: as chaves devem ser únicas
  ([YAML 1.2.2, seção 3.2.1.3](https://yaml.org/spec/1.2.2/#3213-node-comparison)).

### O que significam os erros da própria ferramenta? {#faq.errors}

Alguns YAMLs válidos não têm forma em JSON, e a ferramenta para em vez de mudar os dados:

- `.inf` e `.nan`: os números JSON são finitos ([RFC 8259, seção 6](https://www.rfc-editor.org/rfc/rfc8259.html#section-6)).
- {{ui:errors.complexKey}}
- Duas chaves que diferem no YAML mas são o mesmo texto no JSON, como `1` e `"1"`.
- Um alias sem uma âncora antes dele, ou um que aponta para dentro do nó que o contém: o JSON não tem ciclos.
- {{ui:errors.mergeNeedsMaps}}
- Um valor que não cabe na sua tag, como `!!int "abc"`.
- Aliases que se expandem em nós demais: a ferramenta os toma por uma bomba de aliases e para.

De JSON para YAML, o JSON é lido de forma estrita: {{logic:trailing comma}} ou {{logic:comments are not allowed in JSON}}
o interrompem, e uma chave que se repete é recusada, porque o YAML exige chaves únicas.

### Por que yes vira true, ou 010 vira 8? {#faq.booleans}

Depende de {{ui:options.version}}. O YAML 1.2, o padrão, lê como booleanos só `true` e `false` ([YAML 1.2.2, seção 10.3.2](https://yaml.org/spec/1.2.2/#1032-tag-resolution)):
`yes`, `no`, `on`, `off` e `y` continuam strings, `010` é o número 10 e `0o10` é 8. O YAML 1.1, que muitos parsers mais
antigos seguem, lê `yes`, `no`, `on`, `off` e `y` como booleanos ([booleanos do YAML 1.1](https://yaml.org/type/bool.html)),
então o código de país `NO` vira `false`; nele `010` é o número octal 8, `0b101` é 5 e `1:20` é 80. Uma diretiva `%YAML` no
documento vence a configuração. As chaves ficam como escritas nas duas versões, e um valor entre aspas é sempre uma string.
De JSON para YAML, uma string como `"yes"`, `"on"`, `"010"` ou `"2024-01-15"` é escrita entre aspas, para que parsers YAML
1.1 e 1.2 a leiam de volta como a mesma string.

### Ele muda os meus números, datas ou a ordem das chaves? {#faq.numbers}

Não. Os números são copiados como escritos: `12345678901234567890` não é arredondado, `1.50` continua `1.50` e `1e400`
continua como está. Quando um número não pode ser guardado com exatidão por um double, uma nota diz que o `JSON.parse` do
JavaScript o mudaria. Um número escrito em uma forma que o JSON não tem é reescrito dígito por dígito: `0x1F` vira `31` e
`.5` vira `0.5`. As chaves mantêm a ordem, também as que parecem números. Datas como `2024-01-15` continuam strings nas duas
versões do YAML.

### Como strings de várias linhas são convertidas? {#faq.multiline}

Como dizem os estilos de bloco do YAML ([YAML 1.2.2, seção 8.1](https://yaml.org/spec/1.2.2/#81-block-scalar-styles)): `|`
mantém cada quebra de linha, então a string JSON tem `\n` entre as linhas; `>` dobra as linhas em uma só, unidas por
espaços; `|-` descarta a quebra de linha no fim. De JSON para YAML, uma string de várias linhas é escrita como um bloco
`|`, e uma linha longa nunca é quebrada.

### Como âncoras, aliases e chaves de mesclagem são convertidos? {#faq.anchors}

O JSON não tem referências, então cada alias `*name` vira uma cópia do nó que a sua âncora `&name` marca
([YAML 1.2.2, seção 3.2.2.2](https://yaml.org/spec/1.2.2/#3222-anchors-and-aliases)), e cada chave de mesclagem `<<`
([chave de mesclagem](https://yaml.org/type/merge.html)) é aplicada nas duas versões do YAML: as chaves do próprio
mapeamento vencem as mescladas, e em `<<: [*a, *b]` o mapeamento anterior vence. Uma nota diz
{{ui:notes.aliasesExpanded}}

### O que se perde quando o YAML vira JSON? {#faq.lost}

{{ui:notes.lostInJson}} Uma tag do próprio YAML, como `!!str` ou `!!int`, é aplicada. Uma tag personalizada, como `!Ref` ou
`!Sub` em um template do CloudFormation, é descartada e o seu valor mantido como YAML simples; uma nota nomeia a primeira,
com a linha e a coluna. `!!binary` continua sendo o seu texto em Base64. Vários documentos separados por `---` viram um
array JSON com um item por documento, e um documento vazio é `null`. Um texto só com comentários dá
{{ui:messages.noDocument}}

### O JSON é um YAML válido? {#faq.json}

Sim para o YAML 1.2, que foi feito um superconjunto estrito do JSON
([YAML 1.2.2, seção 1.2](https://yaml.org/spec/1.2.2/#12-yaml-history)): um JSON colado como YAML e convertido em JSON sai
como está. No outro sentido, o YAML escrito a partir de um JSON é lido de volta como os mesmos dados por parsers YAML 1.2 e
YAML 1.1.

### Que tamanho de arquivo ele converte? {#faq.limits}

Até {{facts.limits.MAX_INPUT}} caracteres, ou um arquivo com tantos bytes; acima disso a ferramenta diz
{{ui:messages.tooLarge max=MAX_INPUT}} Um arquivo maior: {{ui:messages.fileTooLarge max=MAX_INPUT}} Até
{{facts.limits.LIVE_INPUT}} caracteres são convertidos enquanto você digita. Uma entrada maior diz {{ui:messages.large}} e
{{ui:options.cancel}} interrompe uma conversão em andamento. Um aninhamento mais fundo que {{facts.limits.MAX_DEPTH}} níveis
a interrompe. Um resultado grande demais para mostrar é resumido pelo tamanho e pelas linhas; {{kit:copy.copy}} e
{{ui:options.save}} ainda levam tudo.

### O YAML que eu colo é enviado a algum lugar? {#faq.sent}

Não. A conversão roda em um worker em segundo plano na guia do navegador, o código dela não faz nenhuma requisição de rede, e
ela funciona offline. Um arquivo que você abre é lido na guia e deve ser UTF-8: {{ui:messages.notUtf8}} Com o Pro, o
histórico guarda neste navegador o que você converte, em texto aberto: uma senha mestra não o criptografa, então segredos em
um arquivo de configuração são guardados como escritos.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
