---
title: Conversor de hex para texto e texto para hex
description: 'Transforme texto em bytes hex e hex de volta em texto, em UTF-8, UTF-16 ou ISO-8859-1. Formatos com espaços, array C ou dump, contagem de bytes. Sem envio.'
draft: true
keywords: [hex para texto, texto para hex, hex para ascii, ascii para hex, decodificador hex, utf-8 para hex, hexdump]
params:
  keyphrases: [hex para texto, texto para hex]
---

# Conversor de hex para texto e texto para hex

{{facts.summary}}

{{media.demo}}

A ferramenta Hex e texto mostra os bytes de um texto em hex e lê hex de volta como texto. Ela conta os bytes, diz onde
os bytes não são válidos na codificação escolhida e mostra os caracteres de controle como símbolos.

Funciona na aba do navegador, offline: nada do que você cola é enviado a lugar nenhum.

## Como funciona {#how}

No modo {{ui:options.toHex}}, o texto vira bytes na {{ui:options.encoding}} escolhida e é escrito em hex no
{{ui:options.format}} escolhido. O texto é tomado como está, sem remover espaços; uma quebra de linha é o byte `0a`.

No modo {{ui:options.toText}}, a ferramenta lê hex em várias formas: `48656c6c6f`, `48 65 6c`, `0x48, 0x65`,
`\x48\x65`, um array C com as chaves. Espaços, vírgulas e quebras de linha separam os bytes. Um erro cita a linha e a
coluna. Bytes que não são válidos na codificação aparecem como U+FFFD, e uma nota cita o primeiro.

{{ui:options.swap}} coloca o resultado na entrada e inverte a direção. O resultado acompanha cada edição até
{{facts.limits.LIVE_INPUT}} caracteres; uma entrada maior é convertida após uma breve pausa.

## Passo a passo {#steps}

### Texto para hex e de volta {#tour.main}

1. Digite um texto: seus bytes aparecem em hex, com a contagem. {#step.main.text}
2. {{ui:options.format}} escreve os bytes com espaços, dois-pontos, array C ou dump. {#step.main.format}
3. {{ui:options.swap}} lê o hex de volta como texto. {#step.main.swap}
4. Copie o resultado. {#step.main.copy}

### Bytes de outra codificação {#tour.encoding}

{{media.shot.not-utf8}}

1. {{ui:options.toText}} lê bytes escritos em hex. {#step.encoding.direction}
2. Um byte que não é UTF-8 aparece como U+FFFD, e uma nota cita sua posição. {#step.encoding.bytes}
3. Em ISO-8859-1, cada byte é um caractere. {#step.encoding.latin1}

## Configurações {#settings}

{{facts.settings}}

- Se a ferramenta transforma texto em hex ou hex em texto. {{ui:options.swap}} também muda isso. {#setting.mode}
- Como o texto vira bytes e volta. Uma codificação serve às duas direções. {#setting.encoding}
- Como {{ui:options.toHex}} escreve os bytes: juntos, com espaços, com dois-pontos ou vírgulas, como array C, como
  escapes `\x` ou como dump com deslocamentos e texto. {#setting.format}
- Escreve os dígitos hex em maiúsculas. {#setting.uppercase}
- Quebra o hex em linhas com essa quantidade de bytes. Não vale para {{ui:formats.dump}}, que sempre tem 16.
  {#setting.bytesPerLine}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## Pela nova guia {#new-tab}

{{facts.newTab}}

## Perguntas e respostas {#faq}

### Por que o texto mostra � no lugar de alguns caracteres? {#faq.replacement}

Os bytes não formam um texto válido na {{ui:options.encoding}} escolhida. Cada sequência inválida aparece como U+FFFD, o
caractere de substituição, e uma nota cita o byte onde o problema começa. Em UTF-8, pode ser um texto escrito em outra
codificação, como `e9` para é em ISO-8859-1, ou um caractere cortado no meio
([RFC 3629, seção 3](https://www.rfc-editor.org/rfc/rfc3629.html#section-3)). Em UTF-16, é um surrogate sem par ou um
último byte ímpar ([RFC 2781, seção 2](https://www.rfc-editor.org/rfc/rfc2781.html#section-2)). Escolha ISO-8859-1 para
ver cada byte como um caractere.

### Que formas de hex ela consegue ler? {#faq.input}

Dígitos juntos (`48656c6c6f`) ou em grupos, com `0x` antes de cada byte ou de uma sequência inteira, escapes `\x` e um
array C com suas chaves. Espaços, quebras de linha, vírgulas, dois-pontos, pontos e vírgulas, hifens e colchetes separam
os bytes, e as formas podem ser misturadas; maiúsculas e minúsculas são lidas. A saída de `xxd` ou `hexdump -C` não é:
{{ui:errors.dump}}

### O que significam as mensagens de erro? {#faq.errors}

Cada erro cita a linha e a coluna.

- Um caractere não é dígito hex: um erro de digitação ou uma letra depois de `f`. Um caractere que ninguém vê é citado
  pelo seu code point, como U+200B.
- Número ímpar de dígitos hex: falta meio byte em um grupo, e o erro cita o grupo.
- {{ui:errors.prefixEmpty}}, {{ui:errors.escapeEmpty}}: um prefixo sem nada depois dele.
- Em {{ui:options.toHex}}, um caractere não está em ISO-8859-1: essa codificação tem só os primeiros 256 code points.
  Escolha UTF-8 ou UTF-16 para ele.

### Qual é a diferença entre hex e texto? {#faq.bytes}

Texto são caracteres; um arquivo ou uma mensagem guarda bytes, e o hex escreve cada byte com dois dígitos, de `00` a
`ff`. Uma codificação faz a ligação entre um e outro. Um caractere ASCII ([RFC 20](https://www.rfc-editor.org/rfc/rfc20.html))
é um byte em UTF-8 e em ISO-8859-1: `H` é `48`. Outros caracteres ocupam de dois a quatro bytes em UTF-8, então `é€😀`
tem 9 bytes. Em UTF-16, cada caractere ocupa dois ou quatro. A ferramenta conta os bytes abaixo do hex.

### Qual codificação devo escolher? {#faq.encodings}

A em que os bytes foram escritos. UTF-8 ([RFC 3629](https://www.rfc-editor.org/rfc/rfc3629.html)) é a padrão. UTF-16
LE e BE ([RFC 2781](https://www.rfc-editor.org/rfc/rfc2781.html)) diferem na ordem dos dois bytes de cada unidade de
código; {{ui:options.toHex}} os escreve sem marca de ordem de bytes. ISO-8859-1 faz de cada byte um caractere, byte por
code point; não é windows-1252, que os navegadores entendem pelo rótulo `latin1`
([MDN: encodings](https://developer.mozilla.org/en-US/docs/Web/API/Encoding_API/Encodings)). {{ui:options.toText}}
mantém uma marca de ordem de bytes no início e diz {{ui:notes.bom}}

### Por que alguns caracteres aparecem como símbolos? {#faq.controls}

São caracteres de controle, como NUL, um retorno de carro ou DEL, que não têm forma própria. O resultado os mostra como
símbolos, como ␀ e ␍, e uma nota diz quantos; tabulações e quebras de linha ficam como são. Os caracteres de controle C1
(U+0080 a U+009F) não têm símbolos e continuam invisíveis. {{kit:copy.copy}} e {{ui:options.swap}} levam os caracteres
reais, não os símbolos.

### Ela converte um número hex em decimal? {#faq.number}

Não: ela lê o hex como bytes de texto. {{tool:number-base}} converte um número entre hex, decimal e outras bases.

### Qual o tamanho máximo de entrada? {#faq.limits}

{{ui:options.toHex}} aceita até {{facts.limits.MAX_TEXT_INPUT}} caracteres; acima disso, a ferramenta diz
{{ui:errors.textTooLarge max=MAX_TEXT_INPUT}} {{ui:options.toText}} aceita até {{facts.limits.MAX_HEX_INPUT}}
caracteres; acima disso: {{ui:errors.hexTooLarge max=MAX_HEX_INPUT}} O resultado acompanha cada edição até
{{facts.limits.LIVE_INPUT}} caracteres, e uma entrada maior é convertida {{facts.limits.SETTLE_MS}} ms após a última
edição.

### O que eu colo é enviado para algum lugar? {#faq.sent}

Não. A ferramenta converte na aba do navegador, e seu código não faz nenhuma requisição de rede, então ela funciona
offline também. Com o Pro, o histórico guarda o texto ou o hex que você digitou, com as opções e o resultado, neste
navegador. Eles ficam em texto claro: uma senha mestra não os criptografa. Uma entrada acima dos limites não é guardada.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
