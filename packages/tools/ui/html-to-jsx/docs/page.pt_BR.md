---
title: Conversor de HTML para JSX
description: 'Converta HTML ou SVG em JSX para React: className, htmlFor, objetos de estilo, tags autofechadas e manipuladores. Funciona em uma aba do navegador, offline.'
draft: true
keywords: [html para jsx, html para react, converter html em jsx, svg para jsx, conversor jsx, classname]
params:
  keyphrases: [html para jsx, svg para jsx]
---

# Conversor de HTML para JSX

{{facts.summary}}

{{media.demo}}

A ferramenta HTML para JSX transforma um trecho de marcação — um layout de um design, um ícone, um exemplo de
documentação — em JSX que você pode colocar em um componente React. Funciona na aba do navegador e também offline: a
marcação nunca é enviada a lugar nenhum.

A marcação é lida pelo parser de HTML do próprio navegador, então tags não fechadas ou fora do lugar são corrigidas como
uma página as corrige. Nada nela roda e nada é carregado.

## Como funciona {#how}

Cole ou digite HTML ou SVG à esquerda. O JSX aparece à direita na hora:

- `class` vira `className`, `for` vira `htmlFor`, `tabindex` vira `tabIndex`, `stroke-width` vira `strokeWidth`;
  `data-*` e `aria-*` ficam como estão.
- `style="…"` vira um objeto de estilo, e `<br>` vira `<br />`.
- `checked` e `value` em um campo de formulário viram `defaultChecked` e `defaultValue`, para que o React não avise
  sobre um campo sem `onChange`.
- Um manipulador inline como `onclick="save()"` vira uma arrow function com o mesmo código. Uma nota pede que você o
  confira.
- Comentários viram `{/* … */}`, e chaves no texto são escapadas.
- Vários elementos lado a lado são envolvidos em `<>…</>`. Uma página inteira dá o conteúdo do seu `<body>`.

As notas abaixo do resultado dizem o que mudou além dos nomes ou o que ficou de fora.

Uma entrada de até {{facts.limits.LIVE_INPUT}} caracteres é convertida a cada alteração. Uma maior espera
{{ui:options.convert}} (Ctrl+Enter). A ferramenta aceita até {{facts.limits.MAX_INPUT}} caracteres.

## Passo a passo {#steps}

### Converter um campo de formulário e envolvê-lo em um componente {#tour.main}

1. Cole o HTML. `class`, `for` e `style` viram JSX; uma nota pede conferir o manipulador.
   {#step.main.paste}
2. Ligue {{ui:options.component}}: o JSX vira um componente de função. {#step.main.component}
3. {{kit:copy.copy}} copia o resultado. {#step.main.copy}

### Uma página inteira com um ícone SVG {#tour.page}

{{media.shot.document}}

1. Cole uma página inteira: sai o conteúdo do body, e os atributos SVG usam os nomes do React.
   {#step.page.document}

## Configurações {#settings}

{{facts.settings}}

- Envolve o JSX em `export default function Component() { return (…); }`, pronto para salvar como arquivo.
  {#setting.component}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## Perguntas e respostas {#faq}

### Quais atributos ela renomeia? {#faq.attributes}

Aqueles cujo nome no React é diferente, segundo a tabela de nomes do próprio React: `class` vira `className`, `for`
`htmlFor`, `tabindex` `tabIndex`, `charset` `charSet`, `stroke-width` `strokeWidth`, `xlink:href` `xlinkHref`, `viewbox`
`viewBox`. `id`, `href`, `role`, `data-*`, `aria-*` e nomes que o React não conhece, como `hx-get`, ficam como foram
escritos. Além dos nomes:

- Um flag como `disabled` ou `open` é escrito sozinho, qualquer que seja o valor: no HTML, o que conta é a sua presença,
  então `disabled="false"` continua desabilitado ([MDN](https://developer.mozilla.org/en-US/docs/Glossary/Boolean/HTML)).
- Um número vira `{2}` em uma propriedade que o React tipa como número, como `colSpan` ou `tabIndex`, apenas quando é
  escrito como o JavaScript o escreve; `007` continua uma string.
- Em um elemento personalizado, como `<my-el>`, todo nome fica como foi escrito, exceto `class`.
- Um nome que o JSX não consegue escrever, como `@click` ou `:class`, vai para um objeto com spread:
  `{...{ '@click': 'go()' }}`.

### Como ela converte o atributo style? {#faq.style}

`style="…"` ([MDN](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/style)) vira um objeto:
`margin-top` vira `marginTop`, `-webkit-line-clamp` `WebkitLineClamp`, `-ms-flex` `msFlex`, e uma propriedade
personalizada como `--gap` continua uma chave entre aspas. Os valores continuam strings, como foram escritos, exceto `0`
e os números em propriedades em que o React não acrescenta unidade, como `opacity`, `zIndex` ou `lineHeight`. Um ponto e
vírgula dentro de aspas ou de `url(…)` não divide uma declaração. Quando uma propriedade se repete, vale a última, como
no CSS. Um objeto de estilo do React não pode levar `!important`, então ele é descartado, e a ferramenta diz
{{ui:notes.important}}

### Por que toda tag vazia termina com />? {#faq.self-closing}

O JSX fecha todo elemento. Um elemento void como `<br>`, `<img>` ou `<input>`
([MDN](https://developer.mozilla.org/en-US/docs/Glossary/Void_element)) vira `<br />`, e qualquer elemento sem filhos é
escrito do mesmo jeito: `<div></div>` vira `<div />`.

### Por que value virou defaultValue? {#faq.default-value}

Em `<input>`, `<select>` e `<textarea>`, `value` vira `defaultValue` e `checked` vira `defaultChecked`, para que o campo
comece com esse valor e a pessoa ainda possa alterá-lo. O texto dentro de um `<textarea>` vira o seu `defaultValue`. Um
`<option>` marcado como `selected` vai para o seu `<select>`, e a ferramenta diz {{ui:notes.selected}} Um select simples
fica com a última opção marcada como selecionada, que é a que o navegador mostra; um `multiple` fica com todas, como um
array. Em outros elementos, como `<button>`, `value` continua `value`.

### O que acontece com onclick e outros manipuladores inline? {#faq.handlers}

Um atributo de evento que o React conhece vira uma arrow function com o mesmo código: `onclick="save()"` vira
`onClick={() => { save() }}`, com `(event)` quando o código usa `event`. `ondblclick` vira `onDoubleClick`, `onfocusin`
`onFocus`, `onfocusout` `onBlur`. Uma nota conta os manipuladores e pede que você os confira, porque o código não é
reescrito. Um atributo de evento que o React não conhece é deixado de fora, assim como o código cujos parênteses,
aspas ou comentários não se fecham; as notas os citam. Um `<script>` guarda o seu código em um template literal, e a
ferramenta diz {{ui:notes.script}}

### Como comentários, texto e espaços são escritos? {#faq.text}

Um comentário vira `{/* … */}`; um `*/` dentro dele vira `* /`, para não encerrar o comentário antes da hora. `{`, `}`,
`<` e `>` no texto viram `{'{'}` e semelhantes, e um espaço não separável vira `&nbsp;`. Outros caracteres, como `©`,
cirílico ou emoji, ficam como estão. Espaços e quebras de linha são mantidos como o navegador os mostra: uma sequência
deles vira um espaço, e os das bordas de um bloco somem. O texto de um `<pre>` é mantido exatamente, em um template
literal.

### Ela converte uma página inteira ou um arquivo SVG? {#faq.document}

Sim. Uma entrada que começa com `<!doctype` ou `<html` dá o conteúdo do seu `<body>`, e a ferramenta diz
{{ui:notes.document}} Os atributos SVG recebem os nomes do React, e os espaços entre as formas, que são só layout,
somem. Vários elementos lado a lado são envolvidos em um fragment, `<>…</>`, e {{ui:options.component}} coloca o
resultado dentro de um componente de função. Uma linha ou célula de tabela colada sozinha é lida dentro de uma tabela,
para não se perder.

### E se o meu HTML estiver quebrado? {#faq.broken}

A marcação é lida pelo parser de HTML do próprio navegador, então é corrigida como uma página a corrige: um `<div>` não
fechado é fechado, e tags mal aninhadas como `<b><i>x</b></i>` viram `<b><i>x</i></b>`. Não há mensagem de erro; o
resultado é o que o navegador montou. Um elemento cujo nome o JSX não consegue escrever é deixado de fora com o seu
conteúdo mantido, e uma nota o cita.

### O HTML colado executa ou carrega alguma coisa? {#faq.safe}

Não. A ferramenta analisa a marcação com o `DOMParser` do navegador em um documento que nunca é exibido
([MDN](https://developer.mozilla.org/en-US/docs/Web/API/DOMParser/parseFromString)): seus scripts e manipuladores não
rodam, e suas imagens, frames, arquivos ligados e `url()` em estilos não são buscados — os testes de navegador da
ferramenta verificam que nenhuma requisição é feita. O código da própria ferramenta não faz nenhuma requisição de rede,
então ela funciona offline. Com o Pro, o histórico guarda o HTML e o JSX neste navegador, em texto claro: uma senha
mestra não os criptografa.

### Qual o tamanho máximo de entrada? {#faq.limits}

Até {{facts.limits.MAX_INPUT}} caracteres; acima disso, {{ui:status.tooLarge max=MAX_INPUT}} Até
{{facts.limits.LIVE_INPUT}} caracteres são convertidos a cada alteração; uma entrada maior diz {{ui:status.large}} Uma
marcação que aninha elementos além de {{facts.limits.MAX_NESTING}} níveis, contando `<html>` e `<body>`, é recusada
antes de ser analisada: além disso, o parser do Chrome para de aninhar, e o resultado não seria o aninhamento que você
escreveu.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
