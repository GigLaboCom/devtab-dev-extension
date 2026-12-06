---
title: Gerador e verificador de hash de senha
description: 'Gere e verifique hashes de senha bcrypt, Argon2, scrypt e PBKDF2, com os custos recomendados, e leia o que um hash diz. Nada sai da guia.'
draft: true
keywords: [gerador de bcrypt, gerador de hash argon2, verificar bcrypt, hash de senha, gerador de htpasswd, scrypt, pbkdf2]
params:
  keyphrases: [gerador de bcrypt, gerador de hash argon2, verificador de hash de senha]
---

# Gerador e verificador de hash de senha

{{facts.summary}}

{{media.demo}}

A ferramenta Password Hash cria as strings de hash que os programas guardam no lugar das senhas: bcrypt, Argon2, scrypt e
PBKDF2, nos formatos de strings PHC, Django, passlib e htpasswd. Também confere uma senha com um hash e diz com qual
algoritmo, quais parâmetros e qual salt o hash foi feito.

Funciona na guia do navegador, offline. A senha nunca é enviada a lugar nenhum e nunca é guardada.

## Como funciona {#how}

No modo {{ui:mode.hash}}, digite a senha, escolha o {{ui:fields.algorithm}} e pressione {{ui:buttons.hash}}. O custo começa
na recomendação de hoje para o algoritmo, que a linha abaixo dos campos nomeia; um custo menor recebe um aviso, e
{{ui:buttons.useRecommended}} traz a recomendação de volta. O salt é aleatório, a não ser que você dê o seu. O hash é
calculado em um worker em segundo plano, então a página continua respondendo; um hash lento pode ser interrompido com
{{ui:buttons.cancel}}.

No modo {{ui:mode.verify}}, cole um hash e digite a senha. A ferramenta lê o hash na hora: o algoritmo, o formato, os
parâmetros e o salt, com um aviso quando o custo está abaixo do mínimo de hoje. {{ui:buttons.verify}} diz se a senha dá esse
hash.

No Argon2, uma {{ui:fields.secretKey}} pode ser acrescentada. Ela não é escrita na string do hash, então a verificação
precisa da mesma chave de novo.

## Passo a passo {#steps}

### Calcular o hash de uma senha e depois conferi-la {#tour.main}

1. Digite uma senha. O custo é o recomendado. {#step.main.password}
2. {{ui:buttons.hash}} o cria com um salt aleatório. {#step.main.hash}
3. No modo {{ui:mode.verify}} a ferramenta lê o hash. {#step.main.verify}
4. {{ui:buttons.verify}} diz que a senha corresponde. {#step.main.check}

### Uma senha errada {#tour.wrong}

1. Escolha {{ui:mode.verify}}. {#step.wrong.mode}
2. Cole o hash: a ferramenta nomeia o algoritmo e os parâmetros dele. {#step.wrong.hash}
3. Digite uma senha. {#step.wrong.password}
4. {{ui:run.noMatch}} Uma chave secreta do Argon2 ausente dá o mesmo. {#step.wrong.check}

### Um custo além dos limites {#tour.cost}

{{media.shot.too-much-memory}}

1. Uma memória acima do limite é recusada, e {{ui:buttons.hash}} espera. {#step.cost.memory}
2. {{ui:buttons.useRecommended}} traz de volta o custo recomendado. {#step.cost.recommended}

## Configurações {#settings}

{{facts.settings}}

- {{ui:mode.hash}} cria um hash; {{ui:mode.verify}} confere uma senha com um. {#setting.mode}
- O algoritmo de um novo hash. O Argon2id é o que se escolhe para sistemas novos; os outros estão aí para combinar com
  os existentes. {#setting.algorithm}
- A memória do Argon2, em KiB. {#setting.argon2Memory}
- O número de passagens do Argon2 pela memória. {#setting.argon2Iterations}
- O número de faixas do Argon2. {#setting.argon2Parallelism}
- O custo do bcrypt: cada passo acima dobra o trabalho. {#setting.bcryptCost}
- O custo do scrypt: N é 2 elevado a esta potência. {#setting.scryptLogN}
- O tamanho de bloco do scrypt. {#setting.scryptR}
- O paralelismo do scrypt. {#setting.scryptP}
- As iterações do PBKDF2-SHA256. {#setting.pbkdf2Sha256Iterations}
- As iterações do PBKDF2-SHA512. {#setting.pbkdf2Sha512Iterations}
- Como o hash é escrito: os formatos que o algoritmo escolhido oferece. {#setting.format}
- Como o seu próprio salt é escrito. {#setting.saltFormat}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## Da nova guia {#new-tab}

{{facts.newTab}}

## Perguntas e respostas {#faq}

### Dá para descriptografar um hash bcrypt ou Argon2? {#faq.decrypt}

Não. Um hash de senha não é criptografia: não existe chave que o transforme de volta na senha. A única forma de conferir uma
senha é calcular o hash dela de novo com o salt e os parâmetros escritos no hash e comparar os resultados, e é isso que
{{ui:mode.verify}} faz: {{ui:run.verdictMatch}} ou {{ui:run.verdictNoMatch}}

### Por que a mesma senha dá um hash diferente toda vez? {#faq.salt}

Todo hash novo recebe um salt aleatório novo, e o salt é escrito na string do hash, com o algoritmo e os parâmetros. Assim
dois hashes da mesma senha diferem, e cada um ainda é verificado: {{ui:mode.verify}} lê o salt e os parâmetros do hash. O
salt é aleatório, a não ser que você dê o seu.

### Que algoritmo devo escolher? {#faq.algorithm}

Para um sistema novo, o Argon2id, a variante principal do Argon2
([RFC 9106](https://www.rfc-editor.org/rfc/rfc9106.html#section-3.1)). {{ui:weaknesses.argon2i}}
{{ui:weaknesses.argon2d}} bcrypt, scrypt ([RFC 7914](https://www.rfc-editor.org/rfc/rfc7914.html)) e PBKDF2
([RFC 8018, seção 5.2](https://www.rfc-editor.org/rfc/rfc8018.html#section-5.2)) estão aí para combinar com sistemas que já
os usam. A linha abaixo dos campos dá os parâmetros recomendados de cada um, e a ferramenta avisa abaixo do mínimo:

- {{ui:recommendations.argon2id}}
- {{ui:recommendations.bcrypt}}
- {{ui:recommendations.scrypt}}
- {{ui:recommendations.pbkdf2-sha256}}

### Por que o bcrypt ignora o fim de uma senha longa? {#faq.bcrypt72}

O bcrypt lê só os primeiros 72 bytes de uma senha, contados em UTF-8, onde uma letra fora do ASCII ocupa de dois a quatro
deles ([RFC 3629](https://www.rfc-editor.org/rfc/rfc3629.html)). Uma senha mais longa dá o mesmo hash que os seus
primeiros 72 bytes, e a ferramenta avisa isso abaixo do campo. O bcrypt também para em um caractere NUL:
{{ui:errors.nulNote}} Argon2, scrypt e PBKDF2 leem a senha inteira.

### O que significam $2a$, $2b$ e $2y$? {#faq.prefix}

São versões do prefixo crypt modular do bcrypt. Para uma senha em UTF-8 elas dão o mesmo hash, então a ferramenta verifica
as três, e escreve um hash novo como `$2b$` ou `$2y$`, o que {{ui:fields.format}} escolhe; a linha do htpasswd usa `$2y$`.
{{ui:hashErrors.bcrypt2x}} Um hash bcrypt tem 60 caracteres.

### O que é a chave secreta (pepper)? {#faq.pepper}

Um segundo segredo que o Argon2 mistura no hash, o seu valor secreto K
([RFC 9106, seção 3.1](https://www.rfc-editor.org/rfc/rfc9106.html#section-3.1)), guardado separado dos hashes.
{{ui:errors.secretNote}} Quando um hash Argon2 não corresponde, a ferramenta acrescenta: {{ui:errors.secretUnknown}}

### O que significam as mensagens no modo {{ui:mode.verify}}? {#faq.messages}

- {{ui:hashErrors.unknown}}
- Um digest MD5, SHA-1 ou SHA-2 simples em hex, como os 64 dígitos do SHA-256: não é um hash de senha, e {{tool:hash}} o
  compara.
- Hashes MD5-crypt (`$1$`) e Apache MD5 (`$apr1$`) são nomeados como esquemas MD5 obsoletos e não são aceitos.
- {{ui:hashErrors.argon2V16}}
- {{ui:hashErrors.argon2KeyId}}
- Um hash que parece bcrypt, Argon2, scrypt ou PBKDF2 mas não pode ser lido: a mensagem nomeia o que está errado, como
  {{ui:problems.bcryptLength}} ou {{ui:problems.argon2Params}}.

### Por que calcular o hash demora tanto? {#faq.slow}

De propósito: um hash de senha é feito lento para que adivinhar senhas também seja lento
([RFC 8018, seção 4.2](https://www.rfc-editor.org/rfc/rfc8018.html#section-4.2)). O custo do bcrypt dobra o trabalho a cada
passo; o Argon2 e o scrypt também usam memória. O hash é calculado em um worker em segundo plano, então a página continua
respondendo, e {{ui:buttons.cancel}} o interrompe. Parâmetros que levariam tempo demais são recusados, e se o navegador não
consegue dar a memória: {{ui:run.noMemory}}

### Minha senha é enviada a algum lugar ou guardada? {#faq.sent}

Não. {{ui:kept.always}} O código da ferramenta não faz nenhuma requisição de rede, e ela funciona offline. Com o Pro, o
histórico guarda os hashes que você cria ou confere, somente criptografados, e nunca a senha nem a chave secreta.

### Que tamanho de senha, salt ou hash ele aceita? {#faq.limits}

Uma senha de até {{facts.limits.MAX_PASSWORD_BYTES}} bytes, um salt de até {{facts.limits.MAX_SALT_BYTES}} bytes, uma chave
secreta de até {{facts.limits.MAX_SECRET_BYTES}} bytes e um hash de até {{facts.limits.MAX_HASH_CHARS}} caracteres.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
