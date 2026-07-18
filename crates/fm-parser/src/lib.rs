//! WebAssembly entry points for the FM2026 save analyzer.

pub mod decompress;
pub mod demo;
pub mod model;
pub mod scanner;

use model::{ParseMeta, ParseResult};
use scanner::ScanProfile;
use wasm_bindgen::prelude::*;

fn to_js<T: serde::Serialize>(value: &T) -> Result<JsValue, JsValue> {
    serde_wasm_bindgen::to_value(value).map_err(|e| JsValue::from_str(&e.to_string()))
}

/// Parse an FM2026 save file. `profile_json` optionally overrides the scan
/// profile (see [`scanner::ScanProfile`]); pass an empty string for defaults.
#[wasm_bindgen]
pub fn parse_save(data: &[u8], profile_json: &str) -> Result<JsValue, JsValue> {
    let profile: ScanProfile = if profile_json.trim().is_empty() {
        ScanProfile::default()
    } else {
        serde_json::from_str(profile_json)
            .map_err(|e| JsValue::from_str(&format!("잘못된 프로파일 JSON: {e}")))?
    };

    let report = decompress::extract_blocks(data);
    let mut result = ParseResult::default();
    result.meta = ParseMeta {
        source: "scan".into(),
        file_size: data.len(),
        container: report.container,
        blocks_found: report.blocks.len(),
        ..Default::default()
    };

    let mut next_id = 0u32;
    for block in &report.blocks {
        result.meta.bytes_decompressed += block.data.len();
        let outcome = scanner::scan_block(&block.data, &profile, &mut next_id);
        result.meta.candidate_records += outcome.candidate_records;
        result.meta.strings_found += outcome.strings_found;
        result.players.extend(outcome.players);
        if profile.max_players != 0 && result.players.len() >= profile.max_players {
            result.meta.warnings.push(format!(
                "선수 수가 상한({})에 도달해 스캔을 중단했습니다.",
                profile.max_players
            ));
            break;
        }
    }

    if result.players.is_empty() {
        result.meta.warnings.push(
            "이 파일에서 선수 레코드를 식별하지 못했습니다. FM2026 세이브 포맷은 비공개라 \
             빌드별 보정이 필요할 수 있습니다. 진단 정보를 확인하고 스캔 프로파일(값 범위 \
             1..100 등)을 조정해 보세요. 데모 데이터로 UI를 미리 볼 수 있습니다."
                .into(),
        );
    }

    to_js(&result)
}

/// Container/compression diagnostics without full scanning — fast feedback on
/// what kind of file was loaded.
#[wasm_bindgen]
pub fn analyze_container(data: &[u8]) -> Result<JsValue, JsValue> {
    let report = decompress::extract_blocks(data);
    #[derive(serde::Serialize)]
    struct BlockInfo {
        offset: usize,
        compressed_len: usize,
        decompressed_len: usize,
        codec: &'static str,
    }
    #[derive(serde::Serialize)]
    struct Diag {
        container: String,
        file_size: usize,
        blocks: Vec<BlockInfo>,
    }
    let diag = Diag {
        container: report.container,
        file_size: data.len(),
        blocks: report
            .blocks
            .iter()
            .map(|b| BlockInfo {
                offset: b.offset,
                compressed_len: b.compressed_len,
                decompressed_len: b.data.len(),
                codec: b.codec,
            })
            .collect(),
    };
    to_js(&diag)
}

/// Deterministic demo dataset so the full UI works without a save file.
#[wasm_bindgen]
pub fn demo_data(count: u32, seed: u32) -> Result<JsValue, JsValue> {
    let players = demo::generate(count.clamp(1, 100_000), seed as u64);
    let result = ParseResult {
        meta: ParseMeta {
            source: "demo".into(),
            candidate_records: players.len(),
            ..Default::default()
        },
        players,
    };
    to_js(&result)
}

#[cfg(test)]
mod tests {
    use super::*;
    use flate2::{write::ZlibEncoder, Compression};
    use std::io::Write;

    #[test]
    fn demo_generates_requested_count() {
        let players = demo::generate(100, 42);
        assert_eq!(players.len(), 100);
        for p in &players {
            assert!(p.ca <= 200 && p.pa >= p.ca);
            assert_eq!(p.technical.len(), model::TECHNICAL_COUNT);
            assert_eq!(p.mental.len(), model::MENTAL_COUNT);
            assert_eq!(p.physical.len(), model::PHYSICAL_COUNT);
            assert!(p.technical.iter().all(|&v| (1..=20).contains(&v)));
            assert!(p.goalkeeping.is_none() || p.positions[0] == "GK");
        }
    }

    #[test]
    fn demo_is_deterministic() {
        let a = demo::generate(50, 7);
        let b = demo::generate(50, 7);
        assert_eq!(
            serde_json::to_string(&a).unwrap(),
            serde_json::to_string(&b).unwrap()
        );
    }

    #[test]
    fn scanner_finds_planted_record_in_zlib_block() {
        // Build a fake decompressed payload: name + attribute run.
        let mut payload = vec![0u8; 256];
        payload.extend_from_slice(b"\x00\x00Harry Kane\x00\x00");
        let attrs: Vec<u8> = (0..40).map(|i| (i % 19 + 1) as u8).collect();
        payload.extend_from_slice(&attrs);
        payload.extend_from_slice(&[0u8; 256]);

        // Compress it into a container with junk around it.
        let mut enc = ZlibEncoder::new(Vec::new(), Compression::default());
        enc.write_all(&payload).unwrap();
        let compressed = enc.finish().unwrap();
        let mut file = vec![0xAAu8; 64];
        file.extend_from_slice(&compressed);
        file.extend_from_slice(&[0xBBu8; 64]);

        let report = decompress::extract_blocks(&file);
        assert!(report.blocks.iter().any(|b| b.codec == "zlib"));

        let mut next_id = 0;
        let profile = ScanProfile::default();
        let mut found = false;
        for block in &report.blocks {
            let out = scanner::scan_block(&block.data, &profile, &mut next_id);
            if out.players.iter().any(|p| p.name == "Harry Kane") {
                found = true;
            }
        }
        assert!(found, "planted player record should be recovered");
    }
}
