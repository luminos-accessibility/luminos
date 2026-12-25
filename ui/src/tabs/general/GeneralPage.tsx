import type { JSX } from 'react';

import { useNavigationStore } from '../../hooks/useNavigationStore';
import { About } from './About';
import { ClosingChoice } from './ClosingChoice';
import { DefaultsQuestion } from './DefaultsQuestion';
import { FrameTimingDisplay } from './FrameTimingDisplay';

/** The page of the tab "General". */
export const GeneralPage = (): JSX.Element => {
  const isAskingForDefaults = useNavigationStore((state) => state.isAskingForDefaults);

  return (
    <>
      {isAskingForDefaults && <DefaultsQuestion />}
      <div className="sheet">
        <ClosingChoice />
        <About />
        <FrameTimingDisplay />
      </div>
    </>
  );
};
