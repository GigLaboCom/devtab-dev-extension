---
title: Comparer deux textes, comparateur de texte
description: 'Comparateur de texte pour deux textes ou fichiers côte à côte, avec coloration syntaxique et édition en direct. Comparaison dans l’onglet ; rien n’est envoyé.'
draft: true
keywords: [comparateur de texte, comparer deux textes, diff de texte, comparateur de texte, comparer du texte, comparer du code, comparer deux fichiers, diff côte à côte, outil de diff, text diff]
params:
  keyphrases: [diff de texte, comparer du code, comparateur de texte]
---

# Comparateur de texte : comparer deux textes côte à côte

{{facts.summary}}

Text Diff est le chemin vers Comparer du code depuis les outils : ouvrez-le depuis la liste des outils, la recherche ou la
palette, et l’extension va droit à Comparer du code, la comparaison de deux textes. Il n’y a qu’une comparaison dans
DevTab.Dev, et c’est la même que celle que vous utilisez pour le code.

Comparer du code montre l’original à gauche et le texte modifié à droite. Les blocs modifiés sont colorés, les lignes
sont numérotées des deux côtés, et un compteur dit combien de blocs ont changé et combien de lignes ont été ajoutées et
supprimées. Les textes sont colorés dans le langage que vous choisissez ; le langage est pris d’après le nom du fichier
quand il y en a un.

## Comment ça marche {#how}

Déposez un ou deux fichiers sur la page, ouvrez-les, collez un texte de chaque côté, ou passez un côté en édition et
tapez. Avec deux fichiers déposés d’un coup, le premier est l’original. La comparaison suit chaque modification, et un
côté que vous avez modifié peut être enregistré dans un fichier.

La comparaison s’exécute dans l’onglet du navigateur, dans un module compilé depuis Rust, et fonctionne hors ligne : les
textes ne sont jamais envoyés ailleurs et ne sont pas stockés. Tant que vous n’apportez pas vos propres textes, un
exemple est montré.

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Questions et réponses {#faq}

### Pourquoi Text Diff ouvre-t-il Comparer du code ? {#faq.opens}

DevTab.Dev a une seule comparaison de deux textes, Comparer du code, et Text Diff est le chemin qui y mène depuis les
outils : la liste, la recherche et la palette le trouvent avec des mots comme diff, comparer et côte à côte. Text Diff
n’a pas de page à lui ; ouvert, il demande à l’extension d’aller à Comparer du code.

### Retour me ramènera-t-il là où j’étais ? {#faq.back}

Oui. Text Diff remplace sa propre adresse par celle de Comparer du code au lieu d’en ajouter une, si bien que Retour
ramène à la page où vous étiez avant de l’ouvrir.

### Peut-on coller ses textes sans risque ? {#faq.safe}

Text Diff lui-même ne les voit jamais : il ne prend aucun texte, ne transmet rien à Comparer du code, et son code ne
fait aucune requête réseau. Vous apportez les textes à Comparer du code. Ce que garde l’historique :
{{ui:history.records}}

### Puis-je l’ouvrir en collant un texte ou un diff dans le nouvel onglet ? {#faq.paste}

Non. Une comparaison prend deux textes, et le nouvel onglet ne voit que celui que vous collez : Text Diff ne se propose
donc pas pour un texte collé. Un diff unifié collé n’est pas reconnu non plus. Ouvrez Text Diff, ou Comparer du code, et
apportez-y les deux textes.

### Pourquoi dit-il qu’il n’est pas disponible ici ? {#faq.unavailable}

{{ui:messages.unavailable}} Vous voyez cette ligne quand la page qui montre l’outil ne peut pas ouvrir Comparer du code :
elle n’a pas de comparaison, ou l’accès a échoué. Dans l’extension, Text Diff ouvre aussitôt Comparer du code.

## Outils liés {#related}

{{facts.related}}

{{facts.checked}}
