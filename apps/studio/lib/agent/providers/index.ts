import OpenAI from 'openai';

import { resolveAgentConfig } from '@/lib/agent/config';
import { isAllowedModel, providerOfModel } from '@/lib/agent/models';

import { createAnthropicProvider } from './anthropic';
import { createGoogleProvider } from './google';
import { createChatCompletionsProvider, createOpenAiProvider } from './openai';
import { createXaiProvider } from './xai';

import type { AgentProviderId } from '@/lib/agent/models';
import type { AgentProvider } from './types';

export class AgentConfigurationError extends Error {}

type HostedProviderFactory = () => Promise<AgentProvider | null>;

let hostedProviderFactory: HostedProviderFactory | null = null;

export function registerHostedProvider(factory: HostedProviderFactory): void {
  hostedProviderFactory = factory;
}

function createOllamaProvider(baseUrlOrKey: string): AgentProvider {
  const baseURL = baseUrlOrKey.startsWith('http')
    ? baseUrlOrKey
    : 'http://127.0.0.1:11434/v1';
  const client = new OpenAI({ apiKey: 'ollama-local', baseURL, maxRetries: 1 });
  return createChatCompletionsProvider('ollama', client);
}

function createOpenRouterProvider(apiKey: string): AgentProvider {
  const client = new OpenAI({
    apiKey,
    baseURL: 'https://openrouter.ai/api/v1',
    defaultHeaders: {
      'HTTP-Referer': 'https://vexel.app',
      'X-Title': 'VEXEL Studio',
    },
    maxRetries: 2,
  });
  return createChatCompletionsProvider('openrouter', client);
}

function createGroqProvider(apiKey: string): AgentProvider {
  const client = new OpenAI({
    apiKey,
    baseURL: 'https://api.groq.com/openai/v1',
    maxRetries: 2,
  });
  return createChatCompletionsProvider('groq', client);
}

function createTogetherProvider(apiKey: string): AgentProvider {
  const client = new OpenAI({
    apiKey,
    baseURL: 'https://api.together.xyz/v1',
    maxRetries: 2,
  });
  return createChatCompletionsProvider('together', client);
}

const PROVIDER_FACTORIES: Record<AgentProviderId, (apiKey: string) => AgentProvider> = {
  google: createGoogleProvider,
  ollama: createOllamaProvider,
  openrouter: createOpenRouterProvider,
  groq: createGroqProvider,
  together: createTogetherProvider,
  anthropic: createAnthropicProvider,
  openai: createOpenAiProvider,
  xai: createXaiProvider,
};

const PROVIDER_LABELS: Record<AgentProviderId, string> = {
  google: 'Google Gemini',
  ollama: 'Ollama',
  openrouter: 'OpenRouter',
  groq: 'Groq',
  together: 'Together AI',
  anthropic: 'Anthropic',
  openai: 'OpenAI',
  xai: 'xAI',
};

export async function getAgentProvider(
  requestedModel?: string | null,
  userId?: string | null,
): Promise<{
  provider: AgentProvider;
  model: string;
  enabledModels: string[];
}> {
  const config = await resolveAgentConfig(userId);

  if (!config.agentEnabled) {
    throw new AgentConfigurationError(
      'The AI agent is turned off for this project. Enable it in Settings → Agent to use the AI builder.',
    );
  }

  let model = config.model;
  if (
    requestedModel &&
    isAllowedModel(requestedModel) &&
    config.enabledModels.includes(requestedModel) &&
    hasKeyForModel(config.providers, requestedModel)
  ) {
    model = requestedModel;
  }

  if (hostedProviderFactory) {
    const hosted = await hostedProviderFactory();
    if (hosted) return { provider: hosted, model, enabledModels: config.enabledModels };
  }

  if (!config.configured) {
    throw new AgentConfigurationError(
      'No AI engine connected. Add a Gemini, OpenRouter, Groq, Ollama, Anthropic, OpenAI, or xAI credential in Settings → Agent.',
    );
  }

  const providerId = providerOfModel(model) ?? 'google';
  const apiKey = config.providers[providerId].apiKey;
  if (!apiKey) {
    throw new AgentConfigurationError(
      `No credential configured for ${PROVIDER_LABELS[providerId]}. Add one in Settings → Agent or pick a model from a connected provider.`,
    );
  }

  return {
    provider: PROVIDER_FACTORIES[providerId](apiKey),
    model,
    enabledModels: config.enabledModels,
  };
}

function hasKeyForModel(
  providers: Awaited<ReturnType<typeof resolveAgentConfig>>['providers'],
  model: string,
): boolean {
  const providerId = providerOfModel(model);
  return providerId !== null && providers[providerId].apiKey !== null;
}
