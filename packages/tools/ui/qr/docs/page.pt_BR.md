---
title: Gerador e leitor de QR code
description: 'Crie um QR code de texto ou dos dados de uma rede Wi-Fi em SVG ou PNG, ou use o leitor para ler QR code pela imagem. Tudo na guia: nada é enviado.'
keywords: [ler qr code pela imagem, gerador de qr code, leitor de qr code, qr code de wifi, qr code svg, ler qr code de imagem, decodificar qr code]
params:
  keyphrases: [gerador de qr code, leitor de qr code]
---

# Gerador e leitor de QR code

{{facts.summary}}

{{media.demo}}

A ferramenta QR Code cria um código a partir de qualquer texto, como um link ou um token, ou dos dados de uma rede Wi-Fi.
Também lê o código de uma captura de tela ou de uma foto e mostra o que ele contém.

Funciona na guia do navegador, offline. O texto, a senha do Wi-Fi e as imagens que você fornece nunca são enviados.

## Como funciona {#how}

No modo {{ui:mode.generate}}, digite ou cole um texto em {{ui:make.text}}. O código é desenhado enquanto você digita, e a
linha abaixo dele dá a sua versão, o tamanho, o nível e o comprimento. Salve com {{ui:make.downloadSvg}} ou
{{ui:make.downloadPng}}, coloque na área de transferência com {{ui:make.copyImage}}, ou copie o que ele contém com
{{ui:make.copyText}}. Para uma rede, mude para Wi-Fi e preencha {{ui:make.networkName}}, {{ui:make.security}} e
{{ui:make.password}}: a ferramenta escreve a string de Wi-Fi que um celular entende e desenha o código dela.

No modo {{ui:mode.read}}, solte uma imagem na página, cole-a ou pressione {{ui:read.choose}}. A ferramenta encontra o código
e mostra o texto dele em {{ui:read.content}}. Um link aparece como texto e nunca é aberto. Um código de Wi-Fi também aparece
como uma tabela, com a senha oculta até você pedir.

## Passo a passo {#steps}

### Criar um código e ler um {#tour.main}

1. Cole um link: o código dele aparece na hora. {#step.main.text}
2. O nível H resiste a mais danos; o código cresce. {#step.main.level}
3. {{ui:mode.read}} mostra o texto do código de uma imagem. {#step.main.image}
4. {{kit:copy.copy}} copia o texto. {#step.main.copy}

## Configurações {#settings}

{{facts.settings}}

- {{ui:mode.generate}} cria um código; {{ui:mode.read}} lê um de uma imagem. {#setting.mode}
- Do que um código é feito: qualquer texto, ou os dados de uma rede Wi-Fi. {#setting.content}
- Quanto do código pode ser danificado ou coberto e ainda ser lido. Um nível mais alto gera um código maior. {#setting.level}
- A borda branca em volta do código, em módulos. Os leitores esperam 4; alguns falham com menos. {#setting.quiet}
- Pixels por módulo do arquivo PNG e da imagem copiada. {#setting.px}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## Use como extensão do Chrome {#extension}

O DevTab.Dev é uma extensão para Chrome, Edge e Firefox, e este gerador de QR code é uma de suas ferramentas. Instalada pela Chrome Web Store, pelo Microsoft Edge Add-ons ou pelo Firefox Add-ons, ela abre em uma guia do navegador sem este site, funciona offline e mantém os QR codes no seu computador.

## Perguntas e respostas {#faq}

### Um QR code criado aqui expira? {#faq.expire}

Não. O código guarda o seu próprio texto, como um link ou uma string de Wi-Fi, sem nada no meio: não há link curto nem
redirecionamento que possa parar de funcionar, e nada conta as leituras. Um link no código funciona enquanto a página para a
qual ele aponta funcionar.

### Quanto texto um QR code comporta? {#faq.capacity}

Depende dos caracteres e do nível. A ferramenta escreve o texto inteiro em um modo: só dígitos no modo numérico; dígitos,
letras maiúsculas, o espaço e `$ % * + - . / :` no modo alfanumérico; qualquer outra coisa no modo byte, contada em bytes
UTF-8. No nível L um código comporta até 7.089 dígitos, 4.296 caracteres alfanuméricos ou 2.953 bytes; no nível H, até
3.057, 1.852 ou 1.273. A linha abaixo do código dá a sua versão, o tamanho, o nível e o comprimento, e um texto que não cabe
recebe uma mensagem com o limite do seu modo e nível.

### O que significam os níveis de correção de erros? {#faq.levels}

Quanto do código pode ser danificado ou coberto e ainda ser lido: {{ui:levels.L}}, {{ui:levels.M}}, {{ui:levels.Q}} ou
{{ui:levels.H}}. Um nível mais alto acrescenta mais correção, então o mesmo texto gera um código maior; a ferramenta começa
em {{facts.defaults.level}}.

### Como crio um QR code para Wi-Fi? {#faq.wifi}

Mude {{ui:make.content}} para Wi-Fi e preencha {{ui:make.networkName}}, {{ui:make.security}} e {{ui:make.password}}, e
marque {{ui:make.hiddenNetwork}} se a rede não mostra o nome. A ferramenta escreve a string que um celular lê, como
`WIFI:T:WPA;S:name;P:password;;`, com uma barra invertida antes de `\`, `;`, `,`, `:` e `"` no nome e na senha, e desenha o
código dela. Ela avisa de uma senha que um celular pode recusar:

- {{ui:notes.wpaLength}}
- {{ui:notes.wpaRawKey}}
- {{ui:notes.noPassword}}

### Por que ele não consegue ler a minha imagem? {#faq.read}

- {{ui:problems.notFound}}
- {{ui:problems.unreadable}}
- {{ui:problems.svg}}
- {{ui:problems.tooLarge}}

Uma imagem maior é reduzida a {{facts.limits.MAX_SIDE}} pixels no lado mais longo antes de ser lida. Quando uma imagem tem
vários códigos, o primeiro encontrado é mostrado e a ferramenta diz quantos há.

### É seguro ler um QR code aqui? {#faq.safe}

A leitura não abre nada: {{ui:read.linkNote}} Você vê para onde um link leva antes de decidir visitá-lo. Uma senha de Wi-Fi
lida de um código fica oculta até você pedir.

### Algo é enviado, e precisa de internet? {#faq.sent}

Não. Os códigos são criados e lidos na guia do navegador, o código da ferramenta não faz nenhuma requisição de rede, e ela
funciona offline. As imagens nunca são enviadas nem guardadas. Com o Pro, o histórico guarda o texto dos códigos que você
cria e lê; os dados de Wi-Fi e as chaves de senhas de uso único somente criptografados, com uma senha mestra.

### O que é a zona de silêncio? {#faq.quiet}

A borda branca em volta do código, contada em módulos, os quadrados de que o código é feito. {{ui:make.quietNote}} A
ferramenta começa em {{facts.defaults.quiet}}.

### SVG ou PNG? {#faq.formats}

{{ui:make.downloadSvg}} dá um desenho que continua nítido em qualquer tamanho, para impressão. {{ui:make.downloadPng}} dá
pixels: {{ui:make.pngSize}} define quantos por módulo, e a imagem tem no máximo {{facts.limits.MAX_PNG_SIDE}} pixels por
lado. O código é sempre preto sobre branco, em qualquer tema da página, porque é feito para uma câmera ler.

### Existe um gerador de QR code como extensão do Chrome? {#faq.extension}

Sim: o DevTab.Dev. Adicione-o ao Chrome pela Chrome Web Store, ao Edge pelo Microsoft Edge Add-ons ou ao Firefox pelo Firefox Add-ons, e o mesmo gerador de QR code abre na nova guia, offline, sem enviar nada para lugar nenhum.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
