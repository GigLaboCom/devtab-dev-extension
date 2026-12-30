---
title: Проверка JSON и форматирование онлайн
description: 'Проверка JSON, форматирование и минификация на странице или расширением Chrome. Числа и порядок ключей остаются как есть, ошибка указывает строку.'
keywords: [проверка json, json форматтер, проверить json, валидатор json, форматировать json, минифицировать json, сортировка ключей json, json с комментариями, json beautifier, jsonc]
params:
  keyphrases: [json форматтер, проверить json]
---

# Проверка JSON и форматирование, расширение Chrome

{{facts.summary}}

{{media.demo}}

Инструмент JSON форматирует, проверяет и минифицирует JSON сразу, как вы его вставляете. Он работает во вкладке
браузера, в том числе без сети: текст никуда не отправляется.

Он меняет только оформление. Числа остаются как записаны, поэтому 20-значный id не округляется. Ключи идут в прежнем
порядке, пока вы не попросите их отсортировать, а повторяющийся ключ сохраняется, и о нём сообщается.

## Как это работает {#how}

Вставьте или наберите JSON в поле «{{ui:panes.input}}» либо откройте файл кнопкой «{{ui:options.openFile}}».
Результат сразу появится в поле «{{ui:panes.result}}». Под вводом инструмент пишет «{{ui:messages.valid}}» или называет
строку и столбец первой ошибки; нажмите на ошибку, и курсор встанет туда.

Ввод до {{facts.limits.LIVE_INPUT}} символов проверяется при каждом изменении. Более длинный ждёт нажатия кнопки
«{{ui:options.run}}» и обрабатывается в фоновом потоке, поэтому страница продолжает отвечать. Инструмент принимает до
{{facts.limits.MAX_INPUT}} символов.

## Пошагово {#steps}

### Форматирование, сортировка и минификация {#tour.main}

1. Вставьте JSON — он сразу отформатирован, статус: «{{ui:messages.valid}}». {#step.main.paste}
2. Включите «{{ui:options.sortKeys}}»: ключи по алфавиту, массивы без изменений. {#step.main.sort}
3. Режим «{{ui:options.minify}}»: одна строка без пробелов. {#step.main.minify}
4. «{{kit:copy.copy}}» кладёт результат в буфер. {#step.main.copy}

### JSON с комментариями {#tour.comments}

{{media.shot.comment-refused}}

1. Комментарий — не JSON: указаны строка и столбец. {#step.comments.refused}
2. С включённой настройкой «{{ui:options.allowComments}}» строгий JSON: без комментария и запятой.
   {#step.comments.allowed}

## Настройки {#settings}

{{facts.settings}}

- Режим «{{ui:options.format}}» печатает JSON с отступами. Режим «{{ui:options.minify}}» убирает все пробелы и переносы
  строк, без которых можно обойтись. {#setting.mode}
- Насколько сдвигается каждый уровень в режиме «{{ui:options.format}}». {#setting.indent}
- Расставляет ключи каждого объекта по алфавиту, на всех уровнях. Массивы сохраняют порядок. Удобно перед сравнением
  двух документов. {#setting.sortKeys}
- Принимает JSON с комментариями и лишними запятыми в конце, например tsconfig.json. Результат — строгий JSON:
  комментарии и лишние запятые убираются, а заметка сообщает, сколько их было. {#setting.allowComments}

## Ограничения {#limits}

{{facts.limits}}

## Что остаётся на вашем компьютере {#privacy}

{{facts.history}}

## С новой вкладки {#new-tab}

{{facts.newTab}}

## Используйте как расширение Chrome {#extension}

DevTab.Dev — расширение для Chrome, Edge и Firefox, и этот форматтер JSON — один из его инструментов. Установленное из Chrome Web Store, Microsoft Edge Add-ons или Firefox Add-ons, оно открывается во вкладке браузера без этого сайта, работает без сети и оставляет JSON на вашем компьютере.

## Вопросы и ответы {#faq}

### Почему мой JSON недопустим? {#faq.invalid}

Инструмент называет строку и столбец первой ошибки и говорит, что не так; нажмите на ошибку, и курсор встанет туда.
Обычные причины, словами инструмента:

- {{logic:trailing comma}}: запятая после последнего элемента объекта или массива. В JSON её нет
  ([RFC 8259, разделы 4 и 5](https://www.rfc-editor.org/rfc/rfc8259.html#section-4)).
- {{logic:strings must be in double quotes}} или {{logic:property names must be in double quotes}}: одинарные кавычки
  есть в JavaScript, но не в JSON ([RFC 8259, раздел 7](https://www.rfc-editor.org/rfc/rfc8259.html#section-7)).
- {{logic:expected a property name in double quotes}}: ключ без кавычек.
- «{{ui:messages.commentsNotAllowed}}»: комментарий.

### Что значат остальные сообщения об ошибках? {#faq.messages}

- {{logic:unexpected end of input}}: текст кончается раньше, чем закрыты объект, массив или строка.
- {{logic:unexpected text after the JSON value: several values, one per line, are JSON Lines, which this tool does not read}}:
  инструмент читает одно значение JSON.
- {{logic:leading zeros are not allowed}}: число вроде `01`
  ([RFC 8259, раздел 6](https://www.rfc-editor.org/rfc/rfc8259.html#section-6)).
- {{logic:empty input}}: ничего нет или только пробелы и переносы строк.
- Невидимый символ, например неразрывный пробел, скопированный с веб-страницы, называется своим кодовым пунктом и
  словами {{logic:(an invisible character)}}.
- «{{ui:messages.notUtf8}}»: файл должен быть в UTF-8 ([RFC 8259, раздел 8.1](https://www.rfc-editor.org/rfc/rfc8259.html#section-8.1)).

### Бывают ли в JSON комментарии? {#faq.comments}

В строгом JSON нет: в [RFC 8259](https://www.rfc-editor.org/rfc/rfc8259.html) комментариев нет, и инструмент пишет
«{{ui:messages.commentsNotAllowed}}». Файлы вроде tsconfig.json — это JSON с комментариями и лишними запятыми в конце.
Если включить «{{ui:options.allowComments}}», инструмент пишет «{{ui:messages.validWithComments}}», а результат — строгий
JSON без комментариев и лишних запятых; заметка сообщает, сколько их убрано.

### Изменит ли он мои числа или порядок ключей? {#faq.numbers}

Нет. Числа копируются как написаны: `12345678901234567890` не округляется, а `1.0` остаётся `1.0`. Если число нельзя
точно записать в double, заметка сообщает, что `JSON.parse` в JavaScript его изменил бы
([RFC 8259, раздел 6](https://www.rfc-editor.org/rfc/rfc8259.html#section-6)). Ключи сохраняют порядок, пока не включена
«{{ui:options.sortKeys}}». Повторяющийся ключ остаётся и попадает в отчёт: парсеры расходятся в том, какой из них
побеждает ([RFC 8259, раздел 4](https://www.rfc-editor.org/rfc/rfc8259.html#section-4)).

### Чем отличаются «{{ui:options.format}}» и «{{ui:options.minify}}»? {#faq.modes}

«{{ui:options.format}}» печатает JSON с отступами: по умолчанию {{facts.defaults.indent}}, либо «{{ui:indents.spaces4}}»
или «{{ui:indents.tab}}» в настройке «{{ui:options.indent}}». «{{ui:options.minify}}» убирает все пробелы и переносы
строк, без которых можно обойтись, и даёт одну строку. Оба режима проверяют JSON одинаково и копируют числа, строки и
их экранирование как написано.

### Какого размера JSON он принимает? {#faq.limits}

До {{facts.limits.MAX_INPUT}} символов; больше — инструмент пишет «{{ui:messages.tooLarge max=MAX_INPUT}}» Файл
больше этого числа байт не читается: «{{ui:messages.fileTooLarge max=MAX_INPUT}}» До
{{facts.limits.LIVE_INPUT}} символов проверяются при каждом изменении. Больший ввод получает сообщение
«{{ui:messages.large}}» и обрабатывается в фоновом потоке, поэтому страница продолжает отвечать. Вложенность глубже
{{facts.limits.MAX_DEPTH}} уровней останавливает проверку.

### Отправляется ли куда-нибудь вставленный JSON? {#faq.sent}

Нет. Инструмент форматирует и проверяет в самой вкладке браузера, его код не делает сетевых запросов, поэтому он
работает и без сети. В Pro история хранит то, с чем вы работаете, в этом браузере, а JSON хранит открытым: мастер-пароль
его не шифрует.

### Может ли он проверить JSON по схеме? {#faq.schema}

Нет, этот инструмент проверяет только синтаксис. {{tool:json-schema}} проверяет JSON по схеме JSON Schema.

### Какому стандарту он следует? {#faq.standard}

[RFC 8259](https://www.rfc-editor.org/rfc/rfc8259.html), стандарту JSON. Его заметки называют разделы, на которых они
основаны: метка порядка байтов в начале пропускается, о чём говорит «{{ui:notes.bom}}»

### Есть ли расширение Chrome с форматтером JSON? {#faq.extension}

Да: DevTab.Dev. Добавьте его в Chrome из Chrome Web Store, в Edge из Microsoft Edge Add-ons или в Firefox из Firefox Add-ons, и тот же форматтер JSON откроется из новой вкладки, без сети, ничего никуда не отправляя.

## Похожие инструменты {#related}

{{facts.related}}

{{facts.checked}}
