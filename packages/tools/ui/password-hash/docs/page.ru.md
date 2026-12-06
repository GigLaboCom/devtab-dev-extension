---
title: Генератор и проверка хешей паролей
description: 'Делайте и проверяйте хеши паролей bcrypt, Argon2, scrypt и PBKDF2 с рекомендуемой стоимостью и узнавайте, что говорит хеш. Ничто не покидает вкладку.'
draft: true
keywords: [генератор bcrypt, генератор хеша argon2, проверка bcrypt, хеш пароля, генератор htpasswd, scrypt, pbkdf2]
params:
  keyphrases: [генератор bcrypt, генератор хеша argon2, проверка хеша пароля]
---

# Генератор и проверка хешей паролей

{{facts.summary}}

{{media.demo}}

Инструмент «Хеш пароля» делает строки хешей, которые программы хранят вместо паролей: bcrypt, Argon2, scrypt и PBKDF2, в
форматах строк PHC, Django, passlib и htpasswd. Он также проверяет пароль по хешу и говорит, каким алгоритмом, с какими
параметрами и с какой солью хеш был сделан.

Он работает во вкладке браузера, без сети. Пароль никуда не отправляется и не хранится.

## Как это работает {#how}

В режиме {{ui:mode.hash}} введите пароль, выберите {{ui:fields.algorithm}} и нажмите {{ui:buttons.hash}}. Стоимость
начинается с сегодняшней рекомендации для алгоритма, которую называет строка под полями; о более низкой стоимости
предупреждают, а {{ui:buttons.useRecommended}} возвращает рекомендацию. Соль случайна, если вы не задали свою. Хеш
вычисляется в фоновом worker, поэтому страница продолжает отвечать; медленный можно остановить через
{{ui:buttons.cancel}}.

В режиме {{ui:mode.verify}} вставьте хеш и введите пароль. Инструмент сразу читает хеш: алгоритм, формат, параметры и соль,
с предупреждением, если стоимость ниже сегодняшнего минимума. {{ui:buttons.verify}} говорит, даёт ли пароль этот хеш.

Для Argon2 можно добавить {{ui:fields.secretKey}}. В строку хеша он не записывается, поэтому для проверки тот же ключ
нужен снова.

## Пошагово {#steps}

### Захешируйте пароль и проверьте его {#tour.main}

1. Введите пароль. Стоимость — рекомендуемая. {#step.main.password}
2. {{ui:buttons.hash}} делает хеш со случайной солью. {#step.main.hash}
3. В режиме {{ui:mode.verify}} инструмент читает хеш. {#step.main.verify}
4. {{ui:buttons.verify}} говорит, что пароль подходит. {#step.main.check}

### Неверный пароль {#tour.wrong}

1. Выберите {{ui:mode.verify}}. {#step.wrong.mode}
2. Вставьте хеш: инструмент назовёт алгоритм и параметры. {#step.wrong.hash}
3. Введите пароль. {#step.wrong.password}
4. {{ui:run.noMatch}} Отсутствующий секретный ключ Argon2 даёт то же. {#step.wrong.check}

### Стоимость за пределами лимитов {#tour.cost}

{{media.shot.too-much-memory}}

1. Память сверх предела отклоняется, а {{ui:buttons.hash}} ждёт. {#step.cost.memory}
2. {{ui:buttons.useRecommended}} возвращает рекомендуемую стоимость. {#step.cost.recommended}

## Настройки {#settings}

{{facts.settings}}

- {{ui:mode.hash}} делает хеш; {{ui:mode.verify}} проверяет по нему пароль. {#setting.mode}
- Алгоритм нового хеша. Для новых систем выбирайте Argon2id; остальные нужны, чтобы совпадать с существующими.
  {#setting.algorithm}
- Память Argon2 в КиБ. {#setting.argon2Memory}
- Число проходов Argon2 по памяти. {#setting.argon2Iterations}
- Число линий Argon2. {#setting.argon2Parallelism}
- Стоимость bcrypt: каждый шаг вверх удваивает работу. {#setting.bcryptCost}
- Стоимость scrypt: N — это 2 в этой степени. {#setting.scryptLogN}
- Размер блока scrypt. {#setting.scryptR}
- Параллелизм scrypt. {#setting.scryptP}
- Итерации PBKDF2-SHA256. {#setting.pbkdf2Sha256Iterations}
- Итерации PBKDF2-SHA512. {#setting.pbkdf2Sha512Iterations}
- Как записан хеш: форматы, которые предлагает выбранный алгоритм. {#setting.format}
- Как записана ваша соль. {#setting.saltFormat}

## Лимиты {#limits}

{{facts.limits}}

## Что остаётся на вашем компьютере {#privacy}

{{facts.history}}

## С новой вкладки {#new-tab}

{{facts.newTab}}

## Вопросы и ответы {#faq}

### Можно ли расшифровать хеш bcrypt или Argon2? {#faq.decrypt}

Нет. Хеш пароля — не шифрование: нет ключа, который превратил бы его обратно в пароль. Проверить пароль можно только
хешированием его заново с солью и параметрами, записанными в хеше, и сравнением результатов, а именно это и делает
{{ui:mode.verify}}: {{ui:run.verdictMatch}} или {{ui:run.verdictNoMatch}}

### Почему один и тот же пароль каждый раз даёт другой хеш? {#faq.salt}

Каждый новый хеш получает новую случайную соль, а соль записывается в строку хеша вместе с алгоритмом и параметрами. Так
что два хеша одного пароля различаются, и каждый всё равно проверяется: {{ui:mode.verify}} читает соль и параметры из
хеша. Соль случайна, если вы не задали свою.

### Какой алгоритм выбрать? {#faq.algorithm}

Для новой системы — Argon2id, основной вариант Argon2
([RFC 9106](https://www.rfc-editor.org/rfc/rfc9106.html#section-3.1)). {{ui:weaknesses.argon2i}}
{{ui:weaknesses.argon2d}} bcrypt, scrypt ([RFC 7914](https://www.rfc-editor.org/rfc/rfc7914.html)) и PBKDF2
([RFC 8018, раздел 5.2](https://www.rfc-editor.org/rfc/rfc8018.html#section-5.2)) нужны, чтобы совпадать с системами,
которые их уже используют. Строка под полями даёт рекомендуемые параметры каждого, а инструмент предупреждает ниже
минимума:

- {{ui:recommendations.argon2id}}
- {{ui:recommendations.bcrypt}}
- {{ui:recommendations.scrypt}}
- {{ui:recommendations.pbkdf2-sha256}}

### Почему bcrypt игнорирует конец длинного пароля? {#faq.bcrypt72}

bcrypt читает только первые 72 байта пароля, считая в UTF-8, где буква вне ASCII занимает от двух до четырёх
([RFC 3629](https://www.rfc-editor.org/rfc/rfc3629.html)). Более длинный пароль даёт тот же хеш, что и его первые 72
байта, и инструмент говорит об этом под полем. bcrypt также останавливается на символе NUL: {{ui:errors.nulNote}}
Argon2, scrypt и PBKDF2 читают пароль целиком.

### Что значат $2a$, $2b$ и $2y$? {#faq.prefix}

Это версии префикса modular crypt у bcrypt. Для пароля в UTF-8 они дают один и тот же хеш, поэтому инструмент проверяет
все три и пишет новый хеш как `$2b$` или `$2y$`, что выбирает {{ui:fields.format}}; строка htpasswd использует `$2y$`.
{{ui:hashErrors.bcrypt2x}} Хеш bcrypt имеет длину 60 знаков.

### Что такое секретный ключ (pepper)? {#faq.pepper}

Второй секрет, который Argon2 подмешивает в хеш, — его секретное значение K
([RFC 9106, раздел 3.1](https://www.rfc-editor.org/rfc/rfc9106.html#section-3.1)), хранимое отдельно от хешей.
{{ui:errors.secretNote}} Если хеш Argon2 не совпадает, инструмент добавляет: {{ui:errors.secretUnknown}}

### Что значат сообщения в режиме {{ui:mode.verify}}? {#faq.messages}

- {{ui:hashErrors.unknown}}
- Обычный дайджест MD5, SHA-1 или SHA-2 в hex, например 64 цифры SHA-256: это не хеш пароля, и его сравнивает
  {{tool:hash}}.
- Хеши MD5-crypt (`$1$`) и Apache MD5 (`$apr1$`) названы устаревшими схемами MD5 и не поддерживаются.
- {{ui:hashErrors.argon2V16}}
- {{ui:hashErrors.argon2KeyId}}
- Хеш, похожий на bcrypt, Argon2, scrypt или PBKDF2, но не читаемый: сообщение называет, что не так, например
  {{ui:problems.bcryptLength}} или {{ui:problems.argon2Params}}.

### Почему хеширование идёт так долго? {#faq.slow}

Нарочно: хеш пароля делают медленным, чтобы медленным был и подбор паролей
([RFC 8018, раздел 4.2](https://www.rfc-editor.org/rfc/rfc8018.html#section-4.2)). Стоимость bcrypt удваивает работу с
каждым шагом; Argon2 и scrypt ещё и занимают память. Хеш вычисляется в фоновом worker, поэтому страница продолжает
отвечать, а {{ui:buttons.cancel}} его останавливает. Параметры, которые заняли бы слишком много времени, отклоняются, а
если браузер не может дать память: {{ui:run.noMemory}}

### Отправляется ли мой пароль куда-нибудь или хранится? {#faq.sent}

Нет. {{ui:kept.always}} Код инструмента не делает сетевых запросов, и он работает без сети. С Pro история хранит хеши,
которые вы делаете или проверяете, только зашифрованными и никогда не хранит пароль или секретный ключ.

### Какой длины пароль, соль или хеш он принимает? {#faq.limits}

Пароль до {{facts.limits.MAX_PASSWORD_BYTES}} байт, соль до {{facts.limits.MAX_SALT_BYTES}} байт, секретный ключ до
{{facts.limits.MAX_SECRET_BYTES}} байт и хеш до {{facts.limits.MAX_HASH_CHARS}} знаков.

## Похожие инструменты {#related}

{{facts.related}}

{{facts.checked}}
