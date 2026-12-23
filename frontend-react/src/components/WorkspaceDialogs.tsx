import type { Dispatch, SetStateAction } from 'react'
import type { ApplyPreview, MergeChoice, MergePreview, Variant, Version } from '../types'

type Props = {
  busy: boolean; error: string; projectName: string; activeAction: string; variants: Variant[]
  newProjectOpen: boolean; setNewProjectOpen: (open: boolean) => void; setProjectName: (name: string) => void; onCreateProject: () => void
  applySource: Version | null; setApplySource: (version: Version | null) => void; applyTarget: string; setApplyTarget: (name: string) => void
  applyPreview: ApplyPreview | null; setApplyPreview: (preview: ApplyPreview | null) => void; onPreviewApply: () => void
  applyMessage: string; setApplyMessage: (message: string) => void; onConfirmApply: () => void
  mergeOpen: boolean; setMergeOpen: (open: boolean) => void; mergeSource: string; setMergeSource: (name: string) => void
  mergeTarget: string; setMergeTarget: (name: string) => void; mergePreview: MergePreview | null; setMergePreview: (preview: MergePreview | null) => void
  onPreviewMerge: () => void; mergeChoices: Record<number, MergeChoice>; setMergeChoices: Dispatch<SetStateAction<Record<number, MergeChoice>>>
  resolvedMergeContent: string; mergeMessage: string; setMergeMessage: (message: string) => void; onConfirmMerge: () => void
  shareDialog: boolean; setShareDialog: (open: boolean) => void; createdShareUrl: string
}

export function WorkspaceDialogs(props: Props) {
  const {
    busy, error, projectName, activeAction, variants, newProjectOpen, setNewProjectOpen, setProjectName, onCreateProject,
    applySource, setApplySource, applyTarget, setApplyTarget, applyPreview, setApplyPreview, onPreviewApply,
    applyMessage, setApplyMessage, onConfirmApply, mergeOpen, setMergeOpen, mergeSource, setMergeSource,
    mergeTarget, setMergeTarget, mergePreview, setMergePreview, onPreviewMerge, mergeChoices, setMergeChoices,
    resolvedMergeContent, mergeMessage, setMergeMessage, onConfirmMerge, shareDialog, setShareDialog, createdShareUrl,
  } = props

  return <>
    {newProjectOpen && <div className="dialog-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setNewProjectOpen(false) }}>
      <section className="apply-dialog new-project-dialog" role="dialog" aria-modal="true" aria-labelledby="new-project-title">
        <div className="dialog-heading"><div><span className="eyebrow">NEW WORKSPACE</span><h2 id="new-project-title">Start another resume</h2></div><button className="text-button dialog-close" aria-label="Close" onClick={() => setNewProjectOpen(false)}>×</button></div>
        <p>This creates a separate workspace with a fresh resume template. You can switch back to your other workspaces at any time.</p>
        <label className="dialog-field">Workspace name<input autoFocus value={projectName} maxLength={120} onChange={event => setProjectName(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && projectName.trim() && !busy) onCreateProject() }} placeholder="For example: Backend roles" /></label>
        {error && <div className="error-banner dialog-error" role="alert">{error}</div>}
        <div className="dialog-actions"><button className="button" disabled={busy} onClick={() => setNewProjectOpen(false)}>Cancel</button><button className="button primary" disabled={busy || !projectName.trim()} onClick={onCreateProject}>{busy && activeAction === 'Creating workspace…' ? 'Creating…' : 'Create workspace'}</button></div>
      </section>
    </div>}
    {applySource && <div className="dialog-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setApplySource(null) }}>
      <section className="apply-dialog" role="dialog" aria-modal="true" aria-labelledby="apply-dialog-title">
        <div className="dialog-heading"><div><span className="eyebrow">REVIEW BEFORE SAVING</span><h2 id="apply-dialog-title">Use a saved change elsewhere</h2></div><button className="text-button dialog-close" aria-label="Close" onClick={() => setApplySource(null)}>×</button></div>
        <p>This copies the change from <strong>{applySource.message}</strong> in <strong>{applySource.branch}</strong> into another variant as a new version. The original variant stays unchanged.</p>
        <label className="dialog-field">Add this change to<select autoFocus value={applyTarget} onChange={event => { setApplyTarget(event.target.value); setApplyPreview(null) }}>{variants.filter(item => item.name !== applySource.branch).map(item => <option key={item.name} value={item.name}>{item.name}</option>)}</select></label>
        <button className="button" disabled={busy || !applyTarget} onClick={onPreviewApply}>Preview impact</button>
        {error && <div className="error-banner dialog-error" role="alert">{error}</div>}
        {applyPreview && <div className="apply-preview">{applyPreview.explanation && <div className={applyPreview.canApply ? 'preview-note' : 'preview-warning'} role="status">{applyPreview.explanation}</div>}{applyPreview.canApply && <p className="preview-note">Nothing has been saved yet. Confirming will add one new version to <strong>{applyTarget}</strong>.</p>}
          {applyPreview.sourceDiff && <details open className="source-change"><summary>Change being copied</summary><pre>{applyPreview.sourceDiff.split('\n').filter(line => !line.startsWith('diff --git ') && !line.startsWith('index ')).map((line, index) => <span key={index} className={line.startsWith('+++') || line.startsWith('---') ? 'diff-file' : line.startsWith('+') ? 'diff-added' : line.startsWith('-') ? 'diff-removed' : line.startsWith('@@') ? 'diff-hunk' : ''}>{line || ' '}{'\n'}</span>)}</pre></details>}
          {applyPreview.canApply && applyPreview.beforeContent !== null && applyPreview.afterContent !== null && <div className="apply-result-grid"><div><h3>Current {applyTarget}</h3><pre>{applyPreview.beforeContent}</pre></div><div><h3>After applying</h3><pre>{applyPreview.afterContent}</pre></div></div>}
          {applyPreview.canApply && <label className="dialog-field">Version note<input value={applyMessage} maxLength={200} onChange={event => setApplyMessage(event.target.value)} /></label>}
        </div>}
        <div className="dialog-actions"><button className="button" onClick={() => setApplySource(null)}>Cancel</button>{applyPreview?.canApply && <button className="button primary" disabled={busy || !applyMessage.trim()} onClick={onConfirmApply}>Apply change and save version</button>}</div>
      </section>
    </div>}
    {mergeOpen && <div className="dialog-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setMergeOpen(false) }}>
      <section className="apply-dialog" role="dialog" aria-modal="true" aria-labelledby="merge-dialog-title">
        <div className="dialog-heading"><div><span className="eyebrow">REVIEW BEFORE SAVING</span><h2 id="merge-dialog-title">Combine two variants</h2></div><button className="text-button dialog-close" aria-label="Close" onClick={() => setMergeOpen(false)}>×</button></div>
        <p>Bring changes from one variant into another. The source stays unchanged; the selected target gets one new version after you review the combined text.</p>
        <div className="merge-direction"><label className="dialog-field">Bring changes from<select value={mergeSource} onChange={event => { setMergeSource(event.target.value); setMergePreview(null) }}>{variants.filter(item => item.name !== mergeTarget).map(item => <option key={item.name} value={item.name}>{item.name}</option>)}</select></label><span aria-hidden="true">→</span><label className="dialog-field">Add them to<select value={mergeTarget} onChange={event => { setMergeTarget(event.target.value); setMergePreview(null) }}>{variants.filter(item => item.name !== mergeSource).map(item => <option key={item.name} value={item.name}>{item.name}</option>)}</select></label></div>
        <button className="button" disabled={busy || !mergeSource || !mergeTarget} onClick={onPreviewMerge}>Preview combined resume</button>
        {error && <div className="error-banner dialog-error" role="alert">{error}</div>}
        {mergePreview && <div className="apply-preview"><div className={mergePreview.canMerge ? 'preview-note' : 'preview-warning'} role="status">{mergePreview.explanation}</div>
          {mergePreview.canMerge && mergePreview.segments.map((segment, index) => segment.conflict && <fieldset className="merge-conflict" key={index}><legend>These lines changed in both variants</legend><label>Keep<select value={mergeChoices[index] ?? 'target'} onChange={event => setMergeChoices(current => ({ ...current, [index]: event.target.value as MergeChoice }))}><option value="target">Text from {mergeTarget}</option><option value="source">Text from {mergeSource}</option><option value="base">Original text</option></select></label><div className="merge-conflict-columns"><div><h3>Original</h3><pre>{segment.baseContent}</pre></div><div><h3>{mergeTarget}</h3><pre>{segment.targetContent}</pre></div><div><h3>{mergeSource}</h3><pre>{segment.sourceContent}</pre></div></div></fieldset>)}
          {mergePreview.canMerge && <><p className="preview-note">Nothing has been saved yet. Review the combined text below. Confirming creates one new version in <strong>{mergeTarget}</strong>.</p><div className="apply-result-grid"><div><h3>Current {mergeTarget}</h3><pre>{mergePreview.targetContent}</pre></div><div><h3>After combining</h3><pre>{resolvedMergeContent}</pre></div></div><label className="dialog-field">Version note<input value={mergeMessage} maxLength={200} onChange={event => setMergeMessage(event.target.value)} /></label></>}
        </div>}
        <div className="dialog-actions"><button className="button" onClick={() => setMergeOpen(false)}>Cancel</button>{mergePreview?.canMerge && <button className="button primary" disabled={busy || !mergeMessage.trim()} onClick={onConfirmMerge}>Save combined version</button>}</div>
      </section>
    </div>}
    {shareDialog && <div className="dialog-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setShareDialog(false) }}>
      <section className="apply-dialog share-dialog" role="dialog" aria-modal="true" aria-labelledby="share-dialog-title"><div className="dialog-heading"><div><span className="eyebrow">READ-ONLY REVIEW</span><h2 id="share-dialog-title">Share this saved version</h2></div><button className="text-button dialog-close" aria-label="Close" onClick={() => setShareDialog(false)}>×</button></div>
        <p>This link expires in 7 days and opens one saved PDF in the browser’s PDF viewer. Revoke it from Active share links.</p><label className="dialog-field">Reviewer link<input readOnly value={createdShareUrl} onFocus={event => event.currentTarget.select()} /></label><div className="dialog-actions"><button className="button" onClick={() => navigator.clipboard.writeText(createdShareUrl)}>Copy link</button><button className="button primary" onClick={() => setShareDialog(false)}>Done</button></div>
      </section>
    </div>}
  </>
}
