---
title: Convertir hex a rgb, hsl y contraste
description: 'Convertir hex a rgb, hsl, oklch, lab y Display P3, ver el nombre más cercano y comprobar el contraste WCAG. Nada sale de tu ordenador.'
draft: true
keywords: [convertir hex a rgb, conversor de color, hex a rgb, rgb a hex, hex a oklch, conversor hsl, comprobador de contraste, contraste wcag]
params:
  keyphrases: [conversor de color, comprobador de contraste]
---

# Convertir hex a rgb y otros colores CSS, con contraste

{{facts.summary}}

{{media.demo}}

La herramienta Color lee un color en cualquier notación de CSS Color 4 y lo escribe en todas las demás: HEX, RGB, HSL,
HWB, LAB, LCH, OKLAB, OKLCH y Display P3, con el nombre CSS del color o el más cercano. Debajo, comprueba el color como
texto sobre un fondo según los niveles de contraste de WCAG.

Funciona en la pestaña del navegador, sin conexión. Nada de lo que escribes se envía a ningún sitio.

## Cómo funciona {#how}

Escribe o pega un color en {{ui:panes.color}}, o elige uno con {{ui:options.pickColor}}. Donde Chrome lo permite,
{{ui:options.pickFromScreen}} toma el color de cualquier píxel de la pantalla. Un hex sin `#`, como `ff8800`, se lee
como hex, y la herramienta lo dice bajo el campo.

La tabla muestra el color en cada notación, cada una con su propio botón {{kit:copy.copy}}. LAB, LCH, OKLAB y OKLCH
describen el color tal como está escrito. HEX, RGB, HSL y HWB son sRGB: un color fuera de sRGB se lleva a él con el
mapeo de gama de CSS Color 4, y una línea bajo la muestra lo avisa y nombra el color que un navegador pintaría en su
lugar.

{{ui:panes.contrast}} toma el color como texto y {{ui:options.background}} como lo que hay detrás, blanco al principio.
Muestra un ejemplo, la relación de contraste y cinco comprobaciones WCAG. Un color semitransparente se mezcla primero,
y una nota dice con qué. {{ui:options.swap}} intercambia los dos campos.

## Paso a paso {#steps}

### Convertir un color y comprobar su contraste {#tour.main}

1. Pega un color: todas las notaciones se calculan al instante, con el nombre CSS más cercano. {#step.main.color}
2. Cada fila tiene su propio botón {{kit:copy.copy}}. {#step.main.copy}
3. Sobre negro el contraste es 8.77:1 y pasa todas las pruebas WCAG. {#step.main.background}

### Justo el contraste necesario {#tour.contrast}

1. El gris `#777777` sobre blanco da 4.47:1: no basta para texto normal en el nivel AA. {#step.contrast.grey}
2. Un paso más oscuro, `#767676` da 4.54:1 y lo supera. {#step.contrast.darker}

### Un color fuera de sRGB {#tour.gamut}

{{media.shot.gamut}}

1. Un color que ninguna pantalla sRGB muestra: la muestra lo enseña tal cual, junto a su sRGB más cercano. {#step.gamut.wide}

## Límites {#limits}

{{facts.limits}}

## Qué se queda en tu ordenador {#privacy}

{{facts.history}}

## Desde la nueva pestaña {#new-tab}

{{facts.newTab}}

## Preguntas y respuestas {#faq}

### ¿Qué notaciones puedo escribir? {#faq.notations}

Todas las notaciones de [CSS Color 4](https://www.w3.org/TR/css-color-4/): hex con 3, 4, 6 u 8 dígitos, los nombres CSS
y `transparent`, `rgb()`, `rgba()`, `hsl()`, `hsla()`, `hwb()`, `lab()`, `lch()`, `oklab()`, `oklch()` y `color()`
con los espacios {{logic:srgb}}, {{logic:srgb-linear}}, {{logic:display-p3}}, {{logic:a98-rgb}},
{{logic:prophoto-rgb}}, {{logic:rec2020}}, {{logic:xyz}}, {{logic:xyz-d50}} y {{logic:xyz-d65}}
([sección 10.1](https://www.w3.org/TR/css-color-4/#color-function)). Tanto la sintaxis moderna con espacios como la
antigua con comas se leen, con cualquier combinación de mayúsculas y minúsculas. Un valor fuera de rango se recorta
como lo recorta CSS: `rgb(300 -5 0)` es rojo; dentro de `color()` no se recorta nada. Un hex sin `#`, como `ff8800` o
`f80`, se lee como hex, y la línea bajo el campo lo dice.

### ¿Por qué dice que el texto no es un color CSS? {#faq.invalid}

{{ui:errors.notAColour}} La herramienta rechaza lo que rechaza CSS: un hex con 5 dígitos o con una letra después de la
`f` (`#12345`, `#ggg`), una función sin cerrar, `rgb(255, 136, 0 / 0.5)` con comas y barra mezcladas, `calc()` dentro
de una función, una palabra que no es un nombre de color, o dos colores a la vez. Los demás mensajes:

- {{ui:errors.unsupported}}
- `currentcolor`, `inherit`, `initial`, `unset`, `revert` y `revert-layer` toman su color de la página, así que la
  herramienta pide un color concreto en su lugar.
- Un color de más de {{facts.limits.MAX_INPUT}} caracteres se rechaza; los espacios de los bordes no cuentan.

### ¿Cómo se escribe la transparencia en hex? {#faq.alpha}

Con 8 dígitos, `#RRGGBBAA`, o 4, `#RGBA`: el último par es el alfa, `00` totalmente transparente y `ff` opaco
([CSS Color 4, sección 5.2](https://www.w3.org/TR/css-color-4/#hex-notation)). La herramienta escribe HEX con el alfa
solo cuando el color no es opaco, y las demás notaciones con ` / ` y el alfa con tres decimales: `#ff880080` es
`rgb(255 136 0 / 0.502)`. También se lee un alfa en porcentaje: `rgb(255 136 0 / 50%)` es `#ff880080`.

### ¿Qué significa que un color esté fuera de sRGB? {#faq.gamut}

OKLCH, OKLAB, LAB, LCH y `color()` pueden describir colores que una pantalla sRGB no puede mostrar. HEX, RGB, HSL y HWB
son sRGB, así que la herramienta lleva un color así a sRGB con el mapeo de gama de CSS Color 4: la luminosidad y el
tono se mantienen, y se reduce la saturación ([sección 14.2](https://www.w3.org/TR/css-color-4/#css-gamut-mapping)). La
línea bajo la muestra dice si el color aún está dentro de Display P3, da el hex mapeado y da el hex que los navegadores
pintan en su lugar, porque recortan cada canal: `oklch(70% 0.4 150)` se mapea a `#00c248` y se recorta a `#00d600`. La
muestra enseña el color tal como está escrito junto a su color sRGB. LAB, LCH, OKLAB y OKLCH conservan el color tal como
está escrito; Display P3 se mapea de la misma manera a su propia gama. Un color a menos de medio paso de 8 bits fuera
de sRGB cuenta como dentro.

### ¿Cómo se calcula la relación de contraste? {#faq.ratio}

Según WCAG 2.2: la [luminancia relativa](https://www.w3.org/TR/WCAG22/#dfn-relative-luminance) de ambos colores como
sRGB de 8 bits, y luego `(L1 + 0.05) / (L2 + 0.05)` con el más claro arriba
([relación de contraste](https://www.w3.org/TR/WCAG22/#dfn-contrast-ratio)), de 1:1 a 21:1. Intercambiar los colores da
la misma relación. La relación se muestra cortada a dos decimales, nunca redondeada hacia arriba, y las comprobaciones
usan la relación exacta: `#777777` sobre blanco es 4.478, se muestra como 4.47:1 y no supera 4.5:1; `#767676` da 4.54:1
y lo supera. Un color fuera de sRGB se mide por su color sRGB mapeado.

### ¿Qué significan las cinco comprobaciones WCAG? {#faq.checks}

- {{ui:checks.aaNormal}}: al menos 4.5:1, y {{ui:checks.aaLarge}}: al menos 3:1
  ([criterio de éxito 1.4.3](https://www.w3.org/TR/WCAG22/#contrast-minimum)).
- {{ui:checks.aaaNormal}}: al menos 7:1, y {{ui:checks.aaaLarge}}: al menos 4.5:1
  ([criterio de éxito 1.4.6](https://www.w3.org/TR/WCAG22/#contrast-enhanced)).
- {{ui:checks.nonText}}: al menos 3:1 para lo que la gente necesita ver para usar un control o entender un gráfico
  ([criterio de éxito 1.4.11](https://www.w3.org/TR/WCAG22/#non-text-contrast)).

El texto grande es de al menos 18 puntos, o 14 puntos en negrita ([WCAG 2.2](https://www.w3.org/TR/WCAG22/#dfn-large-scale)).

### ¿Cómo comprueba un color semitransparente? {#faq.translucent}

El contraste se mide entre colores opacos, así que la herramienta mezcla primero: un fondo semitransparente sobre
blanco, y luego un color de texto semitransparente sobre ese fondo. Una nota bajo la relación lo dice y nombra el color
mezclado. El negro a media opacidad, `#00000080`, como texto sobre blanco se mide como `#7f7f7f`: 4.00:1.

### ¿Cómo encuentra el nombre del color? {#faq.name}

La última fila de la tabla da el nombre CSS del color
([CSS Color 4, sección 6.1](https://www.w3.org/TR/css-color-4/#named-colors)), y todos los nombres cuando tiene dos:
`#00ffff` es `aqua / cyan`. Si no, da el nombre más cercano, marcado con `≈`, con su distancia ΔE en OKLab:
`#123456` es `≈ midnightblue (ΔE 0.087)`. Un color semitransparente o mapeado se nombra por su valor sRGB de 8 bits; solo
`#00000000` es `transparent`.

### ¿Puedo elegir un color de la pantalla? {#faq.pick}

Sí, donde el navegador lo permite. {{ui:options.pickFromScreen}} usa la
[API EyeDropper](https://developer.mozilla.org/en-US/docs/Web/API/EyeDropper_API) y toma el color de cualquier píxel de
la pantalla; el botón solo está cuando el navegador la tiene, y Esc la cierra sin cambios.
{{ui:options.pickColor}} abre el selector de color propio del navegador; muestra el hex del color sin el alfa.

### ¿Se envía a algún sitio el color que escribo? {#faq.sent}

No. La herramienta convierte y comprueba en la pestaña del navegador, los selectores son los del propio navegador, y su
código no hace ninguna petición de red, así que funciona también sin conexión. Con Pro, el historial guarda en este
navegador el color y el fondo tal como los escribiste, y los guarda en claro: una contraseña maestra no los cifra.

## Herramientas relacionadas {#related}

{{facts.related}}

{{facts.checked}}
