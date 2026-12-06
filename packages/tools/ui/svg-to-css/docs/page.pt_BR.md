---
title: Conversor de SVG para data URI em CSS
description: 'Transforme um SVG em data URI para background-image ou mask-image do CSS, codificado como URL ou em Base64, com prévia. Tudo na aba: nada é enviado.'
draft: true
keywords: [svg para css, svg para data uri, svg background-image, svg mask-image, codificar svg para css, codificador de url svg]
params:
  keyphrases: [svg para css, svg data uri]
---

# Conversor de SVG para data URI em CSS

{{facts.summary}}

{{media.demo}}

A ferramenta SVG to CSS transforma um SVG em um URI `data:` e o escreve como uma linha de CSS: um `background-image`, um
`mask-image`, um `url()` puro ou só o URI. Ela mostra o tamanho do URI nas duas codificações e uma prévia da imagem.

Funciona na aba do navegador, offline: o SVG nunca é enviado a lugar nenhum. A prévia mostra o SVG como imagem, então um
script nele não roda e um arquivo externo não é carregado.

## Como funciona {#how}

Cole ou digite um SVG no campo da esquerda, solte um arquivo sobre ele ou abra um com {{ui:options.openFile}}. O CSS
aparece à direita na hora, com uma linha que dá o seu tamanho e o tamanho na outra codificação. Embaixo, uma prévia
mostra a imagem sobre um xadrez e, para `mask-image`, também a forma como máscara.

Com {{ui:options.minify}} ativado, a ferramenta descarta o que o navegador não precisa: a declaração XML, os
comentários, o doctype e o espaço em branco entre as tags. Texto, valores de atributos e o `viewBox` ficam como estão.
Se o elemento raiz não tem o namespace do SVG, a ferramenta o adiciona, pois um data URI não é renderizado sem ele, e
uma nota avisa.

Se o SVG não é XML bem formado, a linha abaixo da entrada indica a linha e a coluna do erro; clique nela para levar o
cursor até lá. Um SVG de até {{facts.limits.LIVE_INPUT}} caracteres é convertido a cada edição, um maior um instante
depois de você parar de digitar, em um worker em segundo plano. A ferramenta aceita até {{facts.limits.MAX_INPUT}}
caracteres.

## Passo a passo {#steps}

### Converter um SVG para CSS {#tour.main}

1. Cole um SVG: o CSS fica pronto na hora, sem o cabeçalho XML e o comentário. {#step.main.paste}
2. Em Base64 este URI é mais longo; a linha abaixo dá os dois tamanhos. {#step.main.base64}
3. {{kit:copy.copy}} coloca o CSS na área de transferência. {#step.main.copy}

### Um ícone como máscara {#tour.mask}

1. Como `mask-image`, a prévia também mostra a forma pintada na cor do texto. {#step.mask.output}

### Correções e erros {#tour.errors}

1. Um SVG copiado de uma página web costuma não ter o namespace: a ferramenta o adiciona e avisa. {#step.errors.xmlns}
2. Uma tag deixada aberta: a ferramenta indica a linha e a coluna e não dá CSS. {#step.errors.broken}

## Configurações {#settings}

{{facts.settings}}

- O que é o resultado: uma declaração `background-image` ou `mask-image` completa, um valor `url()` ou o data URI puro.
  {#setting.output}
- Como o SVG é escrito no URI. Codificado como URL, ele fica legível e costuma ser mais curto para ASCII simples; o
  Base64 pode ser mais curto quando o SVG tem muito texto em outros alfabetos. {#setting.encoding}
- Remove o que não muda a imagem: a declaração XML, os comentários, o doctype e o espaço em branco entre as tags.
  {#setting.minify}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## A partir da nova guia {#new-tab}

{{facts.newTab}}

## Perguntas e respostas {#faq}

### Como uso um SVG como imagem de fundo em CSS? {#faq.background}

Cole o SVG e mantenha {{ui:options.output}} em `background-image`. A ferramenta escreve uma declaração completa, como
`background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' …");`, e {{kit:copy.copy}} a
coloca na área de transferência. A imagem está dentro do CSS como um URI `data:`
([RFC 2397, seção 3](https://www.rfc-editor.org/rfc/rfc2397.html#section-3)), então a página não precisa de um arquivo
separado. Para outra propriedade, escolha `url()` e ponha o valor onde precisar; `Data URI` dá o URI puro, para o `src`
de um `<img>`, por exemplo.

### Devo usar codificação de URL ou Base64? {#faq.encoding}

A que for mais curta, e a linha abaixo do resultado diz qual: ela dá o tamanho na codificação atual e na outra, e marca
a outra como mais curta quando for. Para um SVG em ASCII simples, a codificação de URL costuma ser mais curta e continua
legível: um ícone pequeno ocupa 144 caracteres codificado como URL e 174 em Base64. O Base64 escreve 4 caracteres para
cada 3 bytes ([RFC 4648, seção 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)), enquanto a codificação de URL
escreve 3 para cada byte de uma letra fora do ASCII, então para um SVG com muito texto em outro alfabeto o Base64 pode
ser mais curto.

### Que caracteres ele codifica, e por que # é escrito como %23? {#faq.characters}

Só o que precisa ser codificado, como `%` e dois dígitos hexadecimais
([RFC 3986, seção 2.1](https://www.rfc-editor.org/rfc/rfc3986.html#section-2.1)): `%`; `#`, que iniciaria o fragmento e
cortaria o resto do URI ([RFC 3986, seção 3.5](https://www.rfc-editor.org/rfc/rfc3986.html#section-3.5)); `"`, que
encerraria o `url("…")`; `\`, que inicia um escape no CSS; `&`, por causa de um atributo HTML; `<` e `>`; caracteres de
controle, entre eles quebras de linha e tabulações; e todo caractere fora do ASCII, como os bytes de seu UTF-8.
Espaços, `'`, `=`, `/` e o resto ficam como estão. Valores de atributos entre aspas duplas são reescritos entre aspas
simples, para não precisarem de codificação dentro de `url("…")`; um valor que contém um apóstrofo mantém suas aspas
duplas, escritas como `%22`.

### Por que minha imagem de fundo SVG não aparece? {#faq.not-showing}

As causas usuais são justamente o que a ferramenta corrige. Um SVG sem o namespace do SVG na raiz, como o copiado de uma
página web costuma ser, não é desenhado a partir de um data URI: a ferramenta o adiciona e diz {{ui:notes.addedXmlns}}
Um SVG que usa `xlink:href` sem declarar o prefixo: {{ui:notes.addedXlink}} Um `#` sem codificar, como na cor
`#ff0000`, corta o URI; a ferramenta o escreve como `%23`. Um script e um arquivo a que o SVG se refere não funcionam
de jeito nenhum em uma imagem CSS: {{ui:notes.activeContent}}

### Por que ele diz que meu SVG não é XML bem formado? {#faq.invalid}

Um data URI é lido como XML, então a ferramenta verifica o SVG como XML
([XML 1.0, seção 2.1](https://www.w3.org/TR/xml/#sec-well-formed)). Quando ele não é, a ferramenta diz
{{ui:errors.notWellFormed}} Quando o parser do navegador nomeia um lugar, a mensagem dá a linha e a coluna; clique nela
para levar o cursor até lá. As causas usuais são uma tag deixada aberta, dois elementos raiz, um prefixo como
`inkscape:` usado sem sua declaração e uma entidade como `&nbsp;` que o XML não define
([XML 1.0, Entity Declared](https://www.w3.org/TR/xml/#wf-entdeclared)). Um documento cuja raiz não é `<svg>`, como um
SVG copiado com o HTML ao redor, é recusado com o nome de sua raiz.

### Como mudo a cor de um ícone SVG em CSS? {#faq.color}

Ou você muda o `fill` no SVG e o converte de novo, ou escolhe `mask-image` em {{ui:options.output}}. Como máscara, a
forma mostra o fundo do próprio elemento onde o SVG é opaco
([CSS Masking, mask-image](https://www.w3.org/TR/css-masking-1/#the-mask-image)), então `background-color: currentColor`
a pinta na cor do texto. A prévia então mostra a forma uma segunda vez, pintada assim.

### O que {{ui:options.minify}} remove? {#faq.minify}

O que um navegador não desenha: a declaração XML, os comentários, o doctype e o espaço em branco entre as tags. Dentro
das tags, deixa um espaço entre os atributos e escreve uma quebra de linha ou uma tabulação em um valor como o espaço
que o XML lê ([XML 1.0, seção 3.3.3](https://www.w3.org/TR/xml/#AVNormalize)). O espaço em branco dentro de `<text>`,
`<foreignObject>`, `<style>` e `<script>` permanece, assim como um doctype que declara entidades. Ele não arredonda
números, não reescreve caminhos e não muda os valores dos atributos, sua ordem, o `viewBox`, `width` ou `height`, então
a imagem mantém seu tamanho e proporções; o tamanho em que é desenhada fica por conta do CSS, como
[`background-size`](https://www.w3.org/TR/css-backgrounds-3/#background-size).

### Que tamanho de SVG ele aguenta? {#faq.limits}

Até {{facts.limits.MAX_INPUT}} caracteres, ou um arquivo com esse número de bytes; acima disso a ferramenta diz
{{ui:messages.tooLarge max=MAX_INPUT}} Um arquivo maior: {{ui:messages.fileTooLarge max=MAX_INPUT}} Até
{{facts.limits.LIVE_INPUT}} caracteres são convertidos a cada edição. Um SVG maior é convertido um instante depois de
você parar de digitar, em um worker em segundo plano, e {{ui:messages.working}} aparece enquanto isso. Um resultado
muito longo é mostrado em parte, e {{kit:copy.copy}} ainda leva tudo.

### O SVG que eu colo é enviado para algum lugar? {#faq.sent}

Não. A ferramenta converte na aba do navegador e seu código não faz nenhuma requisição de rede, então funciona offline
também. A prévia mostra o SVG como imagem, então um script nele não roda e um arquivo a que ele se refere não é
carregado. Com o Pro, o histórico guarda o SVG e o resultado neste navegador, em claro: uma senha mestra não o
criptografa. Ele nunca guarda o nome de um arquivo que você abriu, e um SVG grande não é guardado de jeito nenhum:
{{ui:messages.notKept}}

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
