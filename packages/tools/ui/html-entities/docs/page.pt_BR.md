---
title: Codificador e decodificador de entidades HTML
description: 'Escape texto para HTML e decodifique &amp;, &eacute; e &#233; de volta em caracteres, como o navegador os lê. Funciona em uma aba do navegador, offline.'
draft: true
keywords: [entidades html, codificar html, decodificar html, escapar html, desfazer escape html, decodificar entidades html, codificar entidades html]
params:
  keyphrases: [entidades html, decodificar html, codificar html]
---

# Codificador e decodificador de entidades HTML

{{facts.summary}}

{{media.demo}}

A ferramenta Entidades HTML transforma um texto em outro que pode ser colocado com segurança no HTML e transforma
referências de caracteres de volta em texto. Funciona na aba do navegador e também offline: o texto nunca é enviado a
lugar nenhum.

{{ui:options.decode}} lê as referências como o navegador lê o texto de uma página: as nomeadas, como `&eacute;`, as
numéricas, como `&#233;` e `&#xE9;`, e os nomes antigos que o navegador aceita sem ponto e vírgula, como `&copy 2024`.

## Como funciona {#how}

Escolha {{ui:options.encode}} ou {{ui:options.decode}} e cole ou digite em {{ui:panes.input}}. O resultado aparece em
{{ui:panes.result}} na hora.

{{ui:options.encode}} troca `&`, `<`, `>`, `"` e `'` por referências. Com {{ui:scopes.nonAscii}}, ele também escreve
como número todo caractere fora do ASCII. As notas abaixo do resultado dizem o que conferir: referências da entrada que
foram codificadas de novo, ou nomes que {{ui:options.decode}} não conhece, que ficam como estão.

{{ui:options.swap}} move o resultado para a entrada e inverte a direção, para você conferir o caminho de volta.

Uma entrada de até {{facts.limits.LIVE_INPUT}} caracteres é processada a cada alteração; uma maior, um instante depois
que você para de digitar. A ferramenta aceita até {{facts.limits.MAX_INPUT}} caracteres.

## Passo a passo {#steps}

### Escapar texto para HTML {#tour.main}

1. Cole um texto. Os caracteres de marcação HTML viram referências na hora. {#step.main.paste}
2. Com {{ui:scopes.nonAscii}}, todo caractere fora do ASCII também vira número. {#step.main.scope}
3. {{ui:formats.hex}} escreve os números em hexadecimal. {#step.main.format}
4. {{kit:copy.copy}} copia o resultado. {#step.main.copy}

### Decodificar referências {#tour.decode}

{{media.shot.decoded}}

1. Um texto que já foi escapado é escapado de novo, e uma nota avisa. {#step.decode.again}
2. {{ui:options.decode}} devolve o texto. Um nome desconhecido fica como está, e uma nota o cita. {#step.decode.decode}

## Configurações {#settings}

{{facts.settings}}

- {{ui:options.encode}} escapa o texto para HTML. {{ui:options.decode}} transforma as referências de volta em
  caracteres. {#setting.mode}
- {{ui:scopes.special}} troca só os caracteres que o HTML trata como marcação. {{ui:scopes.nonAscii}} também escreve
  todos os outros caracteres fora do ASCII como referência numérica, para uma página ou um e-mail que precise continuar
  em ASCII puro. {#setting.scope}
- Como {{ui:scopes.nonAscii}} escreve os números: `&#233;` ou `&#xE9;`. {#setting.format}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## Pela nova guia {#new-tab}

{{facts.newTab}}

## Perguntas e respostas {#faq}

### Quais caracteres ela escapa? {#faq.which}

{{ui:options.encode}} sempre troca `&` por `&amp;`, `<` por `&lt;`, `>` por `&gt;`, `"` por `&quot;` e `'` por
`&#39;`: `<` abre uma tag, `&` abre uma referência, e as aspas encerram o valor de um atributo
([MDN: Character reference](https://developer.mozilla.org/en-US/docs/Glossary/Character_reference)). Todos os outros
caracteres ficam como estão. Com {{ui:scopes.nonAscii}}, todo caractere fora do ASCII também vira número, para uma
página ou um e-mail que precise continuar em ASCII puro; os controles U+0080–U+009F ficam como estão, e uma nota os
conta, porque o HTML não tem referência para eles.

### Por que `&#39;` e não `&apos;`? {#faq.apos}

`&apos;` não existe no HTML 4 ([HTML 4.01, character entity references](https://www.w3.org/TR/html401/sgml/entities.html)),
enquanto o XML o tem ([XML 1.0, seção 4.6](https://www.w3.org/TR/xml/#sec-predefined-ent)); `&#39;` é lido por todo HTML
e XML. Além desses cinco, {{ui:options.encode}} escreve números, nunca nomes: um caractere costuma ter vários nomes, e um
número é lido igualmente pelo HTML e pelo XML. {{ui:options.decode}} também lê `&apos;`.

### O resultado é seguro para colocar em uma página? {#faq.safe}

No texto de um elemento e no valor de um atributo entre aspas duplas ou simples, sim: os cinco caracteres que o HTML
trata como marcação são todos substituídos, então o texto não consegue abrir uma tag, iniciar uma referência nem
encerrar o valor. A ferramenta não sabe para onde o texto vai e escapa apenas para esses dois lugares.

### Por que `&copy 2024` é decodificado sem ponto e vírgula? {#faq.semicolon}

Os navegadores leem 106 nomes antigos sem o ponto e vírgula, e {{ui:options.decode}} lê o texto como o navegador lê o
texto de uma página: `&copy 2024` é `© 2024`, e `&notin` é `¬in`, o nome antigo mais longo que cabe. Os outros nomes
precisam do ponto e vírgula: `&hellip` fica como está. Assim, um link escrito no texto da página como `?a=1&copy=2` é
lido como `?a=1©=2`: escreva `&` em um endereço como `&amp;`.

### Por que uma referência fica como está? {#faq.unknown}

{{ui:options.decode}} conhece todas as referências nomeadas do HTML Standard, 2.125 nomes. Um nome que ela não conhece
é mantido como foi escrito, e uma nota abaixo do resultado o lista. Os nomes diferenciam maiúsculas de minúsculas:
`&eacute;` é `é`, `&Eacute;` é `É`, e `&EACUTE;` não é um nome. Um erro de grafia como `&nbps;` também fica.

### Por que ainda vejo `&amp;` depois de decodificar? {#faq.again}

O texto foi escapado duas vezes: `&amp;amp;` é decodificado uma vez, como faz o navegador, para `&amp;`. Cole o resultado
em {{ui:panes.input}} e decodifique de novo. No sentido contrário, se você codifica um texto que já tem referências, a
ferramenta diz {{ui:notes.encodedAgain}}

### Qual é a diferença entre {{ui:formats.decimal}} e {{ui:formats.hex}}? {#faq.numbers}

Apenas a forma de escrever o número: `é` é `&#233;` em {{ui:formats.decimal}} e `&#xE9;` em {{ui:formats.hex}}, sem
zeros à esquerda e com letras maiúsculas. Os dois significam o mesmo caractere
([MDN: Character reference](https://developer.mozilla.org/en-US/docs/Glossary/Character_reference)). Um caractere fora do
Plano Multilíngue Básico, como um emoji, é uma única referência, nunca as duas metades de um par de surrogates.

### Por que `&#150;` é decodificado como um traço? {#faq.c1}

Um número de 128 a 159 é lido como o caractere do Windows-1252 com esse código, como o navegador o lê (os cinco códigos
que o Windows-1252 deixa vazios continuam controles): `&#128;` é `€` e `&#150;` é `–`. Um número que não é um
caractere — 0, um surrogate ou um acima de U+10FFFF — vira `�`.

### O texto que eu colo é enviado para algum lugar? {#faq.sent}

Não. A ferramenta codifica e decodifica na aba do navegador, seu código não faz nenhuma requisição de rede, e a tabela
de nomes vem com a extensão, então ela funciona offline. Com o Pro, o histórico guarda o texto e o resultado neste
navegador, em texto claro: uma senha mestra não os criptografa.

### Qual o tamanho máximo de texto? {#faq.limits}

Até {{facts.limits.MAX_INPUT}} caracteres; acima disso, a ferramenta diz {{ui:errors.tooLarge max=MAX_INPUT}} Até
{{facts.limits.LIVE_INPUT}} caracteres o resultado acompanha cada alteração; um texto maior é processado um instante
depois que você para de digitar.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
