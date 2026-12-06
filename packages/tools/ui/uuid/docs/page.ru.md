---
title: Генератор и декодер UUID и ULID
description: 'Создавайте UUID v4, v7, v5 и v3 или ULID, по одному или тысячами, и разбирайте любой: версию, вариант и время внутри него. Работает во вкладке.'
draft: true
keywords: [генератор uuid, uuid v4, uuid v7, генератор ulid, декодер uuid, генератор guid, uuid v5]
params:
  keyphrases: [генератор uuid, декодер uuid]
---

# Генератор и декодер UUID и ULID

{{facts.summary}}

{{media.demo}}

Инструмент «UUID / ULID» создаёт идентификаторы и читает их. {{ui:generate.title}} создаёт UUID версий 4, 7, 5 и 3,
нулевой и максимальный UUID и ULID, по одному или пачкой. {{ui:inspect.title}} читает вставленный UUID или ULID: его
версию, вариант, время внутри и те же 128 бит, записанные иначе.

Он работает во вкладке браузера и без сети. Случайные биты берутся из криптографического генератора браузера, и ничто не
отправляется.

## Как это работает {#how}

Выберите, что создавать, в {{ui:generate.type}}. Для {{ui:types.v4}}, {{ui:types.v7}} и {{ui:types.ulid}} новая пачка
создаётся при открытии инструмента, при смене типа или {{ui:generate.count}} и при нажатии {{ui:generate.generate}}.
{{ui:generate.format}} и {{ui:generate.uppercase}} переписывают показанные идентификаторы и новых не создают.
{{ui:generate.copy}}, а для пачки {{ui:generate.copyAll}}, копирует их по одному в строке.

UUID v7 и ULID начинаются со времени в миллисекундах, поэтому сортируются в порядке создания. На одной странице каждый
новый UUID v7 больше предыдущего, даже в пределах одной миллисекунды.

{{ui:types.v5}} и {{ui:types.v3}} делаются из {{ui:generate.namespace}} и {{ui:generate.name}}: одна и та же пара всегда
даёт один и тот же UUID. {{ui:types.nil}} и {{ui:types.max}} — два фиксированных значения RFC 9562.

Вставьте один идентификатор в {{ui:inspect.paste}}: с дефисами или без, в фигурных скобках, с префиксом urn:uuid:, в любом
регистре. Таблица называет его вид, версию и вариант, показывает время UUID v1, v6, v7 и ULID в UTC, по местному времени и
относительно текущего и даёт тот же идентификатор как ULID или как UUID. Неверная длина или знак называются с позицией.

## Пошагово {#steps}

### Пачка UUID v7, затем разбор одного {#tour.main}

1. Выберите {{ui:types.v7}}. {#step.main.type}
2. Создайте пять: они сортируются в порядке создания. {#step.main.count}
3. {{ui:generate.copyAll}} копирует их по одному в строке. {#step.main.copy}
4. Вставьте один в {{ui:inspect.title}}: он покажет, когда был создан. {#step.main.inspect}

### UUID по имени {#tour.named}

{{media.shot.v5}}

1. Выберите {{ui:types.v5}}: появятся пространство имён и имя. {#step.named.type}
2. Одни и те же пространство имён и имя всегда дают один UUID. {#step.named.name}
3. {{ui:types.v3}} использует MD5 вместо SHA-1; предпочтителен v5. {#step.named.md5}

## Настройки {#settings}

{{facts.settings}}

- Что создаётся. {{ui:types.v4}} — 122 случайных бита; {{ui:types.v7}} и {{ui:types.ulid}} начинаются со времени;
  {{ui:types.v5}} и {{ui:types.v3}} делаются из пространства имён и имени. {#setting.type}
- Сколько идентификаторов случайного типа создаётся сразу, по одному в строке. {#setting.count}
- Как записывается UUID: с дефисами, без них, в фигурных скобках или как URN. У ULID одна форма. {#setting.format}
- Пишет шестнадцатеричные цифры UUID заглавными. Префикс urn:uuid: остаётся строчным. {#setting.uppercase}
- Пространство имён UUID v5 и v3: одно из четырёх, определённых RFC 9562, или ваше. {#setting.namespace}
- Ваше пространство имён, UUID, используемое с {{ui:namespaces.custom}}. Запоминается до следующего раза.
  {#setting.customNamespace}

## Лимиты {#limits}

{{facts.limits}}

## Что остаётся на вашем компьютере {#privacy}

{{facts.history}}

## С новой вкладки {#new-tab}

{{facts.newTab}}

## Вопросы и ответы {#faq}

### Чем отличаются UUID v4, UUID v7 и ULID? {#faq.modes}

{{ui:types.v4}} — это 122 случайных бита и больше ничего
([RFC 9562, раздел 5.4](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.4)). {{ui:types.v7}} начинается со времени в
миллисекундах в первых 48 битах, затем идут счётчик и случайные биты
([RFC 9562, раздел 5.7](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.7)). У {{ui:types.ulid}} те же 48 бит времени
и 80 случайных бит, записанные 26 знаками. Поскольку время стоит первым, UUID v7 и ULID сортируются в порядке создания,
как текст и как байты, что держит новые ключи базы данных рядом друг с другом в индексе
([RFC 9562, раздел 6.11](https://www.rfc-editor.org/rfc/rfc9562.html#section-6.11)). На одной странице каждый новый UUID v7
больше предыдущего, даже в пределах одной миллисекунды; ULID, созданный в ту же миллисекунду, — это предыдущий плюс
один.

### Могут ли два UUID совпасть? {#faq.collision}

UUID v4 — это 122 случайных бита от браузерного
[`crypto.getRandomValues`](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues), криптографически
стойкого генератора, как просит RFC 9562 ([раздел 6.9](https://www.rfc-editor.org/rfc/rfc9562.html#section-6.9)). Повтор
в принципе возможен, и RFC просит взвесить, чего он стоил бы в вашем приложении
([раздел 6.7](https://www.rfc-editor.org/rfc/rfc9562.html#section-6.7)). UUID v7 и ULID, созданные на одной странице, не
повторяются никогда: каждый больше предыдущего. UUID v5 и v3 повторяются нарочно: одни и те же пространство имён и имя
дают один UUID.

### Как работают UUID v5 и v3? {#faq.named}

Они хешируют {{ui:generate.namespace}} и {{ui:generate.name}}: SHA-1 для v5, MD5 для v3
([RFC 9562, раздел 5.5](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.5) и
[раздел 5.3](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.3)). Одна и та же пара всегда даёт один и тот же UUID:
пространство имён DNS и `www.example.com` дают `2ed6657d-e927-568b-95e1-2665a8aea6a2`, пример из
[RFC 9562, приложение A.4](https://www.rfc-editor.org/rfc/rfc9562.html#appendix-A.4). Имя берётся как набрано, в UTF-8:
пробел перед ним даёт другой UUID. DNS, URL, OID и X.500 — пространства имён из
[раздела 6.6](https://www.rfc-editor.org/rfc/rfc9562.html#section-6.6); с {{ui:namespaces.custom}} пространством имён
служит любой UUID, а всё остальное получает {{ui:errors.namespace}} {{ui:generate.v3Hint}}

### GUID — это то же, что UUID? {#faq.guid}

Да. RFC 9562 определяет UUID, известные также как GUID ([раздел 1](https://www.rfc-editor.org/rfc/rfc9562.html#section-1)).
Инструмент читает GUID в фигурных скобках и в верхнем регистре и пишет его с {{ui:formats.braces}} и
{{ui:generate.uppercase}}.

### Какой длины UUID и строчными или прописными он пишется? {#faq.format}

128 бит, записанных как 32 шестнадцатеричные цифры или 36 знаков с четырьмя дефисами
([RFC 9562, раздел 4](https://www.rfc-editor.org/rfc/rfc9562.html#section-4)). Прописные, строчные и смешанные буквы — один
и тот же UUID. {{ui:generate.format}} пишет его как {{ui:formats.standard}}, {{ui:formats.noHyphens}},
{{ui:formats.braces}} или {{ui:formats.urn}} с `urn:uuid:`, а {{ui:generate.uppercase}} меняет только шестнадцатеричные
цифры. {{ui:types.nil}} — это все нули, а {{ui:types.max}} — все единицы
([разделы 5.9](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.9) и
[5.10](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.10)). ULID — 26 знаков в единственной форме.

### Можно ли получить время из UUID? {#faq.time}

Из UUID v1, v6 и v7 и ULID — да. Вставьте его в {{ui:inspect.title}}: строка {{ui:inspect.rows.time}} покажет, когда он
был создан, в UTC, по местному времени и относительно текущего. UUID v1 и v6 считают интервалы по 100 наносекунд с
1582-10-15 ([RFC 9562, раздел 5.1](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.1)); UUID v7 и ULID считают
миллисекунды с 1970 года. Для v1 и v6 инструмент показывает ещё {{ui:inspect.rows.clockSequence}} и
{{ui:inspect.rows.node}}. У UUID v4 времени нет: его строка {{ui:inspect.rows.fields}} говорит
{{ui:inspect.values.fields.random}}. У v5 и v3: {{ui:inspect.values.fields.nameBased}}

### Можно ли превратить UUID в ULID и обратно? {#faq.convert}

Да: оба — 128 бит. {{ui:inspect.title}} показывает {{ui:inspect.rows.asUlid}} для UUID и {{ui:inspect.rows.asUuid}} для
ULID, у каждого своя кнопка копирования. {{ui:inspect.notes.asUlid}} Для ULID, биты которого не образуют UUID v7,
заметка говорит {{ui:inspect.notes.asUuid}}

### Что значат сообщения {{ui:inspect.title}}? {#faq.messages}

- Неверная длина: у UUID 36 знаков с дефисами или 32 без них, у ULID 26. Инструмент говорит, сколько получил. Пробелы по
  краям, префикс `urn:uuid:` и скобки сначала снимаются.
- Пропущенный дефис или знак, не являющийся шестнадцатеричной цифрой, называется с позицией, считая с 1.
- ULID использует Base32 Крокфорда без букв I, L, O и U; другой знак называется с позицией.
- {{ui:inspect.errors.ulidFirst}}
- {{ui:inspect.errors.onePerLine}} В тексте больше одной строки.

### Сколько он может создать сразу? {#faq.limits}

До {{facts.limits.MAX_COUNT}} в одной пачке; иначе {{ui:errors.count max=MAX_COUNT}} Имя UUID v5 и v3 принимает до
{{facts.limits.MAX_NAME}} знаков. Два сообщения редки: {{ui:errors.ulidOverflow}} 80 случайных бит ULID наращиваются
в пределах одной миллисекунды, и счёт вышел за конец. {{ui:errors.clockRange}} 48 бит времени вмещают миллисекунды
до 10889 года.

### Безопасно ли создавать UUID здесь? {#faq.safe}

Случайные биты берутся из криптографического генератора браузера, SHA-1 для v5 — из его Web Crypto, а код инструмента не
делает сетевых запросов, поэтому он работает без сети. С Pro история хранит созданные или разобранные идентификаторы
вместе с пространством имён и именем UUID v5 и v3 открытым текстом: мастер-пароль их не шифрует. UUID — это идентификатор,
а не секрет: RFC 9562 говорит не считать UUID трудноугадываемыми и не использовать их как средства безопасности
([раздел 8](https://www.rfc-editor.org/rfc/rfc9562.html#section-8)).

## Похожие инструменты {#related}

{{facts.related}}

{{facts.checked}}
