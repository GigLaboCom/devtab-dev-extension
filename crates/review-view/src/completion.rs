//! Completion in the editor without anyone else's help (decision D66, level 1): the words of the open text, the
//! keywords of its language, then the words of the other editor of the view. What the host may say about it is data at
//! the boundary ([`CompletionOptions`]): Off, or words — and whether to ask the host as well (level 2, the names of a
//! project through the companion; the view asks through seam `CompletionHost`, feature `view`).
//!
//! The view's provider (feature `view`) reads the text before the caret, hands this module the prefix and the texts,
//! and gets back the candidates in their order. Nothing here knows gpui: `cargo test -p review-view
//! --no-default-features` checks the words, the keywords, the order and the options.
//!
//! - A word is a run of letters, digits and `_` that does not start with a digit; one longer than [`MAX_WORD`]
//!   characters (a hash, a blob of Base64) is never offered.
//! - A candidate is longer than the prefix and starts with it, letters compared without case.
//! - Order: a candidate whose start matches the prefix's case first; then where it comes from (this text, the
//!   language's keywords, the other editor, the host); within this text, the nearest to the caret first; then by name.
//! - One request reads at most [`SCAN_LIMIT`] bytes of each text, around the caret: a long file costs no more than a
//!   long window of it, whatever its size.
//!
//! Level 2 asks the host one of two things ([`HostAsk`]): a project's names for the word being typed
//! ([`host_name_prefix`]: in CSS with its `-`, and the `.` of a class or the `#` of an id, as the companion's index keeps
//! them), or — while the caret is inside a string that looks like a path ([`path_in_string`]) — the files and folders
//! that continue it. Inside such a string the list is the host's paths alone: the words of the text are no paths.

use std::{collections::HashMap, ops::Range};

use serde::Deserialize;

/// The longest word offered, in characters.
pub const MAX_WORD: usize = 80;
/// The most a request reads of one text, in bytes, centred on the caret.
pub const SCAN_LIMIT: usize = 1 << 20;
/// The most candidates one list shows.
pub const MAX_CANDIDATES: usize = 50;

/// Whether the editor completes, and from what. `Off` is the module's start: nothing until the host says.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum CompletionLevel {
    /// No list and no request of any kind.
    #[default]
    Off,
    /// The words of the texts and the language's keywords (level 1); with `host`, the host's names as well (level 2).
    Words,
    // Precise — members after a dot, signatures, imports — needs a language server, which runs the project's code
    // (D64, D66: level 3, not built). When it is: a variant here, chosen by the host as data like the others.
}

/// What each kind of candidate is called in the list (the small grey word beside it), in the page's language; a kind
/// left out is shown without one.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct CompletionLabels {
    #[serde(default)]
    pub word: Option<String>,
    #[serde(default)]
    pub keyword: Option<String>,
    #[serde(default)]
    pub other_side: Option<String>,
    #[serde(default)]
    pub host: Option<String>,
    #[serde(default)]
    pub path: Option<String>,
}

/// What the host says about completion, for both editors of the view.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct CompletionOptions {
    pub level: CompletionLevel,
    /// Ask the host as well (level 2): only where the host has something to answer with — a project, a companion that
    /// lists the methods. False: the host is never asked.
    #[serde(default)]
    pub host: bool,
    #[serde(default)]
    pub labels: CompletionLabels,
}

impl CompletionOptions {
    pub fn offers(&self) -> bool {
        self.level != CompletionLevel::Off
    }

    pub fn asks_host(&self) -> bool {
        self.offers() && self.host
    }

    pub fn label(&self, origin: Origin) -> Option<&str> {
        match origin {
            Origin::Word => self.labels.word.as_deref(),
            Origin::Keyword => self.labels.keyword.as_deref(),
            Origin::OtherSide => self.labels.other_side.as_deref(),
            Origin::Host => self.labels.host.as_deref(),
            Origin::Path => self.labels.path.as_deref(),
        }
    }
}

/// Where a candidate comes from, in the order the list prefers them.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum Origin {
    /// The text being edited.
    Word,
    /// The language's keywords.
    Keyword,
    /// The other editor of the view (the other side of a comparison).
    OtherSide,
    /// The host (level 2: a project's names).
    Host,
    /// The host (level 2: the files and folders that continue a path typed in a string).
    Path,
}

/// What the host is asked for (level 2).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum HostAsk {
    /// A project's names that continue the word being typed (the companion's `completion.names`).
    Names,
    /// The files and folders that continue a path typed in a string (the companion's `completion.paths`).
    Paths,
}

impl HostAsk {
    pub fn name(self) -> &'static str {
        match self {
            HostAsk::Names => "names",
            HostAsk::Paths => "paths",
        }
    }
}

/// The longest prefix of a name the host is asked for, in characters (the companion's `maxCompletionPrefixChars`).
pub const MAX_HOST_PREFIX: usize = 64;
/// The longest path typed in a string the host is asked about, in bytes (the companion takes up to `maxPathBytes`).
pub const MAX_PATH_PREFIX: usize = 1024;

/// The start of a name as the host is asked for it (level 2), from `before` — the caret's line up to the caret: the
/// word being typed; in CSS (`css`) with `-` inside it and the `.` of a class or the `#` of an id in front of it, as
/// the companion's index keeps them (`.card`, `#top`). None when there is no word, or one longer than the companion
/// takes.
pub fn host_name_prefix<'a>(before: &'a str, language: &str) -> Option<&'a str> {
    let css = language == "css";
    let len: usize = before
        .chars()
        .rev()
        .take_while(|c| is_word_char(*c) || (css && *c == '-'))
        .map(char::len_utf8)
        .sum();
    if len == 0 {
        return None;
    }
    let mut start = before.len() - len;
    if css && matches!(before[..start].chars().next_back(), Some('.' | '#')) {
        start -= 1;
    }
    let prefix = &before[start..];
    (prefix.chars().count() <= MAX_HOST_PREFIX).then_some(prefix)
}

/// Languages where `'` opens a character, not a string.
fn single_quote_is_a_char(language: &str) -> bool {
    matches!(
        language,
        "rust" | "go" | "java" | "kotlin" | "c" | "cpp" | "csharp" | "swift"
    )
}

/// Whether `lead` ends with `word` standing alone (not the end of a longer word).
fn ends_with_word(lead: &str, word: &str) -> bool {
    lead.strip_suffix(word).is_some_and(|rest| {
        !rest
            .chars()
            .next_back()
            .is_some_and(|c| is_word_char(c) || c == '$' || c == '.')
    })
}

/// The path typed so far, when the caret stands inside a string that looks like one (level 2 asks the host for the
/// files and folders that continue it). `before` is the caret's line up to the caret. A string looks like a path when
/// what is typed in it starts with `./` or `../`, or when it follows `import`, `from`, `require(`, `import(` or
/// `@import` (`import x from '`, `import './a.css'`, `export * from "`). A line is all it reads: a string that began on
/// an earlier line is not seen. None outside a string, inside an interpolation of a template string, with a backslash
/// or a control character typed, or past [`MAX_PATH_PREFIX`].
pub fn path_in_string<'a>(before: &'a str, language: &str) -> Option<&'a str> {
    let single = !single_quote_is_a_char(language);
    let mut open: Option<(char, usize)> = None;
    let mut escaped = false;
    for (at, c) in before.char_indices() {
        match open {
            Some((quote, _)) => {
                if escaped {
                    escaped = false;
                } else if c == '\\' {
                    escaped = true;
                } else if c == quote {
                    open = None;
                }
            }
            None if c == '"' || c == '`' || (c == '\'' && single) => open = Some((c, at)),
            None => {}
        }
    }
    let (quote, at) = open?;
    let typed = &before[at + 1..];
    if typed.len() > MAX_PATH_PREFIX
        || typed.chars().any(|c| c == '\\' || c.is_control())
        || (quote == '`' && typed.contains("${"))
    {
        return None;
    }
    let lead = before[..at].trim_end();
    let imports = ["import", "from", "require(", "import(", "@import"]
        .iter()
        .any(|word| ends_with_word(lead, word));
    (typed.starts_with("./") || typed.starts_with("../") || imports).then_some(typed)
}

/// One entry of the list.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Candidate {
    pub label: String,
    pub origin: Origin,
}

pub fn is_word_char(c: char) -> bool {
    c.is_alphanumeric() || c == '_'
}

fn same_letter(a: char, b: char) -> bool {
    a == b || a.to_lowercase().eq(b.to_lowercase())
}

/// The window of a text of `len` bytes a request reads around `cursor`: at most [`SCAN_LIMIT`] bytes. The ends may fall
/// inside a character; the caller moves them to boundaries.
pub fn scan_window(len: usize, cursor: usize) -> Range<usize> {
    if len <= SCAN_LIMIT {
        return 0..len;
    }
    let half = SCAN_LIMIT / 2;
    let start = cursor.saturating_sub(half).min(len - SCAN_LIMIT);
    start..start + SCAN_LIMIT
}

/// Calls `each` with every word of `chunks` (a text read from byte `start` on) that is longer than `prefix` and starts
/// with it, and the word's byte range. One pass, no allocation per word: a word that stops matching is not collected.
pub fn scan_words<'a>(
    chunks: impl IntoIterator<Item = &'a str>,
    start: usize,
    prefix: &str,
    mut each: impl FnMut(&str, Range<usize>),
) {
    let prefix: Vec<char> = prefix.chars().collect();
    let mut word = String::new();
    let (mut in_word, mut alive) = (false, false);
    let (mut word_start, mut chars) = (0usize, 0usize);
    let mut pos = start;
    let mut end_word = |word: &str, alive: bool, chars: usize, range: Range<usize>| {
        if alive && chars > prefix.len() {
            each(word, range);
        }
    };
    for chunk in chunks {
        for c in chunk.chars() {
            if is_word_char(c) {
                if !in_word {
                    in_word = true;
                    alive = !c.is_numeric();
                    word_start = pos;
                    chars = 0;
                    word.clear();
                }
                if alive {
                    if chars >= MAX_WORD || (chars < prefix.len() && !same_letter(prefix[chars], c)) {
                        alive = false;
                    } else {
                        word.push(c);
                    }
                }
                chars += 1;
            } else if in_word {
                in_word = false;
                end_word(&word, alive, chars, word_start..pos);
            }
            pos += c.len_utf8();
        }
    }
    if in_word {
        end_word(&word, alive, chars, word_start..pos);
    }
}

#[derive(Clone, Copy)]
struct Rank {
    origin: Origin,
    /// Bytes from the caret, for a word of the text being edited.
    distance: usize,
}

/// Gathers the candidates of one request and puts them in order.
pub struct Collector {
    prefix: String,
    found: HashMap<String, Rank>,
}

impl Collector {
    pub fn new(prefix: &str) -> Self {
        Self {
            prefix: prefix.to_owned(),
            found: HashMap::new(),
        }
    }

    pub fn prefix(&self) -> &str {
        &self.prefix
    }

    fn add(&mut self, label: &str, rank: Rank) {
        match self.found.get_mut(label) {
            Some(best) => {
                if (rank.origin, rank.distance) < (best.origin, best.distance) {
                    *best = rank;
                }
            }
            None => {
                self.found.insert(label.to_owned(), rank);
            }
        }
    }

    /// The words of a text read from byte `start` on. `cursor`: where the caret stands in it, for the text being
    /// edited — the word under the caret is the one being typed and is not offered, the others rank by distance.
    pub fn words<'a>(
        &mut self,
        chunks: impl IntoIterator<Item = &'a str>,
        start: usize,
        origin: Origin,
        cursor: Option<usize>,
    ) {
        let prefix = std::mem::take(&mut self.prefix);
        scan_words(chunks, start, &prefix, |word, range| {
            let distance = match cursor {
                Some(at) if range.start <= at && at <= range.end => return,
                Some(at) => at.abs_diff(range.start),
                None => 0,
            };
            self.add(word, Rank { origin, distance });
        });
        self.prefix = prefix;
    }

    /// The keywords of a language (its id as the editor's highlighter names it).
    pub fn keywords(&mut self, language: &str) {
        let prefix: Vec<char> = self.prefix.chars().collect();
        for keyword in keywords(language) {
            let mut chars = keyword.chars();
            let matches = keyword.chars().count() > prefix.len()
                && prefix.iter().all(|p| chars.next().is_some_and(|c| same_letter(*p, c)));
            if matches {
                self.add(
                    keyword,
                    Rank {
                        origin: Origin::Keyword,
                        distance: 0,
                    },
                );
            }
        }
    }

    /// Names the host gave (level 2), from `origin` (its names, or its paths), in the host's order — which they keep
    /// among themselves (the companion's: the best match first; folders before files). The host chose them for the
    /// prefix; one that does not start with it is left out all the same.
    pub fn host_names<'a>(&mut self, names: impl IntoIterator<Item = &'a str>, origin: Origin) {
        let prefix: Vec<char> = self.prefix.chars().collect();
        for (at, name) in names.into_iter().enumerate() {
            let mut chars = name.chars();
            let matches = name.chars().count() > prefix.len()
                && prefix.iter().all(|p| chars.next().is_some_and(|c| same_letter(*p, c)));
            if matches {
                self.add(name, Rank { origin, distance: at });
            }
        }
    }

    /// The candidates in order, at most [`MAX_CANDIDATES`].
    pub fn finish(self) -> Vec<Candidate> {
        let prefix = self.prefix;
        let mut list: Vec<(String, Rank)> = self.found.into_iter().collect();
        list.sort_by(|(a, ra), (b, rb)| {
            let case = |label: &str| !label.starts_with(prefix.as_str());
            (case(a), ra.origin, ra.distance, a.as_str()).cmp(&(case(b), rb.origin, rb.distance, b.as_str()))
        });
        list.truncate(MAX_CANDIDATES);
        list.into_iter()
            .map(|(label, rank)| Candidate {
                label,
                origin: rank.origin,
            })
            .collect()
    }
}

/// The keywords of a language, by the id the editor's highlighter takes (the extension's language list), separated by
/// spaces. A language with none (plain text, Markdown, CSS, the data formats but their literals) has an empty string.
fn keyword_list(language: &str) -> &'static str {
    match language {
        "rust" => concat!(
            "as async await break const continue crate dyn else enum extern false impl in let loop match mod move mut ",
            "pub ref return Self self static struct super trait true type unsafe use where while for fn if Option ",
            "Result Some None Ok Err String Vec Box",
        ),
        "javascript" => concat!(
            "async await break case catch class const continue debugger default delete else export extends false ",
            "finally for function import instanceof new null return static super switch this throw true try typeof ",
            "undefined var void while yield let of",
        ),
        "typescript" | "tsx" => concat!(
            "abstract any as async await boolean break case catch class const continue declare default delete else ",
            "enum export extends false finally for function implements import in infer instanceof interface keyof let ",
            "namespace never new null number object of private protected public readonly return satisfies static ",
            "string super switch this throw true try type typeof undefined unknown void while yield",
        ),
        "python" => concat!(
            "False None True and as assert async await break class continue def del elif else except finally for from ",
            "global import in is lambda nonlocal not or pass raise return self try while with yield",
        ),
        "go" => concat!(
            "break case chan const continue default defer else fallthrough for func go goto if import interface map ",
            "package range return select struct switch type var nil true false string error bool byte rune int",
        ),
        "java" => concat!(
            "abstract assert boolean break byte case catch char class continue default double else enum extends final ",
            "finally float for if implements import instanceof int interface long new null package private protected ",
            "public record return short static super switch synchronized this throw throws true false try var void ",
            "volatile while String",
        ),
        "kotlin" => concat!(
            "as break class companion continue data do else enum false for fun if import in interface internal is ",
            "lateinit null object open override package private protected public return sealed super suspend this ",
            "throw true try typealias val var when while String",
        ),
        "swift" => concat!(
            "associatedtype break case catch class continue default defer do else enum extension fallthrough false ",
            "fileprivate for func guard if import in init inout internal let nil private protocol public repeat ",
            "return self Self static struct subscript super switch throw throws true try var where while String",
        ),
        "c" => concat!(
            "auto break case char const continue default do double else enum extern float for goto if inline int long ",
            "register return short signed sizeof static struct switch typedef union unsigned void volatile while NULL ",
            "include define ifdef ifndef endif",
        ),
        "cpp" => concat!(
            "auto bool break case catch char class const constexpr continue default delete do double else enum ",
            "explicit extern false float for friend if inline int long namespace new noexcept nullptr operator ",
            "override private protected public return short signed sizeof static struct switch template this throw ",
            "true try typedef typename union unsigned using virtual void volatile while include define std",
        ),
        "csharp" => concat!(
            "abstract as async await base bool break case catch class const continue default delegate do double else ",
            "enum event false finally float for foreach get if interface internal is namespace new null object ",
            "override private protected public readonly record return sealed set static string struct switch this ",
            "throw true try using var virtual void while",
        ),
        "php" => concat!(
            "abstract array break case catch class const continue default echo else elseif enum extends false final ",
            "finally fn for foreach function if implements include interface match namespace new null private ",
            "protected public readonly require return static switch this throw trait true try use while",
        ),
        "ruby" => concat!(
            "BEGIN END alias and begin break case class def defined do else elsif end ensure false for if in module ",
            "next nil not or redo rescue retry return self super then true undef unless until when while yield ",
            "require attr_reader attr_accessor",
        ),
        "bash" => concat!(
            "case do done elif else esac export fi for function if in local readonly return select then until while ",
            "echo printf shift exit",
        ),
        "sql" => concat!(
            "SELECT FROM WHERE INSERT INTO VALUES UPDATE DELETE CREATE TABLE ALTER DROP INDEX JOIN LEFT RIGHT INNER ",
            "OUTER GROUP ORDER HAVING LIMIT OFFSET DISTINCT UNION PRIMARY FOREIGN REFERENCES DEFAULT NULL NOT AND OR ",
            "BETWEEN LIKE EXISTS CASE WHEN THEN ELSE END RETURNING COUNT",
        ),
        "json" | "yaml" | "toml" => "true false null",
        _ => "",
    }
}

/// The keywords of a language (see `keyword_list`).
pub fn keywords(language: &str) -> impl Iterator<Item = &'static str> {
    keyword_list(language).split_ascii_whitespace()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn words_of(text: &str, prefix: &str) -> Vec<(String, Range<usize>)> {
        let mut out = Vec::new();
        scan_words([text], 0, prefix, |word, range| out.push((word.to_owned(), range)));
        out
    }

    fn labels(list: &[Candidate]) -> Vec<&str> {
        list.iter().map(|c| c.label.as_str()).collect()
    }

    #[test]
    fn a_word_starts_with_the_prefix_and_is_longer() {
        let found = words_of("fetch fetchAll fe Fetcher 9fetch _fetch fet", "fe");
        assert_eq!(
            found,
            vec![
                ("fetch".to_owned(), 0..5),
                ("fetchAll".to_owned(), 6..14),
                ("Fetcher".to_owned(), 18..25),
                ("fet".to_owned(), 40..43),
            ]
        );
    }

    #[test]
    fn words_cross_the_chunks_of_a_rope() {
        let mut out = Vec::new();
        scan_words(["let val", "ue = vari", "able;"], 10, "va", |w, r| {
            out.push((w.to_owned(), r))
        });
        assert_eq!(out, vec![("value".to_owned(), 14..19), ("variable".to_owned(), 22..30)]);
    }

    #[test]
    fn letters_beyond_ascii_and_case_are_compared_as_letters() {
        let found = words_of("Größe größer ГРУППА группа", "грУ");
        assert_eq!(
            found.iter().map(|(w, _)| w.as_str()).collect::<Vec<_>>(),
            ["ГРУППА", "группа"]
        );
        let found = words_of("Größe größer", "GRÖ");
        assert_eq!(
            found.iter().map(|(w, _)| w.as_str()).collect::<Vec<_>>(),
            ["Größe", "größer"]
        );
    }

    #[test]
    fn a_word_longer_than_the_limit_is_never_offered() {
        let long = "a".repeat(MAX_WORD + 1);
        let text = format!("{long} ab");
        assert_eq!(
            words_of(&text, "a"),
            vec![("ab".to_owned(), MAX_WORD + 2..MAX_WORD + 4)]
        );
    }

    #[test]
    fn the_word_under_the_caret_is_not_offered_and_the_nearest_comes_first() {
        // «items» far away, «itemCount» near, «it» being typed at the end.
        let text = "items\n".to_owned() + &" ".repeat(100) + "itemCount = 1; it";
        let cursor = text.len();
        let mut collector = Collector::new("it");
        collector.words([text.as_str()], 0, Origin::Word, Some(cursor));
        assert_eq!(labels(&collector.finish()), ["itemCount", "items"]);
    }

    #[test]
    fn the_order_is_case_then_origin_then_distance_then_name() {
        let mut collector = Collector::new("re");
        collector.words(["Result rest"], 0, Origin::Word, Some(100));
        collector.keywords("rust");
        collector.words(["record rest"], 0, Origin::OtherSide, None);
        collector.host_names(["renderer", "re", "other"], Origin::Host);
        let list = collector.finish();
        assert_eq!(labels(&list), ["rest", "ref", "return", "record", "renderer", "Result"]);
        // «rest» is in both texts: it keeps its best origin.
        assert_eq!(list[0].origin, Origin::Word);
        assert_eq!(list[4].origin, Origin::Host);
    }

    #[test]
    fn keywords_follow_the_language_and_unknown_has_none() {
        let mut collector = Collector::new("fu");
        collector.keywords("go");
        assert_eq!(labels(&collector.finish()), ["func"]);
        let mut collector = Collector::new("fu");
        collector.keywords("javascript");
        assert_eq!(labels(&collector.finish()), ["function"]);
        let mut collector = Collector::new("f");
        collector.keywords("text");
        assert!(collector.finish().is_empty());
        assert!(keywords("tsx").eq(keywords("typescript")));
    }

    #[test]
    fn an_empty_prefix_offers_every_word_up_to_the_limit() {
        let text: String = (0..200).map(|i| format!("w{i} ")).collect();
        let mut collector = Collector::new("");
        collector.words([text.as_str()], 0, Origin::Word, None);
        let list = collector.finish();
        assert_eq!(list.len(), MAX_CANDIDATES);
        assert_eq!(list[0].label, "w0");
    }

    #[test]
    fn the_window_is_the_whole_of_a_short_text_and_a_slice_around_the_caret_of_a_long_one() {
        assert_eq!(scan_window(10, 5), 0..10);
        let len = SCAN_LIMIT * 4;
        assert_eq!(scan_window(len, 0), 0..SCAN_LIMIT);
        assert_eq!(scan_window(len, len), len - SCAN_LIMIT..len);
        let mid = scan_window(len, len / 2);
        assert_eq!(mid.len(), SCAN_LIMIT);
        assert!(mid.contains(&(len / 2)));
    }

    #[test]
    fn the_options_name_a_level_and_refuse_what_they_do_not_know() {
        let off: CompletionOptions = serde_json::from_str(r#"{"level":"off"}"#).unwrap();
        assert!(!off.offers() && !off.asks_host());
        let words: CompletionOptions =
            serde_json::from_str(r#"{"level":"words","labels":{"keyword":"keyword","word":"word"}}"#).unwrap();
        assert!(words.offers() && !words.asks_host());
        assert_eq!(words.label(Origin::Keyword), Some("keyword"));
        assert_eq!(words.label(Origin::OtherSide), None);
        let host: CompletionOptions = serde_json::from_str(r#"{"level":"words","host":true}"#).unwrap();
        assert!(host.asks_host());
        // Off never asks the host, whatever the flag says.
        let off_host: CompletionOptions = serde_json::from_str(r#"{"level":"off","host":true}"#).unwrap();
        assert!(!off_host.asks_host());
        assert!(serde_json::from_str::<CompletionOptions>(r#"{"level":"precise"}"#).is_err());
        assert!(serde_json::from_str::<CompletionOptions>(r#"{"level":"words","extra":1}"#).is_err());
        assert_eq!(CompletionOptions::default().level, CompletionLevel::Off);
    }

    #[test]
    fn a_name_is_asked_for_by_the_word_and_in_css_with_its_dash_dot_or_hash() {
        assert_eq!(host_name_prefix("let x = repoS", "typescript"), Some("repoS"));
        // Outside CSS a dot or a dash ends the word: after `repo.` the host is asked for the word after it.
        assert_eq!(host_name_prefix("repo.sav", "typescript"), Some("sav"));
        assert_eq!(host_name_prefix("a-b", "typescript"), Some("b"));
        assert_eq!(host_name_prefix("repo.", "typescript"), None);
        assert_eq!(host_name_prefix("", "rust"), None);
        // CSS: the index keeps `.card-title`, `#top`.
        assert_eq!(host_name_prefix("  .card-ti", "css"), Some(".card-ti"));
        assert_eq!(host_name_prefix("a#to", "css"), Some("#to"));
        assert_eq!(host_name_prefix("color: re", "css"), Some("re"));
        // Only one leading dot.
        assert_eq!(host_name_prefix("..card", "css"), Some(".card"));
        // Longer than the companion takes: not asked.
        let long = "a".repeat(MAX_HOST_PREFIX + 1);
        assert_eq!(host_name_prefix(&long, "rust"), None);
        assert_eq!(
            host_name_prefix(&long[1..], "rust").map(str::len),
            Some(MAX_HOST_PREFIX)
        );
    }

    #[test]
    fn a_path_is_a_string_that_starts_with_a_dot_slash_or_follows_an_import() {
        let ts = |line| path_in_string(line, "typescript");
        assert_eq!(ts("const a = './"), Some("./"));
        assert_eq!(ts("x(\"../src/ap"), Some("../src/ap"));
        assert_eq!(ts("import { a } from '"), Some(""));
        assert_eq!(ts("import { a } from 'rea"), Some("rea"));
        assert_eq!(ts("import './sty"), Some("./sty"));
        assert_eq!(ts("export * from \"/src/"), Some("/src/"));
        assert_eq!(ts("const m = require('lo"), Some("lo"));
        assert_eq!(ts("await import(`./pa"), Some("./pa"));
        assert_eq!(path_in_string("@import 'base", "css"), Some("base"));
        // A string that is no path, a closed string, no string at all.
        assert_eq!(ts("const a = 'hello"), None);
        assert_eq!(ts("const a = './x' + "), None);
        assert_eq!(ts("const a = ./x"), None);
        assert_eq!(ts("const platform = 'darwin"), None);
        // `from` must be a word of its own.
        assert_eq!(ts("x.from('a"), None);
        // An escaped quote does not close the string; a backslash typed in the path is not asked about.
        assert_eq!(ts("s = 'it\\'s ./"), None);
        assert_eq!(ts("s = './a\\b"), None);
        assert_eq!(ts("s = `./${dir"), None);
        // In Rust `'` is a character (or a lifetime): only `"` opens a string.
        assert_eq!(
            path_in_string("fn f<'a>(s: &'a str) { open(\"./da", "rust"),
            Some("./da")
        );
        assert_eq!(path_in_string("let c = '.", "rust"), None);
        let long = format!("'./{}", "a".repeat(MAX_PATH_PREFIX));
        assert_eq!(ts(&long), None);
    }
}
