---
title: Imagem em Base64 e decodificador de data URI
description: 'Transforme uma imagem em data URI, Base64, tag img ou url() de CSS, e um data URI de volta em imagem que você vê e salva. Nada sai do seu computador.'
draft: true
keywords: [imagem para base64, base64 para imagem, data uri, png para base64, svg para data uri, css background base64]
params:
  keyphrases: [imagem para base64, base64 para imagem]
---

# Codificador Base64 de imagens e decodificador de data URI

{{facts.summary}}

{{media.demo}}

O Base64 Image coloca um ícone ou uma imagem em HTML, CSS ou JSON como texto, e mostra a imagem escondida em um data
URI. Ele aceita PNG, JPEG, GIF, WebP, AVIF, BMP, ICO e SVG.

Ele funciona na guia do navegador, offline. A imagem é lida no seu computador e nunca é enviada a lugar nenhum, e a
ferramenta nunca busca um endereço.

## Como funciona {#how}

No modo {{ui:options.encode}}, solte uma imagem na página, cole-a ou pressione {{ui:drop.choose}}. A ferramenta
identifica o formato pelos bytes, não pelo nome do arquivo, e mostra uma prévia com o tipo, as dimensões, o tamanho e o
comprimento do Base64. {{ui:panes.result}} guarda a imagem na forma escolhida em {{ui:options.output}}.

No modo {{ui:options.decode}}, cole um data URI ou um Base64 puro; um `url(…)` de CSS ou uma tag `<img>` com o seu `src`
também funciona. A ferramenta mostra a imagem com os mesmos dados. Quando o data URI declara um tipo diferente do dos
bytes, ela avisa. {{ui:buttons.saveImage}} salva a imagem com a extensão certa, {{ui:buttons.copyDataUri}} a copia como
data URI com o tipo verdadeiro, e {{ui:buttons.copyImage}} copia a própria imagem.

Um SVG é mostrado como imagem: os scripts dele não são executados e os links não são carregados. Se ele tiver algum,
uma observação avisa que eles podem ser executados quando o arquivo salvo for aberto em um navegador.

## Passo a passo {#steps}

### Colocar um ícone no CSS {#tour.main}

1. Escolha uma imagem: ela é mostrada com o tipo, o tamanho e o data URI. {#step.main.image}
2. Em {{ui:options.output}}, CSS url() envolve o data URI para uma folha de estilo. {#step.main.css}
3. {{kit:copy.copy}} copia o resultado. {#step.main.copy}

### Ver a imagem de um data URI {#tour.decode}

{{media.shot.declared}}

1. {{ui:options.decode}} aceita um data URI ou Base64. {#step.decode.mode}
2. Cole um data URI: a imagem é mostrada, e um tipo declarado errado é apontado. {#step.decode.paste}

## Configurações {#settings}

{{facts.settings}}

- {{ui:options.encode}} transforma uma imagem em texto; {{ui:options.decode}} transforma texto de volta em imagem.
  {#setting.mode}
- Como {{ui:panes.result}} guarda a imagem: um data URI, só o Base64, uma tag HTML `<img>` com largura e altura, ou um
  `url()` de CSS. {#setting.form}
- Para Base64 puro: uma só linha, ou linhas de 64 ou 76 caracteres. {#setting.lineLength}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## Da nova guia {#new-tab}

{{facts.newTab}}

## Perguntas e respostas {#faq}

### Como coloco uma imagem em Base64 em HTML ou CSS? {#faq.embed}

No modo {{ui:options.encode}}, escolha a imagem e depois a forma em {{ui:options.output}}. HTML `<img>` resulta em
`<img src="data:image/png;base64,…" width="…" height="…" alt="">`, com largura e altura lidas da imagem (omitidas quando
a imagem não as informa). CSS `url()` resulta em `url("data:…")` para uma folha de estilo. Os dois levam um data URI, a
imagem escrita dentro do endereço
([MDN: data: URLs](https://developer.mozilla.org/en-US/docs/Web/URI/Reference/Schemes/data)). Para um SVG como
`background-image` ou `mask-image` do CSS, há também {{tool:svg-to-css}}.

### Como vejo a imagem de um data URI? {#faq.decode}

No modo {{ui:options.decode}}, cole o data URI, um Base64 puro, um `url(…)` de CSS ou uma tag `<img>` inteira. A
ferramenta mostra a imagem com o tipo, as dimensões e o tamanho. {{ui:buttons.saveImage}} a salva com a extensão do tipo
real, {{ui:buttons.copyDataUri}} a copia como data URI com esse tipo, e {{ui:buttons.copyImage}} copia a imagem como PNG.
Quando o data URI declara um tipo diferente do dos bytes, como `image/gif` para um PNG, uma observação avisa.

### Que formatos de imagem ela aceita? {#faq.formats}

PNG, JPEG, GIF, WebP, AVIF, BMP, ICO e SVG, identificados pelos bytes e nunca pelo nome: um JPEG chamado logo.png é um
JPEG. TIFF e HEIC são recusados pelo nome, porque o Chrome não consegue mostrá-los. Qualquer outra coisa, um PDF ou
texto simples, é {{ui:errors.notAnImage}}. {{tool:base64-file}} aceita um arquivo de qualquer tipo.

### É seguro abrir um SVG de um data URI? {#faq.svg}

Aqui, sim: a ferramenta mostra um SVG apenas como imagem, onde um navegador não executa nenhum script e não carrega nenhum
arquivo externo ([MDN: SVG as an image](https://developer.mozilla.org/en-US/docs/Web/SVG/Guides/SVG_as_an_image)). Os
testes da extensão colam SVGs hostis e conferem que nenhum script é executado e nenhuma requisição sai do navegador.
Aberto como documento, o arquivo salvo pode agir; se o SVG tem scripts ou referências externas, a ferramenta avisa:
{{ui:messages.activeSvg}}

### Minha imagem é enviada para algum lugar? {#faq.sent}

Não. A imagem é lida na guia do navegador, e o código da ferramenta não faz nenhuma requisição de rede, então funciona
offline também. Um endereço colado no modo {{ui:options.decode}} não é buscado: {{ui:errors.address}} Com o Pro, o
histórico guarda a imagem de até 1 MiB neste navegador, com o tipo, o tamanho, as dimensões e a forma de saída, sem
criptografia. Ele nunca guarda o nome do arquivo nem o texto Base64.

### Por que o Base64 é maior que a imagem? {#faq.size}

O Base64 escreve cada 3 bytes como 4 caracteres ([RFC 4648, section 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)),
então é cerca de um terço mais longo que o arquivo: um PNG de 78 bytes tem 104 caracteres. A ferramenta mostra os dois,
{{ui:facts.size}} e {{ui:facts.base64Length}}. O padrão de data URI diz que o esquema só é útil para valores curtos
([RFC 2397, section 2](https://www.rfc-editor.org/rfc/rfc2397.html#section-2)).

### O que significam as mensagens de erro? {#faq.messages}

- {{ui:errors.noComma}}: a entrada começa com `data:`, mas nada separa o tipo dos dados.
- {{ui:errors.noSrc}}
- Um caractere inválido, entre aspas, com a linha e a coluna: ele não está em nenhum alfabeto Base64. Espaços e quebras
  de linha são ignorados. {{ui:errors.misplacedPadding}} e {{ui:errors.oneTooMany}} significam que o Base64 foi cortado
  ou tem caracteres a mais ([RFC 4648, section 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)).
- {{ui:errors.notAnImage}}: os bytes não são de nenhum dos formatos que ela aceita.
- {{ui:preview.damaged}} O tipo foi reconhecido, mas o navegador não conseguiu desenhar a imagem.
- Sem prévia para uma imagem cujo cabeçalho declara mais de {{facts.limits.MAX_PREVIEW_PIXELS}} pixels: um arquivo
  pequeno pode declarar um tamanho enorme, e decodificá-lo exigiria gigabytes. A mensagem informa o tamanho que o
  cabeçalho declara.

### Que tamanho de imagem ela aceita? {#faq.limits}

Um arquivo de até {{facts.limits.MAX_IMAGE_BYTES}} bytes para codificar, e até {{facts.limits.MAX_INPUT_CHARS}}
caracteres para decodificar; uma entrada mais longa diz {{ui:messages.inputTooLarge max=MAX_INPUT_CHARS}} Até
{{facts.limits.LIVE_INPUT_CHARS}} caracteres são decodificados enquanto você digita, uma entrada mais longa logo depois
que você para.

### Que Base64 ela escreve e lê? {#faq.standard}

Ela escreve o alfabeto padrão com preenchimento ([RFC 4648, section 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)),
e o data URI com o tipo que os bytes têm ([RFC 2397](https://www.rfc-editor.org/rfc/rfc2397.html)).
{{ui:options.lineLength}} corta apenas o Base64 puro: um data URI, uma tag `<img>` e um `url()` ficam em uma só linha.
Ela lê tanto o alfabeto padrão quanto o seguro para URL, com ou sem preenchimento e quebras de linha, e um data URI
escrito com escapes de porcentagem em vez de Base64.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
