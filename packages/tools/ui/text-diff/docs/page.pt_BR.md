---
title: Comparar dois textos ou código lado a lado
description: 'Comparar dois textos ou dois arquivos lado a lado, com destaque de sintaxe e edição ao vivo. A comparação roda na guia do navegador; nada é enviado.'
draft: true
keywords: [comparar dois textos, diff de texto, verificador de diff, comparar texto, comparar código, comparar dois arquivos, diff lado a lado, ferramenta de diff]
params:
  keyphrases: [diff de texto, comparar código, verificador de diff]
---

# Comparar dois textos e código lado a lado

{{facts.summary}}

O Text Diff é o caminho para o Comparar código a partir das ferramentas: abra-o pela lista de ferramentas, pela busca ou
pela paleta, e a extensão vai direto para o Comparar código, a comparação de dois textos. Há uma só comparação no
DevTab.Dev, e é a mesma que você usa para código.

O Comparar código mostra o original à esquerda e o texto alterado à direita. Os blocos alterados são coloridos, as linhas
são numeradas dos dois lados, e um contador diz quantos blocos mudaram e quantas linhas foram adicionadas e removidas. Os
textos são destacados na linguagem que você escolher; a linguagem é escolhida pelo nome do arquivo quando há um.

## Como funciona {#how}

Solte um ou dois arquivos na página, abra-os, cole um texto em cada lado, ou mude um lado para edição e digite. Com dois
arquivos soltos de uma vez, o primeiro é o original. A comparação acompanha cada edição, e um lado que você editou pode ser
salvo em um arquivo.

A comparação roda na guia do navegador, em um módulo compilado a partir de Rust, e funciona offline: os textos nunca são
enviados a lugar nenhum e não são guardados. Até você trazer os seus textos, um exemplo é mostrado.

## O que fica no seu computador {#privacy}

{{facts.history}}

## Perguntas e respostas {#faq}

### Por que o Text Diff abre o Comparar código? {#faq.opens}

O DevTab.Dev tem uma comparação de dois textos, o Comparar código, e o Text Diff é o caminho até ela a partir das
ferramentas: a lista, a busca e a paleta o encontram por palavras como diff, comparar e lado a lado. O Text Diff não tem
página própria; ao ser aberto, ele pede à extensão que vá para o Comparar código.

### O botão Voltar me leva de volta ao lugar onde eu estava? {#faq.back}

Sim. O Text Diff substitui o próprio endereço pelo do Comparar código em vez de acrescentar um, então o Voltar retorna à
página em que você estava antes de abri-lo.

### É seguro colar os meus textos? {#faq.safe}

O próprio Text Diff nunca os vê: ele não recebe texto, não passa nada ao Comparar código, e o código dele não faz nenhuma
requisição de rede. Você traz os textos para o Comparar código. O que o histórico guarda: {{ui:history.records}}

### Posso abri-lo colando um texto ou um diff na nova guia? {#faq.paste}

Não. Uma comparação leva dois textos, e a nova guia vê só o que você cola, então o Text Diff não se oferece para um texto
colado. Um diff unificado colado também não é reconhecido. Abra o Text Diff, ou o Comparar código, e traga os dois textos
para lá.

### Por que ele diz que não está disponível aqui? {#faq.unavailable}

{{ui:messages.unavailable}} Você vê esta linha quando a página que mostra a ferramenta não consegue abrir o Comparar
código: ela não tem comparação, ou a ida até lá falhou. Na extensão, o Text Diff abre o Comparar código na hora.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
