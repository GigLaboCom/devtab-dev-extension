---
title: Password and passphrase generator
description: 'Generate strong passwords or passphrases from random words and see their strength in bits, here or in the Chrome extension. Made offline, never sent.'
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

## Use it as a Chrome extension {#extension}

DevTab.Dev is an extension for Chrome, Edge and Firefox, and this password generator is one of its tools. Installed from the Chrome Web Store, Microsoft Edge Add-ons or Firefox Add-ons, it opens in a browser tab without this site, works offline and keeps passwords on your computer.

## Questions and answers {#faq}

### Is it safe to make a password here? {#faq.safe}

The password is made in the browser tab with the browser's cryptographic random generator
([`crypto.getRandomValues`](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues)), and the tool's
code makes no network request, so it works offline. Every character or word is drawn with rejection sampling: each one
is equally likely, with no bias toward the start of a set. With Pro, the history keeps passwords only encrypted with a
master password, and never in clear.

### What does "bits of entropy" mean? {#faq.entropy}

How many guesses someone needs who knows your settings but not the password: up to 2 to the power of that number. Each
bit doubles the guesses. The tool counts every password the settings can give, so the number is the strength of the
settings, not of the one password shown, and it is rounded down so it never says more than it is.

### How do length and character sets change the strength? {#faq.length}

A longer password and more sets both give more bits, and the strength line shows the result at once. One more character
multiplies the guesses by about the size of all the chosen sets together; one more set makes that size larger.
{{ui:options.avoidLookAlike}} makes the sets smaller, and the line counts that too.

### Why does every password have a digit and a symbol? {#faq.sets}

Each chosen set gives at least one character of every password. The tool makes whole passwords and throws away those
that miss a set, so every password that is kept is equally likely. The strength line counts only passwords with every
set, which is why it is a little lower than for the same length without the rule.

### A site does not accept some symbols. What can I do? {#faq.symbols}

Remove them from {{ui:options.symbolsToUse}}: the tool draws only from the symbols left there, and
{{ui:options.resetSymbols}} brings all of them back. Only ASCII punctuation can be used there. If the site takes no
symbols at all, turn {{ui:options.symbols}} off.

### Password or passphrase? {#faq.passphrase}

{{ui:mode.words}} makes a passphrase of random words from the EFF Large Wordlist of {{facts.limits.WORD_LIST_SIZE}}
words: each word multiplies the guesses by {{facts.limits.WORD_LIST_SIZE}}. A passphrase is easier to remember and to
type than random characters. The words are drawn independently, so a word may repeat. The separator and
{{ui:options.capitalize}} are not random and add no strength.

### What do the messages mean? {#faq.messages}

- {{ui:errors.sets}}
- {{ui:errors.symbolsEmpty}}
- {{ui:errors.symbolsLookAlike}}
- {{ui:errors.generation}} A short password with many sets rarely has a character of every set, and the tool stops after
  {{facts.limits.MAX_REJECTED}} tries in a row.
- {{ui:errors.random}}

### Does the tool keep my passwords? {#faq.kept}

Only with Pro, a master password set and the history unlocked, and then only encrypted. Without a master password, or
while the history is locked, nothing is kept. A copied password stays on the clipboard until you copy something else.

### Is there a password generator Chrome extension? {#faq.extension}

Yes: DevTab.Dev. Add it to Chrome from the Chrome Web Store, to Edge from Microsoft Edge Add-ons or to Firefox from Firefox Add-ons, and the same password generator opens from the new tab, offline, with nothing sent anywhere.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
