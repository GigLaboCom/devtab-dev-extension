---
title: 'Conversor de imagens: PNG, JPEG e WebP'
description: 'Converta imagens entre PNG, JPEG e WebP, redimensione, desenhe SVG em qualquer tamanho e crie favicon.ico e ícones. As imagens não saem do seu computador.'
keywords: [conversor de imagens, png para webp, png para jpg, webp para png, redimensionar imagem, svg para png, gerador de favicon, conversor de ico]
params:
  keyphrases: [conversor de imagens, png para webp, gerador de favicon]
---

# Conversor de imagens: PNG, JPEG, WebP e ícones

{{facts.summary}}

{{media.demo}}

O Image Converter muda o formato e o tamanho de imagens, desenha um SVG no tamanho que você escolher e cria um favicon.ico
e conjuntos de ícones PNG a partir de uma imagem. Funciona na guia do navegador, offline: as imagens nunca são enviadas a
lugar nenhum.

Ele lê PNG, JPEG, WebP, GIF, BMP, ICO, AVIF e SVG, e escreve PNG, JPEG e WebP. O tipo de um arquivo é lido dos primeiros
bytes, e não do nome.

## Como funciona {#how}

No modo {{ui:options.convert}}, adicione até {{facts.limits.MAX_FILES}} imagens com {{ui:drop.imagesChoose}}, soltando-as
na página ou colando uma. Cada arquivo é listado com o seu tipo, o seu tamanho em pixels e o seu tamanho em bytes; um
arquivo que a ferramenta não consegue ler diz o motivo na hora. Escolha o formato e o tamanho e pressione
{{ui:options.convert}}. As imagens são convertidas uma a uma em um worker em segundo plano, e cada resultado mostra uma
prévia, o seu tamanho e a sua proporção em relação ao original, com {{ui:options.save}}. Dois ou mais resultados podem ser
salvos juntos com {{ui:options.saveAll}}.

Os metadados não são copiados: EXIF (com a câmera, a data e a localização GPS), comentários e perfis de cor ficam de fora,
e as cores são convertidas para sRGB. Uma foto é endireitada antes de ser convertida.

No modo {{ui:options.icons}}, dê uma imagem — um quadrado de 512 px ou mais, ou um SVG — e pressione
{{ui:options.makeIcons}}. A ferramenta cria o favicon.ico com os tamanhos que você marcar e os conjuntos PNG que escolher, e
escreve em {{ui:options.markup}} as linhas de HTML ou de manifest que os vinculam.

## Passo a passo {#steps}

### Converter uma captura de tela para WebP {#tour.main}

1. Escolha uma imagem para converter. {#step.main.choose}
2. Escolha WebP em {{ui:options.format}}. {#step.main.format}
3. Em {{ui:options.size}}, escolha {{ui:sizeModes.width}}. {#step.main.size}
4. Digite a largura; a altura acompanha. {#step.main.width}
5. {{ui:options.convert}} cria a imagem WebP, pronta para salvar. {#step.main.convert}

### Criar um favicon a partir de um SVG {#tour.icons}

1. {{ui:options.icons}} muda para ícones de uma imagem. {#step.icons.task}
2. Escolha um SVG: ele é desenhado de novo no tamanho de cada ícone. {#step.icons.source}
3. {{ui:options.makeIcons}} cria os arquivos e o HTML que os vincula. {#step.icons.make}

## Configurações {#settings}

{{facts.settings}}

- Converter imagens, ou criar ícones a partir de uma imagem. {#setting.task}
- O formato dos resultados. O PNG não tem perdas; o JPEG não tem transparência; o WebP mantém a transparência e pode não
  ter perdas. {#setting.format}
- A qualidade do codificador JPEG, de 1 a 100. Menor gera arquivos menores, com mais artefatos. {#setting.jpegQuality}
- A qualidade do codificador WebP, separada da do JPEG. {#setting.webpQuality}
- Escreve o WebP sem perdas; o campo de qualidade fica então desligado. {#setting.lossless}
- A cor que preenche as áreas transparentes: em um JPEG, e no apple-touch-icon.png do conjunto de favicons.
  {#setting.background}
- Como o novo tamanho é escolhido: o tamanho original, uma largura ou uma altura com as proporções mantidas, as duas, ou
  uma porcentagem. {#setting.sizeMode}
- A largura dos resultados em pixels. {#setting.width}
- A altura dos resultados em pixels. {#setting.height}
- A escala em porcentagem. Para um SVG, a escala do seu próprio tamanho. {#setting.percent}
- Com largura e altura: encaixar a imagem dentro delas, preenchê-las cortando as bordas, ou esticar a imagem.
  {#setting.fit}
- Permite que uma imagem fique maior do que é. Sem isso a ferramenta mantém o tamanho original e avisa. Um SVG é desenhado
  em qualquer tamanho sem isso. {#setting.enlarge}
- Os tamanhos dentro do favicon.ico, de 16 a 256 pixels. Sem nenhum marcado, nenhum favicon.ico é criado. {#setting.icoSizes}
- Como as imagens dentro do favicon.ico são escritas: todas em PNG, ou BMP até 48 px para programas que não leem PNG dentro
  de um .ico, como o Windows XP. {#setting.icoImages}
- Os conjuntos de ícones PNG a criar: os favicons de um site, os ícones de uma extensão do navegador, os ícones de um
  aplicativo web instalável. {#setting.sets}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## Use como extensão do Chrome {#extension}

O DevTab.Dev é uma extensão para Chrome, Edge e Firefox, e este conversor de imagens é uma de suas ferramentas. Instalada pela Chrome Web Store, pelo Microsoft Edge Add-ons ou pelo Firefox Add-ons, ela abre em uma guia do navegador sem este site, funciona offline e mantém as imagens, inclusive de WebP para PNG, no seu computador.

## Perguntas e respostas {#faq}

### Que formatos ele lê e escreve? {#faq.formats}

Ele lê PNG, JPEG, WebP, GIF, BMP, ICO, AVIF e SVG, e escreve PNG, JPEG e WebP; {{ui:options.icons}} também escreve
favicon.ico ([MDN: tipos de arquivo de imagem](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Image_types)).
O tipo é lido dos primeiros bytes do arquivo, e não do nome: bytes JPEG em um arquivo chamado .png são lidos como JPEG.
HEIC e TIFF são reconhecidos e recusados pelo nome, porque o Chrome não consegue decodificá-los. Qualquer outra coisa:
{{ui:says.notAnImage}}

### O que significam as notas abaixo de um arquivo? {#faq.notes}

- {{ui:says.animated}} O resultado é uma imagem estática.
- {{ui:says.depth16}}
- {{ui:says.cmyk}}
- Um ICO guarda várias imagens: a que o Chrome decodifica é convertida, e a nota nomeia o seu tamanho.
- {{ui:says.undecodable}}
- {{ui:says.sizeUnknown}} O tamanho é conferido antes de qualquer coisa ser decodificada.

### Converter para JPEG mantém a transparência? {#faq.transparency}

Não: o JPEG não tem canal alfa
([MDN: JPEG](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Image_types#jpeg_joint_photographic_experts_group_image)).
A ferramenta diz {{ui:says.jpegAlpha}} A cor é {{ui:options.background}}, {{facts.defaults.background}} (branco) por
padrão. O PNG e o WebP mantêm a transparência, o WebP com perdas também.

### Converter perde qualidade? {#faq.quality}

O PNG não tem perdas, e o WebP com {{ui:options.lossless}} também não: os pixels de uma imagem opaca saem exatamente como
foram decodificados. O JPEG e o WebP com perdas trocam detalhe por tamanho conforme {{ui:options.quality}}, de
{{facts.limits.MIN_QUALITY}} a {{facts.limits.MAX_QUALITY}}: {{facts.defaults.jpegQuality}} por padrão no JPEG e
{{facts.defaults.webpQuality}} no WebP, cada um guardado separadamente. O número vai para o codificador do Chrome como
uma fração de um ([MDN: convertToBlob](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas/convertToBlob)).
Com {{ui:options.lossless}} ligado, {{ui:options.quality}} fica desligado.

### Ele remove os dados EXIF e a localização GPS? {#faq.metadata}

Sim. {{ui:messages.metadata}} Uma foto que traz uma orientação EXIF é endireitada primeiro, para que o resultado fique
igual sem ela, e uma nota abaixo do arquivo avisa.

### Minhas imagens são enviadas? {#faq.sent}

Não. As imagens são lidas, decodificadas, redimensionadas e codificadas na guia do navegador e no seu worker em segundo
plano; o código da ferramenta não faz nenhuma requisição de rede, então funciona offline também. Um SVG é desenhado apenas
como imagem: seus scripts não rodam e nada do que ele vincula é carregado. Para um SVG assim a ferramenta diz
{{ui:says.svgActive}} Com o Pro: {{ui:messages.keeping}}

### Ele consegue transformar um SVG em um PNG grande? {#faq.svg}

Sim. Um SVG é desenhado de novo no tamanho que você escolher, então continua nítido, e não precisa de
{{ui:options.enlarge}}. O tamanho dele vem do width e do height, ou então do viewBox; sem nenhum dos dois,
{{ui:says.svgDefault}} Um SVG de até {{facts.limits.MAX_SVG_BYTES}} bytes é lido. Um caso é recusado:
{{ui:says.svgForeignObject}}

### Por que minha imagem não ficou maior depois de redimensionar? {#faq.enlarge}

Uma imagem nunca é ampliada em silêncio. Sem {{ui:options.enlarge}} a ferramenta mantém o tamanho original e avisa; com
ele, a nota diz que ampliar não acrescenta detalhe. Com {{ui:sizeModes.both}}, {{ui:options.fit}} decide a forma:
{{ui:fits.contain}} mantém as proporções dentro da caixa, {{ui:fits.cover}} a preenche e corta as bordas, e
{{ui:fits.exact}} estica a imagem até ela.

### O que ele cria para um favicon? {#faq.favicon}

Um favicon.ico com os tamanhos que você marcar, de 16 a 256 pixels, com as imagens escritas como {{ui:icoImageKinds.png}}
ou como {{ui:icoImageKinds.bmp}}. O conjunto {{ui:iconSets.favicon}} acrescenta favicon-16x16.png, favicon-32x32.png e
apple-touch-icon.png de 180 pixels, preenchido com {{ui:options.background}}; {{ui:iconSets.extension}} cria icon16.png,
icon32.png, icon48.png e icon128.png; {{ui:iconSets.pwa}} cria icon-192.png e icon-512.png. {{ui:options.markup}} dá as
linhas `<link rel="icon">`
([MDN: rel](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/rel)) e os `icons` do manifest de uma
extensão ou de um aplicativo web ([W3C Web Application Manifest](https://www.w3.org/TR/appmanifest/)).
De uma origem que não é quadrada: {{ui:says.notSquare}}

### Que tamanho de imagem ele aceita? {#faq.limits}

Até {{facts.limits.MAX_FILES}} arquivos de uma vez; os demais ficam de fora, com uma nota. Um arquivo de até
{{facts.limits.MAX_FILE_BYTES}} bytes, e uma imagem cujo cabeçalho declare no máximo {{facts.limits.MAX_SOURCE_PIXELS}}
pixels: uma declaração maior é recusada antes de decodificar. Um resultado tem no máximo {{facts.limits.MAX_OUTPUT_PIXELS}}
pixels e {{facts.limits.MAX_SIDE}} pixels por lado, o maior canvas que o Chrome cria.

### Existe um conversor de imagens como extensão do Chrome? {#faq.extension}

Sim: o DevTab.Dev. Adicione-o ao Chrome pela Chrome Web Store, ao Edge pelo Microsoft Edge Add-ons ou ao Firefox pelo Firefox Add-ons, e o mesmo conversor de imagens abre na nova guia, offline, sem enviar nada para lugar nenhum.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
