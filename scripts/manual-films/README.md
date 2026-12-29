# Films of the user's guide

Short films, one job each («Add a project», «Commit changes»): the real product, one continuous take, a caption for every
step, in any of the interface's languages. A film is one scenario file and one command.

```sh
node scripts/manual-films/film.mjs --check                 # every scenario, without filming
node scripts/manual-films/film.mjs add-a-project --draft   # does it go through? small, no camera, under a minute
node scripts/manual-films/film.mjs add-a-project           # the film, in English
node scripts/manual-films/film.mjs add-a-project --langs=all
node scripts/manual-films/film.mjs add-a-project --reuse   # draw the last take again: a caption's look, the camera
```

(`pnpm manual-films …` is the same.) The files land in `.state/manual-films/out`, which git ignores: the mp4, the poster,
the subtitles, and `media.json`, the list of all films filmed there so far. Beside it, `.state/manual-films/<id>.<code>/`
keeps the take: `steps/` — two stills of every step, before its press and at its end. **Look at them before the film is
shown to anybody.**

## What it needs

- macOS, `ffmpeg`, the repository's packages and its Chrome for Testing (`pnpm e2e:setup`).
- **The extension people have**: a release unpacked into `.state/manual-films/extension` (or `--extension=<dir>`). The
  words are read from the catalogues of its version's tag; without the tag, from the tree.
- **The companion people have**: the installed one's programs are copied and nothing else of it is touched
  (`--companion=<dir>` takes them from elsewhere).
- **Its installer**, for the films in which it is installed: the release's `install.sh` and the archive it downloads, in
  `.state/manual-films/release` (or `--release=<dir>`):

  ```sh
  gh release download v0.3.1 -R GigLaboCom/devtab-dev-server -D .state/manual-films/release \
    -p install.sh -p '*macos-arm64.tar.gz'
  ```
- **The network and Google Chrome** for one film only. `install-the-extension` starts on the real devtab.dev, which is read
  and told nothing. The Chrome Web Store's page in it is a picture of the public one (`store-page.mjs`), taken once a day by
  the installed Google Chrome, without a window and with an empty profile that is thrown away. Nobody is signed in; the only
  press is «Reject all» at Google's question about cookies.

The companion runs in a temporary home with the demo world of `world.yaml` in it, in a sandbox that cannot write to your
home, cannot read your own companion's data and reaches no address but this computer's. Everything started is stopped by
its process id, and the home is deleted.

Before it films, the machine waits while the computer is busy (a load above 25). It films one at a time.

## A scenario

`films/<id>.yaml`; its shape is `scenario.schema.json`, which an editor shows as you type. The parts:

```yaml
world: # what is there as the film starts
  profile: Work
  projects: { web-shop: { in: [Work], writable: true } } # repositories of world.yaml
  before: ['cd web-shop && git switch -qc cart'] # commands in ~/code, when a film needs more
  starts: '#/projects'
steps:
  - id: add
    do: click # look, show, click, double-click, right-click, hover, type, press
    at: projects.addProject # the button, by its key in the extension's catalogues
    expect: [projects.addProjectTitle] # what must be there after it
    caption: { en: 'Press “{button}”.', de: 'Klicken Sie auf „{button}“.' }
```

- **A button is a key**, so one scenario runs in every language, and `{button}` in a caption is the exact word on it. A
  part without words: `{ css: … }`; a name of the demo world: `{ text: web-shop }`; a drawn window's row or button:
  `{ window: folder-window, item: code }`. `in:` narrows, `all: true` takes every match as one.
- **`expect` is the film's test.** What does not come within a minute, or is gone at the step's end, stops the film:
  nothing is written, and `stopped.png` shows the page as it was.
- **`focus`**: the result the ring goes to. **`camera`**: what to show when it is not the target and the result (a list:
  together; `all`: the whole desk). **`poster: true`**: the step whose last frame is the poster, one in a film.
- **`waits: true`** where the product really takes long. After a second the film goes faster than life and says how much
  («×6»). A step that took over six seconds and does not say so is reported.
- **`live: true`** where something goes on by itself and waits for nobody: the extension that restarts after «Allow». From
  the press on, the film lasts as long as life did. The caption of such a step is read before the press (`readFirst: true`),
  and what is seen only for a moment is an expectation that `passes: true`.
- **Time to read** is 1.5 s and 60 ms a character; a step holds at least that. `hold` makes it longer, never shorter.

A film about the beginning starts with less:

```yaml
world:
  extension: none # not installed: the film starts on the site (`starts: 'https://devtab.dev/'`)
  companion: none # not installed: the film installs it, or `before` does: ['curl -fsSL https://devtab.dev/install.sh | sh']
  asks: [nativeMessaging] # the extension has no permission yet: the page asks for it in the film
  introduces: true # the page's introduction is not closed beforehand
  clicks: # what was pressed before the film, and what came of it
    - { at: onboarding.frame.next, expect: onboarding.companion.install.title }
```

A film about the page's own terminal says `terminal: off` or `terminal: allow` in its world: the shell is then a zsh with
the drawn terminal's prompt, as the system's own has the account's name in it. That terminal is a page inside the page: its
parts are named with `frame: terminal`.

The checks before encoding (`checkFilm`): the ring stays in the picture and above the caption, every press is on its
target, the pointer never jumps, every caption is there long enough, every result is whole in the picture for a second,
the film lasts 15–75 s.

## How it films

Not a screencast. The page's clock is stopped and moved by 1/30 s for each frame, and each frame is a picture of the real
page at twice its size. So a film is smooth and sharp on a busy computer, and two takes are alike. The companion answers in
its own real time: between two frames the page is given turns to hear it, and at each step the page's date is set right.
The page's CSS transitions, which do not live on that clock, are moved by hand through the Animation domain.

The pointer, the ring, the caption, the key caps and the camera are drawn over the pictures afterwards (`composition.*`,
from `cues.json`), so nothing is put into the product. The real pointer follows the drawn one: what lights up under it is
real.

**Privacy.** Before a picture is kept, all the text of the page is searched for the home folder, the account, the full
name and the computer's name; one of them, and there is no film. Text inside a picture or a canvas (the terminal) is not
searched: look at the stills.

## What is drawn

A page is all a browser without a window can picture. These are pages of our own in `kit/`, true to the real ones in layout
and words; what is done in them is done for real, but for what the table says is not done yet.

| Drawn | What is real behind it |
|---|---|
| `browser`: the browser's bars — tabs, address, toolbar | The tabs, their titles and the address are the filmed browser's |
| `menu-bar`: the Mac's menu bar with the companion's icon | The icon is there while the companion's menu bar program runs |
| `dock`: the Dock, at the left edge (`world.dock: true`) | A press opens the terminal or brings the browser forward |
| `folder-window`: the system's window for choosing a folder | It opens when the companion asks its menu bar program for it (`menubar.mjs` stands in for that program); its folders are those on the disk; the one chosen goes back, and the companion adds it |
| `terminal`: the Terminal | A line runs in a real shell in the film's home, and what it says is printed as it says it; that home is shown as `/Users/dev` |
| `companion-menu`: the menu of the companion's icon | Its lines are the running companion's state; a choice is the request its program sends (`MENU_REQUESTS` in `windows.mjs`: opening the page, pausing, the terminal's position; the others are drawn and do nothing yet) |
| `chrome-permission`: Chrome's question about a permission (`world.asks`) | The page's own request waits for the answer. «Deny» is what it is told; after «Allow» Chrome grants it, and the extension restarts itself |
| `store.html`: the button of the extension's page in the Chrome Web Store, once the extension is there («Remove from Chrome») | The page is a picture of the public page's first screen as it was that day, unaltered: name, rating, number of users, no reviews. It is reached by the site's own link |
| `chrome-install`, `chrome-added`, `chrome-newtab` (`chrome-permission.html`, `chrome-note.html`): Chrome's question before it installs, its note after that, its question at the first new tab | «Add extension» puts the extension into the filmed browser; the new tab is the browser's own. «Change it back» is not done yet |

**How «Allow» is real.** Chrome shows its own question where no picture of the page has it and nobody could answer it. It
does not ask again for what a profile records as granted before, so that is recorded in the film's profile while its browser
is closed, as `scripts/e2e-projects/grantConnect.mjs` does it; the page's request is then Chrome's real grant, from the
press.

**Why the store's page is a picture.** In Chrome for Testing the store puts a note on the page, «Switch to Chrome to install
extensions and themes», which nobody with Chrome sees, and pressing its real button could install nothing there.

**How the installer is real.** The page's command runs as it is. `curl` on the film's PATH answers it, and its download of
the archive, from the release's files; the checksum, the unpacking, `devtab init` and every line printed are the
installer's. `launchctl` on that PATH is the film's (`launchd.mjs`): it starts the installed companion the stage's way and
never asks the Mac's launchd, whose agents have the same names. If launchd has the companion's menu bar program turned off
on the account that films, the installer would start the real one: the stage refuses to run then. What macOS itself may say
(«background items added», notifications) is not shown.

Besides: the extension's copy has the store's id (`store-id.txt`, the public half of the item's key); the page is told that
its browser is Google Chrome (Chrome for Testing calls itself Chromium), and the companion's name for it is changed the same
way; the demo projects' colours are chosen beforehand (they come from an id made anew each time); on the site the cookies
are chosen (only the needed ones) and its first headline is shown; Chrome's own footer under an extension's new tab page is
turned off. What a button of the page copies stays in the page, where the drawn terminal takes it — the computer's clipboard
is somebody's. A scenario therefore never presses ⌘C in the page: that copy is the browser's own.

The words of the system and of Chrome in `kit/words.yaml` are theirs, taken from their own tables in each language; the
companion's are English everywhere, as in its programs.

A new window: its page in `kit/`, its place and data in `windows.mjs`, its name in `scenario.schema.json`, a line here.

## The files

| File | What it does |
|---|---|
| `film.mjs` | the command |
| `scenario.mjs`, `scenario.schema.json`, `films/` | the scenarios, their words and checks |
| `world.yaml`, `stage.mjs`, `menubar.mjs`, `launchd.mjs`, `store-page.mjs`, `store-id.txt` | the demo world and the companion and browser in it |
| `capture.mjs`, `windows.mjs`, `kit/` | the take, and the drawn windows |
| `timeline.mjs`, `composition.*`, `render.mjs` | the edit, the drawing, the encoding and `media.json` |
| `films.test.mjs` | `pnpm test:manual-films`, no browser needed |
