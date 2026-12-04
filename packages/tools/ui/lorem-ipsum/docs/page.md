---
# What every language's page of the Lorem Ipsum tool shares (Hugo's cascade: page.<code>.md inherits it).
slug: lorem-ipsum
params:
  demo:
    tour: main
    poster: twelve-words
  settings:
    unit:
      label: ui:options.unit
      values:
        words: ui:units.words
        sentences: ui:units.sentences
        paragraphs: ui:units.paragraphs
      shot: words
    count:
      label: ui:options.count
      shot: twelve-words
    startWithLorem:
      label: ui:options.startWithLorem
      shot: random-opening
    format:
      label: ui:options.format
      values:
        plain: ui:formats.plain
        html: HTML
  limits: [MAX_WORDS, MAX_SENTENCES, MAX_PARAGRAPHS]
  related: [random-string, password, uuid, lines, case]
---
