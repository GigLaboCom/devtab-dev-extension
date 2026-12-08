---
title: Converter hex para rgb, hsl e contraste
description: 'Converter hex para rgb, hsl, oklch, lab e Display P3, ver o nome mais próximo e conferir o contraste WCAG. Nada sai do seu computador.'
draft: true
keywords: [converter hex para rgb, conversor de cores, hex para rgb, rgb para hex, hex para oklch, conversor hsl, verificador de contraste, contraste wcag]
params:
  keyphrases: [conversor de cores, verificador de contraste]
---

# Converter hex para rgb e outras cores CSS, com contraste

{{facts.summary}}

{{media.demo}}

A ferramenta Color lê uma cor em qualquer notação do CSS Color 4 e a escreve em todas as outras: HEX, RGB, HSL, HWB, LAB,
LCH, OKLAB, OKLCH e Display P3, com o nome CSS da cor ou o mais próximo. Abaixo, ela confere a cor como texto sobre um
fundo, de acordo com os níveis de contraste da WCAG.

Funciona na guia do navegador, offline. Nada do que você digita é enviado a lugar nenhum.

## Como funciona {#how}

Digite ou cole uma cor em {{ui:panes.color}}, ou escolha uma com {{ui:options.pickColor}}. Onde o Chrome permite,
{{ui:options.pickFromScreen}} pega a cor de qualquer pixel da tela. Um hex sem `#`, como `ff8800`, é lido como hex, e a
ferramenta avisa isso abaixo do campo.

A tabela mostra a cor em cada notação, cada uma com o seu botão {{kit:copy.copy}}. LAB, LCH, OKLAB e OKLCH descrevem a
cor como foi escrita. HEX, RGB, HSL e HWB são sRGB: uma cor fora do sRGB é trazida para dentro dele pelo mapeamento de
gamut do CSS Color 4, e uma linha abaixo da amostra avisa isso e diz qual cor um navegador pintaria no lugar.

{{ui:panes.contrast}} toma a cor como texto e {{ui:options.background}} como o que está atrás dele, branco no início.
Mostra uma amostra, a razão de contraste e cinco verificações da WCAG. Uma cor semitransparente é misturada antes, e uma
nota diz com o quê. {{ui:options.swap}} troca os dois campos.

## Passo a passo {#steps}

### Converter uma cor e conferir o contraste {#tour.main}

1. Cole uma cor: todas as notações são calculadas na hora, com o nome CSS mais próximo. {#step.main.color}
2. Cada linha tem o seu botão {{kit:copy.copy}}. {#step.main.copy}
3. Sobre preto, o contraste é 8,77:1, e todas as verificações da WCAG passam. {#step.main.background}

### Contraste na medida certa {#tour.contrast}

1. Cinza `#777777` sobre branco dá 4,47:1: não basta para texto normal no nível AA. {#step.contrast.grey}
2. Um tom mais escuro, `#767676`, dá 4,54:1 e passa. {#step.contrast.darker}

### Uma cor fora do sRGB {#tour.gamut}

{{media.shot.gamut}}

1. Uma cor que nenhuma tela sRGB mostra: a amostra a exibe como foi escrita ao lado da cor sRGB mais próxima. {#step.gamut.wide}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## Da nova guia {#new-tab}

{{facts.newTab}}

## Perguntas e respostas {#faq}

### Quais notações posso digitar? {#faq.notations}

Todas as notações do [CSS Color 4](https://www.w3.org/TR/css-color-4/): hex com 3, 4, 6 ou 8 dígitos, os nomes CSS e
`transparent`, `rgb()`, `rgba()`, `hsl()`, `hsla()`, `hwb()`, `lab()`, `lch()`, `oklab()`, `oklch()` e `color()`
com os espaços {{logic:srgb}}, {{logic:srgb-linear}}, {{logic:display-p3}}, {{logic:a98-rgb}},
{{logic:prophoto-rgb}}, {{logic:rec2020}}, {{logic:xyz}}, {{logic:xyz-d50}} e {{logic:xyz-d65}}
([seção 10.1](https://www.w3.org/TR/css-color-4/#color-function)). A sintaxe moderna com espaços e a antiga com vírgulas
são lidas, em maiúsculas ou minúsculas. Um valor fora do intervalo é limitado como o CSS o limita: `rgb(300 -5 0)` é
vermelho; dentro de `color()` nada é limitado. Um hex sem `#`, como `ff8800` ou `f80`, é lido como hex, e a linha abaixo
do campo avisa isso.

### Por que ele diz que o texto não é uma cor CSS? {#faq.invalid}

{{ui:errors.notAColour}} A ferramenta recusa o que o CSS recusa: um hex com 5 dígitos ou uma letra depois de `f`
(`#12345`, `#ggg`), uma função que não foi fechada, `rgb(255, 136, 0 / 0.5)` com vírgulas e barra misturadas, `calc()`
dentro de uma função, uma palavra que não é nome de cor, ou duas cores de uma vez. As outras mensagens:

- {{ui:errors.unsupported}}
- `currentcolor`, `inherit`, `initial`, `unset`, `revert` e `revert-layer` tomam a cor da página, por isso a ferramenta
  pede uma cor concreta.
- Uma cor com mais de {{facts.limits.MAX_INPUT}} caracteres é recusada; espaços nas pontas não contam.

### Como a transparência é escrita em hex? {#faq.alpha}

Com 8 dígitos, `#RRGGBBAA`, ou 4, `#RGBA`: o último par é o alfa, `00` totalmente transparente e `ff` opaco
([CSS Color 4, seção 5.2](https://www.w3.org/TR/css-color-4/#hex-notation)). A ferramenta escreve o HEX com o alfa só
quando a cor não é opaca, e as outras notações com ` / ` e o alfa com três dígitos: `#ff880080` é
`rgb(255 136 0 / 0.502)`. Um alfa em porcentagem também é lido: `rgb(255 136 0 / 50%)` é `#ff880080`.

### O que significa uma cor estar fora do sRGB? {#faq.gamut}

OKLCH, OKLAB, LAB, LCH e `color()` podem descrever cores que uma tela sRGB não mostra. HEX, RGB, HSL e HWB são sRGB,
então a ferramenta traz essa cor para o sRGB pelo mapeamento de gamut do CSS Color 4: a luminosidade e o matiz ficam, a
croma diminui ([seção 14.2](https://www.w3.org/TR/css-color-4/#css-gamut-mapping)). A linha abaixo da amostra diz se a cor
ainda está dentro do Display P3, dá o hex mapeado e o hex que os navegadores pintam no lugar, porque eles cortam cada
canal: `oklch(70% 0.4 150)` é mapeada para `#00c248` e cortada para `#00d600`. A amostra mostra a cor como foi escrita ao
lado da sua cor sRGB. LAB, LCH, OKLAB e OKLCH mantêm a cor como foi escrita; o Display P3 é mapeado para o próprio gamut
do mesmo jeito. Uma cor a menos de meio passo de 8 bits fora do sRGB conta como dentro.

### Como a razão de contraste é calculada? {#faq.ratio}

Pela WCAG 2.2: a [luminância relativa](https://www.w3.org/TR/WCAG22/#dfn-relative-luminance) das duas cores em sRGB de
8 bits, depois `(L1 + 0.05) / (L2 + 0.05)` com a mais clara em cima
([razão de contraste](https://www.w3.org/TR/WCAG22/#dfn-contrast-ratio)), de 1:1 a 21:1. Trocar as cores dá a mesma
razão. A razão é mostrada cortada em duas casas, nunca arredondada para cima, e as verificações usam a razão exata:
`#777777` sobre branco dá 4,478, aparece como 4,47:1 e não passa em 4,5:1; `#767676` dá 4,54:1 e passa. Uma cor fora do
sRGB é medida pela sua cor sRGB mapeada.

### O que significam as cinco verificações da WCAG? {#faq.checks}

- {{ui:checks.aaNormal}}: pelo menos 4,5:1, e {{ui:checks.aaLarge}}: pelo menos 3:1
  ([critério de sucesso 1.4.3](https://www.w3.org/TR/WCAG22/#contrast-minimum)).
- {{ui:checks.aaaNormal}}: pelo menos 7:1, e {{ui:checks.aaaLarge}}: pelo menos 4,5:1
  ([critério de sucesso 1.4.6](https://www.w3.org/TR/WCAG22/#contrast-enhanced)).
- {{ui:checks.nonText}}: pelo menos 3:1 para o que as pessoas precisam ver para usar um controle ou entender um gráfico
  ([critério de sucesso 1.4.11](https://www.w3.org/TR/WCAG22/#non-text-contrast)).

Texto grande tem pelo menos 18 pontos, ou 14 pontos em negrito ([WCAG 2.2](https://www.w3.org/TR/WCAG22/#dfn-large-scale)).

### Como ele confere uma cor semitransparente? {#faq.translucent}

O contraste é medido entre cores opacas, então a ferramenta mistura antes: um fundo semitransparente sobre branco, depois
uma cor de texto semitransparente sobre esse fundo. Uma nota abaixo da razão diz isso e nomeia a cor misturada. Preto com
metade da opacidade, `#00000080`, como texto sobre branco é medido como `#7f7f7f`: 4,00:1.

### Como ele encontra o nome da cor? {#faq.name}

A última linha da tabela dá o nome CSS da cor
([CSS Color 4, seção 6.1](https://www.w3.org/TR/css-color-4/#named-colors)), e todos os nomes quando há dois:
`#00ffff` é `aqua / cyan`. Caso contrário, dá o nome mais próximo, marcado com `≈`, e a distância ΔE no OKLab:
`#123456` é `≈ midnightblue (ΔE 0.087)`. Uma cor semitransparente ou mapeada é nomeada pelo seu valor sRGB de 8 bits; só
`#00000000` é `transparent`.

### Posso pegar uma cor da tela? {#faq.pick}

Sim, onde o navegador permite. {{ui:options.pickFromScreen}} usa a
[EyeDropper API](https://developer.mozilla.org/en-US/docs/Web/API/EyeDropper_API) e pega a cor de qualquer pixel da
tela; o botão só aparece quando o navegador a tem, e Esc fecha sem mudar nada.
{{ui:options.pickColor}} abre o seletor de cores do próprio navegador; ele mostra o hex da cor sem o alfa.

### A cor que eu digito é enviada a algum lugar? {#faq.sent}

Não. A ferramenta converte e confere na guia do navegador, os seletores são do próprio navegador, e o código dela não faz
nenhuma requisição de rede, então funciona offline também. Com o Pro, o histórico guarda a cor e o fundo como você os
digitou, neste navegador, e os guarda em texto aberto: uma senha mestra não os criptografa.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
