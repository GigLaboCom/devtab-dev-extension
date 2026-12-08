---
title: Converter maiúsculas em minúsculas
description: 'Converter maiúsculas em minúsculas e vice-versa, ou nomes e textos para camelCase, PascalCase, snake_case, kebab-case e Title Case, linha por linha.'
draft: true
keywords: [converter maiúsculas em minúsculas, conversor de caixa, conversor camelcase, conversor snake case, kebab case, pascal case, title case, converter maiúsculas e minúsculas]
params:
  keyphrases: [conversor de caixa, camelcase para snake_case]
---

# Converter maiúsculas em minúsculas, camelCase e snake_case

{{facts.summary}}

{{media.demo}}

{{facts.title}} mostra um nome ou um texto em treze formas de uma vez, de camelCase a UPPER CASE, cada uma com o seu
próprio botão {{kit:copy.copy}}. Não há nada a escolher: cole e copie a forma de que você precisa.

Ele funciona na guia do navegador, offline: o texto nunca é enviado a lugar nenhum.

## Como funciona {#how}

Digite ou cole em {{ui:panes.text}}. Cada linha é convertida por conta própria, então uma lista de nomes continua sendo
uma lista. Um nome é cortado em palavras nos espaços, na pontuação, em `_ - . /` e onde a caixa muda; letras maiúsculas
seguidas formam uma só palavra, então `XMLHttpRequest` é `XML`, `Http` e `Request`, e um dígito fica com a palavra que
vem antes.

As formas construídas a partir de palavras descartam a pontuação entre elas. lower case e UPPER CASE só mudam as letras
e mantêm todo o resto como está. Uma linha sem palavras resulta em uma forma vazia, e o seu {{kit:copy.copy}} fica
desativado.

Textos de até {{facts.limits.LIVE_INPUT}} caracteres são convertidos enquanto você digita; um maior, logo depois que
você para. A ferramenta aceita até {{facts.limits.MAX_INPUT}} caracteres.

## Passo a passo {#steps}

### Converter um nome {#tour.main}

1. Cole um nome: todas as formas são mostradas de uma vez, uma sob a outra. {#step.main.paste}
2. Title Case mantém uma palavra já em maiúsculas: `XML Http Request`. {#step.main.title}
3. Cada forma tem o seu próprio botão {{kit:copy.copy}}. {#step.main.copy}

### Converter uma lista {#tour.lines}

{{media.shot.lines}}

1. Cole vários nomes, um por linha: cada linha é convertida por conta própria. {#step.lines.paste}
2. {{kit:copy.copy}} leva todas as linhas da forma. {#step.lines.copy}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## Perguntas e respostas {#faq}

### Qual é a diferença entre camelCase, PascalCase, snake_case e kebab-case? {#faq.cases}

Elas juntam as mesmas palavras de maneiras diferentes. Para `user id`:

- {{logic:camelCase}}: a primeira palavra em minúsculas, as outras com inicial maiúscula, nada entre elas: `userId`.
- {{logic:PascalCase}}: toda palavra com inicial maiúscula: `UserId`.
- {{logic:snake_case}} e {{logic:CONSTANT_CASE}}: palavras unidas por `_`, em minúsculas ou em maiúsculas: `user_id`,
  `USER_ID`.
- {{logic:kebab-case}}, {{logic:UPPER-KEBAB-CASE}} e {{logic:Train-Case}}: palavras unidas por `-`: `user-id`,
  `USER-ID`, `User-Id`.
- {{logic:dot.case}} e {{logic:path/case}}: palavras unidas por `.` ou `/`: `user.id`, `user/id`.
- {{logic:Title Case}} e {{logic:Sentence case}}: palavras com espaços, para texto: `User Id`, `User id`.
- {{logic:lower case}} e {{logic:UPPER CASE}}: a linha inteira com apenas as letras alteradas.

A ferramenta mostra todas de uma vez.

### Como ela divide um nome em palavras? {#faq.words}

Nos espaços, na pontuação, em `_ - . /` e onde a caixa muda: `firstName` é `first` e `Name`. Maiúsculas seguidas formam
uma só palavra, e a última delas começa a palavra seguinte quando uma letra minúscula vem depois: `XMLHttpRequest` é
`XML`, `Http` e `Request`. Um dígito fica com as letras que vêm antes: `base64Encode` é `base64` e `Encode`, e `v2Api` é
`v2` e `Api`. Separadores no início ou no fim, ou vários seguidos, não geram palavras vazias, então `_private` resulta
em `private`.

### O que acontece com siglas como ID ou HTTP? {#faq.acronyms}

Nas formas para código, uma sigla vira uma palavra como as outras: `getID` resulta em `getId` em {{logic:camelCase}} e em
`get_id` em {{logic:snake_case}}; `HTTPServer` resulta em `httpServer` e `HttpServer`. {{logic:Title Case}} e
{{logic:Sentence case}} mantêm a sigla em maiúsculas: `Get ID`, `HTTP server`. Uma linha escrita toda em maiúsculas não
é mantida assim: `USE HTTP` resulta em `Use Http` em {{logic:Title Case}}.

### Que palavras o Title Case mantém em minúsculas? {#faq.title}

Dentro de uma linha, os artigos `a`, `an` e `the`; as conjunções `and`, `but`, `or`, `nor`, `for`, `so` e `yet`; e as
preposições curtas `as`, `at`, `by`, `in`, `of`, `off`, `on`, `per`, `to`, `up`, `via` e `vs`. A primeira e a última
palavra sempre recebem inicial maiúscula: `of mice and men` resulta em `Of Mice and Men`. {{logic:Sentence case}} dá
inicial maiúscula apenas à primeira palavra e não acrescenta ponto final. As palavras da lista são as do inglês: o
Title Case da ferramenta segue as regras dessa língua.

### Posso converter camelCase de volta para snake_case? {#faq.back}

Sim: cole o nome em camelCase, e {{logic:snake_case}} está entre as formas. Alguns nomes não voltam exatamente, porque
juntar palavras sem nada entre elas perde o ponto em que se encontravam: `a b c` em {{logic:camelCase}} é `aBC`, que é
lido de volta como `a` e `BC`, e `version 2` é `version2`, uma só palavra.

### Ela converte uma lista de nomes de uma vez? {#faq.lines}

Sim. Cada linha é convertida por conta própria, e as quebras de linha ficam onde estavam, então uma lista continua sendo
uma lista. As linhas vazias também ficam; nas formas construídas a partir de palavras, os espaços no início de uma linha
somem. {{kit:copy.copy}} leva todas as linhas da forma.

### O que acontece com apóstrofos, pontuação e emoji? {#faq.punctuation}

As formas construídas a partir de palavras mantêm apenas as palavras. Um apóstrofo dentro de uma palavra permanece em
{{logic:Title Case}} e {{logic:Sentence case}} e some nas formas para código: `don't` resulta em `DONT` em
{{logic:CONSTANT_CASE}}. Um emoji ou outro sinal entre letras separa palavras: `foo😀bar` resulta em `fooBar`.
{{logic:lower case}} e {{logic:UPPER CASE}} mudam apenas as letras e mantêm todo o resto, emoji incluído.

### Funciona com letras que não são do inglês? {#faq.unicode}

Sim. Letras de qualquer escrita são caracteres de palavra, então `привет мир` resulta em `приветМир` em
{{logic:camelCase}}. As letras são alteradas pelos mapeamentos de caixa do Unicode, iguais em todas as línguas
([ECMA-262, String.prototype.toLowerCase](https://tc39.es/ecma262/#sec-string.prototype.tolowercase)): `istanbul`
resulta em `ISTANBUL`, não no turco `İSTANBUL`, e o grego `ΟΣ` resulta em `Ος` com o sigma final. Letras sem caixa,
como as do chinês, não são divididas pela caixa.

### O texto que eu colo é enviado a algum lugar? {#faq.sent}

Não. A ferramenta converte na guia do navegador, e o código dela não faz nenhuma requisição de rede, então funciona
offline também. Com o Pro, o histórico guarda o texto que você digitou ou colou e qual forma você copiou, neste
navegador; as formas convertidas nunca são guardadas, elas são calculadas de novo a partir do texto.

### Quanto texto ela aceita? {#faq.limits}

Até {{facts.limits.MAX_INPUT}} caracteres; acima disso a ferramenta diz {{ui:messages.tooLarge max=MAX_INPUT}} Até
{{facts.limits.LIVE_INPUT}} caracteres são convertidos enquanto você digita, um texto maior logo depois que você para.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
