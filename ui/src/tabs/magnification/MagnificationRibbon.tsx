import type { JSX } from 'react';

import { ZoomGroup } from './ZoomGroup';
import { ZoomStepsGroup } from './ZoomStepsGroup';

/**
 * The ribbon of the tab "Magnification". The choice of the view joins it when there is
 * more than one that works (E5).
 */
export const MagnificationRibbon = (): JSX.Element => (
  <>
    <ZoomGroup />
    <ZoomStepsGroup />
  </>
);
