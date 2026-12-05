---
title: 'Conversor de bases: binário, octal e hex'
description: 'Converta um número inteiro entre binário, octal, decimal, hex e qualquer base até 36, com complemento de dois e bytes. Exato em qualquer tamanho, offline.'
draft: true
keywords: [conversor de bases numéricas, conversor binário, hex para decimal, decimal para binário, calculadora de complemento de dois, conversor de base]
params:
  keyphrases: [conversor de bases numéricas, hex para decimal]
---

# Conversor de bases numéricas

{{facts.summary}}

{{media.demo}}

A ferramenta Number Bases mostra um número inteiro em binário, octal, decimal, hexadecimal e mais uma base à sua escolha,
até 36. Ela lê números negativos com um sinal de menos ou em complemento de dois, e mostra os bytes do número.

Os números são exatos em qualquer tamanho: um número de 30 dígitos não é arredondado. Tudo acontece na guia do navegador,
offline.

## Como funciona {#how}

Digite ou cole um número em qualquer campo: {{ui:fields.binary}}, {{ui:fields.octal}}, {{ui:fields.decimal}},
{{ui:fields.hexadecimal}} ou {{ui:fields.base}}. Esse campo guarda o seu texto como digitado; os outros quatro mostram o
número na sua base. A base do último campo é o número ao lado do nome dele, de {{facts.limits.MIN_RADIX}} a
{{facts.limits.MAX_RADIX}}.

Um prefixo como `0x`, `0o` ou `0b` é entendido no seu próprio campo. Espaços, `_` e `'` entre dígitos são ignorados, e
também as vírgulas entre milhares em {{ui:fields.decimal}}. Quando um caractere não pertence, a mensagem abaixo do campo
nomeia a coluna e diz por quê.

Abaixo dos campos, {{ui:details.label}} mostra o tamanho em bits e bytes e os bytes nas duas ordens. Com
{{ui:options.twos}} ele também mostra o número lido como {{ui:details.signed}} e como {{ui:details.unsigned}}. Cada campo e
cada linha tem o seu botão de copiar.

## Passo a passo {#steps}

### Converter um número, e um negativo em complemento de dois {#tour.main}

1. Cole um número hex: ele aparece em todas as bases. {#step.main.hex}
2. Escolha {{ui:options.twos}} para números negativos. {#step.main.twos}
3. Um número negativo vira o seu padrão de 32 bits. {#step.main.decimal}
4. Cada campo tem o seu botão de copiar. {#step.main.copy}

### Vírgulas e grupos de dígitos {#tour.grouping}

1. Vírgulas entre grupos de três dígitos são aceitas. {#step.grouping.commas}
2. {{ui:options.grouped}} divide o binário em grupos de quatro. {#step.grouping.group}

### O que não é um número inteiro {#tour.errors}

{{media.shot.fraction}}

1. Uma fração é recusada, e a mensagem nomeia a coluna. {#step.errors.fraction}
2. A notação exponencial também: só números inteiros são lidos. {#step.errors.exponent}

## Configurações {#settings}

{{facts.settings}}

- {{ui:options.sign}} lê e escreve `-255`. {{ui:options.twos}} escreve um número negativo como o padrão de bits que um
  computador guarda, e lê um padrão com o bit mais alto ligado como negativo. {#setting.negative}
- O número de bits no modo {{ui:options.twos}}: 8, 16, 32 ou 64. Um número que não cabe é recusado, e a mensagem dá o
  intervalo. {#setting.width}
- Escreve os dígitos acima de 9 como letras maiúsculas: `FF` em vez de `ff`. {#setting.uppercase}
- Divide os dígitos em grupos: quatro em binário e hex, três em octal, milhares com vírgulas em decimal. Copiar leva o
  número sem eles. {#setting.grouped}
- Escreve `0b`, `0o` e `0x` na frente dos números binários, octais e hex. {#setting.prefixes}
- A base do último campo, de {{facts.limits.MIN_RADIX}} a {{facts.limits.MAX_RADIX}}. {#setting.radix}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## Da nova guia {#new-tab}

{{facts.newTab}}

## Perguntas e respostas {#faq}

### Como ele escreve um número negativo em binário ou hex? {#faq.negative}

De dois jeitos, escolhidos em {{ui:options.negative}}. {{ui:options.sign}} escreve o menos em todas as bases: `-255` é
`-ff` em hex. {{ui:options.twos}} escreve o padrão de bits que um computador guarda na {{ui:options.width}} escolhida: `-1`
é `ff` em 8 bits e `ffffffff` em 32 bits, e {{ui:fields.binary}} e {{ui:fields.hexadecimal}} são preenchidos até a largura
inteira. {{ui:fields.decimal}} continua mostrando o número com sinal.

### Como leio FFFF como um número negativo? {#faq.signed}

Ligue {{ui:options.twos}}, escolha a {{ui:options.width}} em que o valor foi guardado e digite-o em
{{ui:fields.hexadecimal}}. Um padrão com o bit mais alto ligado é lido como negativo: `ffff` em 16 bits é `-1`. Em
{{ui:details.label}} a ferramenta mostra os mesmos bits lidos das duas formas, {{ui:details.signed}} e
{{ui:details.unsigned}}. Um número que não cabe na largura é recusado, e a mensagem dá o intervalo.

### Ele converte frações ou números como 1e3? {#faq.fractions}

Não. A ferramenta converte só números inteiros, e diz {{ui:errors.fraction}} para `1.5` e {{ui:errors.exponent}} para
`1e3`.

### Que prefixos e separadores ele entende? {#faq.prefixes}

`0x`, `0o` e `0b`, em qualquer caixa, cada um no seu próprio campo: {{ui:fields.hexadecimal}}, {{ui:fields.octal}} e
{{ui:fields.binary}}. O prefixo de outro campo, como `0x` em {{ui:fields.decimal}}, recebe uma mensagem que nomeia o campo
certo. {{ui:fields.decimal}} não aceita prefixo, então um zero à esquerda ali é só um zero: `010` é dez. Espaços, `_` e `'`
entre dígitos são ignorados, e também as vírgulas entre milhares em {{ui:fields.decimal}}; {{ui:options.prefixes}} e
{{ui:options.grouped}} os escrevem nos resultados.

### O que significam as mensagens de erro? {#faq.messages}

Cada uma nomeia a coluna do primeiro caractere que não pertence.

- Um caractere que não é um dígito da base do campo, como `g` em hex ou `2` em binário.
- {{ui:errors.noDigits}}
- {{ui:errors.commas}}
- {{ui:errors.comma}}
- {{ui:errors.radix}}

### Que tamanho de número ele aceita? {#faq.limits}

Até {{facts.limits.MAX_DIGITS}} dígitos, e cada dígito é exato: a ferramenta conta com inteiros grandes, então um número
de 30 dígitos não é arredondado. Em {{ui:details.label}}, até {{facts.limits.MAX_SHOWN_BYTES}} bytes são escritos, e um
número mais longo dá a contagem.

### O que são os bytes big-endian e little-endian? {#faq.bytes}

Os mesmos bytes do número em duas ordens. {{ui:details.bytesBigEndian}} põe o byte mais significativo primeiro, como o
número é escrito; {{ui:details.bytesLittleEndian}} põe o byte menos significativo primeiro. Um número negativo só tem bytes
no modo {{ui:options.twos}}: {{ui:details.noBytes}}

### Que dígitos uma base acima de 16 usa? {#faq.digits}

Depois de `0`–`9` vêm as letras de `a` a `z`, então a base 36 usa todas elas. Maiúsculas e minúsculas são lidas do mesmo
jeito; {{ui:options.uppercase}} escreve os resultados em maiúsculas.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
