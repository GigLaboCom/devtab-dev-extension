//! What `stats()` reports of the frames: how many were painted, what the module's paint took (the mean and the worst)
//! and the work of the last frame in counts — runs, lines shaped, background rectangles, characters drawn by code,
//! colours raised for contrast, panes painted. Counts, for the page and the checks; nothing decides on them.

/// The work of one frame, counted, and the grid it painted.
#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct FrameWork {
    pub columns: u16,
    pub lines: u16,
    /// A cell's width and a line's height, CSS pixels.
    pub cell: f32,
    pub line: f32,
    pub runs: u64,
    pub shaped: u64,
    pub rects: u64,
    pub glyphs: u64,
    pub raises: u64,
    /// Panes painted (the shown tab's).
    pub panes: u64,
}

#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct FrameStats {
    pub frames: u64,
    paint_ms_total: f64,
    pub paint_ms_worst: f64,
    pub last: FrameWork,
}

impl FrameStats {
    pub fn record(&mut self, paint_ms: f64, work: FrameWork) {
        self.frames += 1;
        self.paint_ms_total += paint_ms;
        self.paint_ms_worst = self.paint_ms_worst.max(paint_ms);
        self.last = work;
    }

    pub fn paint_ms_mean(&self) -> f64 {
        if self.frames == 0 {
            0.0
        } else {
            self.paint_ms_total / self.frames as f64
        }
    }

    /// `stats()`'s fields of the frames (`core` and the memory are the module's).
    pub fn json(&self) -> serde_json::Value {
        let work = &self.last;
        serde_json::json!({
            "frames": self.frames,
            "paintMsMean": self.paint_ms_mean(),
            "paintMsWorst": self.paint_ms_worst,
            "grid": { "columns": work.columns, "lines": work.lines, "cell": work.cell, "line": work.line },
            "lastFrame": {
                "runs": work.runs,
                "shaped": work.shaped,
                "rects": work.rects,
                "glyphs": work.glyphs,
                "raises": work.raises,
                "panes": work.panes,
            },
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn mean_and_worst_of_the_frames() {
        let mut stats = FrameStats::default();
        assert_eq!(
            (stats.frames, stats.paint_ms_mean(), stats.paint_ms_worst),
            (0, 0.0, 0.0)
        );
        for ms in [1.0, 4.0, 1.0] {
            stats.record(ms, FrameWork::default());
        }
        assert_eq!(
            (stats.frames, stats.paint_ms_mean(), stats.paint_ms_worst),
            (3, 2.0, 4.0)
        );
    }

    #[test]
    fn the_last_frames_work_is_reported() {
        let mut stats = FrameStats::default();
        let work = FrameWork {
            columns: 120,
            lines: 40,
            cell: 8.0,
            line: 16.0,
            runs: 7,
            shaped: 5,
            rects: 3,
            glyphs: 2,
            raises: 1,
            panes: 3,
        };
        stats.record(2.0, work);
        let json = stats.json();
        assert_eq!(json["grid"]["columns"], 120);
        assert_eq!(json["grid"]["line"], 16.0);
        assert_eq!(json["lastFrame"]["raises"], 1);
        assert_eq!(json["lastFrame"]["panes"], 3);
        assert_eq!(json["frames"], 1);
    }
}
