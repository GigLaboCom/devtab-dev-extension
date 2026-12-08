---
title: 'Diff checker: compare two texts side by side'
description: 'An online diff tool to compare text or code: two files or two pasted texts side by side, with syntax highlighting and live editing. Nothing is sent anywhere.'
draft: true
keywords: [text diff, diff checker, compare text, compare code, compare two files, side by side diff, diff tool]
params:
  keyphrases: [text diff, compare code, diff checker]
---

# Diff checker: compare two texts or code side by side

{{facts.summary}}

Text Diff is the way to Compare code from the tools: open it from the list of tools, the search or the palette, and the
extension goes straight to Compare code, the comparison of two texts. There is one comparison in DevTab.Dev, and it is
the same one you use for code.

Compare code shows the original on the left and the changed text on the right. Changed blocks are coloured, the lines
are numbered on both sides, and a counter says how many blocks changed and how many lines were added and removed. The
texts are highlighted in the language you choose; the language is picked from the file name when there is one.

## How it works {#how}

Drop one or two files on the page, open them, paste a text on each side, or switch a side to editing and type. With two
files dropped at once, the first one is the original. The comparison follows every edit, and a side you edited can be
saved to a file.

The comparison runs in the browser tab, in a module compiled from Rust, and works offline: the texts are never sent
anywhere and are not stored. Until you bring your own texts, an example is shown.

## What stays on your computer {#privacy}

{{facts.history}}

## Questions and answers {#faq}

### Why does Text Diff open Compare code? {#faq.opens}

DevTab.Dev has one comparison of two texts, Compare code, and Text Diff is the way to it from the tools: the list, the
search and the palette find it by words such as diff, compare and side by side. Text Diff has no page of its own;
opened, it asks the extension to go to Compare code.

### Will Back take me to where I was? {#faq.back}

Yes. Text Diff replaces its own address with Compare code's instead of adding one, so Back returns to the page you were
on before you opened it.

### Is it safe to paste my texts? {#faq.safe}

Text Diff itself never sees them: it takes no text, hands nothing over to Compare code, and its code makes no network
request. You bring the texts to Compare code. What the history keeps: {{ui:history.records}}

### Can I open it by pasting a text or a diff on the new tab? {#faq.paste}

No. A comparison takes two texts, and the new tab sees the one you paste, so Text Diff does not offer itself for a
pasted text. A pasted unified diff is not recognised either. Open Text Diff, or Compare code, and bring both texts
there.

### Why does it say it is not available here? {#faq.unavailable}

{{ui:messages.unavailable}} You see this line when the page that shows the tool cannot open Compare code: it has no
comparison, or going there failed. In the extension, Text Diff opens Compare code at once.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
