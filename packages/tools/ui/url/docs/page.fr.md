---
title: Encodeur, décodeur et analyseur d’URL
description: 'Encodez et décodez du texte en pourcentage, découpez une URL en parties et lisez ses paramètres de requête en tableau ou en JSON. Dans l’onglet, sans envoi.'
draft: true
keywords: [encodeur d’url, décodeur d’url, encodage en pourcentage, urlencode, analyseur d’url, analyseur de chaîne de requête, url encoder]
params:
  keyphrases: [encodeur d’url, décodeur d’url, analyseur d’url]
---

# Encodeur, décodeur et analyseur d’URL

{{facts.summary}}

{{media.demo}}

L’outil URL a trois modes. {{ui:options.encode}} encode du texte en pourcentage en UTF-8, {{ui:options.decode}}
retransforme `%XX` en caractères, et {{ui:options.parse}} découpe une URL en ses parties et liste les paramètres de sa
requête.

Il fonctionne dans l’onglet du navigateur, hors ligne. Rien de ce que vous saisissez ne devient un lien, et aucune
adresse n’est ouverte ni récupérée.

## Comment ça marche {#how}

En {{ui:options.encode}} et {{ui:options.decode}}, saisissez ou collez dans {{ui:panes.input}} ; {{ui:panes.result}}
change au fil de la frappe. {{ui:options.swap}} déplace le résultat dans l’entrée et bascule entre les deux modes. Au
décodage, un `%` qui n’est pas suivi de deux chiffres hex est laissé tel quel, et les octets qui ne sont pas de l’UTF-8
deviennent U+FFFD ; une ligne sous le résultat le dit.

En {{ui:options.parse}}, collez une URL dans {{ui:panes.url}}. L’outil la lit comme le fait le navigateur et montre
{{ui:parse.normalized}}, puis chaque partie avec son propre bouton de copie : un port par défaut est marqué, un chemin
encodé est aussi montré décodé. La requête est décodée en un tableau de noms et de valeurs, dans leur ordre ; un nom qui
se répète garde chaque valeur. {{ui:parse.copyJson}} copie les paramètres en JSON, avec les valeurs d’un nom répété dans
une liste. Un texte qui n’est pas une URL absolue est refusé avec la raison.

## Pas à pas {#steps}

### Analyser une URL {#tour.main}

1. Choisissez {{ui:options.parse}}. {#step.main.parse}
2. Collez une URL : chaque partie a sa propre ligne. {#step.main.paste}
3. La requête est décodée : une ligne par paramètre. {#step.main.query}
4. {{ui:parse.copyJson}} : un nom répété devient une liste. {#step.main.json}

### Encoder une URL {#tour.encode}

1. {{ui:options.styleComponent}} encode aussi les barres obliques et les deux-points : le résultat tient dans un
   paramètre de requête. {#step.encode.component}
2. {{ui:options.styleWhole}} les garde et encode le reste. {#step.encode.whole}

### Décoder une valeur de formulaire {#tour.decode}

{{media.shot.plus-as-space}}

1. {{ui:options.decode}} retransforme `%XX` en caractères. {#step.decode.mode}
2. Un signe plus reste un signe plus. {#step.decode.text}
3. Avec {{ui:options.plusAsSpace}}, les plus deviennent des espaces, comme dans un formulaire. {#step.decode.plus}

## Réglages {#settings}

{{facts.settings}}

- {{ui:options.encode}}, {{ui:options.decode}} ou {{ui:options.parse}}. {#setting.mode}
- Ce que {{ui:options.encode}} laisse tel quel. {{ui:options.styleComponent}} ne garde que les lettres, les chiffres et
  `-._~`, pour une valeur dans une URL. {{ui:options.styleForm}} écrit une espace `+`, comme le fait un formulaire.
  {{ui:options.styleWhole}} garde aussi les caractères qui construisent une URL, comme `:/?&=#`, et les `%XX` déjà
  présents. {#setting.style}
- En mode {{ui:options.decode}}, lit `+` comme une espace, comme dans les données d’un formulaire. {#setting.plusAsSpace}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Depuis le nouvel onglet {#new-tab}

{{facts.newTab}}

## Questions et réponses {#faq}

### Une espace doit-elle être %20 ou + ? {#faq.space}

`+` ne signifie une espace que dans les données de formulaire
([application/x-www-form-urlencoded](https://url.spec.whatwg.org/#application/x-www-form-urlencoded)), la façon dont
une chaîne de requête est d’ordinaire lue. Dans le chemin et le fragment, `+` est un signe plus et une espace est `%20`.
{{ui:options.styleComponent}} et {{ui:options.styleWhole}} écrivent une espace `%20`, {{ui:options.styleForm}} `+`.
{{ui:options.decode}} laisse `+` tel quel sauf si {{ui:options.plusAsSpace}} est activé ; un plus encodé, `%2B`, reste un
plus dans les deux cas. En {{ui:options.parse}}, les paramètres de la requête sont lus comme des données de formulaire,
`+` y est donc une espace ; dans le chemin et le fragment, il reste un plus.

### Est-ce encodeURIComponent ou encodeURI ? {#faq.builtins}

Cela dépend de {{ui:options.encodeAs}}. {{ui:options.styleComponent}} sert à une seule valeur, comme un paramètre de
requête ou un segment de chemin. Il est un peu plus strict que
[encodeURIComponent](https://tc39.es/ecma262/#sec-encodeuricomponent-uricomponent) : il encode aussi `!'()*`, que la
[RFC 3986](https://www.rfc-editor.org/rfc/rfc3986.html#section-2.2) réserve, et ne garde que les lettres, les chiffres
et `-._~` ([section 2.3](https://www.rfc-editor.org/rfc/rfc3986.html#section-2.3)). {{ui:options.styleWhole}} sert à une
adresse entière et donne ce que donne [encodeURI](https://tc39.es/ecma262/#sec-encodeuri-uri), sauf qu’il garde `[` et
`]`, dont un hôte IPv6 comme `[::1]` a besoin, et garde une séquence d’échappement déjà présente au lieu d’encoder de
nouveau son `%`. {{ui:options.styleForm}} donne ce qu’écrit `URLSearchParams`. Là où les fonctions intégrées lèvent une
erreur sur un caractère brisé (un substitut isolé), l’outil écrit le caractère de remplacement, `%EF%BF%BD`.

### Comment mettre un mot de passe avec @ ou : dans une URL ? {#faq.password}

Encodez le nom d’utilisateur et le mot de passe séparément avec {{ui:options.styleComponent}} : `@`, `:`, `/`, `?` et
`#` deviennent `%40`, `%3A`, `%2F`, `%3F` et `%23`, de sorte qu’un analyseur les lit comme une partie du mot de passe,
et non comme les caractères qui découpent l’URL ([RFC 3986, section 3.2.1](https://www.rfc-editor.org/rfc/rfc3986.html#section-3.2.1)).
{{ui:options.parse}} montre un tel mot de passe tel qu’écrit et décodé : `p%40ss` est `p@ss`. Une URL qui contient un nom
d’utilisateur ou un mot de passe n’est gardée dans l’historique que chiffrée, avec un mot de passe principal.

### Comment décoder une URL encodée deux fois ? {#faq.double}

{{ui:options.decode}} décode une fois : `%2541` donne `%41`, pas `A`, et `%2520` donne `%20`. Décoder plus d’une fois
peut transformer un `%` qui est une donnée en séquence d’échappement, ce contre quoi met en garde la
[RFC 3986, section 2.4](https://www.rfc-editor.org/rfc/rfc3986.html#section-2.4). Quand le texte a été encodé deux fois,
copiez le résultat dans l’entrée et décodez-le de nouveau. ({{ui:options.swap}} passe à {{ui:options.encode}}.)

### Pourquoi le texte décodé contient-il encore des signes % ou U+FFFD ? {#faq.notes}

Un `%` qui n’est pas suivi de deux chiffres hex, comme dans `100%` ou `%zz`, n’est pas une séquence d’échappement : il
est gardé tel qu’écrit, et une note sous le résultat compte de telles séquences. {{ui:messages.invalidUtf8}} signifie
que les séquences d’échappement se décodent en octets qui ne sont pas de l’UTF-8, comme `%E9` d’une page Latin-1 :
l’outil lit les octets comme de l’UTF-8 ([RFC 3986, section 2.5](https://www.rfc-editor.org/rfc/rfc3986.html#section-2.5))
et met U+FFFD, le caractère de remplacement, là où ils étaient.

### Pourquoi {{ui:options.parse}} refuse-t-il mon URL ? {#faq.refused}

- {{ui:errors.notAbsolute}} Un texte comme `example.com/path` ou `/relative/path` n’a pas de schéma, et l’outil n’a pas
  d’adresse de base pour le résoudre.
- {{ui:errors.notValid}} Le texte a un schéma, mais l’analyseur d’URL le refuse : une espace dans l’hôte, rien après
  `https://`, un port trop grand comme `99999`, une adresse IPv6 sans son `]` fermant ([URL Standard, URL
  parsing](https://url.spec.whatwg.org/#url-parsing)).
- {{ui:messages.removedWhitespace}} Ce n’est pas une erreur : une URL copiée sur plusieurs lignes continue de
  fonctionner, car le navigateur retire aussi les tabulations et les sauts de ligne.

### Quelles sont les parties d’une URL, et pourquoi l’{{ui:parse.normalized}} diffère-t-elle ? {#faq.parts}

{{ui:options.parse}} montre {{ui:parse.partNames.protocol}}, {{ui:parse.partNames.username}},
{{ui:parse.partNames.password}}, {{ui:parse.partNames.hostname}}, {{ui:parse.partNames.port}},
{{ui:parse.partNames.origin}}, {{ui:parse.partNames.pathname}}, {{ui:parse.partNames.search}} et
{{ui:parse.partNames.hash}}, chacune avec son propre bouton de copie. Il lit l’URL comme le fait le navigateur
([URL Standard](https://url.spec.whatwg.org/#url-parsing)) : l’URL normalisée est donc celle que le navigateur
utiliserait : le schéma et l’hôte en minuscules, un port par défaut comme `:443` retiré (la ligne du port dit
{{ui:parse.default}}), les segments `.` et `..` résolus, les barres obliques inverses changées en barres obliques, des
caractères comme une espace encodés, et un nom de domaine international écrit en Punycode : `münchen.de` devient
`xn--mnchen-3ya.de` ([IDNA](https://url.spec.whatwg.org/#idna)). La casse des séquences d’échappement est gardée telle
qu’écrite.

### Comment lit-il les paramètres de requête ? {#faq.query}

Chaque paire `name=value` devient une ligne, dans son ordre, décodée comme des données de formulaire ([URL
Standard](https://url.spec.whatwg.org/#urlencoded-parsing)) : `+` est une espace et `%XX` est décodé. Un nom qui se
répète garde chaque valeur. {{ui:parse.copyJson}} copie un objet dans lequel un tel nom contient une liste, et un nom sans
valeur contient une chaîne vide. Un `?` après `#` appartient au fragment : `#/route?x=1` ne donne donc aucun paramètre.
Jusqu’à {{facts.limits.MAX_PARAM_ROWS}} lignes sont montrées ; {{ui:parse.copyJson}} les copie toutes.

### Quelle longueur de texte peut-il prendre ? {#faq.limits}

{{ui:options.encode}} et {{ui:options.decode}} prennent jusqu’à {{facts.limits.MAX_INPUT}} caractères ; au-delà l’outil
dit {{ui:messages.tooLarge max=MAX_INPUT}} Jusqu’à {{facts.limits.LIVE_INPUT}} caractères, le résultat change au fil de
la frappe ; un texte plus long est traité un instant après la fin de la saisie. {{ui:options.parse}} prend jusqu’à
{{facts.limits.MAX_PARSE_INPUT}} caractères : {{ui:messages.tooLong max=MAX_PARSE_INPUT}}

### L’URL que je colle est-elle envoyée ou ouverte ? {#faq.sent}

Non. L’outil encode, décode et analyse dans l’onglet du navigateur, son code ne fait aucune requête réseau, et il
fonctionne hors ligne. Une URL est seulement analysée : elle n’est jamais ouverte, récupérée ni transformée en lien, et
le code `javascript:` qu’elle contient ne s’exécute pas. Avec Pro, l’historique garde ce sur quoi vous travaillez dans ce
navigateur. Une URL qui contient un nom d’utilisateur ou un mot de passe n’est gardée que chiffrée avec un mot de passe
principal, et pas du tout sans lui ; un jeton dans un paramètre de requête n’est pas reconnu et est gardé tel que saisi.

## Outils liés {#related}

{{facts.related}}

{{facts.checked}}
