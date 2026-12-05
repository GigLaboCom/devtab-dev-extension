//! Ready-made layouts (seam `LayoutPresets`): another tree of splits over the same panes of a tab — no session ends,
//! no core is touched. The default is tmux's set and names (`select-layout`, `next-layout`), the most widespread
//! vocabulary: the main pane (the first of `panes`) left or on top at `LAYOUT_MAIN_RATIO`, even columns, even rows, a
//! grid. The page holds the edition's line (step 12); the module applies whatever it is asked.

use super::tree::Node;

/// The main pane's share in `main-vertical` and `main-horizontal` (as a split's halves).
pub const LAYOUT_MAIN_RATIO: f32 = 0.5;

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Preset {
    MainVertical,
    MainHorizontal,
    EvenHorizontal,
    EvenVertical,
    Tiled,
}

/// What `next` goes through, in order.
pub const CYCLE: [Preset; 5] = [
    Preset::MainVertical,
    Preset::MainHorizontal,
    Preset::EvenHorizontal,
    Preset::EvenVertical,
    Preset::Tiled,
];

impl Preset {
    pub fn named(name: &str) -> Option<Preset> {
        CYCLE.into_iter().find(|preset| preset.name() == name)
    }

    pub fn name(self) -> &'static str {
        match self {
            Preset::MainVertical => "main-vertical",
            Preset::MainHorizontal => "main-horizontal",
            Preset::EvenHorizontal => "even-horizontal",
            Preset::EvenVertical => "even-vertical",
            Preset::Tiled => "tiled",
        }
    }
}

/// Seam `LayoutPresets`: the layouts `next` cycles through and the tree of each.
pub trait LayoutPresets {
    fn cycle(&self) -> &[Preset];
    /// A tree over exactly `panes` (each once, at least one), the first being the main one where the layout has one.
    fn tree(&self, panes: &[u32], preset: Preset) -> Node;
}

/// The default: tmux's five.
#[derive(Clone, Copy, Debug, Default)]
pub struct TmuxPresets;

impl LayoutPresets for TmuxPresets {
    fn cycle(&self) -> &[Preset] {
        &CYCLE
    }

    fn tree(&self, panes: &[u32], preset: Preset) -> Node {
        preset_tree(panes, preset)
    }
}

/// Even parts one after another: shares 1/n, 1/(n−1), … of what is left.
fn chain(mut nodes: Vec<Node>, right: bool) -> Node {
    if nodes.len() <= 1 {
        return nodes.pop().unwrap_or(Node::Leaf(0));
    }
    let count = nodes.len();
    let head = nodes.remove(0);
    Node::Split {
        right,
        ratio: 1.0 / count as f32,
        first: Box::new(head),
        second: Box::new(chain(nodes, right)),
    }
}

fn leaves(panes: &[u32]) -> Vec<Node> {
    panes.iter().map(|&pane| Node::Leaf(pane)).collect()
}

/// A split tree over exactly these panes (each once), the first of them being the main one where the preset has one.
pub fn preset_tree(panes: &[u32], preset: Preset) -> Node {
    let Some((&main, rest)) = panes.split_first() else {
        return Node::Leaf(0);
    };
    if rest.is_empty() {
        return Node::Leaf(main);
    }
    let main_and = |right: bool| Node::Split {
        right,
        ratio: LAYOUT_MAIN_RATIO,
        first: Box::new(Node::Leaf(main)),
        second: Box::new(chain(leaves(rest), !right)),
    };
    match preset {
        Preset::MainVertical => main_and(true),
        Preset::MainHorizontal => main_and(false),
        Preset::EvenHorizontal => chain(leaves(panes), true),
        Preset::EvenVertical => chain(leaves(panes), false),
        Preset::Tiled => {
            let count = panes.len();
            let columns = (count as f64).sqrt().ceil() as usize;
            let rows = panes.chunks(columns).map(|row| chain(leaves(row), true)).collect();
            chain(rows, false)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn names_round_trip() {
        for preset in CYCLE {
            assert_eq!(Preset::named(preset.name()), Some(preset));
        }
        assert_eq!(Preset::named("next"), None);
    }

    #[test]
    fn tiled_rows_and_columns() {
        // c = ceil(√n) columns, r = ceil(n / c) rows; the last row shorter.
        for (count, shape) in [
            (2, vec![2]),
            (3, vec![2, 1]),
            (4, vec![2, 2]),
            (7, vec![3, 3, 1]),
            (10, vec![4, 4, 2]),
            (20, vec![5, 5, 5, 5]),
        ] {
            let panes: Vec<u32> = (1..=count).collect();
            let mut rows = Vec::new();
            let mut node = preset_tree(&panes, Preset::Tiled);
            loop {
                match node {
                    Node::Split {
                        right: false,
                        first,
                        second,
                        ..
                    } => {
                        rows.push(first.leaves().len());
                        node = *second;
                    }
                    last => {
                        rows.push(last.leaves().len());
                        break;
                    }
                }
            }
            assert_eq!(rows, shape, "{count}");
        }
    }
}
