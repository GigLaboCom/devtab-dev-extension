---
title: Curl to code for fetch, Python, Go and more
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

## Questions and answers {#faq}

### Is it safe to paste a command with a token or cookies? {#faq.safe}

The command stays in the tab: the tool only reads it, never sends the request, never opens the address and never runs
the code, and its own code makes no network request, so it works offline. When the code holds credentials from the
command, from an `Authorization`, `Cookie` or `Proxy-Authorization` header or from `-u`, a note under it says
{{ui:credentials.note}} The warnings under the code never repeat a password or the value of such a header. With Pro, the
history keeps commands and their code only encrypted with a master password; without an unlocked master password,
commands are not kept.

### Which languages and clients can it write? {#faq.targets}

Seventeen, chosen in {{ui:options.target}}: {{logic:JavaScript (fetch)}}, {{logic:Node.js (fetch)}},
{{logic:Node.js (axios)}}, {{logic:Python (requests)}}, {{logic:Python (http.client)}}, {{logic:HTTPie}}, {{logic:wget}},
{{logic:Java (HttpClient)}}, {{logic:C# (HttpClient)}}, {{logic:PHP (cURL)}},
{{logic:PowerShell (Invoke-WebRequest)}}, {{logic:Go (net/http)}}, {{logic:Rust (reqwest)}}, {{logic:Kotlin (OkHttp)}},
{{logic:Dart (http)}}, {{logic:Ruby (Net::HTTP)}} and {{logic:Swift (URLSession)}}. The tool opens on
{{facts.defaults.target}} and remembers the last one you chose.

### Which curl options does it translate? {#faq.options}

The ones that make the request ([curl's manual](https://curl.se/docs/manpage.html)): the method (`-X`, `-G`, `-I`),
headers (`-H`, `-A`, `-e`, `-b`, `--oauth2-bearer`), the body (`-d`, `--data-raw`, `--data-binary`,
`--data-urlencode`, `--json`, `-F`, `--form-string`, `-T`), credentials (`-u`), `-k`, `-m`, `--compressed` and `-L`.
`-u user:password` is sent as Basic credentials in an `Authorization` header
([RFC 7617, section 2](https://www.rfc-editor.org/rfc/rfc7617.html#section-2)), each client in its own way. Options that
change only what curl itself prints, such as `-s`, `-v`, `-i` or `-o`, are dropped without a word. Any other option curl knows, such as a proxy or a
client certificate, is named under the code as not translated, and an option curl does not know is named as unknown.

### Why does the code send POST when the command has no -X? {#faq.method}

Because curl does. `-d` and its kin send the data with POST and the type `application/x-www-form-urlencoded`
([curl's manual, -d](https://curl.se/docs/manpage.html#-d)); several `-d` are joined with `&`. `--json` adds
`Content-Type` and `Accept` headers for `application/json` ([--json](https://curl.se/docs/manpage.html#--json)). `-F`
sends `multipart/form-data` ([-F](https://curl.se/docs/manpage.html#-F)); the client writes that type itself, with its
boundary, so a `Content-Type` from the command is left out: {{ui:warnings.contentTypeLeftOut}} `-G` puts the data in
the address and sends GET ([-G](https://curl.se/docs/manpage.html#-G)), `-I` sends HEAD and `-T` PUT. A header or a
method you give in the command wins, as in curl. An address without a scheme gets `http://`.

### Can I paste "Copy as cURL" from the browser's developer tools? {#faq.copy}

Yes, in either form. The bash form, with single quotes, `$'…'` strings and lines continued with a backslash, and the
form for Windows `cmd`, with `^"` around every value and `^` at the end of a line, give the same request. A `$ `
prompt in front and `curl.exe` are accepted too. Such a command often carries the browser's cookies: with
{{logic:JavaScript (fetch)}} the code keeps the `Cookie` header, and the list under the code says that a browser does
not let fetch set it ([forbidden request headers](https://developer.mozilla.org/en-US/docs/Glossary/Forbidden_request_header));
Node.js does.

### What happens to shell variables such as $TOKEN? {#faq.variables}

They are not expanded, because nothing is run: {{ui:warnings.shellVariables}} The same goes for `$(…)` and for
`%NAME%` in a command for Windows `cmd`.

### Does it read the files named with @? {#faq.files}

No, the tool never reads your files. When the whole body is one file (`-d @data.json`, `--json @body.json`), a form
field is a file (`-F photo=@photo.png`) or `-T` uploads one, the code reads that file when you run it. With
{{logic:JavaScript (fetch)}} it says {{logic:The code reads files with node:fs: run it in Node.}} A file the code
cannot read, such as standard input (`@-`), a file among other `-d` parts or a `-b` cookie file, is left out and named
under the code.

### Why is something of my command missing from the code? {#faq.missing}

Not every client can do everything curl does, and the tool says so instead of dropping it: every option, header or
part of the body it could not write is named in a list under the code. For example, `-k` turns off certificate checks
in Python, Go and Rust, but in the browser's fetch the list says
{{logic:-k: fetch cannot skip certificate checks; left out.}} With {{logic:wget}} and a form:
{{logic:wget cannot send a multipart form (-F); the form is left out.}}

### What do the error messages mean? {#faq.errors}

The line under the command names the line and the column of the problem; press it to put the caret there.

- {{ui:errors.notCurl}}: the first word, after a `$ ` prompt if there is one, is not `curl` or `curl.exe`.
- {{ui:errors.noUrl}}: there is no address to send the request to.
- {{ui:errors.unterminatedSingle}}, {{ui:errors.unterminatedDouble}} or {{ui:errors.unterminatedAnsi}}: a quote is
  opened and never closed, often because the command was cut off when it was copied.
- An option at the very end of the command that needs a value, such as `-H` with nothing after it.

### How large a command can it take? {#faq.limits}

Up to {{facts.limits.MAX_INPUT}} characters; above that the tool says {{ui:status.tooLarge max=MAX_INPUT}} Up to
{{facts.limits.LIVE_INPUT}} characters the code follows every change. A larger command says {{ui:status.large}} and is
converted in a background worker, so the page keeps answering.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
