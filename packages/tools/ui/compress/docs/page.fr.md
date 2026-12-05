---
title: 'Décompresser gzip, zlib, zstd et brotli'
description: 'Décompressez gzip, zlib, deflate, zstd ou brotli depuis du Base64, du hex ou un fichier, et compressez du texte pour vos tests. Tout reste dans l’onglet.'
draft: true
keywords: [décompresser gzip, gunzip, décompresser base64 gzip, zlib inflate, décompresser zstd, décoder brotli, compresser en gzip, gzip decompress]
params:
  keyphrases: [décompresser gzip, décompresser base64 gzip]
---

# Décompresser gzip, zlib, zstd et brotli hors ligne

{{facts.summary}}

{{media.demo}}

L’outil ouvre des valeurs compressées trouvées dans un journal, un cookie, une file de messages ou un corps de réponse
(`H4sI…`, `eJz…`, `KLUv/…`) et montre ce qu’elles contiennent, avec les tailles avant et après. Il fait aussi le chemin
inverse et prépare une telle valeur pour un test.

Il fonctionne dans l’onglet du navigateur, hors ligne. Ni l’entrée ni le résultat ne sont envoyés.

## Comment ça marche {#how}

En mode {{ui:options.decompress}}, collez du Base64 ou du hex dans {{ui:panes.input}}, ou donnez-lui un fichier :
choisissez {{ui:inputs.file}} et déposez-en un, ou collez un fichier n’importe où dans la page. Avec le format sur
{{ui:formats.auto}}, gzip, zlib et zstd sont reconnus par leurs premiers octets. Le deflate brut et brotli n’ont pas de
signature : choisissez-les dans {{ui:options.format}}.

Le résultat s’affiche en texte quand ses octets sont du texte UTF-8, sinon en hex ; {{ui:options.view}} bascule de
l’un à l’autre. La ligne sous les zones donne le format, les tailles et le rapport, et pour gzip les champs de son
en-tête suivent. Quand le résultat est lui-même une donnée compressée, {{ui:buttons.decompressAgain}} l’ouvre de la
même façon.

Un résultat trop grand pour être montré est prévisualisé, et {{ui:buttons.save}} l’écrit dans un fichier au fur et à
mesure. Le travail se fait dans des workers en arrière-plan, la page reste donc réactive. L’outil s’arrête à
{{facts.limits.MAX_OUTPUT}} octets de sortie, de sorte qu’une bombe de décompression ne puisse pas remplir la mémoire.

En mode {{ui:options.compress}}, un texte, du hex, du Base64 ou un fichier devient du gzip, du zlib, du deflate brut,
du zstd ou du brotli, montré en Base64 ou en hex. La même entrée donne toujours les mêmes octets : l’en-tête gzip ne
porte ni nom ni heure, sauf si vous les demandez.

## Pas à pas {#steps}

### Décompresser une valeur gzip {#tour.main}

1. Collez du Base64. gzip est reconnu par ses premiers octets, et le texte qu’il contient s’affiche. {#step.main.paste}
2. L’en-tête gzip : ni nom de fichier ni heure ici, écrit sous Unix. {#step.main.header}
3. {{kit:copy.copy}} copie le texte. {#step.main.copy}

### Brotli n’a pas de signature {#tour.brotli}

{{media.shot.not-recognised}}

1. brotli n’a pas de signature : le format n’est pas reconnu. {#step.brotli.paste}
2. Choisissez brotli dans {{ui:options.format}} : le texte apparaît. {#step.brotli.choose}

### Compresser du texte {#tour.compress}

1. Passez à {{ui:options.compress}}. {#step.compress.direction}
2. Saisissez un texte : le gzip s’affiche en Base64, avec ses tailles. {#step.compress.text}

## Réglages {#settings}

{{facts.settings}}

- Le sens dans lequel l’outil travaille. Chaque sens garde sa propre entrée. {#setting.direction}
- {{ui:options.decompress}} : le format des données. {{ui:formats.auto}} lit les premiers octets. {#setting.dFormat}
- {{ui:options.compress}} : le format à écrire. {#setting.cFormat}
- zstd seulement : un niveau plus élevé donne des données plus petites et prend plus de temps. {#setting.zstdLevel}
- brotli seulement : une qualité plus élevée donne des données plus petites et prend plus de temps.
  {#setting.brotliQuality}
- gzip d’un fichier seulement : écrit le nom du fichier et sa date de modification dans l’en-tête, comme gzip le fait
  par défaut. {#setting.keepName}
- {{ui:options.decompress}} : comment l’entrée est écrite, ou un fichier. {#setting.dInput}
- {{ui:options.compress}} : comment l’entrée est écrite, ou un fichier. {#setting.cInput}
- {{ui:options.decompress}} : comment le résultat est montré. En texte quand ses octets sont du texte UTF-8, sinon en
  hex, sauf si vous choisissez. {#setting.view}
- {{ui:options.compress}} : comment les octets compressés sont écrits. {#setting.encoding}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Depuis le nouvel onglet {#new-tab}

{{facts.newTab}}

## Questions et réponses {#faq}

### Pourquoi dit-il que le format n’est pas reconnu ? {#faq.unrecognised}

{{ui:formats.auto}} ne regarde que les premiers octets : gzip commence par `1f 8b`
([RFC 1952, section 2](https://www.rfc-editor.org/rfc/rfc1952.html#section-2)), zlib par un en-tête de deux octets dont
le contrôle tient ([RFC 1950, section 2](https://www.rfc-editor.org/rfc/rfc1950.html#section-2)), zstd par `28 b5 2f fd`
([RFC 8878, section 3.1.1](https://www.rfc-editor.org/rfc/rfc8878.html#section-3.1.1)). Le deflate brut et brotli ne
commencent par aucun octet de ce genre : l’outil dit donc {{ui:errors.notRecognised}} Choisissez le format dans
{{ui:options.format}}. Si l’entrée est écrite de l’autre façon, l’outil dit {{ui:hints.base64}} ou {{ui:hints.hex}}

### Que signifient H4sI, eJz et KLUv/ au début ? {#faq.prefixes}

Ce sont les premiers octets d’un format écrit en Base64. Le `1f 8b 08` de gzip devient `H4sI`, l’en-tête habituel `78 9c`
de zlib devient `eJ`, comme dans `eJz…`, et le `28 b5 2f fd` de zstd devient `KLUv/`. Collez une telle valeur avec
{{ui:options.inputEncoding}} sur Base64 et {{ui:formats.auto}} trouve le format.

### Quelle différence entre gzip, zlib et le deflate brut ? {#faq.wrappers}

Les trois contiennent les mêmes données deflate ([RFC 1951](https://www.rfc-editor.org/rfc/rfc1951.html)). Le deflate
brut, ce sont ces données seules. zlib ajoute un en-tête de deux octets et une somme de contrôle Adler-32 à la fin
([RFC 1950](https://www.rfc-editor.org/rfc/rfc1950.html#section-2)). gzip ajoute un en-tête plus long, qui peut porter un
nom de fichier et une heure, et un CRC-32 et la longueur à la fin
([RFC 1952](https://www.rfc-editor.org/rfc/rfc1952.html#section-2)) ; l’outil montre les champs de l’en-tête sous le
résultat. Le codage HTTP appelé `deflate` est du zlib, pas du deflate brut
([RFC 9110, section 8.4.1.2](https://www.rfc-editor.org/rfc/rfc9110.html#section-8.4.1.2)).

### Que signifient les messages d’erreur ? {#faq.messages}

- {{ui:errors.truncated}} zstd et brotli le disent avec leurs propres mots : {{ui:errors.zstdTruncated}}
  {{ui:errors.brotliTruncated}}
- {{ui:errors.gzipCrc}} {{ui:errors.gzipLength}} {{ui:errors.zlibAdler}} {{ui:errors.zstdChecksum}} La somme de
  contrôle à la fin est le propre contrôle du format que les données sont arrivées entières.
- {{ui:errors.invalidDeflate}}
- {{ui:errors.notGzip}} {{ui:errors.notZstd}} Le format a été choisi à la main, et les données commencent autrement.
- Un flux zlib peut avoir besoin d’un dictionnaire prédéfini qui ne fait pas partie des données ; l’outil nomme son
  identifiant et ne peut pas continuer.
- Une erreur dans le Base64 ou le hex nomme la ligne et la colonne du premier caractère faux.

### Pourquoi la décompression s’est-elle arrêtée ? {#faq.bomb}

De petites données compressées peuvent se déployer en un résultat énorme. L’outil s’arrête à
{{facts.limits.MAX_OUTPUT}} octets de sortie et dit combien d’entrée a donné autant de sortie, et à quel rapport, pour
qu’une page ne remplisse jamais la mémoire. Pour la même raison, il refuse une trame zstd qui demande une grande
fenêtre : {{ui:errors.zstdWindow}}

### Pourquoi le résultat est-il montré en hex et non en texte ? {#faq.hex}

Le résultat n’est montré en texte que si ses octets sont de l’UTF-8 valide ; sinon c’est du hex, et une note dit à
partir de quel octet ce n’est pas du texte, ou où se trouve un octet NUL. {{ui:options.view}} le montre quand même en
texte, en hex ou en Base64. Quand le résultat est lui-même une donnée compressée, une note le dit et
{{ui:buttons.decompressAgain}} l’ouvre.

### Puis-je choisir le niveau de compression ? {#faq.level}

Pour zstd, choisissez son {{ui:options.level}}, {{facts.defaults.zstdLevel}} par défaut ; pour brotli, sa
{{ui:options.quality}}, {{facts.defaults.brotliQuality}} par défaut. gzip, zlib et le deflate brut sont produits par la
[CompressionStream](https://developer.mozilla.org/en-US/docs/Web/API/CompressionStream/CompressionStream) du
navigateur, qui n’accepte aucun niveau. La même entrée donne toujours les mêmes octets : l’en-tête gzip ne porte ni nom
ni heure, sauf si {{ui:options.keepName}} est activé.

### Quelle taille d’entrée peut-il prendre ? {#faq.limits}

Dans le champ de texte, jusqu’à {{facts.limits.MAX_TEXT_INPUT}} caractères ; au-delà l’outil dit
{{ui:errors.textTooLarge max=MAX_TEXT_INPUT}} Un fichier n’a pas de telle limite : il est lu par morceaux. La sortie
s’arrête à {{facts.limits.MAX_OUTPUT}} octets. La compression brotli fait exception : {{ui:errors.brotliTooLarge}}
Jusqu’à {{facts.limits.LIVE_INPUT}} caractères, le résultat suit chaque modification ; une entrée plus grande est
traitée quand vous cessez de taper.

### Mes données sont-elles envoyées quelque part ? {#faq.sent}

Non. L’outil décompresse et compresse dans l’onglet du navigateur, dans des workers en arrière-plan ; le code de zstd et
de brotli fait partie de l’outil, et son code ne fait aucune requête réseau : il fonctionne donc hors ligne. Avec Pro,
l’historique garde dans ce navigateur ce que vous avez décompressé ou compressé, le format, les options et les tailles,
en clair : un mot de passe principal ne les chiffre pas. Une entrée de plus de {{facts.limits.MAX_KEPT_INPUT}} octets,
le nom d’un fichier et le résultat ne sont jamais conservés.

### Quelles normes suit-il ? {#faq.standards}

[RFC 1951](https://www.rfc-editor.org/rfc/rfc1951.html) (deflate), [RFC 1950](https://www.rfc-editor.org/rfc/rfc1950.html)
(zlib), [RFC 1952](https://www.rfc-editor.org/rfc/rfc1952.html) (gzip), [RFC 8878](https://www.rfc-editor.org/rfc/rfc8878.html)
(zstd) et [RFC 7932](https://www.rfc-editor.org/rfc/rfc7932.html) (brotli). Plusieurs membres gzip sont décompressés l’un
après l’autre, et les octets après la fin des données sont ignorés avec une note.

## Outils liés {#related}

{{facts.related}}

{{facts.checked}}
