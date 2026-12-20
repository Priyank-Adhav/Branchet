import { useEffect, useMemo, useState } from 'react'
import CodeMirror from '@uiw/react-codemirror'
import { oneDark } from '@codemirror/theme-one-dark'
import JSZip from 'jszip'

const API = import.meta.env.VITE_API_BASE ?? 'http://localhost:8080'
const starter = String.raw`\documentclass[11pt]{article}
\usepackage[margin=0.75in]{geometry}
\usepackage{enumitem}
\begin{document}
\begin{center}
{\LARGE Your Name}\\
Pune, India $\cdot$ email@example.com $\cdot$ github.com/you
\end{center}
\section*{Summary}
Backend engineer interested in reliable services and developer tools.
\section*{Experience}
\begin{itemize}[leftmargin=*]
  \item Built a service that improved request throughput by 30\%.
\end{itemize}
\section*{Education}
B.Tech Computer Science, University Name \hfill 2023--2027
\end{document}`

type Project = { id: string; name: string; defaultBranch: string }
type Version = { id: string; branch: string; message: string; createdAt: string; fileName: string; content: string }
type Variant = { name: string; head: string; default: boolean }
type Compile = { id: string; state: string; message: string }
type UserProfile = { email: string | null; displayName: string | null }
type ShareLink = { id: string; versionId: string; createdAt: string; expiresAt: string; viewCount: number }
type CsrfResponse = { token: string; headerName: string }
type ApplyPreview = {
  sourceVersionId: string
  sourceMessage: string
  sourceBranch: string
  targetBranch: string
  targetHead: string
  sourceDiff: string
  beforeContent: string | null
  afterContent: string | null
  canApply: boolean
  explanation: string
}
type MergeSegment = { conflict: boolean; content: string; baseContent: string | null; targetContent: string | null; sourceContent: string | null }
type MergePreview = {
  sourceBranch: string; targetBranch: string; sourceHead: string; targetHead: string; baseVersionId: string
  sourceMessage: string; targetContent: string; segments: MergeSegment[]; canMerge: boolean; explanation: string
}
type MergeChoice = 'base' | 'target' | 'source'
type AnalysisReport = { readiness: { id: string; title: string; status: string; explanation: string }[]; jobMatch: { matchedTerms: number; totalTerms: number; matched: string[]; missing: string[] } }
type AiProposal = { provider: string; model: string; sourceVariant: string; sourceHead: string; content: string; diff: string }
type AiModelOption = { id: string; displayName: string }
type AiModelCatalog = { provider: string; available: boolean; models: AiModelOption[] }
const aiProviders = [
  ['OPENAI', 'OpenAI'], ['GEMINI', 'Gemini'], ['ANTHROPIC', 'Anthropic'], ['OPENROUTER', 'OpenRouter'],
  ['GROQ', 'Groq'], ['DEEPSEEK', 'DeepSeek'], ['MISTRAL', 'Mistral'], ['TOGETHER', 'Together AI'],
  ['FIREWORKS', 'Fireworks AI'], ['CEREBRAS', 'Cerebras'], ['XAI', 'xAI'],
]

const csrfState: CsrfResponse = { token: '', headerName: 'X-CSRF-TOKEN' }

class ApiError extends Error {
  constructor(message: string, readonly status: number) { super(message) }
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const method = (init?.method ?? 'GET').toUpperCase()
  const headers = new Headers(init?.headers)
  if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method) && csrfState.token) {
    headers.set(csrfState.headerName, csrfState.token)
  }
  const response = await fetch(`${API}${path}`, {
    ...init,
    credentials: 'include',
    headers,
  })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new ApiError(body?.detail ?? body?.message ?? `Request failed (${response.status})`, response.status)
  }
  if (response.status === 204) return undefined as T
  return response.json()
}

async function apiText(path: string): Promise<string> {
  const response = await fetch(`${API}${path}`, { credentials: 'include' })
  if (!response.ok) throw new ApiError(`Request failed (${response.status})`, response.status)
  return response.text()
}

export default function App() {
  const [projects, setProjects] = useState<Project[]>([])
  const [project, setProject] = useState<Project | null>(null)
  const [variants, setVariants] = useState<Variant[]>([])
  const [variant, setVariant] = useState('main')
  const [versions, setVersions] = useState<Version[]>([])
  const [compareBefore, setCompareBefore] = useState('')
  const [compareAfter, setCompareAfter] = useState('')
  const [versionDiff, setVersionDiff] = useState<string | null>(null)
  const [applySource, setApplySource] = useState<Version | null>(null)
  const [applyTarget, setApplyTarget] = useState('')
  const [applyPreview, setApplyPreview] = useState<ApplyPreview | null>(null)
  const [applyMessage, setApplyMessage] = useState('')
  const [mergeOpen, setMergeOpen] = useState(false)
  const [mergeSource, setMergeSource] = useState('')
  const [mergeTarget, setMergeTarget] = useState('')
  const [mergePreview, setMergePreview] = useState<MergePreview | null>(null)
  const [mergeChoices, setMergeChoices] = useState<Record<number, MergeChoice>>({})
  const [mergeMessage, setMergeMessage] = useState('Merged variant changes')
  const [source, setSource] = useState(starter)
  const [projectName, setProjectName] = useState('My resume')
  const [versionMessage, setVersionMessage] = useState('Updated resume')
  const [jobDescription, setJobDescription] = useState('')
  const [analysis, setAnalysis] = useState<AnalysisReport | null>(null)
  const [aiProvider, setAiProvider] = useState('OPENAI')
  const [aiModel, setAiModel] = useState('')
  const [aiApiKey, setAiApiKey] = useState('')
  const [aiModels, setAiModels] = useState<AiModelOption[]>([])
  const [aiCatalogAvailable, setAiCatalogAvailable] = useState<boolean | null>(null)
  const [aiManualModel, setAiManualModel] = useState(false)
  const [aiModelsLoading, setAiModelsLoading] = useState(false)
  const [aiProposal, setAiProposal] = useState<AiProposal | null>(null)
  const [aiVariantName, setAiVariantName] = useState('ai-tailored')
  const shareToken = new URLSearchParams(window.location.search).get('share')
  const [shareLinks, setShareLinks] = useState<ShareLink[]>([])
  const [shareDialog, setShareDialog] = useState(false)
  const [createdShareUrl, setCreatedShareUrl] = useState('')
  const [newVariant, setNewVariant] = useState('')
  const [compile, setCompile] = useState<Compile | null>(null)
  const [pdfUrl, setPdfUrl] = useState<string | null>(null)
  const [user, setUser] = useState<UserProfile | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const head = variants.find(item => item.name === variant)?.head ?? ''
  const signInError = new URLSearchParams(window.location.search).has('authError')
    ? 'Google sign-in could not be completed. Check the OAuth client setup and try again.'
    : ''

  async function refreshProjects() {
    const rows = await api<Project[]>('/api/projects')
    setProjects(rows)
    if (!project && rows.length) setProject(rows[0])
  }

  async function refreshProject(target = project, targetVariant = variant) {
    if (!target) return
    const [variantRows, history] = await Promise.all([
      api<Variant[]>(`/api/projects/${target.id}/variants`),
      api<Version[]>(`/api/projects/${target.id}/variants/${encodeURIComponent(targetVariant)}/versions`),
    ])
    setVariants(variantRows)
    setVersions(history)
    if (history[0]) setSource(history[0].content)
    else setSource(starter)
  }

  useEffect(() => {
    async function loadSession() {
      if (shareToken) {
        window.location.replace(`${API}/api/shared/${encodeURIComponent(shareToken)}`)
        return
      }
      try {
        const csrf = await api<CsrfResponse>('/api/auth/csrf')
        csrfState.token = csrf.token
        csrfState.headerName = csrf.headerName
        const profile = await api<UserProfile>('/api/auth/me')
        setUser(profile)
        await refreshProjects()
      } catch (e) {
        if (!(e instanceof ApiError) || e.status !== 401) {
          setError(e instanceof Error ? e.message : 'Could not connect to the workspace.')
        }
      } finally {
        setAuthLoading(false)
      }
    }
    loadSession()
  }, [])
  useEffect(() => { if (project) refreshProject(project, variant).catch(e => setError(e.message)) }, [project?.id, variant])
  useEffect(() => { setAiProposal(null) }, [project?.id, variant])
  useEffect(() => {
    if (!project || shareToken) return
    api<ShareLink[]>(`/api/projects/${project.id}/shares`).then(setShareLinks).catch(e => setError(e.message))
  }, [project?.id, shareToken])
  useEffect(() => {
    if (versions.length >= 2) {
      setCompareBefore(versions[1].id)
      setCompareAfter(versions[0].id)
    } else {
      setCompareBefore('')
      setCompareAfter('')
    }
    setVersionDiff(null)
  }, [versions])
  useEffect(() => {
    if (!compile || ['SUCCEEDED', 'FAILED', 'TIMED_OUT'].includes(compile.state)) return
    const timer = window.setInterval(() => {
      api<Compile>(`/api/compiles/${compile.id}`).then(setCompile).catch(e => setError(e.message))
    }, 1200)
    return () => window.clearInterval(timer)
  }, [compile?.id, compile?.state])
  useEffect(() => {
    if (compile?.state !== 'SUCCEEDED') {
      setPdfUrl(null)
      return
    }
    let active = true
    let objectUrl: string | null = null
    setPdfUrl(null)
    fetch(`${API}/api/compiles/${compile.id}/pdf`, { credentials: 'include' })
      .then(async response => {
        if (!response.ok) {
          const body = await response.json().catch(() => null)
          throw new Error(body?.detail ?? `Could not load the PDF (HTTP ${response.status}).`)
        }
        return response.blob()
      })
      .then(blob => {
        if (!active) return
        objectUrl = URL.createObjectURL(blob)
        setPdfUrl(objectUrl)
      })
      .catch(reason => {
        if (active) setError(reason instanceof Error ? reason.message : 'Could not load the PDF preview.')
      })
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [compile?.id, compile?.state])
  useEffect(() => {
    if (!applySource) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setApplySource(null)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [applySource])
  useEffect(() => {
    if (!mergeOpen) return
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setMergeOpen(false) }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [mergeOpen])

  const previewDocument = useMemo(() => {
    const escaped = source.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    return `<!doctype html><html><head><style>body{font:14px/1.5 Georgia,serif;color:#222;padding:36px;white-space:pre-wrap}pre{white-space:pre-wrap}</style></head><body><pre>${escaped}</pre></body></html>`
  }, [source])

  async function action(work: () => Promise<void>): Promise<boolean> {
    setBusy(true); setError('')
    try { await work(); return true } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong.'); return false }
    finally { setBusy(false) }
  }

  async function createProject() {
    await action(async () => {
      const created = await api<Project>('/api/projects', { method: 'POST', body: JSON.stringify({ name: projectName }) })
      setProjects(rows => [created, ...rows]); setProject(created); setVariant('main'); setVersions([]); setSource(starter)
    })
  }

  async function saveVersion() {
    if (!project) return
    await action(async () => {
      await api<Version>(`/api/projects/${project.id}/versions`, { method: 'POST', body: JSON.stringify({
        branch: variant, idempotencyKey: crypto.randomUUID(), message: versionMessage,
        fileName: 'main.tex', content: source, expectedHead: head,
      }) })
      await refreshProject()
    })
  }

  async function createVariant() {
    if (!project || !newVariant.trim()) return
    await action(async () => {
      await api(`/api/projects/${project.id}/variants`, { method: 'POST', body: JSON.stringify({
        name: newVariant.trim(), fromVariant: variant, expectedHead: head,
      }) })
      setNewVariant(''); await refreshProject(project, variant)
      setVariant(newVariant.trim())
    })
  }

  async function compileSource() {
    await action(async () => {
      const job = await api<Compile>('/api/compiles', { method: 'POST', body: JSON.stringify({ source, engine: 'PDFLATEX' }) })
      setCompile(job)
    })
  }

  async function signOut() {
    await action(async () => {
      await api<void>('/api/auth/logout', { method: 'POST' })
      csrfState.token = ''
      setUser(null)
      setProject(null)
      setProjects([])
      setAiApiKey('')
      setAiModels([])
      setAiCatalogAvailable(null)
      setAiManualModel(false)
      setAiModel('')
      setAiProposal(null)
    })
  }

  async function restore(version: Version) {
    if (!project) return
    await action(async () => {
      await api(`/api/projects/${project.id}/versions/${version.id}/restore`, { method: 'POST', body: JSON.stringify({
        branch: variant, idempotencyKey: crypto.randomUUID(), expectedHead: head,
      }) })
      await refreshProject()
    })
  }

  async function compareVersions() {
    if (!project || !compareBefore || !compareAfter || compareBefore === compareAfter) return
    await action(async () => {
      const diff = await apiText(`/api/projects/${project.id}/versions/${compareBefore}/compare/${compareAfter}`)
      setVersionDiff(diff)
    })
  }

  function chooseCompareBefore(versionId: string) {
    const beforeIndex = versions.findIndex(item => item.id === versionId)
    const afterIndex = versions.findIndex(item => item.id === compareAfter)
    setCompareBefore(versionId)
    if (afterIndex >= beforeIndex) setCompareAfter(versions[beforeIndex - 1].id)
    setVersionDiff(null)
  }

  function chooseCompareAfter(versionId: string) {
    const afterIndex = versions.findIndex(item => item.id === versionId)
    const beforeIndex = versions.findIndex(item => item.id === compareBefore)
    setCompareAfter(versionId)
    if (afterIndex >= beforeIndex) setCompareBefore(versions[afterIndex + 1].id)
    setVersionDiff(null)
  }

  function beginApply(version: Version) {
    const targets = variants.filter(item => item.name !== version.branch)
    if (targets.length === 0) {
      setError('Create another variant before applying a change elsewhere.')
      return
    }
    setError('')
    setApplySource(version)
    setApplyTarget(targets[0].name)
    setApplyMessage(`Applied: ${version.message}`.slice(0, 200))
    setApplyPreview(null)
  }

  async function previewChange() {
    if (!project || !applySource || !applyTarget) return
    const succeeded = await action(async () => {
      const query = new URLSearchParams({ sourceVariant: applySource.branch, targetVariant: applyTarget })
      const preview = await api<ApplyPreview>(
        `/api/projects/${project.id}/versions/${applySource.id}/apply-preview?${query.toString()}`)
      setApplyPreview(preview)
    })
    if (!succeeded) setApplyPreview(null)
  }

  async function confirmApply() {
    if (!project || !applySource || !applyPreview?.canApply) return
    const succeeded = await action(async () => {
      await api<Version>(`/api/projects/${project.id}/versions/${applySource.id}/apply`, {
        method: 'POST',
        body: JSON.stringify({
          sourceBranch: applySource.branch,
          targetBranch: applyTarget,
          idempotencyKey: crypto.randomUUID(),
          expectedTargetHead: applyPreview.targetHead,
          message: applyMessage,
        }),
      })
    })
    if (succeeded) {
      setApplySource(null)
      setApplyPreview(null)
      setVariant(applyTarget)
    } else setApplyPreview(null)
  }

  function beginMerge() {
    const candidate = variants.find(item => item.name !== variant)
    if (!candidate) return
    if (versions[0] && versions[0].content !== source) {
      setError('Save your current edits as a version before merging. Merging uses saved versions, so your draft stays safe.')
      return
    }
    setError('')
    setMergeSource(candidate.name)
    setMergeTarget(variant)
    setMergeMessage(`Merged ${candidate.name} into ${variant}`.slice(0, 200))
    setMergePreview(null)
    setMergeChoices({})
    setMergeOpen(true)
  }

  async function previewMerge() {
    if (!project || !mergeSource || !mergeTarget || mergeSource === mergeTarget) return
    const succeeded = await action(async () => {
      const query = new URLSearchParams({ sourceVariant: mergeSource, targetVariant: mergeTarget })
      const preview = await api<MergePreview>(`/api/projects/${project.id}/merge-preview?${query.toString()}`)
      setMergePreview(preview)
      setMergeChoices(Object.fromEntries(preview.segments.map((segment, index) => [index, 'target' as MergeChoice])))
    })
    if (!succeeded) setMergePreview(null)
  }

  const resolvedMergeContent = useMemo(() => mergePreview?.segments.map((segment, index) => {
    if (!segment.conflict) return segment.content
    const choice = mergeChoices[index] ?? 'target'
    if (choice === 'base') return segment.baseContent ?? ''
    if (choice === 'source') return segment.sourceContent ?? ''
    return segment.targetContent ?? ''
  }).join('') ?? '', [mergePreview, mergeChoices])

  async function confirmMerge() {
    if (!project || !mergePreview?.canMerge) return
    const succeeded = await action(async () => {
      await api<Version>(`/api/projects/${project.id}/merge`, {
        method: 'POST',
        body: JSON.stringify({
          sourceBranch: mergeSource,
          targetBranch: mergeTarget,
          idempotencyKey: crypto.randomUUID(),
          expectedSourceHead: mergePreview.sourceHead,
          expectedTargetHead: mergePreview.targetHead,
          message: mergeMessage,
          resolvedContent: resolvedMergeContent,
        }),
      })
    })
    if (succeeded) {
      setMergeOpen(false)
      setMergePreview(null)
      await action(async () => {
        await refreshProject(project, mergeTarget)
        setVariant(mergeTarget)
      })
    } else setMergePreview(null)
  }

  async function exportZip() {
    const zip = new JSZip()
    zip.file('main.tex', source)
    const blob = await zip.generateAsync({ type: 'blob' })
    const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = 'resume.zip'; link.click()
    URL.revokeObjectURL(link.href)
  }

  async function analyzeResume() {
    if (!project) return
    await action(async () => {
      const report = await api<AnalysisReport>(`/api/projects/${project.id}/analysis`, {
        method: 'POST', body: JSON.stringify({ source, jobDescription }),
      })
      setAnalysis(report)
    })
  }

  async function generateAiProposal() {
    if (!project || !head) {
      setError('Save this variant once before requesting an AI proposal.')
      return
    }
    await action(async () => {
      const proposal = await api<AiProposal>(`/api/projects/${project.id}/ai/proposals`, {
        method: 'POST',
        body: JSON.stringify({ provider: aiProvider, model: aiModel, apiKey: aiApiKey,
          sourceVariant: variant, expectedHead: head, source, jobDescription }),
      })
      setAiProposal(proposal)
      setAiVariantName(`${variant}-ai-tailored`.slice(0, 64))
    })
  }

  async function loadAiModels() {
    if (!aiApiKey.trim()) return
    setAiModelsLoading(true)
    setError('')
    try {
      const catalog = await api<AiModelCatalog>('/api/ai/models', {
        method: 'POST', body: JSON.stringify({ provider: aiProvider, apiKey: aiApiKey }),
      })
      setAiModels(catalog.models)
      setAiCatalogAvailable(catalog.available)
      setAiManualModel(catalog.models.length === 0)
      if (catalog.models.length && !catalog.models.some(model => model.id === aiModel)) setAiModel(catalog.models[0].id)
    } catch (e) {
      setAiModels([])
      setAiCatalogAvailable(null)
      setError(e instanceof Error ? e.message : 'Could not load models from this provider.')
    } finally {
      setAiModelsLoading(false)
    }
  }

  async function saveAiProposal() {
    if (!project || !aiProposal || !aiVariantName.trim()) return
    const name = aiVariantName.trim()
    if (variants.some(item => item.name.toLowerCase() === name.toLowerCase())) {
      setError('A variant with that name already exists. Choose another name.')
      return
    }
    await action(async () => {
      const created = await api<Variant>(`/api/projects/${project.id}/variants`, { method: 'POST', body: JSON.stringify({
        name, fromVariant: aiProposal.sourceVariant, expectedHead: aiProposal.sourceHead,
      }) })
      await api<Version>(`/api/projects/${project.id}/versions`, { method: 'POST', body: JSON.stringify({
        branch: name, idempotencyKey: crypto.randomUUID(), message: `AI proposal for ${aiProposal.model}`.slice(0, 200),
        fileName: 'main.tex', content: aiProposal.content, expectedHead: created.head,
      }) })
      await refreshProject(project, name)
      setVariant(name)
      setAiProposal(null)
      setAiApiKey('')
    })
  }

  async function createShare(version: Version) {
    if (!project) return
    await action(async () => {
      let compile = await api<Compile>('/api/compiles', {
        method: 'POST', body: JSON.stringify({ source: version.content, engine: 'PDFLATEX' }),
      })
      for (let attempt = 0; attempt < 180 && !['SUCCEEDED', 'FAILED', 'TIMED_OUT'].includes(compile.state); attempt++) {
        await new Promise(resolve => window.setTimeout(resolve, 1000))
        compile = await api<Compile>(`/api/compiles/${compile.id}`)
      }
      if (compile.state !== 'SUCCEEDED') throw new Error(compile.message || 'The saved version could not be compiled for sharing.')
      const created = await api<{ id: string; token: string; versionId: string; expiresAt: string }>(`/api/projects/${project.id}/shares`, {
        method: 'POST', body: JSON.stringify({ versionId: version.id, compileId: compile.id, expiresInDays: 7 }),
      })
      setCreatedShareUrl(`${API}/api/shared/${encodeURIComponent(created.token)}`)
      setShareDialog(true)
      setShareLinks(await api<ShareLink[]>(`/api/projects/${project.id}/shares`))
    })
  }

  async function revokeShare(id: string) {
    if (!project) return
    await action(async () => {
      await api<void>(`/api/projects/${project.id}/shares/${id}`, { method: 'DELETE' })
      setShareLinks(await api<ShareLink[]>(`/api/projects/${project.id}/shares`))
    })
  }

  if (shareToken) return null
  if (authLoading) return <main className="app-shell"><section className="empty-project"><h2>Checking your session…</h2></section></main>
  if (!user) return <main className="app-shell login-shell">
    <header className="topbar"><a className="brand" href="#"><span className="brand-mark">R</span> RESUME WORKSPACE</a></header>
    <section className="empty-project login-card">
      <div className="empty-icon">✳</div>
      <h2>Your resumes, private to you.</h2>
      <p>Sign in with Google to create a workspace and keep your versions together.</p>
      {(error || signInError) && <div className="error-banner" role="alert">{error || signInError}</div>}
      <a className="button primary google-sign-in" href={`${API}/oauth2/authorization/google`}>Continue with Google</a>
      <span className="login-note">Google sign-in · no password stored here</span>
    </section>
  </main>

  return <main className="app-shell">
    <header className="topbar">
      <a className="brand" href="#"><span className="brand-mark">R</span> RESUME WORKSPACE</a>
      <div className="top-meta"><span className="live-dot" /> {user.email ?? 'SIGNED IN'} <button className="text-button" onClick={signOut} disabled={busy}>Sign out</button></div>
    </header>
    <div className="workspace-heading">
      <div><div className="eyebrow">YOUR WORKSPACE <span>/</span> EDITOR</div><h1>{project?.name ?? 'Build a resume that moves you forward.'}</h1><p>Write in LaTeX. Keep every version. Shape it for the role you want.</p></div>
      <div className="heading-actions"><button className="button quiet" onClick={exportZip}>↓ Export .zip</button><button className="button primary" disabled={!project || busy} onClick={saveVersion}>Save version <span>↗</span></button></div>
    </div>
    {!project && <section className="empty-project"><div className="empty-icon">✳</div><h2>Start with a clean page.</h2><p>Create a resume workspace, then edit, preview, and save versions here.</p><div className="create-row"><input value={projectName} onChange={e => setProjectName(e.target.value)} aria-label="Project name"/><button className="button primary" disabled={busy} onClick={createProject}>Create workspace</button></div></section>}
    {project && <>
      <nav className="toolbar">
        <div className="variant-control"><span className="toolbar-label">VARIANT</span><select value={variant} onChange={e => setVariant(e.target.value)}>{variants.map(item => <option key={item.name}>{item.name}</option>)}</select><span className="branch-icon">⑂</span></div>
        <span className="divider" />
        <div className="variant-create"><input placeholder="New variant name" value={newVariant} onChange={e => setNewVariant(e.target.value)} /><button onClick={createVariant} disabled={busy || !newVariant.trim()}>+ Create variant</button></div>
        <div className="toolbar-right"><span className="saved-indicator"><i/> {head ? 'Versioned' : 'Unsaved draft'}</span><button className="button compile" onClick={compileSource} disabled={busy}>▻ Compile PDF</button></div>
      </nav>
      {error && <div className="error-banner" role="alert">{error}<button onClick={() => setError('')}>×</button></div>}
      <section className="editor-grid">
        <div className="editor-panel panel">
          <div className="panel-head"><div><span className="file-icon">▤</span><strong>main.tex</strong><span className="file-badge">LaTeX</span></div><span className="panel-subtle">{source.length.toLocaleString()} characters</span></div>
          <CodeMirror value={source} height="580px" theme={oneDark} onChange={value => { setSource(value); setAiProposal(null) }} basicSetup={{ lineNumbers: true, foldGutter: true, highlightActiveLine: true }} />
          <div className="save-row"><input aria-label="Version message" value={versionMessage} onChange={e => setVersionMessage(e.target.value)} /><button onClick={saveVersion} disabled={busy}>Save version</button></div>
        </div>
        <div className="preview-panel panel">
          <div className="panel-head"><div><strong>Live preview</strong><span className="preview-dot"/></div><span className="panel-subtle">A4 · 100%</span></div>
          {compile?.state === 'SUCCEEDED' ? pdfUrl
            ? <iframe className="pdf-frame" title="Compiled resume preview" src={pdfUrl} />
            : <div className="pdf-loading" role="status">Loading your private PDF preview…</div>
            : <iframe className="text-preview" title="Source preview" srcDoc={previewDocument} />}
          <div className="compile-status">{compile ? <><span className={compile.state === 'FAILED' ? 'status-bad' : 'status-good'}>● {compile.state}</span><span>{compile.message}</span></> : <><span className="status-good">● READY</span><span>Compile to view your typeset PDF</span></>}</div>
        </div>
      </section>
      <section className="history-panel panel">
        <div className="history-title"><div><span className="eyebrow">YOUR PROGRESS</span><h2>Version history</h2></div><div className="history-actions">{variants.length > 1 && <button className="button" disabled={busy} onClick={beginMerge}>Merge variants</button>}<span className="history-count">{versions.length} SAVED</span></div></div>
        {versions.length >= 2 && <div className="compare-tools">
          <div className="compare-selects">
            <label>Before<select value={compareBefore} onChange={event => chooseCompareBefore(event.target.value)}>
              {versions.slice(1).map(item => <option key={item.id} value={item.id}>{item.message} · {new Date(item.createdAt).toLocaleString()}</option>)}
            </select></label>
            <span aria-hidden="true">→</span>
            <label>After<select value={compareAfter} onChange={event => chooseCompareAfter(event.target.value)}>
              {versions.slice(0, -1).map(item => <option key={item.id} value={item.id}>{item.message} · {new Date(item.createdAt).toLocaleString()}</option>)}
            </select></label>
          </div>
          <button className="button" disabled={busy || !compareBefore || !compareAfter || compareBefore === compareAfter} onClick={compareVersions}>Compare versions</button>
        </div>}
        {versionDiff !== null && <div className="diff-viewer" aria-label="Text changes between selected versions">
          <div className="diff-legend"><span>Removed from “Before”</span><span>Added in “After”</span></div>
          {versionDiff.trim() ? <pre>{versionDiff.split('\n')
            .filter(line => !line.startsWith('diff --git ') && !line.startsWith('index '))
            .map((line, index) => <span key={index} className={line.startsWith('+++') || line.startsWith('---') ? 'diff-file' : line.startsWith('+') ? 'diff-added' : line.startsWith('-') ? 'diff-removed' : line.startsWith('@@') ? 'diff-hunk' : ''}>{line || ' '}{'\n'}</span>)}</pre>
            : <p className="history-empty">These versions have the same resume text.</p>}
        </div>}
        {versions.length ? <div className="version-list">{versions.map((item, index) => <article className="version-row" key={item.id}>
          <span className={`timeline-dot ${index === 0 ? 'current' : ''}`} />
          <div className="version-main"><strong>{item.message}</strong><span>{new Date(item.createdAt).toLocaleString()}</span></div>
          <button className="text-button" onClick={() => setSource(item.content)}>Open</button>
          <button className="text-button" disabled={busy} onClick={() => createShare(item)}>Share with reviewer</button>
          <button className="text-button" disabled={busy || !variants.some(candidate => candidate.name !== item.branch)}
            title={variants.some(candidate => candidate.name !== item.branch) ? 'Preview this change in another variant' : 'Create another variant first'}
            onClick={() => beginApply(item)}>Use in another variant</button>
          <button className="text-button" onClick={() => restore(item)}>Restore</button>
        </article>)}</div> : <p className="history-empty">Your saved versions will appear here.</p>}
      </section>
      {shareLinks.length > 0 && <section className="history-panel panel share-list"><div className="history-title"><div><span className="eyebrow">REVIEWER ACCESS</span><h2>Active share links</h2></div></div>
        {shareLinks.map(link => <div className="share-row" key={link.id}><span><strong>{versions.find(v => v.id === link.versionId)?.message ?? 'Saved version'}</strong><small>Expires {new Date(link.expiresAt).toLocaleString()} · {link.viewCount} views</small></span><button className="text-button" disabled={busy} onClick={() => revokeShare(link.id)}>Revoke link</button></div>)}
        <p className="analysis-disclaimer">Views count valid link opens, including repeat visits and automated previews. They are not unique visitors.</p>
      </section>}
      <section className="history-panel panel ai-panel">
        <div className="history-title"><div><span className="eyebrow">BRING YOUR OWN KEY</span><h2>Tailor a variant with AI</h2></div></div>
        <p className="analysis-disclaimer">Your resume and job description are sent to the selected AI provider for this request. Resume Workspace does not save your key. Review the generated diff carefully; the AI can make mistakes or suggest unsupported claims. Only enter a key on localhost or an HTTPS deployment.</p>
        <div className="ai-controls">
          <label className="dialog-field">Provider<select value={aiProvider} onChange={event => { setAiProvider(event.target.value); setAiApiKey(''); setAiModels([]); setAiCatalogAvailable(null); setAiManualModel(false); setAiModel(''); setAiProposal(null) }}>
            {aiProviders.map(([id, label]) => <option value={id} key={id}>{label}</option>)}
          </select></label>
          <label className="dialog-field">API key<input type="password" autoComplete="off" value={aiApiKey} onChange={event => { setAiApiKey(event.target.value); setAiModels([]); setAiCatalogAvailable(null); setAiManualModel(false); setAiModel(''); setAiProposal(null) }} maxLength={512} placeholder="Used for this session only" /></label>
          <div className="dialog-field ai-model-picker"><span>Model</span><div className="ai-model-row">
            {aiModels.length > 0 && !aiManualModel ? <select aria-label="Model" value={aiModel} onChange={event => { if (event.target.value === '__manual__') setAiManualModel(true); else setAiModel(event.target.value); setAiProposal(null) }}>
              {aiModels.map(model => <option key={model.id} value={model.id}>{model.displayName} · {model.id}</option>)}
              <option value="__manual__">Enter a model ID manually…</option>
            </select> : <input aria-label="Model ID" value={aiModel} onChange={event => { setAiModel(event.target.value); setAiProposal(null) }} maxLength={160} placeholder="Load models or enter a model ID" />}
            {aiManualModel && aiModels.length > 0 && <button className="text-button" type="button" onClick={() => setAiManualModel(false)}>Choose from list</button>}
            <button className="button" type="button" disabled={aiModelsLoading || !aiApiKey.trim()} onClick={loadAiModels}>{aiModelsLoading ? 'Loading…' : 'Load models'}</button>
          </div><small>{aiCatalogAvailable === false ? 'This provider has no model list API here. Enter its model ID manually.' : aiModels.length ? 'Choose a model from the provider or enter an ID manually.' : 'Model IDs vary by provider. Loading the list is optional; manual entry still works.'}</small></div>
        </div>
        <label className="analysis-job">Job description<textarea value={jobDescription} maxLength={50000} onChange={event => { setJobDescription(event.target.value); setAiProposal(null) }} placeholder="Paste the role description. It is sent to the provider only when you request a proposal." /></label>
        <div className="ai-actions"><button className="button" type="button" onClick={() => { setAiApiKey(''); setAiModels([]); setAiCatalogAvailable(null); setAiManualModel(false); setAiModel(''); setAiProposal(null) }}>Forget key and proposal</button>
          <button className="button primary" disabled={busy || !aiApiKey.trim() || !aiModel.trim() || !jobDescription.trim() || !head} onClick={generateAiProposal}>Generate proposal</button></div>
        {aiProposal && <div className="ai-proposal" aria-live="polite">
          <h3>Review proposal from {aiProviders.find(([id]) => id === aiProposal.provider)?.[1]} · {aiProposal.model}</h3>
          <p>Nothing has been saved yet. The current variant stays unchanged. Review the text changes, then create a separate variant if you want to keep them.</p>
          {aiProposal.diff.trim() ? <pre className="ai-diff">{aiProposal.diff.split('\n').map((line, index) => <span key={index} className={line.startsWith('+') ? 'diff-added' : line.startsWith('-') ? 'diff-removed' : line.startsWith('@@') ? 'diff-hunk' : ''}>{line || ' '}{'\n'}</span>)}</pre> : <p>No text changes were proposed.</p>}
          <div className="ai-controls"><label className="dialog-field">Save as a new variant<input value={aiVariantName} maxLength={64} onChange={event => setAiVariantName(event.target.value)} /></label></div>
          <button className="button primary" disabled={busy || !aiVariantName.trim() || !aiProposal.diff.trim()} onClick={saveAiProposal}>Create variant and save proposal</button>
        </div>}
      </section>
      <section className="analysis-panel panel">
        <div className="history-title"><div><span className="eyebrow">READ-ONLY CHECKS</span><h2>ATS readiness (approximate)</h2></div><button className="button" disabled={busy} onClick={analyzeResume}>Analyze current draft</button></div>
        <p className="analysis-disclaimer">These checks flag common readability and parsing concerns. They do not predict a specific employer’s ATS result or rank your application.</p>
        {analysis && <div className="analysis-results">
          <div className="readiness-list">{analysis.readiness.map(check => <article className="readiness-item" key={check.id}><span className={check.status === 'CHECKED' ? 'analysis-status checked' : 'analysis-status review'}>{check.status === 'CHECKED' ? '✓' : '!'}</span><div><strong>{check.title}</strong><p>{check.explanation}</p></div></article>)}</div>
          {analysis.jobMatch.totalTerms > 0 && <div className="job-match"><h3>Job description term coverage</h3><p>{analysis.jobMatch.matchedTerms} of {analysis.jobMatch.totalTerms} selected terms appear in this draft. This is a text comparison, not a suitability score.</p>
            <div><strong>Found</strong><p>{analysis.jobMatch.matched.join(', ') || 'No selected terms found.'}</p></div><div><strong>Not found</strong><p>{analysis.jobMatch.missing.join(', ') || 'All selected terms appear.'}</p></div>
          </div>}
        </div>}
      </section>
      {applySource && <div className="dialog-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setApplySource(null) }}>
        <section className="apply-dialog" role="dialog" aria-modal="true" aria-labelledby="apply-dialog-title">
          <div className="dialog-heading"><div><span className="eyebrow">REVIEW BEFORE SAVING</span><h2 id="apply-dialog-title">Use a saved change elsewhere</h2></div>
            <button className="text-button dialog-close" aria-label="Close" onClick={() => setApplySource(null)}>×</button></div>
          <p>This copies the change from <strong>{applySource.message}</strong> in <strong>{applySource.branch}</strong> into another variant as a new version. The original variant stays unchanged.</p>
          <label className="dialog-field">Add this change to
            <select autoFocus value={applyTarget} onChange={event => { setApplyTarget(event.target.value); setApplyPreview(null) }}>
              {variants.filter(item => item.name !== applySource.branch).map(item => <option key={item.name} value={item.name}>{item.name}</option>)}
            </select>
          </label>
          <button className="button" disabled={busy || !applyTarget} onClick={previewChange}>Preview impact</button>
          {error && <div className="error-banner dialog-error" role="alert">{error}</div>}
          {applyPreview && <div className="apply-preview">
            {applyPreview.explanation && <div className={applyPreview.canApply ? 'preview-note' : 'preview-warning'} role="status">{applyPreview.explanation}</div>}
            {applyPreview.canApply && <p className="preview-note">Nothing has been saved yet. Confirming will add one new version to <strong>{applyTarget}</strong>.</p>}
            {applyPreview.sourceDiff && <details open className="source-change"><summary>Change being copied</summary>
              <pre>{applyPreview.sourceDiff.split('\n').filter(line => !line.startsWith('diff --git ') && !line.startsWith('index ')).map((line, index) => <span key={index} className={line.startsWith('+++') || line.startsWith('---') ? 'diff-file' : line.startsWith('+') ? 'diff-added' : line.startsWith('-') ? 'diff-removed' : line.startsWith('@@') ? 'diff-hunk' : ''}>{line || ' '}{'\n'}</span>)}</pre>
            </details>}
            {applyPreview.canApply && applyPreview.beforeContent !== null && applyPreview.afterContent !== null && <div className="apply-result-grid">
              <div><h3>Current {applyTarget}</h3><pre>{applyPreview.beforeContent}</pre></div>
              <div><h3>After applying</h3><pre>{applyPreview.afterContent}</pre></div>
            </div>}
            {applyPreview.canApply && <label className="dialog-field">Version note
              <input value={applyMessage} maxLength={200} onChange={event => setApplyMessage(event.target.value)} />
            </label>}
          </div>}
          <div className="dialog-actions"><button className="button" onClick={() => setApplySource(null)}>Cancel</button>
            {applyPreview?.canApply && <button className="button primary" disabled={busy || !applyMessage.trim()} onClick={confirmApply}>Apply change and save version</button>}
          </div>
        </section>
      </div>}
      {mergeOpen && <div className="dialog-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setMergeOpen(false) }}>
        <section className="apply-dialog" role="dialog" aria-modal="true" aria-labelledby="merge-dialog-title">
          <div className="dialog-heading"><div><span className="eyebrow">REVIEW BEFORE SAVING</span><h2 id="merge-dialog-title">Combine two variants</h2></div>
            <button className="text-button dialog-close" aria-label="Close" onClick={() => setMergeOpen(false)}>×</button></div>
          <p>Bring changes from one variant into another. The source stays unchanged; the selected target gets one new version after you review the combined text.</p>
          <div className="merge-direction">
            <label className="dialog-field">Bring changes from
              <select value={mergeSource} onChange={event => { setMergeSource(event.target.value); setMergePreview(null) }}>
                {variants.filter(item => item.name !== mergeTarget).map(item => <option key={item.name} value={item.name}>{item.name}</option>)}
              </select>
            </label>
            <span aria-hidden="true">→</span>
            <label className="dialog-field">Add them to
              <select value={mergeTarget} onChange={event => { setMergeTarget(event.target.value); setMergePreview(null) }}>
                {variants.filter(item => item.name !== mergeSource).map(item => <option key={item.name} value={item.name}>{item.name}</option>)}
              </select>
            </label>
          </div>
          <button className="button" disabled={busy || !mergeSource || !mergeTarget} onClick={previewMerge}>Preview combined resume</button>
          {error && <div className="error-banner dialog-error" role="alert">{error}</div>}
          {mergePreview && <div className="apply-preview">
            <div className={mergePreview.canMerge ? 'preview-note' : 'preview-warning'} role="status">{mergePreview.explanation}</div>
            {mergePreview.canMerge && mergePreview.segments.map((segment, index) => segment.conflict && <fieldset className="merge-conflict" key={index}>
              <legend>These lines changed in both variants</legend>
              <label>Keep
                <select value={mergeChoices[index] ?? 'target'} onChange={event => setMergeChoices(current => ({ ...current, [index]: event.target.value as MergeChoice }))}>
                  <option value="target">Text from {mergeTarget}</option><option value="source">Text from {mergeSource}</option><option value="base">Original text</option>
                </select>
              </label>
              <div className="merge-conflict-columns"><div><h3>Original</h3><pre>{segment.baseContent}</pre></div><div><h3>{mergeTarget}</h3><pre>{segment.targetContent}</pre></div><div><h3>{mergeSource}</h3><pre>{segment.sourceContent}</pre></div></div>
            </fieldset>)}
            {mergePreview.canMerge && <>
              <p className="preview-note">Nothing has been saved yet. Review the combined text below. Confirming creates one new version in <strong>{mergeTarget}</strong>.</p>
              <div className="apply-result-grid"><div><h3>Current {mergeTarget}</h3><pre>{mergePreview.targetContent}</pre></div><div><h3>After combining</h3><pre>{resolvedMergeContent}</pre></div></div>
              <label className="dialog-field">Version note<input value={mergeMessage} maxLength={200} onChange={event => setMergeMessage(event.target.value)} /></label>
            </>}
          </div>}
          <div className="dialog-actions"><button className="button" onClick={() => setMergeOpen(false)}>Cancel</button>
            {mergePreview?.canMerge && <button className="button primary" disabled={busy || !mergeMessage.trim()} onClick={confirmMerge}>Save combined version</button>}
          </div>
        </section>
      </div>}
      {shareDialog && <div className="dialog-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setShareDialog(false) }}>
        <section className="apply-dialog share-dialog" role="dialog" aria-modal="true" aria-labelledby="share-dialog-title"><div className="dialog-heading"><div><span className="eyebrow">READ-ONLY REVIEW</span><h2 id="share-dialog-title">Share this saved version</h2></div><button className="text-button dialog-close" aria-label="Close" onClick={() => setShareDialog(false)}>×</button></div>
          <p>This link expires in 7 days and opens one saved PDF in the browser’s PDF viewer. Revoke it from Active share links.</p><label className="dialog-field">Reviewer link<input readOnly value={createdShareUrl} onFocus={event => event.currentTarget.select()} /></label>
          <div className="dialog-actions"><button className="button" onClick={() => navigator.clipboard.writeText(createdShareUrl)}>Copy link</button><button className="button primary" onClick={() => setShareDialog(false)}>Done</button></div>
        </section>
      </div>}
      <footer className="workspace-footer"><span>BUILT FOR THE NEXT CHAPTER <b>✳</b></span><span>{projects.length} WORKSPACE{projects.length === 1 ? '' : 'S'}</span></footer>
    </>}
  </main>
}
