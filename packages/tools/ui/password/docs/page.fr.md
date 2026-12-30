---
title: Générateur de mot de passe sécurisé
description: 'Générateur de mot de passe sécurisé : mots de passe robustes ou phrases secrètes de mots aléatoires, avec leur force en bits. Créés dans l’onglet.'
keywords: [générateur de mot de passe sécurisé, générateur de mot de passe, générateur de phrase secrète, mot de passe aléatoire, mot de passe fort, diceware, entropie d’un mot de passe, password generator]
params:
  keyphrases: [générateur de mot de passe, générateur de phrase secrète]
---

# Générateur de mot de passe sécurisé et de phrases secrètes

{{facts.summary}}

{{media.demo}}

Le générateur de mots de passe crée des mots de passe à partir de caractères aléatoires, ou des phrases secrètes à
partir de mots aléatoires. Il montre leur force en bits d’entropie, et les copie d’une pression.

Les mots de passe sont créés dans l’onglet du navigateur avec le générateur aléatoire cryptographique du navigateur. Ils
ne sont jamais envoyés ailleurs, et l’outil fonctionne hors ligne.

## Comment ça marche {#how}

Un mot de passe est prêt dès l’ouverture de l’outil. Choisissez {{ui:options.length}} et les jeux de caractères : chaque
jeu choisi donne au moins un caractère de chaque mot de passe. Chaque changement d’un réglage crée aussitôt de nouveaux
mots de passe, le mot de passe montré correspond donc toujours aux réglages montrés. {{ui:result.generate}} en crée de
nouveaux avec les mêmes réglages.

Sous le mot de passe, une ligne donne sa force : l’entropie des réglages, en bits, et ce dont elle est comptée. C’est la
force des réglages, pas d’un mot de passe : quelqu’un qui les connaît doit encore essayer jusqu’à autant de
possibilités.

Le mode {{ui:mode.words}} crée une phrase secrète à partir de la EFF Large Wordlist de {{facts.limits.WORD_LIST_SIZE}}
mots, plus facile à retenir et à saisir.

## Pas à pas {#steps}

### Créer un mot de passe ou une phrase secrète {#tour.main}

1. Un mot de passe est prêt aussitôt, avec sa force. {#step.main.password}
2. {{ui:mode.words}} crée une phrase secrète de mots aléatoires. {#step.main.words}
3. {{ui:options.capitalize}} ajoute les majuscules. {#step.main.capitalize}
4. {{kit:copy.copy}} la copie. {#step.main.copy}

### Seulement les symboles qu’un site accepte {#tour.symbols}

1. Gardez seulement les symboles que le site accepte : la force est recomptée. {#step.symbols.allowed}
2. {{ui:options.avoidLookAlike}} les écarte. {#step.symbols.lookAlike}

### Plusieurs mots de passe à la fois {#tour.several}

1. {{ui:options.count}} en crée plusieurs à choisir. {#step.several.count}
2. {{ui:result.copyAll}} les copie, un par ligne. {#step.several.copyAll}

## Réglages {#settings}

{{facts.settings}}

- {{ui:mode.chars}} construit un mot de passe à partir des jeux de caractères. {{ui:mode.words}} construit une phrase
  secrète à partir de mots aléatoires. {#setting.mode}
- Combien de caractères a un mot de passe. {#setting.length}
- Utilise les lettres majuscules A à Z. {#setting.setsUpper}
- Utilise les lettres minuscules a à z. {#setting.setsLower}
- Utilise les chiffres 0 à 9. {#setting.setsDigits}
- Utilise les symboles listés dans {{ui:options.symbolsToUse}}. {#setting.setsSymbols}
- Les symboles où puiser : au départ les 32 caractères de ponctuation ASCII. Retirez ceux qu’un site n’accepte pas ;
  {{ui:options.resetSymbols}} les rétablit tous. {#setting.symbols}
- Écarte 0, O, 1, I, l et |, faciles à confondre quand un mot de passe est lu sur un écran. {#setting.avoidLookAlike}
- Combien de mots a une phrase secrète. {#setting.words}
- Ce qui sépare les mots d’une phrase secrète. {#setting.separator}
- Commence chaque mot d’une phrase secrète par une majuscule. Cela n’ajoute pas de force. {#setting.capitalize}
- Combien de mots de passe créer à la fois. Chacun a son propre bouton de copie, et {{ui:result.copyAll}} les copie tous.
  {#setting.count}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Utilisez-le comme extension Chrome {#extension}

DevTab.Dev est une extension pour Chrome, Edge et Firefox, et ce générateur de mots de passe est l’un de ses outils. Installée depuis le Chrome Web Store, Microsoft Edge Add-ons ou Firefox Add-ons, elle s’ouvre dans un onglet du navigateur sans ce site, fonctionne hors ligne et garde les mots de passe sur votre ordinateur.

## Questions et réponses {#faq}

### Peut-on créer un mot de passe ici sans risque ? {#faq.safe}

Le mot de passe est créé dans l’onglet du navigateur avec le générateur aléatoire cryptographique du navigateur
([`crypto.getRandomValues`](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues)), et le code de l’outil
ne fait aucune requête réseau : il fonctionne donc hors ligne. Chaque caractère ou mot est tiré par échantillonnage avec
rejet : chacun est également probable, sans biais vers le début d’un jeu. Avec Pro, l’historique ne garde les mots de
passe que chiffrés par un mot de passe principal, et jamais en clair.

### Que signifient les « bits d’entropie » ? {#faq.entropy}

Combien d’essais il faut à quelqu’un qui connaît vos réglages mais pas le mot de passe : jusqu’à 2 puissance ce nombre.
Chaque bit double les essais. L’outil compte chaque mot de passe que les réglages peuvent donner : le nombre est donc la
force des réglages, pas du seul mot de passe montré, et il est arrondi vers le bas pour ne jamais en dire plus qu’il n’y
en a.

### Comment la longueur et les jeux de caractères changent-ils la force ? {#faq.length}

Un mot de passe plus long et plus de jeux donnent plus de bits, et la ligne de force montre le résultat aussitôt. Un
caractère de plus multiplie les essais environ par la taille de tous les jeux choisis ensemble ; un jeu de plus rend
cette taille plus grande. {{ui:options.avoidLookAlike}} rend les jeux plus petits, et la ligne le compte aussi.

### Pourquoi chaque mot de passe a-t-il un chiffre et un symbole ? {#faq.sets}

Chaque jeu choisi donne au moins un caractère de chaque mot de passe. L’outil crée des mots de passe entiers et jette
ceux auxquels il manque un jeu : chaque mot de passe gardé est donc également probable. La ligne de force ne compte que
les mots de passe avec chaque jeu, ce qui explique qu’elle soit un peu plus basse que pour la même longueur sans la
règle.

### Un site n’accepte pas certains symboles. Que faire ? {#faq.symbols}

Retirez-les de {{ui:options.symbolsToUse}} : l’outil ne puise que dans les symboles qui restent là, et
{{ui:options.resetSymbols}} les rétablit tous. Seule la ponctuation ASCII peut y être utilisée. Si le site n’accepte
aucun symbole, désactivez {{ui:options.symbols}}.

### Mot de passe ou phrase secrète ? {#faq.passphrase}

{{ui:mode.words}} crée une phrase secrète de mots aléatoires tirés de la EFF Large Wordlist de
{{facts.limits.WORD_LIST_SIZE}} mots : chaque mot multiplie les essais par {{facts.limits.WORD_LIST_SIZE}}. Une phrase
secrète est plus facile à retenir et à saisir que des caractères aléatoires. Les mots sont tirés indépendamment, un mot
peut donc se répéter. Le séparateur et {{ui:options.capitalize}} ne sont pas aléatoires et n’ajoutent aucune force.

### Que signifient les messages ? {#faq.messages}

- {{ui:errors.sets}}
- {{ui:errors.symbolsEmpty}}
- {{ui:errors.symbolsLookAlike}}
- {{ui:errors.generation}} Un mot de passe court avec beaucoup de jeux a rarement un caractère de chaque jeu, et l’outil
  s’arrête après {{facts.limits.MAX_REJECTED}} essais de suite.
- {{ui:errors.random}}

### L’outil garde-t-il mes mots de passe ? {#faq.kept}

Seulement avec Pro, un mot de passe principal défini et l’historique déverrouillé, et alors seulement chiffrés. Sans mot
de passe principal, ou tant que l’historique est verrouillé, rien n’est gardé. Un mot de passe copié reste dans le
presse-papiers jusqu’à ce que vous copiiez autre chose.

### Existe-t-il un générateur de mots de passe en extension Chrome ? {#faq.extension}

Oui : DevTab.Dev. Ajoutez-la à Chrome depuis le Chrome Web Store, à Edge depuis Microsoft Edge Add-ons ou à Firefox depuis Firefox Add-ons, et le même générateur de mots de passe s’ouvre depuis le nouvel onglet, hors ligne, sans rien envoyer nulle part.

## Outils liés {#related}

{{facts.related}}

{{facts.checked}}
