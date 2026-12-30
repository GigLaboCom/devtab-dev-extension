---
title: Visualiseur Markdown et aperçu
description: 'Visualiseur Markdown pour voir le rendu : titres, tableaux, code, listes de tâches. Rien n’est chargé ni exécuté, et le texte ne quitte pas votre ordinateur.'
keywords: [visualiseur markdown, aperçu markdown, visionneuse markdown, markdown vers html, aperçu readme, aperçu gfm, éditeur markdown, markdown preview, markdown to html]
params:
  keyphrases: [aperçu markdown, markdown vers html]
---

# Visualiseur Markdown : aperçu hors ligne et sûr

{{facts.summary}}

{{media.demo}}

L’outil Markdown Preview montre à quoi ressemble un README, la description d’une pull request ou une réponse avant que
vous l’envoyiez : titres, listes, tableaux, code, citations, liens et listes de tâches.

L’aperçu ne charge rien et n’exécute rien. Une image n’est pas téléchargée, un script n’est pas exécuté, et un lien ne
s’ouvre que lorsque vous cliquez dessus, dans un nouvel onglet. Le texte reste dans l’onglet du navigateur, et l’outil
fonctionne hors ligne.

## Comment ça marche {#how}

Tapez ou collez du Markdown à gauche. L’aperçu à droite suit chaque modification. Un texte de plus de
{{facts.limits.LIVE_INPUT}} caractères est dessiné un instant après que vous avez cessé de taper, dans un worker en
arrière-plan, la page reste donc réactive. L’outil accepte jusqu’à {{facts.limits.MAX_INPUT}} caractères.

À la place d’une image, l’aperçu dessine un cadre avec le texte de l’image ; survolez-le pour voir l’adresse qui n’a pas
été chargée. Un lien vers un autre fichier d’un dépôt, comme `./CONTRIBUTING.md`, est affiché mais ne s’ouvre pas. Le HTML
écrit dans le Markdown est affiché comme du texte, pas exécuté.

{{ui:panes.copyHtml}} copie le HTML de l’aperçu tel qu’il est dessiné, à coller dans un e-mail ou un CMS.

## Pas à pas {#steps}

### Prévisualiser un README et copier son HTML {#tour.main}

1. Collez du Markdown : l’aperçu le dessine aussitôt. {#step.main.paste}
2. L’image n’est pas chargée : un cadre affiche son texte à la place. {#step.main.image}
3. {{ui:panes.copyHtml}} copie le HTML de l’aperçu. {#step.main.copy}

### Du HTML dans le Markdown {#tour.raw}

{{media.shot.raw-html}}

1. Les balises HTML du Markdown sont affichées comme du texte, pas exécutées. {#step.raw.paste}
2. Le HTML copié les contient aussi comme du texte. {#step.raw.copy}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Utilisez-le comme extension Chrome {#extension}

DevTab.Dev est une extension pour Chrome, Edge et Firefox, et cet aperçu Markdown est l’un de ses outils. Installée depuis le Chrome Web Store, Microsoft Edge Add-ons ou Firefox Add-ons, elle s’ouvre dans un onglet du navigateur sans ce site, fonctionne hors ligne et garde le Markdown sur votre ordinateur.

## Questions et réponses {#faq}

### Quel Markdown suit-il ? {#faq.flavour}

[CommonMark 0.31.2](https://spec.commonmark.org/0.31.2/), avec les tableaux, le barré à deux tildes (`~~texte~~`) et les
listes de tâches de [GitHub Flavored Markdown](https://github.github.com/gfm/). Une adresse avec `https://` ou `http://`
et une adresse e-mail deviennent des liens ; `www.example.com` sans schéma reste du texte. Les tests de l’outil exécutent
chaque exemple de la spécification CommonMark : ils s’affichent comme la spécification le dit, sauf quand l’outil affiche
le HTML comme du texte, dessine une image comme un cadre ou fait un lien d’une adresse. Les notes de bas de page, les
formules mathématiques, les diagrammes, les identifiants de titres et les couleurs dans le code ne sont pas pris en
charge : une marque de note comme `[^1]` s’affiche comme un lien qui ne s’ouvre pas, et un bloc délimité ne conserve son
langage que comme classe.

### Pourquoi un simple saut de ligne est-il ignoré ? {#faq.breaks}

Dans un paragraphe, un simple saut de ligne est un saut doux et s’affiche comme une espace
([CommonMark, soft line breaks](https://spec.commonmark.org/0.31.2/#soft-line-breaks)). Pour couper la ligne,
terminez-la par deux espaces ou une barre oblique inverse
([hard line breaks](https://spec.commonmark.org/0.31.2/#hard-line-breaks)) ; une ligne vide commence un nouveau
paragraphe. `<br>` est du HTML, et l’aperçu l’affiche comme du texte.

### Pourquoi mon tableau ne s’affiche-t-il pas comme un tableau ? {#faq.tables}

Un tableau demande une ligne d’en-tête et, juste en dessous, une ligne de séparation comme `|---|---|` avec autant de
cellules que l’en-tête
([GitHub Flavored Markdown, tables](https://github.github.com/gfm/#tables-extension-)). Sans la ligne de séparation, ou
avec un autre nombre de cellules, les lignes restent un paragraphe. Les barres verticales aux extrémités d’une ligne
peuvent être omises, les deux-points dans la ligne de séparation alignent une colonne, et ici un tableau peut suivre une
ligne de texte sans ligne vide entre les deux. Une barre verticale dans une cellule s’écrit `\|`, y compris dans du code.
Une cellule ne peut pas contenir de saut de ligne : `<br>` s’affiche comme du texte.

### Pourquoi mon titre ou ma liste ne s’affiche-t-il pas ? {#faq.blocks}

- `#Titre` est du texte : un titre demande une espace après le `#`
  ([CommonMark, ATX headings](https://spec.commonmark.org/0.31.2/#atx-headings)).
- Une liste numérotée qui commence juste après une ligne de texte doit commencer par `1.` ; `2.` à cet endroit fait
  partie du paragraphe ([CommonMark, lists](https://spec.commonmark.org/0.31.2/#lists)).
- Un élément imbriqué est indenté autant que le texte de l’élément au-dessus, deux espaces sous `- ` ; avec une seule
  espace, c’est l’élément suivant de la même liste
  ([CommonMark, list items](https://spec.commonmark.org/0.31.2/#list-items)).

### Pourquoi les images ne s’affichent-elles pas ? {#faq.images}

L’aperçu ne charge rien : ouvrir un texte ne contacte donc jamais un serveur. À la place d’une image, il dessine un
cadre avec le texte alternatif de l’image ; survolez le cadre pour voir l’adresse qui n’a pas été chargée. La taille
d’une image ne peut pas non plus être définie : la balise `<img>` qui la définirait est du HTML, affiché comme du texte.

### Pourquoi mon HTML s’affiche-t-il comme du texte ? {#faq.html}

Le HTML écrit dans le Markdown n’est jamais exécuté : un texte collé ne peut donc ni exécuter un script ni rien charger.
Une balise, un commentaire `<!-- … -->`, `<details>` ou `<br>` s’affiche comme le texte que vous avez écrit. CommonMark
autorise ce HTML ([HTML blocks](https://spec.commonmark.org/0.31.2/#html-blocks)) ; cet aperçu le désactive
volontairement.

### Pourquoi un lien ne s’ouvre-t-il pas ? {#faq.links}

Seuls les liens `https:`, `http:` et `mailto:` s’ouvrent, dans un nouvel onglet, quand vous cliquez dessus. Un lien vers
un autre fichier d’un dépôt, comme `./CONTRIBUTING.md`, et un lien vers un titre, comme `#install`, sont affichés mais
ne s’ouvrent pas ; survolez-les pour voir l’adresse. Un lien `javascript:` ou `data:` reste le texte que vous avez
écrit.

### Que copie {{ui:panes.copyHtml}} ? {#faq.copy}

Le HTML de l’aperçu tel qu’il est dessiné : uniquement les éléments et attributs que l’aperçu conserve, des liens avec
`target="_blank"` et `rel="noopener noreferrer"`, des images sous forme de cadres, et l’alignement des colonnes en
classes plutôt qu’en styles. Il est prêt à coller dans un e-mail ou un CMS.

### Quelle taille de texte peut-il traiter ? {#faq.limits}

Jusqu’à {{facts.limits.MAX_INPUT}} caractères ; pour un texte plus grand : {{ui:errors.tooLarge max=MAX_INPUT}} Jusqu’à
{{facts.limits.LIVE_INPUT}} caractères, l’aperçu suit chaque modification ; un texte plus long est dessiné
{{facts.limits.SETTLE_MS}} ms après que vous avez cessé de taper, dans un worker en arrière-plan.

### Mon texte est-il envoyé quelque part ? {#faq.sent}

Non. L’aperçu est dessiné dans l’onglet du navigateur, le code de l’outil ne fait aucune requête réseau, il ne charge
aucune image, n’exécute aucun script et fonctionne hors ligne. Avec Pro, l’historique conserve le Markdown dans ce
navigateur, en clair : un mot de passe principal ne le chiffre pas.

### Existe-t-il un aperçu Markdown en extension Chrome ? {#faq.extension}

Oui : DevTab.Dev. Ajoutez-la à Chrome depuis le Chrome Web Store, à Edge depuis Microsoft Edge Add-ons ou à Firefox depuis Firefox Add-ons, et le même aperçu Markdown s’ouvre depuis le nouvel onglet, hors ligne, sans rien envoyer nulle part.

## Outils associés {#related}

{{facts.related}}

{{facts.checked}}
