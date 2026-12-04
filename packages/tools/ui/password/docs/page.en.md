---
title: Password and passphrase generator
description: 'Generate strong passwords from random characters, or passphrases from random words, and see their strength in bits. Made in the tab, never sent anywhere.'
draft: true
keywords: [password generator, passphrase generator, random password, strong password, diceware, password entropy]
params:
  keyphrases: [password generator, passphrase generator]
---

# Password and passphrase generator

{{facts.summary}}

{{media.demo}}

The Password Generator makes passwords from random characters, or passphrases from random words. It shows how strong
they are in bits of entropy, and copies them with one press.

The passwords are made in the browser tab with the browser's cryptographic random generator. They are never sent
anywhere, and the tool works offline.

## How it works {#how}

A password is ready as soon as the tool opens. Choose {{ui:options.length}} and the character sets: each chosen set
gives at least one character of every password. Every change of a setting makes new passwords at once, so the password
shown always matches the settings shown. {{ui:result.generate}} makes new ones with the same settings.

Under the password a line gives its strength: the entropy of the settings, in bits, and what it is counted from. It is
the strength of the settings, not of one password: someone who knows them still has to try up to that many guesses.

{{ui:mode.words}} mode makes a passphrase from the EFF Large Wordlist of {{facts.limits.WORD_LIST_SIZE}} words, which
is easier to remember and to type.

## Step by step {#steps}

### Make a password or a passphrase {#tour.main}

1. A password is ready at once, with its strength. {#step.main.password}
2. {{ui:mode.words}} makes a passphrase of random words. {#step.main.words}
3. {{ui:options.capitalize}} adds the capitals. {#step.main.capitalize}
4. {{kit:copy.copy}} puts it on the clipboard. {#step.main.copy}

### Only the symbols a site accepts {#tour.symbols}

1. Keep only the symbols the site accepts: the strength is counted again. {#step.symbols.allowed}
2. {{ui:options.avoidLookAlike}} leaves them out. {#step.symbols.lookAlike}

### Several passwords at once {#tour.several}

1. {{ui:options.count}} makes several passwords to choose from. {#step.several.count}
2. {{ui:result.copyAll}} copies them, one per line. {#step.several.copyAll}

## Settings {#settings}

{{facts.settings}}

- {{ui:mode.chars}} builds a password from the character sets. {{ui:mode.words}} builds a passphrase from random words.
  {#setting.mode}
- How many characters a password has. {#setting.length}
- Uses the capital letters A to Z. {#setting.setsUpper}
- Uses the small letters a to z. {#setting.setsLower}
- Uses the digits 0 to 9. {#setting.setsDigits}
- Uses the symbols listed in {{ui:options.symbolsToUse}}. {#setting.setsSymbols}
- The symbols to draw from: all 32 ASCII punctuation characters at first. Remove the ones a site does not accept;
  {{ui:options.resetSymbols}} brings them all back. {#setting.symbols}
- Leaves out 0, O, 1, I, l and |, which are easy to confuse when a password is read from a screen. {#setting.avoidLookAlike}
- How many words a passphrase has. {#setting.words}
- What stands between the words of a passphrase. {#setting.separator}
- Starts each word of a passphrase with a capital letter. It does not add strength. {#setting.capitalize}
- How many passwords to make at once. Each has its own copy button, and {{ui:result.copyAll}} copies them all.
  {#setting.count}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
