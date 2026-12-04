---
# What every language's page of the Image Converter shares (Hugo's cascade: page.<code>.md inherits it).
slug: image-convert
params:
  demo:
    tour: main
    poster: converted
  settings:
    task:
      label: ui:options.task
      values:
        convert: ui:options.convert
        icons: ui:options.icons
      shot: icons
    format:
      label: ui:options.format
      values:
        png: PNG
        jpeg: JPEG
        webp: WebP
      shot: converted
    jpegQuality:
      label: ui:options.quality
    webpQuality:
      label: ui:options.quality
      shot: converted
    lossless:
      label: ui:options.lossless
    background:
      label: ui:options.background
    sizeMode:
      label: ui:options.size
      values:
        original: ui:sizeModes.original
        width: ui:sizeModes.width
        height: ui:sizeModes.height
        both: ui:sizeModes.both
        percent: ui:sizeModes.percent
      shot: converted
    width:
      label: ui:options.width
      shot: converted
    height:
      label: ui:options.height
    percent:
      label: ui:options.percentage
    fit:
      label: ui:options.fit
      values:
        contain: ui:fits.contain
        cover: ui:fits.cover
        exact: ui:fits.exact
    enlarge:
      label: ui:options.enlarge
    icoSizes:
      label: ui:options.icoFile
      shot: icons
    icoImages:
      label: ui:options.icoImages
      values:
        png: ui:icoImageKinds.png
        bmp: ui:icoImageKinds.bmp
    sets:
      label: ui:options.pngSets
      shot: icons
  limits: [MAX_FILES, MAX_FILE_BYTES, MAX_SVG_BYTES, MAX_SOURCE_PIXELS, MAX_OUTPUT_PIXELS]
  related: [base64-image, svg-to-css, base64-file, qr, color]
---
