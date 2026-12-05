---
title: Декодер JWT и проверка подписи
description: 'Расшифруйте JSON Web Token, прочитайте его утверждения и время, проверьте подпись своим секретом или открытым ключом. Всё во вкладке, ничего не отправляется.'
draft: true
keywords: [jwt декодер, декодировать jwt, проверить подпись jwt, json web token, jwt decoder, jwt verify]
params:
  keyphrases: [декодер jwt, проверка подписи jwt]
---

# Декодер JWT и проверка подписи

{{facts.summary}}

{{media.demo}}

Инструмент JWT делит JSON Web Token на заголовок, тело и подпись, называет стандартные утверждения (claims), переводит
указанное в них время в даты и проверяет подпись ключом, который вы дадите.

Он работает во вкладке браузера, без сети. Ни токен, ни ключ никуда не отправляются.

## Как это работает {#how}

Вставьте токен в поле «{{ui:options.token}}». Заголовок и тело показываются сразу, а строка сообщает, сколько ещё
действует токен. Пока вы не дали ключ, инструмент пишет «{{ui:status.noKey}}»: одно декодирование не доказывает, кто
создал токен.

Если токен подписан общим секретом, введите его в поле «{{ui:options.secret}}» и выберите, как он записан, в поле
«{{ui:options.secretFormat}}». Если токен подписан закрытым ключом, вставьте парный открытый ключ в поле
«{{ui:options.publicKey}}». Когда подпись совпадёт, инструмент напишет «{{ui:status.valid}}».

Режим «{{ui:options.sign}}» работает в обратную сторону: правьте заголовок и тело, дайте ключ, и подписанный токен
собирается прямо при вводе.

## Пошагово {#steps}

### Расшифровка токена и проверка подписи {#tour.main}

1. Вставьте токен — он сразу разобран. Без ключа: «{{ui:status.noKey}}». {#step.main.token}
2. Каждое утверждение названо, а время показано датой. {#step.main.claims}
3. Введите секрет — статус: «{{ui:status.valid}}». {#step.main.secret}

### Подпись токена {#tour.sign}

1. Режим «{{ui:options.sign}}» открывает заголовок и тело для правки. {#step.sign.mode}
2. С ключом в поле «{{ui:options.signingSecret}}» ниже появляется подписанный токен. {#step.sign.key}

## Настройки {#settings}

{{facts.settings}}

- Как записан секрет: текстом, Base64, hex или JWK. {#setting.secretFormat}
- В режиме «{{ui:options.sign}}» подписывает JSON без пробелов и переносов строк. {#setting.compact}
- То же для секрета подписи в режиме «{{ui:options.sign}}»; выбирается отдельно от секрета режима
  «{{ui:options.decode}}». {#setting.signSecretFormat}

## Ограничения {#limits}

{{facts.limits}}

## Что остаётся на вашем компьютере {#privacy}

{{facts.history}}

## С новой вкладки {#new-tab}

{{facts.newTab}}

## Вопросы и ответы {#faq}

### Безопасно ли вставлять сюда токен? {#faq.safe}

Токен и ключ остаются во вкладке: инструмент декодирует их и проверяет подпись средствами Web Crypto браузера, его код
не делает сетевых запросов, и он работает без сети. Ключ или адрес ключа из заголовка токена никогда не загружается:
«{{ui:reasons.headerKey}}» В Pro история хранит токены только зашифрованными мастер-паролем и никогда не хранит ключ, которым
токен подписан. Если вы вставите закрытый ключ для проверки, инструмент скажет «{{ui:reasons.privateKey}}»

### Можно ли декодировать JWT без секрета? {#faq.decode}

Да. Подписанный токен не зашифрован: его заголовок и тело — это JSON в Base64url
([RFC 4648, раздел 5](https://www.rfc-editor.org/rfc/rfc4648.html#section-5)), и любой, у кого есть токен, может их прочитать.
Инструмент показывает их сразу после вставки и пишет «{{ui:status.noKey}}», пока вы не дадите ключ:
«{{ui:status.noKeyDetail}}» Зашифрованный токен — другое дело: «{{ui:reasons.jwe}}»

### Какой ключ нужен: секрет или открытый ключ? {#faq.key}

Решает `alg` токена ([RFC 7518, раздел 3.1](https://www.rfc-editor.org/rfc/rfc7518.html#section-3.1)).
{{logic:HS256}}, {{logic:HS384}} и {{logic:HS512}} — это HMAC с общим секретом: введите его в «{{ui:options.secret}}» и
выберите его «{{ui:options.secretFormat}}». Алгоритмы RS, PS и ES и EdDSA подписывают закрытым ключом, а проверяются
соответствующим открытым ключом в «{{ui:options.publicKey}}»: PEM, сертификат, JWK или JWKS. Если дан ключ не того
вида, инструмент говорит, какой вид нужен алгоритму.

### Почему инструмент пишет «{{ui:status.invalid}}»? {#faq.mismatch}

«{{ui:status.invalid}}» значит, что эту подпись создал не этот ключ: это другой ключ, токен изменили после подписания
или секрет прочитан не в том «{{ui:options.secretFormat}}» — секрет, записанный в Base64 и прочитанный как
«{{ui:options.textUtf8}}», даёт другие байты. Если токен HMAC проверяют чем-то, что похоже на открытый ключ, инструмент
предупреждает о путанице алгоритмов — известной атаке.

### Что значат остальные сообщения? {#faq.messages}

- «{{ui:status.unsecured}}» В заголовке `"alg": "none"`
  ([RFC 7519, раздел 6](https://www.rfc-editor.org/rfc/rfc7519.html#section-6)).
- Символ, который не используется в Base64url, с указанием сегмента и позиции: в токене в обычном Base64 стоят `+` и
  `/` там, где в Base64url `-` и `_` ([RFC 4648, раздел 5](https://www.rfc-editor.org/rfc/rfc4648.html#section-5)).
- Сегмент с дополнением `=`: в JWT его не используют ([RFC 7515, раздел 2](https://www.rfc-editor.org/rfc/rfc7515.html#section-2)).
- «{{ui:reasons.signatureDer}}»
- «{{ui:reasons.shortRsa}}»
- «{{ui:reasons.removedBearer}}» Можно вставить значение заголовка `Authorization` целиком: инструмент уберёт `Bearer`,
  пробелы и переносы строк и сообщит об этом.

### Что значат exp, nbf и iat? {#faq.times}

Это зарегистрированные утверждения ([RFC 7519, раздел 4.1](https://www.rfc-editor.org/rfc/rfc7519.html#section-4.1)): `exp` —
{{ui:claims.exp}}, `nbf` — {{ui:claims.nbf}}, `iat` — {{ui:claims.iat}}; каждое в секундах с 1970-01-01 UTC
([RFC 7519, раздел 2](https://www.rfc-editor.org/rfc/rfc7519.html#section-2)). Инструмент показывает каждое как дату и
говорит, сколько ещё действует токен, точно, без допуска на расхождение часов. Без `exp` он пишет
«{{ui:times.noExpiry}}»; время, которое не число, — «{{ui:times.notNumericDate}}»; время, похожее на миллисекунды,
отмечается отдельно.

### Какие алгоритмы он поддерживает? {#faq.algorithms}

Он проверяет и подписывает {{logic:HS256}}, {{logic:HS384}}, {{logic:HS512}}, {{logic:RS256}}, {{logic:RS384}},
{{logic:RS512}}, {{logic:PS256}}, {{logic:PS384}}, {{logic:PS512}}, {{logic:ES256}}, {{logic:ES384}}, {{logic:ES512}},
{{logic:EdDSA}} и {{logic:Ed25519}} ([RFC 7518](https://www.rfc-editor.org/rfc/rfc7518.html),
[RFC 8037](https://www.rfc-editor.org/rfc/rfc8037.html)). «{{ui:reasons.unavailableEs256k}}»
«{{ui:reasons.unavailableEd448}}»

### Чем отличаются «{{ui:options.decode}}» и «{{ui:options.sign}}»? {#faq.modes}

«{{ui:options.decode}}» читает токен и проверяет его подпись. «{{ui:options.sign}}» работает в обратную сторону: вы
правите заголовок и тело, даёте секрет или закрытый ключ, и подписанный токен строится по мере набора; с
«{{ui:options.compact}}» JSON подписывается без пробелов и переносов строк. Для подписи всегда нужен ключ:
«{{ui:reasons.noneRefused}}» Ключ, которым вы подписываете, не сохраняется.

### Какого размера токен он принимает? {#faq.limits}

До {{facts.limits.MAX_TOKEN}} символов. Больший: «{{ui:messages.tooLarge max=MAX_TOKEN}}»

### Каким стандартам он следует? {#faq.standards}

[RFC 7519](https://www.rfc-editor.org/rfc/rfc7519.html) (JSON Web Token), [RFC 7515](https://www.rfc-editor.org/rfc/rfc7515.html)
(подпись, JWS), [RFC 7518](https://www.rfc-editor.org/rfc/rfc7518.html) (алгоритмы),
[RFC 7517](https://www.rfc-editor.org/rfc/rfc7517.html) (ключи в виде JWK и JWKS), [RFC 8037](https://www.rfc-editor.org/rfc/rfc8037.html)
(EdDSA) и [RFC 4648](https://www.rfc-editor.org/rfc/rfc4648.html#section-5) (Base64url). Сообщения инструмента называют
разделы, на которых они основаны.

## Похожие инструменты {#related}

{{facts.related}}

{{facts.checked}}
