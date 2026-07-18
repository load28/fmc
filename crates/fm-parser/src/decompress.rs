//! Container detection and block decompression for FM save files.
//!
//! FM saves are proprietary archives. Historically (FM19-FM24) they were a
//! sequence of zlib-deflated blocks behind a small header; FM2026 moved to the
//! Unity engine and community findings so far point at the same block-archive
//! idea with zlib or zstd payloads. Rather than hardcoding one layout, we scan
//! for every decompressible region and hand the inflated bytes to the record
//! scanner, which makes the pipeline resilient to minor format revisions.

use flate2::read::{GzDecoder, ZlibDecoder};
use std::io::Read;

pub struct Block {
    pub offset: usize,
    pub compressed_len: usize,
    pub data: Vec<u8>,
    pub codec: &'static str,
}

pub struct ContainerReport {
    pub container: String,
    pub blocks: Vec<Block>,
}

const MAX_BLOCK_OUT: u64 = 512 * 1024 * 1024; // safety valve per block
const MIN_BLOCK_OUT: usize = 64; // ignore tiny false-positive streams

pub fn extract_blocks(data: &[u8]) -> ContainerReport {
    let container = identify(data);
    let mut blocks = Vec::new();

    // Whole-file codecs first: if the file itself is one stream, use it.
    if let Some(b) = try_whole_file(data) {
        blocks.push(b);
        return ContainerReport { container, blocks };
    }

    // Otherwise scan for embedded compressed streams.
    scan_zlib(data, &mut blocks);
    if blocks.is_empty() {
        scan_zstd(data, &mut blocks);
    }
    if blocks.is_empty() {
        scan_gzip(data, &mut blocks);
    }

    // Uncompressed fallback: treat the raw file as one block so the scanner
    // still gets a chance (some tools re-save uncompressed).
    if blocks.is_empty() {
        blocks.push(Block {
            offset: 0,
            compressed_len: data.len(),
            data: data.to_vec(),
            codec: "store",
        });
    }

    ContainerReport { container, blocks }
}

fn identify(data: &[u8]) -> String {
    if data.len() < 8 {
        return "too-small".into();
    }
    let magic4 = &data[..4];
    if magic4 == b"fmf\0" || magic4 == b"fmfE" {
        return "fmf-archive".into();
    }
    if magic4 == [0x28, 0xB5, 0x2F, 0xFD] {
        return "zstd".into();
    }
    if data[0] == 0x1F && data[1] == 0x8B {
        return "gzip".into();
    }
    if data[0] == 0x78 && matches!(data[1], 0x01 | 0x5E | 0x9C | 0xDA) {
        return "zlib".into();
    }
    if magic4 == b"Unit" || magic4 == b"PK\x03\x04" {
        return "unity-bundle".into();
    }
    let ascii: String = data[..8]
        .iter()
        .map(|&b| if b.is_ascii_graphic() { b as char } else { '.' })
        .collect();
    format!("unknown({ascii})")
}

fn try_whole_file(data: &[u8]) -> Option<Block> {
    if data.len() >= 4 && data[..4] == [0x28, 0xB5, 0x2F, 0xFD] {
        if let Some(out) = zstd_decode(data) {
            return Some(Block { offset: 0, compressed_len: data.len(), data: out, codec: "zstd" });
        }
    }
    if data.len() >= 2 && data[0] == 0x1F && data[1] == 0x8B {
        if let Some(out) = gzip_decode(data) {
            return Some(Block { offset: 0, compressed_len: data.len(), data: out, codec: "gzip" });
        }
    }
    None
}

fn scan_zlib(data: &[u8], blocks: &mut Vec<Block>) {
    let mut i = 0usize;
    while i + 2 < data.len() {
        if data[i] == 0x78 && matches!(data[i + 1], 0x01 | 0x5E | 0x9C | 0xDA) {
            if let Some((out, consumed)) = zlib_decode(&data[i..]) {
                if out.len() >= MIN_BLOCK_OUT {
                    blocks.push(Block {
                        offset: i,
                        compressed_len: consumed,
                        data: out,
                        codec: "zlib",
                    });
                    i += consumed.max(1);
                    continue;
                }
            }
        }
        i += 1;
    }
}

fn scan_gzip(data: &[u8], blocks: &mut Vec<Block>) {
    let mut i = 0usize;
    while i + 2 < data.len() {
        if data[i] == 0x1F && data[i + 1] == 0x8B {
            if let Some(out) = gzip_decode(&data[i..]) {
                if out.len() >= MIN_BLOCK_OUT {
                    let clen = data.len() - i;
                    blocks.push(Block { offset: i, compressed_len: clen, data: out, codec: "gzip" });
                    return; // gzip length is unknown without full parse; take first hit
                }
            }
        }
        i += 1;
    }
}

fn scan_zstd(data: &[u8], blocks: &mut Vec<Block>) {
    let magic = [0x28, 0xB5, 0x2F, 0xFD];
    let mut i = 0usize;
    while i + 4 < data.len() {
        if data[i..i + 4] == magic {
            if let Some(out) = zstd_decode(&data[i..]) {
                if out.len() >= MIN_BLOCK_OUT {
                    let clen = data.len() - i;
                    blocks.push(Block { offset: i, compressed_len: clen, data: out, codec: "zstd" });
                    i += 4;
                    continue;
                }
            }
        }
        i += 1;
    }
}

fn zlib_decode(data: &[u8]) -> Option<(Vec<u8>, usize)> {
    let mut dec = ZlibDecoder::new(data);
    let mut out = Vec::new();
    let mut buf = [0u8; 64 * 1024];
    loop {
        match dec.read(&mut buf) {
            Ok(0) => break,
            Ok(n) => {
                out.extend_from_slice(&buf[..n]);
                if out.len() as u64 > MAX_BLOCK_OUT {
                    return None;
                }
            }
            Err(_) => {
                // Truncated tail is fine if we already inflated something real.
                if out.len() >= MIN_BLOCK_OUT {
                    break;
                }
                return None;
            }
        }
    }
    let consumed = dec.total_in() as usize;
    if consumed == 0 {
        return None;
    }
    Some((out, consumed))
}

fn gzip_decode(data: &[u8]) -> Option<Vec<u8>> {
    let mut dec = GzDecoder::new(data);
    let mut out = Vec::new();
    let mut buf = [0u8; 64 * 1024];
    loop {
        match dec.read(&mut buf) {
            Ok(0) => break,
            Ok(n) => {
                out.extend_from_slice(&buf[..n]);
                if out.len() as u64 > MAX_BLOCK_OUT {
                    return None;
                }
            }
            Err(_) => {
                if out.len() >= MIN_BLOCK_OUT {
                    break;
                }
                return None;
            }
        }
    }
    Some(out)
}

fn zstd_decode(data: &[u8]) -> Option<Vec<u8>> {
    let mut dec = ruzstd::StreamingDecoder::new(data).ok()?;
    let mut out = Vec::new();
    let mut buf = [0u8; 64 * 1024];
    loop {
        match dec.read(&mut buf) {
            Ok(0) => break,
            Ok(n) => {
                out.extend_from_slice(&buf[..n]);
                if out.len() as u64 > MAX_BLOCK_OUT {
                    return None;
                }
            }
            Err(_) => {
                if out.len() >= MIN_BLOCK_OUT {
                    break;
                }
                return None;
            }
        }
    }
    Some(out)
}
