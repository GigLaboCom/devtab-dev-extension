---
title: Encodeur et décodeur Base64 de fichiers
description: 'Transformez un fichier en Base64 ou en URI de données, et du Base64 en fichier. Le type est reconnu d’après les octets ; le fichier reste sur votre ordinateur.'
draft: true
keywords: [base64 fichier, fichier en base64, base64 en fichier, data uri, décoder base64 en fichier, base64 pdf, file to base64]
params:
  keyphrases: [fichier en base64, base64 en fichier]
---

# Encodeur et décodeur Base64 de fichiers

{{facts.summary}}

{{media.demo}}

Base64 File encode un fichier de n’importe quel type en Base64 ou en URI de données, et retransforme du Base64 en un
fichier que vous pouvez enregistrer. Il sert pour un certificat, une archive, un PDF ou une police qui doivent aller dans
du JSON, du YAML, une variable d’environnement ou un secret Kubernetes, ou qui en sortent.

Il fonctionne dans l’onglet du navigateur, hors ligne. Le fichier est lu sur votre ordinateur et n’est envoyé nulle
part. Ce qui est décodé n’est jamais affiché, exécuté ni chargé : cela est seulement nommé et enregistré.

## Comment ça marche {#how}

En mode {{ui:options.encode}}, déposez un fichier sur la page, collez-le, ou appuyez sur {{ui:drop.choose}}. L’outil
reconnaît son type d’après ses premiers octets ; quand les octets ne disent rien, d’après l’extension du fichier. Il
affiche le type, la taille et la longueur du Base64, et le Base64 dans {{ui:panes.result}}. Un nom qui ne correspond pas
aux octets, comme un PDF appelé photo.png, reçoit une note.

En mode {{ui:options.decode}}, collez du Base64 dans l’un ou l’autre alphabet, avec ou sans remplissage ni sauts de
ligne, une URI de données ou un bloc PEM, ou ouvrez un fichier texte avec {{ui:buttons.openTextFile}}. L’outil nomme le
type et la taille des octets et propose un {{ui:options.fileName}} avec la bonne extension ; {{ui:buttons.saveFile}} les
enregistre. Pour du texte, {{ui:buttons.showText}} l’affiche dans un champ en lecture seule.

Un gros fichier est lu par morceaux dans un worker en arrière-plan, si bien que la page continue de répondre.
{{kit:copy.copy}} prend un résultat de {{facts.limits.COPY_MAX_CHARS}} caractères au plus ; un résultat plus long est
enregistré comme fichier texte avec {{ui:buttons.save}}.

## Pas à pas {#steps}

### Encoder un fichier {#tour.main}

1. Choisissez un fichier : son type est reconnu d’après les octets, son Base64 s’affiche. {#step.main.file}
2. Choisissez {{ui:options.dataUri}} dans {{ui:options.output}} : le Base64 reçoit devant le type du fichier.
   {#step.main.dataUri}
3. {{kit:copy.copy}} copie le résultat. {#step.main.copy}

### Décoder du Base64 en fichier {#tour.decode}

{{media.shot.decoded}}

1. {{ui:options.decode}} lit du Base64 ou une URI. {#step.decode.mode}
2. Collez une URI de données : l’outil nomme le fichier et reprend son nom de l’URI. {#step.decode.paste}

## Réglages {#settings}

{{facts.settings}}

- {{ui:options.encode}} transforme un fichier en Base64 ; {{ui:options.decode}} transforme du Base64 en fichier.
  {#setting.mode}
- Du Base64 seul, ou une URI de données : `data:`, le type, `;base64,` et le Base64. Le type peut être corrigé dans
  {{ui:options.type}}. Une URI de données utilise toujours l’alphabet standard avec remplissage et sans saut de ligne :
  les autres options sont donc masquées. {#setting.form}
- {{ui:options.urlSafe}} écrit `-` et `_` au lieu de `+` et `/`, pour les adresses et les noms de fichier. Le changer
  règle {{ui:options.padding}} sur le choix habituel de cet alphabet. {#setting.alphabet}
- Ajoute des `=` à la fin pour que la longueur soit un multiple de 4. {#setting.padding}
- Coupe le Base64 en lignes : de 64 caractères, comme dans PEM, ou de 76, comme dans les e-mails. {#setting.lineLength}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Depuis le nouvel onglet {#new-tab}

{{facts.newTab}}

## Questions et réponses {#faq}

### Mon fichier est-il envoyé quelque part ? {#faq.sent}

Non. Le fichier est lu dans l’onglet du navigateur, le code de l’outil ne fait aucune requête réseau, et il fonctionne
donc aussi hors ligne. Une adresse collée en mode {{ui:options.decode}} n’est pas récupérée : {{ui:errors.address}} Avec
Pro, l’historique garde dans ce navigateur le fichier jusqu’à 1 Mio, avec son type, sa taille et les options ; les octets
d’un type inconnu, qui peuvent être une clé, seulement avec un mot de passe maître. Il ne garde jamais une clé privée, le
nom du fichier ni le texte Base64.

### Comment retransformer du Base64 en PDF ou en un autre fichier ? {#faq.to-file}

En mode {{ui:options.decode}}, collez le Base64, une URI de données ou un bloc PEM, ou ouvrez un fichier texte avec
{{ui:buttons.openTextFile}}. L’outil nomme le type d’après les octets, par exemple un PDF d’après son en-tête `%PDF-`,
propose un {{ui:options.fileName}} avec la bonne extension, et {{ui:buttons.saveFile}} enregistre le fichier. Le
paramètre `name` ou `filename` d’une URI de données devient le nom du fichier.

### Comment sait-il de quel type de fichier il s’agit ? {#faq.type}

D’après les octets, pas d’après le nom : les premiers octets de la plupart des formats sont une signature fixe. Les
archives comme DOCX, XLSX, EPUB ou JAR se distinguent par le répertoire ZIP qu’elles contiennent ; les certificats et les
clés par leur structure ; SVG, HTML, XML, JSON et le texte brut par leur texte. Seulement quand les octets ne disent
rien, l’extension du fichier, ou le type que déclare une URI de données, le nomme. Un nom ou un type déclaré qui ne
correspond pas aux octets reçoit une note : un PDF appelé photo.png est un PDF. Des octets d’aucun type connu sont
{{ui:types.unknown}}.

### Est-il sûr de décoder un fichier qu’on m’a envoyé ? {#faq.safe}

L’outil n’affiche, n’exécute ni ne charge jamais ce qu’il décode : il nomme les octets et les enregistre comme un
téléchargement. Seul du texte peut être affiché, avec {{ui:buttons.showText}}, dans un champ en lecture seule. Le nom
proposé est nettoyé de tout ce qui pourrait dévier l’enregistrement vers un autre dossier ou se cacher dans un nom :
séparateurs de chemin, caractères de contrôle et invisibles, noms que Windows réserve. Ouvrir le fichier enregistré
relève de vous.

### Qu’est-ce qu’une URI de données ? {#faq.data-uri}

Un fichier écrit dans une adresse : `data:`, le type, `;base64,` et le Base64
([RFC 2397, section 3](https://www.rfc-editor.org/rfc/rfc2397.html#section-3)). Choisissez {{ui:options.dataUri}} dans
{{ui:options.output}}, et le type que l’outil a reconnu est placé devant ; vous pouvez le corriger dans
{{ui:options.type}}, où un type doit ressembler à `type/sous-type`. Une URI de données utilise toujours l’alphabet
standard avec remplissage et sans saut de ligne. Pour une image, {{tool:base64-image}} affiche aussi l’image.

### Pourquoi le Base64 est-il plus grand que le fichier ? {#faq.size}

Le Base64 écrit chaque groupe de 3 octets en 4 caractères
([RFC 4648, section 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)) : il est donc plus long d’environ un
tiers que le fichier, davantage avec les sauts de ligne ou le préfixe de l’URI de données. L’outil affiche les deux :
{{ui:facts.size}} et {{ui:facts.base64Length}}. Le PDF de 21 octets des étapes ci-dessus devient 28 caractères.

### Que signifient les messages d’erreur ? {#faq.messages}

Une erreur dans le Base64 donne la ligne et la colonne du premier caractère incorrect.

- Un caractère invalide, cité : il n’appartient à aucun des deux alphabets. Les espaces, les tabulations et les sauts de
  ligne sont ignorés ; un caractère invisible est désigné par son point de code.
- {{ui:errors.misplacedPadding}} : un `=` se trouve avant la fin, ou la longueur avec lui n’est pas un multiple de
  quatre.
- {{ui:errors.oneTooMany}} : il reste un caractère après les groupes de quatre : un caractère a donc été perdu ou ajouté
  lors de la copie ([RFC 4648, section 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)).
- {{ui:errors.noComma}} : la saisie commence par `data:`, mais rien ne sépare le type des données.
- {{ui:errors.pemBegin}} : la ligne BEGIN d’un bloc PEM est brisée
  ([RFC 7468, section 2](https://www.rfc-editor.org/rfc/rfc7468.html#section-2)).
- Ce texte PEM a besoin de sa ligne END, avec l’étiquette : le bloc est coupé avant sa ligne END, ou la ligne END porte
  une autre étiquette.
- {{ui:errors.address}}

### Peut-il décoder un certificat ou une clé PEM ? {#faq.pem}

Oui. D’un bloc PEM, l’outil prend le Base64 entre la ligne BEGIN et la ligne END
([RFC 7468, section 2](https://www.rfc-editor.org/rfc/rfc7468.html#section-2)), nomme ce que c’est, par exemple
{{ui:types.x509}} ou {{ui:types.pkcs8}}, et enregistre les octets ; l’étiquette donne le nom du fichier. Une clé privée
n’est jamais gardée dans l’historique. {{tool:x509}} lit les champs d’un certificat.

### Quelle taille de fichier accepte-t-il ? {#faq.limits}

Jusqu’à {{facts.limits.MAX_FILE_BYTES}} octets à encoder, et un fichier texte de Base64 de
{{facts.limits.MAX_TEXT_BYTES}} octets au plus à décoder. Un gros fichier est lu par morceaux dans un worker en
arrière-plan, si bien que la page continue de répondre, et {{ui:buttons.cancel}} l’arrête. Du Base64 collé de
{{facts.limits.LIVE_CHARS}} caractères au plus est décodé à chaque modification. Un résultat trop long pour le
presse-papiers est enregistré comme fichier texte avec {{ui:buttons.save}}.

### Quelles normes suit-il ? {#faq.standards}

[RFC 4648](https://www.rfc-editor.org/rfc/rfc4648.html) pour le Base64 (section 4) et le base64url (section 5),
[RFC 2397](https://www.rfc-editor.org/rfc/rfc2397.html) pour les URI de données et
[RFC 7468](https://www.rfc-editor.org/rfc/rfc7468.html) pour les blocs PEM.

## Outils liés {#related}

{{facts.related}}

{{facts.checked}}
