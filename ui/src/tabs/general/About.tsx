import { useId } from 'react';
import type { JSX } from 'react';

import { APP_VERSION } from '../../ipc/constants';

/** The version and the licence, as text that can be copied. The panel opens no links. */
export const About = (): JSX.Element => {
  const headingId = useId();

  return (
    <section className="page-section" aria-labelledby={headingId}>
      <h2 id={headingId}>About</h2>
      <p>Luminos {APP_VERSION}</p>
      <p className="quiet">Licence: GNU General Public License, version 3 only (GPL-3.0-only)</p>
    </section>
  );
};
