import { lazy, Suspense, useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import type { AiChatMessage, AiConversation, AiModelOption, AiPendingVariantAction, CareerEntry, Project } from '../types'
import { aiProviders } from '../types'

const MarkdownMessage = lazy(() => import('./MarkdownMessage'))

type Props = {
  project: Project; busy: boolean; loading: boolean; provider: string; apiKey: string; model: string
  models: AiModelOption[]; catalogAvailable: boolean | null; manualModel: boolean; modelsLoading: boolean
  instructions: string; savedInstructions: string; chats: AiConversation[]; activeChat: string; chatTitle: string
  messages: AiChatMessage[]; pendingActions: AiPendingVariantAction[]; toolActivity: string[]; messageText: string
  includeResume: boolean; careerEntries: CareerEntry[]; careerIds: string[]; source: string
  setProvider: (value: string) => void; setApiKey: (value: string) => void; setModel: (value: string) => void
  setModels: (value: AiModelOption[]) => void; setCatalogAvailable: (value: boolean | null) => void
  setManualModel: (value: boolean) => void; setInstructions: (value: string) => void
  setActiveChat: (value: string) => void; setChatTitle: (value: string) => void
  setIncludeResume: (value: boolean) => void; setCareerIds: Dispatch<SetStateAction<string[]>>
  setMessageText: (value: string) => void; setWorkPanelOpen: (value: boolean) => void
  onLoadModels: () => void; onSaveInstructions: () => Promise<boolean>; onCreateChat: () => void; onRenameChat: () => void
  onDeleteChat: () => void; onSendMessage: () => void
  onConfirmPendingAction: (action: AiPendingVariantAction) => void; onCancelPendingAction: (action: AiPendingVariantAction) => void
}

export function AiChatPanel(props: Props) {
  const {
    project, busy, loading, provider, apiKey, model, models, catalogAvailable, manualModel, modelsLoading,
    instructions, savedInstructions, chats, activeChat, chatTitle, messages, pendingActions, toolActivity,
    messageText, includeResume, careerEntries, careerIds, source, setProvider, setApiKey, setModel, setModels,
    setCatalogAvailable, setManualModel, setInstructions, setActiveChat, setChatTitle, setIncludeResume,
    setCareerIds, setMessageText, setWorkPanelOpen, onLoadModels, onSaveInstructions, onCreateChat,
    onRenameChat, onDeleteChat, onSendMessage, onConfirmPendingAction, onCancelPendingAction,
  } = props
  const [settingsOpen, setSettingsOpen] = useState(() => !apiKey.trim() || !model.trim())
  const [contextOpen, setContextOpen] = useState(false)
  const isConfigured = Boolean(apiKey.trim() && model.trim())

  function resetProvider(value: string) {
    setProvider(value)
    setApiKey('')
    setModels([])
    setCatalogAvailable(null)
    setManualModel(false)
    setModel('')
  }

  async function saveSetupAndOpenChat() {
    if (!isConfigured) return
    const saved = instructions === savedInstructions || await onSaveInstructions()
    if (saved) setSettingsOpen(false)
  }

  if (settingsOpen || !isConfigured) return <section className="history-panel panel ai-chat-panel ai-setup-panel">
    <header className="ai-setup-header">
      <div><span className="eyebrow">AI ASSISTANT SETUP</span><h2>Connect your AI provider</h2><p>Choose a provider and model, then add your own API key. The key stays in this browser session and is sent only to that provider.</p></div>
      {isConfigured && <button className="text-button" onClick={() => setSettingsOpen(false)}>Back to chat</button>}
      <button className="panel-close" aria-label="Close AI chat panel" onClick={() => setWorkPanelOpen(false)}>×</button>
    </header>
    <div className="ai-setup-fields">
      <label className="ai-setup-field">Provider<select value={provider} onChange={event => resetProvider(event.target.value)}>{aiProviders.map(([id, label]) => <option value={id} key={id}>{label}</option>)}</select><small>Read-only tools can inspect “{project.name}”. New variants need your confirmation.</small></label>
      <label className="ai-setup-field">API key<input type="password" autoComplete="off" value={apiKey} onChange={event => { setApiKey(event.target.value); setModels([]); setCatalogAvailable(null); setManualModel(false); setModel('') }} maxLength={512} placeholder="Paste your provider key" /><small>Required for this session. It is not saved to your account.</small></label>
      <div className="ai-setup-field ai-setup-model"><label htmlFor="ai-setup-model-id">Model</label><div className="ai-model-row">{models.length > 0 && !manualModel ? <select id="ai-setup-model-id" value={model} onChange={event => event.target.value === '__manual__' ? setManualModel(true) : setModel(event.target.value)}>{models.map(item => <option key={item.id} value={item.id}>{item.displayName} · {item.id}</option>)}<option value="__manual__">Enter a model ID manually…</option></select> : <input id="ai-setup-model-id" value={model} onChange={event => setModel(event.target.value)} maxLength={160} placeholder="Load models or enter an ID" />}{manualModel && models.length > 0 && <button className="text-button" type="button" onClick={() => setManualModel(false)}>Choose from list</button>}<button className="button" type="button" disabled={modelsLoading || !apiKey.trim()} onClick={onLoadModels}>{modelsLoading ? 'Loading…' : 'Load models'}</button></div><small>{catalogAvailable === false ? 'Enter this provider’s model ID manually.' : 'The model list is optional; manual entry is available.'}</small></div>
    </div>
    <section className="ai-system-prompt">
      <div><h3>System prompt</h3><p>Set the additional instructions the assistant should follow in your resume conversations.</p></div>
      <label className="visually-hidden" htmlFor="ai-system-prompt">System prompt</label>
      <textarea id="ai-system-prompt" value={instructions} maxLength={8000} onChange={event => setInstructions(event.target.value)} placeholder="For example: use concise, direct language. Never invent experience, dates, skills, or results." />
      <div className="ai-setup-actions"><small>{instructions.length}/8000 characters · {instructions !== savedInstructions ? 'unsaved changes' : 'saved'}</small><button className="button" disabled={busy || instructions === savedInstructions} onClick={() => void onSaveInstructions()}>Save prompt</button></div>
    </section>
    <footer className="ai-setup-footer"><span>{isConfigured ? `${provider} · ${model}` : 'A provider, API key, and model are required to open chat.'}</span><button className="button primary" disabled={!isConfigured || busy} onClick={() => void saveSetupAndOpenChat()}>Open chat</button></footer>
  </section>

  return <section className="history-panel panel ai-chat-panel ai-conversation-panel">
    <header className="ai-chat-header"><div><span className="eyebrow">PRIVATE CHAT · SAVED TO YOUR ACCOUNT</span><h2>AI application assistant</h2><span className="ai-provider-status">{provider} · {model}</span></div><div className="ai-chat-header-actions"><button className="button" onClick={() => setSettingsOpen(true)}>Settings</button><button className="button" disabled={busy || loading} onClick={onCreateChat}>+ New chat</button><button className="panel-close" aria-label="Close AI chat panel" onClick={() => setWorkPanelOpen(false)}>×</button></div></header>
    <p className="analysis-disclaimer">Your provider receives each message and only the resume or Career Library details you select.</p>
    <div className="ai-chat-toolbar">
      <label className="ai-chat-picker">Saved chats<select aria-label="Saved chats" value={activeChat} onChange={event => setActiveChat(event.target.value)}><option value="">Choose a chat</option>{chats.map(chat => <option value={chat.id} key={chat.id}>{chat.title}</option>)}</select></label>
      {activeChat && <><label className="ai-chat-name">Chat title<input aria-label="Chat title" value={chatTitle} maxLength={120} onChange={event => setChatTitle(event.target.value)} /></label><div className="ai-chat-title-actions"><button className="button" disabled={busy || !chatTitle.trim()} onClick={onRenameChat}>Rename</button><button className="text-button" disabled={busy || loading} onClick={onDeleteChat}>Delete</button></div></>}
    </div>
    <div className="ai-chat-layout">
      <div className="ai-chat-main">
        <div className="ai-chat-messages" aria-live="polite">{activeChat ? messages.length ? messages.map(message => <article className={`ai-chat-message ${message.role}`} key={message.id}><div><strong>{message.role === 'user' ? 'You' : 'Assistant'}</strong><time>{new Date(message.createdAt).toLocaleString()}{message.model ? ` · ${message.model}` : ''}</time></div><div className="ai-message-content"><Suspense fallback={<p>{message.content}</p>}><MarkdownMessage content={message.content} /></Suspense></div></article>) : <p className="history-empty">Ask a question about your resume or application. Selected context is sent only with the next message.</p> : <p className="history-empty">Create a chat to begin. Your conversations remain private to your account.</p>}
          {toolActivity.length > 0 && <div className="ai-tool-activity" aria-label="Workspace actions used"><strong>Workspace activity</strong>{toolActivity.map((item, index) => <span key={`${item}-${index}`}>• {item}</span>)}</div>}
          {pendingActions.map(pending => <article className="ai-action-card" key={pending.id}><div><span className="eyebrow">REVIEW BEFORE SAVING</span><h3>Create variant “{pending.targetVariant}”</h3></div><p>Based on <strong>{pending.sourceVariant}</strong>. This proposal has not changed any resume variant.</p><details><summary>Review proposed changes</summary><pre className="ai-diff">{pending.diff || 'No text differences.'}</pre></details><div className="ai-action-buttons"><button className="button primary" disabled={busy || loading} onClick={() => onConfirmPendingAction(pending)}>Confirm and save new variant</button><button className="button" disabled={busy || loading} onClick={() => onCancelPendingAction(pending)}>Discard proposal</button></div></article>)}
        </div>
        <div className="ai-chat-composer">
          <div className="ai-context-strip"><span className="ai-context-label">Context</span>{includeResume && <span className="ai-context-chip">Resume draft</span>}{careerEntries.filter(entry => careerIds.includes(entry.id)).map(entry => <span className="ai-context-chip" key={entry.id}>{entry.title}</span>)}{!includeResume && careerIds.length === 0 && <span className="ai-context-empty">No context added</span>}<button type="button" className="text-button" aria-expanded={contextOpen} onClick={() => setContextOpen(open => !open)}>{contextOpen ? 'Done' : 'Edit context'}</button></div>
          {contextOpen && <div className="ai-context-picker"><label><input type="checkbox" checked={includeResume} onChange={event => setIncludeResume(event.target.checked)} /> Current resume draft</label>{careerEntries.length ? careerEntries.map(entry => <label key={entry.id}><input type="checkbox" checked={careerIds.includes(entry.id)} onChange={event => setCareerIds(ids => event.target.checked ? [...ids, entry.id] : ids.filter(id => id !== entry.id))} />{entry.title}</label>) : <small>Add details to Career Library to include them here.</small>}</div>}
          <details className="ai-context-preview"><summary>{includeResume || careerIds.length ? 'Preview selected context' : 'No context selected'}</summary>{includeResume && <div><strong>Current resume draft</strong><p>{source.slice(0, 220)}{source.length > 220 ? '…' : ''}</p></div>}{careerEntries.filter(entry => careerIds.includes(entry.id)).map(entry => <div key={entry.id}><strong>{entry.category} · {entry.title}</strong><p>{entry.content.slice(0, 160)}{entry.content.length > 160 ? '…' : ''}</p></div>)}</details>
          <label className="dialog-field ai-message-compose">Message<textarea value={messageText} maxLength={12000} onChange={event => setMessageText(event.target.value)} placeholder="Ask for feedback, wording ideas, or help planning an application…" /></label>
        </div>
        <div className="ai-chat-send"><small>{includeResume || careerIds.length ? 'Selected context will be sent with this turn.' : 'No resume or Career Library content selected.'}</small><button className="button primary" disabled={!activeChat || loading || !apiKey.trim() || !model.trim() || !messageText.trim()} onClick={onSendMessage}>{loading ? 'Waiting for provider…' : 'Send message'}</button></div>
      </div>
    </div>
  </section>
}
