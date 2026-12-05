---
title: 'Inspecteur de chaînes : octets, invisibles'
description: 'Comptez caractères, points de code et octets UTF-8, trouvez caractères invisibles, contrôles de direction et sosies. Rien ne quitte votre ordinateur.'
draft: true
keywords: [compteur de caractères, longueur d’une chaîne, compteur d’octets utf-8, caractères invisibles, espace de largeur nulle, détecteur d’homoglyphes, inspecteur unicode, string length]
params:
  keyphrases: [longueur d’une chaîne, détecteur de caractères invisibles]
---

# Inspecteur de chaînes : caractères, octets, caractères invisibles

{{facts.summary}}

{{media.demo}}

L’inspecteur de chaînes dit quelle est la longueur d’un texte dans chaque sens qui compte pour un programmeur : les
caractères tels qu’un lecteur les voit, les points de code Unicode, les unités de code UTF-16, les octets UTF-8 et
UTF-16, les mots et les lignes. Il montre aussi ce que l’œil ne voit pas : espaces de largeur nulle, marques d’ordre des
octets, contrôles qui réordonnent le texte, et lettres d’autres écritures qui ressemblent à des latines.

Il tourne dans l’onglet du navigateur et fonctionne hors ligne : le texte n’est jamais envoyé ailleurs. Les comptes
suivent les données Unicode de ce navigateur, et l’outil dit de quelle version il s’agit.

## Comment ça marche {#how}

Collez ou saisissez une chaîne dans {{ui:panes.text}}. {{ui:panes.summary}} donne aussitôt les comptes, et dit si le
texte est déjà en forme de normalisation NFC ou NFD. Quand quelque chose dans le texte est suspect, une ligne sous le
résumé dit quoi : caractères invisibles, contrôles bidirectionnels, mots qui mêlent des écritures, caractères qui
ressemblent à de l’ASCII, substituts isolés, points de code d’usage privé ou non attribués.

{{ui:panes.visible}} montre le texte avec chaque caractère invisible remplacé par une petite marque avec son nom court,
comme ZWSP ou RLO. Aucun contrôle de direction n’atteint la page : un contrôle caché ne peut donc pas réordonner ce que
vous lisez. Dessous, {{ui:panes.characters}} a une ligne par point de code : son numéro, sa catégorie, son écriture, ses
octets UTF-8 et UTF-16 et une séquence d’échappement pour le code. Les noms sont donnés pour l’ASCII imprimable et pour
les caractères que l’outil marque.

{{ui:panes.copySummary}} et {{ui:panes.copyTable}} copient les comptes et le tableau, le tableau comme du texte séparé
par des tabulations.

Un texte jusqu’à {{facts.limits.LIVE_INPUT}} unités de code UTF-16 est inspecté à chaque modification ; un plus long un
instant après la dernière modification, dans un worker en arrière-plan, la page reste donc réactive. L’outil accepte
jusqu’à {{facts.limits.MAX_INPUT}} unités de code.

## Pas à pas {#steps}

### Compter une chaîne et trouver ce qui s’y cache {#tour.main}

1. Collez un texte : 10 caractères prennent 19 octets en UTF-8. {#step.main.counts}
2. Un caractère invisible reçoit un avertissement et une marque dans le texte. {#step.main.invisible}
3. Le tableau montre chaque point de code : son numéro, son écriture, ses octets. {#step.main.table}

### Contrôles de direction {#tour.bidi}

{{media.shot.bidi}}

1. Les contrôles qui réordonnent le texte, comme dans Trojan Source, sont nommés. {#step.bidi.controls}

### Caractères sosies {#tour.lookalikes}

1. Les guillemets et tirets typographiques qui ressemblent à de l’ASCII sont listés. {#step.lookalikes.quotes}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Depuis le nouvel onglet {#new-tab}

{{facts.newTab}}

## Questions et réponses {#faq}

### Pourquoi le nombre de caractères diffère-t-il de la longueur en JavaScript ? {#faq.length}

Ils comptent des choses différentes, et l’outil donne chacune. {{ui:summary.graphemes}} sont ce qu’un lecteur voit comme
un seul caractère ([UAX #29, grapheme clusters](https://www.unicode.org/reports/tr29/#Grapheme_Cluster_Boundaries)).
{{ui:summary.codePoints}} sont les caractères Unicode. {{ui:summary.utf16Units}} sont ce que donne
[`String.length`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/length) en
JavaScript. Un pouce levé 👍 fait 1 caractère, 1 point de code et 2 unités de code UTF-16. Avec une teinte de peau 👍🏽,
c’est toujours 1 caractère, mais 2 points de code et 4 unités de code. `é` écrit comme `e` suivi d’un accent combinant
fait 1 caractère et 2 points de code.

### Combien d’octets une chaîne prend-elle en UTF-8 ? {#faq.bytes}

{{ui:summary.utf8Bytes}} le donne. Un point de code prend de 1 à 4 octets en UTF-8 ([RFC 3629, section
3](https://www.rfc-editor.org/rfc/rfc3629.html#section-3)) : l’ASCII 1, le cyrillique 2, le chinois 3, et un point de code
au-dessus de U+FFFF, comme la plupart des emojis, 4. Ainsi `Привет мир`, 10 caractères, prend 19 octets.
{{ui:summary.utf16Bytes}} valent toujours le double des unités de code UTF-16. Un substitut isolé, moitié d’une paire
UTF-16, n’est pas de l’Unicode valide : l’outil le signale, et le compte en UTF-8 comme U+FFFD, 3 octets, comme
l’encodeur du navigateur l’écrit.

### Comment trouver une espace de largeur nulle ou d’autres caractères invisibles ? {#faq.invisible}

Collez le texte. Un avertissement liste les caractères invisibles par leurs noms courts et le nombre de fois que chacun
apparaît, et {{ui:panes.visible}} montre chacun à sa place comme une marque : ZWSP pour une espace de largeur nulle, BOM
pour U+FEFF, NBSP pour une espace insécable, TAB, CR, SHY pour un trait d’union conditionnel. Sont marqués les caractères
de contrôle, les espaces autres que l’espace simple, les caractères de format, les liants, les contrôles de direction,
les caractères de remplissage, les sélecteurs de variation et les caractères d’étiquette. L’espace simple et le saut de
ligne ne sont jamais marqués. Un liant ou un sélecteur de variation dans un emoji fait partie de l’emoji et n’est pas
marqué. L’outil ne change pas le texte, et il n’y a aucun bouton qui les retire : {{ui:panes.characters}} donne
l’{{ui:table.escape}} de chaque caractère, comme `​`, à chercher dans votre code.

### Qu’est-ce que le caractère BOM au début d’un texte ? {#faq.bom}

U+FEFF, la marque d’ordre des octets. Certains programmes l’écrivent au début d’un fichier UTF-8, comme un CSV, en
signature ([RFC 3629, section 6](https://www.rfc-editor.org/rfc/rfc3629.html#section-6)) ; un programme qui ne l’attend pas
la lit comme une partie de la première valeur. L’outil la marque BOM, la signale comme un caractère invisible, et la
compte comme 1 point de code et 3 octets UTF-8.

### Que sont les contrôles bidirectionnels, et pourquoi l’outil les signale-t-il ? {#faq.bidi}

Ce sont des caractères invisibles qui changent l’ordre dans lequel le texte est affiché, comme RLO, le forçage de droite
à gauche, et les isolats LRI, RLI, FSI et PDI
([UAX #9, section 2](https://www.unicode.org/reports/tr9/#Directional_Formatting_Characters)). Cachés dans un code
source, ils peuvent le faire lire autrement que ce qu’il fait, comme dans l’attaque Trojan Source. L’outil nomme chacun
de ceux qu’il trouve. Aucun n’atteint la page : {{ui:panes.visible}} montre une marque à sa place, un contrôle caché ne
peut donc pas réordonner ce que vous lisez.

### Peut-il détecter les caractères sosies ? {#faq.lookalikes}

Oui, de deux sortes. Les caractères qui ressemblent à de l’ASCII sont listés avec le caractère auquel ils ressemblent :
guillemets et tirets typographiques et signe moins, et formes pleine chasse comme `Ａ`. Un mot qui mêle des lettres
latines, cyrilliques, grecques ou arméniennes, comme `pаypal` avec un `а` cyrillique, est cité avec les écritures qu’il
mêle. Un mot entièrement en cyrillique ou en grec est du texte ordinaire et ne reçoit aucun avertissement. Dans
{{ui:panes.characters}}, la colonne {{ui:table.script}} montre à quelle écriture appartient chaque lettre.

### Que signifient NFC et NFD ? {#faq.normalization}

Ce sont les formes de normalisation Unicode ([UAX #15](https://www.unicode.org/reports/tr15/#Norm_Forms)). `é` peut être
un seul point de code, U+00E9 (NFC), ou `e` suivi de U+0301 (NFD) : les deux ont le même aspect, mais se comparent comme
des chaînes différentes. La ligne {{ui:summary.normalization}} dit si le texte est déjà en NFC, NFD,
{{ui:summary.nfcAndNfd}}, ou {{ui:summary.neither}}. Une ligne sous le résumé dit ce que NFC, NFD, NFKC et NFKD
changeraient, en points de code et en octets UTF-8. NFKC et NFKD remplacent aussi les caractères de compatibilité, comme
un `Ａ` pleine chasse par `A`. Une suite de plus de {{facts.limits.MAX_MARK_RUN}} marques combinantes est
{{ui:summary.notChecked}} : la normaliser bloquerait l’outil pendant des secondes.

### Quelle longueur de texte peut-il prendre ? {#faq.limits}

Jusqu’à {{facts.limits.MAX_INPUT}} unités de code UTF-16 ; au-delà l’outil dit {{ui:panes.tooLarge max=MAX_INPUT}}
Jusqu’à {{facts.limits.LIVE_INPUT}} unités de code sont inspectées à chaque modification. Un texte plus long est inspecté
un instant après la dernière modification, dans un worker en arrière-plan, et {{ui:panes.counting}} s’affiche entre-temps.
Les comptes et les avertissements couvrent tout le texte ; {{ui:panes.visible}} montre les {{facts.limits.MAX_VISIBLE}}
premiers points de code et {{ui:panes.characters}} les {{facts.limits.MAX_ROWS}} premiers.

### Le texte que je colle est-il envoyé quelque part ? {#faq.sent}

Non. L’outil compte dans l’onglet du navigateur, son code ne fait aucune requête réseau, et la table des noms de
caractères fait partie de l’outil : il fonctionne donc hors ligne. Avec Pro, l’historique garde dans ce navigateur le
texte que vous avez inspecté, en clair : un mot de passe principal ne le chiffre pas. La liste de l’historique ne montre
que les comptes, jamais le texte.

### Quelles normes et quelle version d’Unicode suit-il ? {#faq.standards}

Les données Unicode de ce navigateur, et le résumé dit de quelle version il s’agit. Les caractères et les mots suivent
l’[UAX #29](https://www.unicode.org/reports/tr29/), la normalisation l’[UAX #15](https://www.unicode.org/reports/tr15/),
les contrôles de direction l’[UAX #9](https://www.unicode.org/reports/tr9/), et la colonne {{ui:table.category}} les
valeurs de General Category de l’[UAX #44](https://www.unicode.org/reports/tr44/#General_Category_Values). Les octets sont
comptés comme les définissent la [RFC 3629](https://www.rfc-editor.org/rfc/rfc3629.html#section-3) (UTF-8) et la
[RFC 2781](https://www.rfc-editor.org/rfc/rfc2781.html#section-2) (UTF-16). Un point de code d’usage privé, non attribué
dans la version d’Unicode de ce navigateur, ou non-caractère reçoit un avertissement à part.

## Outils liés {#related}

{{facts.related}}

{{facts.checked}}
