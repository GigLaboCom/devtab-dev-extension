---
title: Password hash generator and checker
description: 'Make and verify bcrypt, Argon2, scrypt and PBKDF2 password hashes, with the recommended costs, and read what a hash says. Nothing leaves the tab.'
draft: true
keywords: [bcrypt generator, argon2 hash generator, bcrypt verify, password hash, htpasswd generator, scrypt, pbkdf2]
params:
  keyphrases: [bcrypt generator, argon2 hash generator, password hash checker]
---

# Password hash generator and checker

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

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
