---
title: Prévia de HTML sem scripts
description: 'Veja como um HTML colado fica com seus estilos: um e-mail, um template, uma resposta de servidor. Scripts nunca rodam e nada é carregado da rede.'
draft: true
keywords: [prévia de html, visualizador de html, renderizar html, prévia de e-mail html, visualizar e-mail html, ver html]
params:
  keyphrases: [prévia de html, visualizador de html]
---

# Prévia de HTML sem scripts

{{facts.summary}}

{{media.demo}}

A ferramenta Prévia de HTML mostra como um trecho de HTML fica com seus estilos: parte de um e-mail, um template, um
pedaço de página, a resposta de um servidor. Funciona na aba do navegador: o HTML nunca é enviado a lugar nenhum, e nada
do que ele cita é carregado.

## Como funciona {#how}

Cole ou digite HTML à esquerda. A prévia à direita acompanha cada alteração. Ela mantém os estilos do próprio HTML — um
elemento `<style>` e atributos `style` — e deixa de fora tudo o que rodaria ou carregaria algo:

- scripts e manipuladores de eventos são removidos;
- uma imagem aparece como uma moldura com o texto do `alt` e o tamanho de `width` e `height`;
- folhas de estilo externas, `@import` e `url(…)` em CSS não são carregados;
- frames e objetos incorporados são removidos, e as fontes de mídia não são carregadas;
- um link só abre com um clique, em uma nova guia, e apenas para endereços `http`, `https` e `mailto`.

A linha acima da prévia diz o que não foi mostrado. A prévia é um frame isolado em sandbox, sem scripts, com uma
política que não deixa nada carregar; mesmo que algo escapasse da verificação, não conseguiria rodar.

{{ui:options.copy}} copia o HTML verificado como um único documento: o que a prévia mostra, sem scripts e manipuladores,
com as molduras de imagem no lugar das imagens.

Uma entrada de até {{facts.limits.LIVE_INPUT}} caracteres é desenhada a cada alteração; uma maior, um instante depois
que você para de digitar. A ferramenta aceita até {{facts.limits.MAX_INPUT}} caracteres.

## Passo a passo {#steps}

### Ver um e-mail {#tour.main}

1. Cole o HTML. A prévia mantém os estilos; a linha acima diz o que ficou de fora. {#step.main.paste}
2. Uma {{ui:options.width}} menor mostra como o layout fica no celular. {#step.main.width}
3. {{ui:options.copy}} copia o HTML verificado, sem script e com moldura no lugar da imagem.
   {#step.main.copy}

## Configurações {#settings}

{{facts.settings}}

- A largura da prévia. {{ui:options.fit}} usa a largura da coluna; uma largura fixa maior que a coluna rola para o
  lado. {#setting.width}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## Pela nova guia {#new-tab}

{{facts.newTab}}

## Perguntas e respostas {#faq}

### É seguro colar HTML aqui? {#faq.safe}

Sim: a ferramenta foi feita para mostrar HTML em que você não confia. Três camadas ficam entre ele e o seu navegador.
Primeiro, a ferramenta verifica o HTML e remove scripts, manipuladores de eventos, frames e objetos, e todo atributo que
carregaria ou enviaria algo. Depois, a prévia é um [iframe com sandbox](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe#sandbox)
que permite apenas `allow-same-origin`, para que a página possa colocar nele o HTML verificado, e `allow-popups` com
`allow-popups-to-escape-sandbox`, para que um link abra em uma guia normal. Sem `allow-scripts`, nada no frame roda;
sem `allow-forms`, nenhum formulário é enviado. Por fim, o frame tem a sua própria
[Content Security Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy),
`default-src 'none'`: nenhum script, folha de estilo, imagem, fonte, mídia, frame ou conexão pode ser carregado. Mesmo
que algo escapasse da verificação, não poderia rodar nem carregar. O HTML nunca é enviado a lugar nenhum, e a
ferramenta funciona offline. Com o Pro, o histórico guarda em texto claro o HTML que você digitou ou colou: uma senha
mestra não o criptografa.

### A prévia carrega imagens, fontes ou qualquer outra coisa da rede? {#faq.load}

Não. Uma imagem, inclusive uma escrita como endereço `data:`, aparece como uma moldura tracejada com o texto do `alt` e
o tamanho de `width` e `height`; passe o mouse sobre a moldura para ver o endereço que não foi carregado. Folhas de
estilo externas, `@import`, `url(…)` em CSS, as fontes de `@font-face`, as fontes de vídeo e áudio, frames e objetos
ficam de fora; uma fonte instalada no seu computador continua sendo usada pelo nome. Um link não carrega nada até você
clicar. A linha acima da prévia conta o que não foi mostrado, e a linha abaixo diz: {{ui:hint}}

### Por que o meu JavaScript não roda? {#faq.scripts}

A ferramenta mostra o HTML sem executá-lo: elementos `<script>` e manipuladores `on…` são removidos e contados na linha
acima da prévia, e um link `javascript:` não abre. Botões e campos permanecem, e você pode digitar em um campo, mas um
formulário nunca é enviado: seu `action` é removido, e um clique que o enviaria é retido.

### Por que meus estilos não são aplicados? {#faq.css}

Elementos `<style>` e atributos `style` são mantidos e aplicados. Uma folha de estilo ligada com
`<link rel="stylesheet">` ou `@import` não é carregada, então suas regras não aparecem; um CSS colado em um elemento
`<style>` funciona. Uma declaração ou regra que contenha `url(…)`, `image-set()` ou outra forma de carregar algo é
removida inteira, e o resto é mantido como foi escrito. O CSS é lido como um navegador o lê, pela
[CSS Syntax Level 3](https://www.w3.org/TR/css-syntax-3/), então um endereço escondido atrás de um escape também é
encontrado. A prévia é uma página clara, qualquer que seja o tema do DevTab.Dev, como um navegador mostra HTML sem
estilos.

### Quais links abrem? {#faq.links}

Links para endereços `http`, `https` e `mailto` abrem com um clique, em uma nova guia, sem opener e sem referrer.
Qualquer outro link — um endereço relativo, uma âncora como `#top`, um endereço `javascript:` — aparece como texto que
não abre; passe o mouse para ver o endereço. Esses links são contados na linha acima da prévia.

### Um e-mail ficará igual ao de um cliente de e-mail? {#faq.clients}

A prévia é o seu navegador desenhando o HTML com os próprios estilos; ela não imita nenhum cliente de e-mail. Uma
{{ui:options.width}} menor mostra o layout na largura de um celular: as media queries do HTML acompanham a largura da
prévia.

### O que {{ui:options.copy}} copia? {#faq.copy}

O HTML verificado como um único documento: `<!doctype html>`, um elemento `<style>` com as folhas de estilo e o corpo
com seus atributos `style` — o que a prévia mostra, sem scripts e manipuladores, com as molduras de imagem no lugar das
imagens. Um comentário que contenha marcação, como um comentário condicional para o Outlook, fica de fora.

### Qual o tamanho máximo de HTML? {#faq.limits}

Até {{facts.limits.MAX_INPUT}} caracteres; acima disso, a ferramenta diz {{ui:errors.tooLarge max=MAX_INPUT}} Até
{{facts.limits.LIVE_INPUT}} caracteres, a prévia acompanha cada alteração; uma entrada maior é desenhada
{{facts.limits.SETTLE_MS}} ms depois que você para de digitar. Elementos aninhados além de {{facts.limits.MAX_DEPTH}}
níveis: {{ui:errors.tooDeep max=MAX_DEPTH}}

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
