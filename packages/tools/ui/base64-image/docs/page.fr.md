---
title: 'Base64 d’image et décodeur d’URI de données'
description: 'Transformez une image en URI de données, Base64, balise img ou url() CSS, et une URI de données en image à voir et enregistrer. Rien ne quitte votre ordinateur.'
draft: true
keywords: [image en base64, base64 en image, data uri, png en base64, svg en data uri, background css base64, image to base64]
params:
  keyphrases: [image en base64, base64 en image]
---

# Encodeur Base64 d’images et décodeur d’URI de données

{{facts.summary}}

{{media.demo}}

Base64 Image place une icône ou une image dans du HTML, du CSS ou du JSON sous forme de texte, et affiche l’image cachée
dans une URI de données. Il accepte PNG, JPEG, GIF, WebP, AVIF, BMP, ICO et SVG.

Il fonctionne dans l’onglet du navigateur, hors ligne. L’image est lue sur votre ordinateur et n’est envoyée nulle part,
et l’outil ne récupère jamais une adresse.

## Comment ça marche {#how}

En mode {{ui:options.encode}}, déposez une image sur la page, collez-la, ou appuyez sur {{ui:drop.choose}}. L’outil
reconnaît le format d’après les octets, pas d’après le nom du fichier, et affiche un aperçu avec le type, les
dimensions, la taille et la longueur du Base64. {{ui:panes.result}} contient l’image sous la forme choisie dans
{{ui:options.output}}.

En mode {{ui:options.decode}}, collez une URI de données ou du Base64 seul ; un `url(…)` de CSS ou une balise `<img>`
avec son `src` fonctionnent aussi. L’outil affiche l’image avec les mêmes informations. Quand l’URI de données déclare un
autre type que celui des octets, il le signale. {{ui:buttons.saveImage}} enregistre l’image avec la bonne extension,
{{ui:buttons.copyDataUri}} la copie comme URI de données avec le vrai type, et {{ui:buttons.copyImage}} copie l’image
elle-même.

Un SVG est affiché comme une image : ses scripts ne s’exécutent pas et ses liens ne sont pas chargés. S’il en contient,
une note avertit qu’ils peuvent s’exécuter quand le fichier enregistré est ouvert dans un navigateur.

## Pas à pas {#steps}

### Mettre une icône dans du CSS {#tour.main}

1. Choisissez une image : type, taille et URI de données s’affichent. {#step.main.image}
2. {{ui:options.output}} : CSS url() entoure l’URI pour une feuille de style. {#step.main.css}
3. {{kit:copy.copy}} copie le résultat. {#step.main.copy}

### Voir l’image d’une URI de données {#tour.decode}

{{media.shot.declared}}

1. {{ui:options.decode}} accepte une URI de données ou du Base64. {#step.decode.mode}
2. Collez une URI de données : l’image s’affiche, et un type déclaré faux est signalé. {#step.decode.paste}

## Réglages {#settings}

{{facts.settings}}

- {{ui:options.encode}} transforme une image en texte ; {{ui:options.decode}} retransforme du texte en image.
  {#setting.mode}
- La forme sous laquelle {{ui:panes.result}} contient l’image : une URI de données, du Base64 seul, une balise HTML
  `<img>` avec la largeur et la hauteur, ou un `url()` CSS. {#setting.form}
- Pour du Base64 seul : une seule ligne, ou des lignes de 64 ou 76 caractères. {#setting.lineLength}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Depuis le nouvel onglet {#new-tab}

{{facts.newTab}}

## Questions et réponses {#faq}

### Comment mettre une image Base64 dans du HTML ou du CSS ? {#faq.embed}

En mode {{ui:options.encode}}, choisissez l’image, puis la forme dans {{ui:options.output}}. HTML `<img>` donne
`<img src="data:image/png;base64,…" width="…" height="…" alt="">`, avec la largeur et la hauteur lues dans l’image
(omises quand l’image ne les indique pas). CSS `url()` donne `url("data:…")` pour une feuille de style. Les deux portent
une URI de données, l’image écrite dans l’adresse
([MDN : URL data:](https://developer.mozilla.org/en-US/docs/Web/URI/Reference/Schemes/data)). Pour un SVG en
`background-image` ou en `mask-image` CSS, il y a aussi {{tool:svg-to-css}}.

### Comment voir l’image d’une URI de données ? {#faq.decode}

En mode {{ui:options.decode}}, collez l’URI de données, du Base64 seul, un `url(…)` CSS ou une balise `<img>` entière.
L’outil affiche l’image avec son type, ses dimensions et sa taille. {{ui:buttons.saveImage}} l’enregistre avec
l’extension de son vrai type, {{ui:buttons.copyDataUri}} la copie comme URI de données avec ce type, et
{{ui:buttons.copyImage}} copie l’image en PNG. Quand l’URI de données déclare un autre type que celui des octets, comme
`image/gif` pour un PNG, une note le signale.

### Quels formats d’image accepte-t-il ? {#faq.formats}

PNG, JPEG, GIF, WebP, AVIF, BMP, ICO et SVG, reconnus d’après les octets et jamais d’après le nom : un JPEG appelé
logo.png est un JPEG. TIFF et HEIC sont refusés d’après le nom, car Chrome ne sait pas les afficher. Tout le reste, un
PDF ou du texte brut, est {{ui:errors.notAnImage}}. {{tool:base64-file}} accepte un fichier de n’importe quel type.

### Est-il sûr d’ouvrir un SVG depuis une URI de données ? {#faq.svg}

Ici, oui : l’outil n’affiche un SVG que comme une image, où un navigateur n’exécute aucun script et ne charge aucun
fichier externe
([MDN : SVG comme image](https://developer.mozilla.org/en-US/docs/Web/SVG/Guides/SVG_as_an_image)). Les tests de
l’extension collent des SVG hostiles et vérifient qu’aucun script ne s’exécute et qu’aucune requête ne quitte le
navigateur. Ouvert comme un document, le fichier enregistré peut agir ; si le SVG contient des scripts ou des références
externes, l’outil le dit : {{ui:messages.activeSvg}}

### Mon image est-elle envoyée quelque part ? {#faq.sent}

Non. L’image est lue dans l’onglet du navigateur, le code de l’outil ne fait aucune requête réseau, et il fonctionne donc
aussi hors ligne. Une adresse collée en mode {{ui:options.decode}} n’est pas récupérée : {{ui:errors.address}} Avec Pro,
l’historique garde dans ce navigateur l’image jusqu’à 1 Mio, avec son type, sa taille, ses dimensions et la forme de
sortie, sans chiffrement. Il ne garde jamais le nom du fichier ni le texte Base64.

### Pourquoi le Base64 est-il plus grand que l’image ? {#faq.size}

Le Base64 écrit chaque groupe de 3 octets en 4 caractères
([RFC 4648, section 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)) : il est donc plus long d’environ un
tiers que le fichier : un PNG de 78 octets fait 104 caractères. L’outil affiche les deux, {{ui:facts.size}} et
{{ui:facts.base64Length}}. La norme des URI de données juge ce schéma utile seulement pour de courtes valeurs
([RFC 2397, section 2](https://www.rfc-editor.org/rfc/rfc2397.html#section-2)).

### Que signifient les messages d’erreur ? {#faq.messages}

- {{ui:errors.noComma}} : la saisie commence par `data:`, mais rien ne sépare le type des données.
- {{ui:errors.noSrc}}
- Un caractère invalide, cité, avec sa ligne et sa colonne : il n’appartient à aucun alphabet Base64. Les espaces et les
  sauts de ligne sont ignorés. {{ui:errors.misplacedPadding}} et {{ui:errors.oneTooMany}} signifient que le Base64 est
  coupé ou contient des caractères en trop
  ([RFC 4648, section 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)).
- {{ui:errors.notAnImage}} : les octets ne sont d’aucun des formats acceptés.
- {{ui:preview.damaged}} Le type a été reconnu, mais le navigateur n’a pas pu dessiner l’image.
- Pas d’aperçu pour une image dont l’en-tête annonce plus de {{facts.limits.MAX_PREVIEW_PIXELS}} pixels : un petit
  fichier peut annoncer une taille énorme, et la décoder prendrait des gigaoctets. Le message donne la taille annoncée
  par l’en-tête.

### Quelle taille d’image accepte-t-il ? {#faq.limits}

Un fichier de {{facts.limits.MAX_IMAGE_BYTES}} octets au plus à encoder, et {{facts.limits.MAX_INPUT_CHARS}} caractères
au plus à décoder ; une saisie plus longue affiche {{ui:messages.inputTooLarge max=MAX_INPUT_CHARS}} Jusqu’à
{{facts.limits.LIVE_INPUT_CHARS}} caractères sont décodés au fil de la frappe, une saisie plus longue un instant après
l’arrêt de la frappe.

### Quel Base64 écrit-il et lit-il ? {#faq.standard}

Il écrit l’alphabet standard avec remplissage
([RFC 4648, section 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)), et l’URI de données avec le type des
octets ([RFC 2397](https://www.rfc-editor.org/rfc/rfc2397.html)). {{ui:options.lineLength}} ne coupe que le Base64
seul : une URI de données, une balise `<img>` et un `url()` restent sur une seule ligne. Il lit l’alphabet standard comme
l’alphabet URL-safe, avec ou sans remplissage ni sauts de ligne, et une URI de données écrite avec des séquences
d’échappement en pourcentage au lieu du Base64.

## Outils liés {#related}

{{facts.related}}

{{facts.checked}}
