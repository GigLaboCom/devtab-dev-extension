---
title: 'Formatador de código: JavaScript, CSS, HTML'
description: 'Formate JavaScript, TypeScript, CSS, HTML, XML, Markdown e YAML em uma guia do navegador com o Prettier. Os erros indicam a linha; o código nunca é enviado.'
draft: true
keywords: [formatador de código, formatador prettier, formatador javascript, formatador css, formatador html, formatador xml, embelezar código]
params:
  keyphrases: [formatador de código, formatador prettier]
---

# Formatador de código para JavaScript, CSS, HTML, XML e mais

{{facts.summary}}

{{media.demo}}

O Code Formatter organiza código que veio em uma só linha ou no estilo de outra pessoa. Oito das suas linguagens são
formatadas pelo Prettier, e o XML pelo impressor próprio da ferramenta, depois de uma verificação rigorosa de boa
formação. Ele roda na guia do navegador e funciona offline: o código nunca é enviado a lugar nenhum.

Ele muda o layout, não o significado. No XML, um elemento com texto fica em uma só linha, porque uma quebra de linha ali
mudaria o texto.

## Como funciona {#how}

Cole ou digite o código em {{ui:panes.code}}, ou abra um arquivo com {{ui:options.openFile}}. Com
{{ui:options.language}} em {{ui:options.auto}}, a ferramenta reconhece a linguagem pelo texto e a indica na lista. O
resultado aparece em {{ui:panes.formatted}}. Quando o código não é interpretado, a linha abaixo dele informa a linha e a
coluna do primeiro erro; pressione o erro para levar o cursor até lá.

Código de até {{facts.limits.LIVE_INPUT}} caracteres é formatado logo depois que você para de digitar, e na hora quando
uma opção muda. Código maior espera por {{ui:options.run}} (Ctrl+Enter), e {{ui:options.cancel}} o interrompe. Cada
linguagem tem o seu limite superior; código acima dele é recusado. O trabalho acontece em um worker em segundo plano,
então a página continua respondendo.

Abaixo da lista de linguagens, uma segunda linha mostra apenas as opções da linguagem escolhida. {{kit:copy.copy}} e
{{ui:buttons.save}} levam o resultado; um arquivo salvo recebe a extensão da linguagem.

## Passo a passo {#steps}

### Pôr uma função no estilo do seu projeto {#tour.main}

1. Cole um código. {{ui:options.auto}} reconhece JavaScript, e o código é formatado na hora. {#step.main.paste}
2. Escolha aspas {{ui:options.quoteSingle}}: as strings mudam, mais nada. {#step.main.quotes}
3. Desative {{ui:options.semicolons}}: as instruções terminam sem eles. {#step.main.semicolons}

### Encontrar um erro de sintaxe {#tour.error}

{{media.shot.error}}

1. Um erro de sintaxe é indicado com a linha e a coluna. Pressione-o para levar o cursor até lá. {#step.error.paste}

### Indentar XML {#tour.xml}

1. XML em uma só linha: cada elemento abre uma linha, e um elemento com texto fica inteiro. {#step.xml.paste}
2. Escolha {{ui:options.spaces4}} em {{ui:options.indent}}. {#step.xml.indent}

## Configurações {#settings}

{{facts.settings}}

A ferramenta guarda um só conjunto de opções para todas as linguagens: {{ui:options.quotes}} escolhidas para JavaScript
valem também para CSS.

- {{ui:options.auto}} reconhece a linguagem pelo início do texto. Escolha uma linguagem quando a ferramenta não
  conseguir distinguir, ou para formatar o texto como se fosse outra. {#setting.language}
- Quanto cada nível é indentado. O YAML não permite tabulações: com {{ui:options.tab}} escolhida, o YAML recebe 2
  espaços. {#setting.indent}
- A largura dentro da qual o Prettier mantém as linhas quando pode. O XML não tem largura de linha. {#setting.lineWidth}
- JavaScript e TypeScript: terminar as instruções com ponto e vírgula. {#setting.semi}
- Strings com aspas {{ui:options.quoteDouble}} ou {{ui:options.quoteSingle}}: JavaScript, TypeScript, CSS, SCSS, LESS e
  YAML. {#setting.singleQuote}
- JavaScript e TypeScript, em uma lista que ocupa várias linhas: uma vírgula depois do último item onde a sintaxe
  permitir ({{ui:options.trailingAll}}), só em arrays e objetos ({{ui:options.trailingEs5}}), ou nunca
  ({{ui:options.trailingNone}}). {#setting.trailingComma}
- HTML: como os espaços entre as tags são tratados. {{ui:options.whitespaceCss}} segue o display CSS de cada elemento,
  {{ui:options.whitespaceStrict}} considera todo espaço significativo, {{ui:options.whitespaceIgnore}} os trata como
  layout. {#setting.whitespace}
- Markdown: se as linhas longas de texto são quebradas na largura da linha, unidas ou mantidas como escritas.
  {#setting.proseWrap}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## Da nova guia {#new-tab}

{{facts.newTab}}

## Perguntas e respostas {#faq}

### Que linguagens ela consegue formatar? {#faq.languages}

JavaScript (JSX incluído), TypeScript (TSX incluído), CSS, SCSS, LESS, HTML, Markdown e YAML, com o Prettier, e XML com o
impressor próprio da ferramenta. No HTML, o código dentro de `<script>`, `<style>` e de atributos `style` também é
formatado. No Markdown, os blocos de código ficam como escritos. O JSON não é uma das linguagens dela: {{tool:json}} o
formata.

### Por que ela não reconhece o meu código? {#faq.undetected}

Com {{ui:options.language}} em {{ui:options.auto}}, a ferramenta olha o início do texto. Quando não reconhece nenhuma das
suas linguagens, ela diz {{ui:status.undetected}} Escolha a linguagem na lista, e o código é formatado como essa
linguagem. O JSON recebe a mesma mensagem: esta ferramenta o deixa para {{tool:json}}.

### Como encontro um erro de sintaxe? {#faq.errors}

Quando o código não é interpretado, a linha abaixo dele informa a linha e a coluna do primeiro erro com a mensagem do
analisador, como `Unexpected token` em JavaScript ou `unclosed tag: b` em XML. Pressione-a para levar o cursor até lá. O
HTML é lido pelas regras do HTML, não do XML: `<div><p>x</div>` não é um erro, e o resultado é `<div><p>x</p></div>`.

### Por que ela diz "undefined entity" no XML? {#faq.entity}

Uma entidade como `&nbsp;` não está definida no XML, que tem apenas cinco entidades nomeadas: `&amp;`, `&lt;`, `&gt;`,
`&apos;` e `&quot;` ([XML 1.0, section 4.6](https://www.w3.org/TR/xml/#sec-predefined-ent)). `&nbsp;` é do HTML. Escreva
`&#160;`, ou declare a entidade no DOCTYPE, entre os colchetes dele: a ferramenta conhece as entidades declaradas ali.
Antes de imprimir, a ferramenta confere se o XML é bem formado
([XML 1.0, section 2.1](https://www.w3.org/TR/xml/#sec-well-formed)); ela não o valida contra um DTD.

### Por que um elemento com texto fica em uma só linha? {#faq.xml}

Porque uma quebra de linha dentro dele mudaria o texto: um processador XML passa à aplicação todo caractere que não é
marcação ([XML 1.0, section 2.10](https://www.w3.org/TR/xml/#sec-white-space)). Um elemento que só contém outros
elementos recebe um filho por linha, um nível mais fundo. Um elemento com texto, CDATA ou `xml:space="preserve"` fica em
uma só linha com o conteúdo como escrito, e os espaços dentro do texto são mantidos.

### Posso usar aspas simples em JavaScript e aspas duplas em CSS? {#faq.quotes}

Não. A ferramenta guarda um só conjunto de opções para todas as linguagens, então {{ui:options.quotes}} escolhidas para
JavaScript valem também para CSS, SCSS, LESS e YAML. Escolher {{ui:options.quoteSingle}} muda as aspas das strings, mais
nada.

### O que significam as opções de {{ui:options.trailingCommas}}? {#faq.trailing}

Elas valem para JavaScript e TypeScript, e só para uma lista quebrada em várias linhas; uma lista que cabe em uma só
linha não recebe vírgula final. {{ui:options.trailingAll}} coloca uma vírgula depois do último item onde a sintaxe
permitir, inclusive nos argumentos de uma chamada de função. {{ui:options.trailingEs5}} a coloca apenas em arrays e
objetos. {{ui:options.trailingNone}} nunca a coloca.

### Por que o YAML recebe espaços quando escolho {{ui:options.tab}}? {#faq.yaml}

O YAML não permite tabulações na indentação ([YAML 1.2.2, section 6.1](https://yaml.org/spec/1.2.2/#61-indentation-spaces)).
Com {{ui:options.tab}} escolhida, o YAML é indentado com {{ui:options.spaces2}}, e a sua escolha continua valendo para
as outras linguagens.

### O código que eu colo é enviado a algum lugar? {#faq.sent}

Não. A ferramenta formata na guia do navegador, e o código dela não faz nenhuma requisição de rede, então funciona
offline também. Os módulos do Prettier acompanham a ferramenta e são carregados dela, apenas para a linguagem que você
formata. Com o Pro, o histórico guarda o código, a linguagem, as opções e o resultado neste navegador, em claro como
escritos, segredos incluídos: uma senha mestra não os criptografa.

### Que tamanho de arquivo ela consegue formatar? {#faq.limits}

Até {{facts.limits.LIVE_INPUT}} caracteres, o código é formatado logo depois que você para de digitar. Código maior
espera: {{ui:status.large}} Cada linguagem tem o seu limite superior, menor para Markdown e LESS, cuja formatação fica
lenta mais depressa conforme o código cresce; acima dele a ferramenta diz quanto aceita. Uma formatação que demora demais
é interrompida, e um código com aninhamento fundo demais diz {{ui:status.tooDeep}}

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
