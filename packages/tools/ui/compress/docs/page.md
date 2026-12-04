---
# What every language's page of the Compress / Decompress tool shares (Hugo's cascade: page.<code>.md inherits it).
slug: compress
params:
  demo:
    tour: main
    poster: decompressed
  settings:
    direction:
      label: ui:options.direction
      values:
        decompress: ui:options.decompress
        compress: ui:options.compress
      shot: compressed
    dFormat:
      label: ui:options.format
      values:
        auto: ui:formats.auto
        gzip: gzip
        zlib: zlib
        deflate-raw: ui:formats.deflateRaw
        zstd: zstd
        brotli: brotli
      shot: brotli
    cFormat:
      label: ui:options.format
      values:
        gzip: gzip
        zlib: zlib
        deflate-raw: ui:formats.deflateRaw
        zstd: zstd
        brotli: brotli
    zstdLevel:
      label: ui:options.level
      values:
        '1': '1'
        '2': '2'
        '3': '3'
        '4': '4'
        '5': '5'
        '6': '6'
        '7': '7'
        '8': '8'
        '9': '9'
        '10': '10'
        '11': '11'
        '12': '12'
        '13': '13'
        '14': '14'
        '15': '15'
        '16': '16'
        '17': '17'
        '18': '18'
        '19': '19'
    brotliQuality:
      label: ui:options.quality
      values:
        '0': '0'
        '1': '1'
        '2': '2'
        '3': '3'
        '4': '4'
        '5': '5'
        '6': '6'
        '7': '7'
        '8': '8'
        '9': '9'
        '10': '10'
        '11': '11'
    keepName:
      label: ui:options.keepName
    dInput:
      label: ui:options.inputEncoding
      values:
        base64: Base64
        hex: Hex
        file: ui:inputs.file
    cInput:
      label: ui:options.inputEncoding
      values:
        text: ui:inputs.text
        hex: Hex
        base64: Base64
        file: ui:inputs.file
    view:
      label: ui:options.view
      values:
        auto: ui:inputs.text
        text: ui:inputs.text
        hex: Hex
        base64: Base64
      shot: decompressed
    encoding:
      label: ui:options.view
      values:
        base64: Base64
        base64url: Base64 URL-safe
        hex: Hex
      shot: compressed
  limits: [MAX_TEXT_INPUT, LIVE_INPUT, MAX_OUTPUT, MAX_KEPT_INPUT]
  related: [base64, base64-file, hex-ascii, hash, string-inspector]
---
