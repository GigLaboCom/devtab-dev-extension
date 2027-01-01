//! «Copy as one line» (seam `LineJoiner`): a command a program printed over several lines — wrapped by the program
//! itself with hard line breaks and indentation, inside a frame, after a prompt — made the one line a shell runs. The
//! terminal's own wraps are joined already by the selection (`TerminalCore::selection_text`); what is left here are the
//! line breaks that are in the text.
//!
//! The default, `CommandJoiner`, reads the text as a POSIX shell reads a command:
//! - every line loses its trailing blanks and a frame drawn with box characters at either edge (`│ … │`); a line that
//!   is only a frame (`╭───╮`) or blank goes;
//! - a line break and the next line's indentation are one space — none after a hyphen inside a word (`example-` /
//!   `org`), which is where text wrappers break a long word that has one; a line that ends in an unquoted `\` goes on
//!   as the shell's continuation: the `\` goes, and a space stays only where the shell had one;
//! - the first line loses the marks some programs put before a block (`⏺`, `⎿`, `●`, `•`, `→`, …) and a prompt (`$`,
//!   `%`, `>`, `❯`, `›`, `➜` followed by a blank); when it had a prompt and every later line starts with `>`, those are
//!   the shell's continuation prompt and go too — anywhere else `>` is a redirection and stays. Such lines were typed
//!   into a shell, so each break was the person's Enter: it becomes `; ` where the shell would end a command there (not
//!   after `|`, `&&`, `;`, `do`, `then`, `else`, `{`, `in`, a pattern's `)` in a `case`);
//! - a comment (`#` at the start of a word, outside quotes) that another line follows goes to the end of its line:
//!   joined, it would swallow the rest of the command;
//! - a here-document keeps its lines: the line with `<<WORD` ends there, its body follows line by line with the common
//!   indentation removed, then its terminator, and what comes after starts a line of its own;
//! - nothing else changes: quotes, tabs inside a line, `|`, `&&`, `;`. A line break inside quotes is a space too, and so
//!   is one in the middle of a word that has no hyphen there: nothing tells a word the program broke at its edge from
//!   one that ended there. Lines that were separate commands without prompts are joined with spaces: nothing tells
//!   them from a command the program wrapped.

use std::fmt::Debug;

/// Seam `LineJoiner`: how «Copy as one line» makes a pane's selection one line (the menu's item and `takeSelection`
/// with `shape: "one-line"`). The default is `CommandJoiner`.
pub trait LineJoiner: Debug {
    /// The text made one line; `None` when nothing is left of it.
    fn join(&self, text: &str) -> Option<String>;
}

/// The default `LineJoiner`: a command broken over lines, joined as a shell reads it (the module's comment).
#[derive(Clone, Copy, Debug, Default)]
pub struct CommandJoiner;

impl LineJoiner for CommandJoiner {
    fn join(&self, text: &str) -> Option<String> {
        join_command(text)
    }
}

/// What a copy hands over: the selection as it is, or made one line (`LineJoiner`).
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum CopyShape {
    AsSelected,
    OneLine,
}

impl CopyShape {
    /// `takeSelection`'s `shape`: none — as selected; `"one-line"`.
    pub fn parse(shape: Option<&str>) -> Result<CopyShape, String> {
        match shape {
            None => Ok(CopyShape::AsSelected),
            Some("one-line") => Ok(CopyShape::OneLine),
            Some(other) => Err(format!("takeSelection: no shape \"{other}\"")),
        }
    }
}

/// A frame's character: box drawing and block elements (`│ ╭ ─ ▌`).
fn is_frame(c: char) -> bool {
    matches!(c, '\u{2500}'..='\u{259f}')
}

/// A mark some programs put before a block: bullets, arrows, technical symbols (`⎿ ⏺`), frames, shapes (`● ▶`),
/// symbols and dingbats (`✻ ✓ ❯ ➜`), pictographs.
fn is_marker(c: char) -> bool {
    matches!(
        c,
        '\u{2022}'
            | '\u{2023}'
            | '\u{2043}'
            | '\u{2190}'..='\u{21ff}'
            | '\u{2300}'..='\u{23ff}'
            | '\u{2500}'..='\u{27bf}'
            | '\u{2b00}'..='\u{2bff}'
            | '\u{1f300}'..='\u{1faff}'
    )
}

/// A prompt before the first line's command. `#` is not one: dropping it would make a comment a command.
const PROMPTS: [&str; 6] = ["$", "%", ">", "❯", "›", "➜"];

/// A line without its trailing blanks and the frame at either edge; the indentation inside a frame stays.
fn unframed(line: &str) -> &str {
    let mut line = line.trim_end();
    loop {
        let inner = line.trim_end_matches(is_frame).trim_end();
        if inner.len() == line.len() {
            break;
        }
        line = inner;
    }
    loop {
        let start = line.trim_start();
        if !start.starts_with(is_frame) {
            break;
        }
        line = start.trim_start_matches(is_frame);
    }
    line
}

/// The first line without the marks and the prompt before its command; whether it had a prompt.
fn lead(line: &str) -> (&str, bool) {
    let mut rest = line.trim_start();
    let mut prompt = false;
    loop {
        let end = rest.find(char::is_whitespace).unwrap_or(rest.len());
        let word = &rest[..end];
        let prompt_here = !prompt && PROMPTS.contains(&word);
        if word.is_empty() || !(prompt_here || word.chars().all(is_marker)) {
            return (rest, prompt);
        }
        prompt |= prompt_here;
        rest = rest[end..].trim_start();
    }
}

/// A line after the shell's continuation prompt (`> `), if it starts with one.
fn after_continuation_prompt(line: &str) -> Option<&str> {
    let rest = line.trim_start().strip_prefix('>')?;
    match rest.chars().next() {
        None => Some(rest),
        Some(' ') => Some(&rest[1..]),
        Some(c) if c.is_whitespace() => Some(rest),
        Some(_) => None,
    }
}

#[derive(Clone, Copy, PartialEq, Eq, Debug, Default)]
enum Quote {
    #[default]
    None,
    Single,
    Double,
    /// `$'…'`: backslash escapes, ends at `'`.
    Ansi,
}

/// What the shell's reading carries from line to line: the open quote, how deep in `((…))` it is.
#[derive(Default)]
struct Reader {
    quote: Quote,
    arithmetic: u32,
}

/// One line as the shell reads it (byte offsets into the line).
#[derive(Default)]
struct Scanned {
    /// Where a comment starts.
    comment: Option<usize>,
    /// Where the `\` that continues the line is.
    continues: Option<usize>,
    /// The here-documents it opens, by their terminators.
    heredocs: Vec<String>,
}

/// Characters after which a word starts: `#` there begins a comment.
const WORD_BREAKS: &str = ";&|()<>";

impl Reader {
    fn line(&mut self, line: &str) -> Scanned {
        let chars: Vec<(usize, char)> = line.char_indices().collect();
        let at = |index: usize| chars.get(index).map(|&(_, c)| c);
        let mut scanned = Scanned::default();
        let mut index = 0;
        while let Some(&(offset, c)) = chars.get(index) {
            let last = index + 1 == chars.len();
            match self.quote {
                Quote::Single if c == '\'' => self.quote = Quote::None,
                Quote::Double | Quote::Ansi if c == '\\' => {
                    if last && self.quote == Quote::Double {
                        scanned.continues = Some(offset);
                    }
                    index += 1;
                }
                Quote::Double if c == '"' => self.quote = Quote::None,
                Quote::Ansi if c == '\'' => self.quote = Quote::None,
                Quote::Single | Quote::Double | Quote::Ansi => {}
                Quote::None => match c {
                    '\\' => {
                        if last {
                            scanned.continues = Some(offset);
                        }
                        index += 1;
                    }
                    '\'' => self.quote = Quote::Single,
                    '"' => self.quote = Quote::Double,
                    '$' if at(index + 1) == Some('\'') => {
                        self.quote = Quote::Ansi;
                        index += 1;
                    }
                    '#' if index == 0
                        || at(index - 1)
                            .is_some_and(|before| before.is_whitespace() || WORD_BREAKS.contains(before)) =>
                    {
                        scanned.comment = Some(offset);
                        return scanned;
                    }
                    '(' if at(index + 1) == Some('(') => {
                        self.arithmetic += 1;
                        index += 1;
                    }
                    ')' if at(index + 1) == Some(')') && self.arithmetic > 0 => {
                        self.arithmetic -= 1;
                        index += 1;
                    }
                    // `<<<` is a here-string; `<<` in `((…))` a shift.
                    '<' if at(index + 1) == Some('<') && at(index + 2) == Some('<') => index += 2,
                    '<' if at(index + 1) == Some('<') && self.arithmetic == 0 => {
                        let (word, next) = delimiter(&chars, index + 2);
                        if !word.is_empty() {
                            scanned.heredocs.push(word);
                        }
                        index = next;
                        continue;
                    }
                    _ => {}
                },
            }
            index += 1;
        }
        scanned
    }
}

/// A here-document's terminator after `<<` (from `index`): `-`, blanks, then a word whose quotes and backslashes the
/// shell removes. The word and the index after it.
fn delimiter(chars: &[(usize, char)], mut index: usize) -> (String, usize) {
    let at = |index: usize| chars.get(index).map(|&(_, c)| c);
    if at(index) == Some('-') {
        index += 1;
    }
    while at(index).is_some_and(|c| c == ' ' || c == '\t') {
        index += 1;
    }
    let mut word = String::new();
    let mut quote = None;
    while let Some(c) = at(index) {
        match quote {
            Some(open) if c == open => quote = None,
            Some(_) => word.push(c),
            None if c == '\'' || c == '"' => quote = Some(c),
            None if c == '\\' => {
                index += 1;
                word.extend(at(index));
            }
            None if c.is_whitespace() || WORD_BREAKS.contains(c) => break,
            None => word.push(c),
        }
        index += 1;
    }
    (word, index)
}

/// How the next line joins what is there.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
enum Glue {
    Start,
    Space,
    /// After a line typed into the shell (its continuation prompt seen): `; ` where the shell ends a command.
    Command {
        in_case: bool,
    },
    /// After a `\` that continues the line.
    Continuation,
    /// After a here-document: a line of its own.
    Line,
}

/// Whether the shell ends a command at a line break after this text: not after an operator or a word that waits for
/// more, nor after a `case` pattern's `)`.
fn ends_command(text: &str, in_case: bool) -> bool {
    if text.ends_with([';', '|', '&', '(', '{']) || (in_case && text.ends_with(')')) {
        return false;
    }
    let word = text
        .rsplit(|c: char| c.is_whitespace() || c == ';')
        .next()
        .unwrap_or_default();
    !matches!(word, "do" | "then" | "else" | "in")
}

/// How many `case` a line opens less how many `esac` it closes (by words; quotes are not looked at).
fn cases(line: &str) -> i32 {
    line.split(|c: char| c.is_whitespace() || c == ';')
        .map(|word| match word {
            "case" => 1,
            "esac" => -1,
            _ => 0,
        })
        .sum()
}

/// Whether the text ends in a hyphen inside a word (`example-`).
pub(crate) fn ends_in_hyphen(text: &str) -> bool {
    let mut back = text.chars().rev();
    back.next() == Some('-') && back.next().is_some_and(char::is_alphanumeric)
}

fn trim_end_in_place(text: &mut String) {
    let kept = text.trim_end().len();
    text.truncate(kept);
}

fn glue_into(out: &mut String, glue: Glue, next: &str, indented: bool) {
    match glue {
        Glue::Start => {}
        Glue::Space => {
            trim_end_in_place(out);
            if !(ends_in_hyphen(out) && next.starts_with(char::is_alphanumeric)) {
                out.push(' ');
            }
        }
        Glue::Command { in_case } => {
            trim_end_in_place(out);
            if ends_command(out, in_case) {
                out.push(';');
            }
            out.push(' ');
        }
        Glue::Continuation => {
            if out.ends_with(char::is_whitespace) || indented {
                trim_end_in_place(out);
                out.push(' ');
            }
        }
        Glue::Line => {
            trim_end_in_place(out);
            out.push('\n');
        }
    }
}

/// A line without its first `count` characters (blanks: the common indentation).
fn without_indent(line: &str, count: usize) -> &str {
    line.char_indices().nth(count).map_or("", |(at, _)| &line[at..])
}

fn indent_of(line: &str) -> usize {
    line.chars().take_while(|c| c.is_whitespace()).count()
}

/// The here-documents' bodies after the line that opened them, each to its terminator: the lines as they are, less
/// their common indentation, the terminator alone on its line. How many lines they took.
fn bodies(lines: &[&str], terminators: &[String], out: &mut String) -> usize {
    let mut taken = 0;
    for terminator in terminators {
        let rest = &lines[taken..];
        let end = rest.iter().position(|line| line.trim() == terminator);
        let with_end = &rest[..end.map_or(rest.len(), |end| end + 1)];
        let indent = with_end
            .iter()
            .filter(|line| !line.trim().is_empty())
            .map(|line| indent_of(line))
            .min()
            .unwrap_or(0);
        for line in &rest[..end.unwrap_or(rest.len())] {
            out.push('\n');
            out.push_str(without_indent(line, indent));
        }
        if let Some(end) = end {
            out.push('\n');
            out.push_str(rest[end].trim());
        }
        taken += with_end.len();
    }
    taken
}

fn join_command(text: &str) -> Option<String> {
    let text = text.replace("\r\n", "\n").replace('\r', "\n");
    let mut lines: Vec<&str> = text
        .split('\n')
        .map(unframed)
        .skip_while(|line| line.trim().is_empty())
        .collect();
    let (first, prompt) = lead(lines.first()?);
    lines[0] = first;
    let mut later = lines[1..].iter().filter(|line| !line.trim().is_empty()).peekable();
    // Typed into a shell: a prompt, then the continuation prompt on every later line.
    let typed = prompt && later.peek().is_some() && later.all(|line| after_continuation_prompt(line).is_some());
    if typed {
        for line in &mut lines[1..] {
            if let Some(rest) = after_continuation_prompt(line) {
                *line = rest;
            }
        }
    }

    let mut reader = Reader::default();
    let mut out = String::new();
    let mut glue = Glue::Start;
    let mut heredocs = Vec::new();
    let mut open_cases = 0;
    let mut index = 0;
    while let Some(&line) = lines.get(index) {
        index += 1;
        let content = line.trim_start();
        if content.is_empty() {
            continue;
        }
        let scanned = reader.line(content);
        let more = lines[index..].iter().any(|rest| !rest.trim().is_empty());
        let kept = match (scanned.continues, scanned.comment) {
            (Some(at), _) => &content[..at],
            (None, Some(at)) if more => content[..at].trim_end(),
            _ => content,
        };
        if kept.is_empty() && scanned.continues.is_none() {
            continue;
        }
        glue_into(&mut out, glue, kept, content.len() < line.len());
        out.push_str(kept);
        heredocs.extend(scanned.heredocs);
        open_cases += cases(kept);
        glue = if scanned.continues.is_some() {
            Glue::Continuation
        } else if typed {
            Glue::Command {
                in_case: open_cases > 0,
            }
        } else {
            Glue::Space
        };
        if scanned.continues.is_none() && !heredocs.is_empty() {
            index += bodies(&lines[index..], &std::mem::take(&mut heredocs), &mut out);
            glue = Glue::Line;
        }
    }
    let joined = out.trim();
    (!joined.is_empty()).then(|| joined.to_owned())
}

#[cfg(test)]
pub(crate) mod tests {
    use super::*;

    fn one(text: &str) -> Option<String> {
        CommandJoiner.join(text)
    }

    fn joined(text: &str) -> String {
        one(text).unwrap_or_else(|| panic!("nothing left of {text:?}"))
    }

    // ---- Real samples: made by the tools named, headless, the output as a program writes it (CRLF) ---------------------

    /// `fold -s -w 40` (macOS 26): the break after a blank, the blank kept at the line's end.
    pub(crate) const FOLD: &str = "docker run --rm -it -v \"$PWD\":/work -w \r\n/work -e RUST_LOG=debug \r\nghcr.io/example/builder:1.2.3 cargo \r\nbuild --release --target \r\nwasm32-unknown-unknown\r\n";
    /// `fmt -w 40` (macOS 26): the blank dropped.
    const FMT: &str = "docker run --rm -it -v \"$PWD\":/work -w\r\n/work -e RUST_LOG=debug\r\nghcr.io/example/builder:1.2.3 cargo\r\nbuild --release --target\r\nwasm32-unknown-unknown\r\n";
    pub(crate) const DOCKER: &str = "docker run --rm -it -v \"$PWD\":/work -w /work -e RUST_LOG=debug ghcr.io/example/builder:1.2.3 cargo build --release --target wasm32-unknown-unknown";
    /// Python's `textwrap.fill(width=44, initial_indent="  ⎿  ", subsequent_indent="     ")`: a mark before the block,
    /// the rest indented, the long address broken after its hyphens.
    pub(crate) const TEXTWRAP: &str = "  ⎿  curl -fsSL -H \"Accept:\r\n     application/vnd.github+json\"\r\n     https://api.github.com/repos/example-\r\n     org/example-repository-with-a-long-\r\n     name/releases/latest -o\r\n     /tmp/latest.json\r\n";
    /// Python's `textwrap.wrap(width=38)` in a frame of box characters.
    pub(crate) const FRAME: &str = "╭────────────────────────────────────────╮\r\n│ docker run --rm -it -v \"$PWD\":/work -w │\r\n│ /work -e RUST_LOG=debug                │\r\n│ ghcr.io/example/builder:1.2.3 cargo    │\r\n│ build --release --target               │\r\n│ wasm32-unknown-unknown                 │\r\n╰────────────────────────────────────────╯\r\n";
    /// A command printed with the shell's continuations, indented under a mark.
    const CONTINUED: &str = "● cargo test --locked \\\r\n      -p terminal-core \\\r\n      -p terminal-view \\\r\n      --features terminal-view/alacritty\r\n";
    /// `/bin/sh -i` (GNU bash 3.2.57) in a PTY with `PS1='$ '`, `PS2='> '`: a loop and a here-document typed, as the
    /// terminal shows them (the echo of the typing, the prompts, the output).
    pub(crate) const SHELL: &[u8] = b"\x1b[?1034h$ for i in 1 2; do\r\n>   echo \"$i\"\r\n> done\r\n1\r\n2\r\n$ cat <<'EOF'\r\n>   hello there\r\n> EOF\r\n  hello there\r\n$ exit\r\nexit\r\n";

    #[test]
    fn a_wrapped_command_is_one_line_again() {
        assert_eq!(joined(FOLD), DOCKER);
        assert_eq!(joined(FMT), DOCKER);
        assert_eq!(joined(FRAME), DOCKER);
    }

    #[test]
    fn marks_indentation_and_hyphen_breaks() {
        assert_eq!(
            joined(TEXTWRAP),
            "curl -fsSL -H \"Accept: application/vnd.github+json\" \
             https://api.github.com/repos/example-org/example-repository-with-a-long-name/releases/latest -o \
             /tmp/latest.json"
        );
    }

    #[test]
    fn continuations_lose_the_backslash() {
        assert_eq!(
            joined(CONTINUED),
            "cargo test --locked -p terminal-core -p terminal-view --features terminal-view/alacritty"
        );
        // As the shell: no blank before the `\` and none after the break — the word goes on.
        assert_eq!(joined("echo con\\\ncatenated"), "echo concatenated");
        assert_eq!(joined("echo con\\\n    tinued"), "echo con tinued");
        // An escaped backslash ends the line as text; one in single quotes is the text's.
        assert_eq!(joined("printf '%s' a\\\\\nb"), "printf '%s' a\\\\ b");
        assert_eq!(joined("echo 'a\\\nb'"), "echo 'a\\ b'");
        // The last line's `\` goes.
        assert_eq!(joined("make all \\"), "make all");
        // A blank after the `\` (a page that kept it): trailing blanks go first, so the `\` still continues the line.
        assert_eq!(
            joined("docker run -d --rm \\ \n    -p 8080:80 \\\n    nginx:1.27-alpine"),
            "docker run -d --rm -p 8080:80 nginx:1.27-alpine"
        );
    }

    /// Commands as pages, chats, logs and tools print them: the selection from the first character to the last.
    #[test]
    fn commands_copied_from_nine_kinds_of_page() {
        let cases = [
            (
                "curl -sS -X POST https://api.example.com/v1/orders\n    -H \"Content-Type: application/json\" -H \"Authorization: Bearer $API_TOKEN\"\n    -d '{\"customer\": \"c_1042\", \"items\": [{\"sku\": \"A-1\", \"qty\": 2}]}'",
                "curl -sS -X POST https://api.example.com/v1/orders -H \"Content-Type: application/json\" -H \"Authorization: Bearer $API_TOKEN\" -d '{\"customer\": \"c_1042\", \"items\": [{\"sku\": \"A-1\", \"qty\": 2}]}'",
            ),
            (
                "docker run -d --rm -p 8080:80 --name docs-preview\n    -v ./site:/usr/share/nginx/html:ro -e TZ=UTC\n    nginx:1.27-alpine",
                "docker run -d --rm -p 8080:80 --name docs-preview -v ./site:/usr/share/nginx/html:ro -e TZ=UTC nginx:1.27-alpine",
            ),
            (
                "kubectl rollout restart deployment/ledger-api\n    --namespace payments --context staging-eu",
                "kubectl rollout restart deployment/ledger-api --namespace payments --context staging-eu",
            ),
            (
                "git commit -m \"Fix rounding in invoice totals when the currency has no minor\n    units (JPY, KRW)\"",
                "git commit -m \"Fix rounding in invoice totals when the currency has no minor units (JPY, KRW)\"",
            ),
            (
                "kubectl logs deployment/ledger-api --namespace payments --since=1h\n    | grep -i timeout | sort | uniq -c | sort -rn | head -5",
                "kubectl logs deployment/ledger-api --namespace payments --since=1h | grep -i timeout | sort | uniq -c | sort -rn | head -5",
            ),
            (
                "cd web && npm ci --no-audit --no-fund\n    && npm run build -- --mode production",
                "cd web && npm ci --no-audit --no-fund && npm run build -- --mode production",
            ),
            (
                "DATABASE_URL=postgres://ledger@db.staging.example.com:5432/ledger\n    npm run migrate -- --to latest",
                "DATABASE_URL=postgres://ledger@db.staging.example.com:5432/ledger npm run migrate -- --to latest",
            ),
            (
                "docker run -d --rm \\ \n    -p 8080:80 \\\n    nginx:1.27-alpine",
                "docker run -d --rm -p 8080:80 nginx:1.27-alpine",
            ),
            // An address broken in the middle of a word, after its hyphen, at no indentation.
            (
                "curl -fsSLO https://downloads.example.com/ledger-cli/v2.4.1/ledger-cli-v2.4.1-darwin-\narm64.tar.gz",
                "curl -fsSLO https://downloads.example.com/ledger-cli/v2.4.1/ledger-cli-v2.4.1-darwin-arm64.tar.gz",
            ),
        ];
        for (text, expected) in cases {
            assert_eq!(joined(text), expected, "{text:?}");
        }
    }

    #[test]
    fn the_shells_own_prompts() {
        // The screen's text of the sample (the terminal takes the mode it sets).
        let text = String::from_utf8_lossy(SHELL).replace("\x1b[?1034h", "");
        let lines: Vec<&str> = text.split("\r\n").collect();
        // The loop as typed (the prompt and two continuation prompts): each Enter ended a command but after `do`.
        assert_eq!(joined(&lines[..3].join("\r\n")), "for i in 1 2; do echo \"$i\"; done");
        // The here-document as typed: its lines kept, the prompts gone, its body's indentation its own.
        assert_eq!(joined(&lines[5..8].join("\r\n")), "cat <<'EOF'\n  hello there\nEOF");
        // More of what a person types over several lines (each checked with `bash -n`).
        assert_eq!(
            joined("$ if [ -f x ]; then\n>   echo yes\n> else\n>   echo no\n> fi"),
            "if [ -f x ]; then echo yes; else echo no; fi"
        );
        assert_eq!(
            joined("$ case \"$1\" in\n>   start)\n>     run\n>     ;;\n>   *) usage;;\n> esac"),
            "case \"$1\" in start) run; ;; *) usage;; esac"
        );
        assert_eq!(joined("$ greet() {\n>   echo hi\n> }"), "greet() { echo hi; }");
        assert_eq!(
            joined("$ ls |\n>   wc -l &&\n>   echo counted"),
            "ls | wc -l && echo counted"
        );
        assert_eq!(joined("$ sleep 1 &\n> echo started"), "sleep 1 & echo started");
        // Without a prompt on the first line `>` is a redirection.
        assert_eq!(
            joined("some-command --with arguments\n> /tmp/out.log"),
            "some-command --with arguments > /tmp/out.log"
        );
        // Not every later line starts with `>`: redirections too.
        assert_eq!(
            joined("$ sort data.txt\n> sorted.txt\n| head"),
            "sort data.txt > sorted.txt | head"
        );
    }

    #[test]
    fn prompts_and_marks_only_before_the_first_command() {
        assert_eq!(joined("$ npm install"), "npm install");
        assert_eq!(joined("% brew update"), "brew update");
        assert_eq!(joined("❯ cargo fmt"), "cargo fmt");
        assert_eq!(joined("> git status"), "git status");
        assert_eq!(joined("⏺ ⎿  ls -la"), "ls -la");
        assert_eq!(joined("  • 🚀 make deploy"), "make deploy");
        // A `$` that begins a word, a `>` without a blank: the command's.
        assert_eq!(joined("$HOME/bin/tool --flag"), "$HOME/bin/tool --flag");
        assert_eq!(joined(">out.txt echo hi"), ">out.txt echo hi");
        // `#` is never a prompt: that would make a comment a command.
        assert_eq!(joined("# rm -rf build"), "# rm -rf build");
        // Later lines keep theirs: `$` and marks there are the command's.
        assert_eq!(joined("echo cost:\n$ 5"), "echo cost: $ 5");
    }

    #[test]
    fn comments_end_their_line() {
        assert_eq!(joined("# install the tools\nnpm ci"), "npm ci");
        assert_eq!(
            joined("npm ci # the lockfile\n  --ignore-scripts"),
            "npm ci --ignore-scripts"
        );
        // The last line's comment stays: nothing follows for it to swallow.
        assert_eq!(joined("npm ci\n  # done"), "npm ci # done");
        assert_eq!(joined("# only a comment"), "# only a comment");
        // Not a comment: inside a word, in quotes, `$#`, `${#…}`.
        assert_eq!(
            joined("curl https://example.com/#top\n  -o page.html"),
            "curl https://example.com/#top -o page.html"
        );
        assert_eq!(joined("git commit -m \"fix\n  #123\""), "git commit -m \"fix #123\"");
        assert_eq!(joined("echo $# ${#name}\n  done"), "echo $# ${#name} done");
        // After an operator a word starts.
        assert_eq!(joined("make;# and then\ntest"), "make; test");
    }

    #[test]
    fn here_documents_keep_their_lines() {
        let printed = "  ⎿  cat > /tmp/notes.txt <<'EOF'\n     first line\n       indented line\n\n     EOF\n     wc -l \
                       /tmp/notes.txt\n";
        assert_eq!(
            joined(printed),
            "cat > /tmp/notes.txt <<'EOF'\nfirst line\n  indented line\n\nEOF\nwc -l /tmp/notes.txt"
        );
        // `<<-`, a quoted terminator, a body with `#` and `\` as they are.
        assert_eq!(
            joined("cat <<-\"END\" | sort\n  b # two \\\n  a\n  END"),
            "cat <<-\"END\" | sort\nb # two \\\na\nEND"
        );
        // Two on one line, one after the other.
        assert_eq!(joined("paste <<A <<B\n1\nA\n2\nB"), "paste <<A <<B\n1\nA\n2\nB");
        // The command goes on with `\` before its body starts.
        assert_eq!(
            joined("cat <<EOF \\\n  | tr a-z A-Z\nhi\nEOF"),
            "cat <<EOF | tr a-z A-Z\nhi\nEOF"
        );
        // No terminator in the selection: the rest is the body.
        assert_eq!(joined("cat <<EOF\n  one\n  two"), "cat <<EOF\none\ntwo");
        // Not here-documents: a here-string, a shift, `<<` in quotes.
        assert_eq!(joined("tr a-z A-Z <<< hello\n  | rev"), "tr a-z A-Z <<< hello | rev");
        assert_eq!(joined("echo $((1 << 4))\n  done"), "echo $((1 << 4)) done");
        assert_eq!(joined("echo \"<<EOF\"\n  more"), "echo \"<<EOF\" more");
    }

    #[test]
    fn line_breaks_of_every_system_and_tabs() {
        assert_eq!(joined("git log \r\n  --oneline\r\n"), "git log --oneline");
        assert_eq!(joined("git log\r  --oneline"), "git log --oneline");
        assert_eq!(joined("git log\n\t--oneline\t\n\n\t-n 3"), "git log --oneline -n 3");
        // A tab inside the line is the command's.
        assert_eq!(joined("printf 'a\\tb'\tc\n d"), "printf 'a\\tb'\tc d");
        // A non-breaking space as indentation is a blank too.
        assert_eq!(joined("ls\n\u{a0}\u{a0}-la"), "ls -la");
    }

    #[test]
    fn breaks_inside_quotes_and_words_are_spaces() {
        // In quotes: a space (the indentation goes).
        assert_eq!(
            joined("git commit -m \"a message the program\n   wrapped\""),
            "git commit -m \"a message the program wrapped\""
        );
        // A word broken where it has no hyphen gets a space: the same lines as a word that ended there.
        assert_eq!(joined("cat /very/long/pa\nth/file"), "cat /very/long/pa th/file");
        assert_eq!(joined("cat /very/long/path\nfile"), "cat /very/long/path file");
        // A hyphen after a word joins; a lone `-`, `-x-` before an option, a hyphen before a quote do not.
        assert_eq!(joined("apt install python3-\n  dev"), "apt install python3-dev");
        assert_eq!(joined("tar -czf -\n  ."), "tar -czf - .");
        assert_eq!(joined("cut -d-\n  -f1"), "cut -d- -f1");
        assert_eq!(joined("echo well-\n  \"known\""), "echo well- \"known\"");
    }

    #[test]
    fn operators_stay_and_blank_lines_go() {
        assert_eq!(
            joined("\n\n  cd /tmp &&\n\n    make |\n    tee log;\n  echo done\n\n"),
            "cd /tmp && make | tee log; echo done"
        );
        // Several commands, one per line, become one line with spaces: no `;` is made up.
        assert_eq!(joined("cd /tmp\nls -la"), "cd /tmp ls -la");
    }

    #[test]
    fn frames() {
        // A left bar only, nested frames, a frame line in the middle.
        assert_eq!(joined("▌ make \\\n▌   test"), "make test");
        assert_eq!(joined("│ │ echo a │ │\n│ │ b      │ │"), "echo a b");
        assert_eq!(joined("│ make │\n├──────┤\n│ test │"), "make test");
        // The command's own `|` is no frame.
        assert_eq!(joined("ls |\n  wc -l"), "ls | wc -l");
    }

    #[test]
    fn nothing_left() {
        assert_eq!(one(""), None);
        assert_eq!(one(" \n\t\n"), None);
        assert_eq!(one("╭──╮\n╰──╯"), None);
        assert_eq!(one("$"), None);
        assert_eq!(one("⏺"), None);
    }

    #[test]
    fn the_shape_of_take_selection() {
        assert_eq!(CopyShape::parse(None), Ok(CopyShape::AsSelected));
        assert_eq!(CopyShape::parse(Some("one-line")), Ok(CopyShape::OneLine));
        assert!(CopyShape::parse(Some("lines")).is_err());
    }
}
