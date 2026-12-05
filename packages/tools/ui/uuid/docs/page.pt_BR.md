---
title: Gerador e decodificador de UUID e ULID
description: 'Gere UUID v4, v7, v5 e v3 ou ULIDs, um ou mil de uma vez, e inspecione um: versão, variante e o horário que há nele. Roda na guia do navegador.'
draft: true
keywords: [gerador de uuid, uuid v4, uuid v7, gerador de ulid, decodificador de uuid, gerador de guid, uuid v5]
params:
  keyphrases: [gerador de uuid, decodificador de uuid]
---

# Gerador e decodificador de UUID e ULID

{{facts.summary}}

{{media.demo}}

A ferramenta UUID / ULID cria identificadores e os lê. {{ui:generate.title}} cria UUIDs das versões 4, 7, 5 e 3, o UUID nulo
e o máximo, e ULIDs, um de cada vez ou em lote. {{ui:inspect.title}} lê um UUID ou um ULID que você colar: a versão, a
variante, o horário que há nele e os mesmos 128 bits escritos do outro jeito.

Roda na guia do navegador e funciona offline. Os bits aleatórios vêm do gerador criptográfico do navegador, e nada é enviado
a lugar nenhum.

## Como funciona {#how}

Escolha o que criar em {{ui:generate.type}}. Para {{ui:types.v4}}, {{ui:types.v7}} e {{ui:types.ulid}} um novo lote é criado
quando a ferramenta abre, quando você muda o tipo ou {{ui:generate.count}}, e quando você pressiona
{{ui:generate.generate}}. {{ui:generate.format}} e {{ui:generate.uppercase}} reescrevem os identificadores mostrados e não
criam novos. {{ui:generate.copy}}, ou {{ui:generate.copyAll}} para um lote, os copia, um por linha.

UUID v7 e ULID começam com o horário em milissegundos, então se ordenam na ordem em que foram criados. Em uma mesma página,
cada novo UUID v7 é maior que o anterior, mesmo dentro do mesmo milissegundo.

{{ui:types.v5}} e {{ui:types.v3}} são criados a partir de um {{ui:generate.namespace}} e de um {{ui:generate.name}}: o mesmo
par sempre dá o mesmo UUID. {{ui:types.nil}} e {{ui:types.max}} são os dois valores fixos da RFC 9562.

Cole um identificador em {{ui:inspect.paste}}: com ou sem hifens, entre chaves, com o prefixo urn:uuid:, em qualquer caixa. A
tabela nomeia o tipo, a versão e a variante, mostra o horário de UUID v1, v6, v7 e ULID em UTC, em horário local e em
relação a agora, e dá o mesmo identificador como ULID ou como UUID. Um tamanho ou um caractere errado é nomeado com a sua
posição.

## Passo a passo {#steps}

### Um lote de UUID v7, depois um inspecionado {#tour.main}

1. Escolha {{ui:types.v7}}. {#step.main.type}
2. Crie cinco: eles se ordenam na ordem em que foram criados. {#step.main.count}
3. {{ui:generate.copyAll}} os copia, um por linha. {#step.main.copy}
4. Cole um em {{ui:inspect.title}}: ele mostra quando foi criado. {#step.main.inspect}

### UUIDs baseados em nome {#tour.named}

{{media.shot.v5}}

1. Escolha {{ui:types.v5}}: o namespace e o nome aparecem. {#step.named.type}
2. O mesmo namespace e o mesmo nome sempre dão o mesmo UUID. {#step.named.name}
3. {{ui:types.v3}} usa MD5 em vez de SHA-1; o v5 é preferido. {#step.named.md5}

## Configurações {#settings}

{{facts.settings}}

- O que é criado. {{ui:types.v4}} são 122 bits aleatórios; {{ui:types.v7}} e {{ui:types.ulid}} começam com o horário;
  {{ui:types.v5}} e {{ui:types.v3}} vêm de um namespace e de um nome. {#setting.type}
- Quantos identificadores de um tipo aleatório são criados de uma vez, um por linha. {#setting.count}
- Como um UUID é escrito: com hifens, sem eles, entre chaves, ou como uma URN. Um ULID tem uma só forma. {#setting.format}
- Escreve os dígitos hex de um UUID em maiúsculas. O prefixo urn:uuid: continua em minúsculas. {#setting.uppercase}
- O namespace de UUID v5 e v3: um dos quatro que a RFC 9562 define, ou o seu próprio. {#setting.namespace}
- O seu próprio namespace, um UUID, usado com {{ui:namespaces.custom}}. Ele é lembrado para a próxima vez.
  {#setting.customNamespace}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## Da nova guia {#new-tab}

{{facts.newTab}}

## Perguntas e respostas {#faq}

### Qual é a diferença entre UUID v4, UUID v7 e ULID? {#faq.modes}

{{ui:types.v4}} são 122 bits aleatórios e mais nada
([RFC 9562, seção 5.4](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.4)). {{ui:types.v7}} começa com o horário em
milissegundos nos seus primeiros 48 bits, depois um contador e bits aleatórios
([RFC 9562, seção 5.7](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.7)). {{ui:types.ulid}} tem os mesmos 48 bits
de horário e 80 bits aleatórios, escritos em 26 caracteres. Como o horário vem primeiro, UUID v7 e ULID se ordenam na ordem
em que foram criados, como texto e como bytes, o que mantém chaves novas de um banco de dados próximas em um índice
([RFC 9562, seção 6.11](https://www.rfc-editor.org/rfc/rfc9562.html#section-6.11)). Em uma mesma página, cada novo UUID v7 é
maior que o anterior, mesmo dentro do mesmo milissegundo; um ULID criado no mesmo milissegundo é o anterior mais um.

### Dois UUIDs podem ser iguais? {#faq.collision}

Um UUID v4 são 122 bits aleatórios do
[`crypto.getRandomValues`](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues) do navegador, um
gerador criptograficamente seguro, como a RFC 9562 pede ([seção 6.9](https://www.rfc-editor.org/rfc/rfc9562.html#section-6.9)).
Uma repetição é possível em princípio, e a RFC pede que você pese o que uma custaria na sua aplicação
([seção 6.7](https://www.rfc-editor.org/rfc/rfc9562.html#section-6.7)). UUID v7 e ULID criados em uma mesma página nunca se
repetem: cada um é maior que o anterior. UUID v5 e v3 se repetem de propósito: o mesmo namespace e o mesmo nome dão o mesmo
UUID.

### Como funcionam UUID v5 e v3? {#faq.named}

Eles calculam o hash de um {{ui:generate.namespace}} e de um {{ui:generate.name}}: SHA-1 no v5, MD5 no v3
([RFC 9562, seção 5.5](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.5) e
[seção 5.3](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.3)). O mesmo par sempre dá o mesmo UUID: o namespace DNS e
`www.example.com` dão `2ed6657d-e927-568b-95e1-2665a8aea6a2`, o exemplo do
[apêndice A.4 da RFC 9562](https://www.rfc-editor.org/rfc/rfc9562.html#appendix-A.4). O nome é tomado como digitado, em
UTF-8: um espaço antes dele dá outro UUID. DNS, URL, OID e X.500 são os namespaces da
[seção 6.6](https://www.rfc-editor.org/rfc/rfc9562.html#section-6.6); com {{ui:namespaces.custom}} qualquer UUID é um
namespace, e qualquer outra coisa diz {{ui:errors.namespace}} {{ui:generate.v3Hint}}

### Um GUID é o mesmo que um UUID? {#faq.guid}

Sim. A RFC 9562 define UUIDs, também conhecidos como GUIDs
([seção 1](https://www.rfc-editor.org/rfc/rfc9562.html#section-1)). A ferramenta lê um GUID entre chaves e em maiúsculas, e
escreve um com {{ui:formats.braces}} e {{ui:generate.uppercase}}.

### Quanto mede um UUID, e é em maiúsculas ou minúsculas? {#faq.format}

128 bits, escritos como 32 dígitos hex, ou 36 caracteres com os quatro hifens
([RFC 9562, seção 4](https://www.rfc-editor.org/rfc/rfc9562.html#section-4)). Maiúsculas, minúsculas e misturadas são o mesmo
UUID. {{ui:generate.format}} o escreve como {{ui:formats.standard}}, {{ui:formats.noHyphens}}, {{ui:formats.braces}} ou
{{ui:formats.urn}} com `urn:uuid:`, e {{ui:generate.uppercase}} muda só os dígitos hex. {{ui:types.nil}} é tudo zeros e
{{ui:types.max}} tudo uns ([seções 5.9](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.9) e
[5.10](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.10)). Um ULID são 26 caracteres, em uma só forma.

### Dá para tirar o horário de um UUID? {#faq.time}

De UUID v1, v6 e v7 e de um ULID, sim. Cole-o em {{ui:inspect.title}}: a linha {{ui:inspect.rows.time}} mostra quando foi
criado, em UTC, em horário local e em relação a agora. UUID v1 e v6 contam intervalos de 100 nanossegundos desde 1582-10-15
([RFC 9562, seção 5.1](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.1)); UUID v7 e ULID contam milissegundos desde
1970. Para v1 e v6 a ferramenta também mostra a {{ui:inspect.rows.clockSequence}} e o {{ui:inspect.rows.node}}. UUID v4 não
tem horário: a linha {{ui:inspect.rows.fields}} dele diz {{ui:inspect.values.fields.random}}. Para v5 e v3:
{{ui:inspect.values.fields.nameBased}}

### Ele transforma um UUID em ULID e vice-versa? {#faq.convert}

Sim: os dois são 128 bits. {{ui:inspect.title}} mostra {{ui:inspect.rows.asUlid}} para um UUID e {{ui:inspect.rows.asUuid}}
para um ULID, cada um com um botão de copiar. {{ui:inspect.notes.asUlid}} Para um ULID cujos bits não formam um UUID v7, a
nota diz {{ui:inspect.notes.asUuid}}

### O que significam as mensagens de {{ui:inspect.title}}? {#faq.messages}

- Um tamanho errado: um UUID tem 36 caracteres com hifens ou 32 sem, um ULID tem 26. A ferramenta diz quantos recebeu.
  Espaços nas pontas, o prefixo `urn:uuid:` e as chaves são retirados primeiro.
- Um hífen ausente ou um caractere que não é um dígito hex é nomeado com a sua posição, contada a partir de 1.
- Um ULID usa Crockford Base32, sem as letras I, L, O e U; outro caractere é nomeado com a sua posição.
- {{ui:inspect.errors.ulidFirst}}
- {{ui:inspect.errors.onePerLine}} O texto tem mais de uma linha.

### Quantos ele cria de uma vez? {#faq.limits}

Até {{facts.limits.MAX_COUNT}} em um lote; senão {{ui:errors.count max=MAX_COUNT}} O nome de UUID v5 e v3 aceita até
{{facts.limits.MAX_NAME}} caracteres. Duas mensagens são raras: {{ui:errors.ulidOverflow}} Os 80 bits aleatórios de um ULID
são contados em ordem crescente dentro de um milissegundo, e a contagem passou do fim. {{ui:errors.clockRange}} Os 48 bits
de horário guardam milissegundos até o ano 10889.

### É seguro gerar UUIDs aqui? {#faq.safe}

Os bits aleatórios vêm do gerador criptográfico do navegador, o SHA-1 do v5 vem do Web Crypto dele, e o código da
ferramenta não faz nenhuma requisição de rede, então funciona offline. Com o Pro, o histórico guarda os identificadores que
você gerou ou inspecionou, com o namespace e o nome de UUID v5 e v3, em texto aberto: uma senha mestra não os criptografa.
Um UUID é um identificador, e não um segredo: a RFC 9562 diz para não presumir que UUIDs são difíceis de adivinhar nem
usá-los como capacidades de segurança ([seção 8](https://www.rfc-editor.org/rfc/rfc9562.html#section-8)).

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
