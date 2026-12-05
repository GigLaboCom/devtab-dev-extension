---
title: Inspetor de strings e caracteres invisíveis
description: 'Conte caracteres, code points e bytes UTF-8 de uma string e encontre caracteres invisíveis, controles de direção e sósias. Nada sai do seu computador.'
draft: true
keywords: [contador de caracteres, tamanho de string, contador de bytes utf-8, caracteres invisíveis, zero width space, detector de homóglifos, inspetor unicode]
params:
  keyphrases: [contador de caracteres, detector de caracteres invisíveis]
---

# Inspetor de strings: caracteres, bytes, caracteres invisíveis

{{facts.summary}}

{{media.demo}}

O Inspetor de Strings diz o tamanho de um texto em todos os sentidos que importam a quem programa: caracteres como o
leitor os vê, code points Unicode, unidades de código UTF-16, bytes em UTF-8 e UTF-16, palavras e linhas. Ele também
mostra o que o olho não vê: espaços de largura zero, marcas de ordem de bytes, controles que reordenam o texto e letras
de outros alfabetos que parecem latinas.

Ele roda na aba do navegador e funciona offline: o texto nunca é enviado a lugar nenhum. As contagens seguem os dados
Unicode deste navegador, e a ferramenta diz qual é a versão.

## Como funciona {#how}

Cole ou digite uma string em {{ui:panes.text}}. {{ui:panes.summary}} dá as contagens na hora e diz se o texto já está na
forma de normalização NFC ou NFD. Quando algo no texto é suspeito, uma linha abaixo do resumo diz o quê: caracteres
invisíveis, controles bidirecionais, palavras que misturam alfabetos, caracteres parecidos com ASCII, surrogates
isolados, code points de uso privado ou não atribuídos.

{{ui:panes.visible}} mostra o texto com cada caractere invisível trocado por uma pequena marca com seu nome curto, como
ZWSP ou RLO. Nenhum controle de direção chega à página, então um controle oculto não pode reordenar o que você lê.
Abaixo, {{ui:panes.characters}} tem uma linha por code point: seu número, categoria, alfabeto, bytes UTF-8 e UTF-16 e uma
sequência de escape para código. Os nomes são dados para o ASCII imprimível e para os caracteres que a ferramenta marca.

{{ui:panes.copySummary}} e {{ui:panes.copyTable}} copiam as contagens e a tabela, a tabela como texto separado por
tabulações.

Um texto de até {{facts.limits.LIVE_INPUT}} unidades de código UTF-16 é inspecionado a cada alteração; um mais longo,
um instante depois da última edição, em um worker em segundo plano, então a página continua respondendo. A ferramenta
aceita até {{facts.limits.MAX_INPUT}} unidades de código.

## Passo a passo {#steps}

### Contar uma string e achar o que está escondido nela {#tour.main}

1. Cole um texto: 10 caracteres ocupam 19 bytes em UTF-8. {#step.main.counts}
2. Um caractere invisível recebe um aviso e uma marca no texto. {#step.main.invisible}
3. A tabela mostra cada code point: número, alfabeto e bytes. {#step.main.table}

### Controles de direção {#tour.bidi}

{{media.shot.bidi}}

1. Controles que reordenam o texto, como no Trojan Source, são nomeados. {#step.bidi.controls}

### Caracteres parecidos {#tour.lookalikes}

1. Aspas e traços tipográficos que parecem ASCII são listados. {#step.lookalikes.quotes}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## A partir da nova guia {#new-tab}

{{facts.newTab}}

## Perguntas e respostas {#faq}

### Por que a contagem de caracteres é diferente do length do JavaScript? {#faq.length}

Elas contam coisas diferentes, e a ferramenta mostra cada uma. {{ui:summary.graphemes}} são o que um leitor vê como um
só caractere ([UAX #29, grapheme clusters](https://www.unicode.org/reports/tr29/#Grapheme_Cluster_Boundaries)).
{{ui:summary.codePoints}} são os caracteres Unicode. {{ui:summary.utf16Units}} são o que
[`String.length`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/length) dá em
JavaScript. Um polegar para cima 👍 é 1 caractere, 1 code point e 2 unidades de código UTF-16. Com um tom de pele 👍🏽
continua sendo 1 caractere, mas 2 code points e 4 unidades de código. Um `é` escrito como `e` mais um acento combinante
é 1 caractere e 2 code points.

### Quantos bytes uma string ocupa em UTF-8? {#faq.bytes}

{{ui:summary.utf8Bytes}} dá a resposta. Um code point ocupa de 1 a 4 bytes em UTF-8 ([RFC 3629, seção
3](https://www.rfc-editor.org/rfc/rfc3629.html#section-3)): ASCII 1, cirílico 2, chinês 3, e um code point acima de
U+FFFF, como a maioria dos emojis, 4. Assim, `Привет мир`, 10 caracteres, ocupa 19 bytes. {{ui:summary.utf16Bytes}}
são sempre o dobro das unidades de código UTF-16. Um surrogate isolado, metade de um par UTF-16, não é Unicode válido:
a ferramenta avisa e o conta em UTF-8 como U+FFFD, 3 bytes, como o codificador do navegador o escreve.

### Como encontro um espaço de largura zero ou outros caracteres invisíveis? {#faq.invisible}

Cole o texto. Um aviso lista os caracteres invisíveis por seus nomes curtos e quantas vezes cada um ocorre, e
{{ui:panes.visible}} mostra cada um em seu lugar como uma marca: ZWSP para um espaço de largura zero, BOM para U+FEFF,
NBSP para um espaço não separável, TAB, CR, SHY para um hífen condicional. São marcados os caracteres de controle,
espaços que não sejam o espaço comum, caracteres de formatação, joiners, controles de direção, preenchimentos,
seletores de variação e caracteres de tag. O espaço comum e a quebra de linha nunca são marcados. Um joiner ou um
seletor de variação dentro de um emoji faz parte do emoji e não é marcado. A ferramenta não altera o texto, e não há
botão que os remova: {{ui:panes.characters}} dá o {{ui:table.escape}} de cada caractere, como `​`, para você
procurar no seu código.

### O que é o caractere BOM no início de um texto? {#faq.bom}

U+FEFF, a marca de ordem de bytes (byte order mark). Alguns programas a escrevem no início de um arquivo UTF-8, como um
CSV, como assinatura ([RFC 3629, seção 6](https://www.rfc-editor.org/rfc/rfc3629.html#section-6)); um programa que não a
espera a lê como parte do primeiro valor. A ferramenta a marca como BOM, avisa dela como caractere invisível e a conta
como 1 code point e 3 bytes UTF-8.

### O que são controles bidirecionais, e por que a ferramenta avisa deles? {#faq.bidi}

São caracteres invisíveis que mudam a ordem em que o texto é exibido, como o RLO, a substituição da direção para a
esquerda (right-to-left override), e os isolados LRI, RLI, FSI e PDI
([UAX #9, seção 2](https://www.unicode.org/reports/tr9/#Directional_Formatting_Characters)). Escondidos no código-fonte,
podem fazê-lo parecer diferente do que ele faz, como no ataque Trojan Source. A ferramenta nomeia cada um que encontra.
Nenhum deles chega à página: {{ui:panes.visible}} mostra uma marca no lugar, então um controle oculto não pode reordenar
o que você lê.

### Ele detecta caracteres parecidos? {#faq.lookalikes}

Sim, de dois tipos. Caracteres que parecem ASCII são listados com o caractere a que se parecem: aspas e traços
tipográficos e o sinal de menos, e formas de largura total como `Ａ`. Uma palavra que mistura letras latinas, cirílicas,
gregas ou armênias, como `pаypal` com um `а` cirílico, é citada com os alfabetos que mistura. Uma palavra toda em
cirílico ou grego é texto comum e não recebe aviso. Em {{ui:panes.characters}}, a coluna {{ui:table.script}} mostra a
que alfabeto cada letra pertence.

### O que significam NFC e NFD? {#faq.normalization}

São as formas de normalização do Unicode ([UAX #15](https://www.unicode.org/reports/tr15/#Norm_Forms)). Um `é` pode ser
um só code point, U+00E9 (NFC), ou `e` seguido de U+0301 (NFD): os dois têm a mesma aparência, mas são comparados como
strings diferentes. A linha {{ui:summary.normalization}} diz se o texto já está em NFC, NFD, {{ui:summary.nfcAndNfd}} ou
{{ui:summary.neither}}. Uma linha abaixo do resumo diz o que NFC, NFD, NFKC e NFKD mudariam, em code points e bytes
UTF-8. NFKC e NFKD também substituem caracteres de compatibilidade, como um `Ａ` de largura total por `A`. Uma sequência
de mais de {{facts.limits.MAX_MARK_RUN}} marcas combinantes é {{ui:summary.notChecked}}: normalizá-la prenderia a
ferramenta por segundos.

### Que tamanho de texto ele aguenta? {#faq.limits}

Até {{facts.limits.MAX_INPUT}} unidades de código UTF-16; acima disso a ferramenta diz {{ui:panes.tooLarge max=MAX_INPUT}}
Até {{facts.limits.LIVE_INPUT}} unidades de código são inspecionadas a cada alteração. Um texto mais longo é inspecionado
um instante depois da última edição, em um worker em segundo plano, e {{ui:panes.counting}} aparece enquanto isso. As
contagens e os avisos cobrem o texto inteiro; {{ui:panes.visible}} mostra os primeiros {{facts.limits.MAX_VISIBLE}} code
points e {{ui:panes.characters}} as primeiras {{facts.limits.MAX_ROWS}}.

### O texto que eu colo é enviado para algum lugar? {#faq.sent}

Não. A ferramenta conta na aba do navegador, seu código não faz nenhuma requisição de rede, e a tabela de nomes de
caracteres faz parte da ferramenta, então ela funciona offline também. Com o Pro, o histórico guarda o texto inspecionado
neste navegador, em claro: uma senha mestra não o criptografa. A lista do Histórico mostra só as contagens, nunca o
texto.

### Que padrões e versão do Unicode ele segue? {#faq.standards}

Os dados Unicode deste navegador, e o resumo diz qual é a versão. Caracteres e palavras seguem o
[UAX #29](https://www.unicode.org/reports/tr29/), a normalização o [UAX #15](https://www.unicode.org/reports/tr15/), os
controles de direção o [UAX #9](https://www.unicode.org/reports/tr9/), e a coluna {{ui:table.category}} os valores de
General Category do [UAX #44](https://www.unicode.org/reports/tr44/#General_Category_Values). Os bytes são contados como
a [RFC 3629](https://www.rfc-editor.org/rfc/rfc3629.html#section-3) (UTF-8) e a
[RFC 2781](https://www.rfc-editor.org/rfc/rfc2781.html#section-2) (UTF-16) os definem. Um code point de uso privado, não
atribuído na versão do Unicode deste navegador ou um noncharacter recebe um aviso próprio.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
