/* tslint:disable */
/* eslint-disable */

/**
 * Container/compression diagnostics without full scanning — fast feedback on
 * what kind of file was loaded.
 */
export function analyze_container(data: Uint8Array): any;

/**
 * Deterministic demo dataset so the full UI works without a save file.
 */
export function demo_data(count: number, seed: number): any;

/**
 * Parse an FM2026 save file. `profile_json` optionally overrides the scan
 * profile (see [`scanner::ScanProfile`]); pass an empty string for defaults.
 */
export function parse_save(data: Uint8Array, profile_json: string): any;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly analyze_container: (a: number, b: number) => [number, number, number];
    readonly demo_data: (a: number, b: number) => [number, number, number];
    readonly parse_save: (a: number, b: number, c: number, d: number) => [number, number, number];
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __externref_table_dealloc: (a: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
