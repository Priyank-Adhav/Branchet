import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'
import CodeMirror from '@uiw/react-codemirror'
import JSZip from 'jszip'
import { api, apiText, API, ApiError, csrfState } from './api'
import { starter } from './starter'
import { AiChatPanel } from './components/AiChatPanel'
import { PdfDocumentView } from './components/PdfDocumentView'
import { ResumeToolPanels } from './components/ResumeToolPanels'
import { WorkspaceSidebar } from './components/WorkspaceSidebar'
import { WorkspaceDialogs } from './components/WorkspaceDialogs'
import { aiProviders } from './types'
import type {
  AiChatMessage, AiChatTurnResponse, AiConversation, AiModelCatalog, AiModelOption, AiPendingVariantAction,
  AiProposal, AnalysisReport, ApplyPreview, CareerEntry, Compile, CsrfResponse, MergeChoice, MergePreview, Project,
  ShareLink, ToolView, UserProfile, Variant, Version, WorkspaceMode,
} from './types'

function readWorkspaceMode(): WorkspaceMode {
  try {
    return localStorage.getItem('resume-workspace.mode') === 'chat' ? 'chat' : 'editor'
  } catch {
    return 'editor'
  }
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
  const [savedSource, setSavedSource] = useState(starter)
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
  const [newProjectOpen, setNewProjectOpen] = useState(false)
  const [compile, setCompile] = useState<Compile | null>(null)
  const [pdfUrl, setPdfUrl] = useState<string | null>(null)
  const [user, setUser] = useState<UserProfile | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [workspaceLoading, setWorkspaceLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [activeAction, setActiveAction] = useState('')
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
  const workspaceLoadId = useRef(0)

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
      setToolsWidth(Math.max(400, Math.min(900, startWidth + pointerEvent.clientX - startX)))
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
    if (event.key === 'ArrowLeft') setToolsWidth(width => Math.max(400, width - amount))
    else if (event.key === 'ArrowRight') setToolsWidth(width => Math.min(900, width + amount))
    else return
    event.preventDefault()
  }

  const head = variants.find(item => item.name === variant)?.head ?? ''
  const draftChanged = source !== savedSource
  const leftPanelOpen = toolsPanelOpen || workPanelOpen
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
    const loadId = ++workspaceLoadId.current
    setWorkspaceLoading(true)
    try {
      const [variantRows, history] = await Promise.all([
        api<Variant[]>(`/api/projects/${target.id}/variants`),
        api<Version[]>(`/api/projects/${target.id}/variants/${encodeURIComponent(targetVariant)}/versions`),
      ])
      if (loadId !== workspaceLoadId.current) return
      setVariants(variantRows)
      setVersions(history)
      const loadedSource = history[0]?.content ?? starter
      setSource(loadedSource)
      setSavedSource(loadedSource)
    } catch (reason) {
      if (loadId === workspaceLoadId.current) setError(reason instanceof Error ? reason.message : 'Could not load this workspace.')
      throw reason
    } finally {
      if (loadId === workspaceLoadId.current) setWorkspaceLoading(false)
    }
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
  useEffect(() => {
    if (!newProjectOpen) return
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape' && !busy) setNewProjectOpen(false) }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [newProjectOpen, busy])

  async function action(work: () => Promise<void>, label = 'Working…'): Promise<boolean> {
    setBusy(true); setActiveAction(label); setError('')
    try { await work(); return true } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong.'); return false }
    finally { setBusy(false); setActiveAction('') }
  }

  function confirmDiscardDraft() {
    return !draftChanged || window.confirm('You have unsaved changes to this resume. Discard them and switch?')
  }

  function switchProject(projectId: string) {
    const next = projects.find(item => item.id === projectId)
    if (!next || next.id === project?.id || !confirmDiscardDraft()) return
    workspaceLoadId.current++
    setWorkspaceLoading(true)
    setProject(next)
    setVariant(next.defaultBranch || 'main')
    setVariants([])
    setVersions([])
    setSource(starter)
    setSavedSource(starter)
    setCompile(null)
    setShareLinks([])
  }

  function switchVariant(nextVariant: string) {
    if (nextVariant === variant || !confirmDiscardDraft()) return
    workspaceLoadId.current++
    setWorkspaceLoading(true)
    setVariant(nextVariant)
    setVariants([])
    setVersions([])
    setSource(starter)
    setSavedSource(starter)
    setCompile(null)
  }

  async function createProject() {
    await action(async () => {
      const created = await api<Project>('/api/projects', { method: 'POST', body: JSON.stringify({ name: projectName.trim() }) })
      workspaceLoadId.current++
      setWorkspaceLoading(true)
      setProjects(rows => [created, ...rows]); setProject(created); setVariant('main'); setVariants([]); setVersions([]); setSource(starter); setSavedSource(starter)
      setCompile(null)
      setShareLinks([])
      setNewProjectOpen(false)
    }, 'Creating workspace…')
  }

  function openNewWorkspace() {
    if (!confirmDiscardDraft()) return
    setProjectName('My resume')
    setNewProjectOpen(true)
  }

  async function saveVersion() {
    if (!project) return
    await action(async () => {
      await api<Version>(`/api/projects/${project.id}/versions`, { method: 'POST', body: JSON.stringify({
        branch: variant, idempotencyKey: crypto.randomUUID(), message: versionMessage,
        fileName: 'main.tex', content: source, expectedHead: head,
      }) })
      await refreshProject()
    }, 'Saving version…')
  }

  async function createVariant() {
    if (!project || !newVariant.trim()) return
    await action(async () => {
      await api(`/api/projects/${project.id}/variants`, { method: 'POST', body: JSON.stringify({
        name: newVariant.trim(), fromVariant: variant, expectedHead: head,
      }) })
      setNewVariant(''); await refreshProject(project, variant)
      setVariant(newVariant.trim())
    }, 'Creating variant…')
  }

  async function compileSource() {
    await action(async () => {
      const job = await api<Compile>('/api/compiles', { method: 'POST', body: JSON.stringify({ source, engine: 'PDFLATEX' }) })
      setCompile(job)
    }, 'Queuing compile…')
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
    return action(async () => {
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
      <div className="account-area"><span className="account-avatar" aria-hidden="true">{(user.displayName ?? user.email ?? 'A').trim().slice(0, 1).toUpperCase()}</span><span className="account-name" title={user.email ?? ''}>{user.displayName ?? user.email ?? 'Account'}</span><button className="text-button" onClick={signOut} disabled={busy}>Sign out</button></div>
    </header>
    <div className={`dashboard-layout ${project ? 'has-project' : ''}`}>
    {project && <WorkspaceSidebar
      projects={projects} project={project} variants={variants} variant={variant} newVariant={newVariant}
      workspaceMode={workspaceMode} workPanelOpen={workPanelOpen} previewOpen={previewOpen}
      toolsPanelOpen={toolsPanelOpen} toolView={toolView} versionMessage={versionMessage}
      draftChanged={draftChanged} workspaceLoading={workspaceLoading} busy={busy} activeAction={activeAction} head={head}
      onProjectChange={switchProject} onNewWorkspace={openNewWorkspace} onVariantChange={switchVariant}
      onNewVariantChange={setNewVariant} onCreateVariant={createVariant} onWorkspaceModeChange={setWorkspaceMode}
      onWorkPanelOpenChange={setWorkPanelOpen} onPreviewOpenChange={setPreviewOpen} onToolViewChange={setToolView}
      onToolsPanelOpenChange={setToolsPanelOpen} onVersionMessageChange={setVersionMessage}
      onSaveVersion={saveVersion} onCompile={compileSource} onExport={exportZip}
    />}
    <div className="dashboard-content">
    {!project && <section className="empty-project"><div className="empty-icon">✳</div><h2>Start with a clean page.</h2><p>Create a resume workspace, then edit, preview, and save versions here.</p><div className="create-row"><input value={projectName} onChange={e => setProjectName(e.target.value)} aria-label="Project name"/><button className="button primary" disabled={busy || !projectName.trim()} onClick={createProject}>{busy && activeAction === 'Creating workspace…' ? 'Creating…' : 'Create workspace'}</button></div></section>}
    {error && <div className="error-banner" role="alert">{error}<button onClick={() => setError('')}>×</button></div>}
    {project && <>
      <section className={`workspace-canvas ${leftPanelOpen && previewOpen ? 'has-split' : leftPanelOpen ? 'work-only' : previewOpen ? 'pdf-only' : 'no-main-panel'} ${toolsPanelOpen ? 'has-tools-panel' : ''}`} aria-label="Resume workspace" aria-busy={workspaceLoading} style={{ '--source-panel-width': `${editorWidth}px`, '--tools-panel-width': `${toolsWidth}px` } as CSSProperties}>
        {!toolsPanelOpen && workPanelOpen && <>
          {workspaceMode === 'editor' ? <div className="editor-panel panel">
            <div className="panel-head"><div><span className="file-icon">▤</span><strong>main.tex</strong><span className="file-badge">LaTeX</span></div><div><span className="panel-subtle">{source.length.toLocaleString()} characters</span><button className="panel-close" aria-label="Close LaTeX panel" onClick={() => setWorkPanelOpen(false)}>×</button></div></div>
            <CodeMirror className="resume-code-editor" value={source} editable={!workspaceLoading} onChange={value => { setSource(value); setAiProposal(null) }} basicSetup={{ lineNumbers: true, foldGutter: true, highlightActiveLine: true }} />
          </div> : <AiChatPanel
            project={project} busy={busy} loading={aiChatLoading} provider={aiProvider} apiKey={aiApiKey} model={aiModel}
            models={aiModels} catalogAvailable={aiCatalogAvailable} manualModel={aiManualModel} modelsLoading={aiModelsLoading}
            instructions={aiInstructions} savedInstructions={aiInstructionsSaved} chats={aiChats} activeChat={activeAiChat}
            chatTitle={aiChatTitle} messages={aiChatMessages} pendingActions={aiPendingActions} toolActivity={aiToolActivity}
            messageText={aiChatText} includeResume={chatIncludeResume} careerEntries={careerEntries} careerIds={chatCareerIds} source={source}
            setProvider={value => { setAiProvider(value); setAiApiKey(''); setAiModels([]); setAiCatalogAvailable(null); setAiManualModel(false); setAiModel(''); setAiProposal(null) }}
            setApiKey={setAiApiKey} setModel={setAiModel} setModels={setAiModels} setCatalogAvailable={setAiCatalogAvailable}
            setManualModel={setAiManualModel} setInstructions={setAiInstructions} setActiveChat={setActiveAiChat} setChatTitle={setAiChatTitle}
            setIncludeResume={setChatIncludeResume} setCareerIds={setChatCareerIds} setMessageText={setAiChatText} setWorkPanelOpen={setWorkPanelOpen}
            onLoadModels={loadAiModels} onSaveInstructions={saveAiInstructions} onCreateChat={createAiChat} onRenameChat={renameAiChat}
            onDeleteChat={deleteAiChat} onSendMessage={sendAiChatTurn} onConfirmPendingAction={confirmAiVariantAction} onCancelPendingAction={cancelAiVariantAction}
          />}
        </>}
        {toolsPanelOpen && <section className="tool-drawer panel" aria-label="Resume tools">
          <div className="panel-head"><div className="tool-drawer-heading"><strong>Resume tools</strong><span className="panel-subtle">Saved work and checks</span></div><button className="panel-close" aria-label="Close tools panel" onClick={() => setToolsPanelOpen(false)}>×</button></div>
          <div className="tool-drawer-content">
            <nav className="tool-view-nav" aria-label="Resume tools">
              <button className={toolView === 'history' ? 'selected' : ''} aria-pressed={toolView === 'history'} onClick={() => setToolView('history')}>History</button>
              <button className={toolView === 'library' ? 'selected' : ''} aria-pressed={toolView === 'library'} onClick={() => setToolView('library')}>Career Library</button>
              <button className={toolView === 'sharing' ? 'selected' : ''} aria-pressed={toolView === 'sharing'} onClick={() => setToolView('sharing')}>Sharing</button>
              <button className={toolView === 'tailor' ? 'selected' : ''} aria-pressed={toolView === 'tailor'} onClick={() => setToolView('tailor')}>AI tailoring</button>
              <button className={toolView === 'analysis' ? 'selected' : ''} aria-pressed={toolView === 'analysis'} onClick={() => setToolView('analysis')}>ATS check</button>
            </nav>
            <ResumeToolPanels
              toolView={toolView} careerEntries={careerEntries} careerEntryId={careerEntryId} careerCategory={careerCategory}
              careerTitle={careerTitle} careerContent={careerContent} busy={busy} onEditCareerEntry={editCareerEntry}
              onDeleteCareerEntry={deleteCareerEntry} onCareerCategoryChange={setCareerCategory} onCareerTitleChange={setCareerTitle}
              onCareerContentChange={setCareerContent} onSaveCareerEntry={saveCareerEntry} onResetCareerForm={resetCareerForm}
              versions={versions} variants={variants} compareBefore={compareBefore} compareAfter={compareAfter} versionDiff={versionDiff}
              onChooseCompareBefore={chooseCompareBefore} onChooseCompareAfter={chooseCompareAfter} onCompareVersions={compareVersions}
              onBeginMerge={beginMerge} onSetSource={setSource} onCreateShare={createShare} onBeginApply={beginApply} onRestore={restore}
              shareLinks={shareLinks} onRevokeShare={revokeShare} head={head} aiProvider={aiProvider}
              aiModel={aiModel} aiApiKey={aiApiKey} aiModels={aiModels} aiCatalogAvailable={aiCatalogAvailable}
              aiManualModel={aiManualModel} aiModelsLoading={aiModelsLoading} aiProposal={aiProposal} aiVariantName={aiVariantName}
              jobDescription={jobDescription} onAiProviderChange={value => { setAiProvider(value); setAiApiKey(''); setAiModels([]); setAiCatalogAvailable(null); setAiManualModel(false); setAiModel(''); setAiProposal(null) }}
              onAiModelChange={value => { setAiModel(value); setAiProposal(null) }}
              onAiApiKeyChange={value => { setAiApiKey(value); setAiModels([]); setAiCatalogAvailable(null); setAiManualModel(false); setAiModel(''); setAiProposal(null) }}
              onAiManualModelChange={setAiManualModel} onLoadAiModels={loadAiModels}
              onJobDescriptionChange={value => { setJobDescription(value); setAiProposal(null) }}
              onForgetAiKey={() => { setAiApiKey(''); setAiModels([]); setAiCatalogAvailable(null); setAiManualModel(false); setAiModel(''); setAiProposal(null) }}
              onGenerateAiProposal={generateAiProposal} onAiVariantNameChange={setAiVariantName} onSaveAiProposal={saveAiProposal}
              analysis={analysis} onAnalyzeResume={analyzeResume}
            />
          </div>
        </section>}
        {leftPanelOpen && previewOpen && <div className={`panel-resizer ${toolsPanelOpen ? 'tools-resizer' : ''}`} role="separator" aria-label={`Resize ${toolsPanelOpen ? 'resume tools' : workspaceMode === 'editor' ? 'LaTeX' : 'AI chat'} panel`} aria-orientation="vertical" aria-valuemin={toolsPanelOpen ? 400 : 360} aria-valuemax={toolsPanelOpen ? 900 : 1100} aria-valuenow={Math.round(toolsPanelOpen ? toolsWidth : editorWidth)} tabIndex={0} onPointerDown={toolsPanelOpen ? resizeTools : resizeEditor} onKeyDown={toolsPanelOpen ? resizeToolsWithKeys : resizeEditorWithKeys} />}
        {previewOpen && <div className="preview-panel panel">
          <div className="panel-head"><div><strong>PDF preview</strong><span className="preview-dot" /></div><button className="panel-close" aria-label="Close PDF preview panel" onClick={() => setPreviewOpen(false)}>×</button></div>
          {compile?.state === 'SUCCEEDED'
            ? pdfUrl ? <PdfDocumentView src={pdfUrl} /> : <div className="pdf-placeholder" role="status"><span className="pdf-placeholder-mark">PDF</span><strong>Opening your PDF…</strong><p>The compiled document is being prepared for preview.</p></div>
            : <div className="pdf-placeholder" role="status"><span className="pdf-placeholder-mark">PDF</span><strong>{compile && !['FAILED', 'TIMED_OUT'].includes(compile.state) ? 'Compiling your resume…' : compile ? 'PDF preview unavailable' : 'Your PDF will appear here'}</strong><p>{compile ? compile.message : 'Compile the resume to see the document here.'}</p>{(!compile || ['FAILED', 'TIMED_OUT'].includes(compile.state)) && <button className="button compile" disabled={busy || workspaceLoading} onClick={compileSource}>{compile ? 'Try compiling again' : 'Compile PDF'}</button>}</div>}
          <div className="compile-status" role="status" aria-live="polite">{compile ? <><span className={compile.state === 'FAILED' || compile.state === 'TIMED_OUT' ? 'status-bad' : 'status-good'}>● {compile.state}</span><span>{compile.message}</span></> : <><span className="status-good">● READY</span><span>Compile to view your typeset PDF</span></>}</div>
        </div>}
      </section>

      <WorkspaceDialogs
        busy={busy} error={error} projectName={projectName} activeAction={activeAction} variants={variants}
        newProjectOpen={newProjectOpen} setNewProjectOpen={setNewProjectOpen} setProjectName={setProjectName} onCreateProject={createProject}
        applySource={applySource} setApplySource={setApplySource} applyTarget={applyTarget} setApplyTarget={setApplyTarget}
        applyPreview={applyPreview} setApplyPreview={setApplyPreview} onPreviewApply={previewChange}
        applyMessage={applyMessage} setApplyMessage={setApplyMessage} onConfirmApply={confirmApply}
        mergeOpen={mergeOpen} setMergeOpen={setMergeOpen} mergeSource={mergeSource} setMergeSource={setMergeSource}
        mergeTarget={mergeTarget} setMergeTarget={setMergeTarget} mergePreview={mergePreview} setMergePreview={setMergePreview}
        onPreviewMerge={previewMerge} mergeChoices={mergeChoices} setMergeChoices={setMergeChoices}
        resolvedMergeContent={resolvedMergeContent} mergeMessage={mergeMessage} setMergeMessage={setMergeMessage} onConfirmMerge={confirmMerge}
        shareDialog={shareDialog} setShareDialog={setShareDialog} createdShareUrl={createdShareUrl}
      />
    </>}
    </div>
    </div>
  </main>
}
