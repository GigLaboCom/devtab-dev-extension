---
title: Gerador de strings e tokens aleatórios
description: 'Gere strings aleatórias de um alfabeto escolhido, ou bytes aleatórios em hex ou Base64, para tokens, chaves e dados de teste. Feito na guia, nunca enviado.'
draft: true
keywords: [gerador de string aleatória, token aleatório, hex aleatório, bytes aleatórios, gerador de chave de api, gerador de segredo]
params:
  keyphrases: [gerador de string aleatória, gerador de hex aleatório]
---

# Gerador de strings e tokens aleatórios

{{facts.summary}}

{{media.demo}}

A ferramenta Random String cria strings para programas: tokens, segredos, identificadores, dados de teste. Sorteie
caracteres de um alfabeto pronto ou do seu, ou pegue bytes brutos escritos em hex ou Base64. Uma string ou milhares de uma
vez.

Tudo é feito na guia do navegador com o gerador aleatório criptográfico do navegador. Nada é enviado a lugar nenhum, e a
ferramenta funciona offline.

## Como funciona {#how}

A ferramenta abre com strings prontas. No modo {{ui:mode.characters}}, escolha o {{ui:options.alphabet}} e o
{{ui:options.length}}; no modo {{ui:mode.bytes}}, escolha quantos {{ui:options.bytes}} e a {{ui:options.encoding}}. Cada
mudança cria strings novas na hora, e {{ui:result.generate}} cria novas com as mesmas configurações. Uma linha abaixo dos
botões dá a entropia de cada string em bits.

Até {{facts.limits.LIVE_TOTAL}} caracteres no total são criados a cada mudança; um lote maior é criado um instante depois
que você para de digitar. Um lote longo aparece em um campo só, pronto para copiar.

## Passo a passo {#steps}

### Strings, depois uma chave em hex {#tour.main}

1. Dez strings de letras e dígitos ficam prontas na hora. {#step.main.strings}
2. {{ui:mode.bytes}} dá bytes aleatórios em hex. {#step.main.bytes}
3. Ponha {{ui:options.count}} em 1 para uma chave só. {#step.main.count}
4. {{ui:result.copy}} a copia. {#step.main.copy}

### Escolher o alfabeto {#tour.alphabet}

1. {{ui:presets.crockford}} deixa de fora I, L, O e U. {#step.alphabet.crockford}
2. Um {{ui:options.length}} menor dá códigos fáceis de ler em voz alta. {#step.alphabet.length}
3. {{ui:presets.custom}} aceita os caracteres que você digitar. {#step.alphabet.custom}
4. Quatro letras: dois bits de entropia por caractere. {#step.alphabet.acgt}

## Configurações {#settings}

{{facts.settings}}

- {{ui:mode.characters}} sorteia caracteres de um alfabeto. {{ui:mode.bytes}} pega bytes aleatórios e os escreve em uma
  codificação. {#setting.mode}
- Os caracteres de onde sortear: um alfabeto pronto, ou {{ui:presets.custom}}. {#setting.preset}
- O seu próprio alfabeto para {{ui:presets.custom}}: pelo menos dois caracteres diferentes, sem espaços. Um caractere
  repetido é usado uma vez. {#setting.custom}
- Quantos caracteres cada string tem, no modo {{ui:mode.characters}}. {#setting.length}
- Quantos bytes aleatórios cada string contém, no modo {{ui:mode.bytes}}. {#setting.bytes}
- Como os bytes são escritos. {#setting.encoding}
- Quantas strings criar de uma vez, uma por linha ao copiar. {#setting.count}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## Perguntas e respostas {#faq}

### As strings são seguras o bastante para tokens e segredos? {#faq.secure}

Elas vêm do gerador aleatório criptográfico do navegador
([`crypto.getRandomValues`](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues)), e não de
`Math.random`, que não foi feito para segurança
([MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math/random)). Cada caractere é
sorteado com amostragem por rejeição, então cada caractere do alfabeto é igualmente provável, seja qual for o tamanho dele;
no modo {{ui:mode.bytes}} os bytes são escritos como o gerador os dá. O código da ferramenta não faz nenhuma requisição de
rede, e ela funciona offline.

### Quantos bits de entropia uma string tem? {#faq.entropy}

A linha abaixo dos botões dá isso para cada string. No modo {{ui:mode.characters}} é o comprimento vezes o log2 do tamanho
do alfabeto: um caractere hex dá 4 bits, um caractere {{ui:presets.base64url}} 6. No modo {{ui:mode.bytes}} cada byte dá 8
bits, seja qual for a codificação. Mais bits tornam uma string mais difícil de adivinhar: cada bit dobra o número de strings
que alguém precisaria tentar.

### Qual é a diferença entre {{ui:mode.characters}} e {{ui:mode.bytes}}? {#faq.modes}

{{ui:mode.characters}} sorteia cada caractere de um alfabeto, então você escolhe o comprimento da string. {{ui:mode.bytes}}
pega bytes aleatórios e os escreve em uma codificação, então você escolhe quanta aleatoriedade ela contém: o hex escreve cada
byte como dois caracteres, o Base64 como cerca de um e um terço
([RFC 4648](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)), com preenchimento `=` no fim quando os bytes não
completam um grupo. O Base64url usa `-` e `_` no lugar de `+` e `/` e não tem preenchimento, então a string pode ir em uma
URL ou em um nome de arquivo ([RFC 4648, seção 5](https://www.rfc-editor.org/rfc/rfc4648.html#section-5)).

### O que é o Crockford Base32? {#faq.crockford}

Um alfabeto de dígitos e letras maiúsculas sem `I`, `L`, `O` e `U`. Uma string copiada à mão não tem um `O` para confundir
com `0` nem um `I` ou `L` para confundir com `1`.

### Duas strings podem ser iguais? {#faq.repeat}

Sim, em princípio: cada string é sorteada por conta própria, e a ferramenta não remove repetições. Com poucos bits, como uma
string curta de {{ui:presets.digits}}, uma repetição em um lote grande é provável; com muitos bits não é de se esperar.

### O que um alfabeto próprio aceita? {#faq.custom}

Pelo menos dois caracteres diferentes e nenhum espaço ou quebra de linha; um caractere digitado duas vezes é usado uma vez.

- {{ui:errors.customEmpty}}
- {{ui:errors.customTwo}}
- {{ui:errors.customSpace}}
- Uma marca combinante ou metade de um par substituto é recusada: não é um caractere inteiro, ou se junta ao caractere ao
  lado.

### Quantas strings ele cria de uma vez? {#faq.limits}

Até {{facts.limits.LIMITS.count}} strings, cada uma com até {{facts.limits.LIMITS.length}} caracteres ou
{{facts.limits.LIMITS.bytes}} bytes, e {{facts.limits.LIMITS.total}} caracteres ou bytes no total. Um alfabeto próprio tem
até {{facts.limits.LIMITS.alphabet}} caracteres. Até {{facts.limits.LIVE_TOTAL}} caracteres no total são criados a cada
mudança; um lote maior é criado {{facts.limits.SETTLE_MS}} ms depois que você para de digitar.

### A ferramenta guarda as strings? {#faq.kept}

Só com o Pro, uma senha mestra definida e o histórico desbloqueado, e então somente criptografadas. Sem uma senha mestra, ou
com o histórico bloqueado, nada é guardado, e um lote acima de 1 MiB nunca é guardado.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
