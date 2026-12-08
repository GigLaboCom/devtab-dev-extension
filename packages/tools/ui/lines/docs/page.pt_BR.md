---
title: Remover linhas duplicadas e ordenar
description: 'Remover linhas duplicadas e em branco, ordenar, aparar, filtrar, numerar e unir uma lista. Nove etapas, um resultado; o texto fica no seu computador.'
draft: true
keywords:
  [remover linhas duplicadas, ordenar linhas, remover linhas duplicadas, ordenação natural, remover linhas em branco, aparar linhas, numerar linhas, unir linhas, contar ocorrências]
params:
  keyphrases: [ordenar linhas, remover linhas duplicadas]
---

# Remover linhas duplicadas, ordenar e limpar texto

{{facts.summary}}

{{media.demo}}

O Lines recebe uma lista, como endereços, ids, nomes de arquivo ou linhas de log, e a passa pelas etapas que você ativar:
dividir, aparar, filtrar, remover linhas em branco, tratar duplicatas, ordenar, adicionar prefixo e sufixo, numerar,
unir. Ele roda na guia do navegador e funciona offline: o texto nunca é enviado a lugar nenhum.

## Como funciona {#how}

Cole ou digite o texto em {{ui:panes.input}}. O resultado aparece em {{ui:panes.result}} na hora e acompanha cada
alteração. Cada etapa em {{ui:steps.title}} é uma caixa de seleção com suas opções; as etapas são aplicadas de cima para
baixo, na ordem em que a página as mostra. Com todas as etapas desativadas, o resultado é a entrada.

As etapas que mudam o número de linhas, {{ui:steps.split}}, {{ui:steps.filter}}, {{ui:steps.blank}} e
{{ui:steps.duplicates}}, dizem quantas linhas acrescentaram ou removeram. Abaixo do resultado, a ferramenta diz quantas
linhas entraram e quantas saíram. {{ui:panes.useAsInput}} coloca o resultado na entrada e desativa todas as etapas, para
uma segunda passada em outra ordem.

Um texto de até {{facts.limits.LIMITS.liveLines}} linhas e {{facts.limits.LIMITS.liveChars}} caracteres é processado a
cada alteração. Um maior é processado em um worker em segundo plano {{facts.limits.SETTLE_MS}} ms depois da última
alteração, então a página continua respondendo. A ferramenta aceita até {{facts.limits.LIMITS.maxLines}} linhas e
{{facts.limits.LIMITS.maxChars}} caracteres.

## Passo a passo {#steps}

### Limpar uma lista de endereços {#tour.main}

1. Cole uma lista, um item por linha. {#step.main.paste}
2. {{ui:steps.trim}} tira os espaços das duas pontas. {#step.main.trim}
3. {{ui:steps.duplicates}} remove as repetições e as conta. {#step.main.duplicates}
4. {{ui:steps.order}} ordena o que sobrou de A a Z. {#step.main.order}

### Ordem natural {#tour.natural}

{{media.shot.natural}}

1. Cole nomes de arquivo. {#step.natural.paste}
2. {{ui:steps.order}} os ordena caractere a caractere: file10 antes de file2. {#step.natural.order}
3. {{ui:choices.sortBy.natural}} lê os números como números. {#step.natural.natural}

### Uma lista para SQL {#tour.sql}

{{media.shot.joined}}

1. Cole ids, um por linha. {#step.sql.paste}
2. Ative {{ui:steps.affix}}. {#step.sql.affix}
3. Coloque uma aspa em {{ui:options.prefix}}. {#step.sql.prefix}
4. E outra em {{ui:options.suffix}}. {#step.sql.suffix}
5. {{ui:steps.join}}: a lista para um IN (…) do SQL. {#step.sql.join}

## Configurações {#settings}

{{facts.settings}}

- Divide cada linha em um separador, de modo que uma lista separada por vírgulas vira um item por linha.
  {#setting.splitEnabled}
- O separador em que {{ui:steps.split}} corta. {#setting.splitOn}
- O separador para {{ui:choices.splitOn.custom}}, usado literalmente. {#setting.splitCustom}
- Remove espaços, tabulações e outros caracteres em branco nas pontas de cada linha. {#setting.trimEnabled}
- Quais pontas {{ui:steps.trim}} limpa. {#setting.trimEnds}
- Também transforma cada sequência de espaços dentro de uma linha em um único espaço. {#setting.trimCollapse}
- Mantém ou remove as linhas que contêm um texto. O próprio texto não é salvo. {#setting.filterEnabled}
- Se {{ui:steps.filter}} mantém ou remove as linhas que conferem. {#setting.filterMode}
- Diferencia maiúsculas de minúsculas quando {{ui:steps.filter}} procura o seu texto. {#setting.filterMatchCase}
- Remove linhas vazias e linhas só com espaços. {#setting.blankEnabled}
- Todas as linhas em branco, ou só a segunda e as seguintes de cada sequência. {#setting.blankMode}
- Encontra linhas que se repetem em qualquer lugar da lista, não só lado a lado. {#setting.duplicatesEnabled}
- O que manter: a primeira de cada linha, só as linhas que se repetem, só as que não se repetem, ou cada linha uma vez
  com o número de vezes que ocorre e uma tabulação antes dele. {#setting.duplicatesMode}
- Trata Apple e apple como a mesma linha. {#setting.duplicatesIgnoreCase}
- Trata linhas que diferem só em espaços e tabulações como a mesma linha. {#setting.duplicatesIgnoreWhitespace}
- Ordena, inverte ou embaralha as linhas. {#setting.orderEnabled}
- {{ui:choices.orderKind.sort}}, {{ui:choices.orderKind.reverse}} ou {{ui:choices.orderKind.shuffle}}. Um embaralhamento
  permanece o mesmo enquanto você edita outras etapas; {{ui:options.shuffleAgain}} sorteia um novo. {#setting.orderKind}
- Como {{ui:choices.orderKind.sort}} compara as linhas: como texto, com os números internos lidos como números, pelo
  número do início, pelo tamanho, ou pelo ponto de código Unicode (a ordem de `LC_ALL=C sort`). Linhas que comparam como
  iguais mantêm sua ordem. {#setting.orderSort}
- Ordena do fim: de Z a A, o maior número primeiro. {#setting.orderDescending}
- Para {{ui:choices.sortBy.alphabetical}} e {{ui:choices.sortBy.natural}}: quando duas linhas diferem só na caixa, a que
  tem a maiúscula vem primeiro. {#setting.orderUppercaseFirst}
- Acrescenta um texto antes e depois de cada linha. {#setting.affixEnabled}
- O texto antes de cada linha, usado literalmente. {#setting.affixPrefix}
- O texto depois de cada linha, usado literalmente. {#setting.affixSuffix}
- Coloca um número no início de cada linha. {#setting.numberEnabled}
- O que vem depois do número. {#setting.numberFormat}
- O primeiro número. {#setting.numberStart}
- Alinha os números quando têm larguras diferentes. {#setting.numberPad}
- Une todas as linhas em uma só, com um separador entre elas. {#setting.joinEnabled}
- O separador que {{ui:steps.join}} coloca entre as linhas. {#setting.joinWith}
- O separador para {{ui:choices.joinWith.custom}}, usado literalmente. {#setting.joinCustom}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## Perguntas e respostas {#faq}

### Ele remove duplicatas sem ordenar, e não só as que estão lado a lado? {#faq.duplicates}

{{ui:steps.duplicates}} encontra uma linha que se repete em qualquer lugar da lista, não só ao lado da sua gêmea, e
mantém a primeira de cada uma no seu lugar: a ordem continua como era, a menos que {{ui:steps.order}} também esteja
ativada. {{ui:options.ignoreCase}} e {{ui:options.ignoreWhitespace}} ampliam o que conta como a mesma linha; a primeira
grafia é mantida. Linhas que parecem iguais mas são escritas com pontos de código diferentes, como `é` em um só
caractere ou como `e` com acento, contam como diferentes. {{ui:choices.duplicatesMode.count}} escreve cada linha uma vez
com o número de vezes que ocorre e uma tabulação antes dele.

### Por que file10 vem antes de file2? {#faq.natural}

{{ui:choices.sortBy.alphabetical}} compara as linhas como texto, caractere a caractere, e `1` vem antes de `2`.
{{ui:choices.sortBy.natural}} lê os números dentro de uma linha como números.

### Qual é a diferença entre as ordens de classificação? {#faq.sort}

- {{ui:choices.sortBy.alphabetical}}: a ordem de um dicionário, com o
  [`Intl.Collator`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Collator) do
  navegador configurado para inglês, então é a mesma em qualquer idioma do navegador. Maiúsculas e minúsculas contam como
  a mesma letra, a menos que {{ui:options.uppercaseFirst}} esteja ativada.
- {{ui:choices.sortBy.natural}}: o mesmo, com os números dentro da linha lidos como números.
- {{ui:choices.sortBy.numeric}}: pelo número no início da linha. Linhas que não começam com um número vão depois das
  outras, na sua ordem, em qualquer direção.
- {{ui:choices.sortBy.length}}: pelo número de caracteres.
- {{ui:choices.sortBy.codepoint}}: por ponto de código Unicode, a ordem de `LC_ALL=C sort`: maiúsculas antes de
  minúsculas.

Linhas que comparam como iguais mantêm sua ordem. {{ui:choices.direction.descending}} inverte a comparação.

### Ele mantém as quebras de linha do Windows? {#faq.endings}

Uma linha termina em `\r\n`, `\n` ou um `\r` solto, então um texto do Windows, do Linux ou de um Mac antigo é lido do
mesmo jeito. O resultado tem `\n` entre as linhas; uma quebra de linha no fim da entrada continua no fim do resultado.
U+2028, U+2029, um avanço de página e uma tabulação vertical não terminam uma linha.

### O embaralhamento é aleatório? {#faq.shuffle}

Sim. {{ui:choices.orderKind.shuffle}} é o embaralhamento de Fisher–Yates com o gerador aleatório criptográfico do
navegador ([`crypto.getRandomValues`](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues)): toda
ordem é igualmente provável, e linhas iguais não são mantidas juntas. Um embaralhamento permanece o mesmo enquanto você
edita outras etapas; {{ui:options.shuffleAgain}} sorteia um novo.

### Em que ordem as etapas são aplicadas? {#faq.order}

Sempre de cima para baixo, na ordem em que a página as mostra: {{ui:steps.split}}, {{ui:steps.trim}},
{{ui:steps.filter}}, {{ui:steps.blank}}, {{ui:steps.duplicates}}, {{ui:steps.order}}, {{ui:steps.affix}},
{{ui:steps.number}}, {{ui:steps.join}}. Assim, as linhas são aparadas antes de se procurar duplicatas e ordenadas antes
de serem numeradas. Para outra ordem, clique em {{ui:panes.useAsInput}}: o resultado vira a entrada, todas as etapas são
desativadas e você pode fazer uma segunda passada.

### {{ui:steps.filter}} aceita uma expressão regular? {#faq.filter}

Não. {{ui:steps.filter}} mantém ou remove as linhas que contêm o seu texto como está escrito, com maiúsculas e minúsculas
iguais, a menos que {{ui:options.matchCase}} esteja ativada. {{tool:regexp}} testa uma expressão regular.

### Quanto texto ele aceita? {#faq.limits}

Até {{facts.limits.LIMITS.maxLines}} linhas e {{facts.limits.LIMITS.maxChars}} caracteres; uma divisão que desse mais
linhas também é recusada. Até {{facts.limits.LIMITS.liveLines}} linhas e {{facts.limits.LIMITS.liveChars}} caracteres
são processados a cada alteração. Um texto maior é processado em um worker em segundo plano
{{facts.limits.SETTLE_MS}} ms depois da última alteração, então a página continua respondendo.

### Meu texto é enviado a algum lugar? {#faq.sent}

Não. As etapas rodam na guia do navegador, o código da ferramenta não faz nenhuma requisição de rede e ela funciona
offline. Com o Pro, o histórico guarda as linhas neste navegador, em texto claro: a senha mestra não as criptografa.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
