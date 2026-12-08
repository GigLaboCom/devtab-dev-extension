---
title: Expressão cron e próximas execuções
description: 'Expressão cron explicada em palavras simples, com as próximas execuções em qualquer fuso horário. Cron Unix, com segundos e Quartz, na guia.'
draft: true
keywords: [expressão cron, expressão cron, crontab, explicador de cron, próxima execução do cron, cron quartz, agendamento cron]
params:
  keyphrases: [explicador de expressão cron, próximas execuções do cron]
---

# Expressão cron explicada com as próximas execuções

{{facts.summary}}

{{media.demo}}

A ferramenta Cron lê uma expressão cron, diz para qual dialeto a tomou, descreve o agendamento em palavras e lista os
próximos horários em que ele executa, com quanto falta para cada um.

Funciona na guia do navegador, offline. Nada do que você digita é enviado a lugar nenhum.

## Como funciona {#how}

Digite ou cole uma expressão em {{ui:options.expression}}. Abaixo do campo, a ferramenta diz como a leu: cron Unix com 5
campos, cron com segundos com 6, ou Quartz com 6 ou 7. Uma macro como `@daily` é expandida, e uma linha inteira de
crontab é aceita: o comando depois do quinto campo é ignorado. Um erro nomeia a coluna em que está.

Em seguida vêm a descrição em palavras, notas onde as regras do cron são fáceis de ler errado e a tabela das próximas
execuções no {{ui:options.timeZone}} escolhido. Na mudança do horário de verão, a tabela marca as execuções que se
deslocam, e uma linha explica o que o cron faz nesse caso. {{ui:buttons.copyDescription}} e {{ui:buttons.copyRuns}}
copiam uma ou outra; as execuções são copiadas como horários ISO 8601 com o deslocamento.

## Passo a passo {#steps}

### Ler uma expressão e suas próximas execuções {#tour.main}

1. Cole uma expressão: a ferramenta diz como a leu e a descreve em palavras. {#step.main.expression}
2. As próximas execuções, com quanto falta para cada uma: a primeira é em 14 horas. {#step.main.runs}
3. {{ui:buttons.copyRuns}} as copia como horários ISO 8601. {#step.main.copy}

### Dia do mês ou dia da semana {#tour.dayOr}

1. Com os dois campos de dia preenchidos, vale qualquer um, e uma nota avisa. {#step.dayOr.both}

### Uma linha de um crontab {#tour.crontab}

{{media.shot.crontab}}

1. Uma linha inteira de crontab também é lida: o comando depois do quinto campo é ignorado. {#step.crontab.line}

## Configurações {#settings}

{{facts.settings}}

- Como os campos são lidos. {{ui:dialects.auto}} vai pelo número deles: 5 é cron Unix, 7 é Quartz, e 6 é Quartz quando um
  campo de dia é `?`, e cron com segundos nos outros casos. Escolha um dialeto para ler a expressão só pelas regras dele.
  {#setting.dialect}
- O fuso em que as próximas execuções são contadas e mostradas. Seu próprio fuso e o UTC ficam no topo da lista.
  {#setting.timeZone}
- Quantas próximas execuções a tabela lista. {#setting.runs}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## Da nova guia {#new-tab}

{{facts.newTab}}

## Perguntas e respostas {#faq}

### O que significam as mensagens de erro? {#faq.errors}

Um erro começa com a coluna do item com defeito, contada em caracteres a partir de 1. Os mais comuns:

- Um número fora do seu campo nomeia o campo e o intervalo: minuto 0–59, hora 0–23, dia do mês 1–31, mês 1–12, dia da
  semana 0–7 (1–7 no Quartz) e ano {{facts.limits.MIN_YEAR}}–{{facts.limits.MAX_YEAR}}. Os cinco primeiros são os
  intervalos do [crontab POSIX](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/crontab.html#tag_20_25_07),
  com o 7 acrescentado para domingo.
- Um intervalo deve crescer: `22-2` volta, porque um intervalo não passa da meia-noite nem do fim da semana. Escreva dois
  intervalos: `22-23,0-2`.
- Um passo depois de `/` deve ser um número inteiro a partir de 1: `*/0` e `*/x` são recusados.
- {{ui:errors.emptyItem}}: duas vírgulas seguidas, ou uma vírgula em qualquer ponta de uma lista.
- Uma expressão com mais de {{facts.limits.MAX_INPUT}} caracteres é recusada antes de ser lida.

### O que significa ? em uma expressão cron? {#faq.question}

`?` significa qualquer dia e deixa a escolha do dia para o outro campo de dia. Só os dois campos de dia o aceitam, e só
como o campo inteiro: senão a ferramenta diz {{ui:errors.questionDaysOnly}} ou {{ui:errors.questionWhole}}. O Quartz o
exige em exatamente um deles: {{ui:errors.quartzNeedsQuestion}} quando nenhum o tem, e {{ui:errors.quartzOneQuestion}}
quando os dois o têm. No cron Unix e no cron com segundos, `?` é lido como `*`.

### O que significam 5, 6 e 7 campos? {#faq.fields}

Cinco campos são o cron Unix: minuto, hora, dia do mês, mês e dia da semana
([crontab POSIX](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/crontab.html#tag_20_25_07)). Seis campos
põem os segundos primeiro, como faz o Spring. O Quartz aceita seis ou sete: os segundos primeiro e um ano opcional por
último. Com {{ui:options.dialect}} em {{ui:dialects.auto}}, seis campos são lidos como Quartz quando um campo de dia é
`?`, e como cron com segundos nos outros casos; abaixo do campo a ferramenta diz como leu a expressão. Escolha um dialeto
para ler a expressão só pelas regras dele: ele então aceita apenas o seu número de campos. Seis campos com o ano por
último e sem segundos não são nenhum destes: `0 12 * * ? *` diz {{ui:errors.questionDaysOnly}}.

### O domingo é 0 ou 7? {#faq.sunday}

Os dois, no cron Unix e no cron com segundos: o
[crontab POSIX](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/crontab.html#tag_20_25_07) numera os dias de
0 a 6 a partir do domingo, e a ferramenta também aceita 7 como domingo, então `5-7` é de sexta a domingo. O Quartz numera
os dias de 1 = domingo a 7 = sábado, e 0 fica fora do intervalo. Com seis ou sete campos e um número no dia da semana,
uma nota diz como foi lido. Com segundos: {{ui:notes.secondsDowNumbers}} Quartz: {{ui:notes.quartzDowNumbers}} Nomes como
`MON` ou `fri` significam o mesmo dia em todos os dialetos.

### Como o dia do mês e o dia da semana se combinam? {#faq.days}

Com os dois campos de dia preenchidos, um dia que corresponde a qualquer um deles é um dia de execução: essa é a regra do
cron ([crontab POSIX](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/crontab.html#tag_20_25_07)). Assim,
`0 0 1 * MON` executa no dia 1º de cada mês e em toda segunda-feira, e a ferramenta diz {{ui:notes.or}} Quando um dos
dois campos começa com `*`, o dia deve corresponder a ambos: `0 0 1 * */2` executa no dia 1º só quando é domingo, terça,
quinta ou sábado, e a ferramenta diz {{ui:notes.andStar}} No Quartz um campo de dia é sempre `?`, então o outro decide
sozinho.

### Ele lê L, W e #? {#faq.special}

Sim, em todos os dialetos e em qualquer caixa, cada um como o campo de dia inteiro:

- `L` é o último dia do mês, `L-3` três dias antes dele, `LW` o último dia útil (de segunda a sexta).
- `15W` é o dia útil mais próximo do dia 15, nunca em outro mês: quando o dia 1º é sábado, `1W` é a segunda-feira, dia 3.
- `FRIL` é a última sexta-feira do mês, e `MON#2` a segunda segunda-feira. `MON#5` executa só nos meses que têm uma
  quinta segunda-feira.

Em uma lista com outros valores eles são recusados: {{ui:errors.domWhole}} ou {{ui:errors.dowWhole}}. `L` sozinho no dia
da semana diz {{ui:errors.dowLAlone}}.

### Como ele trata fusos horários e horário de verão? {#faq.dst}

As execuções são contadas nos relógios do fuso em {{ui:options.timeZone}}: {{facts.defaults.timeZone}} até você escolher
outro, com o seu próprio fuso no topo da lista. {{ui:buttons.copyRuns}} as copia como horários ISO 8601 com o
deslocamento. Quando os relógios mudam, a tabela marca as execuções que se deslocam, {{ui:runs.afterGap}} ou
{{ui:runs.repeated}}, e diz: {{ui:runs.dst}} Um horário fixo significa que nem o campo de minuto nem o de hora começa com
`*`. Em Europe/Berlin, `30 2 * * *` executa às 03:00 na noite em que os relógios avançam, e `*/30 2 * * *` não executa
nessa noite.

### Por que ele diz que a expressão nunca executa? {#faq.never}

A ferramenta procura execuções dia a dia, até {{facts.limits.HORIZON_YEARS}} anos à frente (um ciclo inteiro do
calendário), e quando não acha nenhuma diz por quê:

- Nenhum mês selecionado tem o dia: `0 0 30 2 *` pede o dia 30 de fevereiro.
- O campo de ano só tem anos que já passaram.
- Nenhum dia corresponde: {{ui:noRuns.never years=HORIZON_YEARS}}

A descrição em palavras continua mostrando o que a expressão pede.

### Posso colar uma linha de um crontab? {#faq.crontab}

Sim. Quando a sexta palavra é um comando ou um nome de usuário, e não um campo cron, a ferramenta lê os cinco primeiros
campos como cron Unix e diz {{ui:readAs.crontab}}. As macros `@yearly`, `@annually`, `@monthly`, `@weekly`, `@daily`,
`@midnight` e `@hourly` são expandidas nos seus cinco campos, em qualquer caixa. `@reboot` não tem horários para listar:
{{ui:errors.reboot}}

### A expressão é enviada a algum lugar? {#faq.sent}

Não. A ferramenta lê a expressão, a descreve e calcula as execuções na guia do navegador; o código dela não faz nenhuma
requisição de rede, então funciona offline. Com o Pro, o histórico guarda neste navegador as expressões que você digitou
ou colou, com o dialeto, o fuso horário e o número de execuções, em texto aberto. As execuções são calculadas de novo
quando uma entrada é aberta.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
