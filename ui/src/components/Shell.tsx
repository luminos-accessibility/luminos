import type { JSX } from 'react';

import { useNavigationStore } from '../hooks/useNavigationStore';
import { MagnificationPage } from '../pages/MagnificationPage';
import type { PageId } from '../hooks/useNavigationStore';
import { Sidebar } from './Sidebar';

/** Maps each enabled page to its outlet component. */
const renderPage = (activePage: PageId): JSX.Element => {
  switch (activePage) {
    case 'magnification':
      return <MagnificationPage />;
    // The other pages are not built yet: they are disabled in the sidebar and
    // cannot become active. Fall back to the magnification page.
    default:
      return <MagnificationPage />;
  }
};

/**
 * Application shell: a two-pane layout with the `Sidebar` `<nav>` landmark and
 * a `<main>` content landmark holding the active page's outlet. Magnification
 * is the only page so far; `renderPage` extends to new pages without changing
 * the landmark structure.
 */
export const Shell = (): JSX.Element => {
  const activePage = useNavigationStore((state) => state.activePage);

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="app-main">{renderPage(activePage)}</main>
    </div>
  );
};
