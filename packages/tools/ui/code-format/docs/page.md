---
# What every language's page of the Code Formatter shares (Hugo's cascade: page.<code>.md inherits it).
slug: code-format
params:
  demo:
    tour: main
    poster: formatted
  settings:
    language:
      label: ui:options.language
      values:
        auto: ui:options.auto
        javascript: JavaScript
        typescript: TypeScript
        css: CSS
        scss: SCSS
        less: LESS
        html: HTML
        xml: XML
        markdown: Markdown
        yaml: YAML
      shot: xml
    indent:
      label: ui:options.indent
      values:
        '2': ui:options.spaces2
        '4': ui:options.spaces4
        tab: ui:options.tab
      shot: xml-indent
    lineWidth:
      label: ui:options.lineWidth
      values:
        '80': '80'
        '100': '100'
        '120': '120'
    semi:
      label: ui:options.semicolons
      shot: no-semicolons
    singleQuote:
      label: ui:options.quotes
      shot: single-quotes
    trailingComma:
      label: ui:options.trailingCommas
      values:
        all: ui:options.trailingAll
        es5: ui:options.trailingEs5
        none: ui:options.trailingNone
    whitespace:
      label: ui:options.whitespace
      values:
        css: ui:options.whitespaceCss
        strict: ui:options.whitespaceStrict
        ignore: ui:options.whitespaceIgnore
    proseWrap:
      label: ui:options.proseWrap
      values:
        preserve: ui:options.wrapPreserve
        always: ui:options.wrapAlways
        never: ui:options.wrapNever
  limits: [LIVE_INPUT]
  related: [json, sql-format, yaml-json, html-to-jsx, markdown-preview]
---
