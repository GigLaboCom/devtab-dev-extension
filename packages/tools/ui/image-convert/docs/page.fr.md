---
title: Convertir PNG en WebP, JPEG et favicon
description: 'Convertir PNG en WebP et WebP en PNG ou JPEG, redimensionner, dessiner du SVG, créer favicon.ico, ici ou en extension Chrome. Rien n’est envoyé.'
keywords: [convertir png en webp, convertisseur d’images, png en webp, png en jpg, webp en png, redimensionner une image, svg en png, générateur de favicon, convertisseur ico, image converter]
params:
  keyphrases: [convertisseur d’images, png en webp, générateur de favicon]
---

# Convertir PNG en WebP, WebP en PNG, JPEG et icônes

{{facts.summary}}

{{media.demo}}

Le convertisseur d’images change le format et la taille des images, dessine un SVG à la taille que vous choisissez, et
crée un favicon.ico et des jeux d’icônes PNG à partir d’une seule image. Il fonctionne dans l’onglet du navigateur, hors
ligne : les images ne sont jamais envoyées ailleurs.

Il lit PNG, JPEG, WebP, GIF, BMP, ICO, AVIF et SVG, et écrit PNG, JPEG et WebP. Le type d’un fichier est lu d’après ses
premiers octets, pas d’après son nom.

## Comment ça marche {#how}

En mode {{ui:options.convert}}, ajoutez jusqu’à {{facts.limits.MAX_FILES}} images avec {{ui:drop.imagesChoose}}, en les
déposant sur la page ou en en collant une. Chaque fichier est listé avec son type, sa taille en pixels et sa taille en
octets ; un fichier que l’outil ne peut pas lire dit aussitôt pourquoi. Choisissez le format et la taille, puis appuyez
sur {{ui:options.convert}}. Les images sont converties une à une dans un worker en arrière-plan, et chaque résultat
montre un aperçu, sa taille et sa part de l’original, avec {{ui:options.save}}. Deux résultats ou plus peuvent être
enregistrés ensemble avec {{ui:options.saveAll}}.

Les métadonnées ne sont pas copiées : EXIF (avec l’appareil, la date et la position GPS), les commentaires et les
profils de couleur sont laissés de côté, et les couleurs sont converties en sRGB. Une photo est remise à l’endroit avant
d’être convertie.

En mode {{ui:options.icons}}, donnez une image — un carré de 512 px ou plus, ou un SVG — et appuyez sur
{{ui:options.makeIcons}}. L’outil crée favicon.ico avec les tailles que vous cochez et les jeux de PNG que vous
choisissez, et écrit dans {{ui:options.markup}} les lignes HTML ou de manifeste qui les relient.

## Pas à pas {#steps}

### Convertir une capture d’écran en WebP {#tour.main}

1. Choisissez une image. {#step.main.choose}
2. {{ui:options.format}} : WebP. {#step.main.format}
3. Sous {{ui:options.size}} : {{ui:sizeModes.width}}. {#step.main.size}
4. Saisissez la largeur ; la hauteur suit. {#step.main.width}
5. {{ui:options.convert}} crée l’image WebP, prête à enregistrer. {#step.main.convert}

### Créer un favicon à partir d’un SVG {#tour.icons}

1. {{ui:options.icons}} : des icônes à partir d’une image. {#step.icons.task}
2. Choisissez un SVG : il est redessiné à la taille de chaque icône. {#step.icons.source}
3. {{ui:options.makeIcons}} crée les fichiers et le HTML qui les relie. {#step.icons.make}

## Réglages {#settings}

{{facts.settings}}

- Convertir des images, ou créer des icônes à partir d’une image. {#setting.task}
- Le format des résultats. PNG est sans perte ; JPEG n’a pas de transparence ; WebP garde la transparence et peut être
  sans perte. {#setting.format}
- La qualité de l’encodeur JPEG, de 1 à 100. Plus bas, les fichiers sont plus petits avec plus d’artefacts.
  {#setting.jpegQuality}
- La qualité de l’encodeur WebP, séparée de celle de JPEG. {#setting.webpQuality}
- Écrit du WebP sans perte ; le champ de qualité est alors désactivé. {#setting.lossless}
- La couleur qui remplit les zones transparentes : dans un JPEG, et dans apple-touch-icon.png du jeu de favicons.
  {#setting.background}
- Comment la nouvelle taille est choisie : la taille d’origine, une largeur ou une hauteur avec les proportions gardées,
  les deux, ou un pourcentage. {#setting.sizeMode}
- La largeur des résultats en pixels. {#setting.width}
- La hauteur des résultats en pixels. {#setting.height}
- L’échelle en pourcentage. Pour un SVG, l’échelle de sa propre taille. {#setting.percent}
- Avec une largeur et une hauteur : faire tenir l’image dedans, les remplir en rognant les bords, ou l’étirer.
  {#setting.fit}
- Laisse une image devenir plus grande qu’elle n’est. Sans cela, l’outil garde la taille d’origine et le dit. Un SVG est
  dessiné à toute taille sans cela. {#setting.enlarge}
- Les tailles dans favicon.ico, de 16 à 256 pixels. Aucune cochée, aucun favicon.ico n’est créé. {#setting.icoSizes}
- Comment les images dans favicon.ico sont écrites : toutes en PNG, ou en BMP jusqu’à 48 px pour les programmes qui ne
  lisent pas le PNG dans un .ico, comme Windows XP. {#setting.icoImages}
- Les jeux d’icônes PNG à créer : les favicons d’un site, les icônes d’une extension de navigateur, les icônes d’une
  application web installable. {#setting.sets}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Utilisez-le comme extension Chrome {#extension}

DevTab.Dev est une extension pour Chrome, Edge et Firefox, et ce convertisseur d’images est l’un de ses outils. Installée depuis le Chrome Web Store, Microsoft Edge Add-ons ou Firefox Add-ons, elle s’ouvre dans un onglet du navigateur sans ce site, fonctionne hors ligne et garde les images, dont WebP en PNG, sur votre ordinateur.

## Questions et réponses {#faq}

### Quels formats peut-il lire et écrire ? {#faq.formats}

Il lit PNG, JPEG, WebP, GIF, BMP, ICO, AVIF et SVG, et écrit PNG, JPEG et WebP ; {{ui:options.icons}} écrit aussi
favicon.ico ([MDN : types de fichiers image](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Image_types)).
Le type est lu d’après les premiers octets du fichier, pas d’après son nom : des octets JPEG dans un fichier nommé .png
sont lus comme du JPEG. HEIC et TIFF sont reconnus et refusés par leur nom, car Chrome ne peut pas les décoder. Tout
autre cas : {{ui:says.notAnImage}}

### Que signifient les notes sous un fichier ? {#faq.notes}

- {{ui:says.animated}} Le résultat est une image fixe.
- {{ui:says.depth16}}
- {{ui:says.cmyk}}
- Un ICO contient plusieurs images : celle que Chrome décode est convertie, et la note nomme sa taille.
- {{ui:says.undecodable}}
- {{ui:says.sizeUnknown}} La taille est vérifiée avant que quoi que ce soit soit décodé.

### La conversion en JPEG garde-t-elle la transparence ? {#faq.transparency}

Non : JPEG n’a pas de canal alpha
([MDN : JPEG](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Image_types#jpeg_joint_photographic_experts_group_image)).
L’outil dit {{ui:says.jpegAlpha}} La couleur est {{ui:options.background}}, {{facts.defaults.background}} (blanc) par
défaut. PNG et WebP gardent la transparence, WebP avec perte aussi.

### La conversion fait-elle perdre en qualité ? {#faq.quality}

PNG est sans perte, et WebP avec {{ui:options.lossless}} aussi : les pixels d’une image opaque ressortent exactement
comme ils ont été décodés. JPEG et WebP avec perte échangent du détail contre de la taille selon {{ui:options.quality}},
de {{facts.limits.MIN_QUALITY}} à {{facts.limits.MAX_QUALITY}} : {{facts.defaults.jpegQuality}} par défaut pour JPEG et
{{facts.defaults.webpQuality}} pour WebP, chacune gardée à part. Le nombre va à l’encodeur de Chrome comme une fraction
de un ([MDN : convertToBlob](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas/convertToBlob)). Avec
{{ui:options.lossless}} activé, {{ui:options.quality}} est désactivé.

### Supprime-t-il les données EXIF et la position GPS ? {#faq.metadata}

Oui. {{ui:messages.metadata}} Une photo qui porte une orientation EXIF est d’abord remise à l’endroit, pour que le
résultat ait le même aspect sans elle, et une note sous le fichier le dit.

### Mes images sont-elles envoyées ? {#faq.sent}

Non. Les images sont lues, décodées, redimensionnées et encodées dans l’onglet du navigateur et dans son worker en
arrière-plan ; le code de l’outil ne fait aucune requête réseau : il fonctionne donc hors ligne. Un SVG est dessiné
seulement comme une image : ses scripts ne s’exécutent pas et rien de ce qu’il relie n’est chargé. Pour un tel SVG,
l’outil dit {{ui:says.svgActive}} Avec Pro : {{ui:messages.keeping}}

### Peut-il transformer un SVG en grand PNG ? {#faq.svg}

Oui. Un SVG est redessiné à la taille que vous choisissez, il reste donc net, et n’a pas besoin de {{ui:options.enlarge}}.
Sa propre taille vient de sa largeur et de sa hauteur, sinon de sa viewBox ; sans l’une ni l’autre,
{{ui:says.svgDefault}} Un SVG jusqu’à {{facts.limits.MAX_SVG_BYTES}} octets est lu. Un cas est refusé :
{{ui:says.svgForeignObject}}

### Pourquoi mon image n’est-elle pas plus grande après le redimensionnement ? {#faq.enlarge}

Une image n’est jamais agrandie en silence. Sans {{ui:options.enlarge}}, l’outil garde la taille d’origine et le dit ;
avec, la note dit qu’agrandir n’ajoute aucun détail. Avec {{ui:sizeModes.both}}, {{ui:options.fit}} décide de la forme :
{{ui:fits.contain}} garde les proportions dans la boîte, {{ui:fits.cover}} la remplit en rognant les bords, et
{{ui:fits.exact}} étire l’image pour qu’elle la remplisse.

### Que crée-t-il pour un favicon ? {#faq.favicon}

favicon.ico avec les tailles que vous cochez, de 16 à 256 pixels, ses images écrites en {{ui:icoImageKinds.png}} ou en
{{ui:icoImageKinds.bmp}}. Le jeu {{ui:iconSets.favicon}} ajoute favicon-16x16.png, favicon-32x32.png et
apple-touch-icon.png de 180 pixels, rempli avec {{ui:options.background}} ; {{ui:iconSets.extension}} crée icon16.png,
icon32.png, icon48.png et icon128.png ; {{ui:iconSets.pwa}} crée icon-192.png et icon-512.png. {{ui:options.markup}}
donne les lignes `<link rel="icon">`
([MDN : rel](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/rel)) et les `icons` du manifeste d’une
extension ou d’une application web ([W3C Web Application Manifest](https://www.w3.org/TR/appmanifest/)).
À partir d’une source qui n’est pas carrée : {{ui:says.notSquare}}

### Quelle taille d’image peut-il prendre ? {#faq.limits}

Jusqu’à {{facts.limits.MAX_FILES}} fichiers à la fois ; le reste est laissé de côté avec une note. Un fichier jusqu’à
{{facts.limits.MAX_FILE_BYTES}} octets, et une image dont l’en-tête annonce au plus {{facts.limits.MAX_SOURCE_PIXELS}}
pixels : une annonce plus grande est refusée avant le décodage. Un résultat a au plus {{facts.limits.MAX_OUTPUT_PIXELS}}
pixels et {{facts.limits.MAX_SIDE}} pixels par côté, le plus grand canevas que Chrome crée.

### Existe-t-il un convertisseur d’images en extension Chrome ? {#faq.extension}

Oui : DevTab.Dev. Ajoutez-la à Chrome depuis le Chrome Web Store, à Edge depuis Microsoft Edge Add-ons ou à Firefox depuis Firefox Add-ons, et le même convertisseur d’images s’ouvre depuis le nouvel onglet, hors ligne, sans rien envoyer nulle part.

## Outils liés {#related}

{{facts.related}}

{{facts.checked}}
