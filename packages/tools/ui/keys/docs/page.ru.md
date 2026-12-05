---
title: Генератор и просмотр пар ключей SSH и JWK
description: 'Создавайте пары ключей Ed25519, ECDSA и RSA, преобразуйте ключи между PEM, JWK и OpenSSH и сравнивайте отпечатки в браузере. Закрытые ключи не хранятся.'
draft: true
keywords:
  [генератор ssh ключей, генератор ed25519, генератор пары ключей rsa, pem в jwk, jwk в pem, pem в openssh, отпечаток ssh ключа, jwk thumbprint]
params:
  keyphrases: [генератор ssh ключей, pem в jwk]
---

# Генератор пар ключей SSH и JWK и просмотр ключей

{{facts.summary}}

{{media.demo}}

Key Pairs создаёт новые пары ключей и читает те, что у вас уже есть. Он записывает ключ в нужных людям видах — PEM,
OpenSSH и JWK — и показывает отпечатки, которые сравнивают. Он работает во вкладке браузера, без сети: ни один ключ
никуда не отправляется.

Новую пару создаёт собственный Web Crypto браузера, и только по вашей просьбе. Закрытый ключ живёт в памяти страницы:
он исчезает, когда вы уходите со страницы или нажимаете «{{ui:options.clear}}», и никогда не сохраняется — ни в
истории, ни в настройках.

## Как это работает {#how}

В режиме «{{ui:options.generate}}» выберите «{{ui:options.algorithm}}»: Ed25519, ECDSA P-256, P-384 или P-521, RSA или
X25519 (если он есть в браузере). Для RSA выберите «{{ui:options.size}}» и «{{ui:options.jwkAlgorithm}}», которые
называют виды JWK. «{{ui:options.comment}}» попадает в конец строки OpenSSH. Нажмите «{{ui:options.generate}}»:
инструмент покажет открытый ключ, отпечатки и закрытый ключ, скрытый до нажатия «{{ui:key.showPrivate}}».
«{{kit:copy.copy}}» и «{{ui:key.save}}» работают, не показывая его, а «{{ui:key.save}}» берёт привычные имена файлов,
например `id_ed25519` и `id_ed25519.pub`.

В режиме «{{ui:options.inspect}}» вставьте ключ: блок PEM (открытый ключ, PKCS#1, PKCS#8, SEC1 или файл закрытого ключа
OpenSSH), JWK или набор JWK, строки открытых ключей OpenSSH либо «голый» DER в Base64. Инструмент скажет, что это за
ключ, покажет открытый ключ во всех видах и отпечатки, а для закрытого ключа — закрытый ключ во всех видах. За раз
читается до {{facts.limits.MAX_KEYS}} ключей, между ними есть переключатель. Ключ, зашифрованный паролем, распознаётся
и называется, но не расшифровывается.

Отпечатки — те же, что печатают другие программы: `SHA256:` OpenSSH, как у `ssh-keygen -l`, старый `MD5:`, SHA-256 от
SubjectPublicKeyInfo в hex и Base64 и отпечаток JWK по RFC 7638.

## Пошагово {#steps}

### Прочитайте имеющийся ключ {#tour.main}

1. «{{ui:options.inspect}}» читает ключ, который у вас уже есть. {#step.main.inspect}
2. Вставьте ключ PEM: он покажется строкой OpenSSH. {#step.main.paste}
3. «{{ui:key.fingerprints}}» — сравнить с ssh-keygen -l и JWKS. {#step.main.fingerprints}
4. «{{kit:copy.copy}}» забирает строку OpenSSH. {#step.main.copy}

### Создайте пару {#tour.generate}

1. «{{ui:options.comment}}» попадает в конец строки OpenSSH. {#step.generate.comment}
2. «{{ui:options.generate}}»: браузер создаёт пару, закрытый ключ скрыт. {#step.generate.generate}

## Настройки {#settings}

{{facts.settings}}

- «{{ui:options.generate}}» создаёт новую пару; «{{ui:options.inspect}}» читает вставленный ключ. Ключ, открытый с новой
  вкладки, открывается в «{{ui:options.inspect}}». {#setting.mode}
- Вид пары, которую создаёт «{{ui:options.generate}}». По умолчанию Ed25519; X25519 нужен для согласования ключей, а не
  для подписи. {#setting.algorithm}
- Длина нового ключа RSA в битах. {#setting.size}
- `alg`, который называют виды JWK нового ключа RSA, и назначение, для которого он создан: подпись (RS256, PS256) или
  шифрование (RSA-OAEP-256). {#setting.rsaAlg}
- Добавляет к видам JWK `kid` — отпечаток ключа по RFC 7638. {#setting.addKid}
- Вид открытого ключа, который показывается, копируется и сохраняется. Если у ключа такого вида нет, показывается его
  первый вид. {#setting.publicForm}
- Вид закрытого ключа, который показывается, копируется и сохраняется: PKCS#8, традиционный PEM для типа ключа, файл
  закрытого ключа OpenSSH или JWK. {#setting.privateForm}

## Ограничения {#limits}

{{facts.limits}}

## Что остаётся на вашем компьютере {#privacy}

{{facts.history}}

## С новой вкладки {#new-tab}

{{facts.newTab}}

## Вопросы и ответы {#faq}

### Безопасно ли создавать закрытый ключ во вкладке браузера? {#faq.safe}

Пару создаёт собственный Web Crypto браузера
([`generateKey`](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/generateKey)); инструмент не добавляет ни
своей случайности, ни своей арифметики. Его код не делает сетевых запросов, и он работает без сети. Закрытый ключ живёт
только в памяти страницы: он исчезает, когда вы уходите со страницы или нажимаете «{{ui:options.clear}}», а история
никогда не хранит закрытый ключ ни в каком виде, даже с мастер-паролем. Он скрыт до нажатия «{{ui:key.showPrivate}}», а
«{{kit:copy.copy}}» и «{{ui:key.save}}» работают, не показывая его.

### Чем отличаются Ed25519, ECDSA, RSA и X25519? {#faq.algorithms}

Ed25519 ([RFC 8032](https://www.rfc-editor.org/rfc/rfc8032.html)) — вариант по умолчанию: короткий ключ для подписи,
его используют SSH ([RFC 8709](https://www.rfc-editor.org/rfc/rfc8709.html)) и JWT под именем EdDSA
([RFC 8037](https://www.rfc-editor.org/rfc/rfc8037.html)). ECDSA P-256, P-384 и P-521 тоже подписывают; в JWT это ES256,
ES384 и ES512 ([RFC 7518, раздел 3.4](https://www.rfc-editor.org/rfc/rfc7518.html#section-3.4)). Ключи RSA гораздо
длиннее, а «{{ui:options.jwkAlgorithm}}» говорит, предназначен ли JWK для подписи или для шифрования. X25519
([RFC 7748](https://www.rfc-editor.org/rfc/rfc7748.html)) нужен для согласования ключей, а не для подписи, и вида OpenSSH
у него нет.

### Чем отличаются PEM, PKCS#1, PKCS#8, SEC1, OpenSSH и JWK? {#faq.forms}

Это способы записать один и тот же ключ, и инструмент читает и пишет все они:

- `BEGIN PUBLIC KEY`: открытый ключ любого типа, SubjectPublicKeyInfo, в PEM
  ([RFC 7468](https://www.rfc-editor.org/rfc/rfc7468.html)).
- `BEGIN RSA PUBLIC KEY` и `BEGIN RSA PRIVATE KEY`: PKCS#1, только RSA
  ([RFC 8017, приложение A.1](https://www.rfc-editor.org/rfc/rfc8017.html#appendix-A.1)).
- `BEGIN PRIVATE KEY`: PKCS#8, закрытый ключ любого типа ([RFC 5958](https://www.rfc-editor.org/rfc/rfc5958.html)).
- `BEGIN EC PRIVATE KEY`: SEC1, закрытый ключ EC ([RFC 5915](https://www.rfc-editor.org/rfc/rfc5915.html)).
- `ssh-ed25519 AAAA… comment`: строка открытого ключа OpenSSH
  ([RFC 4253, раздел 6.6](https://www.rfc-editor.org/rfc/rfc4253.html#section-6.6)); `BEGIN OPENSSH PRIVATE KEY` — файл
  закрытого ключа OpenSSH.
- Объект JSON с `kty`: JWK, а список таких объектов в `keys` — набор JWK
  ([RFC 7517](https://www.rfc-editor.org/rfc/rfc7517.html)).

Чтобы преобразовать ключ, вставьте его в режиме «{{ui:options.inspect}}» и выберите «{{ui:key.publicForm}}» или
«{{ui:key.privateForm}}».

### Можно ли получить открытый ключ из закрытого? {#faq.public}

Да. Вставьте закрытый ключ в режиме «{{ui:options.inspect}}»: инструмент покажет его открытый ключ во всех видах с
отпечатками рядом с закрытым ключом. Если в файле закрытого ключа есть и открытый, инструмент проверяет, что они
принадлежат друг другу. Если в Web Crypto браузера нет алгоритма, он сообщает, что открытый ключ здесь получить нельзя.

### Почему у одного ключа несколько разных отпечатков? {#faq.fingerprints}

Каждый получен хешированием другой записи ключа, поэтому совпадает только с себе подобным. `SHA256:` OpenSSH хеширует
данные ключа OpenSSH и совпадает с выводом `ssh-keygen -l`; `MD5:` — старая форма OpenSSH. SHA-256 от SPKI хеширует DER
открытого ключа: в hex — как пишет `openssl dgst -sha256`, а в Base64 — как закрепление ключа
([RFC 7469](https://www.rfc-editor.org/rfc/rfc7469.html)). Отпечаток JWK хеширует обязательные поля JWK ключа
([RFC 7638](https://www.rfc-editor.org/rfc/rfc7638.html)). У ключа X25519 отпечатков OpenSSH нет.

### Может ли он прочитать ключ, защищённый паролем? {#faq.encrypted}

Он распознаёт такой ключ и называет его: зашифрованный ключ PKCS#8 — со схемой, традиционный ключ PEM — с `DEK-Info`,
ключ OpenSSH — с шифром и функцией выработки ключа. Он не расшифровывает ключи и говорит об этом:
«{{logic:This tool does not decrypt keys: nothing of it was read.}}»

### Какие ключи он прочитать не может? {#faq.unsupported}

Он читает ключи RSA, EC P-256, P-384 и P-521, Ed25519 и X25519. Остальные он называет и отклоняет:

- «{{ui:reasons.certificate}}»
- «{{ui:reasons.pgp}}»
- Ключи DSA.
- Ключи Ed448 и X448 и ключи EC на других кривых, например secp256k1 или кривых Brainpool: в Web Crypto браузера их нет.
- «{{ui:reasons.sshFido}}»
- «{{ui:reasons.multiPrime}}»
- «{{ui:reasons.rsaPss}}»
- «{{ui:reasons.spellsOutCurve}}»

### Что значат остальные сообщения? {#faq.messages}

- «{{ui:reasons.noKey}}»
- «{{ui:reasons.sshOptions}}» Строка `authorized_keys` может начинаться с параметров вроде `from=…`.
- «{{ui:reasons.rsaWeak}}»
- «{{ui:reasons.storedPublicMismatch}}» Файл повреждён, либо две его части принадлежат разным ключам.
- «{{ui:reasons.jwkOct}}»
- «{{ui:reasons.compressedPoint}}»

### Почему пишет, что Ed25519 или X25519 нет в этом браузере? {#faq.browser}

Инструмент создаёт и проверяет ключи через Web Crypto браузера, а в старых версиях Chrome в нём нет Ed25519 и X25519.
Такой алгоритм в списке помечен как отсутствующий в этом браузере, а инструмент называет версию Chrome, где он есть.

### Какого размера ключ он может прочитать? {#faq.limits}

Текст до {{facts.limits.MAX_INPUT}} знаков; больший: «{{ui:reasons.tooLarge max=MAX_INPUT}}» За раз читается до
{{facts.limits.MAX_KEYS}} ключей с переключателем между ними, а ключи RSA — до {{facts.limits.MAX_RSA_BITS}} бит.

## Похожие инструменты {#related}

{{facts.related}}

{{facts.checked}}
