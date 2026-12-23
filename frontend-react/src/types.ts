export type Project = { id: string; name: string; defaultBranch: string }
export type Version = { id: string; branch: string; message: string; createdAt: string; fileName: string; content: string }
export type Variant = { name: string; head: string; default: boolean }
export type Compile = { id: string; state: string; message: string }
export type UserProfile = { email: string | null; displayName: string | null }
export type ShareLink = { id: string; versionId: string; createdAt: string; expiresAt: string; viewCount: number }
export type CsrfResponse = { token: string; headerName: string }
export type ApplyPreview = {
  sourceVersionId: string; sourceMessage: string; sourceBranch: string; targetBranch: string; targetHead: string
  sourceDiff: string; beforeContent: string | null; afterContent: string | null; canApply: boolean; explanation: string
}
export type MergeSegment = { conflict: boolean; content: string; baseContent: string | null; targetContent: string | null; sourceContent: string | null }
export type MergePreview = {
  sourceBranch: string; targetBranch: string; sourceHead: string; targetHead: string; baseVersionId: string
  sourceMessage: string; targetContent: string; segments: MergeSegment[]; canMerge: boolean; explanation: string
}
export type MergeChoice = 'base' | 'target' | 'source'
export type AnalysisReport = {
  readiness: { id: string; title: string; status: string; explanation: string }[]
  jobMatch: { matchedTerms: number; totalTerms: number; matched: string[]; missing: string[] }
}
export type AiProposal = { provider: string; model: string; sourceVariant: string; sourceHead: string; content: string; diff: string }
export type AiModelOption = { id: string; displayName: string }
export type AiModelCatalog = { provider: string; available: boolean; models: AiModelOption[] }
export type CareerEntry = { id: string; category: string; title: string; content: string; createdAt: string; updatedAt: string }
export type AiConversation = { id: string; title: string; createdAt: string; updatedAt: string }
export type AiChatMessage = { id: string; role: 'user' | 'assistant'; content: string; provider: string | null; model: string | null; createdAt: string }
export type AiPendingVariantAction = { id: string; projectId: string; sourceVariant: string; sourceHead: string; targetVariant: string; versionMessage: string; content: string; diff: string; status: string; createdAt: string }
export type AiChatTurnResponse = { messages: AiChatMessage[]; pendingActions: AiPendingVariantAction[]; toolActivity: string[] }
export type WorkspaceMode = 'editor' | 'chat'
export type ToolView = 'history' | 'library' | 'sharing' | 'tailor' | 'analysis'

export const aiProviders = [
  ['OPENAI', 'OpenAI'], ['GEMINI', 'Gemini'], ['ANTHROPIC', 'Anthropic'], ['OPENROUTER', 'OpenRouter'],
  ['GROQ', 'Groq'], ['DEEPSEEK', 'DeepSeek'], ['MISTRAL', 'Mistral'], ['TOGETHER', 'Together AI'],
  ['FIREWORKS', 'Fireworks AI'], ['CEREBRAS', 'Cerebras'], ['XAI', 'xAI'],
] as const

