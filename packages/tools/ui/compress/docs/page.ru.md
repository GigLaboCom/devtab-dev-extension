---
title: Распаковка gzip, zlib, zstd и brotli без сети
description: 'Распаковывайте gzip, zlib, deflate, zstd и brotli из Base64, hex или файла и сжимайте текст для тестов. Всё работает во вкладке браузера: ничего не загружается.'
draft: true
keywords: [распаковать gzip, gunzip, распаковать base64 gzip, zlib inflate, распаковать zstd, декодировать brotli, сжать gzip]
params:
  keyphrases: [распаковать gzip, распаковать base64 gzip]
---

# Распаковка gzip, zlib, zstd и brotli без сети

{{facts.summary}}

{{media.demo}}

Инструмент открывает сжатые значения из лога, cookie, очереди сообщений или тела ответа (`H4sI…`, `eJz…`, `KLUv/…`) и
показывает, что внутри, с размерами до и после. Он умеет и обратное: готовит такое значение для теста.

Он работает во вкладке браузера, без сети. Ни входные данные, ни результат никуда не отправляются.

## Как это работает {#how}

В режиме {{ui:options.decompress}} вставьте Base64 или hex в {{ui:panes.input}} либо дайте файл: выберите
{{ui:inputs.file}} и перетащите его или вставьте файл в любое место страницы. Если формат — {{ui:formats.auto}}, gzip,
zlib и zstd узнаются по первым байтам. У сырого deflate и brotli сигнатуры нет: выберите их в {{ui:options.format}}.

Результат показывается как текст, если его байты — текст в UTF-8, иначе в hex; {{ui:options.view}} переключает между
ними. Строка под панелями называет формат, размеры и степень сжатия, а для gzip следом идут поля его заголовка. Если
результат сам является сжатыми данными, {{ui:buttons.decompressAgain}} открывает его так же.

Слишком большой для показа результат выводится предпросмотром, а {{ui:buttons.save}} записывает его в файл по мере
получения. Работа идёт в фоновых worker, поэтому страница продолжает отвечать. Инструмент останавливается на
{{facts.limits.MAX_OUTPUT}} байт результата, чтобы бомба распаковки не заполнила память.

В режиме {{ui:options.compress}} текст, hex, Base64 или файл превращается в gzip, zlib, сырой deflate, zstd или brotli
и показывается в Base64 или hex. Одинаковый вход всегда даёт одинаковые байты: в заголовке gzip нет ни имени, ни
времени, если вы их не попросили.

## Пошагово {#steps}

### Распакуйте значение gzip {#tour.main}

1. Вставьте Base64. gzip узнаётся по первым байтам, и показывается текст внутри. {#step.main.paste}
2. Заголовок gzip: здесь нет ни имени файла, ни времени, система — Unix. {#step.main.header}
3. {{kit:copy.copy}} копирует текст в буфер обмена. {#step.main.copy}

### У brotli нет сигнатуры {#tour.brotli}

{{media.shot.not-recognised}}

1. У brotli нет сигнатуры, поэтому формат не узнан. {#step.brotli.paste}
2. Выберите brotli в {{ui:options.format}}: появится текст. {#step.brotli.choose}

### Сожмите текст {#tour.compress}

1. Переключитесь на {{ui:options.compress}}. {#step.compress.direction}
2. Введите текст: данные gzip появятся в Base64 вместе с размерами. {#step.compress.text}

## Настройки {#settings}

{{facts.settings}}

- В какую сторону работает инструмент. У каждого направления свой вход. {#setting.direction}
- {{ui:options.decompress}}: формат данных. {{ui:formats.auto}} читает первые байты. {#setting.dFormat}
- {{ui:options.compress}}: формат, в котором писать. {#setting.cFormat}
- Только zstd: чем выше уровень, тем меньше данные и дольше работа. {#setting.zstdLevel}
- Только brotli: чем выше качество, тем меньше данные и дольше работа. {#setting.brotliQuality}
- Только gzip файла: записывает имя файла и время изменения в заголовок, как gzip по умолчанию. {#setting.keepName}
- {{ui:options.decompress}}: как записан вход, или файл. {#setting.dInput}
- {{ui:options.compress}}: как записан вход, или файл. {#setting.cInput}
- {{ui:options.decompress}}: как показан результат. Текстом, если его байты — текст в UTF-8, иначе hex, пока вы не
  выберете. {#setting.view}
- {{ui:options.compress}}: как записаны сжатые байты. {#setting.encoding}

## Лимиты {#limits}

{{facts.limits}}

## Что остаётся на вашем компьютере {#privacy}

{{facts.history}}

## С новой вкладки {#new-tab}

{{facts.newTab}}

## Вопросы и ответы {#faq}

### Почему он пишет, что формат не узнан? {#faq.unrecognised}

{{ui:formats.auto}} смотрит только на первые байты: gzip начинается с `1f 8b`
([RFC 1952, раздел 2](https://www.rfc-editor.org/rfc/rfc1952.html#section-2)), zlib — с двухбайтового заголовка, у
которого сходится проверка ([RFC 1950, раздел 2](https://www.rfc-editor.org/rfc/rfc1950.html#section-2)), zstd — с
`28 b5 2f fd` ([RFC 8878, раздел 3.1.1](https://www.rfc-editor.org/rfc/rfc8878.html#section-3.1.1)). Сырой deflate и
brotli не начинаются с таких байтов, поэтому инструмент говорит {{ui:errors.notRecognised}} Выберите формат в
{{ui:options.format}}. Если вход записан иначе, инструмент говорит {{ui:hints.base64}} или {{ui:hints.hex}}

### Что значат H4sI, eJz и KLUv/ в начале? {#faq.prefixes}

Это первые байты формата, записанные в Base64. `1f 8b 08` у gzip превращается в `H4sI`, обычный заголовок zlib `78 9c`
— в `eJ`, как в `eJz…`, а `28 b5 2f fd` у zstd — в `KLUv/`. Вставьте такое значение при {{ui:options.inputEncoding}},
равном Base64, и {{ui:formats.auto}} найдёт формат.

### Чем отличаются gzip, zlib и сырой deflate? {#faq.wrappers}

Во всех трёх лежат одни и те же данные deflate ([RFC 1951](https://www.rfc-editor.org/rfc/rfc1951.html)). Сырой deflate
— это только эти данные. zlib добавляет двухбайтовый заголовок и контрольную сумму Adler-32 в конце
([RFC 1950](https://www.rfc-editor.org/rfc/rfc1950.html#section-2)). gzip добавляет более длинный заголовок, который
может нести имя файла и время, а в конце — CRC-32 и длину
([RFC 1952](https://www.rfc-editor.org/rfc/rfc1952.html#section-2)); инструмент показывает поля заголовка под
результатом. Кодирование HTTP с названием `deflate` — это zlib, а не сырой deflate
([RFC 9110, раздел 8.4.1.2](https://www.rfc-editor.org/rfc/rfc9110.html#section-8.4.1.2)).

### Что значат сообщения об ошибках? {#faq.messages}

- {{ui:errors.truncated}} zstd и brotli говорят об этом своими словами: {{ui:errors.zstdTruncated}}
  {{ui:errors.brotliTruncated}}
- {{ui:errors.gzipCrc}} {{ui:errors.gzipLength}} {{ui:errors.zlibAdler}} {{ui:errors.zstdChecksum}} Контрольная сумма
  в конце — собственная проверка формата, что данные дошли целиком.
- {{ui:errors.invalidDeflate}}
- {{ui:errors.notGzip}} {{ui:errors.notZstd}} Формат выбран вручную, а данные начинаются иначе.
- Потоку zlib может понадобиться заданный словарь, которого нет в данных; инструмент называет его id и продолжить не
  может.
- Ошибка в Base64 или hex называет строку и столбец первого неверного символа.

### Почему распаковка остановилась? {#faq.bomb}

Малые сжатые данные могут развернуться в огромный результат. Инструмент останавливается на {{facts.limits.MAX_OUTPUT}}
байт результата и говорит, сколько входа дало столько выхода и с каким коэффициентом, чтобы страница не заполнила
память. По той же причине он отклоняет кадр zstd, просящий большое окно: {{ui:errors.zstdWindow}}

### Почему результат показан в hex, а не текстом? {#faq.hex}

Результат показывается текстом, только если его байты — корректный UTF-8; иначе это hex, а заметка говорит, начиная с
какого байта это не текст или где стоит нулевой байт. {{ui:options.view}} всё равно покажет его как текст, hex или
Base64. Если результат сам является сжатыми данными, заметка говорит об этом, а {{ui:buttons.decompressAgain}} открывает
его.

### Можно ли выбрать уровень сжатия? {#faq.level}

Для zstd выберите {{ui:options.level}}, по умолчанию {{facts.defaults.zstdLevel}}; для brotli — {{ui:options.quality}},
по умолчанию {{facts.defaults.brotliQuality}}. gzip, zlib и сырой deflate делает браузерный
[CompressionStream](https://developer.mozilla.org/en-US/docs/Web/API/CompressionStream/CompressionStream), у которого
уровня нет. Одинаковый вход всегда даёт одинаковые байты: в заголовке gzip нет ни имени, ни времени, пока не включено
{{ui:options.keepName}}.

### Какой размер входа он принимает? {#faq.limits}

В текстовом поле — до {{facts.limits.MAX_TEXT_INPUT}} знаков; больше — и инструмент скажет
{{ui:errors.textTooLarge max=MAX_TEXT_INPUT}} У файла такого предела нет: он читается по частям. Результат
останавливается на {{facts.limits.MAX_OUTPUT}} байт. Исключение — сжатие brotli: {{ui:errors.brotliTooLarge}} До
{{facts.limits.LIVE_INPUT}} знаков результат следует за каждым изменением; больший вход обрабатывается, когда вы
перестали печатать.

### Загружаются ли мои данные куда-нибудь? {#faq.sent}

Нет. Инструмент распаковывает и сжимает во вкладке браузера, в фоновых worker; код zstd и brotli входит в сам
инструмент, а его код не делает сетевых запросов, поэтому он работает и без сети. С Pro история хранит в этом браузере
то, что вы распаковали или сжали, формат, параметры и размеры, открытым текстом: мастер-пароль их не шифрует. Вход
больше {{facts.limits.MAX_KEPT_INPUT}} байт, имя файла и результат не хранятся никогда.

### Каким стандартам он следует? {#faq.standards}

[RFC 1951](https://www.rfc-editor.org/rfc/rfc1951.html) (deflate), [RFC 1950](https://www.rfc-editor.org/rfc/rfc1950.html)
(zlib), [RFC 1952](https://www.rfc-editor.org/rfc/rfc1952.html) (gzip), [RFC 8878](https://www.rfc-editor.org/rfc/rfc8878.html)
(zstd) и [RFC 7932](https://www.rfc-editor.org/rfc/rfc7932.html) (brotli). Несколько членов gzip распаковываются один за
другим, а байты после конца данных игнорируются с заметкой.

## Похожие инструменты {#related}

{{facts.related}}

{{facts.checked}}
