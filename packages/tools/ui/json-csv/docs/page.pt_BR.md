---
title: Conversor de JSON para CSV e de CSV para JSON
description: 'Transforme um array JSON em CSV para Excel ou Google Sheets, e o CSV de volta em JSON. Os números ficam como escritos, e a tabela não sai do seu computador.'
draft: true
keywords: [json para csv, csv para json, converter json em csv, json para excel, conversor de csv para json, tsv para json]
params:
  keyphrases: [json para csv, csv para json]
---

# JSON para CSV e CSV para JSON

{{facts.summary}}

{{media.demo}}

A ferramenta JSON and CSV transforma um array JSON em uma tabela que uma planilha abre, e um arquivo CSV de volta em JSON.
Roda na guia do navegador e funciona offline: os dados nunca são enviados a lugar nenhum.

Os números mantêm os dígitos com que foram escritos, então um id de 20 dígitos não é arredondado. As colunas seguem a
ordem em que as chaves aparecem pela primeira vez, e um objeto aninhado vira colunas nomeadas com pontos, como
`address.city`.

## Como funciona {#how}

Escolha {{ui:history.kinds.to-csv}} ou {{ui:history.kinds.to-json}}, depois cole o texto, ou abra um arquivo com
{{ui:options.openFile}}. Um arquivo `.json` muda para {{ui:history.kinds.to-csv}}, um arquivo `.csv` ou `.tsv` para
{{ui:history.kinds.to-json}}. O resultado aparece na hora. Abaixo da entrada, a ferramenta diz se ela é válida, ou nomeia a
linha e a coluna do primeiro erro. Notas abaixo do resultado dão o tamanho da tabela e dizem o que o CSV não consegue
guardar.

{{ui:options.swap}} põe o resultado na entrada e inverte o sentido, com o mesmo delimitador. Uma entrada de até
{{facts.limits.LIVE_INPUT}} caracteres é convertida a cada alteração; uma maior espera por {{ui:options.run}} e é convertida
em um worker em segundo plano. A ferramenta aceita até {{facts.limits.MAX_INPUT}} caracteres.

## Passo a passo {#steps}

### De JSON para CSV e de volta {#tour.main}

1. Cole um array JSON: cada chave vira uma coluna, as aninhadas com pontos. {#step.main.paste}
2. Use {{ui:delimiters.semicolon}} para planilhas com vírgula decimal. {#step.main.delimiter}
3. {{ui:options.swap}} transforma o CSV de volta em JSON. {#step.main.swap}
4. {{ui:options.nest}} refaz o objeto a partir dos pontos. {#step.main.nest}

### Abrir um arquivo CSV de uma planilha {#tour.file}

1. Abra um CSV: o delimitador é achado, e um CEP mantém o zero à esquerda. {#step.file.open}
2. Sem {{ui:options.detectTypes}}, todo valor continua string. {#step.file.types}

## Configurações {#settings}

{{facts.settings}}

- Em que sentido a ferramenta converte. Abrir um arquivo o escolhe só para aquela visita. {#setting.direction}
- Em {{ui:history.kinds.to-csv}}, escreve os nomes das colunas como primeira linha. Em {{ui:history.kinds.to-json}}, lê a
  primeira linha como os nomes; sem isso, cada linha vira um array. {#setting.header}
- O caractere entre os campos do CSV que a ferramenta escreve. {#setting.csvDelimiter}
- Transforma um objeto aninhado em colunas nomeadas com pontos. Desligado, o objeto é escrito em uma célula como texto
  JSON. {#setting.csvFlatten}
- O que termina cada linha do CSV. CRLF é o que o padrão CSV (RFC 4180) pede. {#setting.csvNewline}
- Põe todos os campos entre aspas, e não só os que precisam. {#setting.csvQuoteAll}
- Uma célula que começa com = + - @ ou uma tabulação recebe um ' na frente, para que a planilha a mostre como texto e não
  a execute como fórmula. {#setting.csvProtectFormulas}
- Acrescenta uma marca de ordem de bytes no início do arquivo salvo, para que o Excel o leia como UTF-8.
  {{kit:copy.copy}} não muda. {#setting.csvBom}
- O delimitador do CSV que a ferramenta lê. {{ui:delimiters.auto}} o descobre pelo texto e diz qual escolheu.
  {#setting.jsonDelimiter}
- Escreve números e true ou false como valores JSON. Um número com zero à esquerda, como 01234, continua string.
  {#setting.jsonDetectTypes}
- Em que uma célula vazia se transforma: null, uma string vazia, ou nenhuma chave. {#setting.jsonEmpty}
- Transforma uma coluna como `address.city` em um objeto aninhado. {#setting.jsonNest}
- Como o resultado JSON é recuado, ou uma linha sem espaços. {#setting.jsonIndent}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## Da nova guia {#new-tab}

{{facts.newTab}}

## Perguntas e respostas {#faq}

### Que JSON ele consegue transformar em CSV? {#faq.shapes}

- Um array de objetos: cada objeto é uma linha, e as colunas são todas as suas chaves, na ordem em que cada chave aparece
  pela primeira vez. Uma chave que uma linha não tem é uma célula vazia.
- Um objeto: uma linha.
- Um array de arrays: cada array é uma linha como está, e as linhas podem ter tamanhos diferentes.
- Um array de valores simples: uma coluna chamada `value`.

Qualquer outro JSON, como um número na raiz, diz {{ui:reasons.rootShape}}. Os itens do array devem ser todos de um tipo;
quando um difere, a ferramenta nomeia o tipo do primeiro item e o desse, com a linha e a coluna. Um array vazio diz
{{ui:notes.emptyArray}}

### Como objetos e arrays aninhados são convertidos? {#faq.nested}

Com {{ui:options.flatten}} ligado, um objeto aninhado vira colunas nomeadas com pontos, em todos os níveis:
`address.city`, `address.geo.lat`. Um array vai para uma célula como texto JSON compacto, como `["a","b"]`, e um objeto
vazio `{}` também. Com {{ui:options.flatten}} desligado, um objeto aninhado também é texto JSON em uma célula. Uma linha
que tem ao mesmo tempo uma chave com ponto, como `"a.b"`, e um objeto aninhado que dá a mesma coluna é um erro, porque uma
linha não pode ter dois valores para uma coluna.

Na volta, {{ui:options.nest}} transforma as colunas com pontos em objetos aninhados de novo. O texto JSON de um array é lido
de volta como string.

### O que significam as mensagens de erro? {#faq.messages}

Cada erro nomeia a linha e a coluna; clique nele para levar o cursor até lá.

- {{ui:reasons.unclosedQuote}}: um campo que começa com `"` não tem a aspa de fechamento, então o resto do arquivo seria um
  campo só. O lugar nomeado é a aspa de abertura.
- {{ui:reasons.textAfterQuote}}: no CSV uma aspa dentro de um campo entre aspas é escrita duas vezes
  ([RFC 4180, seção 2](https://www.rfc-editor.org/rfc/rfc4180.html#section-2), regra 7).
- Uma linha com mais campos do que a linha de cabeçalho é um erro no início dessa linha. Uma linha com menos campos não é:
  as células que faltam ficam vazias, e uma nota conta essas linhas.
- Uma chave que se repete em um objeto do JSON: uma linha não pode ter dois valores para uma coluna
  ([RFC 8259, seção 4](https://www.rfc-editor.org/rfc/rfc8259.html#section-4)).
- Com {{ui:options.nest}} ligado, uma coluna como `a` ao lado de `a.b`: `a` seria ao mesmo tempo um valor e um objeto.
- Um JSON que não é válido recebe as mesmas mensagens de {{tool:json}}.

### Como ele escolhe o delimitador? {#faq.delimiter}

O CSV que ele escreve usa {{ui:options.delimiter}}: {{facts.defaults.csvDelimiter}} por padrão, ou
{{ui:delimiters.semicolon}}, {{ui:delimiters.tab}} ou {{ui:delimiters.pipe}}. Um campo vai entre aspas quando contém esse
delimitador, uma aspa ou uma quebra de linha, então com {{ui:delimiters.semicolon}} uma vírgula decimal como `1,5` não
precisa de aspas.

Ao ler CSV com {{ui:delimiters.auto}}, a ferramenta lê os primeiros registros com cada um dos quatro. Um delimitador serve
quando todos esses registros têm o mesmo número de campos, pelo menos dois; vence o que dá mais campos. Uma nota nomeia o
delimitador que ela escolheu. Quando nenhum serve, ela diz {{ui:notes.fallback}} Um arquivo `.tsv` é lido com
{{ui:delimiters.tab}}.

### Por que um número continua string no JSON? {#faq.types}

Com {{ui:options.detectTypes}} ligado, uma célula vira número JSON só quando está escrita como número JSON
([RFC 8259, seção 6](https://www.rfc-editor.org/rfc/rfc8259.html#section-6)). Assim `007` e um CEP como `01234` mantêm o
zero à esquerda como strings, e também `+1`, `1,5`, `.5`, `1 000` e datas. `true` e `false`, também como `True`, `TRUE`,
`False` e `FALSE`, viram os valores JSON true e false; o texto `null` continua string. Um número é copiado com os dígitos
como foram escritos, então um id de 20 dígitos não é arredondado. Com {{ui:options.detectTypes}} desligado, toda célula é
uma string.

### Ir para CSV e voltar dá o mesmo JSON? {#faq.roundtrip}

Nem sempre, e a ferramenta diz o que vai diferir: uma nota abaixo do CSV lista o que o CSV não guarda.

- `null`, uma string vazia e uma chave ausente viram todos uma célula vazia. Na volta, {{ui:options.emptyCells}} decide em
  que uma célula vazia se transforma: {{ui:empties.null}}, {{ui:empties.string}} ou {{ui:empties.omit}}.
- Uma string que parece número ou true ou false, como `"42"`, é lida de volta como tal.
- Um array, ou um objeto com {{ui:options.flatten}} desligado, é lido de volta como uma string de texto JSON.
- O aninhamento só volta com {{ui:options.nest}}.
- Uma chave vazia vira uma coluna sem nome, lida de volta como `column_N`.

### O que faz {{ui:options.bom}}? {#faq.bom}

Põe uma marca de ordem de bytes, U+FEFF, no início do arquivo que {{ui:options.save}} escreve, o que marca o texto como UTF-8
([RFC 3629, seção 6](https://www.rfc-editor.org/rfc/rfc3629.html#section-6)). {{kit:copy.copy}} copia o texto sem ela. Ao
abrir um arquivo, a ferramenta lê só UTF-8; um arquivo em outra codificação diz {{ui:status.notUtf8}} Uma marca de ordem
de bytes no início de um CSV ou de um JSON é ignorada.

### Que tamanho de arquivo ele aceita? {#faq.limits}

Até {{facts.limits.MAX_INPUT}} caracteres; acima disso, {{ui:status.tooLarge max=MAX_INPUT}} Um arquivo com mais bytes que
isso não é lido: {{ui:status.fileTooLarge max=MAX_INPUT}} Uma entrada de até {{facts.limits.LIVE_INPUT}} caracteres é
convertida a cada alteração. Uma maior diz {{ui:status.large}} e é convertida em um worker em segundo plano. Um JSON
aninhado mais fundo que {{facts.limits.MAX_DEPTH}} níveis é recusado, e também um nome de coluna com pontos de tantos
níveis com {{ui:options.nest}} ligado.

### Meus dados são enviados a algum lugar? {#faq.sent}

Não. A ferramenta converte na guia do navegador, e o código dela não faz nenhuma requisição de rede, então funciona
offline também. Com o Pro, o histórico guarda neste navegador tabelas de até {{facts.limits.LIVE_INPUT}} caracteres, em
texto aberto: uma senha mestra não as criptografa. Uma tabela maior não é guardada de jeito nenhum, nem as suas opções.

### Que padrões ele segue? {#faq.standards}

[RFC 4180](https://www.rfc-editor.org/rfc/rfc4180.html) para o CSV: um campo com o delimitador, uma aspa ou uma quebra de
linha vai entre aspas, uma aspa dentro dele é dobrada, e as linhas terminam com {{facts.defaults.csvNewline}}, a não ser
que você escolha LF em {{ui:options.lineBreaks}}. Na leitura, ele também aceita linhas que terminam só com LF ou CR, ignora
linhas em branco e mantém os espaços em volta de um valor como parte dele.
[RFC 8259](https://www.rfc-editor.org/rfc/rfc8259.html) para o JSON.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
