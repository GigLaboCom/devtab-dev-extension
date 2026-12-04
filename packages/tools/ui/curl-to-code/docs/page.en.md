---
title: Convert curl to code for fetch, Python, Go and more
description: 'Turn a curl command into code for fetch, axios, Python, Java, C#, PHP, Go, Rust and other clients. The command is read in the tab; nothing is sent or run.'
draft: true
keywords: [curl to code, curl converter, curl to python, curl to fetch, curl to go, copy as curl]
params:
  keyphrases: [curl to code, curl converter]
---

# Convert curl to code for fetch, Python, Go and more

{{facts.summary}}

{{media.demo}}

cURL to Code takes a curl command, from "Copy as cURL" in the browser's developer tools, from an API's documentation
or from a terminal, and writes code that sends the same request: the method, the address, the headers, the body, the
credentials and the timeout. What the chosen client cannot express is not dropped silently: a list under the code says
what was left out.

The command is only read. Nothing is sent, no address is opened, and the code is never run.

## How it works {#how}

Paste a command into {{ui:panes.command}}. The code appears in {{ui:panes.code}} as you type, for the client chosen in
{{ui:options.target}}. The tool reads the command the way a shell would: single and double quotes, `$'…'` strings, lines
continued with a backslash, and the carets of a command copied for Windows `cmd`.

When the command cannot be read, the line under it names the line and the column of the problem; press it to put the
caret there. When the code holds a password or a token from the command, a note under the code says so.

A command of up to {{facts.limits.LIVE_INPUT}} characters is converted on every change. A larger one waits for
{{ui:buttons.convert}} (Ctrl+Enter) and is converted in a background worker.

## Step by step {#steps}

### Turn a request into code {#tour.main}

1. Paste a curl command: the same request appears as JavaScript fetch code. {#step.main.paste}
2. Choose Python (requests) in {{ui:options.target}}: the request in Python. {#step.main.python}
3. {{kit:copy.copy}} puts the code on the clipboard. {#step.main.copy}

### Shell variables and credentials {#tour.variables}

{{media.shot.variables}}

1. A shell variable stays in the code as written, and a note says the code holds credentials. {#step.variables.paste}

### Not a curl command {#tour.error}

1. A command that is not curl is refused, and the code stays empty. {#step.error.paste}

## Settings {#settings}

{{facts.settings}}

- The language and the HTTP client the code is written for. {#setting.target}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## From the new tab {#new-tab}

{{facts.newTab}}

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
