---
# What every language's page of the QR Code tool shares (Hugo's cascade: page.<code>.md inherits it).
slug: qr
params:
  demo:
    tour: main
    poster: code
  settings:
    mode:
      label: ui:mode.label
      values:
        generate: ui:mode.generate
        read: ui:mode.read
    content:
      label: ui:make.content
      values:
        text: ui:make.text
        wifi: Wi-Fi
    level:
      label: ui:make.errorCorrection
      values:
        L: ui:levels.L
        M: ui:levels.M
        Q: ui:levels.Q
        H: ui:levels.H
      shot: level-h
    quiet:
      label: ui:make.quietZone
      values:
        '0': '0'
        '1': '1'
        '2': '2'
        '3': '3'
        '4': '4'
        '6': '6'
        '8': '8'
    px:
      label: ui:make.pngSize
      values:
        '4': '4'
        '8': '8'
        '16': '16'
        '32': '32'
  limits: [MAX_SIDE, MAX_PNG_SIDE]
  related: [base64-image, url, image-convert, password, string-inspector]
---
