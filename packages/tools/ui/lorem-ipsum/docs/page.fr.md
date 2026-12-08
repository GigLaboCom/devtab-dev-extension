---
title: Générateur Lorem ipsum en ligne
description: 'Générateur Lorem ipsum de faux texte : un nombre de mots, de phrases ou de paragraphes, en texte brut ou en HTML. Dans l’onglet, hors ligne, rien n’est envoyé.'
draft: true
keywords: [générateur lorem ipsum, lorem ipsum, générateur lorem ipsum, faux texte, texte de remplissage, texte factice, lorem ipsum generator, placeholder text]
params:
  keyphrases: [générateur lorem ipsum, faux texte]
---

# Générateur Lorem ipsum : faux texte

{{facts.summary}}

{{media.demo}}

L’outil Lorem Ipsum crée un faux texte de la longueur dont vous avez besoin : pour une maquette, un modèle d’e-mail, un
test de page ou une ligne de base de données. Personne ne le prendra pour un vrai texte.

Les mots viennent du paragraphe classique du Lorem ipsum, assemblés au hasard. Le texte est créé dans l’onglet du
navigateur et fonctionne hors ligne.

## Comment ça marche {#how}

L’outil s’ouvre avec trois paragraphes déjà créés. Choisissez {{ui:units.words}}, {{ui:units.sentences}} ou
{{ui:units.paragraphs}} et saisissez la quantité dans {{ui:options.count}} : le texte suit aussitôt. La ligne sous le
résultat compte ses mots et ses caractères.

Un changement de réglage conserve les choix aléatoires faits jusque-là. Demandez quatre paragraphes au lieu de trois, et
les trois premiers restent tels quels. {{ui:options.generate}} crée un nouveau texte avec les mêmes réglages.
{{kit:copy.copy}} place tout le résultat dans le presse-papiers.

## Pas à pas {#steps}

### Des mots, l’ouverture classique et un texte aléatoire {#tour.main}

1. {{ui:units.words}} : trois mots, de l’ouverture classique. {#step.main.words}
2. Plus de mots : après l’ouverture, ils sont aléatoires. {#step.main.count}
3. Désactivez {{ui:options.startWithLorem}} : tout est aléatoire. {#step.main.opening}
4. {{kit:copy.copy}} récupère tout le texte. {#step.main.copy}

### Une quantité hors limites {#tour.count}

1. Plus de {{facts.limits.MAX_PARAGRAPHS}} paragraphes est refusé : le texte reste tel quel. {#step.count.tooMany}
2. De nouveau dans les limites : le premier paragraphe est le même. {#step.count.inRange}
3. {{ui:options.generate}} crée un nouveau texte avec les mêmes réglages. {#step.count.generate}

## Réglages {#settings}

{{facts.settings}}

- Ce que compte la quantité : des mots, des phrases ou des paragraphes. Une quantité supérieure à la limite de la nouvelle
  unité devient cette limite. {#setting.unit}
- Combien de mots, de phrases ou de paragraphes créer. {#setting.count}
- Commence le texte par `Lorem ipsum dolor sit amet, consectetur adipiscing elit.` Désactivé, chaque mot est aléatoire.
  {#setting.startWithLorem}
- {{ui:formats.plain}} place une ligne vide entre les paragraphes. HTML place chaque paragraphe dans une balise `<p>`.
  {#setting.format}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Questions et réponses {#faq}

### Que signifie Lorem ipsum ? {#faq.meaning}

Rien dans son ensemble. Le paragraphe classique est un passage déformé du « De finibus bonorum et malorum » de Cicéron
(sections 1.32–33, 45 av. J.-C.) : des mots latins, coupés et modifiés, qui ne forment plus de phrases. Il remplit une
maquette comme un vrai texte, et personne ne s’arrête pour le lire.

### Quels mots utilise-t-il ? {#faq.words}

Uniquement les mots du paragraphe classique qui commence par `Lorem ipsum dolor sit amet`, chacun compté une fois, en
minuscules. L’outil les choisit au hasard, tous également probables, et jamais deux fois le même mot de suite. Chaque
texte commence par les mots de la première phrase classique, `Lorem ipsum dolor sit amet, consectetur adipiscing elit.`,
sauf si {{ui:options.startWithLorem}} est désactivé.

### Quelle est la longueur de ses phrases et de ses paragraphes ? {#faq.length}

Une phrase compte de 5 à 14 mots, avec une virgule quelque part au milieu à partir de 9 mots. Un paragraphe compte de 3 à
6 phrases. Pour une longueur exacte, choisissez {{ui:units.words}} : la ligne sous le résultat compte les mots et les
caractères.

### Quelle quantité de texte peut-il créer ? {#faq.limits}

Jusqu’à {{facts.limits.MAX_WORDS}} mots, {{facts.limits.MAX_SENTENCES}} phrases ou {{facts.limits.MAX_PARAGRAPHS}}
paragraphes. Une quantité supérieure à la limite est refusée avec un message sous {{ui:options.count}} ; le passage à
une unité dont la limite est plus basse ramène la quantité à cette limite.

### Peut-il créer du HTML ? {#faq.html}

Oui. Avec {{ui:options.format}} sur HTML, chaque paragraphe est dans une balise `<p>`, un paragraphe par ligne.
{{ui:formats.plain}} place à la place une ligne vide entre les paragraphes. Les mots sont les mêmes dans les deux cas.

### Pourquoi le texte change-t-il quand je change un réglage, et quand ne change-t-il pas ? {#faq.random}

Un changement de réglage conserve les choix aléatoires faits jusque-là : demandez quatre paragraphes au lieu de trois, et
les trois premiers restent tels quels. {{ui:options.generate}} crée un nouveau texte avec les mêmes réglages. Les choix
viennent du générateur aléatoire cryptographique du navigateur. Avec Pro, l’historique conserve les réglages, pas le
texte : une entrée s’ouvre avec un nouveau texte.

## Outils associés {#related}

{{facts.related}}

{{facts.checked}}
