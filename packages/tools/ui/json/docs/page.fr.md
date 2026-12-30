---
title: Formater et valider JSON, extension Chrome
description: 'Formater JSON, valider JSON et le minifier, en ligne ou en extension Chrome. Nombres et ordre des clés restent tels qu’écrits, rien n’est envoyé.'
keywords: [formater json, valider json, formateur json, validateur json, embellir json, minifier json, trier les clés json, jsonc, json formatter, json validator, json beautifier]
params:
  keyphrases: [formateur json, validateur json]
---

# Formater JSON et valider JSON, aussi en extension Chrome

{{facts.summary}}

{{media.demo}}

L’outil JSON formate, contrôle et minifie du JSON au fur et à mesure que vous le collez. Il tourne dans l’onglet du
navigateur et fonctionne hors ligne : le texte n’est jamais envoyé ailleurs.

Il ne change que la mise en page. Les nombres restent tels qu’écrits, un identifiant de 20 chiffres n’est donc pas
arrondi. Les clés gardent leur ordre tant que vous ne demandez pas de les trier, et une clé qui se répète est gardée et
signalée.

## Comment ça marche {#how}

Collez ou saisissez du JSON dans {{ui:panes.input}}, ou ouvrez un fichier avec {{ui:options.openFile}}. Le résultat
apparaît aussitôt dans {{ui:panes.result}}. Sous l’entrée, l’outil dit {{ui:messages.valid}} ou donne la ligne et la
colonne de la première erreur ; appuyez sur l’erreur pour y placer le curseur.

Une entrée jusqu’à {{facts.limits.LIVE_INPUT}} caractères est contrôlée à chaque modification. Une plus grande attend
{{ui:options.run}} et est traitée dans un worker en arrière-plan, la page reste donc réactive. L’outil accepte jusqu’à
{{facts.limits.MAX_INPUT}} caractères.

## Pas à pas {#steps}

### Formater, trier et minifier {#tour.main}

1. Collez du JSON : formaté aussitôt, {{ui:messages.valid}}. {#step.main.paste}
2. Activez {{ui:options.sortKeys}} : clés par ordre alphabétique, tableaux inchangés. {#step.main.sort}
3. {{ui:options.minify}} : une seule ligne, sans espaces. {#step.main.minify}
4. {{kit:copy.copy}} copie le résultat. {#step.main.copy}

### JSON avec commentaires {#tour.comments}

{{media.shot.comment-refused}}

1. Un commentaire n’est pas du JSON : ligne et colonne données. {#step.comments.refused}
2. Avec {{ui:options.allowComments}} : JSON strict, sans commentaire ni virgule finale.
   {#step.comments.allowed}

## Réglages {#settings}

{{facts.settings}}

- {{ui:options.format}} imprime le JSON avec indentation. {{ui:options.minify}} retire chaque espace et saut de ligne
  que la syntaxe n’exige pas. {#setting.mode}
- De combien chaque niveau est indenté en mode {{ui:options.format}}. {#setting.indent}
- Met les clés de chaque objet par ordre alphabétique, à tous les niveaux. Les tableaux gardent leur ordre. Utile avant
  de comparer deux documents. {#setting.sortKeys}
- Accepte du JSON avec commentaires et virgules finales, comme un tsconfig.json. Le résultat est du JSON strict : les
  commentaires et les virgules finales sont retirés, et une note dit combien. {#setting.allowComments}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Depuis le nouvel onglet {#new-tab}

{{facts.newTab}}

## Utilisez-le comme extension Chrome {#extension}

DevTab.Dev est une extension pour Chrome, Edge et Firefox, et ce formateur JSON est l’un de ses outils. Installée depuis le Chrome Web Store, Microsoft Edge Add-ons ou Firefox Add-ons, elle s’ouvre dans un onglet du navigateur sans ce site, fonctionne hors ligne et garde le JSON sur votre ordinateur.

## Questions et réponses {#faq}

### Pourquoi mon JSON est-il invalide ? {#faq.invalid}

L’outil donne la ligne et la colonne de la première erreur et dit ce qui ne va pas ; appuyez sur l’erreur pour y placer
le curseur. Les causes habituelles, dans les mots de l’outil :

- {{logic:trailing comma}} : une virgule après le dernier élément d’un objet ou d’un tableau. JSON n’en a pas
  ([RFC 8259, sections 4 et 5](https://www.rfc-editor.org/rfc/rfc8259.html#section-4)).
- {{logic:strings must be in double quotes}} ou {{logic:property names must be in double quotes}} : les guillemets
  simples sont du JavaScript, pas du JSON ([RFC 8259, section 7](https://www.rfc-editor.org/rfc/rfc8259.html#section-7)).
- {{logic:expected a property name in double quotes}} : une clé sans guillemets.
- {{ui:messages.commentsNotAllowed}} : un commentaire.

### Que signifient les autres messages d’erreur ? {#faq.messages}

- {{logic:unexpected end of input}} : le texte s’arrête avant qu’un objet, un tableau ou une chaîne soit fermé.
- {{logic:unexpected text after the JSON value: several values, one per line, are JSON Lines, which this tool does not read}} :
  l’outil lit une seule valeur JSON.
- {{logic:leading zeros are not allowed}} : un nombre comme `01`
  ([RFC 8259, section 6](https://www.rfc-editor.org/rfc/rfc8259.html#section-6)).
- {{logic:empty input}} : il n’y a rien, ou seulement des espaces et des sauts de ligne.
- Un caractère invisible, comme une espace insécable copiée d’une page web, est nommé par son point de code et
  {{logic:(an invisible character)}}.
- {{ui:messages.notUtf8}} : un fichier doit être en UTF-8 ([RFC 8259, section 8.1](https://www.rfc-editor.org/rfc/rfc8259.html#section-8.1)).

### Le JSON peut-il avoir des commentaires ? {#faq.comments}

Pas le JSON strict : la [RFC 8259](https://www.rfc-editor.org/rfc/rfc8259.html) n’a pas de commentaires, et l’outil dit
{{ui:messages.commentsNotAllowed}}. Des fichiers comme tsconfig.json sont du JSON avec commentaires et virgules
finales. Avec {{ui:options.allowComments}} activé, l’outil dit {{ui:messages.validWithComments}}, et le résultat est du
JSON strict sans les commentaires ni les virgules finales ; une note dit combien ont été retirés.

### Changera-t-il mes nombres ou l’ordre des clés ? {#faq.numbers}

Non. Les nombres sont copiés tels qu’écrits : `12345678901234567890` n’est pas arrondi et `1.0` reste `1.0`. Quand un
nombre ne peut pas être tenu exactement par un double, une note dit que `JSON.parse` en JavaScript le changerait
([RFC 8259, section 6](https://www.rfc-editor.org/rfc/rfc8259.html#section-6)). Les clés gardent leur ordre sauf si
{{ui:options.sortKeys}} est activé. Une clé qui se répète est gardée et signalée : les analyseurs ne s’accordent pas sur
celle qui l’emporte ([RFC 8259, section 4](https://www.rfc-editor.org/rfc/rfc8259.html#section-4)).

### Quelle différence entre {{ui:options.format}} et {{ui:options.minify}} ? {#faq.modes}

{{ui:options.format}} imprime le JSON avec indentation : {{facts.defaults.indent}} par défaut, ou {{ui:indents.spaces4}}
ou {{ui:indents.tab}} dans {{ui:options.indent}}. {{ui:options.minify}} retire chaque espace et saut de ligne que la
syntaxe n’exige pas et donne une seule ligne. Les deux contrôlent le JSON de la même façon et copient les nombres, les
chaînes et leurs échappements tels qu’écrits.

### Quelle taille de JSON peut-il prendre ? {#faq.limits}

Jusqu’à {{facts.limits.MAX_INPUT}} caractères ; au-delà l’outil dit {{ui:messages.tooLarge max=MAX_INPUT}} Un fichier de
plus d’octets que cela n’est pas lu : {{ui:messages.fileTooLarge max=MAX_INPUT}} Jusqu’à {{facts.limits.LIVE_INPUT}}
caractères sont contrôlés à chaque modification. Une entrée plus grande dit {{ui:messages.large}} et est traitée dans un
worker en arrière-plan, la page reste donc réactive. Une imbrication plus profonde que {{facts.limits.MAX_DEPTH}} niveaux
arrête le contrôle.

### Le JSON que je colle est-il envoyé quelque part ? {#faq.sent}

Non. L’outil formate et contrôle dans l’onglet du navigateur, et son code ne fait aucune requête réseau : il fonctionne
donc hors ligne. Avec Pro, l’historique garde ce sur quoi vous travaillez dans ce navigateur, et garde le JSON en clair :
un mot de passe principal ne le chiffre pas.

### Peut-il valider du JSON par rapport à un schéma ? {#faq.schema}

Non, cet outil ne contrôle que la syntaxe. {{tool:json-schema}} contrôle du JSON par rapport à un JSON Schema.

### Quelle norme suit-il ? {#faq.standard}

La [RFC 8259](https://www.rfc-editor.org/rfc/rfc8259.html), le standard JSON. Ses notes nomment les sections sur
lesquelles elles reposent : une marque d’ordre des octets au début est ignorée avec {{ui:notes.bom}}

### Existe-t-il un formateur JSON en extension Chrome ? {#faq.extension}

Oui : DevTab.Dev. Ajoutez-la à Chrome depuis le Chrome Web Store, à Edge depuis Microsoft Edge Add-ons ou à Firefox depuis Firefox Add-ons, et le même formateur JSON s’ouvre depuis le nouvel onglet, hors ligne, sans rien envoyer nulle part.

## Outils liés {#related}

{{facts.related}}

{{facts.checked}}
