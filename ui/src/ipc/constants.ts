/**
 * Values that the engine and the panel have to agree on, generated from the Rust code.
 *
 * Like `./commands` and `./events`, this module is the seam: other modules import from
 * here and never from `./bindings`.
 */
export { APP_VERSION, DEFAULT_ZOOM, MAX_ZOOM, MIN_ZOOM, ZOOM_STEPS } from './bindings';
