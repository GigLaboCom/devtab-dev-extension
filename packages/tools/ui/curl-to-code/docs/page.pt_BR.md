---
title: 'Curl para código: fetch, Python, Go e mais'
description: 'Transforme um comando curl em código para fetch, axios, Python, Java, C#, PHP, Go, Rust e outros. O comando é lido na guia; nada é enviado ou executado.'
draft: true
keywords: [curl para código, conversor de curl, curl para python, curl para fetch, curl para go, copiar como curl]
params:
  keyphrases: [curl para código, conversor de curl]
---

# Converter curl em código para fetch, Python, Go e mais

{{facts.summary}}

{{media.demo}}

O cURL to Code pega um comando curl, vindo de “Copy as cURL” nas ferramentas do desenvolvedor do navegador, da documentação
de uma API ou de um terminal, e escreve o código que envia a mesma requisição: o método, o endereço, os cabeçalhos, o corpo,
as credenciais e o timeout. O que o cliente escolhido não consegue expressar não é descartado em silêncio: uma lista abaixo
do código diz o que ficou de fora.

O comando é apenas lido. Nada é enviado, nenhum endereço é aberto e o código nunca é executado.

## Como funciona {#how}

Cole um comando em {{ui:panes.command}}. O código aparece em {{ui:panes.code}} enquanto você digita, para o cliente escolhido
em {{ui:options.target}}. A ferramenta lê o comando como um shell leria: aspas simples e duplas, strings `$'…'`, linhas
continuadas com uma barra invertida e os acentos circunflexos de um comando copiado para o `cmd` do Windows.

Quando o comando não pode ser lido, a linha abaixo dele nomeia a linha e a coluna do problema; clique nela para levar o
cursor até lá. Quando o código contém uma senha ou um token do comando, uma nota abaixo do código avisa.

Um comando de até {{facts.limits.LIVE_INPUT}} caracteres é convertido a cada alteração. Um maior espera por
{{ui:buttons.convert}} (Ctrl+Enter) e é convertido em um worker em segundo plano.

## Passo a passo {#steps}

### Transformar uma requisição em código {#tour.main}

1. Cole um comando curl: a mesma requisição aparece como código JavaScript fetch. {#step.main.paste}
2. Escolha Python (requests) em {{ui:options.target}}: a requisição em Python. {#step.main.python}
3. {{kit:copy.copy}} copia o código. {#step.main.copy}

### Variáveis do shell e credenciais {#tour.variables}

{{media.shot.variables}}

1. Uma variável do shell fica no código como foi escrita, e uma nota avisa que o código contém credenciais. {#step.variables.paste}

### Não é um comando curl {#tour.error}

1. Um comando que não é curl é recusado, e o código fica vazio. {#step.error.paste}

## Configurações {#settings}

{{facts.settings}}

- A linguagem e o cliente HTTP para os quais o código é escrito. {#setting.target}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## Da nova guia {#new-tab}

{{facts.newTab}}

## Perguntas e respostas {#faq}

### É seguro colar um comando com token ou cookies? {#faq.safe}

O comando fica na guia: a ferramenta apenas o lê, nunca envia a requisição, nunca abre o endereço e nunca executa o
código, e o código dela não faz nenhuma requisição de rede, então funciona offline. Quando o código contém credenciais do
comando, de um cabeçalho `Authorization`, `Cookie` ou `Proxy-Authorization` ou de `-u`, uma nota abaixo dele diz
{{ui:credentials.note}} Os avisos abaixo do código nunca repetem uma senha nem o valor de um cabeçalho assim. Com o Pro, o
histórico guarda comandos e o código deles só criptografados com uma senha mestra; sem uma senha mestra desbloqueada, os
comandos não são guardados.

### Que linguagens e clientes ele escreve? {#faq.targets}

Dezessete, escolhidos em {{ui:options.target}}: {{logic:JavaScript (fetch)}}, {{logic:Node.js (fetch)}},
{{logic:Node.js (axios)}}, {{logic:Python (requests)}}, {{logic:Python (http.client)}}, {{logic:HTTPie}}, {{logic:wget}},
{{logic:Java (HttpClient)}}, {{logic:C# (HttpClient)}}, {{logic:PHP (cURL)}},
{{logic:PowerShell (Invoke-WebRequest)}}, {{logic:Go (net/http)}}, {{logic:Rust (reqwest)}}, {{logic:Kotlin (OkHttp)}},
{{logic:Dart (http)}}, {{logic:Ruby (Net::HTTP)}} e {{logic:Swift (URLSession)}}. A ferramenta abre em
{{facts.defaults.target}} e lembra o último que você escolheu.

### Que opções do curl ele traduz? {#faq.options}

As que formam a requisição ([manual do curl](https://curl.se/docs/manpage.html)): o método (`-X`, `-G`, `-I`),
cabeçalhos (`-H`, `-A`, `-e`, `-b`, `--oauth2-bearer`), o corpo (`-d`, `--data-raw`, `--data-binary`,
`--data-urlencode`, `--json`, `-F`, `--form-string`, `-T`), credenciais (`-u`), `-k`, `-m`, `--compressed` e `-L`.
`-u usuário:senha` é enviado como credenciais Basic em um cabeçalho `Authorization`
([RFC 7617, seção 2](https://www.rfc-editor.org/rfc/rfc7617.html#section-2)), cada cliente do seu jeito. Opções que mudam
só o que o próprio curl imprime, como `-s`, `-v`, `-i` ou `-o`, são descartadas sem aviso. Qualquer outra opção que o curl
conhece, como um proxy ou um certificado de cliente, é nomeada abaixo do código como não traduzida, e uma opção que o curl
não conhece é nomeada como desconhecida.

### Por que o código envia POST quando o comando não tem -X? {#faq.method}

Porque o curl faz isso. `-d` e seus parentes enviam os dados com POST e o tipo `application/x-www-form-urlencoded`
([manual do curl, -d](https://curl.se/docs/manpage.html#-d)); vários `-d` são unidos com `&`. `--json` acrescenta os
cabeçalhos `Content-Type` e `Accept` para `application/json` ([--json](https://curl.se/docs/manpage.html#--json)). `-F`
envia `multipart/form-data` ([-F](https://curl.se/docs/manpage.html#-F)); o cliente escreve esse tipo por conta própria,
com o seu boundary, então um `Content-Type` do comando fica de fora: {{ui:warnings.contentTypeLeftOut}} `-G` põe os dados
no endereço e envia GET ([-G](https://curl.se/docs/manpage.html#-G)), `-I` envia HEAD e `-T` envia PUT. Um cabeçalho ou um
método que você dá no comando vence, como no curl. Um endereço sem esquema recebe `http://`.

### Posso colar “Copy as cURL” das ferramentas do desenvolvedor do navegador? {#faq.copy}

Sim, nas duas formas. A forma bash, com aspas simples, strings `$'…'` e linhas continuadas com barra invertida, e a forma
para o `cmd` do Windows, com `^"` em volta de cada valor e `^` no fim da linha, dão a mesma requisição. Um prompt `$ ` na
frente e `curl.exe` também são aceitos. Um comando assim costuma levar os cookies do navegador: com
{{logic:JavaScript (fetch)}} o código mantém o cabeçalho `Cookie`, e a lista abaixo do código diz que um navegador não
deixa o fetch defini-lo
([cabeçalhos de requisição proibidos](https://developer.mozilla.org/en-US/docs/Glossary/Forbidden_request_header));
o Node.js deixa.

### O que acontece com variáveis do shell como $TOKEN? {#faq.variables}

Elas não são expandidas, porque nada é executado: {{ui:warnings.shellVariables}} O mesmo vale para `$(…)` e para `%NAME%`
em um comando para o `cmd` do Windows.

### Ele lê os arquivos citados com @? {#faq.files}

Não, a ferramenta nunca lê os seus arquivos. Quando o corpo inteiro é um arquivo (`-d @data.json`, `--json @body.json`),
um campo de formulário é um arquivo (`-F photo=@photo.png`) ou `-T` envia um, o código lê esse arquivo quando você o
executa. Com {{logic:JavaScript (fetch)}} ele diz {{logic:The code reads files with node:fs: run it in Node.}} Um arquivo
que o código não consegue ler, como a entrada padrão (`@-`), um arquivo entre outras partes de `-d` ou um arquivo de
cookies de `-b`, fica de fora e é nomeado abaixo do código.

### Por que falta algo do meu comando no código? {#faq.missing}

Nem todo cliente faz tudo o que o curl faz, e a ferramenta avisa em vez de descartar: toda opção, cabeçalho ou parte do
corpo que ela não conseguiu escrever é nomeada em uma lista abaixo do código. Por exemplo, `-k` desliga a verificação de
certificados em Python, Go e Rust, mas no fetch do navegador a lista diz
{{logic:-k: fetch cannot skip certificate checks; left out.}} Com {{logic:wget}} e um formulário:
{{logic:wget cannot send a multipart form (-F); the form is left out.}}

### O que significam as mensagens de erro? {#faq.errors}

A linha abaixo do comando nomeia a linha e a coluna do problema; clique nela para levar o cursor até lá.

- {{ui:errors.notCurl}}: a primeira palavra, depois de um prompt `$ ` se houver, não é `curl` nem `curl.exe`.
- {{ui:errors.noUrl}}: não há endereço para onde enviar a requisição.
- {{ui:errors.unterminatedSingle}}, {{ui:errors.unterminatedDouble}} ou {{ui:errors.unterminatedAnsi}}: uma aspa é aberta e
  nunca fechada, muitas vezes porque o comando foi cortado ao ser copiado.
- Uma opção no fim do comando que precisa de um valor, como `-H` sem nada depois.

### Que tamanho de comando ele aceita? {#faq.limits}

Até {{facts.limits.MAX_INPUT}} caracteres; acima disso a ferramenta diz {{ui:status.tooLarge max=MAX_INPUT}} Até
{{facts.limits.LIVE_INPUT}} caracteres o código acompanha cada alteração. Um comando maior diz {{ui:status.large}} e é
convertido em um worker em segundo plano, então a página continua respondendo.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
