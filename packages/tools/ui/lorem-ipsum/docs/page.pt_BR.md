---
title: Gerador Lorem ipsum online
description: 'Gerador Lorem ipsum de texto de preenchimento: um número de palavras, frases ou parágrafos, em texto simples ou HTML. Roda na guia, offline, sem enviar nada.'
draft: true
keywords: [gerador lorem ipsum, lorem ipsum, gerador de lorem ipsum, texto de preenchimento, texto de exemplo, texto fictício]
params:
  keyphrases: [gerador de lorem ipsum, texto de preenchimento]
---

# Gerador Lorem ipsum: texto de preenchimento

{{facts.summary}}

{{media.demo}}

A ferramenta Lorem Ipsum cria texto de preenchimento do tamanho de que você precisa: para um layout, um modelo de e-mail,
o teste de uma página ou uma linha de banco de dados. Ninguém vai confundi-lo com um texto de verdade.

As palavras vêm do parágrafo clássico do Lorem ipsum, combinadas ao acaso. O texto é criado na guia do navegador e
funciona offline.

## Como funciona {#how}

A ferramenta abre com três parágrafos já prontos. Escolha {{ui:units.words}}, {{ui:units.sentences}} ou
{{ui:units.paragraphs}} e digite quantos em {{ui:options.count}}: o texto acompanha na hora. A linha abaixo do resultado
conta suas palavras e caracteres.

Mudar uma configuração mantém as escolhas aleatórias feitas até então. Peça quatro parágrafos em vez de três, e os três
primeiros ficam como estavam. {{ui:options.generate}} cria um novo texto com as mesmas configurações. {{kit:copy.copy}}
coloca o resultado inteiro na área de transferência.

## Passo a passo {#steps}

### Palavras, a abertura clássica e uma aleatória {#tour.main}

1. {{ui:units.words}}: três palavras, da abertura clássica. {#step.main.words}
2. Mais palavras: depois da abertura, são aleatórias. {#step.main.count}
3. Desative {{ui:options.startWithLorem}}: tudo aleatório. {#step.main.opening}
4. {{kit:copy.copy}} leva o texto todo. {#step.main.copy}

### Uma quantidade fora do intervalo {#tour.count}

1. Mais de {{facts.limits.MAX_PARAGRAPHS}} parágrafos é recusado: o texto fica como estava. {#step.count.tooMany}
2. De volta ao intervalo: o primeiro parágrafo é o mesmo. {#step.count.inRange}
3. {{ui:options.generate}} cria um novo texto com as mesmas configurações. {#step.count.generate}

## Configurações {#settings}

{{facts.settings}}

- O que a quantidade conta: palavras, frases ou parágrafos. Uma quantidade acima do limite da nova unidade passa a ser
  esse limite. {#setting.unit}
- Quantas palavras, frases ou parágrafos criar. {#setting.count}
- Começa o texto com `Lorem ipsum dolor sit amet, consectetur adipiscing elit.` Desativada, toda palavra é aleatória.
  {#setting.startWithLorem}
- {{ui:formats.plain}} coloca uma linha vazia entre os parágrafos. HTML coloca cada parágrafo em uma tag `<p>`.
  {#setting.format}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## Perguntas e respostas {#faq}

### O que significa Lorem ipsum? {#faq.meaning}

Nada, no conjunto. O parágrafo clássico é uma passagem embaralhada de “De finibus bonorum et malorum”, de Cícero (seções
1.32–33, 45 a.C.): palavras latinas, cortadas e alteradas, que já não formam frases. Ele preenche um layout como um texto
real, e ninguém para para lê-lo.

### Quais palavras ele usa? {#faq.words}

Apenas as palavras do parágrafo clássico que começa com `Lorem ipsum dolor sit amet`, cada uma contada uma vez, em
minúsculas. A ferramenta as sorteia, todas com a mesma chance, e nunca a mesma palavra duas vezes seguidas. Todo texto
começa com as palavras da primeira frase clássica, `Lorem ipsum dolor sit amet, consectetur adipiscing elit.`, a menos
que {{ui:options.startWithLorem}} esteja desativada.

### Qual é o tamanho das frases e dos parágrafos? {#faq.length}

Uma frase tem de 5 a 14 palavras, com uma vírgula em algum ponto do meio quando tem 9 ou mais. Um parágrafo tem de 3 a 6
frases. Para um tamanho exato, escolha {{ui:units.words}}: a linha abaixo do resultado conta as palavras e os
caracteres.

### Quanto texto ele consegue criar? {#faq.limits}

Até {{facts.limits.MAX_WORDS}} palavras, {{facts.limits.MAX_SENTENCES}} frases ou {{facts.limits.MAX_PARAGRAPHS}}
parágrafos. Uma quantidade acima do limite é recusada com uma mensagem abaixo de {{ui:options.count}}; a troca para uma
unidade de limite menor reduz a quantidade até esse limite.

### Ele consegue criar HTML? {#faq.html}

Sim. Com {{ui:options.format}} em HTML, cada parágrafo fica em uma tag `<p>`, um parágrafo por linha.
{{ui:formats.plain}} coloca uma linha vazia entre os parágrafos. As palavras são as mesmas nos dois.

### Por que o texto muda quando mudo uma configuração, e quando não muda? {#faq.random}

Mudar uma configuração mantém as escolhas aleatórias feitas até então: peça quatro parágrafos em vez de três, e os três
primeiros ficam como estavam. {{ui:options.generate}} cria um novo texto com as mesmas configurações. As escolhas vêm do
gerador aleatório criptográfico do navegador. Com o Pro, o histórico guarda as configurações, não o texto: uma entrada
abre com um texto novo.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
