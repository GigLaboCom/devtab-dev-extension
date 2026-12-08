---
title: Formater SQL pour 14 dialectes
description: 'Formater SQL pour la lecture : une clause par ligne, casse des mots-clés, indentation, 14 dialectes. Dans l’onglet, sans envoi de la requête.'
draft: true
keywords: [formater sql, formateur sql, formater du sql, embellir du sql, mise en forme sql, formateur postgresql, formateur mysql, sql formatter]
params:
  keyphrases: [formateur sql, formater du sql]
---

# Formater SQL en ligne : formateur pour 14 dialectes

{{facts.summary}}

{{media.demo}}

Le formateur SQL met une requête en page pour la lecture : chaque clause sur sa propre ligne, les colonnes et les
conditions indentées dessous, les mots-clés dans la casse que vous choisissez. Il tourne dans l’onglet du navigateur et
fonctionne hors ligne : la requête n’est jamais envoyée ailleurs, ce qui compte quand elle contient des noms, des
données ou un mot de passe.

Il change la mise en page et rien d’autre. Les commentaires restent où ils étaient, et les noms et les chaînes sont
gardés tels qu’écrits. Le formatage ne vérifie pas que la requête est valide : une requête que la base refuserait peut
quand même être mise en page.

## Comment ça marche {#how}

Collez ou saisissez une requête dans le champ à gauche, ou ouvrez un fichier `.sql` avec {{ui:options.openFile}}. La
requête formatée apparaît dans {{ui:panes.formatted}} un instant après la dernière modification. {{kit:copy.copy}} la
met dans le presse-papiers, {{ui:options.save}} l’enregistre comme fichier.

Choisissez le {{ui:options.dialect}} que parle votre base : le `::` de PostgreSQL, les accents graves de MySQL ou les
crochets de SQL Server sont des erreurs en {{ui:dialects.standard}}. Quand la requête ne s’analyse pas, le message
dessous donne la ligne et la colonne ; appuyez dessus pour y placer le curseur. Quand la syntaxe appartient à d’autres
dialectes, le message les nomme.

Le formatage s’exécute dans un worker en arrière-plan, la page reste donc réactive. Une requête jusqu’à
{{facts.limits.LIVE_INPUT}} caractères est formatée au fil de la frappe ; une plus grande attend {{ui:options.run}}
(Ctrl+Entrée). L’outil accepte jusqu’à {{facts.limits.MAX_INPUT}} caractères.

## Pas à pas {#steps}

### Formater une requête {#tour.main}

1. Collez une requête : une clause par ligne, aussitôt. {#step.main.paste}
2. {{ui:keywordCases.lower}} pour des mots-clés en minuscules. {#step.main.lower}
3. {{ui:layouts.tabularLeft}} aligne les mots-clés en colonne. {#step.main.layout}
4. {{kit:copy.copy}} copie le résultat. {#step.main.copy}

### Une parenthèse non fermée {#tour.unclosed}

1. Une parenthèse non fermée : le message donne la ligne et la colonne. {#step.unclosed.error}

### Choisir le dialecte {#tour.dialect}

{{media.shot.dialect-error}}

1. {{ui:dialects.standard}} n’a pas de `::` ; le message nomme les dialectes qui en ont. {#step.dialect.error}
2. Choisissez PostgreSQL dans {{ui:options.dialect}} : la requête est mise en page. {#step.dialect.choose}

## Réglages {#settings}

{{facts.settings}}

- Le dialecte SQL de la requête : quels mots-clés, guillemets et opérateurs le formateur connaît. {#setting.dialect}
- Comment les mots-clés et les types de données sont écrits. {{ui:keywordCases.preserve}} les garde tels que saisis. Les
  noms de tables, de colonnes et de fonctions ne sont jamais changés. {#setting.keywordCase}
- De combien chaque niveau est indenté : 2 ou 4 espaces, ou une tabulation. {{ui:indents.tab}} n’est pas proposée avec
  une disposition tabulaire, qui s’aligne avec des espaces. {#setting.indent}
- {{ui:layouts.standard}} met le contenu de chaque clause sur les lignes dessous. {{ui:layouts.tabularLeft}} et
  {{ui:layouts.tabularRight}} mettent les mots-clés dans une colonne à part, alignés à gauche ou à droite, et le contenu
  à côté. {#setting.layout}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Depuis le nouvel onglet {#new-tab}

{{facts.newTab}}

## Questions et réponses {#faq}

### Vérifie-t-il que mon SQL est valide ? {#faq.valid}

Non : {{ui:panes.notChecked}} Le formateur ne lit la requête que dans la mesure où il en a besoin pour la mettre en
page. Une requête que la base refuserait, avec une colonne qui n’existe pas ou même des mots qui ne sont pas du SQL, est
quand même mise en page. Seul ce qu’il ne peut pas lire dans le {{ui:options.dialect}} choisi l’arrête, avec un message
qui donne la ligne et la colonne.

### Que signifient les messages d’erreur ? {#faq.errors}

Chaque message commence par la ligne et la colonne ; appuyez dessus pour y placer le curseur.

- {{ui:errors.endsTooEarly}} : la requête s’arrête avant qu’une parenthèse, un `CASE` ou une instruction soit fermé.
- Un morceau inattendu de la requête, entre guillemets : le formateur ne peut pas le lire ici. Une parenthèse fermante de
  trop est `")"` ; un `CASE` sans `END` s’arrête au mot qui suit ; une chaîne sans son guillemet fermant est montrée à
  partir du guillemet.
- {{ui:errors.unclosedComment}} : un commentaire de bloc qui ne se ferme jamais.
- Des parenthèses imbriquées sur plus de {{facts.limits.MAX_NESTING}} niveaux sont refusées avant le formatage, qui
  prendrait trop de temps ; {{ui:errors.tooDeep}} est dit quand le formateur manque de pile sur une imbrication
  profonde.
- {{ui:errors.changed}} : le résultat différerait de votre requête par plus que des espaces, des sauts de ligne et la
  casse des mots-clés, il n’est donc pas montré.
- {{ui:messages.notUtf8}} Un fichier doit être en UTF-8.

### Pourquoi dit-il que le SQL standard n’a pas cette syntaxe ? {#faq.dialect}

{{ui:dialects.standard}} n’a la syntaxe d’aucune base en particulier. Quand la requête ne s’analyse pas là et montre un
signe d’un autre dialecte hors de ses chaînes et commentaires, le message nomme les dialectes à essayer :

- un accent grave : {{logic:MySQL}}, {{logic:MariaDB}}, {{logic:BigQuery}}, {{logic:Spark}}, {{logic:ClickHouse}} ;
- `::` : {{logic:PostgreSQL}}, {{logic:Redshift}}, {{logic:DuckDB}}, {{logic:Snowflake}} ;
- un nom entre crochets : {{logic:SQL Server}} ;
- `#` au début d’une ligne : {{logic:MySQL}}, {{logic:MariaDB}} ;
- `$1` : {{logic:PostgreSQL}}, {{logic:DuckDB}}.

Choisissez votre base dans {{ui:options.dialect}} et la requête est mise en page.

### Quels dialectes SQL prend-il en charge ? {#faq.dialects}

{{ui:dialects.standard}}, {{logic:PostgreSQL}}, {{logic:MySQL}}, {{logic:MariaDB}}, {{logic:SQLite}}, {{logic:SQL
Server}} (T-SQL), {{logic:Oracle PL/SQL}}, {{logic:BigQuery}}, {{logic:Snowflake}}, {{logic:Redshift}}, {{logic:Spark}},
{{logic:Trino}}, {{logic:DuckDB}} et {{logic:ClickHouse}} ; {{facts.defaults.dialect}} par défaut. Le dialecte décide
des guillemets, commentaires, opérateurs et mots-clés que le formateur connaît. `#`, par exemple, ouvre un commentaire
en {{logic:MySQL}}, {{logic:MariaDB}}, {{logic:BigQuery}} et {{logic:ClickHouse}}, est un opérateur en
{{logic:PostgreSQL}}, {{logic:SQL Server}} et {{logic:Redshift}}, et est une erreur ailleurs. Les paramètres de requête
restent tels qu’écrits : `?`, `:name`, `@name`, `$1`, ou le `{id:UInt32}` de {{logic:ClickHouse}}.

### Le formatage changera-t-il ma requête ? {#faq.changes}

Seulement sa mise en page et, sauf si vous choisissez {{ui:keywordCases.preserve}}, la casse des mots-clés et des types de
données. Les commentaires restent où ils étaient, un commentaire de bloc sur plusieurs lignes ressort octet pour octet,
et les chaînes, les noms entre guillemets et les nombres sont gardés tels qu’écrits. Les noms de tables, de colonnes et
de fonctions gardent leur casse. Avant que le résultat soit montré, il est comparé à votre requête mot à mot ; si
autre chose diffère, l’outil dit {{ui:errors.changed}} à la place. Les sauts de ligne du résultat sont des sauts de
ligne LF, alors qu’un saut de ligne dans une chaîne est gardé tel qu’il était.

### En quoi diffèrent les dispositions et la casse des mots-clés ? {#faq.modes}

{{ui:layouts.standard}}, par défaut, met chaque clause sur sa propre ligne et ses colonnes et conditions indentées
dessous. {{ui:layouts.tabularLeft}} et {{ui:layouts.tabularRight}} mettent les mots-clés dans une colonne à part,
alignés à gauche ou à droite, avec leur contenu à côté ; elles s’alignent avec des espaces, {{ui:indents.tab}} n’est donc
pas proposée avec elles. {{ui:options.keywordCase}} est {{facts.defaults.keywordCase}} par défaut, ou
{{ui:keywordCases.lower}}, ou {{ui:keywordCases.preserve}} pour garder les mots-clés tels que saisis. Une virgule reste
en fin de ligne : il n’y a pas d’option pour mettre les virgules en tête.

### Peut-il formater plusieurs instructions à la fois ? {#faq.statements}

Oui. Les instructions séparées par `;` sont mises en page l’une après l’autre, avec une ligne vide entre elles. En
{{logic:Oracle PL/SQL}}, les instructions entre `BEGIN` et `END` sont mises en page chacune séparément, sans être
indentées sous le bloc.

### Puis-je garder une partie d’une requête telle quelle ? {#faq.disable}

Oui. Le texte entre les commentaires `/* sql-formatter-disable */` et `/* sql-formatter-enable */` ressort tel quel.

### Quelle taille de requête peut-il prendre ? {#faq.limits}

Jusqu’à {{facts.limits.MAX_INPUT}} caractères ; au-delà l’outil dit {{ui:messages.tooLarge max=MAX_INPUT}} Une requête
jusqu’à {{facts.limits.LIVE_INPUT}} caractères est formatée au fil de la frappe. Une plus grande dit
{{ui:messages.large}} Le formatage s’exécute dans un worker en arrière-plan, la page reste donc réactive, et une
exécution trop longue est arrêtée. Un résultat très long n’est pas montré dans le champ, mais {{kit:copy.copy}} et
{{ui:options.save}} le prennent quand même en entier.

### Ma requête est-elle envoyée quelque part ? {#faq.sent}

Non. La requête est formatée dans un worker de l’onglet du navigateur, et le code de l’outil ne fait aucune requête
réseau : il fonctionne donc hors ligne. Avec Pro, l’historique garde la requête, les options et le résultat dans ce
navigateur. Une requête avec un mot de passe ou une clé secrète écrit dedans, comme `IDENTIFIED BY` ou `PASSWORD '…'`,
n’est gardée que chiffrée avec un mot de passe principal, et pas du tout sans lui ou tant que l’historique est
verrouillé. Les autres données d’une requête sont gardées telles que saisies.

## Outils liés {#related}

{{facts.related}}

{{facts.checked}}
