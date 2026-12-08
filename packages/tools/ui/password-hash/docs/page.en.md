---
title: Bcrypt and Argon2 hash generator and checker
description: 'A bcrypt generator and checker, also for Argon2, scrypt and PBKDF2 password hashes, with the recommended costs, and what a hash says. Nothing leaves the tab.'
draft: true
keywords: [bcrypt generator, argon2 hash generator, bcrypt verify, password hash, htpasswd generator, scrypt, pbkdf2]
params:
  keyphrases: [bcrypt generator, argon2 hash generator, password hash checker]
---

# Bcrypt and Argon2 hash generator and checker

{{facts.summary}}

{{media.demo}}

The Password Hash tool makes the hash strings that programs store for passwords: bcrypt, Argon2, scrypt and PBKDF2, in
the formats of PHC strings, Django, passlib and htpasswd. It also checks a password against a hash, and says which
algorithm, parameters and salt the hash was made with.

It works in the browser tab, offline. The password is never sent anywhere and never kept.

## How it works {#how}

In {{ui:mode.hash}} mode, type the password, choose the {{ui:fields.algorithm}} and press {{ui:buttons.hash}}. The cost
starts at today's recommendation for the algorithm, which the line under the fields names; a lower cost is warned
about, and {{ui:buttons.useRecommended}} brings the recommendation back. The salt is random unless you give your own.
The hash is computed in a background worker, so the page keeps answering; a slow one can be stopped with
{{ui:buttons.cancel}}.

In {{ui:mode.verify}} mode, paste a hash and type the password. The tool reads the hash at once: the algorithm, the
format, the parameters and the salt, with a warning when the cost is below today's minimum. {{ui:buttons.verify}} says
whether the password gives this hash.

For Argon2, a {{ui:fields.secretKey}} can be added. It is not written in the hash string, so checking needs the same key
again.

## Step by step {#steps}

### Hash a password, then check it {#tour.main}

1. Type a password. The cost is the recommended one. {#step.main.password}
2. {{ui:buttons.hash}} makes it with a random salt. {#step.main.hash}
3. In {{ui:mode.verify}} mode the tool reads the hash. {#step.main.verify}
4. {{ui:buttons.verify}} says the password matches. {#step.main.check}

### A wrong password {#tour.wrong}

1. Choose {{ui:mode.verify}}. {#step.wrong.mode}
2. Paste the hash: the tool names its algorithm and parameters. {#step.wrong.hash}
3. Type a password. {#step.wrong.password}
4. {{ui:run.noMatch}} A missing Argon2 secret key gives the same. {#step.wrong.check}

### A cost beyond the limits {#tour.cost}

{{media.shot.too-much-memory}}

1. A memory over the limit is refused, and {{ui:buttons.hash}} waits. {#step.cost.memory}
2. {{ui:buttons.useRecommended}} brings back the recommended cost. {#step.cost.recommended}

## Settings {#settings}

{{facts.settings}}

- {{ui:mode.hash}} makes a hash; {{ui:mode.verify}} checks a password against one. {#setting.mode}
- The algorithm of a new hash. Argon2id is the one to choose for new systems; the others are there to match existing
  ones. {#setting.algorithm}
- Argon2's memory, in KiB. {#setting.argon2Memory}
- Argon2's number of passes over the memory. {#setting.argon2Iterations}
- Argon2's number of lanes. {#setting.argon2Parallelism}
- bcrypt's cost: each step up doubles the work. {#setting.bcryptCost}
- scrypt's cost: N is 2 to this power. {#setting.scryptLogN}
- scrypt's block size. {#setting.scryptR}
- scrypt's parallelism. {#setting.scryptP}
- The iterations of PBKDF2-SHA256. {#setting.pbkdf2Sha256Iterations}
- The iterations of PBKDF2-SHA512. {#setting.pbkdf2Sha512Iterations}
- How the hash is written: the formats the chosen algorithm offers. {#setting.format}
- How your own salt is written. {#setting.saltFormat}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## From the new tab {#new-tab}

{{facts.newTab}}

## Questions and answers {#faq}

### Can a bcrypt or Argon2 hash be decrypted? {#faq.decrypt}

No. A password hash is not encryption: there is no key that turns it back into the password. The only way to check a
password is to hash it again with the salt and the parameters written in the hash and compare the results, and that is
what {{ui:mode.verify}} does: {{ui:run.verdictMatch}} or {{ui:run.verdictNoMatch}}

### Why does the same password give a different hash every time? {#faq.salt}

Every new hash gets a new random salt, and the salt is written in the hash string, with the algorithm and the
parameters. So two hashes of one password differ, and each still verifies: {{ui:mode.verify}} reads the salt and the
parameters from the hash. The salt is random unless you give your own.

### Which algorithm should I choose? {#faq.algorithm}

For a new system, Argon2id, the primary variant of Argon2
([RFC 9106](https://www.rfc-editor.org/rfc/rfc9106.html#section-3.1)). {{ui:weaknesses.argon2i}} {{ui:weaknesses.argon2d}}
bcrypt, scrypt ([RFC 7914](https://www.rfc-editor.org/rfc/rfc7914.html)) and PBKDF2
([RFC 8018, section 5.2](https://www.rfc-editor.org/rfc/rfc8018.html#section-5.2)) are there to match systems that already
use them. The line under the fields gives the recommended parameters of each, and the tool warns below the minimum:

- {{ui:recommendations.argon2id}}
- {{ui:recommendations.bcrypt}}
- {{ui:recommendations.scrypt}}
- {{ui:recommendations.pbkdf2-sha256}}

### Why does bcrypt ignore the end of a long password? {#faq.bcrypt72}

bcrypt reads only the first 72 bytes of a password, counted in UTF-8, where a letter outside ASCII takes two to four of
them ([RFC 3629](https://www.rfc-editor.org/rfc/rfc3629.html)). A longer password gives the same hash as its first 72 bytes,
and the tool says so under the field. bcrypt also stops at a NUL character: {{ui:errors.nulNote}} Argon2, scrypt and
PBKDF2 read the whole password.

### What do $2a$, $2b$ and $2y$ mean? {#faq.prefix}

They are versions of bcrypt's modular crypt prefix. For a password in UTF-8 they give the same hash, so the tool
verifies all three, and writes a new hash as `$2b$` or `$2y$`, which {{ui:fields.format}} chooses; the htpasswd line
uses `$2y$`. {{ui:hashErrors.bcrypt2x}} A bcrypt hash is 60 characters long.

### What is the secret key (pepper)? {#faq.pepper}

A second secret that Argon2 mixes into the hash, its secret value K
([RFC 9106, section 3.1](https://www.rfc-editor.org/rfc/rfc9106.html#section-3.1)), kept apart from the hashes.
{{ui:errors.secretNote}} When an Argon2 hash does not match, the tool adds: {{ui:errors.secretUnknown}}

### What do the messages in {{ui:mode.verify}} mode mean? {#faq.messages}

- {{ui:hashErrors.unknown}}
- A plain MD5, SHA-1 or SHA-2 digest in hex, such as the 64 digits of SHA-256: it is not a password hash, and
  {{tool:hash}} compares it.
- MD5-crypt (`$1$`) and Apache MD5 (`$apr1$`) hashes are named as outdated MD5 schemes and are not supported.
- {{ui:hashErrors.argon2V16}}
- {{ui:hashErrors.argon2KeyId}}
- A hash that looks like bcrypt, Argon2, scrypt or PBKDF2 but cannot be read: the message names what is wrong, such as
  {{ui:problems.bcryptLength}} or {{ui:problems.argon2Params}}.

### Why does hashing take so long? {#faq.slow}

On purpose: a password hash is made slow so that guessing passwords is slow too
([RFC 8018, section 4.2](https://www.rfc-editor.org/rfc/rfc8018.html#section-4.2)). bcrypt's cost doubles the work with every
step; Argon2 and scrypt also take memory. The hash is computed in a background worker, so the page keeps answering, and
{{ui:buttons.cancel}} stops it. Parameters that would take too long are refused, and if the browser cannot give the
memory: {{ui:run.noMemory}}

### Is my password sent anywhere or kept? {#faq.sent}

No. {{ui:kept.always}} The tool's code makes no network request, and it works offline. With Pro, the history keeps the
hashes you make or check, only encrypted, and never the password or the secret key.

### How long a password, salt or hash can it take? {#faq.limits}

A password of up to {{facts.limits.MAX_PASSWORD_BYTES}} bytes, a salt of up to {{facts.limits.MAX_SALT_BYTES}} bytes, a
secret key of up to {{facts.limits.MAX_SECRET_BYTES}} bytes, and a hash of up to {{facts.limits.MAX_HASH_CHARS}}
characters.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
