---
title: Aperçu HTML sans scripts
description: 'Voyez l’aspect d’un HTML collé avec ses styles : un e-mail, un modèle, une réponse de serveur. Aucun script ne s’exécute et rien ne se charge depuis le réseau.'
draft: true
keywords: [aperçu html, visionneuse html, afficher du html, aperçu d’e-mail html, prévisualiser un e-mail html, voir du html, html preview]
params:
  keyphrases: [aperçu html, visionneuse html]
---

# Aperçu HTML sans scripts

{{facts.summary}}

{{media.demo}}

L’outil Aperçu HTML montre l’aspect d’un morceau de HTML avec ses styles : un fragment d’e-mail, un modèle, une partie
de page, la réponse d’un serveur. Il tourne dans l’onglet du navigateur : le HTML n’est jamais envoyé ailleurs, et rien
de ce qu’il nomme n’est chargé.

## Comment ça marche {#how}

Collez ou saisissez du HTML à gauche. L’aperçu à droite suit chaque modification. Il garde les styles propres au HTML —
un élément `<style>` et les attributs `style` — et laisse de côté tout ce qui s’exécuterait ou se chargerait :

- les scripts et les gestionnaires d’événements sont retirés ;
- une image est montrée comme un cadre avec son texte `alt` et la taille de ses `width` et `height` ;
- les feuilles de style externes, `@import` et `url(…)` en CSS ne sont pas chargés ;
- les cadres incorporés et les objets sont retirés, et les sources de médias ne sont pas chargées ;
- un lien ne s’ouvre que sur un clic, dans un nouvel onglet, et seulement pour les adresses `http`, `https` et
  `mailto`.

La ligne au-dessus de l’aperçu dit ce qui n’a pas été montré. L’aperçu est un cadre isolé (sandbox) sans scripts, avec une
politique qui ne laisse rien se charger ; même si quelque chose passait entre les mailles du contrôle, cela ne pourrait
pas s’exécuter.

{{ui:options.copy}} copie le HTML contrôlé comme un seul document : ce que l’aperçu montre, sans scripts ni
gestionnaires, avec les cadres d’image à la place des images.

Une entrée jusqu’à {{facts.limits.LIVE_INPUT}} caractères est dessinée à chaque modification ; une plus grande, un
instant après la fin de la saisie. L’outil accepte jusqu’à {{facts.limits.MAX_INPUT}} caractères.

## Pas à pas {#steps}

### Regarder un e-mail {#tour.main}

1. Collez du HTML : l’aperçu garde ses styles, la ligne au-dessus dit ce qui manque. {#step.main.paste}
2. Une {{ui:options.width}} plus étroite montre la mise en page sur un téléphone. {#step.main.width}
3. {{ui:options.copy}} copie le HTML contrôlé, sans le script et avec un cadre pour l’image.
   {#step.main.copy}

## Réglages {#settings}

{{facts.settings}}

- La largeur de l’aperçu. {{ui:options.fit}} prend la largeur de la colonne ; une largeur fixe plus grande que la colonne
  défile sur le côté. {#setting.width}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Depuis le nouvel onglet {#new-tab}

{{facts.newTab}}

## Questions et réponses {#faq}

### Peut-on coller du HTML ici sans risque ? {#faq.safe}

Oui : l’outil est fait pour montrer du HTML auquel vous ne faites pas confiance. Trois couches le séparent de votre
navigateur. D’abord l’outil contrôle le HTML et retire les scripts, les gestionnaires d’événements, les cadres et les
objets, et tout attribut qui chargerait ou enverrait quelque chose. Ensuite l’aperçu est une
[iframe avec sandbox](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe#sandbox) qui n’autorise
que `allow-same-origin`, pour que la page puisse y mettre le HTML contrôlé, et `allow-popups` avec
`allow-popups-to-escape-sandbox`, pour qu’un lien s’ouvre dans un onglet normal. Sans `allow-scripts`, rien dans le
cadre ne s’exécute ; sans `allow-forms`, aucun formulaire n’est envoyé. Enfin, le cadre a sa propre
[politique de sécurité du contenu](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy),
`default-src 'none'` : aucun script, feuille de style, image, police, média, cadre ni connexion ne peut se charger. Même
si quelque chose passait entre les mailles du contrôle, cela ne pourrait ni s’exécuter ni se charger. Le HTML n’est
jamais envoyé ailleurs, et l’outil fonctionne hors ligne. Avec Pro, l’historique garde en clair le HTML que vous avez
saisi ou collé : un mot de passe principal ne le chiffre pas.

### L’aperçu charge-t-il des images, des polices ou autre chose depuis le réseau ? {#faq.load}

Non. Une image, même écrite comme une adresse `data:`, est montrée comme un cadre en pointillés avec son texte `alt` et
la taille de ses `width` et `height` ; survolez le cadre pour voir l’adresse qui n’a pas été chargée. Les feuilles de
style externes, `@import`, `url(…)` en CSS, les sources de `@font-face`, les sources des vidéos et des sons, les cadres
et les objets sont laissés de côté ; une police installée sur votre ordinateur est quand même utilisée par son nom. Un
lien ne charge rien avant votre clic. La ligne au-dessus de l’aperçu compte ce qui n’a pas été montré, et la ligne
dessous dit : {{ui:hint}}

### Pourquoi mon JavaScript ne s’exécute-t-il pas ? {#faq.scripts}

L’outil montre le HTML sans l’exécuter : les éléments `<script>` et les gestionnaires d’événements `on…` sont retirés et
comptés dans la ligne au-dessus de l’aperçu, et un lien `javascript:` ne s’ouvre pas. Les boutons et les champs restent,
et vous pouvez saisir dans un champ, mais un formulaire n’est jamais envoyé : son `action` est retirée, et un appui qui
l’enverrait est retenu.

### Pourquoi mes styles ne sont-ils pas appliqués ? {#faq.css}

Les éléments `<style>` et les attributs `style` sont gardés et appliqués. Une feuille de style liée avec
`<link rel="stylesheet">` ou `@import` n’est pas chargée, ses règles manquent donc ; du CSS collé dans un élément
`<style>` fonctionne. Une déclaration ou une règle qui contient `url(…)`, `image-set()` ou une autre façon de charger
est coupée en entier, et le reste est gardé tel qu’écrit. Le CSS est lu comme un navigateur le lit, selon
[CSS Syntax Level 3](https://www.w3.org/TR/css-syntax-3/), de sorte qu’une adresse cachée derrière un échappement est
trouvée aussi. L’aperçu est une page claire quel que soit le thème de DevTab.Dev, comme un navigateur montre du HTML
sans styles.

### Quels liens s’ouvrent-ils ? {#faq.links}

Les liens vers des adresses `http`, `https` et `mailto` s’ouvrent sur un clic, dans un nouvel onglet, sans opener et sans
referrer. Tout autre lien — une adresse relative, une ancre comme `#top`, une adresse `javascript:` — est montré comme
du texte qui ne s’ouvre pas ; survolez-le pour voir son adresse. Ces liens sont comptés dans la ligne au-dessus de
l’aperçu.

### Un e-mail aura-t-il le même aspect que dans un client de messagerie ? {#faq.clients}

L’aperçu, c’est votre navigateur qui dessine le HTML avec ses propres styles ; il n’imite aucun client de messagerie.
Une {{ui:options.width}} plus étroite montre la mise en page à la largeur d’un téléphone : les media queries du HTML
suivent la largeur de l’aperçu.

### Que copie {{ui:options.copy}} ? {#faq.copy}

Le HTML contrôlé comme un seul document : `<!doctype html>`, un élément `<style>` avec les feuilles de style, et le
corps avec ses attributs `style` — ce que l’aperçu montre, sans scripts ni gestionnaires, avec les cadres d’image à la
place des images. Un commentaire qui contient du balisage, comme un commentaire conditionnel pour Outlook, est laissé
de côté.

### Quelle taille de HTML peut-il prendre ? {#faq.limits}

Jusqu’à {{facts.limits.MAX_INPUT}} caractères ; au-delà l’outil dit {{ui:errors.tooLarge max=MAX_INPUT}} Jusqu’à
{{facts.limits.LIVE_INPUT}} caractères, l’aperçu suit chaque modification ; une entrée plus grande est dessinée
{{facts.limits.SETTLE_MS}} ms après la fin de la saisie. Éléments imbriqués plus profondément que
{{facts.limits.MAX_DEPTH}} niveaux : {{ui:errors.tooDeep max=MAX_DEPTH}}

## Outils liés {#related}

{{facts.related}}

{{facts.checked}}
