---
title: Calculateur de sous-réseau IPv4 et IPv6
description: 'Calculez réseau, masque, plage et nombre d’hôtes d’un bloc CIDR IPv4 ou IPv6, divisez-le, associez des adresses et résumez des listes, hors ligne.'
draft: true
keywords: [calculateur de sous-réseau, calculateur cidr, sous-réseau ip, calculateur de masque de réseau, sous-réseau ipv6, diviser un sous-réseau, résumer des cidr, subnet calculator]
params:
  keyphrases: [calculateur de sous-réseau, calculateur cidr]
---

# Calculateur de sous-réseau pour IPv4 et IPv6

{{facts.summary}}

{{media.demo}}

Le calculateur de sous-réseau lit un bloc IPv4 ou IPv6 et montre ce qu’il contient : le réseau, le masque de réseau et le
masque générique, la première et la dernière adresse, l’adresse de diffusion, les hôtes utilisables et les bits en
binaire. Il divise un bloc en blocs plus petits, dit dans quel bloc tombe chaque adresse d’une liste, et transforme une
liste de blocs et de plages en le moins de blocs possible qui les couvrent.

Une adresse n’est ici qu’un nombre : l’outil fonctionne hors ligne dans l’onglet du navigateur, rien n’est envoyé et
rien n’est recherché.

## Comment ça marche {#how}

Choisissez une tâche dans {{ui:tasks.label}}. Dans {{ui:tasks.explain}}, saisissez un bloc dans {{ui:fields.block}} : un
bloc CIDR, une adresse avec un masque de réseau ou un masque générique, ou une adresse seule. Les lignes suivent chaque
modification, chacune avec son propre bouton de copie. Une adresse dont des bits d’hôte sont à 1 est lue comme son
bloc, et une note sous le champ le dit.

{{ui:tasks.split}} garde le même bloc et le divise par une nouvelle longueur de préfixe ou par un nombre de
sous-réseaux. Le tableau est paginé, et une division jusqu’à {{facts.limits.MAX_COPY_ROWS}} sous-réseaux peut être
copiée en entier. {{ui:tasks.match}} prend une liste d’adresses et une liste de blocs et donne à chaque adresse le bloc
le plus étroit qui la contient. {{ui:tasks.summarize}} fusionne des blocs, des adresses et des plages en le moins de
blocs possible.

Une liste jusqu’à {{facts.limits.LIVE_ENTRIES}} entrées est calculée à chaque modification. Une plus longue est traitée
dans un worker en arrière-plan un instant après la fin de la saisie, la page reste donc réactive.

## Pas à pas {#steps}

### Expliquer un bloc et le diviser {#tour.main}

1. Collez une adresse avec son préfixe : son bloc est expliqué. {#step.main.paste}
2. {{ui:tasks.split}} garde le bloc. {#step.main.split}
3. Un nouveau préfixe de 24 le coupe en quatre sous-réseaux. {#step.main.prefix}
4. {{ui:split.copySubnets}} les copie. {#step.main.copy}

### Diviser en un nombre de sous-réseaux {#tour.count}

1. {{ui:fields.byCount}} demande combien de sous-réseaux il vous faut. {#step.count.by}
2. Pour trois, le bloc est coupé en quatre égaux : la puissance de deux la plus proche. {#step.count.number}

### Associer des adresses à des blocs {#tour.match}

1. Collez les adresses, une par ligne. {#step.match.addresses}
2. Collez les blocs : chaque adresse reçoit le bloc le plus étroit qui la contient. {#step.match.blocks}
3. {{ui:match.copyOutside}} copie les adresses qui ne sont dans aucun bloc. {#step.match.outside}

### Résumer une liste {#tour.summarize}

1. Collez des blocs, un par ligne : les voisins sont fusionnés en un seul. {#step.summarize.list}
2. {{ui:summarize.copyAll}} copie le résultat. {#step.summarize.copy}

## Réglages {#settings}

{{facts.settings}}

- La tâche avec laquelle l’outil s’ouvre : celle que vous avez utilisée en dernier. {#setting.task}
- Comment {{ui:tasks.split}} divise un bloc : en sous-réseaux d’une nouvelle longueur de préfixe, ou en au moins un
  nombre de sous-réseaux. {#setting.by}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Depuis le nouvel onglet {#new-tab}

{{facts.newTab}}

## Questions et réponses {#faq}

### Combien d’hôtes utilisables y a-t-il dans un sous-réseau ? {#faq.hosts}

Un bloc de longueur de préfixe n a 2^(32 − n) adresses IPv4, ou 2^(128 − n) adresses IPv6. Dans {{ui:tasks.explain}},
{{ui:rows.addresses}} donne le nombre exactement, et {{ui:rows.hostCount}} donne les hôtes utilisables avec la règle
dessous :

- IPv4 : {{ui:explain.hostsAllBut4}} Un /24 a 256 adresses et 254 hôtes utilisables, un /30 en a 4 et 2.
- Un /31 : {{ui:explain.hostsPointToPoint4}} ([RFC 3021, section 2](https://www.rfc-editor.org/rfc/rfc3021.html#section-2))
- Un /32 ou un /128 : {{ui:explain.hostsOne}}
- IPv6 : {{ui:explain.hostsAllBut6}} ([RFC 4291, section 2.6.1](https://www.rfc-editor.org/rfc/rfc4291.html#section-2.6.1))
- Un /127 : {{ui:explain.hostsPointToPoint6}} ([RFC 6164, section 5](https://www.rfc-editor.org/rfc/rfc6164.html#section-5))

Un /64 IPv6 a 2^64 adresses. Un bloc plus court que /64 montre aussi {{ui:rows.networks64}} : combien de réseaux /64 il
contient.

### Que sont les adresses de réseau et de diffusion ? {#faq.broadcast}

L’adresse de réseau est la première adresse du bloc, avec chaque bit d’hôte à 0 ; l’outil la montre dans
{{ui:rows.network}} avec la longueur du préfixe, et dans {{ui:rows.first}}. L’adresse de diffusion d’un bloc IPv4 est la
dernière adresse, avec chaque bit d’hôte à 1, montrée aussi dans {{ui:rows.last}}. Un /31 et un /32 n’en ont pas. Pour
un /31, la ligne dit {{ui:explain.noBroadcast31}} Pour un /32 : {{ui:explain.noBroadcast32}} IPv6 n’a pas d’adresse de
diffusion : un bloc IPv6 n’a donc pas une telle ligne.

### Comment transformer un bloc CIDR en plage d’adresses, et une plage en blocs ? {#faq.range}

La plage d’un bloc est sa {{ui:rows.first}} et sa {{ui:rows.last}} dans {{ui:tasks.explain}} ; {{ui:rows.hosts}} donne
la plage qu’un hôte peut prendre. Dans l’autre sens, écrivez la plage sous la forme `a - b` dans
{{ui:tasks.summarize}} : il donne le moins de blocs CIDR qui couvrent exactement ces adresses. Une plage saisie dans
{{ui:fields.block}} reçoit {{ui:messages.rangeNotBlock}} {{ui:fields.summarizeRange}} vous y emmène.
{{ui:tasks.summarize}} fusionne aussi toute une liste : blocs, adresses et plages, un par ligne ou séparés par des
virgules ; ceux qui se chevauchent ou se touchent deviennent un seul, et IPv4 et IPv6 sont résumés à part.

### Qu’est-ce qu’un masque générique ? {#faq.wildcard}

Un masque de réseau retourné : des zéros pour les bits de réseau, des uns pour les bits d’hôte, comme l’écrit Cisco. Le
masque générique d’un /24 (255.255.255.0) est 0.0.0.255. {{ui:tasks.explain}} montre {{ui:rows.wildcard}} pour chaque
bloc IPv4. Dans {{ui:fields.block}}, vous pouvez donner l’un ou l’autre masque après l’adresse : des uns puis des
zéros est lu comme un masque de réseau, des zéros puis des uns comme un masque générique, et une note dit lequel. Un
masque qui n’est ni l’un ni l’autre, comme 255.0.255.0, est refusé comme non contigu. Deux masques lisibles dans les deux
sens sont pris comme des masques de réseau, avec une note, comme
{{logic:0.0.0.0 is read as a netmask (/0). As a wildcard mask (Cisco) it would mean one address: write /32 for that.}}

### Une adresse est-elle privée ou publique ? {#faq.private}

{{ui:rows.kind}} nomme l’entrée la plus étroite des registres d’adresses de l’IANA qui contient le bloc, comme ceux à
usage spécial ([IPv4](https://www.iana.org/assignments/iana-ipv4-special-registry),
[IPv6](https://www.iana.org/assignments/iana-ipv6-special-registry)), avec sa RFC et si le registre la marque comme
joignable globalement. 10.0.0.0/8, 172.16.0.0/12 et 192.168.0.0/16 sont {{logic:Private-Use}}
([RFC 1918, section 3](https://www.rfc-editor.org/rfc/rfc1918.html#section-3)) ; 100.64.0.0/10 est
{{logic:Shared Address Space (carrier-grade NAT)}} ; fc00::/7 est {{logic:Unique-Local}}. Un bloc IPv4 dans aucune plage
spéciale est {{logic:Global unicast}}, et un bloc qui contient des plages spéciales sans être entièrement dans l’une est
{{logic:Mixed}}. Les registres sont copiés dans l’outil, tels que lus le {{logic:2026-11-22}} : rien n’est recherché.

### Pourquoi dit-il que des bits d’hôte sont à 1 ? {#faq.host-bits}

`10.0.12.5/22` est une adresse à l’intérieur d’un bloc, pas le bloc : ses bits d’hôte ne sont pas tous à 0. L’outil les
efface, explique le bloc `10.0.12.0/22`, et une note sous {{ui:fields.block}} dit comment il l’a lu. L’adresse que vous
avez saisie garde sa propre ligne {{ui:rows.address}}, et {{ui:rows.binary}} montre ses bits. Dans une liste, de telles
lignes sont lues de la même façon, avec une seule note pour toutes.

### Quels formats puis-je saisir, et pourquoi 010.0.0.1 est-il refusé ? {#faq.formats}

{{ui:fields.blockHint}} Un bloc IPv6 ne prend qu’une longueur de préfixe :
{{logic:An IPv6 block takes a prefix length (/48), not a mask.}} Une adresse IPv6 peut être écrite sous toute forme de la
[RFC 4291, section 2.2](https://www.rfc-editor.org/rfc/rfc4291.html#section-2.2), et peut porter un indice de zone après
`%` ([RFC 4007, section 11](https://www.rfc-editor.org/rfc/rfc4007.html#section-11)) ; entre crochets, la zone s’écrit
`%25` ([RFC 6874, section 2](https://www.rfc-editor.org/rfc/rfc6874.html#section-2)). Un port après une adresse
(`192.0.2.1:443`, `[2001:db8::1]:443`) est vérifié et mis de côté, avec une note.

IPv4 est lu comme quatre parties décimales de 0 à 255, rien d’autre. Les anciennes formes que des programmes lisent
différemment sont refusées, et le message dit ce qu’un tel programme en ferait : une partie avec un zéro initial, que
[`inet_addr`](https://pubs.opengroup.org/onlinepubs/9799919799/functions/inet_addr.html) lit en octal (`010.0.0.1` peut
être 10.0.0.1 ou 8.0.0.1) ; une partie hexadécimale (`0x0a`) ; une adresse de deux ou trois parties, où des zéros sont
ajoutés (`10.1` se lit 10.0.0.1) ; un nombre seul. Le message nomme la colonne de l’erreur (dans une liste, la ligne).

### Quelle différence entre {{ui:tasks.split}} et {{ui:tasks.match}} ? {#faq.modes}

{{ui:tasks.split}} coupe le bloc de {{ui:fields.block}} en sous-réseaux égaux. Par {{ui:fields.byPrefix}}, un /22
divisé en /24 donne quatre sous-réseaux /24. Par {{ui:fields.byCount}}, l’outil prend la puissance de deux suivante :
trois sous-réseaux en donnent quatre, et la ligne de résumé dit combien sont en trop. {{ui:tasks.match}} prend une liste
d’adresses et une liste de blocs, et donne à chaque adresse le bloc le plus étroit qui la contient, comme un routeur
choisit le préfixe le plus long ; {{ui:tables.inBlocks}} dit combien de blocs la contiennent. Une adresse IPv4 ne
correspond qu’à des blocs IPv4 : `::ffff:10.0.0.1` est une adresse IPv6 et n’est pas dans 10.0.0.0/8.

### Quelle taille de liste peut-il prendre ? {#faq.limits}

{{ui:fields.block}} prend jusqu’à {{facts.limits.MAX_FIELD}} caractères. Une liste de {{ui:tasks.match}} ou de
{{ui:tasks.summarize}} prend jusqu’à {{facts.limits.MAX_ENTRIES}} entrées et {{facts.limits.MAX_LIST_CHARS}} caractères ;
au-delà l’outil dit {{ui:lists.tooMany max=MAX_ENTRIES}} ou {{ui:lists.tooLong max=MAX_LIST_CHARS}} Jusqu’à
{{facts.limits.LIVE_ENTRIES}} entrées sont calculées à chaque modification ; une liste plus longue va à un worker en
arrière-plan, la page reste donc réactive. Une division de toute taille est montrée page par page, et jusqu’à
{{facts.limits.MAX_COPY_ROWS}} sous-réseaux peuvent être copiés d’un coup.

### Fonctionne-t-il hors ligne ? Quelque chose est-il envoyé ? {#faq.sent}

Oui, il fonctionne hors ligne, et rien n’est envoyé : chaque calcul se fait dans l’onglet du navigateur, et le code de
l’outil ne fait aucune requête réseau. {{ui:rows.reverse}} est seulement écrit : {{ui:explain.reverseNote}} Avec Pro,
l’historique garde dans ce navigateur les blocs et les listes sur lesquels vous travaillez, en clair : un mot de passe
principal ne les chiffre pas.

## Outils liés {#related}

{{facts.related}}

{{facts.checked}}
