---
title: Decodificar Base64 e codificar, URL-safe
description: 'Decodificar Base64 ou codificar texto em Base64, no alfabeto padrão ou no seguro para URL, com ou sem preenchimento. Tudo na guia: nada é enviado.'
draft: true
keywords: [decodificar base64, codificar base64, decodificar base64, base64url, base64 seguro para url, conversor base64, decodificar base64 para texto]
params:
  keyphrases: [codificar base64, decodificar base64]
---

# Decodificar Base64 e codificar Base64, também URL-safe

{{facts.summary}}

{{media.demo}}

A ferramenta Base64 transforma texto em Base64 e Base64 de volta em texto. O texto é tomado como UTF-8, então qualquer
idioma e qualquer emoji voltam iguais.

Ela funciona na guia do navegador, offline: nem o texto nem o Base64 são enviados a lugar nenhum.

## Como funciona {#how}

No modo {{ui:options.encode}}, digite ou cole o texto em {{ui:panes.input}}; o Base64 aparece em {{ui:panes.result}}
enquanto você digita. Escolha o {{ui:options.alphabet}}, se deve acrescentar {{ui:options.padding}} e um
{{ui:options.lineLength}} se o Base64 deve ser cortado em linhas.

No modo {{ui:options.decode}} não há o que escolher: a ferramenta aceita os dois alfabetos, com ou sem preenchimento, e
ignora espaços e quebras de linha, então um bloco copiado de um arquivo PEM é decodificado inteiro. Um erro informa a
linha e a coluna do primeiro caractere incorreto, e o resultado fica vazio. Bytes que não são texto UTF-8 são mostrados
em hexadecimal, e uma observação avisa isso.

{{ui:options.swap}} move o resultado para a entrada e passa para o outro modo. Entradas de até
{{facts.limits.LIVE_INPUT}} caracteres são processadas enquanto você digita; uma maior, logo depois que você para. A
ferramenta aceita até {{facts.limits.MAX_INPUT}} caracteres.

## Passo a passo {#steps}

### Codificar, tornar seguro para URL, decodificar de volta {#tour.main}

1. Cole um texto: ele é codificado na hora. {#step.main.paste}
2. {{ui:options.urlSafe}} escreve `-` e `_` no lugar de `+` e `/`, e desativa {{ui:options.padding}}.
   {#step.main.alphabet}
3. {{ui:options.swap}} decodifica o resultado: o mesmo texto volta. {#step.main.swap}

### Decodificar e um caractere incorreto {#tour.decode}

{{media.shot.error}}

1. No modo {{ui:options.decode}}, cole um Base64: o texto aparece. {#step.decode.paste}
2. Um `=` onde não cabe preenchimento: o erro informa a linha e a coluna. {#step.decode.padding}

## Configurações {#settings}

{{facts.settings}}

- {{ui:options.encode}} transforma texto em Base64, {{ui:options.decode}} transforma Base64 de volta em texto.
  {#setting.mode}
- {{ui:options.standard}} usa `+` e `/`. {{ui:options.urlSafe}} usa `-` e `_`, que podem aparecer em um endereço web ou
  em um nome de arquivo sem escape. Ao mudar, também ajusta {{ui:options.padding}} como esse alfabeto costuma ter.
  {#setting.alphabet}
- Acrescenta `=` no final para que o comprimento seja múltiplo de quatro. {#setting.padding}
- Corta o Base64 em linhas de 64 caracteres (como em arquivos PEM) ou de 76 (como em e-mail), ou o deixa em uma só
  linha. {#setting.lineLength}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## Da nova guia {#new-tab}

{{facts.newTab}}

## Perguntas e respostas {#faq}

### Base64 é criptografia? {#faq.encryption}

Não. O Base64 escreve bytes com 64 caracteres imprimíveis, e qualquer pessoa os converte de volta sem chave: cole
`YWRtaW46c2VjcmV0` no modo {{ui:options.decode}} e `admin:secret` aparece. O padrão diz isso: o Base64 esconde do olhar
informações facilmente reconhecíveis, como senhas, mas não dá confidencialidade
([RFC 4648, section 12](https://www.rfc-editor.org/rfc/rfc4648.html#section-12)).

### O texto que eu colo é enviado a algum lugar? {#faq.sent}

Não. A ferramenta codifica e decodifica na guia do navegador, e o código dela não faz nenhuma requisição de rede, então
funciona offline também. Com o Pro, o histórico guarda o texto ou o Base64, as opções e o resultado neste navegador, em
claro: uma senha mestra não os criptografa. Uma entrada maior do que a ferramenta aceita não é guardada.

### Qual é a diferença entre {{ui:options.standard}} e {{ui:options.urlSafe}}? {#faq.alphabets}

Apenas dois caracteres. {{ui:options.standard}} usa `+` e `/`
([RFC 4648, section 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)); {{ui:options.urlSafe}}, também chamado de
base64url, usa `-` e `_`, que podem aparecer em um endereço web ou em um nome de arquivo sem escape
([RFC 4648, section 5](https://www.rfc-editor.org/rfc/rfc4648.html#section-5)). As partes de um JSON Web Token são
base64url ([RFC 7515, section 2](https://www.rfc-editor.org/rfc/rfc7515.html#section-2)). Escolher um alfabeto também
ajusta {{ui:options.padding}}: ativado para {{ui:options.standard}}, desativado para {{ui:options.urlSafe}}. No modo
{{ui:options.decode}}, a ferramenta aceita os dois alfabetos, até misturados em uma mesma entrada.

### O que é o = no final, e posso omiti-lo? {#faq.padding}

O Base64 transforma cada 3 bytes em 4 caracteres. Quando o último grupo tem só 1 ou 2 bytes, ele termina com `==` ou `=`
para que o comprimento seja múltiplo de quatro ([RFC 4648, section 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)).
O preenchimento pode ser omitido onde o comprimento é conhecido de outro modo, como o base64url em endereços costuma
fazer ([RFC 4648, sections 3.2 and 5](https://www.rfc-editor.org/rfc/rfc4648.html#section-3.2)).
{{ui:options.padding}} decide isso ao codificar; a decodificação aceita Base64 com ou sem ele.

### O que significam as mensagens de erro? {#faq.messages}

Um erro informa a linha e a coluna do primeiro caractere incorreto, e o resultado fica vazio.

- {{ui:errors.misplacedPadding}}: um `=` aparece antes do fim, ou o comprimento com ele não é múltiplo de quatro.
  Digitar `=` depois de `YWRtaW46c2VjcmV0` resulta nisso na linha 1, coluna 17.
- {{ui:errors.oneTooMany}}: sobra um caractere depois dos grupos de quatro. Um caractere guarda 6 bits, menos que um
  byte ([RFC 4648, section 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)), então um caractere se perdeu ou
  foi acrescentado.
- Um caractere inválido, entre aspas: ele não está em nenhum dos dois alfabetos, e nesse caso o Base64 deve ser recusado
  ([RFC 4648, section 3.3](https://www.rfc-editor.org/rfc/rfc4648.html#section-3.3)). Espaços, tabulações e quebras de
  linha são ignorados; um caractere que você não vê, como um espaço não separável, é nomeado pelo seu ponto de código
  (`U+00A0`).
- {{ui:errors.dataUrl}} A entrada começa com `data:`; {{tool:base64-image}} mostra a imagem que há nela.

### Por que o resultado é mostrado em hexadecimal? {#faq.hex}

Os bytes decodificados não são texto UTF-8: uma imagem, um arquivo compactado, uma chave ou uma sequência UTF-8 quebrada.
A ferramenta os mostra em hexadecimal, e uma observação avisa isso e conta os bytes. {{tool:base64-file}} salva esses
bytes como um arquivo. Quando o texto começa com uma marca de ordem de bytes, ela permanece no texto e a ferramenta diz
{{ui:messages.bom}}

### Funciona com emoji e com texto em qualquer idioma? {#faq.unicode}

Sim. O texto é tomado como UTF-8 nos dois sentidos, então qualquer idioma e qualquer emoji voltam iguais depois de ida e
volta. Um substituto solto (metade de um caractere que o UTF-8 não consegue escrever) é codificado como U+FFFD, o
caractere de substituição.

### Por que cortar o Base64 em linhas de 64 ou 76 caracteres? {#faq.lines}

Alguns formatos pedem isso: arquivos PEM usam linhas de 64 caracteres e e-mails MIME, de 76. Em outros lugares o Base64
não deve ter quebras de linha ([RFC 4648, section 3.1](https://www.rfc-editor.org/rfc/rfc4648.html#section-3.1)), então
{{ui:options.lineLength}} é {{facts.defaults.lineLength}} por padrão. A decodificação ignora quebras de linha, então um
bloco copiado de um arquivo PEM é decodificado inteiro.

### Que tamanho de texto ela aceita? {#faq.limits}

Até {{facts.limits.MAX_INPUT}} caracteres; acima disso a ferramenta diz {{ui:messages.tooLarge max=MAX_INPUT}} Até
{{facts.limits.LIVE_INPUT}} caracteres são processados enquanto você digita, uma entrada maior logo depois que você
para.

### Que padrão ela segue? {#faq.standard}

[RFC 4648](https://www.rfc-editor.org/rfc/rfc4648.html): Base64 na seção 4, base64url na seção 5, preenchimento na seção
3.2. Os testes da ferramenta conferem os vetores de teste do padrão
([seção 10](https://www.rfc-editor.org/rfc/rfc4648.html#section-10)) nos dois sentidos, nos dois alfabetos.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
