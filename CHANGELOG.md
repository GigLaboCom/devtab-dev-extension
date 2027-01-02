# Changes

## 0.3.3 (not released yet)

- Fixed: with a Russian, Greek, Hebrew or any other layout without Latin letters, the editor's keys work on Windows and
  Linux: Ctrl+A, C, X, Z, F and H. Ctrl+S saves the file there instead of offering to save the page. On a Mac the same
  goes for ⌃H, Replace.
- Fixed: in the terminal Ctrl and Alt take the letter written on the key. On a German keyboard Ctrl+Z suspends the
  program, on a French one Ctrl+A goes to the start of the line, on Dvorak Ctrl+C interrupts.
- Changed: a shortcut is the key its letter is written on, on every layout. On Dvorak, Colemak, German and French
  keyboards ⌘K and the others answered to another key. A shortcut you recorded yourself stays on the key you pressed.
- Fixed: a shortcut with a sign that your layout writes with Shift or AltGr, such as `Ctrl+/` or `Ctrl+\`, has a key on
  many more layouts.
- Fixed: in the git graph 1 to 9 choose a parent or a child on a French keyboard without Shift.
- New: in the terminal, text that a program marks with a bar down its left side (`▎`) is selected and copied without the
  bar and the indentation before it, and a line the program broke at the window's edge is one line again. Lists, code
  and blank lines stay as they are, and so do tables, frames and file trees.
- Fixed: a scratch you open takes what you type at once, without a click into the text: opened from the list, from the
  companion's menu bar or its shortcut, and after the page is loaded again. Only a scratch made on the page did. A file
  opened from your computer takes the keyboard the same way, and one opened at a line has the caret at its start.
- Fixed: after a hook stops "Commit and Push…", "Try again" and "Commit without hooks…" push too. They only committed.
- Fixed: a project removed while its folder stays with the companion does not come back by itself, without its mark and
  links. The folder waits in "Folders not in a project".
- New: "Undo" after "Reset all shortcuts", after "Reset editor settings", and after removing a shortcut of your own from
  the start page.
- Fixed: five lines about restoring the history say "1 entry was", not "1 entry were".
- Fixed: in Settings → Shortcuts an empty field and one waiting for keys are in the language of the page.

## 0.3.2

A second browser is asked in plain words whose projects it shows, and every browser says its own name. Chrome asks for
nothing new when it updates the extension.

- Changed: the question a second browser is asked ("Which browser profile is this?") says what is chosen. This browser's
  name stands there before the answer, with its field, and is "Firefox" or "Chrome" to begin with, not a code. Each other
  browser is a row: which browser it is, its projects by name, its scratches, and when it was last seen. The same in
  Projects, in Settings → Projects & Companion and in the companion's introduction.
- New: how this browser is called is seen on the Projects page beside the companion's version, with "Rename".
- Which browser the others are is shown with the companion 0.3.1; with 0.3.0 only their names are.

## 0.3.1

The editor no longer hangs on some ordinary files, stays quick in long ones, and has a button for Replace. Chrome asks
for nothing new when it updates the extension.

- Fixed: the editor hung for good on some ordinary JavaScript, such as a comment right after an expression
  (`i++ /* next */`), also in the scripts of an HTML page and in the code blocks of a Markdown file.
- Fixed: typing in a long file with syntax colors held the page, for almost half a second a letter in 1,700 lines and
  for seconds in longer files. Now only what changed is colored again. A very long file opens at once, and its end gets
  its colors a few seconds later.
- New: Replace, beside Find on the strip over the text and with Ctrl+H on every system (⌃H on a Mac). The find bar shows
  the icons of all its buttons, and Tab goes from what you search for to what replaces it.
- Fixed: what you typed after pressing Find before the first click into the editor was lost; it goes into the find bar.
- Fixed: in a narrow pane the strip's last buttons, "⋯" among them, could be out of sight.
- New: when the companion is older than the extension, the Projects page and Settings → Projects & Companion say its
  version and how to update it. Everything both of them know keeps working.

## 0.3.0

Your browser profiles no longer share one list of projects, and a folder is added without a terminal. Chrome asks for
nothing new when it updates the extension.

- New: each browser profile has its own projects and scratches, with one companion for all of them. After the update
  every profile keeps what it showed. A profile the companion does not know yet is asked once which one it is: "New
  profile" starts with no projects, "Continue as …" has the projects and scratches of one you have. Needs the
  companion 0.3.0; with an older one every profile shows the same projects, as before.
- New: Settings → Projects & Companion → Browser profile: the name of this profile, which the companion's commands use
  too, and your other profiles with how many projects and scratches each has.
- New: "Add a folder…" offers "Choose a folder…": your system's window opens and no path is typed. The companion's menu
  bar program shows it. The folders of your other profiles are listed below, each added with one click; the path can
  still be typed. Needs the companion 0.3.0.
- New: DevTab.Dev for Firefox 153 and newer on a computer, with the tools, and with projects, the terminal and scratches
  through the companion 0.3.0. It comes to Firefox Add-ons once Mozilla has reviewed it.
- Fixed: on Windows, after `devtab open` in a terminal the browser stayed behind the other windows. The companion now
  brings it forward, unless "Bring this window to the front" is off. Needs the companion 0.3.0.
- Changed: a project you remove, or a scratch you delete, goes from this browser profile only while another one has it.
- Changed: when the extension is removed, the address of the page Chrome opens carries your operating system (macOS,
  Windows, Linux or ChromeOS) beside the extension's version, and nothing else about you or your browser.
- Fixed: in a browser that gives them no graphics (WebGL 2) — on a virtual machine, over a remote desktop, with an old
  or blocked driver — the editor and the terminal say so in their place, and what to do, instead of loading for ever.
- The editor and the terminal stand on GPUI 0.3.0 and gpui-kit 1.1.0 now (before: `gpui-pre` 0.3.15 and gpui-kit 0.12.0).

## 0.2.1

A fix for projects while the companion is away, and one quiet ask for a review. Chrome asks for nothing new when it
updates the extension.

- Fixed: while the companion is not connected (stopped, not installed, its permission taken back, or reconnecting for
  more than a few seconds), the toolbar menu and the Projects page no longer list the projects that hold nothing but
  its folder as if they were there. They are hidden, one line says that the companion is not connected and leads to
  setting it up, and they come back with their mark and what they remember when it connects. A project with links or
  settings of its own stays, its folder marked as needing the companion.
- Fixed: a project whose folder the companion no longer lists, with nothing of its own, leaves the toolbar menu at
  once, and the Projects page removes it with "Undo".
- New: after a couple of weeks of use, the start page asks once, quietly, for a review in the store you installed
  from — the Chrome Web Store or Microsoft Edge Add-ons; × puts it off, and it never asks more than twice. Settings →
  About keeps the link, to the same store.

## 0.2.0

Projects that keep their folders, tabs and settings, a fuller local history, a terminal in every project, a code font
of your choice, and the way to the website, the source on GitHub and these notes. Chrome asks for nothing new when it
updates the extension.

- New: a project is one thing of its own: one or more of the companion's folders, its links, its mark, its tab group
  and its settings. A folder can be in several projects. "New project…", on every page and in the toolbar menu, starts
  one empty, from the tab you are on, from a Chrome tab group, from a window's tabs or from tabs you tick.
- New: switch projects from the name on the project bar or with "Switch project…" (⌥⌘O on a Mac): recent projects
  first, search by name or folder, ⌘Enter / Ctrl+Enter for a new tab, or a new window. Each project opens as you left
  it: the file and its view, the caret in its recent files, the open folders, the panels and the terminal's layout.
- New: a project's mark, one of Chrome's nine group colours and a letter, on the project bar, in the switcher and in
  the list; the extension's tabs are named and marked after their project.
- New: Links, a project's own list of addresses (the tracker, CI, the docs): paste or drop them, rename them, open one
  or all of them, from the palette too.
- New: Tab groups (Settings → Projects & Companion, off until you turn it on): each project's tabs in a Chrome tab group
  of its name and colour, folded as the project says, and "Reopen project" to bring back its page and its links. Turning
  it on asks for the optional permission `tabGroups`; turning it off gives it back.
- New: Open tabs (Settings → Projects & Companion, off until you turn it on): "Save this tab to a project…" in the
  toolbar menu keeps the tab you are on in a project's Links or its tab group. Turning it on asks for the optional
  permission `activeTab`: the menu reads only that one tab, only after you press the toolbar button.
- New: the toolbar menu lists your projects and opens the one you choose, bringing it forward when it is open, and
  leaves the tab you are on alone; "All projects…" lists every project, with search.
- New: Project defaults in Settings for new projects, and a project's own settings in its menu ("Project settings…"):
  its tab group, what Reopen opens, where its links open, and how a project with two folders or more is shown: one
  folder at a time, or all folders in one tree, with Find in files and Go to file across them.
- New: the bottom panel in tiles: History, Git log, Find in files and the project's own terminal ("Terminal of this
  project"), split right or down, maximised, collapsed, a view dragged to an edge; each project keeps its own tiles. A
  terminal session closed in one place closes everywhere, and the list of sessions says where each is shown.
- New: Diff and Compare code open at the first change, with the number of changes and "Previous change" / "Next
  change"; a second click on a file in the tree no longer turns Diff back into File.
- New: in a project's history, compare a version with the one before it ("Older", "Newer"); see the copies of one
  action (deleting a folder, discarding changes, a checkout) as one entry; and see the companion's marks after a
  commit, a push, a pull or a switch of branch made from the page. The marks need the companion 0.2.0.
- New: the companion 0.2.0 watches the projects' files itself, so a change made outside the page is in the history
  too, and a gap in the history says why.
- New in Pro: labels in a project's history, a name for a moment ("Put label…", rename, delete); both editions see
  them. A file's history goes on across a rename or a move made on the page. Both need the companion 0.2.0.
- Changed: restoring a version in one action is part of Pro now. In the free edition "Copy text" copies a version to
  paste into the file, and Commit has no Undo after "Discard changes…": the copies are in History.
- New: Settings → Projects & Companion → Updates, with the companion 0.2.0, which updates itself: whether it is the
  newest version, "Check now" and "Restart to update"; the line under the bar says while the companion restarts into
  a new version, and how it ended. The page shows how updates are set and never changes it.
- New: "Copy as one line" in the terminal's menu, right after Copy: a command printed on several lines, copied as the
  shell would read it. The command "Copy from terminal as one line" has no key by default.
- New: "Show in Projects" for a path in the terminal's output, in the menu above "Show in Finder" or with
  ⌘⌥⇧-click (Ctrl+Alt+Shift-click): the file opens in its project.
- Changed: the terminal's right button by default copies a selection, pastes on the input line and otherwise shows the
  menu (the Right button setting); on a Mac, Control-click counts as the right button.
- New: Settings → Appearance → Fonts: one code font for the editor, the terminal and the tools (JetBrains Mono by
  default; IBM Plex Mono, Fira Code, Source Code Pro, Cascadia Code, Hack), ligatures, and the size of the interface's
  text (90 to 125 %). The tools' code is in JetBrains Mono now, not IBM Plex Mono.
- New: Settings → About: the version, which opens these notes, the website, the source on GitHub (the extension, the
  companion, the website), what is new in this version, "Report a problem" and "Rate on Chrome Web Store".
- New: the website and GitHub at the foot of the sidebar and of the toolbar menu, and in the palette ("Open the
  DevTab.Dev site", "DevTab.Dev on GitHub", "Report a problem"); the terminal's help ends with "More on the site".
- New: after an update, one line on the start page, "Updated to 0.2.0 — what's new", until you close it or follow it.
- New: when the extension is removed, Chrome opens a page of the website: a thank-you, where to report a problem, the
  way back and a few optional questions on why. Its address carries the extension's version and nothing about you or
  your browser.
- Changed: the Chrome Web Store and Chrome name the extension "DevTab.Dev — Developer New Tab: Tools, Projects,
  Terminal"; the pages and the toolbar button still say DevTab.Dev.
- Changed: a project's full path, and a trusted folder's, show as a tooltip in the narrow list; when Commit cannot read
  a file's parts, it says why.

## 0.1.2

The first version published in the Chrome Web Store.

- Changed: the pages say that the companion runs on Windows too, as a preview, and the install link no longer says
  that Windows is coming.

## 0.1.1

- New: Pro bought on the website opens in the extension with that licence.
- Changed: the store's listing, the plans and the pages say "40+ tools", and the store's short description says that
  the extension replaces the new tab page.
- Fixed: a shortened change label, and a scratch's name beside a refusal in a narrow editor, are shown whole.

## 0.1.0

The first version.

- 40+ developer tools that work offline, in every new tab: paste text and the tool that fits it opens; nothing you
  type, paste or open is sent anywhere.
- The start page: one field for the tools and the web search, tiles for your shortcuts, the tools and, if you want,
  your most visited sites; every part can be switched off.
- Compare code: two files or two texts side by side in a real code editor, with highlighting and editing.
- Projects and Terminal with the companion app on macOS and Linux: what changed in your local git repositories,
  commits, branches, the log, blame and the local history, and your shell in a browser tab. The section lists no
  project until the companion is connected.
- Pro, with a free trial: the tools' history, saved options, editor profiles and terminal sessions that keep running.
- In English, German, Spanish, French, Portuguese (Brazil) and Russian.
