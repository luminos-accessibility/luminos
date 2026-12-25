import type { JSX } from 'react';

import { PageHeading } from '../../components/PageHeading';
import { ScreenPicture } from './ScreenPicture';
import { ShortcutList } from './ShortcutList';

/**
 * The page of the tab "Magnification": the settings of the view. Full screen is the only
 * view that works so far, whatever `mode` says, and it has nothing to set.
 */
export const MagnificationPage = (): JSX.Element => (
  <div className="sheet">
    <div className="view">
      <ScreenPicture />
      <div className="view-settings">
        <PageHeading>Full screen</PageHeading>
        <p className="quiet">
          The whole screen is magnified and moves with the pointer. There is nothing else to set.
        </p>
      </div>
    </div>
    <ShortcutList />
  </div>
);
