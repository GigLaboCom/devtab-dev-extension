---
title: Testar regex online para JavaScript
description: 'Testar regex JavaScript no seu texto: ocorrências destacadas, grupos por número e nome e substituição. Roda na aba, nada é enviado.'
draft: true
keywords: [testar regex, testador de regex, testar regex, regex javascript, expressão regular, substituir com regex, grupos nomeados]
params:
  keyphrases: [testador de regex, testar regex javascript]
---

# Testar regex: testador de expressões regulares JavaScript

{{facts.summary}}

{{media.demo}}

A ferramenta RegExp executa uma expressão regular sobre um texto e mostra cada ocorrência, os grupos de cada uma e, se
você pedir, o texto depois de uma substituição. Ela roda na aba do navegador e funciona offline: o padrão e o texto
nunca são enviados a lugar nenhum.

A expressão é a do próprio navegador: o que o `new RegExp` do JavaScript aceita neste navegador funciona aqui, e nada
mais. Não há emulação de outros dialetos (PCRE, Python, Java).

## Como funciona {#how}

Escreva o padrão em {{ui:panes.pattern}}, sem as barras, e cole o texto em {{ui:panes.testText}}. Ative e desative as
flags com os botões ao lado de {{ui:options.flags}}. O padrão é verificado enquanto você digita: um erro de sintaxe
aparece logo abaixo do campo.

As ocorrências aparecem um instante depois da última edição: destacadas em {{ui:panes.matchesInText}} e listadas em
{{ui:panes.matches}} com linha, coluna e intervalo. Escolha uma ocorrência em qualquer um dos dois lugares para ver
seus grupos em {{ui:panes.groups}}, por número e por nome. Um grupo que não participou da ocorrência mostra
{{ui:table.noMatch}}.

A busca roda em um worker em segundo plano. Um padrão que demora demais no texto, como `(a+)+`, é interrompido, e a
página continua respondendo; você pode deixá-lo rodar por mais tempo uma vez.

Ative {{ui:options.replace}} para escrever uma substituição: `$1` ou `$<nome>` é um grupo, `$&` é a ocorrência inteira.
O resultado aparece abaixo. {{ui:options.copyRegex}} copia o padrão como literal, `/source/flags`;
{{ui:options.copyMatches}} copia todas as ocorrências, uma por linha.

## Passo a passo {#steps}

### Encontrar datas e reordená-las {#tour.main}

1. Cole um texto. {#step.main.text}
2. Escreva um padrão: as duas datas ficam destacadas. {#step.main.pattern}
3. Escolha a segunda ocorrência para ver seus grupos. {#step.main.select}
4. Com {{ui:options.replace}} ativado, $3.$2.$1 põe o dia primeiro. {#step.main.replacement}

### Grupos nomeados {#tour.named}

1. Os grupos nomeados mostram seus nomes em {{ui:panes.groups}}. {#step.named.pattern}
2. Na substituição, $<host> e $<user> pegam os grupos pelo nome. {#step.named.replacement}

### Um padrão que demora demais {#tour.stopped}

{{media.shot.stopped}}

1. Um padrão que faz backtracking sem fim é interrompido, e a página continua respondendo. {#step.stopped.pattern}

## Configurações {#settings}

{{facts.settings}}

- As flags da expressão: {{ui:flags.g}}, {{ui:flags.i}}, {{ui:flags.m}}, {{ui:flags.s}}, {{ui:flags.u}},
  {{ui:flags.v}} e {{ui:flags.y}}. `u` e `v` não podem ficar ativadas juntas: ativar uma desativa a outra.
  {#setting.flags}
- Mostra o campo de substituição e o resultado da substituição. {#setting.replace}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## Perguntas e respostas {#faq}

### Que sabor de regex ele usa? {#faq.flavor}

O do JavaScript, como o navegador em que você o executa o tem: o padrão vai para o `RegExp` do próprio navegador
([ECMAScript, RegExp objects](https://tc39.es/ecma262/#sec-regexp-regular-expression-objects)), e nada é analisado ou
emulado por cima. Grupos nomeados `(?<nome>…)`, lookahead e lookbehind funcionam. Sintaxe mais nova, como o mesmo nome
de grupo em dois ramos ou modificadores como `(?i:…)`, funciona onde o navegador a oferece; um navegador mais antigo a
recusa com a própria mensagem de erro. A sintaxe de PCRE, Python ou Java que o JavaScript não tem é um erro ou
significa outra coisa aqui.

### O que as flags fazem? {#faq.flags}

São as flags do JavaScript
([MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Regular_expressions#advanced_searching_with_flags)):

- `g`, {{ui:flags.g}}: todas as ocorrências. Sem ela, a ferramenta encontra só a primeira, e a substituição muda apenas
  essa. Vem ativada por padrão. Cada busca recomeça do início do texto, então o `lastIndex` de uma busca anterior nunca
  se acumula, como acontece quando um mesmo `RegExp` com `g` é reutilizado no código.
- `i`, {{ui:flags.i}}: maiúsculas e minúsculas não importam.
- `m`, {{ui:flags.m}}: `^` e `$` casam no início e no fim de cada linha, não só do texto inteiro.
- `s`, {{ui:flags.s}}: o ponto `.` casa também com a quebra de linha.
- `u`, {{ui:flags.u}}: o padrão trabalha com caracteres inteiros, então um emoji é um só caractere, e `\p{…}` é uma
  propriedade Unicode.
- `v`, {{ui:flags.v}}: `u` e mais: operações de conjuntos em classes, como `[\p{L}--[a-z]]`
  ([MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp/unicodeSets#description)).
  `u` e `v` se excluem: ativar uma desativa a outra.
- `y`, {{ui:flags.y}}: cada ocorrência deve começar exatamente onde a anterior terminou, a partir do início do texto; a
  busca para na primeira lacuna
  ([MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp/sticky#description)).

### O que significam as mensagens de erro? {#faq.errors}

Um erro no padrão é a mensagem do próprio navegador, mostrada abaixo do campo assim que você digita, sem o início
`Invalid regular expression: /…/:`. No Chrome, por exemplo, `a**` diz `Nothing to repeat`, `(` diz
`Unterminated group`, `a)` diz `Unmatched ')'` e `[a` diz `Unterminated character class`: um quantificador sem nada
antes dele, um grupo ou uma classe que não foi fechado. As mensagens da própria ferramenta:

- {{ui:errors.patternTooLong max=MAX_PATTERN}}
- {{ui:messages.textTooLong max=MAX_TEXT}}
- {{ui:messages.resultTooLarge max=MAX_RESULT}} As ocorrências continuam sendo mostradas; só a substituição não.

### Por que meu padrão foi interrompido? {#faq.stopped}

A busca roda em um worker em segundo plano. Quando ela leva mais de {{facts.limits.TIMEOUT_MS}} milissegundos, o worker
é interrompido e a ferramenta avisa, de modo que um padrão nunca pode travar a página. Em geral é backtracking
catastrófico: quantificadores aninhados como `(a+)+` tentam um número de caminhos que cresce exponencialmente com o
texto. Um botão deixa o mesmo padrão rodar por até {{facts.limits.LONG_TIMEOUT_MS}} milissegundos uma vez; a próxima
edição volta ao limite curto. O padrão em si é verificado na hora a cada edição: ele é analisado, não executado, então
até um padrão assim mostra seus erros enquanto você digita.

### Como uso grupos na substituição? {#faq.replace}

Ative {{ui:options.replace}}. Em {{ui:panes.replaceWith}}, `$1` a `$99` é um grupo por número, `$<nome>` um grupo por
nome, `$&` a ocorrência inteira, `` $` `` o texto antes da ocorrência, `$'` o texto depois dela e `$$` um cifrão, como
o `replace` do JavaScript os lê ([ECMAScript, GetSubstitution](https://tc39.es/ecma262/#sec-getsubstitution);
[MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/replace#specifying_a_string_as_the_replacement)).
Um grupo que não participou da ocorrência não dá nada. `$10` com apenas um grupo é o grupo 1 e um `0`. `\n` é uma
barra invertida e um `n`, não uma quebra de linha: pressione Enter para inserir uma. Sem `g`, só a primeira ocorrência
é substituída.

### Posso colar uma regex com barras, como /abc/gi? {#faq.literal}

Sim. Cole em um {{ui:panes.pattern}} vazio, ou sobre todo o seu texto, e a ferramenta pega o padrão entre as barras e
ativa as flags que vêm depois delas: {{ui:hints.pasted}} Se as barras eram parte do padrão,
{{ui:options.keepAsPasted}} devolve o texto como você colou. Digitado à mão, o padrão vai sem as barras.
{{ui:options.copyRegex}} faz o caminho inverso: copia `/padrão/flags`, pronto para o código JavaScript.

### Por que \p{L} não casa com letras? {#faq.property}

{{ui:hints.property}} Ative `u` ou `v`, e `\p{L}` casa com qualquer letra, `\p{Script=Cyrillic}` com qualquer letra
cirílica
([MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Regular_expressions/Unicode_character_class_escape#description)).

### Por que as posições contam um emoji como dois? {#faq.positions}

Posições e colunas são contadas em unidades de código UTF-16, como o JavaScript as conta, e um caractere fora do Basic
Multilingual Plane, como a maioria dos emojis, ocupa duas
([MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String#utf-16_characters_unicode_code_points_and_grapheme_clusters)).
Sem `u` ou `v`, o ponto pega metade de um caractere desses, e a ferramenta avisa: {{ui:hints.splitsPair}} As linhas são
contadas só pelo avanço de linha.

### Que tamanho de texto ele aguenta? {#faq.limits}

Um padrão de até {{facts.limits.MAX_PATTERN}} caracteres e um texto de até {{facts.limits.MAX_TEXT}}. As primeiras
{{facts.limits.MAX_MATCHES}} ocorrências são encontradas e destacadas, e a linha de status avisa quando há mais; a
tabela lista as primeiras {{facts.limits.MAX_TABLE_ROWS}}. A substituição ainda percorre todas as ocorrências, além das
listadas, e seu resultado pode ter até {{facts.limits.MAX_RESULT}} caracteres.

### Meu texto é enviado para algum lugar? {#faq.sent}

Não. O padrão roda em um worker da aba do navegador, e o código da ferramenta não faz nenhuma requisição de rede, então
ela funciona offline também. Com o Pro, o histórico guarda o padrão, as flags, o texto e a substituição neste
navegador, em claro: uma senha mestra não os criptografa.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
