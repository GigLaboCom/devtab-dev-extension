---
title: Visualizador Markdown com prévia
description: 'Visualizador Markdown para ver a renderização: títulos, tabelas, código, listas de tarefas. Nada é carregado nem executado, e o texto não sai do seu computador.'
keywords: [visualizador markdown, prévia de markdown, visualizador de markdown, markdown para html, prévia de readme, prévia gfm, editor de markdown]
params:
  keyphrases: [prévia de markdown, markdown para html]
---

# Visualizador Markdown: prévia offline e segura

{{facts.summary}}

{{media.demo}}

A ferramenta Markdown Preview mostra como fica um README, a descrição de um pull request ou uma resposta antes de você
enviar: títulos, listas, tabelas, código, citações, links e listas de tarefas.

A prévia não carrega nada e não executa nada. Uma imagem não é buscada, um script não é executado, e um link só abre quando
você clica nele, em uma nova guia. O texto fica na guia do navegador, e a ferramenta funciona offline.

## Como funciona {#how}

Digite ou cole Markdown à esquerda. A prévia à direita acompanha cada edição. Um texto com mais de
{{facts.limits.LIVE_INPUT}} caracteres é desenhado um instante depois que você para de digitar, em um worker em segundo
plano, para que a página continue respondendo. A ferramenta aceita até {{facts.limits.MAX_INPUT}} caracteres.

No lugar de uma imagem, a prévia desenha uma moldura com o texto da imagem; passe o mouse sobre ela para ver o endereço que
não foi carregado. Um link para outro arquivo de um repositório, como `./CONTRIBUTING.md`, é mostrado mas não abre. O HTML
escrito dentro do Markdown é mostrado como texto, e não executado.

{{ui:panes.copyHtml}} copia o HTML da prévia como foi desenhado, para colar em um e-mail ou em um CMS.

## Passo a passo {#steps}

### Ver a prévia de um README e copiar o seu HTML {#tour.main}

1. Cole Markdown: a prévia o desenha na hora. {#step.main.paste}
2. A imagem não é carregada: uma moldura mostra o texto dela. {#step.main.image}
3. {{ui:panes.copyHtml}} copia o HTML da prévia. {#step.main.copy}

### HTML dentro do Markdown {#tour.raw}

{{media.shot.raw-html}}

1. Tags HTML no Markdown são mostradas como texto, e não executadas. {#step.raw.paste}
2. O HTML copiado também as tem como texto. {#step.raw.copy}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## Use como extensão do Chrome {#extension}

O DevTab.Dev é uma extensão para Chrome, Edge e Firefox, e esta prévia de Markdown é uma de suas ferramentas. Instalada pela Chrome Web Store, pelo Microsoft Edge Add-ons ou pelo Firefox Add-ons, ela abre em uma guia do navegador sem este site, funciona offline e mantém o Markdown no seu computador.

## Perguntas e respostas {#faq}

### Que Markdown ele segue? {#faq.flavour}

[CommonMark 0.31.2](https://spec.commonmark.org/0.31.2/), com tabelas, tachado com dois til (`~~texto~~`) e listas de
tarefas do [GitHub Flavored Markdown](https://github.github.com/gfm/). Um endereço com `https://` ou `http://` e um
endereço de e-mail viram links; `www.example.com` sem esquema continua texto. Os testes da ferramenta executam todos os
exemplos da especificação CommonMark: eles são renderizados como a especificação diz, exceto onde a ferramenta mostra o
HTML como texto, desenha uma imagem como uma moldura ou faz um link de um endereço. Notas de rodapé, matemática, diagramas,
ids de títulos e cores no código não são suportados: uma marca de nota de rodapé como `[^1]` aparece como um link que não
abre, e um bloco delimitado guarda a sua linguagem só como uma classe.

### Por que uma quebra de linha simples é ignorada? {#faq.breaks}

Dentro de um parágrafo, uma quebra de linha simples é uma quebra suave e aparece como um espaço
([CommonMark, quebras de linha suaves](https://spec.commonmark.org/0.31.2/#soft-line-breaks)). Para quebrar a linha,
termine-a com dois espaços ou uma barra invertida ([quebras de linha duras](https://spec.commonmark.org/0.31.2/#hard-line-breaks));
uma linha vazia começa um novo parágrafo. `<br>` é HTML, e a prévia o mostra como texto.

### Por que minha tabela não aparece como tabela? {#faq.tables}

Uma tabela precisa de uma linha de cabeçalho e, logo abaixo dela, de uma linha delimitadora como `|---|---|` com tantas
células quanto o cabeçalho
([GitHub Flavored Markdown, tabelas](https://github.github.com/gfm/#tables-extension-)). Sem a linha delimitadora, ou com
outro número de células nela, as linhas continuam um parágrafo. As barras verticais nas pontas de uma linha podem ser
omitidas, dois-pontos na linha delimitadora alinham uma coluna, e aqui uma tabela pode vir logo depois de uma linha de texto,
sem linha vazia entre elas. Uma barra vertical dentro de uma célula se escreve `\|`, também no código. Uma célula não pode
conter uma quebra de linha: `<br>` aparece como texto.

### Por que meu título ou minha lista não aparece? {#faq.blocks}

- `#Título` é texto: um título precisa de um espaço depois do `#`
  ([CommonMark, títulos ATX](https://spec.commonmark.org/0.31.2/#atx-headings)).
- Uma lista numerada que começa logo depois de uma linha de texto deve começar com `1.`; um `2.` ali faz parte do parágrafo
  ([CommonMark, listas](https://spec.commonmark.org/0.31.2/#lists)).
- Um item aninhado é recuado até onde vai o texto do item acima dele, dois espaços sob `- `; com um espaço ele é o próximo
  item da mesma lista ([CommonMark, itens de lista](https://spec.commonmark.org/0.31.2/#list-items)).

### Por que as imagens não aparecem? {#faq.images}

A prévia não carrega nada, então abrir um texto nunca contata um servidor. No lugar de uma imagem ela desenha uma moldura
com o texto alternativo da imagem; passe o mouse sobre a moldura para ver o endereço que não foi carregado. O tamanho de uma
imagem também não pode ser definido: a tag `<img>` que o definiria é HTML, mostrado como texto.

### Por que meu HTML aparece como texto? {#faq.html}

O HTML escrito dentro do Markdown nunca é executado, então um texto colado não pode executar um script nem carregar nada. Uma
tag, um comentário `<!-- … -->`, `<details>` ou `<br>` aparece como o texto que você escreveu. O CommonMark permite esse HTML
([blocos HTML](https://spec.commonmark.org/0.31.2/#html-blocks)); esta prévia o desliga de propósito.

### Por que um link não abre? {#faq.links}

Só links `https:`, `http:` e `mailto:` abrem, em uma nova guia, quando você clica neles. Um link para outro arquivo de um
repositório, como `./CONTRIBUTING.md`, e um link para um título, como `#install`, são mostrados mas não abrem; passe o mouse
para ver o endereço. Um link `javascript:` ou `data:` continua como o texto que você escreveu.

### O que {{ui:panes.copyHtml}} copia? {#faq.copy}

O HTML da prévia como foi desenhado: só os elementos e atributos que a prévia mantém, links com `target="_blank"` e
`rel="noopener noreferrer"`, imagens como molduras e o alinhamento de colunas como classes em vez de estilos. Ele está pronto
para colar em um e-mail ou em um CMS.

### Que tamanho de texto ele aceita? {#faq.limits}

Até {{facts.limits.MAX_INPUT}} caracteres; um texto maior: {{ui:errors.tooLarge max=MAX_INPUT}} Até
{{facts.limits.LIVE_INPUT}} caracteres a prévia acompanha cada edição; um texto mais longo é desenhado
{{facts.limits.SETTLE_MS}} ms depois que você para de digitar, em um worker em segundo plano.

### Meu texto é enviado a algum lugar? {#faq.sent}

Não. A prévia é desenhada na guia do navegador, o código da ferramenta não faz nenhuma requisição de rede, não carrega
nenhuma imagem e não executa nenhum script, e funciona offline. Com o Pro, o histórico guarda neste navegador o Markdown,
em texto aberto: uma senha mestra não o criptografa.

### Existe uma prévia de Markdown como extensão do Chrome? {#faq.extension}

Sim: o DevTab.Dev. Adicione-o ao Chrome pela Chrome Web Store, ao Edge pelo Microsoft Edge Add-ons ou ao Firefox pelo Firefox Add-ons, e a mesma prévia de Markdown abre na nova guia, offline, sem enviar nada para lugar nenhum.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
