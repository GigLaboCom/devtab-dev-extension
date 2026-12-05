//! Contrast: WCAG 2.x ratios, OKLCH with gamut mapping by chroma, and `raise` — the deterministic walk of a colour's
//! OKLCH lightness away from a background until a ratio is reached. The palette generator
//! (`packages/dna/scripts/colour.mjs`) has the same arithmetic; `packages/dna/tests/raise-vectors.json` holds its
//! answers and both sides are checked against them.
//!
//! The seam is `ContrastPolicy` (how an unreadable colour is raised); the default is `WcagOklch`. `RaiseCache` keeps
//! raised colours across frames: a screen has tens of (text, background, threshold) triples.

use std::collections::HashMap;
use std::sync::OnceLock;

use terminal_core::Rgb;

/// The step of the lightness walk, OKLCH.
pub const LIGHTNESS_STEP: f64 = 0.005;
/// Raised colours a cache keeps before it starts again.
pub const RAISE_CACHE_LIMIT: usize = 8_192;

fn linear_table() -> &'static [f64; 256] {
    static TABLE: OnceLock<[f64; 256]> = OnceLock::new();
    TABLE.get_or_init(|| {
        std::array::from_fn(|index| {
            let v = index as f64 / 255.0;
            if v <= 0.04045 {
                v / 12.92
            } else {
                ((v + 0.055) / 1.055).powf(2.4)
            }
        })
    })
}

fn to_gamma(v: f64) -> f64 {
    if v <= 0.003_130_8 {
        12.92 * v
    } else {
        1.055 * v.powf(1.0 / 2.4) - 0.055
    }
}

/// WCAG 2.x relative luminance.
pub fn luminance((r, g, b): Rgb) -> f64 {
    let t = linear_table();
    0.2126 * t[r as usize] + 0.7152 * t[g as usize] + 0.0722 * t[b as usize]
}

/// WCAG 2.x contrast ratio, 1..21.
pub fn contrast(a: Rgb, b: Rgb) -> f64 {
    let (la, lb) = (luminance(a), luminance(b));
    (la.max(lb) + 0.05) / (la.min(lb) + 0.05)
}

/// `from` moved `by` (0..1) toward `to`, per channel in sRGB (computed on 0..1 channels, as the generator does, so
/// that both round alike).
pub fn mix(from: Rgb, to: Rgb, by: f64) -> Rgb {
    let channel = |a: u8, b: u8| {
        let (a, b) = (a as f64 / 255.0, b as f64 / 255.0);
        byte(a + (b - a) * by)
    };
    (channel(from.0, to.0), channel(from.1, to.1), channel(from.2, to.2))
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Oklch {
    pub l: f64,
    pub c: f64,
    /// Degrees, 0..360.
    pub h: f64,
}

pub fn oklch((r, g, b): Rgb) -> Oklch {
    let t = linear_table();
    let (r, g, b) = (t[r as usize], t[g as usize], t[b as usize]);
    let l = (0.412_221_470_8 * r + 0.536_332_536_3 * g + 0.051_445_992_9 * b).cbrt();
    let m = (0.211_903_498_2 * r + 0.680_699_545_1 * g + 0.107_396_956_6 * b).cbrt();
    let s = (0.088_302_461_9 * r + 0.281_718_837_6 * g + 0.629_978_700_5 * b).cbrt();
    let big_l = 0.210_454_255_3 * l + 0.793_617_785 * m - 0.004_072_046_8 * s;
    let big_a = 1.977_998_495_1 * l - 2.428_592_205 * m + 0.450_593_709_9 * s;
    let big_b = 0.025_904_037_1 * l + 0.782_771_766_2 * m - 0.808_675_766 * s;
    let mut h = big_b.atan2(big_a).to_degrees();
    if h < 0.0 {
        h += 360.0;
    }
    Oklch {
        l: big_l,
        c: big_a.hypot(big_b),
        h,
    }
}

fn oklch_to_rgb(o: Oklch) -> (f64, f64, f64) {
    let (a, b) = (o.c * o.h.to_radians().cos(), o.c * o.h.to_radians().sin());
    let l = (o.l + 0.396_337_777_4 * a + 0.215_803_757_3 * b).powi(3);
    let m = (o.l - 0.105_561_345_8 * a - 0.063_854_172_8 * b).powi(3);
    let s = (o.l - 0.089_484_177_5 * a - 1.291_485_548 * b).powi(3);
    (
        to_gamma(4.076_741_662_1 * l - 3.307_711_591_3 * m + 0.230_969_929_2 * s),
        to_gamma(-1.268_438_004_6 * l + 2.609_757_401_1 * m - 0.341_319_396_5 * s),
        to_gamma(-0.004_196_086_3 * l - 0.703_418_614_7 * m + 1.707_614_701 * s),
    )
}

fn in_gamut((r, g, b): (f64, f64, f64)) -> bool {
    [r, g, b]
        .iter()
        .all(|v| v.is_finite() && *v >= -1e-6 && *v <= 1.0 + 1e-6)
}

fn byte(v: f64) -> u8 {
    (v.clamp(0.0, 1.0) * 255.0).round() as u8
}

/// OKLCH → sRGB; out of sRGB the chroma is reduced (binary search) at the same lightness and hue.
pub fn from_oklch(o: Oklch) -> Rgb {
    let l = o.l.clamp(0.0, 1.0);
    let mut rgb = oklch_to_rgb(Oklch { l, ..o });
    if !in_gamut(rgb) {
        let (mut lo, mut hi) = (0.0, o.c);
        for _ in 0..30 {
            let mid = (lo + hi) / 2.0;
            if in_gamut(oklch_to_rgb(Oklch { l, c: mid, h: o.h })) {
                lo = mid;
            } else {
                hi = mid;
            }
        }
        rgb = oklch_to_rgb(Oklch { l, c: lo, h: o.h });
    }
    (byte(rgb.0), byte(rgb.1), byte(rgb.2))
}

/// The colour with its OKLCH lightness moved away from `bg` in `LIGHTNESS_STEP` steps (searched 8 steps at a time,
/// then refined one by one: the same answer, probe 9), hue and chroma kept (chroma reduced by binary search at the same
/// lightness and hue when outside sRGB), until the WCAG ratio reaches `min`; the other way if black or white is reached
/// first; the better of the two. Deterministic: the generator's `raise`, step for step.
pub fn raise(fg: Rgb, bg: Rgb, min: f64) -> Rgb {
    let start = contrast(fg, bg);
    if start >= min {
        return fg;
    }
    let base = oklch(fg);
    let bg_l = oklch(bg).l;
    let first = if base.l > bg_l || (base.l == bg_l && bg_l < 0.5) {
        1.0
    } else {
        -1.0
    };
    let (mut best, mut best_ratio) = (fg, start);
    let steps_max = (1.0 / LIGHTNESS_STEP).ceil() as i32;
    let at = |direction: f64, steps: i32| {
        let l = base.l + direction * steps as f64 * LIGHTNESS_STEP;
        (0.0..=1.0).contains(&l).then(|| from_oklch(Oklch { l, ..base }))
    };
    for direction in [first, -first] {
        // Strides of COARSE steps find the first stride that passes, the steps inside it the first step that passes:
        // the step the walk below would stop at, as the ratio grows along the walk. A direction that never passes is
        // walked step by step for its best value.
        const COARSE: i32 = 8;
        let mut stride = COARSE;
        let mut passed = None;
        while stride <= steps_max + COARSE {
            match at(direction, stride.min(steps_max)) {
                Some(value) if contrast(value, bg) >= min => {
                    passed = Some(stride.min(steps_max));
                    break;
                }
                Some(_) => stride += COARSE,
                None => break,
            }
        }
        if let Some(end) = passed {
            for steps in (end - COARSE + 1).max(1)..=end {
                if let Some(value) = at(direction, steps)
                    && contrast(value, bg) >= min
                {
                    return value;
                }
            }
        }
        for steps in 1..=steps_max {
            let Some(value) = at(direction, steps) else {
                break;
            };
            let ratio = contrast(value, bg);
            if ratio >= min {
                return value;
            }
            if ratio > best_ratio {
                best = value;
                best_ratio = ratio;
            }
        }
    }
    best
}

/// How an unreadable colour is made readable against its background.
pub trait ContrastPolicy {
    fn ratio(&self, a: Rgb, b: Rgb) -> f64;
    /// `fg` itself when it reaches `min` against `bg`, else a colour that does (or comes closest).
    fn raise(&self, fg: Rgb, bg: Rgb, min: f64) -> Rgb;
}

/// The default: WCAG 2.x ratios, OKLCH lightness moved with the hue kept (`raise`).
#[derive(Clone, Copy, Debug, Default)]
pub struct WcagOklch;

impl ContrastPolicy for WcagOklch {
    fn ratio(&self, a: Rgb, b: Rgb) -> f64 {
        contrast(a, b)
    }

    fn raise(&self, fg: Rgb, bg: Rgb, min: f64) -> Rgb {
        raise(fg, bg, min)
    }
}

fn pack((r, g, b): Rgb) -> u32 {
    (r as u32) << 16 | (g as u32) << 8 | b as u32
}

fn unpack(value: u32) -> Rgb {
    ((value >> 16) as u8, (value >> 8) as u8, value as u8)
}

/// Raised colours by (text, background, threshold), kept between frames; cleared when the palette changes and when it
/// grows past `RAISE_CACHE_LIMIT`.
#[derive(Default)]
pub struct RaiseCache<P: ContrastPolicy = WcagOklch> {
    policy: P,
    map: HashMap<(u32, u32, u16), u32>,
    /// Calls of the policy's `raise` since `take_raises`: what a frame cost beyond the table look-ups.
    raises: u64,
}

impl<P: ContrastPolicy> RaiseCache<P> {
    pub fn new(policy: P) -> Self {
        RaiseCache {
            policy,
            map: HashMap::new(),
            raises: 0,
        }
    }

    /// `fg` unchanged when it already reaches `min` against `bg`, else the raised colour.
    pub fn at_least(&mut self, fg: Rgb, bg: Rgb, min: f64) -> Rgb {
        if self.policy.ratio(fg, bg) >= min {
            return fg;
        }
        let key = (pack(fg), pack(bg), (min * 100.0).round() as u16);
        if let Some(&value) = self.map.get(&key) {
            return unpack(value);
        }
        if self.map.len() >= RAISE_CACHE_LIMIT {
            self.map.clear();
        }
        self.raises += 1;
        let value = self.policy.raise(fg, bg, min);
        self.map.insert(key, pack(value));
        value
    }

    pub fn ratio(&self, a: Rgb, b: Rgb) -> f64 {
        self.policy.ratio(a, b)
    }

    pub fn clear(&mut self) {
        self.map.clear();
    }

    pub fn len(&self) -> usize {
        self.map.len()
    }

    pub fn is_empty(&self) -> bool {
        self.map.is_empty()
    }

    /// The raises since the last call.
    pub fn take_raises(&mut self) -> u64 {
        std::mem::take(&mut self.raises)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn hex(text: &str) -> Rgb {
        let value = u32::from_str_radix(text.trim_start_matches('#'), 16).unwrap();
        unpack(value)
    }

    fn format((r, g, b): Rgb) -> String {
        format!("#{r:02x}{g:02x}{b:02x}")
    }

    /// The generator's answers (`packages/dna/scripts/colour.mjs` `raise`), written by
    /// `node packages/dna/scripts/terminal-palettes.mjs --vectors`; the generator's own test checks the same file.
    const VECTORS: &str = include_str!("../../../packages/dna/tests/raise-vectors.json");

    #[test]
    fn raise_matches_generator() {
        let vectors: serde_json::Value = serde_json::from_str(VECTORS).unwrap();
        let pairs = vectors["pairs"].as_array().unwrap();
        assert_eq!(pairs.len(), 200);
        let mut raised = 0;
        let mut different = Vec::new();
        for pair in pairs {
            let (fg, bg) = (hex(pair["fg"].as_str().unwrap()), hex(pair["bg"].as_str().unwrap()));
            let min = pair["min"].as_f64().unwrap();
            let want = pair["raised"].as_str().unwrap();
            let got = format(raise(fg, bg, min));
            if got != want {
                different.push(format!(
                    "{} on {} to {min}: {got}, generator {want}",
                    format(fg),
                    format(bg)
                ));
            }
            if want != pair["fg"].as_str().unwrap() {
                raised += 1;
            }
        }
        assert_eq!(different, Vec::<String>::new());
        assert!(raised >= 100, "{raised} of the 200 pairs need a raise");
    }

    #[test]
    fn contrast_is_wcags() {
        assert!((contrast((0, 0, 0), (255, 255, 255)) - 21.0).abs() < 1e-9);
        assert!((contrast((0x77, 0x77, 0x77), (255, 255, 255)) - 4.478).abs() < 0.001);
        assert_eq!(contrast((10, 20, 30), (10, 20, 30)), 1.0);
    }

    #[test]
    fn raise_keeps_the_hue() {
        let (fg, bg) = (hex("#ca8a04"), hex("#ffffff"));
        let raised = raise(fg, bg, 3.0);
        assert!(contrast(raised, bg) >= 3.0);
        assert!((oklch(raised).h - oklch(fg).h).abs() < 2.0);
        assert_eq!(raise(raised, bg, 3.0), raised);
    }

    #[test]
    fn the_cache_raises_a_triple_once() {
        let mut cache: RaiseCache = RaiseCache::default();
        let (fg, bg) = (hex("#eeeeee"), hex("#ffffff"));
        let first = cache.at_least(fg, bg, 3.0);
        for _ in 0..100 {
            assert_eq!(cache.at_least(fg, bg, 3.0), first);
        }
        assert_eq!(cache.at_least(hex("#000000"), bg, 3.0), hex("#000000"));
        assert_eq!((cache.take_raises(), cache.len()), (1, 1));
        cache.clear();
        cache.at_least(fg, bg, 3.0);
        assert_eq!(cache.take_raises(), 1);
    }
}
