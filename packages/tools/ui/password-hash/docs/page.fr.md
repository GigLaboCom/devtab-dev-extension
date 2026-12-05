---
title: 'Hash de mot de passe : créer et vérifier'
description: 'Créez et vérifiez des hashs de mot de passe bcrypt, Argon2, scrypt et PBKDF2 avec les coûts recommandés, et lisez ce que dit un hash. Rien ne quitte l’onglet.'
draft: true
keywords: [générateur bcrypt, générateur de hash argon2, vérifier bcrypt, hash de mot de passe, générateur htpasswd, scrypt, pbkdf2, bcrypt generator]
params:
  keyphrases: [générateur bcrypt, générateur de hash argon2, vérificateur de hash de mot de passe]
---

# Générateur et vérificateur de hash de mot de passe

{{facts.summary}}

{{media.demo}}

L’outil Hash de mot de passe crée les chaînes de hash que les programmes stockent pour les mots de passe : bcrypt,
Argon2, scrypt et PBKDF2, aux formats des chaînes PHC, de Django, de passlib et d’htpasswd. Il vérifie aussi un mot de
passe par rapport à un hash, et dit avec quel algorithme, quels paramètres et quel sel le hash a été fait.

Il fonctionne dans l’onglet du navigateur, hors ligne. Le mot de passe n’est jamais envoyé ailleurs ni gardé.

## Comment ça marche {#how}

En mode {{ui:mode.hash}}, saisissez le mot de passe, choisissez l’{{ui:fields.algorithm}} et appuyez sur
{{ui:buttons.hash}}. Le coût part de la recommandation d’aujourd’hui pour l’algorithme, que la ligne sous les champs
nomme ; un coût plus bas est signalé, et {{ui:buttons.useRecommended}} ramène la recommandation. Le sel est aléatoire
sauf si vous donnez le vôtre. Le hash est calculé dans un worker en arrière-plan, la page reste donc réactive ; un hash
lent peut être arrêté avec {{ui:buttons.cancel}}.

En mode {{ui:mode.verify}}, collez un hash et saisissez le mot de passe. L’outil lit aussitôt le hash : l’algorithme, le
format, les paramètres et le sel, avec un avertissement quand le coût est sous le minimum d’aujourd’hui.
{{ui:buttons.verify}} dit si le mot de passe donne ce hash.

Pour Argon2, une {{ui:fields.secretKey}} peut être ajoutée. Elle n’est pas écrite dans la chaîne de hash : la
vérification exige donc la même clé de nouveau.

## Pas à pas {#steps}

### Hasher un mot de passe, puis le vérifier {#tour.main}

1. Saisissez un mot de passe. Le coût est le coût recommandé. {#step.main.password}
2. {{ui:buttons.hash}} le crée avec un sel aléatoire. {#step.main.hash}
3. En mode {{ui:mode.verify}}, l’outil lit le hash. {#step.main.verify}
4. {{ui:buttons.verify}} dit que le mot de passe correspond. {#step.main.check}

### Un mot de passe erroné {#tour.wrong}

1. Choisissez {{ui:mode.verify}}. {#step.wrong.mode}
2. Collez le hash : l’outil nomme son algorithme et ses paramètres. {#step.wrong.hash}
3. Saisissez un mot de passe. {#step.wrong.password}
4. {{ui:run.noMatch}} Une clé secrète Argon2 manquante donne la même chose. {#step.wrong.check}

### Un coût hors des limites {#tour.cost}

{{media.shot.too-much-memory}}

1. Une mémoire hors limite est refusée, {{ui:buttons.hash}} attend. {#step.cost.memory}
2. {{ui:buttons.useRecommended}} ramène le coût recommandé. {#step.cost.recommended}

## Réglages {#settings}

{{facts.settings}}

- {{ui:mode.hash}} crée un hash ; {{ui:mode.verify}} vérifie un mot de passe par rapport à un hash. {#setting.mode}
- L’algorithme d’un nouveau hash. Argon2id est celui à choisir pour de nouveaux systèmes ; les autres sont là pour
  correspondre à des systèmes existants. {#setting.algorithm}
- La mémoire d’Argon2, en Kio. {#setting.argon2Memory}
- Le nombre de passes d’Argon2 sur la mémoire. {#setting.argon2Iterations}
- Le nombre de voies (lanes) d’Argon2. {#setting.argon2Parallelism}
- Le coût de bcrypt : chaque cran double le travail. {#setting.bcryptCost}
- Le coût de scrypt : N est 2 à cette puissance. {#setting.scryptLogN}
- La taille de bloc de scrypt. {#setting.scryptR}
- Le parallélisme de scrypt. {#setting.scryptP}
- Les itérations de PBKDF2-SHA256. {#setting.pbkdf2Sha256Iterations}
- Les itérations de PBKDF2-SHA512. {#setting.pbkdf2Sha512Iterations}
- Comment le hash est écrit : les formats que l’algorithme choisi offre. {#setting.format}
- Comment votre propre sel est écrit. {#setting.saltFormat}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Depuis le nouvel onglet {#new-tab}

{{facts.newTab}}

## Questions et réponses {#faq}

### Un hash bcrypt ou Argon2 peut-il être déchiffré ? {#faq.decrypt}

Non. Un hash de mot de passe n’est pas un chiffrement : aucune clé ne le retransforme en mot de passe. La seule façon de
vérifier un mot de passe est de le hasher de nouveau avec le sel et les paramètres écrits dans le hash et de comparer
les résultats, et c’est ce que fait {{ui:mode.verify}} : {{ui:run.verdictMatch}} ou {{ui:run.verdictNoMatch}}

### Pourquoi le même mot de passe donne-t-il un hash différent à chaque fois ? {#faq.salt}

Chaque nouveau hash reçoit un nouveau sel aléatoire, et le sel est écrit dans la chaîne de hash, avec l’algorithme et
les paramètres. Deux hashs d’un même mot de passe diffèrent donc, et chacun se vérifie quand même : {{ui:mode.verify}}
lit le sel et les paramètres dans le hash. Le sel est aléatoire sauf si vous donnez le vôtre.

### Quel algorithme choisir ? {#faq.algorithm}

Pour un nouveau système, Argon2id, la variante principale d’Argon2
([RFC 9106](https://www.rfc-editor.org/rfc/rfc9106.html#section-3.1)). {{ui:weaknesses.argon2i}}
{{ui:weaknesses.argon2d}} bcrypt, scrypt ([RFC 7914](https://www.rfc-editor.org/rfc/rfc7914.html)) et PBKDF2
([RFC 8018, section 5.2](https://www.rfc-editor.org/rfc/rfc8018.html#section-5.2)) sont là pour correspondre aux
systèmes qui les utilisent déjà. La ligne sous les champs donne les paramètres recommandés de chacun, et l’outil
avertit sous le minimum :

- {{ui:recommendations.argon2id}}
- {{ui:recommendations.bcrypt}}
- {{ui:recommendations.scrypt}}
- {{ui:recommendations.pbkdf2-sha256}}

### Pourquoi bcrypt ignore-t-il la fin d’un long mot de passe ? {#faq.bcrypt72}

bcrypt ne lit que les 72 premiers octets d’un mot de passe, comptés en UTF-8, où une lettre hors ASCII en prend de deux
à quatre ([RFC 3629](https://www.rfc-editor.org/rfc/rfc3629.html)). Un mot de passe plus long donne le même hash que
ses 72 premiers octets, et l’outil le dit sous le champ. bcrypt s’arrête aussi à un caractère NUL :
{{ui:errors.nulNote}} Argon2, scrypt et PBKDF2 lisent le mot de passe entier.

### Que signifient $2a$, $2b$ et $2y$ ? {#faq.prefix}

Ce sont des versions du préfixe crypt modulaire de bcrypt. Pour un mot de passe en UTF-8 elles donnent le même hash,
l’outil vérifie donc les trois, et écrit un nouveau hash en `$2b$` ou `$2y$`, ce que choisit {{ui:fields.format}} ; la
ligne htpasswd utilise `$2y$`. {{ui:hashErrors.bcrypt2x}} Un hash bcrypt fait 60 caractères.

### Qu’est-ce que la clé secrète (pepper) ? {#faq.pepper}

Un second secret qu’Argon2 mélange au hash, sa valeur secrète K
([RFC 9106, section 3.1](https://www.rfc-editor.org/rfc/rfc9106.html#section-3.1)), gardé à part des hashs.
{{ui:errors.secretNote}} Quand un hash Argon2 ne correspond pas, l’outil ajoute : {{ui:errors.secretUnknown}}

### Que signifient les messages en mode {{ui:mode.verify}} ? {#faq.messages}

- {{ui:hashErrors.unknown}}
- Un simple condensé MD5, SHA-1 ou SHA-2 en hex, comme les 64 chiffres d’un SHA-256 : ce n’est pas un hash de mot de
  passe, et {{tool:hash}} le compare.
- Les hashs MD5-crypt (`$1$`) et Apache MD5 (`$apr1$`) sont nommés comme des schémas MD5 obsolètes et ne sont pas pris
  en charge.
- {{ui:hashErrors.argon2V16}}
- {{ui:hashErrors.argon2KeyId}}
- Un hash qui ressemble à du bcrypt, Argon2, scrypt ou PBKDF2 mais ne peut pas être lu : le message nomme ce qui ne va
  pas, comme {{ui:problems.bcryptLength}} ou {{ui:problems.argon2Params}}.

### Pourquoi le hashage prend-il si longtemps ? {#faq.slow}

Exprès : un hash de mot de passe est rendu lent pour que deviner des mots de passe soit lent aussi
([RFC 8018, section 4.2](https://www.rfc-editor.org/rfc/rfc8018.html#section-4.2)). Le coût de bcrypt double le travail à
chaque cran ; Argon2 et scrypt prennent aussi de la mémoire. Le hash est calculé dans un worker en arrière-plan, la page
reste donc réactive, et {{ui:buttons.cancel}} l’arrête. Des paramètres qui prendraient trop de temps sont refusés, et si
le navigateur ne peut pas donner la mémoire : {{ui:run.noMemory}}

### Mon mot de passe est-il envoyé quelque part ou gardé ? {#faq.sent}

Non. {{ui:kept.always}} Le code de l’outil ne fait aucune requête réseau, et il fonctionne hors ligne. Avec Pro,
l’historique garde les hashs que vous créez ou vérifiez, seulement chiffrés, et jamais le mot de passe ni la clé
secrète.

### Quelle longueur de mot de passe, de sel ou de hash peut-il prendre ? {#faq.limits}

Un mot de passe jusqu’à {{facts.limits.MAX_PASSWORD_BYTES}} octets, un sel jusqu’à {{facts.limits.MAX_SALT_BYTES}}
octets, une clé secrète jusqu’à {{facts.limits.MAX_SECRET_BYTES}} octets, et un hash jusqu’à
{{facts.limits.MAX_HASH_CHARS}} caractères.

## Outils liés {#related}

{{facts.related}}

{{facts.checked}}
