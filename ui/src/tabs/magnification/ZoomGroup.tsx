import { useId } from 'react';
import type { JSX, KeyboardEvent } from 'react';

import { changeZoom, releaseZoom, stepZoom, stepZoomAloud } from '../../actions/settings';
import { Icon } from '../../components/Icon';
import { RibbonGroup } from '../../components/RibbonGroup';
import { Slider } from '../../components/Slider';
import { useSettingsStore } from '../../hooks/useSettingsStore';
import { MAX_ZOOM, MIN_ZOOM } from '../../ipc/constants';
import { hasModifier } from '../../lib/keys';
import { formatZoom, nextZoomStep } from '../../lib/zoom';
import type { ZoomDirection } from '../../lib/zoom';

/** How far the slider moves with one press of an arrow key. */
const SLIDER_STEP = 0.5;

const STEP_BUTTONS = {
  out: { name: 'Zoom out', icon: 'zoomOut', limit: 'This is the lowest zoom' },
  in: { name: 'Zoom in', icon: 'zoomIn', limit: 'This is the highest zoom' },
} as const;

/**
 * Goes to the next zoom step. At the limit it stays reachable and says why it does
 * nothing; `disabled` would lose the focus of somebody who has just pressed it.
 */
const StepButton = ({ direction }: { readonly direction: ZoomDirection }): JSX.Element => {
  const reasonId = useId();
  const { name, icon, limit } = STEP_BUTTONS[direction];
  const isAtLimit = useSettingsStore(
    (state) => nextZoomStep(state.settings.magnification.zoom_level, direction) === null
  );

  return (
    <>
      <button
        type="button"
        className="tool"
        aria-disabled={isAtLimit}
        aria-describedby={isAtLimit ? reasonId : undefined}
        onClick={() => void stepZoomAloud(direction)}
      >
        <Icon name={icon} size={2} />
        {name}
      </button>
      <span id={reasonId} hidden>
        {limit}
      </span>
    </>
  );
};

/** The zoom level: a step down, a step up, and the value with its slider (US-4.1.1). */
export const ZoomGroup = (): JSX.Element => {
  const zoom = useSettingsStore((state) => state.settings.magnification.zoom_level);
  const holdZoom = useSettingsStore((state) => state.holdZoom);

  // The browser's own Page Up and Page Down differ between systems. Ours meet the steps.
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (hasModifier(event) || (event.key !== 'PageUp' && event.key !== 'PageDown')) {
      return;
    }
    event.preventDefault();
    void stepZoom(event.key === 'PageUp' ? 'in' : 'out');
  };

  return (
    <RibbonGroup name="Zoom">
      <div className="tools">
        <StepButton direction="out" />
        <StepButton direction="in" />
      </div>
      <div className="zoom-level">
        <span className="zoom-value">{formatZoom(zoom)}</span>
        <Slider
          label="Zoom level"
          valueText={formatZoom(zoom)}
          min={MIN_ZOOM}
          max={MAX_ZOOM}
          step={SLIDER_STEP}
          value={zoom}
          onChange={(level) => void changeZoom(level)}
          onHold={holdZoom}
          onRelease={releaseZoom}
          onKeyDown={handleKeyDown}
        />
      </div>
    </RibbonGroup>
  );
};
