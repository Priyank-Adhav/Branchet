import type { AiModelOption, AiProposal, AnalysisReport, CareerEntry, ShareLink, ToolView, Variant, Version } from '../types'
import { aiProviders } from '../types'

type Props = {
  toolView: ToolView
  careerEntries: CareerEntry[]; careerEntryId: string; careerCategory: string; careerTitle: string; careerContent: string
  busy: boolean; onEditCareerEntry: (entry: CareerEntry) => void; onDeleteCareerEntry: (entry: CareerEntry) => void
  onCareerCategoryChange: (value: string) => void; onCareerTitleChange: (value: string) => void; onCareerContentChange: (value: string) => void
  onSaveCareerEntry: () => void; onResetCareerForm: () => void
  versions: Version[]; variants: Variant[]; compareBefore: string; compareAfter: string; versionDiff: string | null
  onChooseCompareBefore: (id: string) => void; onChooseCompareAfter: (id: string) => void; onCompareVersions: () => void
  onBeginMerge: () => void; onSetSource: (content: string) => void; onCreateShare: (version: Version) => void
  onBeginApply: (version: Version) => void; onRestore: (version: Version) => void
  shareLinks: ShareLink[]; onRevokeShare: (id: string) => void
  head: string; aiProvider: string; aiModel: string; aiApiKey: string; aiModels: AiModelOption[]
  aiCatalogAvailable: boolean | null; aiManualModel: boolean; aiModelsLoading: boolean; aiProposal: AiProposal | null
  aiVariantName: string; jobDescription: string
  onAiProviderChange: (value: string) => void; onAiModelChange: (value: string) => void; onAiApiKeyChange: (value: string) => void
  onAiManualModelChange: (value: boolean) => void; onLoadAiModels: () => void; onJobDescriptionChange: (value: string) => void
  onForgetAiKey: () => void; onGenerateAiProposal: () => void; onAiVariantNameChange: (value: string) => void
  onSaveAiProposal: () => void
  analysis: AnalysisReport | null; onAnalyzeResume: () => void
}

export function ResumeToolPanels(props: Props) {
  const {
    toolView, careerEntries, careerEntryId, careerCategory, careerTitle, careerContent, busy,
    onEditCareerEntry, onDeleteCareerEntry, onCareerCategoryChange, onCareerTitleChange, onCareerContentChange,
    onSaveCareerEntry, onResetCareerForm, versions, variants, compareBefore, compareAfter, versionDiff,
    onChooseCompareBefore, onChooseCompareAfter, onCompareVersions, onBeginMerge, onSetSource,
    onCreateShare, onBeginApply, onRestore, shareLinks, onRevokeShare, head, aiProvider, aiModel,
    aiApiKey, aiModels, aiCatalogAvailable, aiManualModel, aiModelsLoading, aiProposal, aiVariantName,
    jobDescription, onAiProviderChange, onAiModelChange, onAiApiKeyChange, onAiManualModelChange,
    onLoadAiModels, onJobDescriptionChange, onForgetAiKey, onGenerateAiProposal, onAiVariantNameChange,
    onSaveAiProposal, analysis, onAnalyzeResume,
  } = props

  return <>
    <CareerLibraryPanel hidden={toolView !== 'library'} {...{ careerEntries, careerEntryId, careerCategory, careerTitle, careerContent, busy, onEditCareerEntry, onDeleteCareerEntry, onCareerCategoryChange, onCareerTitleChange, onCareerContentChange, onSaveCareerEntry, onResetCareerForm }} />
    <HistoryPanel hidden={toolView !== 'history'} {...{ versions, variants, compareBefore, compareAfter, versionDiff, busy, onChooseCompareBefore, onChooseCompareAfter, onCompareVersions, onBeginMerge, onSetSource, onCreateShare, onBeginApply, onRestore }} />
    <ShareListPanel hidden={toolView !== 'sharing'} {...{ shareLinks, versions, busy, onRevokeShare }} />
    <AiTailorPanel hidden={toolView !== 'tailor'} {...{ head, aiProvider, aiModel, aiApiKey, aiModels, aiCatalogAvailable, aiManualModel, aiModelsLoading, aiProposal, aiVariantName, jobDescription, busy, onAiProviderChange, onAiModelChange, onAiApiKeyChange, onAiManualModelChange, onLoadAiModels, onJobDescriptionChange, onForgetAiKey, onGenerateAiProposal, onAiVariantNameChange, onSaveAiProposal }} />
    <AnalysisPanel hidden={toolView !== 'analysis'} {...{ analysis, busy, onAnalyzeResume }} />
  </>
}

type CareerPanelProps = Pick<Props, 'careerEntries' | 'careerEntryId' | 'careerCategory' | 'careerTitle' | 'careerContent' | 'busy' | 'onEditCareerEntry' | 'onDeleteCareerEntry' | 'onCareerCategoryChange' | 'onCareerTitleChange' | 'onCareerContentChange' | 'onSaveCareerEntry' | 'onResetCareerForm'> & { hidden: boolean }

function CareerLibraryPanel({ careerEntries, careerEntryId, careerCategory, careerTitle, careerContent, busy, onEditCareerEntry, onDeleteCareerEntry, onCareerCategoryChange, onCareerTitleChange, onCareerContentChange, onSaveCareerEntry, onResetCareerForm, hidden }: CareerPanelProps) {
  return <section className="history-panel panel career-library" hidden={hidden}>
    <div className="history-title"><div><span className="eyebrow">PRIVATE TO YOUR ACCOUNT</span><h2>Career Library</h2></div><span className="history-count">{careerEntries.length} ITEMS</span></div>
    <p className="analysis-disclaimer">Keep reusable details about your experience, skills, education, projects, and achievements. Store only information you’re comfortable keeping in this account.</p>
    <div className="career-library-grid">
      <div className="career-entry-list">{careerEntries.length ? careerEntries.map(entry => <article className="career-entry" key={entry.id}>
        <div><span className="career-category">{entry.category}</span><h3>{entry.title}</h3><p>{entry.content}</p></div>
        <div className="career-entry-actions"><button className="text-button" disabled={busy} onClick={() => onEditCareerEntry(entry)}>Edit</button><button className="text-button" disabled={busy} onClick={() => onDeleteCareerEntry(entry)}>Delete</button></div>
      </article>) : <p className="history-empty">Nothing saved yet. Add a detail you may want to reuse in your applications.</p>}</div>
      <div className="career-entry-form">
        <h3>{careerEntryId ? 'Edit library item' : 'Add to your library'}</h3>
        <label className="dialog-field">Category<select value={careerCategory} onChange={event => onCareerCategoryChange(event.target.value)}>{['EXPERIENCE', 'PROJECT', 'EDUCATION', 'SKILL', 'ACHIEVEMENT', 'CERTIFICATION', 'OTHER'].map(category => <option key={category}>{category}</option>)}</select></label>
        <label className="dialog-field">Title<input value={careerTitle} maxLength={120} onChange={event => onCareerTitleChange(event.target.value)} placeholder="For example: Backend internship at Acme" /></label>
        <label className="dialog-field">Details<textarea value={careerContent} maxLength={20000} onChange={event => onCareerContentChange(event.target.value)} placeholder="Add the facts, context, dates, outcomes, or notes you may want to reuse." /></label>
        <div className="career-form-actions"><button className="button primary" disabled={busy || !careerTitle.trim() || !careerContent.trim()} onClick={onSaveCareerEntry}>{careerEntryId ? 'Save changes' : 'Add item'}</button>{careerEntryId && <button className="button" disabled={busy} onClick={onResetCareerForm}>Cancel edit</button>}</div>
      </div>
    </div>
  </section>
}

type HistoryProps = Pick<Props, 'versions' | 'variants' | 'compareBefore' | 'compareAfter' | 'versionDiff' | 'busy' | 'onChooseCompareBefore' | 'onChooseCompareAfter' | 'onCompareVersions' | 'onBeginMerge' | 'onSetSource' | 'onCreateShare' | 'onBeginApply' | 'onRestore'> & { hidden: boolean }

function HistoryPanel({ versions, variants, compareBefore, compareAfter, versionDiff, busy, onChooseCompareBefore, onChooseCompareAfter, onCompareVersions, onBeginMerge, onSetSource, onCreateShare, onBeginApply, onRestore, hidden }: HistoryProps) {
  return <section className="history-panel panel" hidden={hidden}>
    <div className="history-title"><div><span className="eyebrow">YOUR PROGRESS</span><h2>Version history</h2></div><div className="history-actions">{variants.length > 1 && <button className="button" disabled={busy} onClick={onBeginMerge}>Merge variants</button>}<span className="history-count">{versions.length} SAVED</span></div></div>
    {versions.length >= 2 && <div className="compare-tools"><div className="compare-selects">
      <label>Before<select value={compareBefore} onChange={event => onChooseCompareBefore(event.target.value)}>{versions.slice(1).map(item => <option key={item.id} value={item.id}>{item.message} · {new Date(item.createdAt).toLocaleString()}</option>)}</select></label><span aria-hidden="true">→</span>
      <label>After<select value={compareAfter} onChange={event => onChooseCompareAfter(event.target.value)}>{versions.slice(0, -1).map(item => <option key={item.id} value={item.id}>{item.message} · {new Date(item.createdAt).toLocaleString()}</option>)}</select></label>
    </div><button className="button" disabled={busy || !compareBefore || !compareAfter || compareBefore === compareAfter} onClick={onCompareVersions}>Compare versions</button></div>}
    {versionDiff !== null && <div className="diff-viewer" aria-label="Text changes between selected versions"><div className="diff-legend"><span>Removed from “Before”</span><span>Added in “After”</span></div>{versionDiff.trim() ? <pre>{versionDiff.split('\n').filter(line => !line.startsWith('diff --git ') && !line.startsWith('index ')).map((line, index) => <span key={index} className={line.startsWith('+++') || line.startsWith('---') ? 'diff-file' : line.startsWith('+') ? 'diff-added' : line.startsWith('-') ? 'diff-removed' : line.startsWith('@@') ? 'diff-hunk' : ''}>{line || ' '}{'\n'}</span>)}</pre> : <p className="history-empty">These versions have the same resume text.</p>}</div>}
    {versions.length ? <div className="version-list">{versions.map((item, index) => <article className="version-row" key={item.id}>
      <span className={`timeline-dot ${index === 0 ? 'current' : ''}`} />
      <div className="version-main"><strong>{item.message}</strong><span>{new Date(item.createdAt).toLocaleString()}</span></div>
      <div className="version-actions">
        <button className="text-button" onClick={() => onSetSource(item.content)}>View in editor</button>
        <button className="text-button" disabled={busy} onClick={() => onCreateShare(item)}>Share with reviewer</button>
        <button className="text-button" disabled={busy || !variants.some(candidate => candidate.name !== item.branch)} title={variants.some(candidate => candidate.name !== item.branch) ? 'Preview this change in another variant' : 'Create another variant first'} onClick={() => onBeginApply(item)}>Apply to another variant</button>
        <button className="text-button" onClick={() => onRestore(item)}>Restore</button>
      </div>
    </article>)}</div> : <p className="history-empty">Your saved versions will appear here.</p>}
  </section>
}

type ShareProps = Pick<Props, 'shareLinks' | 'versions' | 'busy' | 'onRevokeShare'> & { hidden: boolean }
function ShareListPanel({ shareLinks, versions, busy, onRevokeShare, hidden }: ShareProps) {
  return <section className="history-panel panel share-list" hidden={hidden}><div className="history-title"><div><span className="eyebrow">REVIEWER ACCESS</span><h2>Active share links</h2></div></div>
    {shareLinks.length ? shareLinks.map(link => <div className="share-row" key={link.id}><span><strong>{versions.find(v => v.id === link.versionId)?.message ?? 'Saved version'}</strong><small>Expires {new Date(link.expiresAt).toLocaleString()} · {link.viewCount} views</small></span><button className="text-button" disabled={busy} onClick={() => onRevokeShare(link.id)}>Revoke link</button></div>) : <p className="history-empty">No active share links. Open History and choose Share on a saved version to create one.</p>}
    {shareLinks.length > 0 && <p className="analysis-disclaimer">Views count valid link opens, including repeat visits and automated previews. They are not unique visitors.</p>}
  </section>
}

type TailorProps = Pick<Props, 'head' | 'aiProvider' | 'aiModel' | 'aiApiKey' | 'aiModels' | 'aiCatalogAvailable' | 'aiManualModel' | 'aiModelsLoading' | 'aiProposal' | 'aiVariantName' | 'jobDescription' | 'busy' | 'onAiProviderChange' | 'onAiModelChange' | 'onAiApiKeyChange' | 'onAiManualModelChange' | 'onLoadAiModels' | 'onJobDescriptionChange' | 'onForgetAiKey' | 'onGenerateAiProposal' | 'onAiVariantNameChange' | 'onSaveAiProposal'> & { hidden: boolean }

function AiTailorPanel(props: TailorProps) {
  const { head, aiProvider, aiModel, aiApiKey, aiModels, aiCatalogAvailable, aiManualModel, aiModelsLoading, aiProposal, aiVariantName, jobDescription, busy, onAiProviderChange, onAiModelChange, onAiApiKeyChange, onAiManualModelChange, onLoadAiModels, onJobDescriptionChange, onForgetAiKey, onGenerateAiProposal, onAiVariantNameChange, onSaveAiProposal, hidden } = props
  return <section className="history-panel panel ai-panel" hidden={hidden}>
    <div className="history-title"><div><span className="eyebrow">BRING YOUR OWN KEY</span><h2>Tailor a variant with AI</h2></div></div>
    <p className="analysis-disclaimer">Your resume and job description are sent to the selected AI provider for this request. Resume Workspace does not save your key. Review the generated diff carefully; the AI can make mistakes or suggest unsupported claims. Only enter a key on localhost or an HTTPS deployment.</p>
    <div className="ai-controls"><label className="dialog-field">Provider<select value={aiProvider} onChange={event => onAiProviderChange(event.target.value)}>{aiProviders.map(([id, label]) => <option value={id} key={id}>{label}</option>)}</select></label>
      <label className="dialog-field">API key<input type="password" autoComplete="off" value={aiApiKey} onChange={event => onAiApiKeyChange(event.target.value)} maxLength={512} placeholder="Used for this session only" /></label>
      <div className="dialog-field ai-model-picker"><span>Model</span><div className="ai-model-row">{aiModels.length > 0 && !aiManualModel ? <select aria-label="Model" value={aiModel} onChange={event => event.target.value === '__manual__' ? onAiManualModelChange(true) : onAiModelChange(event.target.value)}>{aiModels.map(model => <option key={model.id} value={model.id}>{model.displayName} · {model.id}</option>)}<option value="__manual__">Enter a model ID manually…</option></select> : <input aria-label="Model ID" value={aiModel} onChange={event => onAiModelChange(event.target.value)} maxLength={160} placeholder="Load models or enter a model ID" />}{aiManualModel && aiModels.length > 0 && <button className="text-button" type="button" onClick={() => onAiManualModelChange(false)}>Choose from list</button>}<button className="button" type="button" disabled={aiModelsLoading || !aiApiKey.trim()} onClick={onLoadAiModels}>{aiModelsLoading ? 'Loading…' : 'Load models'}</button></div><small>{aiCatalogAvailable === false ? 'This provider has no model list API here. Enter its model ID manually.' : aiModels.length ? 'Choose a model from the provider or enter an ID manually.' : 'Model IDs vary by provider. Loading the list is optional; manual entry still works.'}</small></div>
    </div>
    <label className="analysis-job">Job description<textarea value={jobDescription} maxLength={50000} onChange={event => onJobDescriptionChange(event.target.value)} placeholder="Paste the role description. It is sent to the provider only when you request a proposal." /></label>
    <div className="ai-actions"><button className="button" type="button" onClick={onForgetAiKey}>Forget key and proposal</button><button className="button primary" disabled={busy || !aiApiKey.trim() || !aiModel.trim() || !jobDescription.trim() || !head} onClick={onGenerateAiProposal}>Generate proposal</button></div>
    {aiProposal && <div className="ai-proposal" aria-live="polite"><h3>Review proposal from {aiProviders.find(([id]) => id === aiProposal.provider)?.[1]} · {aiProposal.model}</h3><p>Nothing has been saved yet. The current variant stays unchanged. Review the text changes, then create a separate variant if you want to keep them.</p>{aiProposal.diff.trim() ? <pre className="ai-diff">{aiProposal.diff.split('\n').map((line, index) => <span key={index} className={line.startsWith('+') ? 'diff-added' : line.startsWith('-') ? 'diff-removed' : line.startsWith('@@') ? 'diff-hunk' : ''}>{line || ' '}{'\n'}</span>)}</pre> : <p>No text changes were proposed.</p>}<div className="ai-controls"><label className="dialog-field">Save as a new variant<input value={aiVariantName} maxLength={64} onChange={event => onAiVariantNameChange(event.target.value)} /></label></div><button className="button primary" disabled={busy || !aiVariantName.trim() || !aiProposal.diff.trim()} onClick={onSaveAiProposal}>Create variant and save proposal</button></div>}
  </section>
}

type AnalysisProps = Pick<Props, 'analysis' | 'busy' | 'onAnalyzeResume'> & { hidden: boolean }
function AnalysisPanel({ analysis, busy, onAnalyzeResume, hidden }: AnalysisProps) {
  return <section className="analysis-panel panel" hidden={hidden}><div className="history-title"><div><span className="eyebrow">READ-ONLY CHECKS</span><h2>ATS readiness (approximate)</h2></div><button className="button" disabled={busy} onClick={onAnalyzeResume}>Analyze current draft</button></div>
    <p className="analysis-disclaimer">These checks flag common readability and parsing concerns. They do not predict a specific employer’s ATS result or rank your application.</p>
    {analysis && <div className="analysis-results"><div className="readiness-list">{analysis.readiness.map(check => <article className="readiness-item" key={check.id}><span className={check.status === 'CHECKED' ? 'analysis-status checked' : 'analysis-status review'}>{check.status === 'CHECKED' ? '✓' : '!'}</span><div><strong>{check.title}</strong><p>{check.explanation}</p></div></article>)}</div>{analysis.jobMatch.totalTerms > 0 && <div className="job-match"><h3>Job description term coverage</h3><p>{analysis.jobMatch.matchedTerms} of {analysis.jobMatch.totalTerms} selected terms appear in this draft. This is a text comparison, not a suitability score.</p><div><strong>Found</strong><p>{analysis.jobMatch.matched.join(', ') || 'No selected terms found.'}</p></div><div><strong>Not found</strong><p>{analysis.jobMatch.missing.join(', ') || 'All selected terms appear.'}</p></div></div>}</div>}
  </section>
}
