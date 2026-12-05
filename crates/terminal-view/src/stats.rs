//! What `stats()` reports of the frames: how many were painted and what the module's paint took (the mean and the
//! worst). Counts, for the page and the checks; nothing decides on them.

#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct FrameStats {
    pub frames: u64,
    paint_ms_total: f64,
    pub paint_ms_worst: f64,
}

impl FrameStats {
    pub fn record(&mut self, paint_ms: f64) {
        self.frames += 1;
        self.paint_ms_total += paint_ms;
        self.paint_ms_worst = self.paint_ms_worst.max(paint_ms);
    }

    pub fn paint_ms_mean(&self) -> f64 {
        if self.frames == 0 {
            0.0
        } else {
            self.paint_ms_total / self.frames as f64
        }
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
            stats.record(ms);
        }
        assert_eq!(
            (stats.frames, stats.paint_ms_mean(), stats.paint_ms_worst),
            (3, 2.0, 4.0)
        );
    }
}
