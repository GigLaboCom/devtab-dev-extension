---
title: Gerar hash MD5 e gerador SHA256
description: 'Gerar hash MD5, SHA-1, SHA-256, SHA-384 e SHA-512 de texto ou arquivo, com HMAC e a sua chave. Compare com o hash esperado. Nada é enviado.'
draft: true
keywords: [gerar hash md5, gerador sha256, gerador de hash, hash sha256, hash md5, hash sha1, sha512, gerador de hmac, checksum, hash de arquivo]
params:
  keyphrases: [gerador de hash, hash sha256]
---

# Gerar hash MD5 e gerador SHA256, com HMAC

{{facts.summary}}

{{media.demo}}

A ferramenta Hash calcula cinco hashes de uma vez: MD5, SHA-1, SHA-256, SHA-384 e SHA-512. Ela aplica o hash a texto, a
bytes escritos em hex ou Base64 ou a um arquivo de qualquer tamanho. Com {{ui:options.hmac}} ligado, ela calcula o HMAC
de cada um com a sua chave.

Funciona na aba do navegador, offline. Nem a entrada nem a chave são enviadas a lugar nenhum.

## Como funciona {#how}

Escolha o que {{ui:options.input}} é: {{ui:options.modeText}}, Hex, Base64 ou {{ui:options.modeFile}}. O texto recebe o
hash em UTF-8, exatamente como está no campo: espaços e quebras de linha também são bytes. A ferramenta avisa quando o
texto termina com uma quebra de linha ou começa ou termina com um espaço. Um texto de até {{facts.limits.LIVE_BYTES}}
bytes recebe o hash a cada alteração; uma entrada maior espera uma pausa na digitação. Texto, hex e Base64 aceitam até
{{facts.limits.MAX_INPUT_BYTES}} bytes.

Um arquivo é lido em partes, em segundo plano, com a porcentagem, a velocidade e o tempo restante. Seu tamanho não tem
limite, e seu conteúdo nunca vai para o histórico.

Cole um hash esperado em {{ui:panes.compare}}: hex em maiúsculas ou minúsculas ou Base64, também com o nome do arquivo
depois, como os arquivos de checksum o escrevem. A linha que coincide recebe a marca {{ui:compare.match}}.

MD5 e SHA-1 não resistem a colisões: use-os apenas para comparar com checksums já existentes.

## Passo a passo {#steps}

### Calcular o hash de um texto e conferir {#tour.main}

1. Digite um texto: os cinco hashes aparecem na hora. {#step.main.text}
2. Uma quebra de linha no fim faz parte dos bytes, e a ferramenta avisa. {#step.main.newline}
3. Cole o hash esperado em {{ui:panes.compare}}: a linha que coincide é marcada. {#step.main.compare}
4. Copie o hash de que você precisa. {#step.main.copy}

### HMAC com chave {#tour.hmac}

{{media.shot.hmac}}

1. Digite a mensagem. {#step.hmac.text}
2. Ligue {{ui:options.hmac}}: os hashes esperam uma chave. {#step.hmac.on}
3. Digite a chave: cada linha mostra seu HMAC. {#step.hmac.key}

## Configurações {#settings}

{{facts.settings}}

- Como a entrada é lida: como texto UTF-8, como bytes escritos em hex ou Base64, ou como arquivo. {#setting.inputFormat}
- Como os hashes são escritos: hex em minúsculas ou maiúsculas, ou Base64. Mudar isso não calcula o hash de novo.
  {#setting.output}
- Calcula o HMAC de cada algoritmo com a chave em vez do hash simples. As configurações salvas nunca incluem a chave;
  só o histórico a guarda, criptografada, quando há uma senha mestra. {#setting.hmac}
- Como a chave do HMAC é lida: como texto UTF-8, hex ou Base64. {#setting.keyFormat}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## Perguntas e respostas {#faq}

### Dá para descriptografar ou reverter um hash? {#faq.reverse}

Não. Um hash não é criptografia: não há chave nem o que descriptografar, e esta ferramenta apenas calcula hashes. Os
algoritmos SHA-2 são chamados de seguros porque é inviável computacionalmente achar uma mensagem que dê um digest
conhecido ([RFC 6234, seção 1](https://www.rfc-editor.org/rfc/rfc6234.html#section-1)). Já o hash de uma senha curta ou
comum pode ser descoberto aplicando o hash a palpites até um coincidir; por isso uma senha precisa de um hash de senha
lento: {{tool:password-hash}} gera hashes bcrypt, Argon2, scrypt e PBKDF2.

### {{logic:MD5}} e {{logic:SHA-1}} ainda são seguros? {#faq.weak}

Para checksums, sim; para segurança, não. A ferramenta diz {{ui:notes.weak}} Os ataques publicados contra os dois
mostram que não devem ser usados onde se exige resistência a colisões, isto é, onde duas entradas com o mesmo hash
causariam dano, como em assinaturas ([RFC 6151, seção 2](https://www.rfc-editor.org/rfc/rfc6151.html#section-2),
[RFC 6194, seção 1](https://www.rfc-editor.org/rfc/rfc6194.html#section-1)). Um checksum que protege apenas contra erros
ainda é um uso aceitável do {{logic:MD5}} ([RFC 6151, seção 1](https://www.rfc-editor.org/rfc/rfc6151.html#section-1)).
Para qualquer coisa nova, use {{logic:SHA-256}} ou mais longo.

### Por que meu hash é diferente do de sha256sum ou de outra ferramenta? {#faq.different}

Porque os bytes são diferentes. A ferramenta aplica o hash ao texto exatamente como está no campo, em UTF-8, sem nada
acrescentado, cortado ou normalizado. O `echo` de um shell acrescenta uma quebra de linha, que também é um byte; a
ferramenta diz {{ui:messages.trailingNewline}} ou {{ui:messages.edgeSpace}} quando o texto tem um byte desses na borda.
Um texto que parece hex ou Base64 recebe o hash como caracteres: para calcular o hash dos bytes que ele representa,
ajuste {{ui:options.input}} para Hex ou Base64. Um hash em Base64 e o mesmo hash em hex são os mesmos bytes escritos de
duas formas.

### Como verifico o checksum de um arquivo baixado? {#faq.checksum}

Ajuste {{ui:options.input}} para {{ui:options.modeFile}} e escolha o arquivo; depois cole o hash publicado em
{{ui:panes.compare}}. Ele aceita hex em maiúsculas ou minúsculas, também com dois-pontos entre os bytes, Base64 e uma
linha de arquivo de checksum como o `sha256sum` (o hash e depois o nome do arquivo) ou o BSD (`SHA256 (file) = …`) a
escrevem. A linha cujo hash coincide recebe a marca {{ui:compare.match}}; caso contrário, a ferramenta diz
{{ui:compare.noMatch}} O arquivo é lido em partes, em segundo plano, com a porcentagem, a velocidade e o tempo
restante, e seu tamanho não tem limite.

### O que é {{ui:options.hmac}} e como ele difere de um hash? {#faq.hmac}

HMAC é um hash calculado com uma chave secreta ([RFC 2104](https://www.rfc-editor.org/rfc/rfc2104.html)): só quem tem a
chave consegue calculá-lo, então ele mostra que a mensagem vem de quem possui a chave e não foi alterada. Um hash simples
qualquer pessoa calcula. Com {{ui:options.hmac}} ligado, cada linha mostra o HMAC do seu algoritmo; enquanto você não
digitar uma {{ui:options.key}}, as linhas dizem {{ui:messages.enterKey}} {{ui:options.keyFormat}} diz como a chave é
lida: como texto UTF-8, hex ou Base64. Um JWT assinado com HS256 leva o HMAC do {{logic:SHA-256}}: {{tool:jwt}} confere
um com o seu segredo.

### Por que um hash {{logic:SHA-256}} tem 64 caracteres? {#faq.length}

Um digest {{logic:SHA-256}} tem 32 bytes, e o hex escreve cada byte com dois dígitos. Os digests têm 16 bytes no
{{logic:MD5}}, 20 no {{logic:SHA-1}}, 32 no {{logic:SHA-256}}, 48 no {{logic:SHA-384}} e 64 no {{logic:SHA-512}}: 32,
40, 64, 96 e 128 dígitos hex. {{ui:options.output}} os escreve como hex em minúsculas ou maiúsculas, ou como Base64 com
preenchimento ([RFC 4648, seção 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)), que é mais curto: 44
caracteres para o {{logic:SHA-256}}. Mudar isso não calcula o hash de novo.

### Qual é o hash de uma string vazia? {#faq.empty}

Sem nada no campo, a ferramenta diz {{ui:messages.empty}} e mostra os hashes de zero bytes: para o
{{logic:SHA-256}}, `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`, para o {{logic:MD5}},
`d41d8cd98f00b204e9800998ecf8427e` ([RFC 1321, apêndice A.5](https://www.rfc-editor.org/rfc/rfc1321.html#appendix-A.5)).
Se você vir um desses onde esperava o hash de outra coisa, a entrada estava vazia. Um arquivo vazio dá o mesmo.

### Qual o tamanho máximo de entrada para o hash? {#faq.limits}

Texto, hex e Base64 até {{facts.limits.MAX_INPUT_BYTES}} bytes; acima disso, a ferramenta diz
{{ui:messages.tooLarge}} Até {{facts.limits.LIVE_BYTES}} bytes recebem o hash a cada alteração, e uma entrada maior,
após uma pausa na digitação. Um arquivo não tem limite: é lido uma parte por vez, então um arquivo de vários gigabytes
não usa mais memória do que um pequeno, e {{ui:messages.cancel}} o interrompe.

### O que eu calculo é enviado para algum lugar? {#faq.sent}

Não. A ferramenta calcula os hashes na aba do navegador: {{logic:SHA-1}} e SHA-2 de um texto com o Web Crypto do
navegador, {{logic:MD5}} e todos os hashes de um arquivo com WebAssembly incluído na ferramenta. Seu código não faz
nenhuma requisição de rede, então ela funciona offline também. Com o Pro, o histórico guarda o que você calcula apenas
com uma senha mestra, criptografado, e nunca o conteúdo de um arquivo; sem senha mestra, ele não guarda nada. As opções
salvas nunca incluem a chave.

### Quais algoritmos e padrões ela usa? {#faq.standards}

{{logic:MD5}} ([RFC 1321](https://www.rfc-editor.org/rfc/rfc1321.html)), {{logic:SHA-1}}
([RFC 3174](https://www.rfc-editor.org/rfc/rfc3174.html)), {{logic:SHA-256}}, {{logic:SHA-384}} e {{logic:SHA-512}}
([RFC 6234](https://www.rfc-editor.org/rfc/rfc6234.html)), os cinco ao mesmo tempo, e seus HMAC
([RFC 2104](https://www.rfc-editor.org/rfc/rfc2104.html)). Eles são testados com os exemplos dessas RFCs e com os casos
de teste de HMAC da [RFC 2202](https://www.rfc-editor.org/rfc/rfc2202.html) e da
[RFC 4231](https://www.rfc-editor.org/rfc/rfc4231.html). SHA-224, SHA-3 e CRC32 não estão entre eles.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
