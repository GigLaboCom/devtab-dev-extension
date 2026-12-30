---
title: Générateur et lecteur de code QR
description: 'Créez un code QR à partir d’un texte ou d’un Wi-Fi en SVG ou PNG, ou utilisez le lecteur pour lire un QR code image : rien n’est envoyé.'
keywords: [lire qr code image, générateur de code qr, lecteur de code qr, code qr wifi, code qr svg, lire un code qr depuis une image, décoder un code qr, qr code generator]
params:
  keyphrases: [générateur de code qr, lecteur de code qr]
---

# Générateur et lecteur de code QR

{{facts.summary}}

{{media.demo}}

L’outil Code QR crée un code à partir de n’importe quel texte, comme un lien ou un jeton, ou des données d’un réseau
Wi-Fi. Il lit aussi le code d’une capture d’écran ou d’une photo et montre ce qu’il contient.

Il fonctionne dans l’onglet du navigateur, hors ligne. Le texte, le mot de passe du Wi-Fi et les images que vous lui
donnez ne sont jamais envoyés.

## Comment ça marche {#how}

En mode {{ui:mode.generate}}, saisissez ou collez du texte dans {{ui:make.text}}. Le code est dessiné au fil de la
frappe, et la ligne dessous donne sa version, sa taille, son niveau et sa longueur. Enregistrez-le avec
{{ui:make.downloadSvg}} ou {{ui:make.downloadPng}}, mettez-le dans le presse-papiers avec {{ui:make.copyImage}}, ou
copiez ce qu’il contient avec {{ui:make.copyText}}. Pour un réseau, passez à Wi-Fi et remplissez
{{ui:make.networkName}}, {{ui:make.security}} et {{ui:make.password}} : l’outil écrit la chaîne Wi-Fi qu’un téléphone
comprend et dessine son code.

En mode {{ui:mode.read}}, déposez une image sur la page, collez-la, ou appuyez sur {{ui:read.choose}}. L’outil trouve le
code et montre son texte dans {{ui:read.content}}. Un lien est montré comme du texte et n’est jamais ouvert. Un code
Wi-Fi est aussi montré comme un tableau, avec le mot de passe masqué jusqu’à ce que vous le demandiez.

## Pas à pas {#steps}

### Créer un code et en lire un {#tour.main}

1. Collez un lien : son code apparaît aussitôt. {#step.main.text}
2. Le niveau H résiste à plus de dégâts ; le code grandit. {#step.main.level}
3. {{ui:mode.read}} montre le texte du code d’une image. {#step.main.image}
4. {{kit:copy.copy}} prend le texte. {#step.main.copy}

## Réglages {#settings}

{{facts.settings}}

- {{ui:mode.generate}} crée un code ; {{ui:mode.read}} en lit un depuis une image. {#setting.mode}
- De quoi un code est fait : n’importe quel texte, ou les données d’un réseau Wi-Fi. {#setting.content}
- Quelle part du code peut être abîmée ou couverte tout en restant lisible. Un niveau plus haut donne un code plus
  grand. {#setting.level}
- La bordure blanche autour du code, en modules. Les lecteurs en attendent 4 ; certains échouent avec moins.
  {#setting.quiet}
- Pixels par module du fichier PNG et de l’image copiée. {#setting.px}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Utilisez-le comme extension Chrome {#extension}

DevTab.Dev est une extension pour Chrome, Edge et Firefox, et ce générateur de code QR est l’un de ses outils. Installée depuis le Chrome Web Store, Microsoft Edge Add-ons ou Firefox Add-ons, elle s’ouvre dans un onglet du navigateur sans ce site, fonctionne hors ligne et garde les codes QR sur votre ordinateur.

## Questions et réponses {#faq}

### Un code QR créé ici expire-t-il ? {#faq.expire}

Non. Le code contient votre texte lui-même, comme un lien ou une chaîne Wi-Fi, sans rien entre les deux : il n’y a ni
lien court ni redirection qui pourrait cesser de fonctionner, et rien ne compte les scans. Un lien dans le code
fonctionne tant que la page vers laquelle il pointe fonctionne.

### Quelle quantité de texte un code QR peut-il contenir ? {#faq.capacity}

Cela dépend des caractères et du niveau. L’outil écrit tout le texte dans un seul mode : des chiffres seulement en mode
numérique ; chiffres, lettres capitales, l’espace et `$ % * + - . / :` en mode alphanumérique ; tout le reste en mode
octets, comptés en octets UTF-8. Au niveau L, un code contient jusqu’à 7 089 chiffres, 4 296 caractères alphanumériques
ou 2 953 octets ; au niveau H jusqu’à 3 057, 1 852 ou 1 273. La ligne sous le code donne sa version, sa taille, son
niveau et sa longueur, et un texte qui ne tient pas reçoit un message avec la limite de son mode et de son niveau.

### Que signifient les niveaux de correction d’erreurs ? {#faq.levels}

Quelle part du code peut être abîmée ou couverte tout en restant lisible : {{ui:levels.L}}, {{ui:levels.M}},
{{ui:levels.Q}} ou {{ui:levels.H}}. Un niveau plus haut ajoute plus de correction, le même texte donne donc un code plus
grand ; l’outil part de {{facts.defaults.level}}.

### Comment créer un code QR pour le Wi-Fi ? {#faq.wifi}

Passez {{ui:make.content}} à Wi-Fi et remplissez {{ui:make.networkName}}, {{ui:make.security}} et
{{ui:make.password}}, et cochez {{ui:make.hiddenNetwork}} si le réseau ne montre pas son nom. L’outil écrit la chaîne
qu’un téléphone lit, comme `WIFI:T:WPA;S:name;P:password;;`, avec une barre oblique inverse devant `\`, `;`, `,`, `:` et
`"` dans le nom et le mot de passe, et dessine son code. Il signale un mot de passe qu’un téléphone peut refuser :

- {{ui:notes.wpaLength}}
- {{ui:notes.wpaRawKey}}
- {{ui:notes.noPassword}}

### Pourquoi ne peut-il pas lire mon image ? {#faq.read}

- {{ui:problems.notFound}}
- {{ui:problems.unreadable}}
- {{ui:problems.svg}}
- {{ui:problems.tooLarge}}

Une image plus grande est réduite à {{facts.limits.MAX_SIDE}} pixels sur son plus grand côté avant d’être lue. Quand une
image contient plusieurs codes, le premier trouvé est montré et l’outil dit combien il y en a.

### Peut-on lire un code QR ici sans risque ? {#faq.safe}

La lecture n’ouvre rien : {{ui:read.linkNote}} Vous voyez où mène un lien avant de décider de le visiter. Un mot de
passe Wi-Fi lu depuis un code reste masqué jusqu’à ce que vous le demandiez.

### Quelque chose est-il envoyé, et faut-il Internet ? {#faq.sent}

Non. Les codes sont créés et lus dans l’onglet du navigateur, le code de l’outil ne fait aucune requête réseau, et il
fonctionne hors ligne. Les images ne sont jamais envoyées ni gardées. Avec Pro, l’historique garde le texte des codes
que vous créez et lisez ; les données Wi-Fi et les clés de mots de passe à usage unique seulement chiffrées, avec un mot
de passe principal.

### Qu’est-ce que la zone de silence ? {#faq.quiet}

La bordure blanche autour du code, comptée en modules, les carrés dont le code est fait. {{ui:make.quietNote}} L’outil
part de {{facts.defaults.quiet}}.

### SVG ou PNG ? {#faq.formats}

{{ui:make.downloadSvg}} donne un dessin qui reste net à toute taille, pour l’impression. {{ui:make.downloadPng}} donne
des pixels : {{ui:make.pngSize}} règle combien par module, et l’image fait au plus {{facts.limits.MAX_PNG_SIDE}} pixels
de côté. Le code est toujours noir sur blanc, dans chaque thème de la page, car il est fait pour qu’une caméra le lise.

### Existe-t-il un générateur de code QR en extension Chrome ? {#faq.extension}

Oui : DevTab.Dev. Ajoutez-la à Chrome depuis le Chrome Web Store, à Edge depuis Microsoft Edge Add-ons ou à Firefox depuis Firefox Add-ons, et le même générateur de code QR s’ouvre depuis le nouvel onglet, hors ligne, sans rien envoyer nulle part.

## Outils liés {#related}

{{facts.related}}

{{facts.checked}}
