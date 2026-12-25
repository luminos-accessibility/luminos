import type { JSX, ReactNode } from 'react';

interface RibbonGroupProps {
  readonly name: string;
  readonly children: ReactNode;
}

/** Controls of the ribbon that belong together, with their name. */
export const RibbonGroup = ({ name, children }: RibbonGroupProps): JSX.Element => (
  <div className="ribbon-group" role="group" aria-label={name}>
    <div className="ribbon-controls">{children}</div>
    <span className="ribbon-name" aria-hidden="true">
      {name}
    </span>
  </div>
);
