---
title: Codificador e decodificador Base64 de arquivos
description: 'Transforme qualquer arquivo em Base64 ou data URI, e Base64 de volta em arquivo. O tipo é identificado pelos bytes, e o arquivo nunca sai do seu computador.'
draft: true
keywords: [base64 arquivo, arquivo para base64, base64 para arquivo, data uri, decodificar base64 para arquivo, base64 pdf]
params:
  keyphrases: [arquivo para base64, base64 para arquivo]
---

# Codificador e decodificador Base64 de arquivos

{{facts.summary}}

{{media.demo}}

O Base64 File codifica um arquivo de qualquer tipo como Base64 ou como um data URI, e transforma Base64 de volta em um
arquivo que você pode salvar. Serve para um certificado, um arquivo compactado, um PDF ou uma fonte que precisa ir para
um JSON, um YAML, uma variável de ambiente ou um secret do Kubernetes, ou que saiu de um deles.

Ele funciona na guia do navegador, offline. O arquivo é lido no seu computador e nunca é enviado a lugar nenhum. O que é
decodificado nunca é mostrado, executado nem carregado: só é identificado e salvo.

## Como funciona {#how}

No modo {{ui:options.encode}}, solte um arquivo na página, cole-o ou pressione {{ui:drop.choose}}. A ferramenta
identifica o tipo pelos primeiros bytes; quando os bytes não dizem nada, pela extensão do arquivo. Ela mostra o tipo, o
tamanho e o comprimento do Base64, e o Base64 em {{ui:panes.result}}. Um nome que não combina com os bytes, como um PDF
chamado photo.png, recebe uma observação.

No modo {{ui:options.decode}}, cole um Base64 em qualquer alfabeto, com ou sem preenchimento e quebras de linha, um data
URI ou um bloco PEM, ou abra um arquivo de texto com {{ui:buttons.openTextFile}}. A ferramenta identifica o tipo e o
tamanho dos bytes e sugere um {{ui:options.fileName}} com a extensão certa; {{ui:buttons.saveFile}} salva os bytes. Para
texto, {{ui:buttons.showText}} o mostra em um campo somente leitura.

Um arquivo grande é lido em partes em um worker em segundo plano, então a página continua respondendo.
{{kit:copy.copy}} aceita um resultado de até {{facts.limits.COPY_MAX_CHARS}} caracteres; um mais longo é salvo como
arquivo de texto com {{ui:buttons.save}}.

## Passo a passo {#steps}

### Codificar um arquivo {#tour.main}

1. Escolha um arquivo: a ferramenta identifica o tipo pelos bytes e mostra o Base64. {#step.main.file}
2. Escolha {{ui:options.dataUri}} em {{ui:options.output}}: o Base64 recebe o tipo do arquivo na frente.
   {#step.main.dataUri}
3. {{kit:copy.copy}} copia o resultado. {#step.main.copy}

### Decodificar Base64 em um arquivo {#tour.decode}

{{media.shot.decoded}}

1. {{ui:options.decode}} aceita Base64 ou um data URI. {#step.decode.mode}
2. Cole um data URI: a ferramenta identifica o arquivo e tira o nome dele do URI. {#step.decode.paste}

## Configurações {#settings}

{{facts.settings}}

- {{ui:options.encode}} transforma um arquivo em Base64; {{ui:options.decode}} transforma Base64 em um arquivo.
  {#setting.mode}
- Só o Base64, ou um data URI: `data:`, o tipo, `;base64,` e o Base64. O tipo pode ser corrigido em
  {{ui:options.type}}. Um data URI sempre usa o alfabeto padrão com preenchimento e sem quebras de linha, então as outras
  opções ficam ocultas. {#setting.form}
- {{ui:options.urlSafe}} escreve `-` e `_` no lugar de `+` e `/`, para endereços e nomes de arquivo. Ao mudar, ajusta
  {{ui:options.padding}} para a escolha usual do alfabeto. {#setting.alphabet}
- Acrescenta `=` no final para que o comprimento seja múltiplo de 4. {#setting.padding}
- Quebra o Base64 em linhas: 64 caracteres, como no PEM, ou 76, como no e-mail. {#setting.lineLength}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## Da nova guia {#new-tab}

{{facts.newTab}}

## Perguntas e respostas {#faq}

### Meu arquivo é enviado para algum lugar? {#faq.sent}

Não. O arquivo é lido na guia do navegador, e o código da ferramenta não faz nenhuma requisição de rede, então funciona
offline também. Um endereço colado no modo {{ui:options.decode}} não é buscado: {{ui:errors.address}} Com o Pro, o
histórico guarda o arquivo de até 1 MiB neste navegador, com o tipo, o tamanho e as opções; bytes de tipo desconhecido,
que podem ser uma chave, só com uma senha mestra. Ele nunca guarda uma chave privada, o nome do arquivo nem o texto
Base64.

### Como transformo Base64 de volta em um PDF ou outro arquivo? {#faq.to-file}

No modo {{ui:options.decode}}, cole o Base64, um data URI ou um bloco PEM, ou abra um arquivo de texto com
{{ui:buttons.openTextFile}}. A ferramenta identifica o tipo pelos bytes, por exemplo um PDF pelo cabeçalho `%PDF-`,
sugere um {{ui:options.fileName}} com a extensão certa, e {{ui:buttons.saveFile}} salva o arquivo. O parâmetro `name` ou
`filename` de um data URI vira o nome do arquivo.

### Como ela sabe que tipo de arquivo é? {#faq.type}

Pelos bytes, não pelo nome: os primeiros bytes da maioria dos formatos são uma assinatura fixa. Arquivos como DOCX,
XLSX, EPUB ou JAR são distinguidos pelo diretório ZIP que há dentro deles; certificados e chaves, pela estrutura; SVG,
HTML, XML, JSON e texto simples, pelo texto. Só quando os bytes não dizem nada é que a extensão do arquivo, ou o tipo
que um data URI declara, o identifica. Um nome ou um tipo declarado que não combina com os bytes recebe uma observação:
um PDF chamado photo.png é um PDF. Bytes de tipo não conhecido são {{ui:types.unknown}}.

### É seguro decodificar um arquivo que alguém me enviou? {#faq.safe}

A ferramenta nunca mostra, executa nem carrega o que decodifica: ela identifica os bytes e os salva como download. Só
texto pode ser mostrado, com {{ui:buttons.showText}}, em um campo somente leitura. O nome sugerido é limpo de tudo o que
poderia levar o salvamento a outra pasta ou se esconder em um nome: separadores de caminho, caracteres de controle e
invisíveis, nomes que o Windows reserva. Abrir o arquivo salvo fica por sua conta.

### O que é um data URI? {#faq.data-uri}

Um arquivo escrito dentro de um endereço: `data:`, o tipo, `;base64,` e o Base64
([RFC 2397, section 3](https://www.rfc-editor.org/rfc/rfc2397.html#section-3)). Escolha {{ui:options.dataUri}} em
{{ui:options.output}}, e o tipo identificado pela ferramenta vai na frente; você pode corrigi-lo em
{{ui:options.type}}, onde um tipo deve ter a forma `type/subtype`. Um data URI sempre usa o alfabeto padrão com
preenchimento e sem quebras de linha. Para uma imagem, {{tool:base64-image}} também mostra a figura.

### Por que o Base64 é maior que o arquivo? {#faq.size}

O Base64 escreve cada 3 bytes como 4 caracteres ([RFC 4648, section 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)),
então é cerca de um terço mais longo que o arquivo, mais ainda com quebras de linha ou o prefixo do data URI. A
ferramenta mostra os dois: {{ui:facts.size}} e {{ui:facts.base64Length}}. O PDF de 21 bytes dos passos acima vira 28
caracteres.

### O que significam as mensagens de erro? {#faq.messages}

Um erro no Base64 informa a linha e a coluna do primeiro caractere incorreto.

- Um caractere inválido, entre aspas: ele não está em nenhum dos dois alfabetos. Espaços, tabulações e quebras de linha
  são ignorados; um caractere invisível é nomeado pelo seu ponto de código.
- {{ui:errors.misplacedPadding}}: um `=` aparece antes do fim, ou o comprimento com ele não é múltiplo de quatro.
- {{ui:errors.oneTooMany}}: sobra um caractere depois dos grupos de quatro, então um caractere se perdeu ou foi
  acrescentado na cópia ([RFC 4648, section 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)).
- {{ui:errors.noComma}}: a entrada começa com `data:`, mas nada separa o tipo dos dados.
- {{ui:errors.pemBegin}}: a linha BEGIN de um bloco PEM está quebrada
  ([RFC 7468, section 2](https://www.rfc-editor.org/rfc/rfc7468.html#section-2)).
- `That PEM text needs its END line, with the label`: o bloco foi cortado antes da linha END, ou a linha END tem outro
  rótulo.
- {{ui:errors.address}}

### Ela decodifica um certificado ou uma chave PEM? {#faq.pem}

Sim. De um bloco PEM a ferramenta pega o Base64 entre a linha BEGIN e a linha END
([RFC 7468, section 2](https://www.rfc-editor.org/rfc/rfc7468.html#section-2)), identifica o que é, como
{{ui:types.x509}} ou {{ui:types.pkcs8}}, e salva os bytes; o rótulo dá o nome do arquivo. Uma chave privada nunca é
guardada no histórico. {{tool:x509}} lê os campos de um certificado.

### Que tamanho de arquivo ela aceita? {#faq.limits}

Até {{facts.limits.MAX_FILE_BYTES}} bytes para codificar, e um arquivo de texto com Base64 de até
{{facts.limits.MAX_TEXT_BYTES}} bytes para decodificar. Um arquivo grande é lido em partes em um worker em segundo
plano, então a página continua respondendo, e {{ui:buttons.cancel}} o interrompe. Um Base64 colado de até
{{facts.limits.LIVE_CHARS}} caracteres é decodificado a cada alteração. Um resultado longo demais para a área de
transferência é salvo como arquivo de texto com {{ui:buttons.save}}.

### Que padrões ela segue? {#faq.standards}

[RFC 4648](https://www.rfc-editor.org/rfc/rfc4648.html) para Base64 (seção 4) e base64url (seção 5),
[RFC 2397](https://www.rfc-editor.org/rfc/rfc2397.html) para data URIs e [RFC 7468](https://www.rfc-editor.org/rfc/rfc7468.html)
para blocos PEM.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
