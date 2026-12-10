/**
 * Models and providers the in-app AI builder can use.
 *
 * Defaults to Google Gemini (gemini-2.5-flash / gemini-2.5-pro) as the zero-cost
 * platform engine, with OpenAI-compatible open-source/free-tier endpoints
 * (Ollama, OpenRouter, Groq, Together AI) and BYOK frontier providers.
 */

export type AgentProviderId =
  | 'google'
  | 'ollama'
  | 'openrouter'
  | 'groq'
  | 'together'
  | 'anthropic'
  | 'openai'
  | 'xai';

export interface AgentProviderOption {
  id: AgentProviderId;
  label: string;
  /** Env var that supplies the key (or base URL for Ollama) when no setting is stored. */
  envVar: string;
  /** Input placeholder hint for the key field. */
  keyPlaceholder: string;
  /** Where the user creates an API key or pulls models. */
  consoleUrl: string;
  consoleLabel: string;
}

export const AGENT_PROVIDERS: AgentProviderOption[] = [
  {
    id: 'google',
    label: 'Google Gemini (Default)',
    envVar: 'GEMINI_API_KEY',
    keyPlaceholder: 'AIza...',
    consoleUrl: 'https://aistudio.google.com/apikey',
    consoleLabel: 'Google AI Studio',
  },
  {
    id: 'ollama',
    label: 'Ollama (Local Open-Weights)',
    envVar: 'OLLAMA_BASE_URL',
    keyPlaceholder: 'http://127.0.0.1:11434/v1',
    consoleUrl: 'https://ollama.com/library',
    consoleLabel: 'Ollama Library',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter (Free Open Models)',
    envVar: 'OPENROUTER_API_KEY',
    keyPlaceholder: 'sk-or-v1-...',
    consoleUrl: 'https://openrouter.ai/keys',
    consoleLabel: 'OpenRouter Keys',
  },
  {
    id: 'groq',
    label: 'Groq (Fast Open-Weights)',
    envVar: 'GROQ_API_KEY',
    keyPlaceholder: 'gsk_...',
    consoleUrl: 'https://console.groq.com/keys',
    consoleLabel: 'Groq Console',
  },
  {
    id: 'together',
    label: 'Together AI',
    envVar: 'TOGETHER_API_KEY',
    keyPlaceholder: 'tgp_v1_...',
    consoleUrl: 'https://api.together.ai/settings/api-keys',
    consoleLabel: 'Together Console',
  },
  {
    id: 'anthropic',
    label: 'Anthropic (BYOK)',
    envVar: 'ANTHROPIC_API_KEY',
    keyPlaceholder: 'sk-ant-...',
    consoleUrl: 'https://console.anthropic.com/settings/keys',
    consoleLabel: 'Anthropic Console',
  },
  {
    id: 'openai',
    label: 'OpenAI (BYOK)',
    envVar: 'OPENAI_API_KEY',
    keyPlaceholder: 'sk-...',
    consoleUrl: 'https://platform.openai.com/api-keys',
    consoleLabel: 'OpenAI Platform',
  },
  {
    id: 'xai',
    label: 'xAI Grok (BYOK)',
    envVar: 'XAI_API_KEY',
    keyPlaceholder: 'xai-...',
    consoleUrl: 'https://console.x.ai',
    consoleLabel: 'xAI Console',
  },
];

export interface AgentModelOption {
  id: string;
  label: string;
  provider: AgentProviderId;
  legacy?: boolean;
}

export const AGENT_MODELS: AgentModelOption[] = [
  { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', provider: 'google' },
  { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', provider: 'google' },
  { id: 'qwen2.5-coder:14b', label: 'Qwen 2.5 Coder 14B (Ollama)', provider: 'ollama' },
  { id: 'llama3.3:latest', label: 'Llama 3.3 (Ollama)', provider: 'ollama' },
  { id: 'mistral:latest', label: 'Mistral (Ollama)', provider: 'ollama' },
  { id: 'meta-llama/llama-3.3-70b-instruct:free', label: 'Llama 3.3 70B Free (OpenRouter)', provider: 'openrouter' },
  { id: 'qwen/qwen-2.5-coder-32b-instruct:free', label: 'Qwen 2.5 Coder 32B Free (OpenRouter)', provider: 'openrouter' },
  { id: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B (Groq)', provider: 'groq' },
  { id: 'llama-3.1-8b-instant', label: 'Llama 3.1 8B Instant (Groq)', provider: 'groq' },
  { id: 'meta-llama/Llama-3.3-70B-Instruct-Turbo-Free', label: 'Llama 3.3 70B Free (Together)', provider: 'together' },
  { id: 'claude-sonnet-4-5', label: 'Claude Sonnet 4.5', provider: 'anthropic' },
  { id: 'claude-opus-5', label: 'Opus 5', provider: 'anthropic' },
  { id: 'claude-sonnet-5', label: 'Sonnet 5', provider: 'anthropic' },
  { id: 'claude-fable-5', label: 'Fable 5', provider: 'anthropic', legacy: true },
  { id: 'claude-opus-4-8', label: 'Opus 4.8', provider: 'anthropic', legacy: true },
  { id: 'gpt-5.5', label: 'GPT-5.5', provider: 'openai' },
  { id: 'gpt-5-mini', label: 'GPT-5 Mini', provider: 'openai' },
  { id: 'gemini-3.1-pro-preview', label: 'Gemini 3.1 Pro', provider: 'google', legacy: true },
  { id: 'gemini-3.5-flash', label: 'Gemini 3.5 Flash', provider: 'google', legacy: true },
  { id: 'grok-4.5', label: 'Grok 4.5', provider: 'xai' },
  { id: 'grok-4.3', label: 'Grok 4.3', provider: 'xai' },
];

export const DEFAULT_AGENT_MODEL = 'gemini-2.5-flash';

const LEGACY_REVIEW_MODEL_BY_PROVIDER: Partial<Record<AgentProviderId, string>> = {
  anthropic: 'claude-haiku-4-5',
  openai: 'gpt-5-mini',
  google: 'gemini-2.5-flash',
  xai: 'grok-4.3',
};

export function providerOfModel(id: string): AgentProviderId | null {
  const pickerProvider = AGENT_MODELS.find((model) => model.id === id)?.provider;
  if (pickerProvider) return pickerProvider;
  const reviewEntry = (Object.entries(LEGACY_REVIEW_MODEL_BY_PROVIDER) as Array<[AgentProviderId, string]>)
    .find(([, modelId]) => modelId === id);
  return reviewEntry ? reviewEntry[0] : null;
}

export function isAllowedModel(id: string): boolean {
  return AGENT_MODELS.some((model) => model.id === id);
}

interface ModelPricing {
  input: number;
  output: number;
  cacheWrite: number;
  cacheRead: number;
}

const MODEL_PRICING: Record<string, ModelPricing> = {
  'gemini-2.5-flash': { input: 0.15, output: 0.6, cacheWrite: 0.15, cacheRead: 0.0375 },
  'gemini-2.5-pro': { input: 1.25, output: 10, cacheWrite: 1.25, cacheRead: 0.3125 },
  'qwen2.5-coder:14b': { input: 0, output: 0, cacheWrite: 0, cacheRead: 0 },
  'llama3.3:latest': { input: 0, output: 0, cacheWrite: 0, cacheRead: 0 },
  'mistral:latest': { input: 0, output: 0, cacheWrite: 0, cacheRead: 0 },
  'meta-llama/llama-3.3-70b-instruct:free': { input: 0, output: 0, cacheWrite: 0, cacheRead: 0 },
  'qwen/qwen-2.5-coder-32b-instruct:free': { input: 0, output: 0, cacheWrite: 0, cacheRead: 0 },
  'llama-3.3-70b-versatile': { input: 0.59, output: 0.79, cacheWrite: 0.59, cacheRead: 0.59 },
  'llama-3.1-8b-instant': { input: 0.05, output: 0.08, cacheWrite: 0.05, cacheRead: 0.05 },
  'meta-llama/Llama-3.3-70B-Instruct-Turbo-Free': { input: 0, output: 0, cacheWrite: 0, cacheRead: 0 },
  'claude-sonnet-4-5': { input: 3, output: 15, cacheWrite: 3.75, cacheRead: 0.3 },
  'claude-opus-5': { input: 5, output: 25, cacheWrite: 6.25, cacheRead: 0.5 },
  'claude-fable-5': { input: 10, output: 50, cacheWrite: 12.5, cacheRead: 1 },
  'claude-sonnet-5': { input: 2, output: 10, cacheWrite: 2.5, cacheRead: 0.2 },
  'claude-opus-4-8': { input: 5, output: 25, cacheWrite: 6.25, cacheRead: 0.5 },
  'claude-haiku-4-5': { input: 1, output: 5, cacheWrite: 1.25, cacheRead: 0.1 },
  'gpt-5.5': { input: 5, output: 30, cacheWrite: 5, cacheRead: 0.5 },
  'gpt-5-mini': { input: 0.25, output: 2, cacheWrite: 0.25, cacheRead: 0.025 },
  'gemini-3.1-pro-preview': { input: 2, output: 12, cacheWrite: 2, cacheRead: 0.2 },
  'gemini-3.5-flash': { input: 1.5, output: 9, cacheWrite: 1.5, cacheRead: 0.15 },
  'grok-4.5': { input: 2, output: 6, cacheWrite: 2, cacheRead: 0.3 },
  'grok-4.3': { input: 1.25, output: 2.5, cacheWrite: 1.25, cacheRead: 0.2 },
};

export interface TokenUsageBreakdown {
  inputTokens: number;
  outputTokens: number;
  cacheWriteTokens: number;
  cacheReadTokens: number;
}

export function estimateCostUsd(model: string, usage: TokenUsageBreakdown): number | null {
  const pricing = MODEL_PRICING[model];
  if (!pricing) return null;

  return (
    (usage.inputTokens * pricing.input +
      usage.outputTokens * pricing.output +
      usage.cacheWriteTokens * pricing.cacheWrite +
      usage.cacheReadTokens * pricing.cacheRead) / 1_000_000
  );
}
