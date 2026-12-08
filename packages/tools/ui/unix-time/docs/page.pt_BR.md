---
title: Converter timestamp para data, Unix
description: 'Converter timestamp para data ou uma data em timestamp Unix, em segundos, milissegundos ou nanossegundos, em qualquer fuso horário. Nada sai da guia.'
draft: true
keywords: [converter timestamp para data, conversor de timestamp unix, conversor de epoch, tempo unix, timestamp para data, data para timestamp, epoch em milissegundos]
params:
  keyphrases: [conversor de timestamp unix, conversor de epoch]
---

# Converter timestamp para data: conversor de timestamp Unix

{{facts.summary}}

{{media.demo}}

A ferramenta Unix Time lê um campo: um timestamp Unix ou uma data escrita como texto. Ela mostra esse momento em todas as
formas comuns de uma vez: o número em quatro unidades, ISO 8601, RFC 2822, a data HTTP, uma data legível, o dia da semana e
do ano, a semana ISO e há quanto tempo foi. Cada valor tem o seu botão de copiar.

Funciona na guia do navegador, offline, e mantém todos os dígitos: um timestamp em nanossegundos não é arredondado.

## Como funciona {#how}

Digite ou cole em {{ui:field.label}}. Um número é um timestamp; a unidade dele é deduzida pela quantidade de dígitos, e a
linha abaixo do campo diz como foi lido. Escolha a unidade você mesmo em {{ui:options.unit}} quando o palpite estiver errado.
Uma data é lida como ISO 8601, RFC 2822, uma data HTTP ou o texto que o `Date` do JavaScript imprime. Uma data sem
deslocamento é lida no fuso horário escolhido.

{{ui:options.timeZone}} acrescenta uma linha com o momento em ISO 8601 nesse fuso; a RFC 2822 e a data legível também são
mostradas nele. Digite parte de um nome para achar um fuso. Até você escolher um, a ferramenta usa o fuso horário do seu
computador.

Um campo vazio mostra a hora de agora, e as linhas mudam a cada segundo. {{ui:field.now}} escreve o momento atual no campo
e o para ali. Um texto que a ferramenta não consegue ler é nomeado abaixo do campo com o motivo, muitas vezes com o jeito de
escrevê-lo.

## Passo a passo {#steps}

### Ler um timestamp em outro fuso horário {#tour.main}

1. Cole um timestamp: a ferramenta diz como o leu e mostra todas as formas. {#step.main.paste}
2. Escolha um fuso horário: uma linha mostra o momento lá. {#step.main.pick}
3. Cada linha tem o seu botão de copiar. {#step.main.copy}

### Escolher a unidade {#tour.unit}

1. Dez dígitos são lidos como segundos. {#step.unit.guess}
2. Escolha {{ui:options.units.ms}}: o mesmo número agora é um momento de 1970. {#step.unit.milliseconds}

### Uma data com barras {#tour.slashes}

{{media.shot.slashes-refused}}

1. Uma data com barras é recusada, com a mesma data escrita com hifens. {#step.slashes.refused}

## Configurações {#settings}

{{facts.settings}}

- Como um número é lido. {{ui:options.units.auto}} deduz pela quantidade de dígitos: até 11 são segundos, até 14
  milissegundos, até 17 microssegundos, até 20 nanossegundos. {#setting.unit}
- O fuso em que o momento é mostrado e em que uma data sem deslocamento é lida. Por padrão, o do seu computador.
  {#setting.timeZone}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## Da nova guia {#new-tab}

{{facts.newTab}}

## Perguntas e respostas {#faq}

### Meu timestamp está em segundos ou milissegundos? {#faq.unit}

Com {{ui:options.unit}} em {{ui:options.units.auto}}, a ferramenta deduz pela quantidade de dígitos: até 11 são segundos,
até 14 milissegundos, até 17 microssegundos e até 20 nanossegundos. Assim `1700000000`, dez dígitos, são segundos, e
`1700000000000`, treze dígitos, são milissegundos: o mesmo momento. A linha abaixo do campo diz como o número foi lido.
Quando o palpite estiver errado, escolha a unidade você mesmo, e o mesmo número vira outro momento. Mais de 20 dígitos é
recusado. {{ui:options.unit}} vale só para números e fica desligado enquanto o campo contém uma data.

### O que é um timestamp Unix? {#faq.what}

O número de segundos desde a época, 1970-01-01T00:00:00Z, como o POSIX define ([POSIX, 4.19 Seconds Since the Epoch](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/V1_chap04.html#tag_04_19)).
Pode ser negativo: `-1` é 1969-12-31T23:59:59Z, e datas anteriores são números negativos maiores. Pode ter fração:
`1700000000.5` é meio segundo depois de `1700000000`.

### O tempo Unix conta segundos bissextos? {#faq.leap}

Não. O POSIX conta todo dia como exatamente 86.400 segundos ([POSIX, 4.19](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/V1_chap04.html#tag_04_19)),
então um segundo bissexto não tem número próprio. Uma data com o segundo 60, como `2016-12-31T23:59:60Z`, diz
{{ui:notes.leapSecond}}

### Um timestamp Unix tem fuso horário? {#faq.zone}

Não. Ele conta a partir de um momento em UTC, então o mesmo número é o mesmo momento em qualquer lugar. O fuso horário muda
só como esse momento é escrito: {{ui:options.timeZone}} acrescenta uma linha com ISO 8601 nesse fuso, e a data RFC 2822, a
data legível, o dia da semana, o dia do ano e a semana ISO o acompanham. Os quatro números, o ISO 8601 em UTC e a data HTTP
ficam iguais. Até você escolher um fuso, a ferramenta usa o do seu computador.

Uma data escrita sem deslocamento é lida no fuso escolhido, e uma nota abaixo do campo diz isso. Um fuso entre colchetes,
como em `2023-11-14T23:13:20[Europe/Berlin]` ([RFC 9557](https://www.rfc-editor.org/rfc/rfc9557.html)), é usado no lugar.
Um horário que os relógios pulam ou repetem quando mudam é apontado: para um horário que acontece duas vezes, a ferramenta
mostra o primeiro e informa o segundo.

### Que formatos de data ele consegue ler? {#faq.formats}

- ISO 8601 e RFC 3339, como `2023-11-14T22:13:20Z` ou `2023-11-14 23:13:20+01:00`, ou uma data sozinha ([RFC 3339, seção 5.6](https://www.rfc-editor.org/rfc/rfc3339.html#section-5.6)).
- RFC 2822, como `Tue, 14 Nov 2023 22:13:20 GMT` ([RFC 5322, seção 3.3](https://www.rfc-editor.org/rfc/rfc5322.html#section-3.3)).
- A data HTTP nas suas três formas, as duas obsoletas também ([RFC 9110, seção 5.6.7](https://www.rfc-editor.org/rfc/rfc9110.html#section-5.6.7)).
- O texto que o `Date` do JavaScript imprime, como `Tue Nov 14 2023 23:13:20 GMT+0100 (Central European Standard Time)`.

Aspas em volta do texto inteiro, como as de um valor copiado de JSON ou de código, são retiradas.

### Por que uma data com barras é recusada? {#faq.slashes}

A ordem do dia e do mês difere entre países: `03/04/2023` é 4 de março em um e 3 de abril em outro. Por isso a ferramenta
não lê nenhuma data com `/` ou `.` e diz como escrevê-la com hifens, AAAA-MM-DD. Quando as duas leituras são possíveis, ela
nomeia as duas. Quando os números não servem em nenhuma, ela diz {{ui:errors.notReadSlashed}}

### O que significam as outras mensagens? {#faq.messages}

- {{ui:errors.exponent}} Um número como `1.7e9`.
- {{ui:errors.decimalComma}} Um número como `1700000000,5`.
- Um número com separadores de dígitos, como `1,700,000,000`: a ferramenta o devolve sem eles.
- {{ui:notes.finerDropped}} Uma fração com mais dígitos do que chegam a um nanossegundo, como `1.0000000001` segundos.
- Um número de oito dígitos que também é uma data de 1900 a 2099, como `20231114`, é lido como timestamp, e uma nota diz
  para escrever a data com hifens.
- Um dia da semana que não combina com a data é apontado, e a data é usada.
- {{ui:errors.hours}} {{ui:errors.minutes}} Um mês ou um dia que não existe também é nomeado.

### Ele converte nanossegundos sem arredondar? {#faq.precision}

Sim. A ferramenta conta nanossegundos inteiros em inteiros grandes, e não em um `Date` do JavaScript, cujo valor de tempo
guarda milissegundos ([ECMAScript, Time Values and Time Range](https://tc39.es/ecma262/#sec-time-values-and-time-range)).
Assim `1700000000123456789` mantém todos os dígitos em {{ui:results.rows.nanoseconds}} e dá
`2023-11-14T22:13:20.123456789Z` em {{ui:results.rows.isoUtc}}.

### Como obtenho o timestamp Unix atual? {#faq.now}

Deixe o campo vazio: {{ui:field.showingNow}} As linhas mudam a cada segundo. {{ui:field.now}} escreve o momento atual no
campo e o para ali: em milissegundos com {{ui:options.units.auto}} ou {{ui:options.units.ms}}, em segundos inteiros com
{{ui:options.units.s}}. Com {{ui:options.units.us}} ou {{ui:options.units.ns}} ele escreve os milissegundos seguidos de
zeros.

### Qual é o maior timestamp que ele lê, e funciona depois de 2038? {#faq.limits}

Funciona depois de 2038: `2147483647` é 2038-01-19T03:14:07Z, e os segundos depois dele são lidos como quaisquer outros. O
intervalo é o dos valores de tempo do JavaScript ([ECMAScript, Time Values and Time Range](https://tc39.es/ecma262/#sec-time-values-and-time-range));
além dele a ferramenta diz {{ui:errors.outOfRange}} Duas linhas têm um intervalo mais estreito: fora dele, a data RFC 2822 e
a data HTTP dizem {{ui:results.years}} A data legível diz {{ui:results.beforeAd}} O campo aceita até
{{facts.limits.MAX_INPUT}} caracteres.

### O que eu digito é enviado a algum lugar? {#faq.sent}

Não. A ferramenta lê e converte na guia do navegador, e o código dela não faz nenhuma requisição de rede, então funciona
offline também. Com o Pro, o histórico guarda os timestamps e as datas que você digitou, com a unidade, o fuso horário e o
instante lido, em texto aberto: uma senha mestra não os criptografa. A unidade e o fuso horário são lembrados para a
próxima vez.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
