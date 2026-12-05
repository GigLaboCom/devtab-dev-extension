---
title: Descompactar gzip, zlib, zstd e brotli offline
description: 'Descompacte gzip, zlib, deflate, zstd ou brotli a partir de Base64, hex ou arquivo, e compacte texto para testes. Tudo roda na guia: nada é enviado.'
draft: true
keywords: [descompactar gzip, gunzip, descompactar base64 gzip, zlib inflate, descompactar zstd, decodificar brotli, compactar gzip]
params:
  keyphrases: [descompactar gzip, descompactar base64 gzip]
---

# Descompactar gzip, zlib, zstd e brotli offline

{{facts.summary}}

{{media.demo}}

A ferramenta abre valores compactados encontrados em um log, um cookie, uma fila de mensagens ou o corpo de uma resposta
(`H4sI…`, `eJz…`, `KLUv/…`) e mostra o que há dentro, com os tamanhos antes e depois. Também faz o caminho inverso e
prepara um valor assim para um teste.

Funciona na guia do navegador, offline. Nem a entrada nem o resultado são enviados a lugar nenhum.

## Como funciona {#how}

No modo {{ui:options.decompress}}, cole Base64 ou hex em {{ui:panes.input}}, ou dê um arquivo: escolha
{{ui:inputs.file}} e solte um, ou cole um arquivo em qualquer lugar da página. Com o formato em {{ui:formats.auto}}, gzip,
zlib e zstd são reconhecidos pelos primeiros bytes. O deflate bruto e o brotli não têm assinatura: escolha-os em
{{ui:options.format}}.

O resultado aparece como texto quando seus bytes são texto UTF-8, senão em hex; {{ui:options.view}} alterna entre eles.
A linha abaixo dos painéis dá o formato, os tamanhos e a razão, e, no gzip, seguem os campos do seu cabeçalho. Quando o
resultado é ele mesmo um dado compactado, {{ui:buttons.decompressAgain}} o abre do mesmo jeito.

Um resultado grande demais para mostrar aparece em prévia, e {{ui:buttons.save}} o grava em um arquivo conforme é
produzido. O trabalho roda em workers em segundo plano, então a página continua respondendo. A ferramenta para em
{{facts.limits.MAX_OUTPUT}} bytes de saída, para que uma bomba de descompactação não encha a memória.

No modo {{ui:options.compress}}, texto, hex, Base64 ou um arquivo vira gzip, zlib, deflate bruto, zstd ou brotli, mostrado
em Base64 ou hex. A mesma entrada sempre dá os mesmos bytes: o cabeçalho gzip não leva nome nem horário, a não ser que você
peça.

## Passo a passo {#steps}

### Descompactar um valor gzip {#tour.main}

1. Cole Base64. O gzip é reconhecido pelos primeiros bytes, e o texto de dentro aparece. {#step.main.paste}
2. O cabeçalho gzip: aqui sem nome de arquivo e sem horário, escrito em Unix. {#step.main.header}
3. {{kit:copy.copy}} copia o texto. {#step.main.copy}

### O brotli não tem assinatura {#tour.brotli}

{{media.shot.not-recognised}}

1. O brotli não tem assinatura, então o formato não é reconhecido. {#step.brotli.paste}
2. Escolha brotli em {{ui:options.format}}: o texto aparece. {#step.brotli.choose}

### Compactar texto {#tour.compress}

1. Mude para {{ui:options.compress}}. {#step.compress.direction}
2. Digite o texto: os dados gzip aparecem em Base64, com seus tamanhos. {#step.compress.text}

## Configurações {#settings}

{{facts.settings}}

- Em que sentido a ferramenta trabalha. Cada sentido guarda a sua própria entrada. {#setting.direction}
- {{ui:options.decompress}}: o formato dos dados. {{ui:formats.auto}} lê os primeiros bytes. {#setting.dFormat}
- {{ui:options.compress}}: o formato a gerar. {#setting.cFormat}
- Só zstd: um nível mais alto gera dados menores e leva mais tempo. {#setting.zstdLevel}
- Só brotli: uma qualidade mais alta gera dados menores e leva mais tempo. {#setting.brotliQuality}
- Só gzip de um arquivo: grava no cabeçalho o nome e a data de modificação do arquivo, como o gzip faz por padrão.
  {#setting.keepName}
- {{ui:options.decompress}}: como a entrada é escrita, ou um arquivo. {#setting.dInput}
- {{ui:options.compress}}: como a entrada é escrita, ou um arquivo. {#setting.cInput}
- {{ui:options.decompress}}: como o resultado é mostrado. Texto quando seus bytes são texto UTF-8, senão hex, a não ser
  que você escolha. {#setting.view}
- {{ui:options.compress}}: como os bytes compactados são escritos. {#setting.encoding}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## Da nova guia {#new-tab}

{{facts.newTab}}

## Perguntas e respostas {#faq}

### Por que ele diz que o formato não é reconhecido? {#faq.unrecognised}

{{ui:formats.auto}} olha só os primeiros bytes: o gzip começa com `1f 8b`
([RFC 1952, seção 2](https://www.rfc-editor.org/rfc/rfc1952.html#section-2)), o zlib com um cabeçalho de dois bytes cuja
verificação fecha ([RFC 1950, seção 2](https://www.rfc-editor.org/rfc/rfc1950.html#section-2)), o zstd com `28 b5 2f fd`
([RFC 8878, seção 3.1.1](https://www.rfc-editor.org/rfc/rfc8878.html#section-3.1.1)). O deflate bruto e o brotli não
começam com bytes assim, então a ferramenta diz {{ui:errors.notRecognised}} Escolha o formato em {{ui:options.format}}.
Se a entrada estiver escrita do outro jeito, a ferramenta diz {{ui:hints.base64}} ou {{ui:hints.hex}}

### O que significam H4sI, eJz e KLUv/ no começo? {#faq.prefixes}

São os primeiros bytes de um formato escrito em Base64. O `1f 8b 08` do gzip vira `H4sI`, o cabeçalho usual do zlib,
`78 9c`, vira `eJ`, como em `eJz…`, e o `28 b5 2f fd` do zstd vira `KLUv/`. Cole um valor assim com
{{ui:options.inputEncoding}} em Base64 e {{ui:formats.auto}} encontra o formato.

### Qual é a diferença entre gzip, zlib e deflate bruto? {#faq.wrappers}

Os três guardam os mesmos dados deflate ([RFC 1951](https://www.rfc-editor.org/rfc/rfc1951.html)). O deflate bruto é só
esses dados. O zlib acrescenta um cabeçalho de dois bytes e uma soma de verificação Adler-32 no fim
([RFC 1950](https://www.rfc-editor.org/rfc/rfc1950.html#section-2)). O gzip acrescenta um cabeçalho mais longo, que pode
levar um nome de arquivo e um horário, e um CRC-32 e o tamanho no fim
([RFC 1952](https://www.rfc-editor.org/rfc/rfc1952.html#section-2)); a ferramenta mostra os campos do cabeçalho abaixo do
resultado. A codificação HTTP chamada `deflate` é zlib, e não deflate bruto
([RFC 9110, seção 8.4.1.2](https://www.rfc-editor.org/rfc/rfc9110.html#section-8.4.1.2)).

### O que significam as mensagens de erro? {#faq.messages}

- {{ui:errors.truncated}} O zstd e o brotli dizem isso com suas próprias palavras: {{ui:errors.zstdTruncated}}
  {{ui:errors.brotliTruncated}}
- {{ui:errors.gzipCrc}} {{ui:errors.gzipLength}} {{ui:errors.zlibAdler}} {{ui:errors.zstdChecksum}} A soma de
  verificação no fim é a conferência do próprio formato de que os dados chegaram inteiros.
- {{ui:errors.invalidDeflate}}
- {{ui:errors.notGzip}} {{ui:errors.notZstd}} O formato foi escolhido à mão, e os dados começam de outro jeito.
- Um fluxo zlib pode precisar de um dicionário predefinido que não faz parte dos dados; a ferramenta diz o seu id e não
  consegue continuar.
- Um erro no Base64 ou no hex nomeia a linha e a coluna do primeiro caractere errado.

### Por que a descompactação parou? {#faq.bomb}

Um dado compactado pequeno pode se expandir em um resultado enorme. A ferramenta para em {{facts.limits.MAX_OUTPUT}} bytes
de saída e diz quanta entrada deu tanta saída, e em que razão, para que uma página nunca encha a memória. Pelo mesmo
motivo, recusa um quadro zstd que pede uma janela grande: {{ui:errors.zstdWindow}}

### Por que o resultado aparece em hex e não como texto? {#faq.hex}

O resultado só aparece como texto quando seus bytes são UTF-8 válido; senão é hex, e uma nota diz a partir de qual byte
não é texto, ou onde há um byte NUL. {{ui:options.view}} o mostra como texto, hex ou Base64 de qualquer modo. Quando o
resultado é ele mesmo um dado compactado, uma nota avisa e {{ui:buttons.decompressAgain}} o abre.

### Posso escolher o nível de compactação? {#faq.level}

No zstd, escolha o {{ui:options.level}}, {{facts.defaults.zstdLevel}} por padrão; no brotli, a
{{ui:options.quality}}, {{facts.defaults.brotliQuality}} por padrão. Gzip, zlib e deflate bruto são feitos pelo
[CompressionStream](https://developer.mozilla.org/en-US/docs/Web/API/CompressionStream/CompressionStream) do navegador, que
não aceita nível. A mesma entrada sempre dá os mesmos bytes: o cabeçalho gzip não leva nome nem horário, a não ser que
{{ui:options.keepName}} esteja ligado.

### Que tamanho de entrada ele aceita? {#faq.limits}

No campo de texto, até {{facts.limits.MAX_TEXT_INPUT}} caracteres; acima disso a ferramenta diz
{{ui:errors.textTooLarge max=MAX_TEXT_INPUT}} Um arquivo não tem esse limite: é lido um pedaço de cada vez. A saída para
em {{facts.limits.MAX_OUTPUT}} bytes. A compactação brotli é a exceção: {{ui:errors.brotliTooLarge}} Até
{{facts.limits.LIVE_INPUT}} caracteres o resultado acompanha cada alteração; uma entrada maior é processada quando você
para de digitar.

### Meus dados são enviados a algum lugar? {#faq.sent}

Não. A ferramenta descompacta e compacta na guia do navegador, em workers em segundo plano; o código do zstd e do brotli
faz parte da ferramenta, e ele não faz nenhuma requisição de rede, então funciona offline também. Com o Pro, o histórico
guarda neste navegador o que você descompactou ou compactou, o formato, as opções e os tamanhos, em texto aberto: uma
senha mestra não os criptografa. Uma entrada com mais de {{facts.limits.MAX_KEPT_INPUT}} bytes, o nome de um arquivo e o
resultado nunca são guardados.

### Que padrões ele segue? {#faq.standards}

[RFC 1951](https://www.rfc-editor.org/rfc/rfc1951.html) (deflate), [RFC 1950](https://www.rfc-editor.org/rfc/rfc1950.html)
(zlib), [RFC 1952](https://www.rfc-editor.org/rfc/rfc1952.html) (gzip), [RFC 8878](https://www.rfc-editor.org/rfc/rfc8878.html)
(zstd) e [RFC 7932](https://www.rfc-editor.org/rfc/rfc7932.html) (brotli). Vários membros gzip são descompactados um
após o outro, e os bytes depois do fim dos dados são ignorados, com uma nota.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
