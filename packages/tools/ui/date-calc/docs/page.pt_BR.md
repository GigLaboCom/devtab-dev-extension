---
title: Calculadora de datas e fusos horários
description: 'Calcule o tempo entre duas datas, some ou subtraia uma duração e veja um momento em vários fusos horários. As mudanças de horário entram na conta e são citadas.'
draft: true
keywords: [calculadora de datas, dias entre duas datas, diferença entre datas, somar dias a uma data, conversor de fuso horário, duração iso 8601]
params:
  keyphrases: [calculadora de datas, dias entre datas]
---

# Calculadora de datas e fusos horários

{{facts.summary}}

{{media.demo}}

A calculadora de datas tem três partes em uma só página: {{ui:parts.difference}}, {{ui:parts.shift}} e
{{ui:parts.zones}}. Cada campo de momento tem seu próprio fuso horário e um botão {{ui:moment.now}}. Ela funciona na
aba do navegador e também offline.

A conta usa as regras de fuso horário do seu navegador. Quando o relógio muda entre dois momentos, a ferramenta avisa e
mostra onde os dias do calendário e o tempo exato se separam.

## Como funciona {#how}

Um campo de momento aceita uma data (`2024-03-31`), uma data com hora (`2024-03-31T14:30`), um momento com deslocamento
ou fuso (`2024-03-31T14:30:00Z`) ou um timestamp Unix em segundos ou milissegundos. Uma data com hora sem deslocamento é
lida no fuso escolhido ao lado do campo. Abaixo do campo, a ferramenta diz como leu o texto ou por que não conseguiu.

{{ui:parts.difference}} dá o intervalo de {{ui:fields.from}} até {{ui:fields.to}} de três maneiras:
{{ui:rows.calendar}} em anos, meses e dias, {{ui:rows.calendarDays}} e {{ui:rows.exact}} em dias de 24 horas.
Abaixo estão os totais em uma unidade cada e duas durações ISO 8601. As unidades do calendário são contadas no relógio
do fuso de {{ui:fields.from}}.

{{ui:parts.shift}} desloca {{ui:fields.start}} por uma {{ui:fields.duration}}: `1h30m`, `90 min`, `2 weeks`, `-3d` ou
ISO 8601, como `P3DT4H`. Um dia é um dia do calendário, então um dia atravessando uma mudança de horário pode ter 23 ou
25 horas. Um mês a partir de 31 de janeiro termina no último dia de fevereiro, e a ferramenta avisa.

{{ui:parts.zones}} mostra um momento em cada fuso da sua lista: a hora local, o deslocamento e se o horário de verão
está em vigor. Você monta a lista e pode reordená-la.

Nada acompanha o relógio: um campo vazio continua vazio, e {{ui:moment.now}} escreve o segundo atual uma única vez.

## Passo a passo {#steps}

### Tempo entre dois momentos {#tour.main}

1. Digite o primeiro momento em {{ui:fields.from}}. A ferramenta diz como o leu. {#step.main.from}
2. Digite o segundo em {{ui:fields.to}}: a diferença aparece em unidades do calendário e em tempo exato. {#step.main.to}
3. Os totais dão o mesmo intervalo em uma unidade cada. {#step.main.totals}
4. Copie uma linha, aqui a duração ISO 8601. {#step.main.copy}

### Somar ou subtrair uma duração {#tour.shift}

1. {{ui:moment.now}} escreve o momento atual em {{ui:fields.start}}, até o segundo. {#step.shift.now}
2. Digite uma duração. Um mês após 31 de janeiro termina em fevereiro, e a ferramenta avisa. {#step.shift.duration}
3. {{ui:operation.subtract}} volta pela mesma duração. {#step.shift.subtract}

### Um momento em vários fusos horários {#tour.zones}

{{media.shot.zones}}

1. Digite um momento em {{ui:fields.moment}}: cada fuso da lista mostra sua hora local. {#step.zones.moment}
2. Busque um fuso em {{ui:fields.addZone}} e tecle Enter para adicioná-lo. {#step.zones.add}
3. {{ui:table.copyAll}} copia o momento em cada fuso, uma linha cada. {#step.zones.copyAll}

## Configurações {#settings}

{{facts.settings}}

- Os fusos da parte {{ui:parts.zones}}, na ordem que você definir: no início, o fuso do seu navegador e UTC.
  {#setting.zones}
- Se {{ui:parts.shift}} soma a duração ou a subtrai. {#setting.operation}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## Pela nova guia {#new-tab}

{{facts.newTab}}

## Perguntas e respostas {#faq}

### A contagem de dias inclui o último dia? {#faq.inclusive}

Não. {{ui:parts.difference}} conta de {{ui:fields.from}} até {{ui:fields.to}} como um relógio conta: de 2024-01-31
a 2024-02-29 são 29 dias, e a mesma data nos dois campos dá 0. Uma data sem hora é meia-noite no fuso ao lado do campo.
Para uma contagem que inclua a primeira e a última data, some um dia.

### Qual é a diferença entre {{ui:rows.calendar}}, {{ui:rows.calendarDays}} e {{ui:rows.exact}}? {#faq.rows}

{{ui:rows.calendar}} dá anos, meses e dias, depois o tempo que sobra; {{ui:rows.calendarDays}} dá o mesmo intervalo
com o dia como maior unidade. Os dois são contados no relógio do fuso de {{ui:fields.from}}. {{ui:rows.exact}} é o
tempo que passou, em dias de 24 horas. Eles se separam quando o relógio mudou no meio do caminho: de 1º de março a 1º de
abril de 2024 em Europe/Berlin são 1 mês, 31 dias do calendário e 30 dias e 23 horas exatos. Os totais dão o tempo
exato em uma unidade cada; um total que não termina em seis casas decimais é arredondado e marcado com `≈`.
{{ui:rows.isoExact}} conta em horas, `PT743H`, porque o dia de uma duração ISO 8601 é um dia do calendário, não 24
horas.

### Quanto é um mês depois de 31 de janeiro? {#faq.months}

O último dia de fevereiro: 2024-01-31 mais um mês é 2024-02-29, 2023-01-31 mais um mês é 2023-02-28, e uma nota diz que
o dia 31 não existe em fevereiro e que o último dia foi usado. 29 de fevereiro de 2024 mais um ano é 28 de fevereiro de
2025. Por isso, somar um mês e subtrair de novo nem sempre volta ao ponto de partida: 2024-02-29 menos um mês é
2024-01-29. Primeiro se somam anos e meses, depois semanas e dias, depois horas e unidades menores: `P1M1D` a partir de
2023-01-30 é 2023-03-01. São as regras do [Temporal](https://tc39.es/proposal-temporal/), a proposta do TC39 para datas
em JavaScript, escritas no código da própria ferramenta.

### Como ela trata o horário de verão? {#faq.dst}

Com as regras de fuso horário do seu navegador. Um dia é um dia do calendário: um dia depois de 30 de março de 2024,
12:00 em Europe/Berlin, é 31 de março, 12:00, 23 horas depois, enquanto `24h` dá 13:00. Quando o relógio muda entre
{{ui:fields.from}} e {{ui:fields.to}}, ou entre {{ui:fields.start}} e o resultado, uma nota cita o fuso, seus
deslocamentos nas duas pontas e cada mudança. Em {{ui:parts.zones}}, a coluna {{ui:table.dst}} compara o deslocamento
de um fuso com o menor deslocamento que ele tem naquele ano: acima dele, é horário de verão. {{ui:table.footnote}}

### E se um horário não existe ou acontece duas vezes? {#faq.gap}

Quando o relógio adianta, os horários dentro do intervalo não existem: 02:30 em 2024-03-31 em Europe/Berlin é lido como
03:30, adiantado pelo tamanho do intervalo. Quando o relógio atrasa, um horário acontece duas vezes: a ferramenta
escolhe o primeiro, e sua nota dá o segundo com o deslocamento, `2024-10-27T02:30:00+01:00`, para você digitar no lugar.
Um resultado de {{ui:parts.shift}} que cai nesse ponto é tratado do mesmo modo, e uma nota avisa a cada vez. É a escolha
`compatible` do Temporal. Um momento escrito com deslocamento ou `Z` nunca é ambíguo.

### Quais datas e horas posso digitar? {#faq.formats}

ISO 8601 como a [RFC 3339](https://www.rfc-editor.org/rfc/rfc3339.html) a escreve: uma data (`2024-03-31`), uma data com
hora (`2024-03-31T14:30` ou com espaço no lugar do `T`), com segundos e fração, com deslocamento ou `Z`, e com um fuso
entre colchetes como a [RFC 9557](https://www.rfc-editor.org/rfc/rfc9557.html) acrescenta
(`2023-11-14T23:13:20+01:00[Europe/Berlin]`). Um timestamp Unix de até 11 dígitos é lido como segundos, de 12 a 14
dígitos como milissegundos, e a ferramenta diz qual; mais dígitos são recusados, e {{tool:unix-time}} os lê. O tempo é
contado em milissegundos inteiros: {{ui:says.finerDropped}} {{ui:says.leapSecond}} Uma data que não existe, como
2023-02-29, é recusada com o número de dias do mês. Outras escritas também são recusadas:

- {{ui:says.slashed}}
- {{ui:says.notAMoment}}

### Quais durações posso digitar? {#faq.durations}

Como as pessoas escrevem — `1h30m`, `90 min`, `2 weeks`, `1 year, 2 months and 3 days`, `-3d` — ou como durações ISO
8601, como `P3DT4H` e `PT1.5H` ([RFC 3339, apêndice A](https://www.rfc-editor.org/rfc/rfc3339.html#appendix-A)).
Abaixo do campo, a ferramenta diz como leu a duração, em ISO 8601 e em palavras. As unidades não são convertidas em
maiores: `90 min` continua sendo 90 minutos. As surpresas mais comuns, nas palavras da ferramenta:

- {{ui:says.mIsMinutes}}
- {{ui:says.wholeNumbers}}
- {{ui:says.signAtStart}}
- {{ui:says.isoTimeAfterT}}
- {{ui:says.isoOrder}}

### Ela conta dias úteis ou pula fins de semana? {#faq.business}

Não. Ela conta dias do calendário e tempo exato, e não conhece fins de semana nem feriados. Ela diz o dia da semana: um
campo de momento informa o dia da semana do que leu, e {{ui:parts.shift}} mostra o {{ui:rows.weekday}} do resultado.

### Qual o tamanho máximo de uma entrada, e quais datas são aceitas? {#faq.limits}

Um momento ou uma duração aceita até {{facts.limits.MAX_INPUT}} caracteres, e a lista de {{ui:parts.zones}} comporta
até {{facts.limits.MAX_ZONES}} fusos. O intervalo é o de uma data do JavaScript
([ECMA-262, time values](https://tc39.es/ecma262/#sec-time-values-and-time-range)): {{ui:says.outOfRange}} As mudanças
de horário são listadas uma a uma em intervalos de até {{facts.limits.MAX_SCAN_DAYS}} dias; em intervalos maiores, a
nota dá apenas os deslocamentos nas duas pontas.

### O que eu digito é enviado para algum lugar? {#faq.sent}

Não. A ferramenta calcula na aba do navegador, com os dados de fuso horário do próprio navegador; seu código não faz
nenhuma requisição de rede, e ela funciona offline. Com o Pro, o histórico guarda os momentos, as durações e os fusos
que você informou, em texto claro: uma senha mestra não os criptografa.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
