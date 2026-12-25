/* tslint:disable */
/* eslint-disable */

export class Game {
    free(): void;
    [Symbol.dispose](): void;
    drain_events(): Float64Array;
    houses(): Float64Array;
    constructor(seed: number);
    pause(): void;
    press_lane(lane: number): void;
    request_refill(): void;
    reset(): void;
    set_difficulty(difficulty: number): void;
    start(): void;
    update(dt: number): void;
    update_synced(dt: number, beat: number, rate: number): void;
    readonly ammo: number;
    readonly beat: number;
    readonly beat_rate: number;
    readonly combo: number;
    readonly refill: number;
    readonly speed: number;
    readonly timing_error: number;
    readonly wobble: number;
}

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_game_free: (a: number, b: number) => void;
    readonly game_ammo: (a: number) => number;
    readonly game_beat: (a: number) => number;
    readonly game_beat_rate: (a: number) => number;
    readonly game_combo: (a: number) => number;
    readonly game_drain_events: (a: number) => [number, number];
    readonly game_houses: (a: number) => [number, number];
    readonly game_new: (a: number) => number;
    readonly game_pause: (a: number) => void;
    readonly game_press_lane: (a: number, b: number) => void;
    readonly game_refill: (a: number) => number;
    readonly game_request_refill: (a: number) => void;
    readonly game_reset: (a: number) => void;
    readonly game_set_difficulty: (a: number, b: number) => void;
    readonly game_speed: (a: number) => number;
    readonly game_start: (a: number) => void;
    readonly game_timing_error: (a: number) => number;
    readonly game_update: (a: number, b: number) => void;
    readonly game_update_synced: (a: number, b: number, c: number, d: number) => void;
    readonly game_wobble: (a: number) => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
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
