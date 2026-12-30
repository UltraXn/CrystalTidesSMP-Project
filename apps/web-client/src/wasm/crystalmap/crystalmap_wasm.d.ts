/* tslint:disable */
/* eslint-disable */

export function decode_and_mesh_section(frame: Uint8Array): any;

export function decode_block_deltas_js(frame: Uint8Array): any;

export function decode_entity_frame_js(frame: Uint8Array): any;

export function decode_world_env_js(frame: Uint8Array): any;

export function mesh_section_voxels(voxels: Uint32Array): any;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
  readonly memory: WebAssembly.Memory;
  readonly decode_and_mesh_section: (a: number, b: number, c: number) => void;
  readonly decode_block_deltas_js: (a: number, b: number, c: number) => void;
  readonly decode_entity_frame_js: (a: number, b: number, c: number) => void;
  readonly decode_world_env_js: (a: number, b: number, c: number) => void;
  readonly mesh_section_voxels: (a: number, b: number) => number;
  readonly __wbindgen_export: (a: number) => void;
  readonly __wbindgen_add_to_stack_pointer: (a: number) => number;
  readonly __wbindgen_export2: (a: number, b: number) => number;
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
export default function __wbg_init(
  module_or_path?:
    | { module_or_path: InitInput | Promise<InitInput> }
    | InitInput
    | Promise<InitInput>,
): Promise<InitOutput>;
