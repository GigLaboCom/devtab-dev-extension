---
title: 'De curl au code : fetch, Python, Go et plus'
description: 'Transformez une commande curl en code pour fetch, axios, Python, Java, C#, PHP, Go, Rust et d’autres clients. Elle est lue dans l’onglet, jamais exécutée.'
draft: true
keywords: [curl vers code, convertisseur curl, curl en python, curl en fetch, curl en go, copier en curl, curl to code]
params:
  keyphrases: [curl vers code, convertisseur curl]
---

# Convertir curl en code pour fetch, Python, Go et plus

{{facts.summary}}

{{media.demo}}

cURL to Code prend une commande curl, issue de « Copier au format cURL » dans les outils de développement du
navigateur, de la documentation d’une API ou d’un terminal, et écrit du code qui envoie la même requête : la méthode,
l’adresse, les en-têtes, le corps, les identifiants et le délai. Ce que le client choisi ne peut pas exprimer n’est pas
perdu en silence : une liste sous le code dit ce qui a été laissé de côté.

La commande est seulement lue. Rien n’est envoyé, aucune adresse n’est ouverte, et le code n’est jamais exécuté.

## Comment ça marche {#how}

Collez une commande dans {{ui:panes.command}}. Le code apparaît dans {{ui:panes.code}} au fil de la frappe, pour le
client choisi dans {{ui:options.target}}. L’outil lit la commande comme le ferait un shell : guillemets simples et
doubles, chaînes `$'…'`, lignes continuées par une barre oblique inverse, et les accents circonflexes d’une commande
copiée pour `cmd` de Windows.

Quand la commande ne peut pas être lue, la ligne dessous donne la ligne et la colonne du problème ; appuyez dessus pour
y placer le curseur. Quand le code contient un mot de passe ou un jeton venant de la commande, une note sous le code
le dit.

Une commande jusqu’à {{facts.limits.LIVE_INPUT}} caractères est convertie à chaque modification. Une plus grande attend
{{ui:buttons.convert}} (Ctrl+Entrée) et est convertie dans un worker en arrière-plan.

## Pas à pas {#steps}

### Transformer une requête en code {#tour.main}

1. Collez une commande curl : la même requête apparaît en code JavaScript fetch. {#step.main.paste}
2. Choisissez Python (requests) dans {{ui:options.target}} : la requête en Python. {#step.main.python}
3. {{kit:copy.copy}} copie le code. {#step.main.copy}

### Variables du shell et identifiants {#tour.variables}

{{media.shot.variables}}

1. Une variable du shell reste telle qu’écrite, et une note signale des identifiants. {#step.variables.paste}

### Pas une commande curl {#tour.error}

1. Une commande qui n’est pas curl est refusée, et le code reste vide. {#step.error.paste}

## Réglages {#settings}

{{facts.settings}}

- Le langage et le client HTTP pour lesquels le code est écrit. {#setting.target}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Depuis le nouvel onglet {#new-tab}

{{facts.newTab}}

## Questions et réponses {#faq}

### Peut-on coller sans risque une commande avec un jeton ou des cookies ? {#faq.safe}

La commande reste dans l’onglet : l’outil la lit seulement, n’envoie jamais la requête, n’ouvre jamais l’adresse et
n’exécute jamais le code, et son propre code ne fait aucune requête réseau : il fonctionne donc hors ligne. Quand le
code contient des identifiants de la commande, d’un en-tête `Authorization`, `Cookie` ou `Proxy-Authorization` ou de
`-u`, une note dessous dit {{ui:credentials.note}} Les avertissements sous le code ne répètent jamais un mot de passe
ni la valeur d’un tel en-tête. Avec Pro, l’historique ne garde les commandes et leur code que chiffrés par un mot de
passe principal ; sans mot de passe principal déverrouillé, les commandes ne sont pas conservées.

### Quels langages et clients peut-il écrire ? {#faq.targets}

Dix-sept, choisis dans {{ui:options.target}} : {{logic:JavaScript (fetch)}}, {{logic:Node.js (fetch)}},
{{logic:Node.js (axios)}}, {{logic:Python (requests)}}, {{logic:Python (http.client)}}, {{logic:HTTPie}}, {{logic:wget}},
{{logic:Java (HttpClient)}}, {{logic:C# (HttpClient)}}, {{logic:PHP (cURL)}},
{{logic:PowerShell (Invoke-WebRequest)}}, {{logic:Go (net/http)}}, {{logic:Rust (reqwest)}}, {{logic:Kotlin (OkHttp)}},
{{logic:Dart (http)}}, {{logic:Ruby (Net::HTTP)}} et {{logic:Swift (URLSession)}}. L’outil s’ouvre sur
{{facts.defaults.target}} et retient le dernier que vous avez choisi.

### Quelles options de curl traduit-il ? {#faq.options}

Celles qui font la requête ([manuel de curl](https://curl.se/docs/manpage.html)) : la méthode (`-X`, `-G`, `-I`), les
en-têtes (`-H`, `-A`, `-e`, `-b`, `--oauth2-bearer`), le corps (`-d`, `--data-raw`, `--data-binary`,
`--data-urlencode`, `--json`, `-F`, `--form-string`, `-T`), les identifiants (`-u`), `-k`, `-m`, `--compressed` et `-L`.
`-u user:password` est envoyé comme identifiants Basic dans un en-tête `Authorization`
([RFC 7617, section 2](https://www.rfc-editor.org/rfc/rfc7617.html#section-2)), chaque client à sa façon. Les options
qui ne changent que ce que curl affiche lui-même, comme `-s`, `-v`, `-i` ou `-o`, sont abandonnées sans un mot. Toute
autre option que curl connaît, comme un proxy ou un certificat client, est nommée sous le code comme non traduite, et
une option que curl ne connaît pas est nommée comme inconnue.

### Pourquoi le code envoie-t-il POST alors que la commande n’a pas de -X ? {#faq.method}

Parce que curl le fait. `-d` et ses semblables envoient les données avec POST et le type
`application/x-www-form-urlencoded` ([manuel de curl, -d](https://curl.se/docs/manpage.html#-d)) ; plusieurs `-d` sont
joints par `&`. `--json` ajoute les en-têtes `Content-Type` et `Accept` pour `application/json`
([--json](https://curl.se/docs/manpage.html#--json)). `-F` envoie du `multipart/form-data`
([-F](https://curl.se/docs/manpage.html#-F)) ; le client écrit ce type lui-même, avec sa frontière, donc un
`Content-Type` de la commande est laissé de côté : {{ui:warnings.contentTypeLeftOut}} `-G` met les données dans
l’adresse et envoie GET ([-G](https://curl.se/docs/manpage.html#-G)), `-I` envoie HEAD et `-T` PUT. Un en-tête ou une
méthode que vous donnez dans la commande l’emporte, comme dans curl. Une adresse sans schéma reçoit `http://`.

### Puis-je coller « Copier au format cURL » des outils de développement du navigateur ? {#faq.copy}

Oui, dans les deux formes. La forme bash, avec guillemets simples, chaînes `$'…'` et lignes continuées par une barre
oblique inverse, et la forme pour `cmd` de Windows, avec `^"` autour de chaque valeur et `^` en fin de ligne, donnent la
même requête. Une invite `$ ` devant et `curl.exe` sont acceptés aussi. Une telle commande porte souvent les cookies du
navigateur : avec {{logic:JavaScript (fetch)}} le code garde l’en-tête `Cookie`, et la liste sous le code dit qu’un
navigateur ne laisse pas fetch le définir
([en-têtes de requête interdits](https://developer.mozilla.org/en-US/docs/Glossary/Forbidden_request_header)) ; Node.js
le permet.

### Que deviennent les variables du shell comme $TOKEN ? {#faq.variables}

Elles ne sont pas développées, car rien n’est exécuté : {{ui:warnings.shellVariables}} Il en va de même pour `$(…)` et
pour `%NAME%` dans une commande pour `cmd` de Windows.

### Lit-il les fichiers désignés avec @ ? {#faq.files}

Non, l’outil ne lit jamais vos fichiers. Quand tout le corps est un fichier (`-d @data.json`, `--json @body.json`), qu’un
champ de formulaire est un fichier (`-F photo=@photo.png`) ou que `-T` en envoie un, le code lit ce fichier quand vous
l’exécutez. Avec {{logic:JavaScript (fetch)}} il dit {{logic:The code reads files with node:fs: run it in Node.}} Un
fichier que le code ne peut pas lire, comme l’entrée standard (`@-`), un fichier parmi d’autres parties `-d` ou un
fichier de cookies `-b`, est laissé de côté et nommé sous le code.

### Pourquoi manque-t-il quelque chose de ma commande dans le code ? {#faq.missing}

Tous les clients ne savent pas tout ce que curl fait, et l’outil le dit au lieu de l’abandonner : chaque option, en-tête
ou partie du corps qu’il n’a pas pu écrire est nommé dans une liste sous le code. Par exemple, `-k` désactive la
vérification des certificats en Python, Go et Rust, mais pour le fetch du navigateur la liste dit
{{logic:-k: fetch cannot skip certificate checks; left out.}} Avec {{logic:wget}} et un formulaire :
{{logic:wget cannot send a multipart form (-F); the form is left out.}}

### Que signifient les messages d’erreur ? {#faq.errors}

La ligne sous la commande donne la ligne et la colonne du problème ; appuyez dessus pour y placer le curseur.

- {{ui:errors.notCurl}} : le premier mot, après une invite `$ ` s’il y en a une, n’est pas `curl` ou `curl.exe`.
- {{ui:errors.noUrl}} : il n’y a pas d’adresse où envoyer la requête.
- {{ui:errors.unterminatedSingle}}, {{ui:errors.unterminatedDouble}} ou {{ui:errors.unterminatedAnsi}} : un guillemet
  est ouvert et jamais fermé, souvent parce que la commande a été coupée à la copie.
- Une option tout à la fin de la commande qui demande une valeur, comme `-H` sans rien derrière.

### Quelle taille de commande peut-il prendre ? {#faq.limits}

Jusqu’à {{facts.limits.MAX_INPUT}} caractères ; au-delà l’outil dit {{ui:status.tooLarge max=MAX_INPUT}} Jusqu’à
{{facts.limits.LIVE_INPUT}} caractères, le code suit chaque modification. Une commande plus grande dit
{{ui:status.large}} et est convertie dans un worker en arrière-plan, la page reste donc réactive.

## Outils liés {#related}

{{facts.related}}

{{facts.checked}}
