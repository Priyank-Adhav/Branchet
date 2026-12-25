import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ApiClient } from '../../core/api/api-client.service';
import { AiChatMessage, AiConversation, AiModelOption, AiPendingVariantAction, CareerEntry } from '../../core/workspace/workspace.models';
import { MarkdownMessageComponent } from './markdown-message.component';

const PROVIDERS = [
  ['OPENAI', 'OpenAI'], ['GEMINI', 'Gemini'], ['ANTHROPIC', 'Anthropic'], ['OPENROUTER', 'OpenRouter'],
  ['GROQ', 'Groq'], ['DEEPSEEK', 'DeepSeek'], ['MISTRAL', 'Mistral'], ['TOGETHER', 'Together AI'],
  ['FIREWORKS', 'Fireworks AI'], ['CEREBRAS', 'Cerebras'], ['XAI', 'xAI'],
];

@Component({
  selector: 'app-ai-chat-panel',
  standalone: true,
  imports: [DatePipe, MarkdownMessageComponent],
  templateUrl: './ai-chat-panel.component.html',
  styleUrl: './ai-chat-panel.component.scss',
})
export class AiChatPanelComponent implements OnChanges {
  @Input({ required: true }) projectId = '';
  @Input({ required: true }) projectName = '';
  @Input({ required: true }) variant = '';
  @Input({ required: true }) source = '';
  @Input() refreshToken = 0;
  @Output() variantCreated = new EventEmitter<string>();

  private readonly api = inject(ApiClient);
  protected readonly providers = PROVIDERS;
  protected readonly provider = signal('OPENAI');
  protected readonly apiKey = signal('');
  protected readonly model = signal('');
  protected readonly models = signal<AiModelOption[]>([]);
  protected readonly catalogAvailable = signal<boolean | null>(null);
  protected readonly manualModel = signal(false);
  protected readonly modelsLoading = signal(false);
  protected readonly settingsOpen = signal(true);
  protected readonly instructions = signal('');
  protected readonly savedInstructions = signal('');
  protected readonly chats = signal<AiConversation[]>([]);
  protected readonly manageChat = signal(false);
  protected readonly activeChat = signal('');
  protected readonly chatTitle = signal('');
  protected readonly messages = signal<AiChatMessage[]>([]);
  protected readonly pendingActions = signal<AiPendingVariantAction[]>([]);
  protected readonly toolActivity = signal<string[]>([]);
  protected readonly careerEntries = signal<CareerEntry[]>([]);
  protected readonly careerEntryIds = signal<string[]>([]);
  protected readonly includeResume = signal(true);
  protected readonly contextOpen = signal(false);
  protected readonly messageText = signal('');
  protected readonly busy = signal(false);
  protected readonly sending = signal(false);
  protected readonly error = signal('');

  get configured(): boolean {
    return Boolean(this.apiKey().trim() && this.model().trim());
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['projectId'] && this.projectId) void this.loadPanel();
    else if (changes['refreshToken']) void this.loadCareerEntries();
  }

  protected async loadPanel(): Promise<void> {
    this.error.set('');
    try {
      const [chats, instructions, entries] = await Promise.all([
        this.api.get<AiConversation[]>('/api/ai/chats'),
        this.api.get<{ customInstructions: string }>('/api/ai/instructions'),
        this.api.get<CareerEntry[]>('/api/career-library'),
      ]);
      this.chats.set(chats);
      this.instructions.set(instructions.customInstructions || '');
      this.savedInstructions.set(instructions.customInstructions || '');
      this.careerEntries.set(entries);
      const initial = chats[0];
      if (initial) await this.selectChat(initial.id);
    } catch (reason) {
      this.error.set(this.message(reason, 'Could not load AI chat.'));
    }
  }

  private async loadCareerEntries(): Promise<void> {
    try { this.careerEntries.set(await this.api.get<CareerEntry[]>('/api/career-library')); }
    catch (reason) { this.error.set(this.message(reason, 'Could not refresh the Career Library.')); }
  }

  protected async loadModels(): Promise<void> {
    if (!this.apiKey().trim() || this.modelsLoading()) return;
    this.modelsLoading.set(true);
    this.error.set('');
    try {
      const catalog = await this.api.post<{ available: boolean; models: AiModelOption[] }>('/api/ai/models', {
        provider: this.provider(), apiKey: this.apiKey(),
      });
      this.models.set(catalog.models);
      this.catalogAvailable.set(catalog.available);
      this.manualModel.set(catalog.models.length === 0);
      if (catalog.models.length && !catalog.models.some(item => item.id === this.model())) this.model.set(catalog.models[0].id);
    } catch (reason) {
      this.models.set([]);
      this.catalogAvailable.set(null);
      this.error.set(this.message(reason, 'Could not load models from this provider.'));
    } finally {
      this.modelsLoading.set(false);
    }
  }

  protected changeProvider(provider: string): void {
    this.provider.set(provider);
    this.apiKey.set('');
    this.model.set('');
    this.models.set([]);
    this.manualModel.set(false);
    this.catalogAvailable.set(null);
  }

  protected chooseListedModel(): void {
    if (!this.models().some(item => item.id === this.model())) this.model.set(this.models()[0]?.id || '');
    this.manualModel.set(false);
  }

  protected async saveInstructions(): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      const saved = await this.api.put<{ customInstructions: string }>('/api/ai/instructions', {
        customInstructions: this.instructions(),
      });
      this.instructions.set(saved.customInstructions);
      this.savedInstructions.set(saved.customInstructions);
    } catch (reason) {
      this.error.set(this.message(reason, 'Could not save AI instructions.'));
    } finally {
      this.busy.set(false);
    }
  }

  protected async openChat(): Promise<void> {
    if (!this.configured) return;
    if (this.instructions() !== this.savedInstructions()) await this.saveInstructions();
    if (this.error()) return;
    this.settingsOpen.set(false);
    if (!this.activeChat()) await this.createChat();
  }

  protected async createChat(): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      const chat = await this.api.post<AiConversation>('/api/ai/chats', { title: 'New chat' });
      this.chats.set([chat, ...this.chats()]);
      await this.selectChat(chat.id);
    } catch (reason) {
      this.error.set(this.message(reason, 'Could not create a chat.'));
    } finally {
      this.busy.set(false);
    }
  }

  protected async selectChat(id: string): Promise<void> {
    this.manageChat.set(false);
    this.activeChat.set(id);
    const chat = this.chats().find(item => item.id === id);
    this.chatTitle.set(chat?.title || '');
    this.messages.set([]);
    this.pendingActions.set([]);
    this.toolActivity.set([]);
    if (!id) return;
    this.error.set('');
    try {
      const [messages, pending] = await Promise.all([
        this.api.get<AiChatMessage[]>('/api/ai/chats/' + id + '/messages'),
        this.api.get<AiPendingVariantAction[]>('/api/ai/chats/' + id + '/pending-actions'),
      ]);
      if (this.activeChat() !== id) return;
      this.messages.set(messages);
      this.pendingActions.set(pending);
    } catch (reason) {
      this.error.set(this.message(reason, 'Could not load this conversation.'));
    }
  }

  protected async renameChat(): Promise<void> {
    const id = this.activeChat();
    const title = this.chatTitle().trim();
    if (!id || !title) return;
    this.busy.set(true);
    try {
      const saved = await this.api.patch<AiConversation>('/api/ai/chats/' + id, { title });
      this.chats.set(this.chats().map(chat => chat.id === id ? saved : chat));
    } catch (reason) {
      this.error.set(this.message(reason, 'Could not rename this chat.'));
    } finally {
      this.busy.set(false);
    }
  }

  protected async deleteChat(): Promise<void> {
    const id = this.activeChat();
    const chat = this.chats().find(item => item.id === id);
    if (!id || !chat || !window.confirm('Delete “' + chat.title + '” and its saved messages?')) return;
    this.busy.set(true);
    try {
      await this.api.delete('/api/ai/chats/' + id);
      const remaining = this.chats().filter(item => item.id !== id);
      this.chats.set(remaining);
      if (remaining[0]) await this.selectChat(remaining[0].id);
      else {
        this.activeChat.set('');
        this.messages.set([]);
      }
    } catch (reason) {
      this.error.set(this.message(reason, 'Could not delete this chat.'));
    } finally {
      this.busy.set(false);
    }
  }

  protected async sendMessage(): Promise<void> {
    const text = this.messageText().trim();
    if (!text || !this.configured || this.sending()) return;
    let chatId = this.activeChat();
    if (!chatId) {
      await this.createChat();
      chatId = this.activeChat();
    }
    if (!chatId) return;
    this.sending.set(true);
    this.error.set('');
    try {
      const response = await this.api.post<{ messages: AiChatMessage[]; pendingActions: AiPendingVariantAction[]; toolActivity: string[] }>(
        '/api/ai/chats/' + chatId + '/turns', {
          provider: this.provider(),
          model: this.model(),
          apiKey: this.apiKey(),
          message: text,
          includeResume: this.includeResume(),
          resumeContent: this.includeResume() ? this.source : null,
          careerEntryIds: this.careerEntryIds(),
          projectId: this.projectId,
        });
      if (this.activeChat() !== chatId) return;
      this.messages.set(response.messages);
      this.pendingActions.set(response.pendingActions);
      this.toolActivity.set(response.toolActivity);
      this.messageText.set('');
      const current = this.chats().find(item => item.id === chatId);
      if (current) this.chats.set([{ ...current, updatedAt: new Date().toISOString() }, ...this.chats().filter(item => item.id !== chatId)]);
    } catch (reason) {
      this.error.set(this.message(reason, 'The AI request failed.'));
    } finally {
      this.sending.set(false);
    }
  }

  protected toggleCareerEntry(id: string, enabled: boolean): void {
    this.careerEntryIds.set(enabled ? [...this.careerEntryIds(), id] : this.careerEntryIds().filter(item => item !== id));
  }

  protected async confirmAction(action: AiPendingVariantAction): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      await this.api.post('/api/ai/pending-actions/' + action.id + '/confirm');
      this.pendingActions.set(this.pendingActions().filter(item => item.id !== action.id));
      this.variantCreated.emit(action.targetVariant);
    } catch (reason) {
      this.error.set(this.message(reason, 'Could not save that proposed variant.'));
    } finally {
      this.busy.set(false);
    }
  }

  protected async discardAction(action: AiPendingVariantAction): Promise<void> {
    this.busy.set(true);
    try {
      await this.api.delete('/api/ai/pending-actions/' + action.id);
      this.pendingActions.set(this.pendingActions().filter(item => item.id !== action.id));
    } catch (reason) {
      this.error.set(this.message(reason, 'Could not discard that proposal.'));
    } finally {
      this.busy.set(false);
    }
  }

  protected forgetKey(): void {
    this.apiKey.set('');
    this.model.set('');
    this.models.set([]);
    this.pendingActions.set([]);
    this.settingsOpen.set(true);
  }

  protected providerName(): string {
    return this.providers.find(([id]) => id === this.provider())?.[1] || this.provider();
  }

  private message(reason: unknown, fallback: string): string {
    return reason instanceof Error ? reason.message : fallback;
  }
}
