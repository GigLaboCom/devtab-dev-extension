//! Blame (D71): who last changed each line of a file, as the host found it out — the commits in the host's words and,
//! for each line of the text it asked about, the commit it belongs to. The view draws it in a column beside a file
//! alone; this module is the data and the one rule the column needs: which commit a row of the text *as it is now*
//! belongs to, once the person has edited it after the host asked (a line typed since belongs to none). Plain data, so
//! it is testable without a window.

use serde::Deserialize;

use crate::hunks::LineHunk;

/// One commit of a blame, in the host's words: the view shows them and hands the id back, never reads them.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct BlameCommit {
    /// What the host gets back when the person chooses the commit (its sha).
    pub id: String,
    /// The column's text for its lines (an author and a time).
    pub label: String,
    /// The card shown while the pointer is over its lines; one line per `\n`.
    pub tip: String,
    /// How old it is among the blame's commits: 0 the newest, 1 the oldest (the strength of its mark).
    pub age: f32,
}

/// A blame as the host sends it: the text it was found for, the commits, and one entry a line of that text.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Blame {
    /// The text the host asked about; the rows of what the editor holds now are carried back to its lines.
    pub text: String,
    pub commits: Vec<BlameCommit>,
    /// One a line of `text`: the index of its commit in `commits`, or null — not committed yet.
    pub lines: Vec<Option<u32>>,
}

impl Blame {
    /// The commit of a line of `text`; `None` past its lines, for a line not committed, or an index out of range.
    pub fn commit_of_line(&self, line: usize) -> Option<u32> {
        let index = (*self.lines.get(line)?)?;
        ((index as usize) < self.commits.len()).then_some(index)
    }

    /// The commit of a row of the text as it is now, given the hunks from `text` to it (empty: unchanged). A row the
    /// hunks changed or added belongs to no commit.
    pub fn commit_of_row(&self, hunks: &[LineHunk], row: usize) -> Option<u32> {
        self.commit_of_line(line_before(hunks, row)?)
    }
}

/// The line of the old text a row of the new one is unchanged from: `None` inside a hunk's new lines.
pub fn line_before(hunks: &[LineHunk], row: usize) -> Option<usize> {
    let mut shift: isize = 0;
    for hunk in hunks {
        let start = hunk.start as usize;
        if row < start {
            break;
        }
        if row < start + hunk.lines as usize {
            return None;
        }
        shift += hunk.old_lines as isize - hunk.lines as isize;
    }
    usize::try_from(row as isize + shift).ok()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::hunks::HunkKind;

    fn hunk(start: u32, lines: u32, old_start: u32, old_lines: u32) -> LineHunk {
        LineHunk {
            kind: HunkKind::of(old_lines, lines),
            start,
            lines,
            old_start,
            old_lines,
            old_text: String::new(),
        }
    }

    fn blame(lines: &[Option<u32>]) -> Blame {
        Blame {
            text: String::new(),
            commits: vec![BlameCommit::default(), BlameCommit::default()],
            lines: lines.to_vec(),
        }
    }

    #[test]
    fn without_edits_a_row_is_its_line() {
        let b = blame(&[Some(0), Some(1), None]);
        assert_eq!(
            (0..4).map(|row| b.commit_of_row(&[], row)).collect::<Vec<_>>(),
            [Some(0), Some(1), None, None]
        );
    }

    #[test]
    fn rows_typed_since_belong_to_no_commit_and_the_rest_move_with_the_edit() {
        let b = blame(&[Some(0), Some(1), Some(1), Some(0)]);
        // Two lines typed after line 0; line 2 of the old text deleted.
        let hunks = [hunk(1, 2, 1, 0), hunk(4, 0, 2, 1)];
        assert_eq!(
            (0..5).map(|row| b.commit_of_row(&hunks, row)).collect::<Vec<_>>(),
            [Some(0), None, None, Some(1), Some(0)]
        );
    }

    #[test]
    fn a_changed_line_belongs_to_no_commit() {
        let b = blame(&[Some(0), Some(1), Some(0)]);
        let hunks = [hunk(1, 1, 1, 1)];
        assert_eq!(b.commit_of_row(&hunks, 1), None);
        assert_eq!(b.commit_of_row(&hunks, 2), Some(0));
    }

    #[test]
    fn an_index_out_of_range_is_nobody_s() {
        let b = blame(&[Some(7)]);
        assert_eq!(b.commit_of_line(0), None);
    }

    #[test]
    fn the_host_s_json_is_read_with_defaults() {
        let b: Blame = serde_json::from_str(
            r#"{"text":"a\nb","commits":[{"id":"abc","label":"you · now","tip":"x\ny","age":0.5}],"lines":[0,null]}"#,
        )
        .unwrap();
        assert_eq!(b.commits[0].label, "you · now");
        assert_eq!(b.lines, [Some(0), None]);
    }
}
