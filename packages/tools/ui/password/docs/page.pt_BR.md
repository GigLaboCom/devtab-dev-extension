---
title: Gerador de senhas e frases secretas
description: 'Gere senhas fortes com caracteres aleatórios, ou frases secretas com palavras aleatórias, e veja a força delas em bits. Feito na guia, nunca enviado.'
keywords: [gerador de senhas, gerador de frase secreta, senha aleatória, senha forte, diceware, entropia de senha]
params:
  keyphrases: [gerador de senhas, gerador de frase secreta]
---

# Gerador de senhas e frases secretas

{{facts.summary}}

{{media.demo}}

O Password Generator cria senhas com caracteres aleatórios, ou frases secretas com palavras aleatórias. Ele mostra a força
delas em bits de entropia e as copia com um toque.

As senhas são criadas na guia do navegador com o gerador aleatório criptográfico do navegador. Nunca são enviadas a lugar
nenhum, e a ferramenta funciona offline.

## Como funciona {#how}

Uma senha fica pronta assim que a ferramenta abre. Escolha {{ui:options.length}} e os conjuntos de caracteres: cada
conjunto escolhido dá pelo menos um caractere de toda senha. Cada mudança de configuração cria senhas novas na hora, então a
senha mostrada sempre corresponde às configurações mostradas. {{ui:result.generate}} cria novas com as mesmas
configurações.

Abaixo da senha, uma linha dá a sua força: a entropia das configurações, em bits, e de onde ela é contada. É a força das
configurações, e não de uma senha só: quem as conhece ainda precisa tentar até essa quantidade de palpites.

O modo {{ui:mode.words}} cria uma frase secreta a partir da EFF Large Wordlist de {{facts.limits.WORD_LIST_SIZE}} palavras,
mais fácil de lembrar e de digitar.

## Passo a passo {#steps}

### Criar uma senha ou uma frase secreta {#tour.main}

1. Uma senha fica pronta na hora, com a sua força. {#step.main.password}
2. {{ui:mode.words}} cria uma frase secreta de palavras aleatórias. {#step.main.words}
3. {{ui:options.capitalize}} põe as maiúsculas. {#step.main.capitalize}
4. {{kit:copy.copy}} copia a senha. {#step.main.copy}

### Só os símbolos que um site aceita {#tour.symbols}

1. Deixe só os símbolos que o site aceita: a força é calculada de novo. {#step.symbols.allowed}
2. {{ui:options.avoidLookAlike}} os deixa de fora. {#step.symbols.lookAlike}

### Várias senhas de uma vez {#tour.several}

1. {{ui:options.count}} cria várias senhas para escolher. {#step.several.count}
2. {{ui:result.copyAll}} as copia, uma por linha. {#step.several.copyAll}

## Configurações {#settings}

{{facts.settings}}

- {{ui:mode.chars}} monta uma senha a partir dos conjuntos de caracteres. {{ui:mode.words}} monta uma frase secreta com
  palavras aleatórias. {#setting.mode}
- Quantos caracteres uma senha tem. {#setting.length}
- Usa as letras maiúsculas de A a Z. {#setting.setsUpper}
- Usa as letras minúsculas de a a z. {#setting.setsLower}
- Usa os dígitos de 0 a 9. {#setting.setsDigits}
- Usa os símbolos listados em {{ui:options.symbolsToUse}}. {#setting.setsSymbols}
- Os símbolos de onde sortear: no início, todos os 32 caracteres de pontuação ASCII. Remova os que um site não aceita;
  {{ui:options.resetSymbols}} traz todos de volta. {#setting.symbols}
- Deixa de fora 0, O, 1, I, l e |, fáceis de confundir quando uma senha é lida em uma tela. {#setting.avoidLookAlike}
- Quantas palavras uma frase secreta tem. {#setting.words}
- O que fica entre as palavras de uma frase secreta. {#setting.separator}
- Começa cada palavra de uma frase secreta com uma letra maiúscula. Não acrescenta força. {#setting.capitalize}
- Quantas senhas criar de uma vez. Cada uma tem o seu botão de copiar, e {{ui:result.copyAll}} copia todas.
  {#setting.count}

## Limites {#limits}

{{facts.limits}}

## O que fica no seu computador {#privacy}

{{facts.history}}

## Use como extensão do Chrome {#extension}

O DevTab.Dev é uma extensão para Chrome, Edge e Firefox, e este gerador de senhas é uma de suas ferramentas. Instalada pela Chrome Web Store, pelo Microsoft Edge Add-ons ou pelo Firefox Add-ons, ela abre em uma guia do navegador sem este site, funciona offline e mantém as senhas no seu computador.

## Perguntas e respostas {#faq}

### É seguro criar uma senha aqui? {#faq.safe}

A senha é criada na guia do navegador com o gerador aleatório criptográfico do navegador
([`crypto.getRandomValues`](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues)), e o código da
ferramenta não faz nenhuma requisição de rede, então funciona offline. Cada caractere ou palavra é sorteado com amostragem
por rejeição: todos são igualmente prováveis, sem viés para o início de um conjunto. Com o Pro, o histórico guarda senhas
somente criptografadas com uma senha mestra, e nunca em texto aberto.

### O que significa “bits de entropia”? {#faq.entropy}

Quantos palpites precisa quem conhece as suas configurações mas não a senha: até 2 elevado a esse número. Cada bit dobra os
palpites. A ferramenta conta todas as senhas que as configurações podem dar, então o número é a força das configurações, e
não da senha mostrada, e é arredondado para baixo, para nunca dizer mais do que é.

### Como o tamanho e os conjuntos de caracteres mudam a força? {#faq.length}

Uma senha mais longa e mais conjuntos dão mais bits, e a linha de força mostra o resultado na hora. Um caractere a mais
multiplica os palpites mais ou menos pelo tamanho de todos os conjuntos escolhidos juntos; um conjunto a mais aumenta esse
tamanho. {{ui:options.avoidLookAlike}} diminui os conjuntos, e a linha conta isso também.

### Por que toda senha tem um dígito e um símbolo? {#faq.sets}

Cada conjunto escolhido dá pelo menos um caractere de toda senha. A ferramenta cria senhas inteiras e descarta as que
deixam um conjunto de fora, então toda senha mantida é igualmente provável. A linha de força conta só as senhas com todos os
conjuntos, e por isso é um pouco menor do que para o mesmo tamanho sem a regra.

### Um site não aceita alguns símbolos. O que posso fazer? {#faq.symbols}

Remova-os de {{ui:options.symbolsToUse}}: a ferramenta sorteia só os símbolos que restarem ali, e
{{ui:options.resetSymbols}} traz todos de volta. Só pontuação ASCII pode ser usada ali. Se o site não aceita nenhum
símbolo, desligue {{ui:options.symbols}}.

### Senha ou frase secreta? {#faq.passphrase}

{{ui:mode.words}} cria uma frase secreta de palavras aleatórias da EFF Large Wordlist de {{facts.limits.WORD_LIST_SIZE}}
palavras: cada palavra multiplica os palpites por {{facts.limits.WORD_LIST_SIZE}}. Uma frase secreta é mais fácil de lembrar
e de digitar do que caracteres aleatórios. As palavras são sorteadas de forma independente, então uma palavra pode se
repetir. O separador e {{ui:options.capitalize}} não são aleatórios e não acrescentam força.

### O que significam as mensagens? {#faq.messages}

- {{ui:errors.sets}}
- {{ui:errors.symbolsEmpty}}
- {{ui:errors.symbolsLookAlike}}
- {{ui:errors.generation}} Uma senha curta com muitos conjuntos raramente tem um caractere de cada conjunto, e a ferramenta
  para depois de {{facts.limits.MAX_REJECTED}} tentativas seguidas.
- {{ui:errors.random}}

### A ferramenta guarda as minhas senhas? {#faq.kept}

Só com o Pro, uma senha mestra definida e o histórico desbloqueado, e então somente criptografadas. Sem uma senha mestra, ou
com o histórico bloqueado, nada é guardado. Uma senha copiada fica na área de transferência até você copiar outra coisa.

### Existe um gerador de senhas como extensão do Chrome? {#faq.extension}

Sim: o DevTab.Dev. Adicione-o ao Chrome pela Chrome Web Store, ao Edge pelo Microsoft Edge Add-ons ou ao Firefox pelo Firefox Add-ons, e o mesmo gerador de senhas abre na nova guia, offline, sem enviar nada para lugar nenhum.

## Ferramentas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
