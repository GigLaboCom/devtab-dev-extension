---
title: Conversor de KB, KiB e Mbps para MB/s
description: 'Converta bytes, KB e KiB, MB e MiB, bits e Mbps com exatidão e calcule quanto tempo leva uma transferência. Diz como KB, MB e GB foram lidos. Nada é enviado.'
draft: true
keywords: [conversor de unidades de dados, kb para kib, mb para mib, gib para gb, mbps para mb/s, conversor de bytes, calculadora de tempo de transferência]
params:
  keyphrases: [conversor de unidades de dados, calculadora de tempo de transferência]
---

# Conversor de unidades de dados, KB e KiB, Mbps para MB/s

{{facts.summary}}

{{media.demo}}

A ferramenta Data Units converte um tamanho ou uma taxa para todas as unidades de uma vez: decimais (kB, MB, GB) e
binárias (KiB, MiB, GiB), bytes e bits. Os números são exatos, calculados com inteiros e frações, e não com ponto
flutuante. Também calcula o tempo que uma transferência leva, a taxa de que ela precisa ou o tamanho que ela move.

Funciona na guia do navegador, offline. Nada do que você digita é enviado a lugar nenhum.

## Como funciona {#how}

Em {{ui:tasks.convert}}, digite um valor em {{ui:fields.value}}: um tamanho como `1.5 GiB` ou `250 MB`, ou uma taxa como
`100 Mbps` ou `12.5 MB/s`. Um número sozinho são bytes; um `b` minúsculo é um bit, um `B` maiúsculo um byte, e uma nota diz
como uma unidade duvidosa foi lida. Todas as unidades aparecem abaixo, cada linha com o seu botão de copiar; a cópia é o
número sem separação de dígitos.

KB, MB e GB significam potências de 1.000 para uns e de 1.024 para outros (o Windows entre eles).
{{ui:options.reading}} escolhe qual, e uma linha abaixo do campo diz o que a outra leitura daria.

{{ui:tasks.transfer}} recebe dois entre um tamanho, uma taxa e um tempo e calcula o terceiro; {{ui:fields.overhead}}
tira da taxa uma parte para a sobrecarga do protocolo. {{ui:tasks.suffixes}} é uma tabela de como programas como dd,
Kubernetes, a JVM e o Redis leem os sufixos de tamanho.

## Passo a passo {#steps}

### Converter um tamanho {#tour.main}

1. Cole um tamanho: todas as unidades de uma vez, decimais e binárias, exatas até o último dígito. {#step.main.value}
2. Abaixo, o mesmo tamanho em bits. {#step.main.bits}
3. Cada linha copia o seu número, sem a separação de dígitos. {#step.main.copy}

### Como o MB é lido {#tour.reading}

1. `250 MB` é lido como decimal: 250.000.000 bytes. A linha abaixo do campo diz o que o binário daria.
   {#step.reading.decimal}
2. Com {{ui:readings.binary}}, MB significa 1.048.576 bytes, e 250 MB são exatamente 250 MiB. {#step.reading.binary}

### Quanto tempo leva uma transferência {#tour.transfer}

{{media.shot.transfer}}

1. 4,7 GB a 100 Mbps levam 6 minutos e 16 segundos. {#step.transfer.rate}
2. Cada linha copia por conta própria: aqui o tempo como h:mm:ss. {#step.transfer.copy}

## Configurações {#settings}

{{facts.settings}}

- O que a ferramenta faz: converter um valor, calcular uma transferência ou mostrar como programas leem sufixos de
  tamanho. {#setting.task}
- Se KB, MB e GB são potências de 1.000 (SI) ou de 1.024 (JEDEC, Windows). KiB, MiB, GiB e kB nunca deixam dúvida.
  {#setting.reading}
- {{ui:digits.exact}} mostra todos os dígitos; um número de algarismos significativos arredonda os longos, marcados com ≈.
  {#setting.digits}
- Qual entre tamanho, taxa e tempo {{ui:tasks.transfer}} calcula a partir dos outros dois. {#setting.solve}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## Da nova guia {#new-tab}

{{facts.newTab}}

## Perguntas e respostas {#faq}

### Qual é a diferença entre MB e MiB? {#faq.mib}

kB, MB e GB levam os prefixos SI quilo, mega e giga, que são potências de 1.000
([prefixos SI](https://www.bipm.org/en/measurement-units/si-prefixes)): 1 MB são 1.000.000 de bytes. KiB, MiB e GiB são os
prefixos binários da IEC, potências de 1.024: 1 MiB são 1.048.576 bytes. KB, MB e GB também são usados para potências de
1.024, no Windows entre outros, então a ferramenta os lê conforme {{ui:options.reading}}, {{facts.defaults.reading}} por
padrão, e a linha abaixo do campo diz o que a outra leitura dá: `250 MB` são 250.000.000 de bytes, ou 262.144.000 bytes
como binário. Um `k` minúsculo, como em `kB`, é sempre 1.000, e as unidades com `i` são sempre binárias.

### Por que um disco de 1 TB aparece como 931 GB? {#faq.drive}

1 TB lido como decimal são 1.000.000.000.000 de bytes, que são 931,322574615478515625 GiB. Um programa que conta em
potências de 1.024 e escreve o resultado como GB mostra isso como 931 GB. Digite `1 TB` para ver em todas as unidades.

### Como converto Mbps em MB/s? {#faq.mbps}

Divida por 8: um byte tem 8 bits. `100 Mbps` são 12,5 MB/s, ou 11,920928955078125 MiB/s. Uma taxa de bits não segue
{{ui:options.reading}}: as velocidades de link são SI, então `100 Mbps` são sempre 100.000.000 de bits por segundo, enquanto
`MB/s` segue a leitura, como os tamanhos. Em uma unidade, um `b` minúsculo é um bit e um `B` maiúsculo um byte: `20mb` é
lido como megabits, e uma nota diz isso e como escrever megabytes. As taxas são por segundo: `Mbps`, `Mbit/s`, `MB/s`,
`MiB/s`; `5 MB/h` é recusado e a ferramenta pede `MB/s`.

### Quanto tempo vai levar uma transferência? {#faq.transfer}

{{ui:tasks.transfer}} recebe dois entre um tamanho, uma taxa e um tempo e calcula o terceiro: `4.7 GB` a `100 Mbps` levam
6 minutos e 16 segundos. Um tempo pode ser escrito como {{ui:placeholders.time}}. {{ui:fields.overhead}} tira da taxa uma
parte para a sobrecarga do protocolo: com 12,5 %, a taxa efetiva é 87,5 Mbps, e a mesma transferência leva cerca de 7
minutos e 9,714 segundos.

### Como ele lê vírgulas e pontos em um número? {#faq.numbers}

Um número como `1,500` ou `1.500`, com uma marca e exatamente três dígitos depois dela, pode significar duas coisas, então
a ferramenta diz como o leu: `1,500 MB` como 1500 (vírgula entre milhares) e `1.500 MB` como 1,5 (ponto decimal), cada um
com uma nota de como escrever o outro. Fora isso, uma marca única é a marca decimal: `1,5 GB` são 1,5 GB. Com as duas, a
última é a marca decimal: `1,234.5` e `1.234,5` são o mesmo número. Espaços e `_` podem agrupar dígitos, e `1e9 B` é um
expoente. Um número sozinho são bytes: {{ui:notes.noUnit}}

### O que significam as mensagens de erro? {#faq.messages}

A maioria nomeia a coluna em que está o problema.

- `512m`, `4K` ou `256Mi`: um prefixo sem `B` ou `bit` não é uma unidade. A ferramenta oferece as três leituras, como
  `4 kB`, `4 KiB` ou `4 kbit`, e aponta para {{ui:tasks.suffixes}}.
- Uma unidade desconhecida, como `XB`, é recusada com uma lista das unidades que a ferramenta conhece.
- {{ui:errors.negative}} {{ui:errors.sign}}
- {{ui:errors.noNumber}} {{ui:errors.leadingMark}}
- {{ui:errors.zeroRate}}
- Um valor com mais de {{facts.limits.MAX_TEXT}} caracteres é recusado.

### O que significam K, M e G no dd, no Kubernetes ou na JVM? {#faq.suffixes}

Depende do programa. {{ui:tasks.suffixes}} lista como nove programas leem os sufixos de tamanho, cada um segundo a sua
própria documentação. A JVM: {{ui:suffixes.rows.jvm.means}}. O Redis: {{ui:suffixes.rows.redis.means}}. A memória do
Kubernetes: {{ui:suffixes.rows.kubernetes.means}}.

### Os números são exatos? {#faq.exact}

Sim. A ferramenta trabalha com inteiros e frações, e não com ponto flutuante, então `1.5 GiB` são exatamente 1.610.612.736
bytes, e um valor pequeno é escrito com todos os dígitos, nunca com expoente. Uma fração que nunca termina é arredondada e
marcada com `≈`; o tempo de uma transferência também dá a fração exata, como 3008/7 segundos. {{ui:options.digits}}
arredonda números longos para menos algarismos significativos; a parte inteira nunca é encurtada.

### Algo do que eu digito é enviado a algum lugar? {#faq.sent}

Não. A ferramenta calcula tudo na guia do navegador, e o código dela não faz nenhuma requisição de rede, então funciona
offline também. Com o Pro, o histórico guarda neste navegador os valores que você converteu e os campos de uma
transferência, com a forma como KB, MB e GB foram lidos, em texto aberto: uma senha mestra não os criptografa.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
