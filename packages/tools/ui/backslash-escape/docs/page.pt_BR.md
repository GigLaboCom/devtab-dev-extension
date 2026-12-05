---
title: 'Escape de strings: JSON, JS, Python, C'
description: 'Faça o escape de texto para um literal de string ou desfaça escapes como \n, \" e \u, com as regras de JSON, JavaScript, Python ou C. Nada sai da guia.'
draft: true
keywords: [escape de string, unescape de string, escapar string, json escape, json unescape, escape com barra invertida, literal de string, escapar aspas]
params:
  keyphrases: [escape de string, unescape de string]
---

# Escape e unescape de strings

{{facts.summary}}

{{media.demo}}

{{facts.title}} escreve um texto como o interior de um literal de string, ou lê um literal de volta como texto. Quebras de
linha, tabulações, aspas e barras invertidas recebem os escapes que a linguagem escolhida usa, e um erro informa a linha
e a coluna do escape incorreto.

Ele funciona na guia do navegador, offline: o texto nunca é enviado a lugar nenhum.

## Como funciona {#how}

Escolha {{ui:options.escape}} ou {{ui:options.unescape}} e o {{ui:options.dialect}}: JSON, JavaScript, Python ou
C / C++. Cada um tem o seu próprio conjunto de escapes, e o resultado é o que a própria linguagem escreveria ou leria.
Digite ou cole em {{ui:panes.input}}; o resultado aparece em {{ui:panes.result}} enquanto você digita.

No modo {{ui:options.unescape}}, um escape que o dialeto não conhece é um erro, mostrado abaixo da entrada com a linha e
a coluna, e o resultado fica vazio. Quando o escape existe em outro dialeto, a mensagem diz em qual. O Python mantém um
escape desconhecido com a barra invertida, como o próprio Python faz, e uma observação abaixo do resultado avisa isso.

{{ui:options.swap}} move o resultado para a entrada e passa para o outro modo, para você conferir que o texto volta
igual. Entradas de até {{facts.limits.LIVE_INPUT}} caracteres são processadas enquanto você digita; uma maior, logo
depois que você para, em um worker em segundo plano. A ferramenta aceita até {{facts.limits.MAX_INPUT}} caracteres.

## Passo a passo {#steps}

### Escapar um texto e recuperá-lo {#tour.main}

1. Cole um texto: a quebra de linha e as aspas recebem escape para uma string JSON. {#step.main.paste}
2. {{ui:options.nonAscii}} escreve € como `€`. {#step.main.ascii}
3. {{ui:options.swap}} desfaz o escape do resultado: é o mesmo texto do início. {#step.main.swap}

### Um escape incompleto {#tour.unescape}

{{media.shot.error}}

1. `\u` precisa de quatro dígitos hexadecimais: o erro informa a linha e a coluna. {#step.unescape.broken}
2. Acrescente o dígito que falta, e o resultado aparece. {#step.unescape.fix}

## Configurações {#settings}

{{facts.settings}}

- {{ui:options.escape}} transforma o texto no interior de um literal. {{ui:options.unescape}} lê um literal de volta como
  texto. {#setting.mode}
- De quem seguir as regras: quais escapes são escritos e quais são lidos. {#setting.dialect}
- No modo {{ui:options.escape}}, a aspa que recebe a barra invertida e, com {{ui:options.withQuotes}}, envolve o
  resultado. Só JavaScript e Python têm escolha; um novo dialeto começa pela aspa dupla. {#setting.quote}
- No modo {{ui:options.escape}}, escreve todo caractere acima de U+007F como um escape, de modo que o resultado seja
  ASCII puro. {#setting.nonAscii}
- {{ui:options.escape}} coloca aspas ao redor do resultado. {{ui:options.unescape}} espera a entrada entre aspas e as
  retira. {#setting.withQuotes}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## Da nova guia {#new-tab}

{{facts.newTab}}

## Perguntas e respostas {#faq}

### Quais caracteres o JSON escapa? {#faq.json}

Uma string JSON precisa escapar as aspas, a barra invertida e os caracteres de controle de U+0000 a U+001F
([RFC 8259, section 7](https://www.rfc-editor.org/rfc/rfc8259.html#section-7)). Com JSON no modo {{ui:options.escape}}, a
ferramenta escreve `\"`, `\\`, as formas curtas `\b`, `\f`, `\n`, `\r` e `\t`, e `\u` com quatro dígitos hexadecimais
para os outros caracteres de controle, como `\u0007`. Todo o resto fica como está: o resultado é o que o
[JSON.stringify](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/JSON/stringify) do
JavaScript escreve entre as aspas. {{ui:options.withQuotes}} coloca as aspas ao redor.

### Por que a barra normal às vezes recebe escape? {#faq.slash}

O JSON permite `\/`, mas não o exige: `/` não é um dos caracteres que precisam de escape
([RFC 8259, section 7](https://www.rfc-editor.org/rfc/rfc8259.html#section-7)). A ferramenta nunca escreve `\/` e, no
modo {{ui:options.unescape}}, lê `\/` de volta como `/`, em JSON e em JavaScript. O Python mantém `\/` com a barra
invertida, e C / C++ não o conhece.

### Como escrevo € ou um emoji como escape? {#faq.unicode}

Ative {{ui:options.nonAscii}}: todo caractere acima de U+007F vira um escape, e o resultado é ASCII puro: em JSON, €
vira `€`. Cada dialeto escreve `café 😀` do seu jeito:

- JSON e JavaScript: `café 😀`. Um caractere acima de U+FFFF são dois escapes `\u`, um par substituto.
- Python: `caf\xe9 \U0001f600`.
- C / C++: `caf\303\251 \360\237\230\200`, os bytes UTF-8 do caractere em octal.

No modo {{ui:options.unescape}}, a ferramenta lê esses escapes de volta como os caracteres.

### O que significa "escape desconhecido"? {#faq.unknown}

A entrada tem uma barra invertida antes de um caractere para o qual o dialeto escolhido não tem escape. O erro informa a
linha, a coluna e o escape, e diz em qual outro dialeto ele é um escape: `\x41` com JSON resulta em
`unknown escape "\x" in JSON. It is an escape in JavaScript, Python, C / C++.` O JSON conhece apenas `\"`, `\\`, `\/`,
`\b`, `\f`, `\n`, `\r`, `\t` e `\u` com quatro dígitos hexadecimais
([RFC 8259, section 7](https://www.rfc-editor.org/rfc/rfc8259.html#section-7)), então `\'` é um erro em JSON. C / C++
também recusa um escape desconhecido. O JavaScript lê qualquer outro caractere depois de uma barra invertida como o
próprio caractere, então `\q` é `q`
([ECMA-262, String Literals](https://tc39.es/ecma262/#sec-literals-string-literals)).

### Por que o Python mantém um escape desconhecido com a barra invertida? {#faq.python}

O próprio Python mantém como está um escape que não conhece: `\d` continua sendo uma barra invertida e um `d`. A
ferramenta faz o mesmo, e uma observação abaixo do resultado lista os escapes mantidos, para você vê-los.

### O que significam as outras mensagens de erro? {#faq.messages}

Cada erro informa a linha e a coluna da barra invertida, e o resultado fica vazio até que seja corrigido.

- {{ui:errors.u4}}: `\u` é seguido de menos de quatro dígitos hexadecimais, como `\u00e`.
- {{ui:errors.loneBackslash}}: o último caractere é uma barra invertida sem nada para escapar.
- {{ui:errors.jsonLineBreak}}: JavaScript, Python e C / C++ leem uma barra invertida antes de uma quebra de linha como
  continuação de linha; o JSON não.
- {{ui:errors.octalJs}}: `\101` ou `\8` em JavaScript, onde escapes octais não são permitidos.
- {{ui:errors.u8}}: em Python e C / C++, `\U` exige exatamente oito dígitos hexadecimais, como `\U0001F600`.
- {{ui:errors.named}}: o `\N{BULLET}` do Python nomeia um caractere, e a ferramenta não sabe ler nomes.
- {{ui:errors.xByte}} e {{ui:errors.octalByte}}: em C / C++ um escape assim é um byte.
- Com {{ui:options.withQuotes}} ativado no modo {{ui:options.unescape}}, uma entrada que não começa e termina com a
  mesma aspa do dialeto é um erro.

### Como diferem os escapes de JSON, JavaScript, Python e C? {#faq.dialects}

Cada dialeto escreve o que a própria linguagem escreve:

- JSON: apenas os escapes que o JSON tem e a aspa dupla.
- JavaScript: também `\v`, `\0` e `\x` com dois dígitos hexadecimais para outros caracteres de controle; a aspa pode ser
  {{ui:quotes.double}}, {{ui:quotes.single}} ou {{ui:quotes.backtick}}, e em um template `${` também recebe escape.
- Python: das formas curtas, apenas `\t`, `\n` e `\r`, e `\x` para os outros caracteres de controle; a aspa pode ser
  {{ui:quotes.double}} ou {{ui:quotes.single}}.
- C / C++: as formas curtas com `\a`, os outros caracteres de controle como três dígitos octais, e a aspa dupla.

No modo {{ui:options.unescape}}, os dialetos também leem de modo diferente: veja os escapes desconhecidos acima.

### Qual é a diferença entre {{ui:options.escape}} e {{ui:options.unescape}}? {#faq.modes}

{{ui:options.escape}} transforma o texto no interior de um literal de string; aceita qualquer texto e não tem erros.
{{ui:options.unescape}} lê um literal de volta como texto e aponta o primeiro escape que não consegue ler.
{{ui:options.swap}} coloca o resultado na entrada e passa para o outro modo: o texto volta igual.

### O texto que eu colo é enviado a algum lugar? {#faq.sent}

Não. A ferramenta faz o escape e o unescape na guia do navegador, e o código dela não faz nenhuma requisição de rede,
então funciona offline também. No modo {{ui:options.unescape}}, a ferramenta lê os escapes por conta própria: o seu texto
nunca é executado como código. Com o Pro, o histórico guarda o texto, as opções e o resultado neste navegador, em claro:
uma senha mestra não os criptografa.

### Quanto texto ela aceita? {#faq.limits}

Até {{facts.limits.MAX_INPUT}} caracteres; acima disso a ferramenta diz {{ui:messages.tooLarge max=MAX_INPUT}} Até
{{facts.limits.LIVE_INPUT}} caracteres são processados enquanto você digita. Uma entrada maior é processada logo depois
que você para, em um worker em segundo plano, então a página continua respondendo.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
