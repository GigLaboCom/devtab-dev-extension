---
title: Formateur de code JavaScript, CSS, HTML, XML
description: 'Formatez JavaScript, TypeScript, CSS, HTML, XML, Markdown et YAML dans un onglet avec Prettier. Les erreurs nomment la ligne ; le code n’est jamais envoyé.'
draft: true
keywords: [formateur de code, prettier, formater javascript, formater css, formater html, formater xml, embellir du code, code formatter, beautify code]
params:
  keyphrases: [formateur de code, prettier en ligne]
---

# Formateur de code pour JavaScript, CSS, HTML, XML et plus

{{facts.summary}}

{{media.demo}}

Le formateur de code met en page du code arrivé sur une seule ligne ou écrit dans le style de quelqu’un d’autre. Huit de
ses langages sont formatés par Prettier, le XML par l’imprimeur propre à l’outil, après un contrôle strict de
l’aspect bien formé. Il tourne dans l’onglet du navigateur et fonctionne hors ligne : le code n’est jamais envoyé
ailleurs.

Il change la mise en page, pas le sens. En XML, un élément qui contient du texte reste sur une seule ligne, car un saut
de ligne y changerait le texte.

## Comment ça marche {#how}

Collez ou saisissez du code dans {{ui:panes.code}}, ou ouvrez un fichier avec {{ui:options.openFile}}. Quand
{{ui:options.language}} est sur {{ui:options.auto}}, l’outil reconnaît le langage d’après le texte et le nomme dans la
liste. Le résultat apparaît dans {{ui:panes.formatted}}. Quand le code ne s’analyse pas, la ligne dessous donne la ligne
et la colonne de la première erreur ; appuyez sur l’erreur pour y placer le curseur.

Le code jusqu’à {{facts.limits.LIVE_INPUT}} caractères est formaté un instant après la fin de la saisie, et aussitôt
après le changement d’une option. Un code plus long attend {{ui:options.run}} (Ctrl+Entrée), et {{ui:options.cancel}}
l’arrête. Chaque langage a sa propre limite haute ; un code qui la dépasse est refusé. Le travail se fait dans un
worker en arrière-plan, la page reste donc réactive.

Sous la liste des langages, une seconde rangée montre seulement les options du langage choisi. {{kit:copy.copy}} et
{{ui:buttons.save}} prennent le résultat ; un fichier enregistré reçoit l’extension du langage.

## Pas à pas {#steps}

### Mettre une fonction au style de votre projet {#tour.main}

1. Collez du code. {{ui:options.auto}} reconnaît JavaScript, et le code est formaté aussitôt. {#step.main.paste}
2. Guillemets {{ui:options.quoteSingle}} : les chaînes changent, rien d’autre. {#step.main.quotes}
3. Sans {{ui:options.semicolons}} : les instructions se terminent sans eux. {#step.main.semicolons}

### Trouver une erreur de syntaxe {#tour.error}

{{media.shot.error}}

1. Une erreur de syntaxe donne sa ligne et sa colonne. Appuyez dessus pour y placer le curseur. {#step.error.paste}

### Indenter du XML {#tour.xml}

1. XML sur une ligne : chaque élément ouvre une ligne, un élément avec du texte reste entier. {#step.xml.paste}
2. Choisissez {{ui:options.spaces4}} dans {{ui:options.indent}}. {#step.xml.indent}

## Réglages {#settings}

{{facts.settings}}

L’outil garde un seul jeu d’options pour tous les langages : {{ui:options.quotes}} choisi pour JavaScript vaut aussi
pour CSS.

- {{ui:options.auto}} reconnaît le langage d’après le début du texte. Choisissez un langage quand l’outil ne sait pas
  trancher, ou pour formater le texte comme un autre. {#setting.language}
- De combien chaque niveau est indenté. YAML n’admet pas les tabulations : avec {{ui:options.tab}} choisi, YAML reçoit
  2 espaces. {#setting.indent}
- La largeur dans laquelle Prettier garde les lignes quand il le peut. Le XML n’a pas de largeur de ligne.
  {#setting.lineWidth}
- JavaScript et TypeScript : terminer les instructions par un point-virgule. {#setting.semi}
- Chaînes entre guillemets {{ui:options.quoteDouble}} ou {{ui:options.quoteSingle}} : JavaScript, TypeScript, CSS,
  SCSS, LESS et YAML. {#setting.singleQuote}
- JavaScript et TypeScript, dans une liste qui s’étend sur plusieurs lignes : une virgule après le dernier élément
  partout où la syntaxe le permet ({{ui:options.trailingAll}}), seulement dans les tableaux et les objets
  ({{ui:options.trailingEs5}}), ou jamais ({{ui:options.trailingNone}}). {#setting.trailingComma}
- HTML : comment sont traités les espaces entre les balises. {{ui:options.whitespaceCss}} suit le display CSS de
  chaque élément, {{ui:options.whitespaceStrict}} garde chaque espace comme significatif, {{ui:options.whitespaceIgnore}}
  les traite comme de la mise en page. {#setting.whitespace}
- Markdown : si les longues lignes de texte sont coupées à la largeur de ligne, jointes ou gardées telles quelles.
  {#setting.proseWrap}

## Limites {#limits}

{{facts.limits}}

## Ce qui reste sur votre ordinateur {#privacy}

{{facts.history}}

## Depuis le nouvel onglet {#new-tab}

{{facts.newTab}}

## Questions et réponses {#faq}

### Quels langages peut-il formater ? {#faq.languages}

JavaScript (JSX compris), TypeScript (TSX compris), CSS, SCSS, LESS, HTML, Markdown et YAML, avec Prettier, et le XML
avec l’imprimeur propre à l’outil. En HTML, le code dans `<script>`, `<style>` et les attributs `style` est formaté
aussi. En Markdown, les blocs de code restent tels quels. JSON n’est pas l’un de ses langages : {{tool:json}} le formate.

### Pourquoi ne reconnaît-il pas mon code ? {#faq.undetected}

Avec {{ui:options.language}} sur {{ui:options.auto}}, l’outil regarde le début du texte. Quand il ne reconnaît aucun de
ses langages, il dit {{ui:status.undetected}} Choisissez le langage dans la liste, et le code est formaté comme ce
langage. JSON reçoit le même message : cet outil le laisse à {{tool:json}}.

### Comment trouver une erreur de syntaxe ? {#faq.errors}

Quand le code ne s’analyse pas, la ligne dessous donne la ligne et la colonne de la première erreur avec le message de
l’analyseur, comme `Unexpected token` en JavaScript ou `unclosed tag: b` en XML. Appuyez dessus pour y placer le
curseur. Le HTML est lu selon les règles du HTML, pas du XML : `<div><p>x</div>` n’est pas une erreur, et le résultat
est `<div><p>x</p></div>`.

### Pourquoi dit-il « undefined entity » en XML ? {#faq.entity}

Une entité comme `&nbsp;` n’est pas définie en XML, qui n’a que cinq entités nommées : `&amp;`, `&lt;`, `&gt;`, `&apos;`
et `&quot;` ([XML 1.0, section 4.6](https://www.w3.org/TR/xml/#sec-predefined-ent)). `&nbsp;` est celle du HTML. Écrivez
plutôt `&#160;`, ou déclarez l’entité dans le DOCTYPE, entre ses crochets : l’outil connaît les entités déclarées
là. Avant d’imprimer, l’outil vérifie que le XML est bien formé ([XML 1.0, section 2.1](https://www.w3.org/TR/xml/#sec-well-formed)) ;
il ne le valide pas par rapport à une DTD.

### Pourquoi un élément avec du texte reste-t-il sur une seule ligne ? {#faq.xml}

Parce qu’un saut de ligne à l’intérieur changerait son texte : un processeur XML transmet à l’application chaque
caractère qui n’est pas du balisage ([XML 1.0, section 2.10](https://www.w3.org/TR/xml/#sec-white-space)). Un élément qui
ne contient que d’autres éléments reçoit un enfant par ligne, un niveau plus bas. Un élément avec du texte, du CDATA
ou `xml:space="preserve"` reste sur une ligne avec son contenu tel quel, et les espaces dans le texte sont conservés.

### Puis-je utiliser des guillemets simples en JavaScript et des guillemets doubles en CSS ? {#faq.quotes}

Non. L’outil garde un seul jeu d’options pour tous les langages : {{ui:options.quotes}} choisi pour JavaScript vaut
aussi pour CSS, SCSS, LESS et YAML. Choisir {{ui:options.quoteSingle}} change les guillemets des chaînes, rien d’autre.

### Que signifient les choix de {{ui:options.trailingCommas}} ? {#faq.trailing}

Ils valent pour JavaScript et TypeScript, et seulement pour une liste répartie sur plusieurs lignes ; une liste qui
tient sur une ligne ne reçoit pas de virgule finale. {{ui:options.trailingAll}} met une virgule après le dernier élément
partout où la syntaxe le permet, arguments d’un appel de fonction compris. {{ui:options.trailingEs5}} ne la met que dans
les tableaux et les objets. {{ui:options.trailingNone}} ne la met jamais.

### Pourquoi YAML reçoit-il des espaces quand je choisis {{ui:options.tab}} ? {#faq.yaml}

YAML n’admet pas les tabulations dans l’indentation ([YAML 1.2.2, section 6.1](https://yaml.org/spec/1.2.2/#61-indentation-spaces)).
Avec {{ui:options.tab}} choisi, YAML est indenté avec {{ui:options.spaces2}}, et votre choix reste pour les autres
langages.

### Le code que je colle est-il envoyé quelque part ? {#faq.sent}

Non. L’outil formate dans l’onglet du navigateur, et son code ne fait aucune requête réseau : il fonctionne donc hors
ligne. Les modules de Prettier sont livrés avec l’outil et chargés depuis lui, seulement pour le langage que vous
formatez. Avec Pro, l’historique garde le code, son langage, les options et le résultat dans ce navigateur, en clair
tels qu’écrits, secrets compris : un mot de passe principal ne les chiffre pas.

### Quelle taille de fichier peut-il formater ? {#faq.limits}

Jusqu’à {{facts.limits.LIVE_INPUT}} caractères, le code est formaté un instant après la fin de la saisie. Un code plus
long attend : {{ui:status.large}} Chaque langage a sa propre limite haute, plus basse pour Markdown et LESS, dont le
formatage ralentit plus vite quand le code grandit ; au-delà, l’outil dit combien il en accepte. Un formatage trop long
est arrêté, et un code trop profondément imbriqué dit {{ui:status.tooDeep}}

## Outils liés {#related}

{{facts.related}}

{{facts.checked}}
