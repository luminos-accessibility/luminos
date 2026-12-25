import type { JSX, ReactNode } from 'react';

import { PAGE_HEADING_ID } from '../lib/focus';

/** The heading of a page. It can take the focus when the focused control disappears. */
export const PageHeading = ({ children }: { readonly children: ReactNode }): JSX.Element => (
  <h1 id={PAGE_HEADING_ID} tabIndex={-1}>
    {children}
  </h1>
);
