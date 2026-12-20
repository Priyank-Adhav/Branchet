import { useEffect, useMemo, useState } from 'react'
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'
import CodeMirror from '@uiw/react-codemirror'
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
type CareerEntry = { id: string; category: string; title: string; content: string; createdAt: string; updatedAt: string }
type AiConversation = { id: string; title: string; createdAt: string; updatedAt: string }
type AiChatMessage = { id: string; role: 'user' | 'assistant'; content: string; provider: string | null; model: string | null; createdAt: string }
type AiPendingVariantAction = { id: string; projectId: string; sourceVariant: string; sourceHead: string; targetVariant: string; versionMessage: string; content: string; diff: string; status: string; createdAt: string }
type AiChatTurnResponse = { messages: AiChatMessage[]; pendingActions: AiPendingVariantAction[]; toolActivity: string[] }
const aiProviders = [
  ['OPENAI', 'OpenAI'], ['GEMINI', 'Gemini'], ['ANTHROPIC', 'Anthropic'], ['OPENROUTER', 'OpenRouter'],
  ['GROQ', 'Groq'], ['DEEPSEEK', 'DeepSeek'], ['MISTRAL', 'Mistral'], ['TOGETHER', 'Together AI'],
  ['FIREWORKS', 'Fireworks AI'], ['CEREBRAS', 'Cerebras'], ['XAI', 'xAI'],
]

type WorkspaceMode = 'editor' | 'chat'
type ToolView = 'history' | 'library' | 'sharing' | 'tailor' | 'analysis'

function readWorkspaceMode(): WorkspaceMode {
  try {
    return localStorage.getItem('resume-workspace.mode') === 'chat' ? 'chat' : 'editor'
  } catch {
    return 'editor'
  }
}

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
  const [careerEntries, setCareerEntries] = useState<CareerEntry[]>([])
  const [careerEntryId, setCareerEntryId] = useState('')
  const [careerCategory, setCareerCategory] = useState('EXPERIENCE')
  const [careerTitle, setCareerTitle] = useState('')
  const [careerContent, setCareerContent] = useState('')
  const [aiChats, setAiChats] = useState<AiConversation[]>([])
  const [activeAiChat, setActiveAiChat] = useState('')
  const [aiChatMessages, setAiChatMessages] = useState<AiChatMessage[]>([])
  const [aiPendingActions, setAiPendingActions] = useState<AiPendingVariantAction[]>([])
  const [aiToolActivity, setAiToolActivity] = useState<string[]>([])
  const [aiChatText, setAiChatText] = useState('')
  const [aiChatTitle, setAiChatTitle] = useState('')
  const [aiChatLoading, setAiChatLoading] = useState(false)
  const [aiInstructions, setAiInstructions] = useState('')
  const [aiInstructionsSaved, setAiInstructionsSaved] = useState('')
  const [chatIncludeResume, setChatIncludeResume] = useState(false)
  const [chatCareerIds, setChatCareerIds] = useState<string[]>([])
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
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>(readWorkspaceMode)
  const [workPanelOpen, setWorkPanelOpen] = useState(() => {
    try { return localStorage.getItem('resume-workspace.work-panel-open') !== 'false' } catch { return true }
  })
  const [toolsPanelOpen, setToolsPanelOpen] = useState(() => {
    try { return localStorage.getItem('resume-workspace.tools-panel-open') === 'true' } catch { return false }
  })
  const [toolView, setToolView] = useState<ToolView>('history')
  const [previewOpen, setPreviewOpen] = useState(() => {
    try { return localStorage.getItem('resume-workspace.preview-open') !== 'false' } catch { return true }
  })
  const [editorWidth, setEditorWidth] = useState(() => {
    try {
      const stored = Number(localStorage.getItem('resume-workspace.editor-width'))
      return Number.isFinite(stored) && stored >= 360 && stored <= 1100 ? stored : 620
    } catch {
      return 620
    }
  })
  const [toolsWidth, setToolsWidth] = useState(() => {
    try {
      const stored = Number(localStorage.getItem('resume-workspace.tools-width'))
      return Number.isFinite(stored) && stored >= 400 && stored <= 900 ? stored : 480
    } catch {
      return 480
    }
  })

  useEffect(() => {
    try { localStorage.setItem('resume-workspace.mode', workspaceMode) } catch { /* Layout remains usable when storage is blocked. */ }
  }, [workspaceMode])

  useEffect(() => {
    const appColor = getComputedStyle(document.documentElement).getPropertyValue('--app-bg').trim()
    document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute('content', appColor)
  }, [])

  useEffect(() => {
    try { localStorage.setItem('resume-workspace.work-panel-open', String(workPanelOpen)) } catch { /* Layout remains usable when storage is blocked. */ }
  }, [workPanelOpen])

  useEffect(() => {
    try { localStorage.setItem('resume-workspace.tools-panel-open', String(toolsPanelOpen)) } catch { /* Layout remains usable when storage is blocked. */ }
    if (toolsPanelOpen) {
      window.requestAnimationFrame(() => {
        const canvas = document.querySelector<HTMLElement>('.workspace-canvas')
        canvas?.scrollTo({ left: canvas.scrollWidth, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
      })
    }
  }, [toolsPanelOpen])

  useEffect(() => {
    try { localStorage.setItem('resume-workspace.preview-open', String(previewOpen)) } catch { /* Layout remains usable when storage is blocked. */ }
  }, [previewOpen])

  useEffect(() => {
    try { localStorage.setItem('resume-workspace.editor-width', String(editorWidth)) } catch { /* Layout remains usable when storage is blocked. */ }
  }, [editorWidth])

  useEffect(() => {
    try { localStorage.setItem('resume-workspace.tools-width', String(toolsWidth)) } catch { /* Layout remains usable when storage is blocked. */ }
  }, [toolsWidth])

  function resizeEditor(event: ReactPointerEvent<HTMLDivElement>) {
    const canvas = event.currentTarget.parentElement
    if (!canvas) return
    const startX = event.clientX
    const startWidth = editorWidth
    event.currentTarget.setPointerCapture(event.pointerId)
    const move = (pointerEvent: PointerEvent) => {
      const bounds = canvas.getBoundingClientRect()
      setEditorWidth(Math.max(360, Math.min(bounds.width - 380, startWidth + pointerEvent.clientX - startX)))
    }
    const stop = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
  }

  function resizeEditorWithKeys(event: ReactKeyboardEvent<HTMLDivElement>) {
    const amount = event.shiftKey ? 40 : 16
    if (event.key === 'ArrowLeft') setEditorWidth(width => Math.max(360, width - amount))
    else if (event.key === 'ArrowRight') setEditorWidth(width => Math.min(1100, width + amount))
    else return
    event.preventDefault()
  }

  function resizeTools(event: ReactPointerEvent<HTMLDivElement>) {
    const canvas = event.currentTarget.parentElement
    if (!canvas) return
    const startX = event.clientX
    const startWidth = toolsWidth
    event.currentTarget.setPointerCapture(event.pointerId)
    const move = (pointerEvent: PointerEvent) => {
      setToolsWidth(Math.max(400, Math.min(900, startWidth - pointerEvent.clientX + startX)))
    }
    const stop = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
  }

  function resizeToolsWithKeys(event: ReactKeyboardEvent<HTMLDivElement>) {
    const amount = event.shiftKey ? 40 : 16
    if (event.key === 'ArrowLeft') setToolsWidth(width => Math.min(900, width + amount))
    else if (event.key === 'ArrowRight') setToolsWidth(width => Math.max(400, width - amount))
    else return
    event.preventDefault()
  }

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
        const [entries, conversations, savedInstructions] = await Promise.all([
          api<CareerEntry[]>('/api/career-library'),
          api<AiConversation[]>('/api/ai/chats'),
          api<{ customInstructions: string }>('/api/ai/instructions'),
        ])
        setCareerEntries(entries)
        setAiChats(conversations)
        if (conversations.length) setActiveAiChat(conversations[0].id)
        setAiInstructions(savedInstructions.customInstructions)
        setAiInstructionsSaved(savedInstructions.customInstructions)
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
  useEffect(() => {
    if (!activeAiChat) { setAiChatMessages([]); setAiToolActivity([]); setAiChatTitle(''); return }
    let current = true
    api<AiChatMessage[]>(`/api/ai/chats/${activeAiChat}/messages`).then(messages => {
      if (current) setAiChatMessages(messages)
    }).catch(e => { if (current) setError(e.message) })
    return () => { current = false }
  }, [activeAiChat])
  useEffect(() => {
    if (!activeAiChat) { setAiPendingActions([]); return }
    let current = true
    api<AiPendingVariantAction[]>(`/api/ai/chats/${activeAiChat}/pending-actions`).then(actions => {
      if (current) setAiPendingActions(actions)
    }).catch(e => { if (current) setError(e.message) })
    return () => { current = false }
  }, [activeAiChat])
  useEffect(() => {
    setAiChatTitle(aiChats.find(chat => chat.id === activeAiChat)?.title ?? '')
  }, [activeAiChat, aiChats])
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
      setAiChats([])
      setActiveAiChat('')
      setAiChatMessages([])
      setAiToolActivity([])
      setAiPendingActions([])
      setAiChatText('')
      setAiInstructions('')
      setAiInstructionsSaved('')
      setCareerEntries([])
      resetCareerForm()
    })
  }

  function resetCareerForm() {
    setCareerEntryId('')
    setCareerCategory('EXPERIENCE')
    setCareerTitle('')
    setCareerContent('')
  }

  function editCareerEntry(entry: CareerEntry) {
    setCareerEntryId(entry.id)
    setCareerCategory(entry.category)
    setCareerTitle(entry.title)
    setCareerContent(entry.content)
  }

  async function saveCareerEntry() {
    await action(async () => {
      const payload = { category: careerCategory, title: careerTitle, content: careerContent }
      const path = careerEntryId ? `/api/career-library/${careerEntryId}` : '/api/career-library'
      const saved = await api<CareerEntry>(path, { method: careerEntryId ? 'PUT' : 'POST', body: JSON.stringify(payload) })
      setCareerEntries(rows => [saved, ...rows.filter(entry => entry.id !== saved.id)]
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)))
      resetCareerForm()
    })
  }

  async function deleteCareerEntry(entry: CareerEntry) {
    await action(async () => {
      await api<void>(`/api/career-library/${entry.id}`, { method: 'DELETE' })
      setCareerEntries(rows => rows.filter(row => row.id !== entry.id))
      setChatCareerIds(ids => ids.filter(id => id !== entry.id))
      if (careerEntryId === entry.id) resetCareerForm()
    })
  }

  async function createAiChat() {
    await action(async () => {
      const chat = await api<AiConversation>('/api/ai/chats', { method: 'POST', body: JSON.stringify({ title: 'New chat' }) })
      setAiChats(rows => [chat, ...rows])
      setActiveAiChat(chat.id)
      setAiChatMessages([])
    })
  }

  async function renameAiChat() {
    if (!activeAiChat || !aiChatTitle.trim()) return
    await action(async () => {
      const chat = await api<AiConversation>(`/api/ai/chats/${activeAiChat}`, {
        method: 'PATCH', body: JSON.stringify({ title: aiChatTitle.trim() }),
      })
      setAiChats(rows => rows.map(row => row.id === chat.id ? chat : row))
    })
  }

  async function deleteAiChat() {
    const chat = aiChats.find(row => row.id === activeAiChat)
    if (!chat || !window.confirm(`Delete “${chat.title}” and its saved messages?`)) return
    await action(async () => {
      await api<void>(`/api/ai/chats/${chat.id}`, { method: 'DELETE' })
      const remaining = aiChats.filter(row => row.id !== chat.id)
      setAiChats(remaining)
      setActiveAiChat(remaining[0]?.id ?? '')
      setAiChatMessages([])
    })
  }

  async function saveAiInstructions() {
    await action(async () => {
      const saved = await api<{ customInstructions: string }>('/api/ai/instructions', {
        method: 'PUT', body: JSON.stringify({ customInstructions: aiInstructions }),
      })
      setAiInstructions(saved.customInstructions)
      setAiInstructionsSaved(saved.customInstructions)
    })
  }

  async function sendAiChatTurn() {
    if (!activeAiChat || !aiChatText.trim()) return
    setAiChatLoading(true)
    setError('')
    try {
      const response = await api<AiChatTurnResponse>(`/api/ai/chats/${activeAiChat}/turns`, {
        method: 'POST', body: JSON.stringify({
          provider: aiProvider, model: aiModel, apiKey: aiApiKey, message: aiChatText,
          includeResume: chatIncludeResume, resumeContent: chatIncludeResume ? source : null,
          careerEntryIds: chatCareerIds,
          projectId: project?.id ?? null,
        }),
      })
      setAiChatMessages(response.messages)
      setAiPendingActions(response.pendingActions)
      setAiToolActivity(response.toolActivity)
      setAiChatText('')
      const updated = { ...aiChats.find(row => row.id === activeAiChat)!, updatedAt: new Date().toISOString() }
      setAiChats(rows => [updated, ...rows.filter(row => row.id !== activeAiChat)])
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The AI chat request failed.')
    } finally {
      setAiChatLoading(false)
    }
  }

  async function confirmAiVariantAction(pending: AiPendingVariantAction) {
    await action(async () => {
      await api<AiPendingVariantAction>(`/api/ai/pending-actions/${pending.id}/confirm`, { method: 'POST' })
      setAiPendingActions(rows => rows.filter(row => row.id !== pending.id))
      const targetProject = projects.find(item => item.id === pending.projectId)
      if (targetProject) {
        setProject(targetProject)
        setVariant(pending.targetVariant)
        await refreshProject(targetProject, pending.targetVariant)
      }
    })
  }

  async function cancelAiVariantAction(pending: AiPendingVariantAction) {
    await action(async () => {
      await api<void>(`/api/ai/pending-actions/${pending.id}`, { method: 'DELETE' })
      setAiPendingActions(rows => rows.filter(row => row.id !== pending.id))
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

  return <main className={`app-shell ${project ? 'has-project' : ''}`}>
    <header className="topbar">
      <a className="brand" href="#"><span className="brand-mark">R</span> RESUME WORKSPACE</a>
      <div className="top-meta"><span className="live-dot" /> {user.email ?? 'SIGNED IN'} <button className="text-button" onClick={signOut} disabled={busy}>Sign out</button></div>
    </header>
    <div className="workspace-heading">
      <div><div className="eyebrow">YOUR WORKSPACE <span>/</span> EDITOR</div><h1>{project?.name ?? 'Build a resume that moves you forward.'}</h1><p>Write in LaTeX. Keep every version. Shape it for the role you want.</p></div>
      <div className="heading-actions"><button className="button quiet" onClick={exportZip}>↓ Export .zip</button><button className="button primary" disabled={!project || busy} onClick={saveVersion}>Save version <span>↗</span></button></div>
    </div>
    {!project && <section className="empty-project"><div className="empty-icon">✳</div><h2>Start with a clean page.</h2><p>Create a resume workspace, then edit, preview, and save versions here.</p><div className="create-row"><input value={projectName} onChange={e => setProjectName(e.target.value)} aria-label="Project name"/><button className="button primary" disabled={busy} onClick={createProject}>Create workspace</button></div></section>}
    {error && <div className="error-banner" role="alert">{error}<button onClick={() => setError('')}>×</button></div>}
    {project && <>
      <nav className="toolbar">
        <div className="variant-control"><span className="toolbar-label">VARIANT</span><select value={variant} onChange={e => setVariant(e.target.value)}>{variants.map(item => <option key={item.name}>{item.name}</option>)}</select><span className="branch-icon">⑂</span></div>
        <span className="divider" />
        <div className="variant-create"><input placeholder="New variant name" value={newVariant} onChange={e => setNewVariant(e.target.value)} /><button onClick={createVariant} disabled={busy || !newVariant.trim()}>+ Create variant</button></div>
        <div className="toolbar-right"><span className="saved-indicator"><i/> {head ? 'Versioned' : 'Unsaved draft'}</span><button className="button compile" onClick={compileSource} disabled={busy}>▻ Compile PDF</button></div>
      </nav>
      <div className="panel-mode-controls" role="group" aria-label="Work panel">
        {workPanelOpen ? <>
          <span className="toolbar-label">WORK PANEL</span>
          <button className={`panel-mode-button ${workspaceMode === 'editor' ? 'selected' : ''}`} aria-pressed={workspaceMode === 'editor'} onClick={() => setWorkspaceMode('editor')}>LaTeX</button>
          <button className={`panel-mode-button ${workspaceMode === 'chat' ? 'selected' : ''}`} aria-pressed={workspaceMode === 'chat'} onClick={() => setWorkspaceMode('chat')}>AI chat</button>
          <span className="panel-mode-hint">PDF stays open while you switch</span>
          <button className="text-button panel-close-action" onClick={() => setWorkPanelOpen(false)}>Close work panel</button>
        </> : <>
          <button className="button" onClick={() => { setWorkspaceMode('editor'); setWorkPanelOpen(true) }}>+ Add LaTeX panel</button>
          <button className="button" onClick={() => { setWorkspaceMode('chat'); setWorkPanelOpen(true) }}>+ Add AI chat panel</button>
        </>}
        {!previewOpen && <button className="button" onClick={() => setPreviewOpen(true)}>+ Add PDF panel</button>}
        <button className={`button tools-launch ${toolsPanelOpen ? 'tools-open' : ''}`} aria-pressed={toolsPanelOpen} onClick={() => setToolsPanelOpen(open => !open)}>{toolsPanelOpen ? 'Close tools' : '+ Add tools panel'}</button>
      </div>
      <section className={`workspace-canvas ${workPanelOpen && previewOpen ? 'has-split' : workPanelOpen ? 'work-only' : previewOpen ? 'pdf-only' : 'no-main-panel'} ${toolsPanelOpen ? 'has-tools-panel' : ''}`} aria-label="Resume workspace" style={{ '--source-panel-width': `${editorWidth}px`, '--tools-panel-width': `${toolsWidth}px` } as CSSProperties}>
        {workPanelOpen && <>
        {workspaceMode === 'editor' ? (
          <div className="editor-panel panel">
          <div className="panel-head"><div><span className="file-icon">▤</span><strong>main.tex</strong><span className="file-badge">LaTeX</span></div><div><span className="panel-subtle">{source.length.toLocaleString()} characters</span><button className="panel-close" aria-label="Close LaTeX panel" onClick={() => setWorkPanelOpen(false)}>×</button></div></div>
          <CodeMirror className="resume-code-editor" value={source} onChange={value => { setSource(value); setAiProposal(null) }} basicSetup={{ lineNumbers: true, foldGutter: true, highlightActiveLine: true }} />
          <div className="save-row"><input aria-label="Version message" value={versionMessage} onChange={e => setVersionMessage(e.target.value)} /><button onClick={saveVersion} disabled={busy}>Save version</button></div>
        </div>
        ) : (
          <section className="history-panel panel ai-chat-panel">
          <div className="history-title"><div><span className="eyebrow">PRIVATE CHAT · SAVED TO YOUR ACCOUNT</span><h2>AI application assistant</h2></div><div><button className="button" disabled={busy || aiChatLoading} onClick={createAiChat}>+ New chat</button><button className="panel-close" aria-label="Close AI chat panel" onClick={() => setWorkPanelOpen(false)}>×</button></div></div>
      <p className="analysis-disclaimer">Chat messages and custom instructions persist across sessions. Your provider key is required for each session and is never saved. The selected provider receives each message and any context you choose to include.</p>
      <div className="ai-chat-settings">
        <label className="dialog-field">Provider<select value={aiProvider} onChange={event => { setAiProvider(event.target.value); setAiApiKey(''); setAiModels([]); setAiCatalogAvailable(null); setAiManualModel(false); setAiModel(''); setAiProposal(null) }}>
          {aiProviders.map(([id, label]) => <option value={id} key={id}>{label}</option>)}
        </select><small className="ai-workspace-access">{project ? `Read-only tools can inspect “${project.name}”. New variants require your confirmation below.` : 'Select a workspace in the editor to enable variant and history tools.'}</small></label>
        <label className="dialog-field">API key<input type="password" autoComplete="off" value={aiApiKey} onChange={event => { setAiApiKey(event.target.value); setAiModels([]); setAiCatalogAvailable(null); setAiManualModel(false); setAiModel('') }} maxLength={512} placeholder="Used for this session only" /></label>
        <div className="dialog-field ai-model-picker"><span>Model</span><div className="ai-model-row">
          {aiModels.length > 0 && !aiManualModel ? <select aria-label="Chat model" value={aiModel} onChange={event => { if (event.target.value === '__manual__') setAiManualModel(true); else setAiModel(event.target.value) }}>
            {aiModels.map(model => <option key={model.id} value={model.id}>{model.displayName} · {model.id}</option>)}<option value="__manual__">Enter a model ID manually…</option>
          </select> : <input aria-label="Chat model ID" value={aiModel} onChange={event => setAiModel(event.target.value)} maxLength={160} placeholder="Load models or enter a model ID" />}
          {aiManualModel && aiModels.length > 0 && <button className="text-button" type="button" onClick={() => setAiManualModel(false)}>Choose from list</button>}
          <button className="button" type="button" disabled={aiModelsLoading || !aiApiKey.trim()} onClick={loadAiModels}>{aiModelsLoading ? 'Loading…' : 'Load models'}</button>
        </div><small>{aiCatalogAvailable === false ? 'Enter the model ID manually for this provider.' : 'Model list lookup is optional; manual entry is available.'}</small></div>
      </div>
      <div className="ai-instructions">
        <label className="dialog-field">Your additional AI instructions<textarea value={aiInstructions} maxLength={8000} onChange={event => setAiInstructions(event.target.value)} placeholder="For example: use concise, direct language and prefer examples from my backend projects." /></label>
        <div className="ai-instructions-actions"><small>{aiInstructions.length}/8000 characters{aiInstructions !== aiInstructionsSaved ? ' · unsaved changes' : ' · saved'}</small><button className="button" disabled={busy || aiInstructions === aiInstructionsSaved} onClick={saveAiInstructions}>Save instructions</button></div>
      </div>
      <div className="ai-chat-layout">
        <aside className="ai-chat-sidebar">
          <label className="dialog-field">Saved chats<select aria-label="Saved chats" value={activeAiChat} onChange={event => setActiveAiChat(event.target.value)}>
            <option value="">Choose a chat</option>{aiChats.map(chat => <option value={chat.id} key={chat.id}>{chat.title}</option>)}
          </select></label>
          {activeAiChat && <><label className="dialog-field">Chat title<input value={aiChatTitle} maxLength={120} onChange={event => setAiChatTitle(event.target.value)} /></label>
            <div className="ai-chat-title-actions"><button className="button" disabled={busy || !aiChatTitle.trim()} onClick={renameAiChat}>Rename</button><button className="text-button" disabled={busy || aiChatLoading} onClick={deleteAiChat}>Delete chat</button></div></>}
          <fieldset className="ai-context-options"><legend>Include with this message</legend>
            <label><input type="checkbox" checked={chatIncludeResume} disabled={!project} onChange={event => setChatIncludeResume(event.target.checked)} /> Current resume draft{!project ? ' · create a workspace first' : ''}</label>
            {careerEntries.length ? <div className="ai-career-context"><span>Career Library items</span>{careerEntries.map(entry => <label key={entry.id}><input type="checkbox" checked={chatCareerIds.includes(entry.id)} onChange={event => setChatCareerIds(ids => event.target.checked ? [...ids, entry.id] : ids.filter(id => id !== entry.id))} />{entry.title}</label>)}</div> : <small>Add items to Career Library to include them here.</small>}
          </fieldset>
          <details className="ai-context-preview"><summary>Preview context sent with this turn</summary>
            {chatIncludeResume && <><strong>Current resume draft</strong><pre>{source}</pre></>}
            {careerEntries.filter(entry => chatCareerIds.includes(entry.id)).map(entry => <div key={entry.id}><strong>{entry.category} · {entry.title}</strong><pre>{entry.content}</pre></div>)}
            {!chatIncludeResume && chatCareerIds.length === 0 && <small>No saved career details or resume draft selected.</small>}
          </details>
        </aside>
        <div className="ai-chat-main">
          <div className="ai-chat-messages" aria-live="polite">{activeAiChat ? aiChatMessages.length ? aiChatMessages.map(message => <article className={`ai-chat-message ${message.role}`} key={message.id}>
            <div><strong>{message.role === 'user' ? 'You' : 'Assistant'}</strong><time>{new Date(message.createdAt).toLocaleString()}{message.model ? ` · ${message.model}` : ''}</time></div><p>{message.content}</p>
          </article>) : <p className="history-empty">Ask a question about your resume or application. Selected context is sent only with the next message.</p> : <p className="history-empty">Create a chat to begin. Your conversations remain private to your account.</p>}
            {aiToolActivity.length > 0 && <div className="ai-tool-activity" aria-label="Workspace actions used"><strong>Workspace activity</strong>{aiToolActivity.map((item, index) => <span key={`${item}-${index}`}>• {item}</span>)}</div>}
            {aiPendingActions.map(pending => <article className="ai-action-card" key={pending.id}>
              <div><span className="eyebrow">REVIEW BEFORE SAVING</span><h3>Create variant “{pending.targetVariant}”</h3></div>
              <p>Based on <strong>{pending.sourceVariant}</strong>. This proposal has not changed any resume variant.</p>
              <details><summary>Review proposed changes</summary><pre className="ai-diff">{pending.diff || 'No text differences.'}</pre></details>
              <div className="ai-action-buttons"><button className="button primary" disabled={busy || aiChatLoading} onClick={() => confirmAiVariantAction(pending)}>Confirm and save new variant</button><button className="button" disabled={busy || aiChatLoading} onClick={() => cancelAiVariantAction(pending)}>Discard proposal</button></div>
            </article>)}</div>
          <label className="dialog-field">Message<textarea value={aiChatText} maxLength={12000} onChange={event => setAiChatText(event.target.value)} placeholder="Ask for feedback, wording ideas, or help planning an application…" /></label>
          <div className="ai-chat-send"><small>{chatIncludeResume || chatCareerIds.length ? 'Selected context will be sent with this turn.' : 'No resume or Career Library content selected.'}</small><button className="button primary" disabled={!activeAiChat || aiChatLoading || !aiApiKey.trim() || !aiModel.trim() || !aiChatText.trim()} onClick={sendAiChatTurn}>{aiChatLoading ? 'Waiting for provider…' : 'Send message'}</button></div>
        </div>
      </div>
    </section>
        )}
        {previewOpen && <div className="panel-resizer" role="separator" aria-label={`Resize ${workspaceMode === 'editor' ? 'LaTeX' : 'AI chat'} panel`} aria-orientation="vertical" aria-valuemin={360} aria-valuemax={1100} aria-valuenow={Math.round(editorWidth)} tabIndex={0} onPointerDown={resizeEditor} onKeyDown={resizeEditorWithKeys} />}
        </>}
        {previewOpen && <div className="preview-panel panel">
          <div className="panel-head"><div><strong>PDF preview</strong><span className="preview-dot"/></div><div><span className="panel-subtle">A4 · 100%</span><button className="panel-close" aria-label="Close PDF preview panel" onClick={() => setPreviewOpen(false)}>×</button></div></div>
          {compile?.state === 'SUCCEEDED' ? pdfUrl
            ? <iframe className="pdf-frame" title="Compiled resume preview" src={pdfUrl} />
            : <div className="pdf-loading" role="status">Loading your private PDF preview…</div>
            : <iframe className="text-preview" title="Source preview" srcDoc={previewDocument} />}
          <div className="compile-status">{compile ? <><span className={compile.state === 'FAILED' ? 'status-bad' : 'status-good'}>● {compile.state}</span><span>{compile.message}</span></> : <><span className="status-good">● READY</span><span>Compile to view your typeset PDF</span></>}</div>
        </div>}
        {toolsPanelOpen && (workPanelOpen || previewOpen) && <div className="panel-resizer tools-resizer" role="separator" aria-label="Resize resume tools panel" aria-orientation="vertical" aria-valuemin={400} aria-valuemax={900} aria-valuenow={Math.round(toolsWidth)} tabIndex={0} onPointerDown={resizeTools} onKeyDown={resizeToolsWithKeys} />}
        {toolsPanelOpen && <section className="tool-drawer panel" aria-label="Resume tools">
          <div className="panel-head"><div><strong>Resume tools</strong><span className="file-badge">HISTORY · AI · CHECKS</span></div><button className="panel-close" aria-label="Close tools panel" onClick={() => setToolsPanelOpen(false)}>×</button></div>
          <div className="tool-drawer-content">
            <nav className="tool-view-nav" aria-label="Resume tools">
              <button className={toolView === 'history' ? 'selected' : ''} aria-pressed={toolView === 'history'} onClick={() => setToolView('history')}>History</button>
              <button className={toolView === 'library' ? 'selected' : ''} aria-pressed={toolView === 'library'} onClick={() => setToolView('library')}>Career Library</button>
              <button className={toolView === 'sharing' ? 'selected' : ''} aria-pressed={toolView === 'sharing'} onClick={() => setToolView('sharing')}>Sharing</button>
              <button className={toolView === 'tailor' ? 'selected' : ''} aria-pressed={toolView === 'tailor'} onClick={() => setToolView('tailor')}>AI tailoring</button>
              <button className={toolView === 'analysis' ? 'selected' : ''} aria-pressed={toolView === 'analysis'} onClick={() => setToolView('analysis')}>ATS check</button>
            </nav>
    <section className="history-panel panel career-library" hidden={toolView !== 'library'}>
      <div className="history-title"><div><span className="eyebrow">PRIVATE TO YOUR ACCOUNT</span><h2>Career Library</h2></div><span className="history-count">{careerEntries.length} ITEMS</span></div>
      <p className="analysis-disclaimer">Keep reusable details about your experience, skills, education, projects, and achievements. Store only information you’re comfortable keeping in this account.</p>
      <div className="career-library-grid">
        <div className="career-entry-list">{careerEntries.length ? careerEntries.map(entry => <article className="career-entry" key={entry.id}>
          <div><span className="career-category">{entry.category}</span><h3>{entry.title}</h3><p>{entry.content}</p></div>
          <div className="career-entry-actions"><button className="text-button" disabled={busy} onClick={() => editCareerEntry(entry)}>Edit</button><button className="text-button" disabled={busy} onClick={() => deleteCareerEntry(entry)}>Delete</button></div>
        </article>) : <p className="history-empty">Nothing saved yet. Add a detail you may want to reuse in your applications.</p>}</div>
        <div className="career-entry-form">
          <h3>{careerEntryId ? 'Edit library item' : 'Add to your library'}</h3>
          <label className="dialog-field">Category<select value={careerCategory} onChange={event => setCareerCategory(event.target.value)}>
            {['EXPERIENCE', 'PROJECT', 'EDUCATION', 'SKILL', 'ACHIEVEMENT', 'CERTIFICATION', 'OTHER'].map(category => <option key={category}>{category}</option>)}
          </select></label>
          <label className="dialog-field">Title<input value={careerTitle} maxLength={120} onChange={event => setCareerTitle(event.target.value)} placeholder="For example: Backend internship at Acme" /></label>
          <label className="dialog-field">Details<textarea value={careerContent} maxLength={20000} onChange={event => setCareerContent(event.target.value)} placeholder="Add the facts, context, dates, outcomes, or notes you may want to reuse." /></label>
          <div className="career-form-actions"><button className="button primary" disabled={busy || !careerTitle.trim() || !careerContent.trim()} onClick={saveCareerEntry}>{careerEntryId ? 'Save changes' : 'Add item'}</button>{careerEntryId && <button className="button" disabled={busy} onClick={resetCareerForm}>Cancel edit</button>}</div>
        </div>
      </div>
    </section>
      <section className="history-panel panel" hidden={toolView !== 'history'}>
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
      <section className="history-panel panel share-list" hidden={toolView !== 'sharing'}><div className="history-title"><div><span className="eyebrow">REVIEWER ACCESS</span><h2>Active share links</h2></div></div>
        {shareLinks.length ? shareLinks.map(link => <div className="share-row" key={link.id}><span><strong>{versions.find(v => v.id === link.versionId)?.message ?? 'Saved version'}</strong><small>Expires {new Date(link.expiresAt).toLocaleString()} · {link.viewCount} views</small></span><button className="text-button" disabled={busy} onClick={() => revokeShare(link.id)}>Revoke link</button></div>) : <p className="history-empty">No active share links. Open History and choose Share on a saved version to create one.</p>}
        {shareLinks.length > 0 && <p className="analysis-disclaimer">Views count valid link opens, including repeat visits and automated previews. They are not unique visitors.</p>}
      </section>
      <section className="history-panel panel ai-panel" hidden={toolView !== 'tailor'}>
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
      <section className="analysis-panel panel" hidden={toolView !== 'analysis'}>
        <div className="history-title"><div><span className="eyebrow">READ-ONLY CHECKS</span><h2>ATS readiness (approximate)</h2></div><button className="button" disabled={busy} onClick={analyzeResume}>Analyze current draft</button></div>
        <p className="analysis-disclaimer">These checks flag common readability and parsing concerns. They do not predict a specific employer’s ATS result or rank your application.</p>
        {analysis && <div className="analysis-results">
          <div className="readiness-list">{analysis.readiness.map(check => <article className="readiness-item" key={check.id}><span className={check.status === 'CHECKED' ? 'analysis-status checked' : 'analysis-status review'}>{check.status === 'CHECKED' ? '✓' : '!'}</span><div><strong>{check.title}</strong><p>{check.explanation}</p></div></article>)}</div>
          {analysis.jobMatch.totalTerms > 0 && <div className="job-match"><h3>Job description term coverage</h3><p>{analysis.jobMatch.matchedTerms} of {analysis.jobMatch.totalTerms} selected terms appear in this draft. This is a text comparison, not a suitability score.</p>
            <div><strong>Found</strong><p>{analysis.jobMatch.matched.join(', ') || 'No selected terms found.'}</p></div><div><strong>Not found</strong><p>{analysis.jobMatch.missing.join(', ') || 'All selected terms appear.'}</p></div>
          </div>}
        </div>}
      </section>
          </div>
        </section>}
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
