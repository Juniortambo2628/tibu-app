import { createContext, useContext } from 'react';

/*
 * What a page's shared pieces (Ui/*) need to know about the page they are on.
 * PageFrame provides it; without one (a test, a page of its own) the pieces
 * draw themselves on their own cards.
 *
 *   slots        { figures, footer }: where the header's figures and the
 *                card's foot are drawn
 *   claims       who has taken the figures' place (the first StatCardGrid)
 *   solo         the page is one list or panel: it owns the whole card
 *   search       the page's search, for the toolbar
 *   setSearch    DashboardSearch hands it over
 *   addToolbar   () => remove: a page's own UnifiedToolbar is there
 */
export const PageContext = createContext(null);
export const usePageFrame = () => useContext(PageContext);
