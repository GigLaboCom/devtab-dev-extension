---
title: Decodificar URL, codificar e analisar
description: 'Decodificar URL e codificar texto com porcentagem, dividir uma URL em partes e ler os parâmetros da consulta como tabela ou JSON. Roda na guia: nada é enviado.'
draft: true
keywords: [decodificar url, codificador de url, decodificador de url, codificação com porcentagem, urlencode, analisador de url, parser de query string]
params:
  keyphrases: [codificador de url, decodificador de url, analisador de url]
---

# Decodificar URL, codificar e analisar URL

{{facts.summary}}

{{media.demo}}

A ferramenta URL tem três modos. {{ui:options.encode}} codifica o texto com porcentagem em UTF-8, {{ui:options.decode}}
transforma `%XX` de volta em caracteres, e {{ui:options.parse}} divide uma URL em partes e lista os parâmetros da sua
consulta.

Funciona na guia do navegador, offline. Nada do que você digita vira link, e nenhum endereço é aberto nem buscado.

## Como funciona {#how}

Em {{ui:options.encode}} e {{ui:options.decode}}, digite ou cole em {{ui:panes.input}}; {{ui:panes.result}} muda enquanto
você digita. {{ui:options.swap}} move o resultado para a entrada e alterna entre os dois modos. Ao decodificar, um `%` sem
dois dígitos hex depois dele fica como está, e bytes que não são UTF-8 viram U+FFFD; uma linha abaixo do resultado avisa.

Em {{ui:options.parse}}, cole uma URL em {{ui:panes.url}}. A ferramenta a lê como o navegador faz e mostra
{{ui:parse.normalized}}, depois cada parte com o seu botão de copiar: uma porta padrão é marcada, um caminho codificado
também aparece decodificado. A consulta é decodificada em uma tabela de nomes e valores, na ordem deles; um nome que se
repete mantém todos os valores. {{ui:parse.copyJson}} copia os parâmetros como JSON, com os valores de um nome repetido em
uma lista. Um texto que não é uma URL absoluta é recusado com o motivo.

## Passo a passo {#steps}

### Analisar uma URL {#tour.main}

1. Escolha {{ui:options.parse}}. {#step.main.parse}
2. Cole uma URL: cada parte ganha uma linha própria. {#step.main.paste}
3. A consulta é decodificada: uma linha por parâmetro. {#step.main.query}
4. {{ui:parse.copyJson}}: um nome repetido vira uma lista. {#step.main.json}

### Codificar uma URL {#tour.encode}

1. {{ui:options.styleComponent}} codifica também as barras e os dois-pontos: o resultado cabe em um parâmetro de consulta.
   {#step.encode.component}
2. {{ui:options.styleWhole}} os mantém e codifica o resto. {#step.encode.whole}

### Decodificar um valor de formulário {#tour.decode}

{{media.shot.plus-as-space}}

1. {{ui:options.decode}} transforma `%XX` de volta em caracteres. {#step.decode.mode}
2. O sinal de mais continua sendo mais. {#step.decode.text}
3. Com {{ui:options.plusAsSpace}} ligado, os sinais de mais viram espaços, como em um formulário. {#step.decode.plus}

## Configurações {#settings}

{{facts.settings}}

- {{ui:options.encode}}, {{ui:options.decode}} ou {{ui:options.parse}}. {#setting.mode}
- O que {{ui:options.encode}} deixa como está. {{ui:options.styleComponent}} mantém só letras, dígitos e `-._~`, para um
  valor dentro de uma URL. {{ui:options.styleForm}} escreve um espaço como `+`, como um formulário faz.
  {{ui:options.styleWhole}} mantém também os caracteres que formam uma URL, como `:/?&=#`, e os `%XX` que já estão lá.
  {#setting.style}
- No modo {{ui:options.decode}}, lê `+` como um espaço, como nos dados de um formulário. {#setting.plusAsSpace}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## Da nova guia {#new-tab}

{{facts.newTab}}

## Perguntas e respostas {#faq}

### Um espaço deve ser %20 ou +? {#faq.space}

`+` significa um espaço só em dados de formulário
([application/x-www-form-urlencoded](https://url.spec.whatwg.org/#application/x-www-form-urlencoded)), do jeito como uma
query string costuma ser lida. No caminho e no fragmento, `+` é um sinal de mais e um espaço é `%20`.
{{ui:options.styleComponent}} e {{ui:options.styleWhole}} escrevem um espaço como `%20`, {{ui:options.styleForm}} como `+`.
{{ui:options.decode}} deixa `+` como está, a menos que {{ui:options.plusAsSpace}} esteja ligado; um mais codificado, `%2B`,
continua um mais de qualquer jeito. Em {{ui:options.parse}}, os parâmetros da consulta são lidos como dados de formulário,
então `+` neles é um espaço; no caminho e no fragmento continua um mais.

### É encodeURIComponent ou encodeURI? {#faq.builtins}

Depende de {{ui:options.encodeAs}}. {{ui:options.styleComponent}} serve para um valor só, como um parâmetro de consulta ou
um segmento de caminho. É um pouco mais rigoroso que o
[encodeURIComponent](https://tc39.es/ecma262/#sec-encodeuricomponent-uricomponent): codifica também `!'()*`, que a
[RFC 3986](https://www.rfc-editor.org/rfc/rfc3986.html#section-2.2) reserva, e mantém só letras, dígitos e `-._~`
([seção 2.3](https://www.rfc-editor.org/rfc/rfc3986.html#section-2.3)). {{ui:options.styleWhole}} serve para um endereço
inteiro e dá o que o [encodeURI](https://tc39.es/ecma262/#sec-encodeuri-uri) dá, exceto que mantém `[` e `]`, de que um
host IPv6 como `[::1]` precisa, e mantém um escape que já está lá em vez de codificar o `%` dele de novo.
{{ui:options.styleForm}} dá o que o `URLSearchParams` escreve. Onde as funções embutidas lançam um erro por um caractere
quebrado (um substituto solitário), a ferramenta escreve o caractere de substituição, `%EF%BF%BD`.

### Como ponho uma senha com @ ou : em uma URL? {#faq.password}

Codifique o nome de usuário e a senha separadamente com {{ui:options.styleComponent}}: `@`, `:`, `/`, `?` e `#` viram
`%40`, `%3A`, `%2F`, `%3F` e `%23`, para que um analisador os leia como parte da senha, e não como os caracteres que
dividem a URL ([RFC 3986, seção 3.2.1](https://www.rfc-editor.org/rfc/rfc3986.html#section-3.2.1)). {{ui:options.parse}}
mostra uma senha assim das duas formas, como escrita e decodificada: `p%40ss` é `p@ss`. Uma URL com um nome de usuário ou
uma senha dentro é guardada no histórico somente criptografada, com uma senha mestra.

### Como decodifico uma URL codificada duas vezes? {#faq.double}

{{ui:options.decode}} decodifica uma vez: `%2541` dá `%41`, e não `A`, e `%2520` dá `%20`. Decodificar mais de uma vez pode
transformar em escape um `%` que é dado, o que a [RFC 3986, seção 2.4](https://www.rfc-editor.org/rfc/rfc3986.html#section-2.4)
desaconselha. Quando o texto foi codificado duas vezes, copie o resultado para a entrada e decodifique de novo.
({{ui:options.swap}} muda para {{ui:options.encode}}.)

### Por que o texto decodificado ainda tem sinais % ou U+FFFD? {#faq.notes}

Um `%` que não é seguido por dois dígitos hex, como em `100%` ou `%zz`, não é um escape: é mantido como escrito, e uma nota
abaixo do resultado conta essas sequências. {{ui:messages.invalidUtf8}} significa que os escapes decodificam para bytes que
não são UTF-8, como `%E9` de uma página Latin-1: a ferramenta lê os bytes como UTF-8
([RFC 3986, seção 2.5](https://www.rfc-editor.org/rfc/rfc3986.html#section-2.5)) e põe U+FFFD, o caractere de substituição,
onde eles estavam.

### Por que {{ui:options.parse}} recusa a minha URL? {#faq.refused}

- {{ui:errors.notAbsolute}} Um texto como `example.com/path` ou `/relative/path` não tem esquema, e a ferramenta não tem
  endereço base com que resolvê-lo.
- {{ui:errors.notValid}} O texto tem um esquema, mas o analisador de URL o recusa: um espaço no host, nada depois de
  `https://`, uma porta grande demais como `99999`, um endereço IPv6 sem o `]` de fechamento
  ([URL Standard, URL parsing](https://url.spec.whatwg.org/#url-parsing)).
- {{ui:messages.removedWhitespace}} Esta não é um erro: uma URL copiada em várias linhas continua funcionando, pois o
  navegador também descarta tabulações e quebras de linha.

### Quais são as partes de uma URL, e por que a {{ui:parse.normalized}} é diferente? {#faq.parts}

{{ui:options.parse}} mostra {{ui:parse.partNames.protocol}}, {{ui:parse.partNames.username}},
{{ui:parse.partNames.password}}, {{ui:parse.partNames.hostname}}, {{ui:parse.partNames.port}},
{{ui:parse.partNames.origin}}, {{ui:parse.partNames.pathname}}, {{ui:parse.partNames.search}} e
{{ui:parse.partNames.hash}}, cada uma com o seu botão de copiar. Ele lê a URL como o navegador
([URL Standard](https://url.spec.whatwg.org/#url-parsing)), então a URL normalizada é a que o navegador usaria: o esquema e
o host em minúsculas, uma porta padrão como `:443` omitida (a linha da porta diz {{ui:parse.default}}), segmentos `.` e `..`
resolvidos, barras invertidas transformadas em barras, caracteres como um espaço codificados, e um domínio internacional
escrito em Punycode: `münchen.de` vira `xn--mnchen-3ya.de` ([IDNA](https://url.spec.whatwg.org/#idna)). A caixa dos
escapes é mantida como escrita.

### Como ele lê os parâmetros da consulta? {#faq.query}

Cada par `nome=valor` vira uma linha, na ordem dele, decodificado como dados de formulário
([URL Standard](https://url.spec.whatwg.org/#urlencoded-parsing)): `+` é um espaço e `%XX` é decodificado. Um nome que se
repete mantém todos os valores. {{ui:parse.copyJson}} copia um objeto em que esse nome guarda uma lista, e um nome sem valor
guarda uma string vazia. Um `?` depois de `#` pertence ao fragmento, então `#/route?x=1` não dá parâmetros. Até
{{facts.limits.MAX_PARAM_ROWS}} linhas são mostradas; {{ui:parse.copyJson}} copia todas.

### Que tamanho de texto ele aceita? {#faq.limits}

{{ui:options.encode}} e {{ui:options.decode}} aceitam até {{facts.limits.MAX_INPUT}} caracteres; acima disso a ferramenta
diz {{ui:messages.tooLarge max=MAX_INPUT}} Até {{facts.limits.LIVE_INPUT}} caracteres o resultado muda enquanto você
digita; um texto mais longo é processado um instante depois que você para de digitar. {{ui:options.parse}} aceita até
{{facts.limits.MAX_PARSE_INPUT}} caracteres: {{ui:messages.tooLong max=MAX_PARSE_INPUT}}

### A URL que eu colo é enviada ou aberta? {#faq.sent}

Não. A ferramenta codifica, decodifica e analisa na guia do navegador, o código dela não faz nenhuma requisição de rede, e
ela funciona offline. Uma URL é só analisada: nunca é aberta, buscada nem transformada em link, e o código `javascript:`
dentro dela não roda. Com o Pro, o histórico guarda neste navegador o que você faz. Uma URL com um nome de usuário ou uma
senha dentro é guardada somente criptografada com uma senha mestra, e de jeito nenhum sem uma; um token em um parâmetro de
consulta não é reconhecido e é guardado como digitado.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
