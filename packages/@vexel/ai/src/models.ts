/**
 * @vexel/ai — Model & Provider Catalog
 *
 * Pre-wires Google Gemini (2.5 Flash / 2.5 Pro) as the zero-cost platform default,
 * open-source/free-tier endpoints (Ollama, OpenRouter, Groq, Together AI),
 * and BYOK frontier providers (Anthropic, OpenAI, xAI).
 */

export type VexelAiProviderId =
  | 'gemini'
  | 'ollama'
  | 'openrouter'
  | 'groq'
  | 'together'
  | 'anthropic'
  | 'openai'
  | 'xai';

export interface VexelAiProviderMeta {
  id: VexelAiProviderId;
  label: string;
  envVars: readonly string[];
  defaultBaseUrl?: string;
  requiresApiKey: boolean;
  isFreeTierSupported: boolean;
  keyPlaceholder: string;
  consoleUrl: string;
}

export interface VexelAiModelMeta {
  id: string;
  label: string;
  provider: VexelAiProviderId;
  isDefault?: boolean;
  isFreeTier?: boolean;
  supportsTools: boolean;
  /** USD per 1M input/output tokens (0 for free/local tiers). */
  inputPerMillionUsd: number;
  outputPerMillionUsd: number;
}

export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
export const FALLBACK_GEMINI_PRO_MODEL = 'gemini-2.5-pro';

export const VEXEL_AI_PROVIDERS: readonly VexelAiProviderMeta[] = [
  {
    id: 'gemini',
    label: 'Google Gemini (Default)',
    envVars: ['VEXEL_GEMINI_API_KEY', 'GEMINI_API_KEY', 'GOOGLE_API_KEY'],
    requiresApiKey: true,
    isFreeTierSupported: true,
    keyPlaceholder: 'AIza...',
    consoleUrl: 'https://aistudio.google.com/apikey',
  },
  {
    id: 'ollama',
    label: 'Ollama (Local Open-Weights)',
    envVars: ['VEXEL_OLLAMA_BASE_URL', 'OLLAMA_BASE_URL'],
    defaultBaseUrl: 'http://127.0.0.1:11434/v1',
    requiresApiKey: false,
    isFreeTierSupported: true,
    keyPlaceholder: 'ollama (optional)',
    consoleUrl: 'https://ollama.com/library',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter (Free Open Models)',
    envVars: ['VEXEL_OPENROUTER_API_KEY', 'OPENROUTER_API_KEY'],
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    requiresApiKey: true,
    isFreeTierSupported: true,
    keyPlaceholder: 'sk-or-v1-...',
    consoleUrl: 'https://openrouter.ai/keys',
  },
  {
    id: 'groq',
    label: 'Groq (Fast Open-Weights)',
    envVars: ['VEXEL_GROQ_API_KEY', 'GROQ_API_KEY'],
    defaultBaseUrl: 'https://api.groq.com/openai/v1',
    requiresApiKey: true,
    isFreeTierSupported: true,
    keyPlaceholder: 'gsk_...',
    consoleUrl: 'https://console.groq.com/keys',
  },
  {
    id: 'together',
    label: 'Together AI',
    envVars: ['VEXEL_TOGETHER_API_KEY', 'TOGETHER_API_KEY'],
    defaultBaseUrl: 'https://api.together.xyz/v1',
    requiresApiKey: true,
    isFreeTierSupported: true,
    keyPlaceholder: 'tgp_v1_...',
    consoleUrl: 'https://api.together.ai/settings/api-keys',
  },
  {
    id: 'anthropic',
    label: 'Anthropic (BYOK)',
    envVars: ['VEXEL_ANTHROPIC_API_KEY', 'ANTHROPIC_API_KEY'],
    requiresApiKey: true,
    isFreeTierSupported: false,
    keyPlaceholder: 'sk-ant-...',
    consoleUrl: 'https://console.anthropic.com/settings/keys',
  },
  {
    id: 'openai',
    label: 'OpenAI (BYOK)',
    envVars: ['VEXEL_OPENAI_API_KEY', 'OPENAI_API_KEY'],
    requiresApiKey: true,
    isFreeTierSupported: false,
    keyPlaceholder: 'sk-...',
    consoleUrl: 'https://platform.openai.com/api-keys',
  },
  {
    id: 'xai',
    label: 'xAI Grok (BYOK)',
    envVars: ['VEXEL_XAI_API_KEY', 'XAI_API_KEY'],
    defaultBaseUrl: 'https://api.x.ai/v1',
    requiresApiKey: true,
    isFreeTierSupported: false,
    keyPlaceholder: 'xai-...',
    consoleUrl: 'https://console.x.ai',
  },
];

export const VEXEL_AI_MODELS: readonly VexelAiModelMeta[] = [
  {
    id: 'gemini-2.5-flash',
    label: 'Gemini 2.5 Flash',
    provider: 'gemini',
    isDefault: true,
    isFreeTier: true,
    supportsTools: true,
    inputPerMillionUsd: 0.15,
    outputPerMillionUsd: 0.6,
  },
  {
    id: 'gemini-2.5-pro',
    label: 'Gemini 2.5 Pro',
    provider: 'gemini',
    isFreeTier: true,
    supportsTools: true,
    inputPerMillionUsd: 1.25,
    outputPerMillionUsd: 10,
  },
  {
    id: 'qwen2.5-coder:14b',
    label: 'Qwen 2.5 Coder 14B (Ollama)',
    provider: 'ollama',
    isFreeTier: true,
    supportsTools: true,
    inputPerMillionUsd: 0,
    outputPerMillionUsd: 0,
  },
  {
    id: 'llama3.3:latest',
    label: 'Llama 3.3 (Ollama)',
    provider: 'ollama',
    isFreeTier: true,
    supportsTools: true,
    inputPerMillionUsd: 0,
    outputPerMillionUsd: 0,
  },
  {
    id: 'deepseek-r1:14b',
    label: 'DeepSeek R1 14B (Ollama)',
    provider: 'ollama',
    isFreeTier: true,
    supportsTools: false,
    inputPerMillionUsd: 0,
    outputPerMillionUsd: 0,
  },
  {
    id: 'mistral:latest',
    label: 'Mistral (Ollama)',
    provider: 'ollama',
    isFreeTier: true,
    supportsTools: true,
    inputPerMillionUsd: 0,
    outputPerMillionUsd: 0,
  },
  {
    id: 'meta-llama/llama-3.3-70b-instruct:free',
    label: 'Llama 3.3 70B Free (OpenRouter)',
    provider: 'openrouter',
    isFreeTier: true,
    supportsTools: true,
    inputPerMillionUsd: 0,
    outputPerMillionUsd: 0,
  },
  {
    id: 'qwen/qwen-2.5-coder-32b-instruct:free',
    label: 'Qwen 2.5 Coder 32B Free (OpenRouter)',
    provider: 'openrouter',
    isFreeTier: true,
    supportsTools: true,
    inputPerMillionUsd: 0,
    outputPerMillionUsd: 0,
  },
  {
    id: 'deepseek/deepseek-r1:free',
    label: 'DeepSeek R1 Free (OpenRouter)',
    provider: 'openrouter',
    isFreeTier: true,
    supportsTools: false,
    inputPerMillionUsd: 0,
    outputPerMillionUsd: 0,
  },
  {
    id: 'llama-3.3-70b-versatile',
    label: 'Llama 3.3 70B (Groq)',
    provider: 'groq',
    isFreeTier: true,
    supportsTools: true,
    inputPerMillionUsd: 0.59,
    outputPerMillionUsd: 0.79,
  },
  {
    id: 'llama-3.1-8b-instant',
    label: 'Llama 3.1 8B Instant (Groq)',
    provider: 'groq',
    isFreeTier: true,
    supportsTools: true,
    inputPerMillionUsd: 0.05,
    outputPerMillionUsd: 0.08,
  },
  {
    id: 'meta-llama/Llama-3.3-70B-Instruct-Turbo-Free',
    label: 'Llama 3.3 70B Free (Together)',
    provider: 'together',
    isFreeTier: true,
    supportsTools: true,
    inputPerMillionUsd: 0,
    outputPerMillionUsd: 0,
  },
  {
    id: 'claude-sonnet-4-5',
    label: 'Claude Sonnet 4.5 (BYOK)',
    provider: 'anthropic',
    supportsTools: true,
    inputPerMillionUsd: 3,
    outputPerMillionUsd: 15,
  },
  {
    id: 'gpt-4.1',
    label: 'GPT-4.1 (BYOK)',
    provider: 'openai',
    supportsTools: true,
    inputPerMillionUsd: 2,
    outputPerMillionUsd: 8,
  },
  {
    id: 'grok-3',
    label: 'Grok 3 (BYOK)',
    provider: 'xai',
    supportsTools: true,
    inputPerMillionUsd: 3,
    outputPerMillionUsd: 15,
  },
];

export function getProviderMeta(providerId: VexelAiProviderId): VexelAiProviderMeta {
  const found = VEXEL_AI_PROVIDERS.find((p) => p.id === providerId);
  if (!found) {
    throw new Error(`Unknown VEXEL AI provider: ${providerId}`);
  }
  return found;
}

export function getModelMeta(modelId: string): VexelAiModelMeta | null {
  return VEXEL_AI_MODELS.find((m) => m.id === modelId) ?? null;
}

export function resolveProviderFromModel(modelId: string): VexelAiProviderId | null {
  const exact = getModelMeta(modelId);
  if (exact) return exact.provider;
  if (modelId.startsWith('gemini-')) return 'gemini';
  if (modelId.startsWith('claude-')) return 'anthropic';
  if (modelId.startsWith('gpt-') || modelId.startsWith('o3') || modelId.startsWith('o4')) return 'openai';
  if (modelId.startsWith('grok-')) return 'xai';
  if (modelId.includes(':free')) return 'openrouter';
  return null;
}
