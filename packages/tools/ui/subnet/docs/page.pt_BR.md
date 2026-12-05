---
title: Calculadora de sub-redes IPv4 e IPv6
description: 'Calcule rede, máscara, faixa e número de hosts de um bloco CIDR IPv4 ou IPv6, divida-o, associe endereços e resuma listas, offline em uma aba.'
draft: true
keywords: [calculadora de sub-rede, calculadora cidr, calculadora de ip, calculadora de máscara de rede, sub-rede ipv6, dividir sub-rede, resumir cidr]
params:
  keyphrases: [calculadora de sub-rede, calculadora cidr]
---

# Calculadora de sub-redes IPv4 e IPv6

{{facts.summary}}

{{media.demo}}

A Calculadora de Sub-redes lê um bloco IPv4 ou IPv6 e mostra o que ele contém: a rede, a máscara de rede e a máscara
curinga, o primeiro e o último endereço, o endereço de broadcast, os hosts utilizáveis e os bits em binário. Ela divide
um bloco em blocos menores, diz em qual bloco cai cada endereço de uma lista e transforma uma lista de blocos e faixas
no menor número de blocos que os cobrem.

Aqui um endereço é apenas um número: a ferramenta funciona offline na aba do navegador, nada é enviado e nada é
consultado.

## Como funciona {#how}

Escolha uma tarefa em {{ui:tasks.label}}. Em {{ui:tasks.explain}}, digite um bloco em {{ui:fields.block}}: um bloco
CIDR, um endereço com máscara de rede ou máscara curinga, ou um só endereço. As linhas acompanham cada edição, cada uma
com seu próprio botão de copiar. Um endereço com bits de host definidos é lido como o seu bloco, e uma nota abaixo do
campo avisa.

{{ui:tasks.split}} mantém o mesmo bloco e o divide por um novo comprimento de prefixo ou por um número de sub-redes. A
tabela é paginada, e uma divisão de até {{facts.limits.MAX_COPY_ROWS}} sub-redes pode ser copiada inteira.
{{ui:tasks.match}} recebe uma lista de endereços e uma lista de blocos e dá a cada endereço o menor bloco que o contém.
{{ui:tasks.summarize}} une blocos, endereços e faixas no menor número possível de blocos.

Uma lista de até {{facts.limits.LIVE_ENTRIES}} entradas é calculada a cada edição. Uma mais longa é tratada em um
worker em segundo plano um instante depois de você parar de digitar, então a página continua respondendo.

## Passo a passo {#steps}

### Explicar um bloco e dividi-lo {#tour.main}

1. Cole um endereço com seu prefixo: o bloco é explicado. {#step.main.paste}
2. {{ui:tasks.split}} mantém o bloco. {#step.main.split}
3. Um novo prefixo 24 o corta em quatro sub-redes. {#step.main.prefix}
4. {{ui:split.copySubnets}} as coloca na área de transferência. {#step.main.copy}

### Dividir em um número de sub-redes {#tour.count}

1. {{ui:fields.byCount}} pergunta quantas sub-redes você precisa. {#step.count.by}
2. Para três, o bloco é cortado em quatro iguais: a potência de dois mais próxima. {#step.count.number}

### Associar endereços a blocos {#tour.match}

1. Cole os endereços, um por linha. {#step.match.addresses}
2. Cole os blocos: cada endereço recebe o menor bloco que o contém. {#step.match.blocks}
3. {{ui:match.copyOutside}} copia os endereços que não estão em nenhum bloco. {#step.match.outside}

### Resumir uma lista {#tour.summarize}

1. Cole blocos, um por linha: os vizinhos são unidos em um só bloco. {#step.summarize.list}
2. {{ui:summarize.copyAll}} coloca o resultado na área de transferência. {#step.summarize.copy}

## Configurações {#settings}

{{facts.settings}}

- A tarefa com que a ferramenta abre: a que você usou por último. {#setting.task}
- Como {{ui:tasks.split}} divide um bloco: em sub-redes de um novo comprimento de prefixo, ou em pelo menos um número de
  sub-redes. {#setting.by}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## A partir da nova guia {#new-tab}

{{facts.newTab}}

## Perguntas e respostas {#faq}

### Quantos hosts utilizáveis há em uma sub-rede? {#faq.hosts}

Um bloco com comprimento de prefixo n tem 2^(32 − n) endereços IPv4, ou 2^(128 − n) endereços IPv6. Em
{{ui:tasks.explain}}, {{ui:rows.addresses}} dá o número exato, e {{ui:rows.hostCount}} dá os hosts utilizáveis com a
regra embaixo:

- IPv4: {{ui:explain.hostsAllBut4}} Um /24 tem 256 endereços e 254 hosts utilizáveis, um /30 tem 4 e 2.
- Um /31: {{ui:explain.hostsPointToPoint4}} ([RFC 3021, seção 2](https://www.rfc-editor.org/rfc/rfc3021.html#section-2))
- Um /32 ou um /128: {{ui:explain.hostsOne}}
- IPv6: {{ui:explain.hostsAllBut6}} ([RFC 4291, seção 2.6.1](https://www.rfc-editor.org/rfc/rfc4291.html#section-2.6.1))
- Um /127: {{ui:explain.hostsPointToPoint6}} ([RFC 6164, seção 5](https://www.rfc-editor.org/rfc/rfc6164.html#section-5))

Um /64 IPv6 tem 2^64 endereços. Um bloco mais curto que /64 também mostra {{ui:rows.networks64}}: quantas redes /64 ele
contém.

### O que são os endereços de rede e de broadcast? {#faq.broadcast}

O endereço de rede é o primeiro endereço do bloco, com todos os bits de host em 0; a ferramenta o mostra em
{{ui:rows.network}} com o comprimento do prefixo, e em {{ui:rows.first}}. O endereço de broadcast de um bloco IPv4 é o
último endereço, com todos os bits de host em 1, também mostrado em {{ui:rows.last}}. Um /31 e um /32 não têm. Para um
/31, a linha diz {{ui:explain.noBroadcast31}} Para um /32: {{ui:explain.noBroadcast32}} O IPv6 não tem endereço de
broadcast, então um bloco IPv6 não tem essa linha.

### Como transformo um bloco CIDR em uma faixa de endereços, e uma faixa em blocos? {#faq.range}

A faixa de um bloco são seu {{ui:rows.first}} e seu {{ui:rows.last}} em {{ui:tasks.explain}}; {{ui:rows.hosts}} dá a
faixa que um host pode ocupar. No sentido contrário, escreva a faixa como `a - b` em {{ui:tasks.summarize}}: ela dá o
menor número de blocos CIDR que cobrem exatamente esses endereços. Uma faixa digitada em {{ui:fields.block}} recebe
como resposta {{ui:messages.rangeNotBlock}} {{ui:fields.summarizeRange}} leva você até lá. {{ui:tasks.summarize}}
também une uma lista inteira: blocos, endereços e faixas, um por linha ou separados por vírgulas; os que se
sobrepõem ou são adjacentes viram um só, e IPv4 e IPv6 são resumidos separadamente.

### O que é uma máscara curinga? {#faq.wildcard}

Uma máscara de rede invertida: zeros para os bits de rede, uns para os bits de host, como a Cisco a escreve. A máscara
curinga de um /24 (255.255.255.0) é 0.0.0.255. {{ui:tasks.explain}} mostra {{ui:rows.wildcard}} para cada bloco IPv4.
Em {{ui:fields.block}} você pode dar qualquer uma das máscaras depois do endereço: uns e depois zeros é lido como máscara
de rede, zeros e depois uns como máscara curinga, e uma nota diz qual. Uma máscara que não é nenhuma das duas, como
255.0.255.0, é recusada por não ser contígua. Duas máscaras que podem ser lidas dos dois jeitos são tomadas como
máscaras de rede, com uma nota, como
{{logic:0.0.0.0 is read as a netmask (/0). As a wildcard mask (Cisco) it would mean one address: write /32 for that.}}

### Um endereço é privado ou público? {#faq.private}

{{ui:rows.kind}} nomeia a menor entrada dos registros de endereços da IANA que contém o bloco, como os de uso especial
([IPv4](https://www.iana.org/assignments/iana-ipv4-special-registry),
[IPv6](https://www.iana.org/assignments/iana-ipv6-special-registry)), com sua RFC e se o registro o marca como
globalmente alcançável. 10.0.0.0/8, 172.16.0.0/12 e 192.168.0.0/16 são {{logic:Private-Use}}
([RFC 1918, seção 3](https://www.rfc-editor.org/rfc/rfc1918.html#section-3)); 100.64.0.0/10 é
{{logic:Shared Address Space (carrier-grade NAT)}}; fc00::/7 é {{logic:Unique-Local}}. Um bloco IPv4 fora de qualquer
faixa especial é {{logic:Global unicast}}, e um bloco que contém faixas especiais sem estar dentro de uma é
{{logic:Mixed}}. Os registros estão copiados na ferramenta, como lidos em {{logic:2026-11-22}}: nada é consultado.

### Por que ele diz que há bits de host definidos? {#faq.host-bits}

`10.0.12.5/22` é um endereço dentro de um bloco, não o bloco: seus bits de host não são todos 0. A ferramenta os zera,
explica o bloco `10.0.12.0/22`, e uma nota abaixo de {{ui:fields.block}} diz como o leu. O endereço que você digitou
mantém sua própria linha {{ui:rows.address}}, e {{ui:rows.binary}} mostra seus bits. Em uma lista, essas linhas são
lidas do mesmo modo, com uma só nota para todas.

### Que formatos posso digitar, e por que 010.0.0.1 é recusado? {#faq.formats}

{{ui:fields.blockHint}} Um bloco IPv6 aceita só comprimento de prefixo:
{{logic:An IPv6 block takes a prefix length (/48), not a mask.}} Um endereço IPv6 pode ser escrito em qualquer forma da
[RFC 4291, seção 2.2](https://www.rfc-editor.org/rfc/rfc4291.html#section-2.2), e pode levar um índice de zona depois
de `%` ([RFC 4007, seção 11](https://www.rfc-editor.org/rfc/rfc4007.html#section-11)); entre colchetes, a zona se
escreve `%25` ([RFC 6874, seção 2](https://www.rfc-editor.org/rfc/rfc6874.html#section-2)). Uma porta depois de um
endereço (`192.0.2.1:443`, `[2001:db8::1]:443`) é verificada e posta de lado, com uma nota.

O IPv4 é lido como quatro partes decimais de 0 a 255, nada além disso. Formas mais antigas, que os programas leem de
modos diferentes, são recusadas, e a mensagem diz o que um programa assim faria com elas: uma parte com zero à esquerda,
que o [`inet_addr`](https://pubs.opengroup.org/onlinepubs/9799919799/functions/inet_addr.html) lê como octal
(`010.0.0.1` pode ser 10.0.0.1 ou 8.0.0.1); uma parte hexadecimal (`0x0a`); um endereço de duas ou três partes, em que
os zeros são preenchidos (`10.1` é lido como 10.0.0.1); um número único. A mensagem indica a coluna do erro (em uma
lista, a linha).

### Qual é a diferença entre {{ui:tasks.split}} e {{ui:tasks.match}}? {#faq.modes}

{{ui:tasks.split}} corta o bloco de {{ui:fields.block}} em sub-redes iguais. Por {{ui:fields.byPrefix}}, um /22 dividido
em /24 dá quatro sub-redes /24. Por {{ui:fields.byCount}}, a ferramenta toma a próxima potência de dois: três sub-redes
dão quatro, e a linha de resumo diz quantas sobram. {{ui:tasks.match}} recebe uma lista de endereços e uma lista de
blocos e dá a cada endereço o menor bloco que o contém, como um roteador escolhe o prefixo mais longo;
{{ui:tables.inBlocks}} diz quantos blocos o contêm. Um endereço IPv4 só casa com blocos IPv4: `::ffff:10.0.0.1` é um
endereço IPv6 e não está em 10.0.0.0/8.

### Que tamanho de lista ele aguenta? {#faq.limits}

{{ui:fields.block}} aceita até {{facts.limits.MAX_FIELD}} caracteres. Uma lista de {{ui:tasks.match}} ou
{{ui:tasks.summarize}} aceita até {{facts.limits.MAX_ENTRIES}} entradas e {{facts.limits.MAX_LIST_CHARS}} caracteres;
acima disso a ferramenta diz {{ui:lists.tooMany max=MAX_ENTRIES}} ou {{ui:lists.tooLong max=MAX_LIST_CHARS}} Até
{{facts.limits.LIVE_ENTRIES}} entradas são calculadas a cada edição; uma lista mais longa vai para um worker em segundo
plano, então a página continua respondendo. Uma divisão de qualquer tamanho é mostrada página por página, e até
{{facts.limits.MAX_COPY_ROWS}} sub-redes podem ser copiadas de uma vez.

### Funciona offline? Algo é enviado? {#faq.sent}

Sim, funciona offline, e nada é enviado: todo cálculo roda na aba do navegador, e o código da ferramenta não faz
nenhuma requisição de rede. {{ui:rows.reverse}} é apenas escrito: {{ui:explain.reverseNote}} Com o Pro, o histórico
guarda os blocos e listas em que você trabalha neste navegador, em claro: uma senha mestra não o criptografa.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
