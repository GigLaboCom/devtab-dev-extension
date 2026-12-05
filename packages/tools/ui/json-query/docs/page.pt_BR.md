---
title: Testador de JSONPath (RFC 9535)
description: 'Execute uma consulta JSONPath (RFC 9535) em um documento JSON na guia do navegador: cada resultado com caminho e valor como escritos. Nada sai do computador.'
draft: true
keywords: [jsonpath, testador de jsonpath, avaliador de jsonpath, consulta json, rfc 9535, filtro jsonpath, extrair de json]
params:
  keyphrases: [testador de jsonpath, avaliador de jsonpath]
---

# Testador de JSONPath (RFC 9535)

{{facts.summary}}

{{media.demo}}

O JSON Query executa uma consulta JSONPath em um documento JSON e lista cada nó que ela seleciona: o seu caminho normalizado
e o seu valor. A linguagem de consulta é a que a RFC 9535 define, com as suas cinco funções: length(), count(), match(),
search() e value(). A ferramenta roda na guia do navegador e funciona offline: o documento nunca é enviado a lugar nenhum.

Os valores aparecem como o documento os escreve. Os números são comparados com exatidão, então um id de 20 dígitos não é
arredondado nem confundido com o vizinho, e uma chave que se repete é mantida.

## Como funciona {#how}

Cole um documento em {{ui:fields.document}} e digite uma consulta em {{ui:fields.query}}. Não há botão para apertar: a
consulta roda um instante depois que você para de digitar, e {{ui:fields.results}} lista os nós na ordem que a RFC 9535
dá, cada um com o seu {{ui:table.path}} e o seu {{ui:table.value}} em uma linha.

A consulta é conferida a cada tecla. Um erro nomeia a sua posição, o lugar é marcado abaixo do campo, e um clique na
mensagem o seleciona. Enquanto a consulta não voltar a ser válida, os resultados da última consulta válida permanecem, e a
linha acima deles avisa.

{{ui:options.copyValues}} copia todos os valores como um array JSON recuado em dois espaços; {{ui:options.copyPaths}}
copia os caminhos, um por linha. Os dois levam todos os resultados, e não só as linhas mostradas. Os ícones de cada linha
copiam um caminho ou um valor.

A consulta roda em um worker em segundo plano, então a página continua respondendo. Uma consulta que leva mais de
{{facts.limits.TIMEOUT_MS}} ms é interrompida; um botão ao lado da mensagem a executa mais uma vez com um limite maior.

## Passo a passo {#steps}

### Selecionar valores de um documento {#tour.main}

1. Cole um documento JSON em {{ui:fields.document}}. {#step.main.document}
2. Digite uma consulta: cada resultado vem com caminho e valor. {#step.main.query}
3. Um filtro mantém o que passa no teste: livros abaixo de 10. {#step.main.filter}
4. {{ui:options.copyValues}} copia os valores num array JSON. {#step.main.copy}

### Números grandes, comparados com exatidão {#tour.exact}

{{media.shot.exact}}

1. Os dois ids diferem só no último dígito. {#step.exact.document}
2. O filtro seleciona um deles; uma nota diz que os números ficam como escritos. {#step.exact.query}
3. O valor copiado é o número como escrito, sem arredondar. {#step.exact.copy}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## Da nova guia {#new-tab}

{{facts.newTab}}

## Perguntas e respostas {#faq}

### Que linguagem de consulta ele usa? {#faq.language}

JSONPath como a [RFC 9535](https://www.rfc-editor.org/rfc/rfc9535.html) a define, o padrão inteiro: a gramática, as regras
para os argumentos das funções ([seção 2.4.3](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.4.3)) e as cinco
funções, length(), count(), match(), search() e value(). A ferramenta passa em todos os casos da suíte de testes de
conformidade da RFC 9535, as consultas válidas e as inválidas. Ela não lê nenhuma outra linguagem de consulta: um filtro do
jq ou uma expressão do JMESPath é um erro. O documento é JSON estrito ([RFC 8259](https://www.rfc-editor.org/rfc/rfc8259.html)).

### Como filtro por um valor? {#faq.filter}

Com um seletor de filtro, `[?…]` ([RFC 9535, seção 2.3.5](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.3.5)):
`$.store.book[?@.price < 10]` mantém os livros abaixo de 10, e `@` é o item que está sendo testado. Uma string vai entre
aspas simples ou duplas: `[?@.author == 'Tolkien']`. As condições se juntam com `&&` e `||`, `!` nega e parênteses
agrupam, então a forma mais antiga `[?(@.price < 10)]` também funciona. `[?@.isbn]` mantém os itens que têm a chave,
`[?!@.isbn]` os que não têm. Não há operador `contains` nem `in`: `[?search(@.title, 'Ring')]` acha uma parte de uma
string, e `[?@.tags[?@ == 'red']]` mantém os itens cujo array contém o valor. Valores de tipos diferentes nunca são iguais:
`13 == '13'` é falso.

### Por que não posso comparar @.* ou @..price em um filtro? {#faq.singular}

Uma comparação leva um valor de cada lado, então a RFC 9535 só permite uma consulta que selecione no máximo um nó: nomes e
índices, como `@.price` ou `@[0]`
([seção 2.3.5.1](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.3.5.1)). Um curinga, `..`, uma fatia ou uma lista de
seletores podem selecionar vários, e a ferramenta diz {{ui:errors.notComparable}}. Para testar se algum deles corresponde,
aninhe um filtro: `[?@.tags[?@ == 'red']]`. Para testar quantos há, use count(): `[?count(@.tags[*]) > 2]`.

### O que significam as mensagens de erro? {#faq.messages}

A ferramenta nomeia a posição do primeiro erro e a marca abaixo do campo. Os mais frequentes:

- {{ui:errors.useEq}}: `=` sozinho não é um operador, nem o `=~` de outras bibliotecas JSONPath; um padrão vai em match()
  ou search().
- {{ui:errors.useAnd}} e {{ui:errors.useOr}}: `&` e `|` sozinhos não são operadores.
- {{ui:errors.dollarStart}}: toda consulta começa com `$`.
- {{ui:errors.atOutsideFilter}}
- {{ui:errors.literalsLowercase}}
- {{ui:errors.literalAlone}}
- {{ui:errors.notComparison}}
- {{ui:errors.spacesBefore}} e {{ui:errors.spacesAfter}}: a RFC 9535 não permite espaços em volta de uma consulta.

Enquanto a consulta não voltar a ser válida, os resultados da última consulta válida permanecem.

### Como obtenho o tamanho de um array ou conto os resultados? {#faq.count}

Uma consulta JSONPath seleciona nós do documento; ela não calcula um número. A ferramenta diz quantos resultados uma consulta
dá, então `$.store.book[*]` mostra o número de livros. length() e count() funcionam dentro de um filtro:
`[?length(@.tags) > 2]` mantém os itens com mais de duas tags
([RFC 9535, seções 2.4.4 e 2.4.5](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.4.4)). `$.store.book.length` não é
o tamanho: seleciona um membro chamado `length`, e não dá resultado quando não há nenhum.

### Como obtenho o último elemento de um array? {#faq.last}

Com um índice negativo: `$.store.book[-1]` é o último livro, `[-2]` o anterior. Uma fatia pega vários: `[-2:]` são os dois
últimos, `[0:3]` os três primeiros
([RFC 9535, seções 2.3.3 e 2.3.4](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.3.3)). A expressão de script
`[(@.length-1)]` de artigos mais antigos sobre JSONPath não faz parte da RFC 9535: a ferramenta diz que esperava um
seletor ali.

### Como seleciono uma chave com ponto ou espaço, ou vejo os nomes das chaves? {#faq.names}

Escreva o nome entre colchetes e aspas: `$['a.b']`, `$['first name']`; dentro das aspas os escapes são os de uma string JSON
([RFC 9535, seção 2.3.1](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.3.1)). A RFC 9535 seleciona valores, e não
nomes, então não há seletor de nomes de chave como `~`. O {{ui:table.path}} de cada resultado termina com o nome: `$.config.*`
lista os membros de `config`, e {{ui:options.copyPaths}} copia os caminhos deles, um por linha. Os caminhos são os caminhos
normalizados da [seção 2.7](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.7), como `$['store']['book'][0]`.

### Por que match() com \d não acha nada? {#faq.regex}

match() e search() recebem uma I-Regexp ([RFC 9485](https://www.rfc-editor.org/rfc/rfc9485.html)), uma pequena linguagem de
padrões que toda implementação de JSONPath executa do mesmo jeito. Ela não tem `\d`, `\w` nem `\s`, nem grupos `(?:…)`,
nem quantificadores preguiçosos. Um padrão fora dela não é um erro: a função é falsa para todo nó, e uma nota abaixo da
consulta nomeia o motivo, como {{logic:\d is not part of it (write [0-9])}}. match() testa a string inteira e search()
qualquer parte dela ([RFC 9535, seções 2.4.6 e 2.4.7](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.4.6)); `.`
corresponde a qualquer caractere menos uma quebra de linha.

### Que tamanho de documento ele aceita? {#faq.limits}

Até {{facts.limits.MAX_DOCUMENT}} caracteres; acima disso a ferramenta diz {{ui:status.documentTooLong max=MAX_DOCUMENT}}
Uma consulta tem até {{facts.limits.MAX_QUERY}} caracteres e até {{facts.limits.MAX_NESTING}} níveis de profundidade. Os
primeiros {{facts.limits.MAX_ROWS}} resultados são mostrados; os botões de copiar levam todos, até
{{facts.limits.MAX_COPY}} caracteres. Uma consulta que seleciona mais de {{facts.limits.MAX_NODES}} nós para com uma
mensagem, e uma que roda mais de {{facts.limits.TIMEOUT_MS}} ms é interrompida: um botão ao lado da mensagem a executa mais
uma vez com um limite de {{facts.limits.LONG_TIMEOUT_MS}} ms.

### O JSON que eu colo é enviado a algum lugar? {#faq.sent}

Não. A consulta roda em um worker em segundo plano da guia do navegador, e o código da ferramenta não faz nenhuma
requisição de rede, então funciona offline também. Com o Pro, o histórico guarda neste navegador o documento e a consulta,
em texto aberto: uma senha mestra não os criptografa.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
