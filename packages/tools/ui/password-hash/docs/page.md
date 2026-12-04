---
# What every language's page of the Password Hash tool shares (Hugo's cascade: page.<code>.md inherits it).
slug: password-hash
params:
  demo:
    tour: main
    poster: hashed
  settings:
    mode:
      label: ui:mode.label
      values:
        hash: ui:mode.hash
        verify: ui:mode.verify
    algorithm:
      label: ui:fields.algorithm
      values:
        argon2id: Argon2id
        argon2i: Argon2i
        argon2d: Argon2d
        bcrypt: bcrypt
        scrypt: scrypt
        pbkdf2-sha256: PBKDF2-SHA256
        pbkdf2-sha512: PBKDF2-SHA512
    argon2Memory:
      label: ui:fields.memory
    argon2Iterations:
      label: ui:fields.iterations
    argon2Parallelism:
      label: ui:fields.parallelism
    bcryptCost:
      label: ui:fields.cost
    scryptLogN:
      label: ui:fields.costLogN
    scryptR:
      label: ui:fields.blockSize
    scryptP:
      label: ui:fields.parallelismP
    pbkdf2Sha256Iterations:
      label: ui:fields.iterations
    pbkdf2Sha512Iterations:
      label: ui:fields.iterations
    format:
      label: ui:fields.format
      values:
        bcrypt-2b: $2b$
        bcrypt-2y: $2y$
        htpasswd: ui:formats.htpasswd
        phc: ui:formats.phc
        scrypt-passlib: $scrypt$ (passlib)
        scrypt-7: $7$ (libsodium)
        scrypt-django: Django
        pbkdf2-passlib: passlib
        pbkdf2-django: Django
    saltFormat:
      label: ui:fields.saltFormat
      values:
        text: ui:fields.saltText
        hex: Hex
        base64: Base64
  limits: [MAX_PASSWORD_BYTES, MAX_SALT_BYTES, MAX_SECRET_BYTES, MAX_HASH_CHARS]
  related: [hash, password, keys, base64, jwt]
---
