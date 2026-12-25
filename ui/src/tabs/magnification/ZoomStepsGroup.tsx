import type { JSX } from 'react';

import { changeZoom } from '../../actions/settings';
import { RibbonGroup } from '../../components/RibbonGroup';
import { useSettingsStore } from '../../hooks/useSettingsStore';
import { ZOOM_STEPS } from '../../ipc/constants';
import { formatZoomStep } from '../../lib/zoom';

/** Goes straight to one of the zoom steps. Between two steps none is chosen. */
export const ZoomStepsGroup = (): JSX.Element => {
  const zoom = useSettingsStore((state) => state.settings.magnification.zoom_level);

  return (
    <RibbonGroup name="Zoom steps">
      <div className="zoom-steps" role="radiogroup" aria-label="Zoom steps">
        {ZOOM_STEPS.map((step) => (
          <label key={step} className="zoom-step">
            <input
              type="radio"
              className="visually-hidden"
              name="zoom-step"
              value={step}
              checked={zoom === step}
              onChange={() => void changeZoom(step)}
            />
            {formatZoomStep(step)}
          </label>
        ))}
      </div>
    </RibbonGroup>
  );
};
