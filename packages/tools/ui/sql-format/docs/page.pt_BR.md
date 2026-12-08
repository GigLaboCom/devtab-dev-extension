---
title: Formatar SQL para 14 dialetos
description: 'Formatar SQL para leitura: uma cláusula por linha, caixa das palavras-chave e recuo, em 14 dialetos. Roda na aba: sua consulta nunca é enviada.'
draft: true
keywords: [formatar sql, formatador de sql, formatar sql, sql beautifier, embelezar sql, formatador postgresql, formatador mysql]
params:
  keyphrases: [formatador de sql, formatar sql online]
---

# Formatar SQL online: formatador para 14 dialetos

{{facts.summary}}

{{media.demo}}

O Formatador de SQL organiza uma consulta para leitura: cada cláusula em sua própria linha, as colunas e condições com
recuo embaixo dela, as palavras-chave na caixa que você escolher. Ele roda na aba do navegador e funciona offline: a
consulta nunca é enviada a lugar nenhum, o que importa quando ela contém nomes, dados ou uma senha.

Ele muda o layout e mais nada. Os comentários ficam onde estavam, e nomes e strings são mantidos como foram escritos. A
formatação não verifica se a consulta é válida: uma consulta que o banco de dados recusaria ainda pode ser formatada.

## Como funciona {#how}

Cole ou digite uma consulta no campo da esquerda, ou abra um arquivo `.sql` com {{ui:options.openFile}}. A consulta
formatada aparece em {{ui:panes.formatted}} um instante depois da última edição. {{kit:copy.copy}} a coloca na área de
transferência, {{ui:options.save}} a salva como arquivo.

Escolha o {{ui:options.dialect}} que o seu banco de dados fala: o `::` do PostgreSQL, os acentos graves do MySQL ou os
colchetes do SQL Server são erros em {{ui:dialects.standard}}. Quando a consulta não é analisada, a mensagem abaixo dela
indica a linha e a coluna; clique nela para levar o cursor até lá. Quando a sintaxe pertence a outros dialetos, a
mensagem os nomeia.

A formatação roda em um worker em segundo plano, então a página continua respondendo. Uma consulta de até
{{facts.limits.LIVE_INPUT}} caracteres é formatada enquanto você digita; uma maior espera por {{ui:options.run}}
(Ctrl+Enter). A ferramenta aceita até {{facts.limits.MAX_INPUT}} caracteres.

## Passo a passo {#steps}

### Formatar uma consulta {#tour.main}

1. Cole uma consulta: uma cláusula por linha, na hora. {#step.main.paste}
2. Escolha {{ui:keywordCases.lower}} para minúsculas. {#step.main.lower}
3. {{ui:layouts.tabularLeft}} alinha as palavras-chave em uma coluna. {#step.main.layout}
4. {{kit:copy.copy}} coloca o resultado na área de transferência. {#step.main.copy}

### Um parêntese sem fechar {#tour.unclosed}

1. Um parêntese sem fechar: a mensagem indica a linha e a coluna. {#step.unclosed.error}

### Escolher o dialeto {#tour.dialect}

{{media.shot.dialect-error}}

1. {{ui:dialects.standard}} não tem `::`; a mensagem cita dialetos que têm. {#step.dialect.error}
2. Escolha PostgreSQL em {{ui:options.dialect}}: a consulta é formatada. {#step.dialect.choose}

## Configurações {#settings}

{{facts.settings}}

- O dialeto SQL da consulta: quais palavras-chave, aspas e operadores o formatador conhece. {#setting.dialect}
- Como as palavras-chave e os tipos de dados são escritos. {{ui:keywordCases.preserve}} os mantém como digitados. Nomes
  de tabelas, colunas e funções nunca são alterados. {#setting.keywordCase}
- Quanto cada nível é recuado: 2 ou 4 espaços, ou uma tabulação. {{ui:indents.tab}} não é oferecida com um layout
  tabular, que alinha com espaços. {#setting.indent}
- {{ui:layouts.standard}} põe o conteúdo de cada cláusula nas linhas abaixo dela. {{ui:layouts.tabularLeft}} e
  {{ui:layouts.tabularRight}} põem as palavras-chave em uma coluna própria, alinhadas à esquerda ou à direita, e o
  conteúdo ao lado delas. {#setting.layout}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## A partir da nova guia {#new-tab}

{{facts.newTab}}

## Perguntas e respostas {#faq}

### Ele verifica se meu SQL é válido? {#faq.valid}

Não: {{ui:panes.notChecked}} O formatador lê a consulta só até onde precisa para formatá-la. Uma consulta que o banco
de dados recusaria, com uma coluna que não existe ou até palavras que não são SQL, ainda é formatada. Só o que ele não
consegue ler no {{ui:options.dialect}} escolhido o interrompe, com uma mensagem que indica a linha e a coluna.

### O que significam as mensagens de erro? {#faq.errors}

Cada mensagem começa com a linha e a coluna; clique nela para levar o cursor até lá.

- {{ui:errors.endsTooEarly}}: a consulta termina antes de um parêntese, um `CASE` ou uma instrução ser fechado.
- Um trecho inesperado da consulta, entre aspas: o formatador não consegue lê-lo aqui. Um parêntese de fechamento a
  mais é `")"`; um `CASE` sem `END` para na palavra que vem depois; uma string sem a aspa de fechamento é mostrada a
  partir da aspa.
- {{ui:errors.unclosedComment}}: um comentário de bloco que nunca fecha.
- Parênteses aninhados em mais de {{facts.limits.MAX_NESTING}} níveis são recusados antes da formatação, que levaria
  tempo demais; {{ui:errors.tooDeep}} aparece quando o formatador fica sem pilha em um aninhamento profundo.
- {{ui:errors.changed}}: o resultado seria diferente da sua consulta em mais do que espaços, quebras de linha e caixa
  das palavras-chave, por isso não é mostrado.
- {{ui:messages.notUtf8}} Um arquivo deve ser UTF-8.

### Por que ele diz que o SQL padrão não tem esta sintaxe? {#faq.dialect}

{{ui:dialects.standard}} não tem a sintaxe de nenhum banco de dados em particular. Quando a consulta não é analisada
ali e mostra um sinal de outro dialeto fora de suas strings e comentários, a mensagem cita os dialetos a tentar:

- um acento grave: {{logic:MySQL}}, {{logic:MariaDB}}, {{logic:BigQuery}}, {{logic:Spark}}, {{logic:ClickHouse}};
- `::`: {{logic:PostgreSQL}}, {{logic:Redshift}}, {{logic:DuckDB}}, {{logic:Snowflake}};
- um nome entre colchetes: {{logic:SQL Server}};
- `#` no início de uma linha: {{logic:MySQL}}, {{logic:MariaDB}};
- `$1`: {{logic:PostgreSQL}}, {{logic:DuckDB}}.

Escolha seu banco de dados em {{ui:options.dialect}} e a consulta é formatada.

### Quais dialetos SQL ele suporta? {#faq.dialects}

{{ui:dialects.standard}}, {{logic:PostgreSQL}}, {{logic:MySQL}}, {{logic:MariaDB}}, {{logic:SQLite}}, {{logic:SQL
Server}} (T-SQL), {{logic:Oracle PL/SQL}}, {{logic:BigQuery}}, {{logic:Snowflake}}, {{logic:Redshift}}, {{logic:Spark}},
{{logic:Trino}}, {{logic:DuckDB}} e {{logic:ClickHouse}}; {{facts.defaults.dialect}} por padrão. O dialeto decide quais
aspas, comentários, operadores e palavras-chave o formatador conhece. O `#`, por exemplo, inicia um comentário em
{{logic:MySQL}}, {{logic:MariaDB}}, {{logic:BigQuery}} e {{logic:ClickHouse}}, é um operador em {{logic:PostgreSQL}},
{{logic:SQL Server}} e {{logic:Redshift}}, e é um erro nos demais. Os parâmetros da consulta ficam como foram escritos:
`?`, `:nome`, `@nome`, `$1`, ou o `{id:UInt32}` do {{logic:ClickHouse}}.

### A formatação vai alterar minha consulta? {#faq.changes}

Só o layout e, a menos que você escolha {{ui:keywordCases.preserve}}, a caixa das palavras-chave e dos tipos de dados.
Os comentários ficam onde estavam, um comentário de bloco de várias linhas sai byte a byte igual, e strings, nomes entre
aspas e números são mantidos como foram escritos. Nomes de tabelas, colunas e funções mantêm sua caixa. Antes de o
resultado ser mostrado, ele é comparado com a sua consulta palavra por palavra; se qualquer outra coisa diferir, a
ferramenta diz {{ui:errors.changed}} no lugar dele. As quebras de linha do resultado são avanços de linha (LF), e uma
quebra de linha dentro de uma string é mantida como estava.

### Como os layouts e a caixa das palavras-chave se diferenciam? {#faq.modes}

{{ui:layouts.standard}}, o padrão, põe cada cláusula em sua própria linha e suas colunas e condições com recuo embaixo
dela. {{ui:layouts.tabularLeft}} e {{ui:layouts.tabularRight}} põem as palavras-chave em uma coluna própria, alinhadas à
esquerda ou à direita, com o conteúdo ao lado; eles alinham com espaços, então {{ui:indents.tab}} não é oferecida com
eles. {{ui:options.keywordCase}} é {{facts.defaults.keywordCase}} por padrão, ou {{ui:keywordCases.lower}}, ou
{{ui:keywordCases.preserve}} para manter as palavras-chave como digitadas. A vírgula fica no fim da linha: não há opção
para pôr as vírgulas no começo.

### Ele formata várias instruções de uma vez? {#faq.statements}

Sim. Instruções separadas por `;` são formatadas uma depois da outra, com uma linha em branco entre elas. Em
{{logic:Oracle PL/SQL}}, as instruções entre `BEGIN` e `END` são formatadas cada uma por si, sem recuo sob o bloco.

### Posso manter parte de uma consulta como está? {#faq.disable}

Sim. O texto entre os comentários `/* sql-formatter-disable */` e `/* sql-formatter-enable */` sai como está.

### Que tamanho de consulta ele aguenta? {#faq.limits}

Até {{facts.limits.MAX_INPUT}} caracteres; acima disso a ferramenta diz {{ui:messages.tooLarge max=MAX_INPUT}} Uma
consulta de até {{facts.limits.LIVE_INPUT}} caracteres é formatada enquanto você digita. Uma maior diz
{{ui:messages.large}} A formatação roda em um worker em segundo plano, então a página continua respondendo, e uma
execução que demora demais é interrompida. Um resultado muito longo não é mostrado no campo, mas {{kit:copy.copy}} e
{{ui:options.save}} ainda levam tudo.

### Minha consulta é enviada para algum lugar? {#faq.sent}

Não. A consulta é formatada em um worker da aba do navegador, e o código da ferramenta não faz nenhuma requisição de
rede, então ela funciona offline também. Com o Pro, o histórico guarda a consulta, as opções e o resultado neste
navegador. Uma consulta com uma senha ou uma chave secreta escrita nela, como `IDENTIFIED BY` ou `PASSWORD '…'`, só é
guardada criptografada com uma senha mestra, e não é guardada de jeito nenhum sem uma ou com o histórico bloqueado.
Outros dados de uma consulta são guardados como digitados.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
