---
title: WebP в PNG и PNG в WebP, JPEG
description: 'WebP в PNG и PNG в WebP, JPEG: меняйте размер, рисуйте SVG, делайте favicon.ico, на странице или расширением Chrome. Картинки остаются на вашем компьютере.'
keywords: [webp в png, png в webp, конвертер изображений, png в webp, png в jpg, webp в png, изменить размер изображения, svg в png, генератор фавиконок, конвертер ico]
params:
  keyphrases: [конвертер изображений, png в webp, генератор фавиконок]
---

# WebP в PNG и PNG в WebP: конвертер изображений

{{facts.summary}}

{{media.demo}}

Конвертер изображений меняет формат и размер картинок, рисует SVG в выбранном размере и делает favicon.ico и наборы
значков PNG из одной картинки. Он работает во вкладке браузера, без сети: картинки никуда не отправляются.

Он читает PNG, JPEG, WebP, GIF, BMP, ICO, AVIF и SVG, а пишет PNG, JPEG и WebP. Тип файла определяется по первым байтам,
а не по имени.

## Как это работает {#how}

В режиме {{ui:options.convert}} добавьте до {{facts.limits.MAX_FILES}} изображений через {{ui:drop.imagesChoose}},
перетащив их на страницу или вставив одно. Каждый файл перечисляется с типом, размером в пикселях и размером в байтах;
файл, который инструмент не может прочитать, сразу сообщает почему. Выберите формат и размер и нажмите
{{ui:options.convert}}. Изображения конвертируются по одному в фоновом worker, а каждый результат показывает
предпросмотр, размер и долю от оригинала, с {{ui:options.save}}. Два результата и больше можно сохранить вместе через
{{ui:options.saveAll}}.

Метаданные не копируются: EXIF (с камерой, датой и местом GPS), комментарии и цветовые профили отбрасываются, а цвета
переводятся в sRGB. Фото перед конвертацией поворачивается в нормальное положение.

В режиме {{ui:options.icons}} дайте одно изображение — квадрат от 512 px или SVG — и нажмите {{ui:options.makeIcons}}.
Инструмент делает favicon.ico с отмеченными вами размерами и выбранные наборы PNG и пишет строки HTML или манифеста,
которые их подключают, в {{ui:options.markup}}.

## Пошагово {#steps}

### Превратите скриншот в WebP {#tour.main}

1. Выберите изображение для конвертации. {#step.main.choose}
2. Выберите WebP в {{ui:options.format}}. {#step.main.format}
3. В {{ui:options.size}} выберите {{ui:sizeModes.width}}. {#step.main.size}
4. Введите ширину; высота подстроится. {#step.main.width}
5. {{ui:options.convert}} делает изображение WebP, готовое к сохранению. {#step.main.convert}

### Сделайте фавиконку из SVG {#tour.icons}

1. {{ui:options.icons}} переключает на изготовление значков. {#step.icons.task}
2. Выберите SVG: он рисуется заново в размере каждого значка. {#step.icons.source}
3. {{ui:options.makeIcons}} делает файлы и HTML, который их подключает. {#step.icons.make}

## Настройки {#settings}

{{facts.settings}}

- Конвертировать изображения или делать значки из одного изображения. {#setting.task}
- Формат результатов. PNG — без потерь; у JPEG нет прозрачности; WebP сохраняет прозрачность и может быть без потерь.
  {#setting.format}
- Качество кодировщика JPEG, от 1 до 100. Меньше — файлы меньше, артефактов больше. {#setting.jpegQuality}
- Качество кодировщика WebP, отдельное от JPEG. {#setting.webpQuality}
- Записывает WebP без потерь; поле качества тогда выключено. {#setting.lossless}
- Цвет, которым заливаются прозрачные области: в JPEG и в apple-touch-icon.png набора фавиконок. {#setting.background}
- Как выбирается новый размер: исходный, ширина или высота с сохранением пропорций, обе или процент. {#setting.sizeMode}
- Ширина результатов в пикселях. {#setting.width}
- Высота результатов в пикселях. {#setting.height}
- Масштаб в процентах. Для SVG — масштаб от его собственного размера. {#setting.percent}
- При заданных ширине и высоте: вписать изображение в них, заполнить их с обрезкой краёв или растянуть. {#setting.fit}
- Позволяет картинке стать больше, чем она есть. Без этого инструмент сохраняет исходный размер и говорит об этом. SVG
  рисуется в любом размере и без этого. {#setting.enlarge}
- Размеры внутри favicon.ico, от 16 до 256 пикселей. Если ничего не отмечено, favicon.ico не делается. {#setting.icoSizes}
- Как записаны изображения внутри favicon.ico: все как PNG или BMP до 48 px для программ, которые не читают PNG внутри
  .ico, например Windows XP. {#setting.icoImages}
- Наборы значков PNG для изготовления: фавиконки сайта, значки расширения браузера, значки устанавливаемого
  веб-приложения. {#setting.sets}

## Лимиты {#limits}

{{facts.limits}}

## Что остаётся на вашем компьютере {#privacy}

{{facts.history}}

## Используйте как расширение Chrome {#extension}

DevTab.Dev — расширение для Chrome, Edge и Firefox, и этот конвертер изображений — один из его инструментов. Установленное из Chrome Web Store, Microsoft Edge Add-ons или Firefox Add-ons, оно открывается во вкладке браузера без этого сайта, работает без сети и оставляет изображения, в том числе WebP в PNG, на вашем компьютере.

## Вопросы и ответы {#faq}

### Какие форматы он читает и пишет? {#faq.formats}

Он читает PNG, JPEG, WebP, GIF, BMP, ICO, AVIF и SVG, а пишет PNG, JPEG и WebP; {{ui:options.icons}} пишет ещё и
favicon.ico ([MDN: типы файлов изображений](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Image_types)).
Тип определяется по первым байтам файла, а не по имени: байты JPEG в файле с именем .png читаются как JPEG. HEIC и TIFF
распознаются и отклоняются по названию, потому что Chrome не умеет их декодировать. Всё остальное:
{{ui:says.notAnImage}}

### Что значат заметки под файлом? {#faq.notes}

- {{ui:says.animated}} Результат — неподвижная картинка.
- {{ui:says.depth16}}
- {{ui:says.cmyk}}
- В ICO несколько изображений: конвертируется то, которое декодирует Chrome, а заметка называет его размер.
- {{ui:says.undecodable}}
- {{ui:says.sizeUnknown}} Размер проверяется до любого декодирования.

### Сохраняет ли конвертация в JPEG прозрачность? {#faq.transparency}

Нет: в JPEG нет альфа-канала
([MDN: JPEG](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Image_types#jpeg_joint_photographic_experts_group_image)).
Инструмент говорит {{ui:says.jpegAlpha}} Цвет — {{ui:options.background}}, по умолчанию {{facts.defaults.background}}
(белый). PNG и WebP сохраняют прозрачность, в том числе WebP с потерями.

### Теряется ли качество при конвертации? {#faq.quality}

PNG — без потерь, как и WebP с {{ui:options.lossless}}: пиксели непрозрачной картинки получаются ровно такими, какими
были декодированы. JPEG и WebP с потерями меняют детали на размер через {{ui:options.quality}}, от
{{facts.limits.MIN_QUALITY}} до {{facts.limits.MAX_QUALITY}}: по умолчанию {{facts.defaults.jpegQuality}} у JPEG и
{{facts.defaults.webpQuality}} у WebP, у каждого своё. Число уходит кодировщику Chrome как доля единицы
([MDN: convertToBlob](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas/convertToBlob)). При включённом
{{ui:options.lossless}} {{ui:options.quality}} выключено.

### Удаляет ли он данные EXIF и место GPS? {#faq.metadata}

Да. {{ui:messages.metadata}} Фото с ориентацией в EXIF сначала поворачивается в нормальное положение, чтобы результат
выглядел так же без неё, и заметка под файлом об этом говорит.

### Загружаются ли мои изображения? {#faq.sent}

Нет. Изображения читаются, декодируются, масштабируются и кодируются во вкладке браузера и в её фоновом worker; код
инструмента не делает сетевых запросов, поэтому он работает и без сети. SVG рисуется только как картинка: его скрипты не
запускаются, и ничего из того, на что он ссылается, не загружается. Для такого SVG инструмент говорит
{{ui:says.svgActive}} С Pro: {{ui:messages.keeping}}

### Может ли он превратить SVG в большой PNG? {#faq.svg}

Да. SVG рисуется заново в выбранном размере, поэтому остаётся чётким, и {{ui:options.enlarge}} ему не нужно. Собственный
размер берётся из его width и height, а если их нет — из viewBox; если нет ни того ни другого, {{ui:says.svgDefault}}
Читается SVG до {{facts.limits.MAX_SVG_BYTES}} байт. Один случай отклоняется: {{ui:says.svgForeignObject}}

### Почему изображение не стало больше после изменения размера? {#faq.enlarge}

Картинка никогда не увеличивается молча. Без {{ui:options.enlarge}} инструмент сохраняет исходный размер и говорит об
этом; с ним заметка напоминает, что увеличение деталей не добавляет. При {{ui:sizeModes.both}} форму решает
{{ui:options.fit}}: {{ui:fits.contain}} сохраняет пропорции внутри рамки, {{ui:fits.cover}} заполняет её с обрезкой
краёв, а {{ui:fits.exact}} растягивает картинку до неё.

### Что он делает для фавиконки? {#faq.favicon}

favicon.ico с отмеченными вами размерами, от 16 до 256 пикселей, с изображениями, записанными как
{{ui:icoImageKinds.png}} или как {{ui:icoImageKinds.bmp}}. Набор {{ui:iconSets.favicon}} добавляет favicon-16x16.png,
favicon-32x32.png и apple-touch-icon.png в 180 пикселей с заливкой {{ui:options.background}}; {{ui:iconSets.extension}}
делает icon16.png, icon32.png, icon48.png и icon128.png; {{ui:iconSets.pwa}} делает icon-192.png и icon-512.png.
{{ui:options.markup}} даёт строки `<link rel="icon">`
([MDN: rel](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/rel)) и `icons` манифеста расширения
или веб-приложения ([W3C Web Application Manifest](https://www.w3.org/TR/appmanifest/)). Из неквадратного источника:
{{ui:says.notSquare}}

### Какого размера изображение он принимает? {#faq.limits}

До {{facts.limits.MAX_FILES}} файлов сразу; остальные пропускаются с заметкой. Файл до {{facts.limits.MAX_FILE_BYTES}}
байт и изображение, в заголовке которого заявлено не больше {{facts.limits.MAX_SOURCE_PIXELS}} пикселей: большее
заявление отклоняется до декодирования. Результат — не больше {{facts.limits.MAX_OUTPUT_PIXELS}} пикселей и
{{facts.limits.MAX_SIDE}} пикселей по стороне, это самый большой холст, который делает Chrome.

### Есть ли расширение Chrome с конвертером изображений? {#faq.extension}

Да: DevTab.Dev. Добавьте его в Chrome из Chrome Web Store, в Edge из Microsoft Edge Add-ons или в Firefox из Firefox Add-ons, и тот же конвертер изображений откроется из новой вкладки, без сети, ничего никуда не отправляя.

## Похожие инструменты {#related}

{{facts.related}}

{{facts.checked}}
