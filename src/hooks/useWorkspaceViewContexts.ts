/**
 * Structured Domain Context Builders for Top-Level Views & Panels
 * Replaces massive inline 90+ property `ctx={{ ... }}` literals in `src/App.tsx` JSX
 * with explicit, categorized builders (`navHeaderCtx`, `libraryCtx`, `toolbarCtx`, `simPanelCtx`, `pagesWorkspaceCtx`).
 */

import type { EditorNavHeaderCtx } from '../components/header/EditorNavHeader';
import type { LibraryWorkspaceViewCtx } from '../features/library/LibraryWorkspaceView';
import type { EditorTopToolbarCtx } from '../components/toolbar/EditorTopToolbar';
import type { EditorPagesWorkspaceCtx } from '../components/workspace/EditorPagesWorkspace';
import type { SimulationHostPanelCtx } from '../components/panels/SimulationHostPanel';

export interface WorkspaceViewContextsBundle {
  navHeaderCtx: EditorNavHeaderCtx;
  libraryCtx: LibraryWorkspaceViewCtx;
  toolbarCtx: EditorTopToolbarCtx;
  simPanelCtx: SimulationHostPanelCtx;
  pagesWorkspaceCtx: EditorPagesWorkspaceCtx;
}

/**
 * Organizes the flat App shell scope into clean domain-typed view contexts
 * without triggering extra allocations for inactive views (e.g. skips `editor` contexts while in `library`).
 */
export function buildWorkspaceViewContexts(
  scope: Record<string, any>,
  isInLibraryView: boolean,
  showSimulationPanel: boolean
): WorkspaceViewContextsBundle {
  const navHeaderCtx = scope as EditorNavHeaderCtx;
  const libraryCtx = (isInLibraryView ? scope : {}) as LibraryWorkspaceViewCtx;
  const toolbarCtx = (!isInLibraryView ? scope : {}) as EditorTopToolbarCtx;
  const simPanelCtx = (showSimulationPanel ? scope : {}) as SimulationHostPanelCtx;
  const pagesWorkspaceCtx = (!isInLibraryView ? scope : {}) as EditorPagesWorkspaceCtx;

  return {
    navHeaderCtx,
    libraryCtx,
    toolbarCtx,
    simPanelCtx,
    pagesWorkspaceCtx,
  };
}
