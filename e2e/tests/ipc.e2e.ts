/**
 * End-to-end IPC tests for the control panel, via `tauri-driver`.
 *
 * These drive the REAL control-panel webview (the built React UI) and assert
 * the REAL engine state through the `get_current_settings` round-trip — not the
 * React store — so the full IPC contract (UI -> command -> StateManager ->
 * ArcSwap) is verified, which is the purpose of the `tauri-driver` job.
 *
 * Determinism: the tests wait for a condition (`browser.waitUntil` and the
 * `waitFor*` commands), never for a fixed time. Selectors go by the element's
 * type or value, and match exactly one element: WebdriverIO refuses more than one.
 * `aria/Zoom level` finds the slider and its label, and the slider's
 * `aria-labelledby` is a dynamic React `useId()`.
 *
 * What this cannot show: under headless software GL the overlay never presents a
 * frame, so frame timings stay 0. The timing test therefore asserts that the P99
 * field is PRESENT and finite, not that it is non-zero; a real P99 needs a real
 * GPU and a manual check.
 *
 * Requires `WebKitWebDriver` + the Rust `tauri-driver`, which the `test-e2e` CI
 * job installs. Without them only the type check (`tsc --noEmit`) can run.
 */

import {
  driveZoomSlider,
  getCurrentSettings,
  getEngineEnabled,
  getEngineZoom,
  getFrameTimings,
  readSettingsFile,
  switchToControlPanel,
} from '../support/ipc.js';

/** Default seeded zoom is 2.0; the slider target must differ from it. */
const TARGET_ZOOM = 8;
/** Zoom that has to survive a restart. Differs from the default and from the above. */
const KEPT_ZOOM = 5;
/** Tolerance for float equality on the zoom round-trip. */
const ZOOM_EPSILON = 0.01;

describe('Luminos control panel IPC', () => {
  before(async () => {
    // The app opens TWO webviews (control-panel + overlay). WebKitWebDriver may
    // attach to either; switch to the one rendering the control panel (the
    // slider only exists there) before any assertion. Without this the suite
    // could attach to the empty overlay and time out.
    await switchToControlPanel();

    // Wait until the React control panel has hydrated: the zoom slider is the
    // canonical "UI is interactive" signal (it renders after hydration).
    const slider = await $('input[type="range"]');
    await slider.waitForExist({ timeout: 30_000 });
  });

  it('zoom slider round-trips through IPC to engine zoom', async () => {
    // Sanity: the engine starts at a zoom different from our target so the
    // assertion is non-vacuous.
    const initialZoom = await getEngineZoom();
    expect(Math.abs(initialZoom - TARGET_ZOOM)).toBeGreaterThan(ZOOM_EPSILON);

    // Drive the slider to the target value (fires the React onChange ->
    // setZoomLevel command). See `driveZoomSlider` for why WebdriverIO
    // `setValue` can't be used on a range input under WebKitWebDriver.
    await driveZoomSlider(TARGET_ZOOM);

    // Assert the ENGINE state, not the DOM: poll get_current_settings until the
    // round-trip lands (UI -> set_zoom_level -> StateManager -> ArcSwap).
    await browser.waitUntil(
      async () => Math.abs((await getEngineZoom()) - TARGET_ZOOM) < ZOOM_EPSILON,
      {
        timeout: 15_000,
        timeoutMsg: `engine zoom never reached ${TARGET_ZOOM} after driving the slider`,
      },
    );
  });

  it('zoom step and zoom button round-trip through IPC to engine zoom (US-3.2.1)', async () => {
    // The radio itself is hidden under its drawing, so the label gets the click.
    const step = await $('label*=4.5x');
    await step.waitForClickable({ timeout: 15_000 });
    await step.click();
    await browser.waitUntil(async () => (await getEngineZoom()) === 4.5, {
      timeout: 15_000,
      timeoutMsg: 'engine zoom never reached the chosen step',
    });

    const zoomIn = await $('button[aria-label="Zoom in"]');
    await zoomIn.click();
    await browser.waitUntil(async () => (await getEngineZoom()) === 7, {
      timeout: 15_000,
      timeoutMsg: 'the zoom button never went to the next step',
    });
  });

  it('main switch turns magnification on and off in the engine (US-4.1)', async () => {
    const mainSwitch = await $('button[role="switch"]');
    expect(await getEngineEnabled()).toBe(false);
    for (const wanted of [true, false]) {
      await mainSwitch.click();
      await browser.waitUntil(async () => (await getEngineEnabled()) === wanted, {
        timeout: 15_000,
        timeoutMsg: `the switch never set magnification to ${wanted}`,
      });
    }
  });

  it('frame-timing command returns a finite P99 via IPC', async () => {
    // The dev-only `FrameTimingDisplay` is stripped from production builds, so
    // assert via the command path (the robust seam). Under headless software GL
    // P99 is 0 (no GPU present) — assert PRESENCE and finiteness, not non-zero.
    const summary = await getFrameTimings();

    expect(typeof summary.p99Ms).toBe('number');
    expect(Number.isFinite(summary.p99Ms)).toBe(true);
    expect(summary.p99Ms).toBeGreaterThanOrEqual(0);

    // The summary's keys must arrive in camelCase.
    expect(typeof summary.averageMs).toBe('number');
    expect(typeof summary.targetFps).toBe('number');
    expect(summary.targetFps).toBeGreaterThan(0);
  });

  it('exposes the full settings shape over IPC (contract smoke)', async () => {
    // A belt-and-braces check that the read command returns the nested shape
    // the frontend's Zod schemas depend on, via the real webview.
    const settings = await getCurrentSettings();
    expect(settings.magnification).toBeDefined();
    expect(typeof settings.magnification.zoom_level).toBe('number');
    expect(['FullScreen', 'Docked', 'Lens']).toContain(settings.magnification.mode);
  });

  // The last test, because it ends the app the others use.
  it('keeps the zoom level over a restart (US-4.2)', async () => {
    await driveZoomSlider(KEPT_ZOOM);
    await browser.waitUntil(
      async () => (await readSettingsFile()).includes(`zoom_level = ${KEPT_ZOOM}.0`),
      { timeout: 15_000, timeoutMsg: 'the zoom level never reached the settings file' },
    );

    // Ends the session, and the app with it, and starts both again.
    await browser.reloadSession();
    await switchToControlPanel();

    expect(Math.abs((await getEngineZoom()) - KEPT_ZOOM)).toBeLessThan(ZOOM_EPSILON);
    const slider = await $('input[type="range"]');
    expect(Number(await slider.getValue())).toBe(KEPT_ZOOM);
  });
});
