import type { Project, ToolView, Variant, WorkspaceMode } from '../types'

type Props = {
  projects: Project[]; project: Project; variants: Variant[]; variant: string; newVariant: string
  workspaceMode: WorkspaceMode; workPanelOpen: boolean; previewOpen: boolean; toolsPanelOpen: boolean
  toolView: ToolView; versionMessage: string; draftChanged: boolean; workspaceLoading: boolean
  busy: boolean; activeAction: string; head: string
  onProjectChange: (id: string) => void; onNewWorkspace: () => void; onVariantChange: (name: string) => void
  onNewVariantChange: (name: string) => void; onCreateVariant: () => void
  onWorkspaceModeChange: (mode: WorkspaceMode) => void; onWorkPanelOpenChange: (open: boolean) => void
  onPreviewOpenChange: (update: (open: boolean) => boolean) => void
  onToolViewChange: (view: ToolView) => void; onToolsPanelOpenChange: (open: boolean) => void
  onVersionMessageChange: (message: string) => void; onSaveVersion: () => void; onCompile: () => void; onExport: () => void
}

export function WorkspaceSidebar(props: Props) {
  const {
    projects, project, variants, variant, newVariant, workspaceMode, workPanelOpen, previewOpen,
    toolsPanelOpen, toolView, versionMessage, draftChanged, workspaceLoading, busy, activeAction, head,
    onProjectChange, onNewWorkspace, onVariantChange, onNewVariantChange, onCreateVariant,
    onWorkspaceModeChange, onWorkPanelOpenChange, onPreviewOpenChange, onToolViewChange,
    onToolsPanelOpenChange, onVersionMessageChange, onSaveVersion, onCompile, onExport,
  } = props

  return <aside className="workspace-sidebar" aria-label="Workspace controls">
    <div className="sidebar-workspace">
      <span className="sidebar-label">WORKSPACE</span>
      <select aria-label="Workspace" value={project.id} disabled={busy || workspaceLoading} onChange={event => onProjectChange(event.target.value)}>{projects.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
      <button className="sidebar-link" disabled={busy || workspaceLoading} onClick={onNewWorkspace}>＋ New workspace</button>
    </div>
    <div className="sidebar-section">
      <label className="sidebar-label" htmlFor="sidebar-variant">VARIANT</label>
      <select id="sidebar-variant" value={variant} disabled={busy || workspaceLoading} onChange={event => onVariantChange(event.target.value)}>{variants.map(item => <option key={item.name} value={item.name}>{item.name}</option>)}</select>
      <div className="sidebar-create-variant"><input aria-label="New variant name" placeholder="Name a variant" value={newVariant} onChange={event => onNewVariantChange(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && newVariant.trim() && !busy) onCreateVariant() }} /><button aria-label="Create variant" title="Create variant" onClick={onCreateVariant} disabled={busy || workspaceLoading || !newVariant.trim()}>＋</button></div>
    </div>
    <div className="sidebar-section sidebar-panel-actions">
      <span className="sidebar-label">PANELS</span>
      <button className={!toolsPanelOpen && workPanelOpen && workspaceMode === 'editor' ? 'selected' : ''} aria-pressed={!toolsPanelOpen && workPanelOpen && workspaceMode === 'editor'} onClick={() => { onWorkspaceModeChange('editor'); onWorkPanelOpenChange(true); onToolsPanelOpenChange(false) }}>LaTeX editor</button>
      <button className={!toolsPanelOpen && workPanelOpen && workspaceMode === 'chat' ? 'selected' : ''} aria-pressed={!toolsPanelOpen && workPanelOpen && workspaceMode === 'chat'} onClick={() => { onWorkspaceModeChange('chat'); onWorkPanelOpenChange(true); onToolsPanelOpenChange(false) }}>AI chat</button>
      <button className={previewOpen ? 'selected' : ''} aria-pressed={previewOpen} onClick={() => onPreviewOpenChange(open => !open)}>{previewOpen ? 'Hide PDF preview' : 'Show PDF preview'}</button>
    </div>
    <div className="sidebar-section sidebar-primary-actions">
      <span className="sidebar-label">RESUME</span>
      <label className="sidebar-field">Version note<input aria-label="Version note" value={versionMessage} onChange={event => onVersionMessageChange(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && versionMessage.trim() && !busy) onSaveVersion() }} /></label>
      <button className="button primary" disabled={busy || workspaceLoading || !versionMessage.trim()} aria-busy={busy && activeAction === 'Saving version…'} onClick={onSaveVersion}>{busy && activeAction === 'Saving version…' ? 'Saving…' : 'Save version'}</button>
      <button className="button compile" disabled={busy || workspaceLoading} aria-busy={busy && activeAction === 'Queuing compile…'} onClick={onCompile}>{busy && activeAction === 'Queuing compile…' ? 'Queuing…' : 'Compile PDF'}</button>
      <button className="button" disabled={busy || workspaceLoading} onClick={onExport}>Export .zip</button>
      <span className={`saved-indicator ${draftChanged ? 'is-dirty' : ''}`} role="status" aria-live="polite"><i />{workspaceLoading ? 'Loading resume…' : busy && ['Saving version…', 'Creating variant…'].includes(activeAction) ? activeAction : draftChanged ? 'Unsaved changes' : head ? 'Saved' : 'New draft'}</span>
    </div>
    <nav className="sidebar-section sidebar-tools" aria-label="Resume tools">
      <span className="sidebar-label">TOOLS</span>
      {([['history', 'History', '↺'], ['library', 'Career Library', '▤'], ['sharing', 'Sharing', '↗'], ['tailor', 'AI tailoring', '✦'], ['analysis', 'ATS check', '✓']] as const).map(([view, label, icon]) => <button key={view} className={toolsPanelOpen && toolView === view ? 'selected' : ''} aria-pressed={toolsPanelOpen && toolView === view} onClick={() => { onToolViewChange(view); onToolsPanelOpenChange(true) }}><span className="sidebar-tool-icon" aria-hidden="true">{icon}</span><span>{label}</span></button>)}
    </nav>
  </aside>
}
