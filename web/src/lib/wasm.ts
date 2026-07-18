// 러스트 WASM 파서 로더 (클라이언트 전용).
// wasm-bindgen `--target web` 산출물을 public/wasm 에 두고 런타임에 동적 로드한다.
// 세이브 파일은 서버로 전송되지 않고 전부 브라우저 안에서 파싱된다.
import type { ParseResult } from './types'

interface WasmModule {
  parse_save(data: Uint8Array, profileJson: string): ParseResult
  analyze_container(data: Uint8Array): ContainerDiag
  demo_data(count: number, seed: number): ParseResult
}

export interface ContainerDiag {
  container: string
  file_size: number
  blocks: { offset: number; compressed_len: number; decompressed_len: number; codec: string }[]
}

let modPromise: Promise<WasmModule> | null = null

export function loadWasm(): Promise<WasmModule> {
  if (!modPromise) {
    modPromise = (async () => {
      // 번들러가 정적으로 해석하지 못하도록 변수 경유 동적 import (public/ 에서 런타임 로드)
      const jsUrl = '/wasm/fm_parser.js'
      const mod = await import(/* @vite-ignore */ jsUrl)
      await mod.default({ module_or_path: '/wasm/fm_parser_bg.wasm' })
      return mod as unknown as WasmModule
    })()
  }
  return modPromise
}

export async function parseSaveFile(file: File, profileJson = ''): Promise<ParseResult> {
  const wasm = await loadWasm()
  const bytes = new Uint8Array(await file.arrayBuffer())
  return wasm.parse_save(bytes, profileJson)
}

export async function analyzeContainer(file: File): Promise<ContainerDiag> {
  const wasm = await loadWasm()
  const bytes = new Uint8Array(await file.arrayBuffer())
  return wasm.analyze_container(bytes)
}
