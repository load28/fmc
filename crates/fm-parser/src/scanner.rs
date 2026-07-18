//! Heuristic player-record scanner over decompressed save blocks.
//!
//! The FM2026 save layout is not publicly documented, so instead of a fixed
//! struct layout this module scans for the statistical fingerprints player
//! records leave in memory:
//!
//! * attribute blocks — long runs of bytes confined to the 1..=20 range
//!   (in-game scale) or 1..=100 (internal scale used by the match engine)
//! * name strings — UTF-8 / UTF-16LE runs of letters near those blocks
//!
//! Everything tunable lives in [`ScanProfile`] (JSON-overridable from JS), so
//! once the real FM2026 offsets are pinned down with a hex dump of an actual
//! save, only the profile needs updating — not the pipeline.

use crate::model::*;
use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize, Clone)]
#[serde(default)]
pub struct ScanProfile {
    /// Minimum consecutive in-range bytes to call something an attribute block.
    pub min_run: usize,
    /// Maximum run length considered (guards against huge uniform buffers).
    pub max_run: usize,
    /// Attribute value range, inclusive. (1,20) = display scale, (1,100) = internal.
    pub value_min: u8,
    pub value_max: u8,
    /// How many bytes around a block to search for a name string.
    pub name_window: usize,
    /// Minimum letters for a string to count as a name.
    pub min_name_len: usize,
    /// Cap on extracted players (0 = unlimited).
    pub max_players: usize,
}

impl Default for ScanProfile {
    fn default() -> Self {
        Self {
            min_run: 36,
            max_run: 96,
            value_min: 1,
            value_max: 20,
            name_window: 512,
            min_name_len: 5,
            max_players: 50_000,
        }
    }
}

pub struct ScanOutcome {
    pub players: Vec<Player>,
    pub candidate_records: usize,
    pub strings_found: usize,
}

pub fn scan_block(data: &[u8], profile: &ScanProfile, next_id: &mut u32) -> ScanOutcome {
    let mut players = Vec::new();
    let mut candidates = 0usize;
    let mut strings_found = 0usize;

    let mut i = 0usize;
    while i < data.len() {
        let run = run_len(&data[i..], profile);
        if run >= profile.min_run {
            candidates += 1;
            let block = &data[i..i + run.min(profile.max_run)];
            let name = find_name_near(data, i, i + run, profile);
            if let Some(name) = name {
                strings_found += 1;
                if profile.max_players == 0 || players.len() < profile.max_players {
                    players.push(build_player(*next_id, name, block, profile));
                    *next_id += 1;
                }
            }
            i += run;
        } else {
            i += 1;
        }
    }

    ScanOutcome { players, candidate_records: candidates, strings_found }
}

fn run_len(data: &[u8], p: &ScanProfile) -> usize {
    let mut n = 0usize;
    for &b in data {
        if b >= p.value_min && b <= p.value_max {
            n += 1;
            if n >= p.max_run {
                break;
            }
        } else {
            break;
        }
    }
    n
}

/// Search a window before/after the attribute block for a plausible person name
/// in UTF-8 or UTF-16LE.
fn find_name_near(data: &[u8], start: usize, end: usize, p: &ScanProfile) -> Option<String> {
    let lo = start.saturating_sub(p.name_window);
    let hi = (end + p.name_window).min(data.len());
    let before = extract_best_string(&data[lo..start], p);
    if before.is_some() {
        return before;
    }
    extract_best_string(&data[end.min(data.len())..hi], p)
}

fn extract_best_string(window: &[u8], p: &ScanProfile) -> Option<String> {
    let mut best: Option<String> = None;
    let mut consider = |s: String| {
        if looks_like_name(&s, p.min_name_len)
            && best.as_ref().map_or(true, |b| s.len() > b.len())
        {
            best = Some(s);
        }
    };

    // UTF-8 letter runs
    let mut cur = String::new();
    for &b in window {
        let c = b as char;
        if b.is_ascii_alphabetic() || c == ' ' || c == '\'' || c == '-' || c == '.' {
            cur.push(c);
        } else if !cur.is_empty() {
            consider(std::mem::take(&mut cur));
        }
    }
    if !cur.is_empty() {
        consider(cur);
    }

    // UTF-16LE letter runs (ASCII plane)
    let mut cur16 = String::new();
    let mut k = 0;
    while k + 1 < window.len() {
        let lo = window[k];
        let hi = window[k + 1];
        let c = lo as char;
        if hi == 0 && (lo.is_ascii_alphabetic() || c == ' ' || c == '\'' || c == '-') {
            cur16.push(c);
            k += 2;
        } else {
            if !cur16.is_empty() {
                consider(std::mem::take(&mut cur16));
            }
            k += 1;
        }
    }
    if !cur16.is_empty() {
        consider(cur16);
    }

    best
}

fn looks_like_name(s: &str, min_len: usize) -> bool {
    let t = s.trim();
    if t.len() < min_len || t.len() > 48 {
        return false;
    }
    let words: Vec<&str> = t.split_whitespace().collect();
    if words.is_empty() || words.len() > 5 {
        return false;
    }
    // Every word starts uppercase-ish and contains a vowel somewhere.
    let has_vowel = t.chars().any(|c| "aeiouyAEIOUY".contains(c));
    let capitalized = words
        .iter()
        .filter(|w| w.chars().next().is_some_and(|c| c.is_ascii_uppercase()))
        .count();
    has_vowel && capitalized >= words.len().div_ceil(2)
}

/// Map a raw attribute run onto the player model. With an uncalibrated
/// profile this is best-effort: the first 36 in-range bytes fill
/// technical/mental/physical in order; hidden attributes and CA/PA are derived
/// so the UI stays meaningful until real offsets are known.
fn build_player(id: u32, name: String, block: &[u8], p: &ScanProfile) -> Player {
    let scale = |v: u8| -> u8 {
        if p.value_max > 20 {
            // internal 1..=100 -> display 1..=20
            ((v as u16 * 20 + (p.value_max as u16 / 2)) / p.value_max as u16).clamp(1, 20) as u8
        } else {
            v.clamp(1, 20)
        }
    };
    let vals: Vec<u8> = block.iter().map(|&v| scale(v)).collect();
    let get = |i: usize| vals.get(i).copied().unwrap_or(10);

    let technical: Vec<u8> = (0..TECHNICAL_COUNT).map(get).collect();
    let mental: Vec<u8> = (TECHNICAL_COUNT..TECHNICAL_COUNT + MENTAL_COUNT).map(get).collect();
    let physical: Vec<u8> = (TECHNICAL_COUNT + MENTAL_COUNT
        ..TECHNICAL_COUNT + MENTAL_COUNT + PHYSICAL_COUNT)
        .map(get)
        .collect();

    let avg: u16 = vals.iter().map(|&v| v as u16).sum::<u16>() / vals.len().max(1) as u16;
    let ca = (avg as u32 * 10).clamp(1, 200) as u8;

    Player {
        id,
        name,
        club: String::from("(unknown)"),
        nation: String::from("(unknown)"),
        positions: vec!["?".into()],
        age: 0,
        dob: String::new(),
        ca,
        pa: ca,
        technical,
        mental,
        physical,
        goalkeeping: None,
        hidden: HiddenAttributes {
            consistency: get(36),
            important_matches: get(37),
            injury_proneness: get(38),
            versatility: get(39),
            dirtiness: get(40),
            adaptability: get(41),
            ambition: get(42),
            controversy: get(43),
            loyalty: get(44),
            pressure: get(45),
            professionalism: get(46),
            sportsmanship: get(47),
            temperament: get(48),
        },
        foot_left: get(49),
        foot_right: get(50),
        height_cm: 0,
        weight_kg: 0,
        value: 0,
        personality: String::from("-"),
    }
}
