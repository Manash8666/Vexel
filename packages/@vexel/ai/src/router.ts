/**
 * @vexel/ai — Unified Multi-Provider Router & Tailwind Mutation Engine
 *
 * Routes completions and inline canvas Tailwind mutations through:
 * 1. Google Gemini (default zero-cost platform engine)
 * 2. Open-source & free-tier endpoints (Ollama, OpenRouter, Groq, Together AI)
 * 3. Workspace BYOK providers (Anthropic, OpenAI, xAI, Gemini)
 */

import Anthropic from '@anthropic-ai/sdk';
import { GoogleGenAI } from '@google/genai';
import OpenAI from 'openai';

import {
  DEFAULT_GEMINI_MODEL,
  getProviderMeta,
  resolveProviderFromModel,
  type VexelAiProviderId,
} from './models';
import { decryptByokKey } from './vault';

export interface ProviderCredential {
  provider: VexelAiProviderId;
  apiKey?: string | null;
  encryptedKey?: string | null;
  endpointUrl?: string | null;
  defaultModel?: string | null;
}

export interface CompletionRequest {
  prompt: string;
  system?: string;
  model?: string;
  provider?: VexelAiProviderId;
  credentials?: ProviderCredential[];
  maxTokens?: number;
  temperature?: number;
  signal?: AbortSignal;
}

export interface CompletionResult {
  text: string;
  provider: VexelAiProviderId;
  model: string;
  usage: {
    inputTokens: number;
    outputTokens: number;
  };
}

export interface TailwindMutationInput {
  layerId: string;
  layerTag: string;
  currentClasses: string;
  currentText?: string;
  instruction: string;
  viewport?: 'desktop' | 'tablet' | 'mobile';
  model?: string;
  provider?: VexelAiProviderId;
  credentials?: ProviderCredential[];
}

export interface TailwindMutationResult {
  classes: string;
  text?: string;
  summary: string;
  provider: VexelAiProviderId;
  model: string;
}

interface ResolvedTarget {
  provider: VexelAiProviderId;
  model: string;
  apiKey: string;
  endpointUrl?: string;
}

function readEnvKey(provider: VexelAiProviderId): string | null {
  const meta = getProviderMeta(provider);
  for (const name of meta.envVars) {
    const val = process.env[name];
    if (val && val.trim().length > 0) {
      return val.trim();
    }
  }
  return null;
}

export function resolveProviderTarget(request: {
  provider?: VexelAiProviderId;
  model?: string;
  credentials?: ProviderCredential[];
}): ResolvedTarget {
  const inferredProvider =
    request.provider ??
    (request.model ? resolveProviderFromModel(request.model) : null) ??
    'gemini';

  const cred = request.credentials?.find((c) => c.provider === inferredProvider);
  let apiKey = cred?.apiKey?.trim() || '';
  if (!apiKey && cred?.encryptedKey) {
    apiKey = decryptByokKey(cred.encryptedKey);
  }
  if (!apiKey) {
    apiKey = readEnvKey(inferredProvider) || '';
  }

  const meta = getProviderMeta(inferredProvider);
  const endpointUrl =
    cred?.endpointUrl?.trim() ||
    (inferredProvider === 'ollama' ? readEnvKey('ollama') || meta.defaultBaseUrl : meta.defaultBaseUrl);

  if (meta.requiresApiKey && !apiKey) {
    // Graceful fallback to Gemini if platform default key is available and caller didn't force another provider
    const geminiEnv = readEnvKey('gemini');
    if (inferredProvider !== 'gemini' && !request.provider && geminiEnv) {
      return {
        provider: 'gemini',
        model: DEFAULT_GEMINI_MODEL,
        apiKey: geminiEnv,
      };
    }
    throw new Error(
      `Missing API key for ${meta.label}. Connect a key in Workspace AI Vault or set ${meta.envVars[0]}.`
    );
  }

  const defaultModelForProvider: Record<VexelAiProviderId, string> = {
    gemini: DEFAULT_GEMINI_MODEL,
    ollama: 'qwen2.5-coder:14b',
    openrouter: 'meta-llama/llama-3.3-70b-instruct:free',
    groq: 'llama-3.3-70b-versatile',
    together: 'meta-llama/Llama-3.3-70B-Instruct-Turbo-Free',
    anthropic: 'claude-sonnet-4-5',
    openai: 'gpt-4.1',
    xai: 'grok-3',
  };

  return {
    provider: inferredProvider,
    model: request.model || cred?.defaultModel || defaultModelForProvider[inferredProvider],
    apiKey: apiKey || 'ollama-local',
    endpointUrl,
  };
}

export async function generateCompletion(request: CompletionRequest): Promise<CompletionResult> {
  const target = resolveProviderTarget(request);
  const maxTokens = request.maxTokens ?? 2048;

  if (target.provider === 'gemini') {
    const client = new GoogleGenAI({ apiKey: target.apiKey });
    const response = await client.models.generateContent({
      model: target.model,
      contents: request.prompt,
      config: {
        ...(request.system ? { systemInstruction: request.system } : {}),
        maxOutputTokens: maxTokens,
        ...(request.temperature !== undefined ? { temperature: request.temperature } : {}),
        abortSignal: request.signal,
      },
    });

    return {
      text: response.text ?? '',
      provider: target.provider,
      model: target.model,
      usage: {
        inputTokens: response.usageMetadata?.promptTokenCount ?? 0,
        outputTokens: response.usageMetadata?.candidatesTokenCount ?? 0,
      },
    };
  }

  if (target.provider === 'anthropic') {
    const client = new Anthropic({ apiKey: target.apiKey });
    const response = await client.messages.create(
      {
        model: target.model,
        max_tokens: maxTokens,
        ...(request.system ? { system: request.system } : {}),
        ...(request.temperature !== undefined ? { temperature: request.temperature } : {}),
        messages: [{ role: 'user', content: request.prompt }],
      },
      { signal: request.signal }
    );

    const text = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === 'text')
      .map((block) => block.text)
      .join('');

    return {
      text,
      provider: target.provider,
      model: target.model,
      usage: {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
      },
    };
  }

  // OpenAI & OpenAI-compatible endpoints (Ollama, OpenRouter, Groq, Together, xAI)
  const client = new OpenAI({
    apiKey: target.apiKey,
    ...(target.endpointUrl ? { baseURL: target.endpointUrl } : {}),
    ...(target.provider === 'openrouter'
      ? {
          defaultHeaders: {
            'HTTP-Referer': 'https://vexel.app',
            'X-Title': 'VEXEL Studio',
          },
        }
      : {}),
  });

  const completion = await client.chat.completions.create(
    {
      model: target.model,
      max_tokens: maxTokens,
      ...(request.temperature !== undefined ? { temperature: request.temperature } : {}),
      messages: [
        ...(request.system ? [{ role: 'system' as const, content: request.system }] : []),
        { role: 'user' as const, content: request.prompt },
      ],
    },
    { signal: request.signal }
  );

  return {
    text: completion.choices[0]?.message?.content ?? '',
    provider: target.provider,
    model: target.model,
    usage: {
      inputTokens: completion.usage?.prompt_tokens ?? 0,
      outputTokens: completion.usage?.completion_tokens ?? 0,
    },
  };
}

const TAILWIND_MUTATION_SYSTEM = `You are VEXEL Inline Canvas AI.
Mutate Tailwind CSS utility classes (and optionally text copy) for a single selected UI layer.
Return ONLY valid JSON with this exact shape:
{"classes":"<full updated Tailwind class string>","text":"<optional updated text or omit>","summary":"<short 3-8 word summary>"}
Rules:
- Preserve existing layout/responsive classes unless the instruction asks to change them.
- Use Tailwind v4 utility classes only; no custom CSS or markdown code fences.`;

export async function mutateTailwindClasses(
  input: TailwindMutationInput
): Promise<TailwindMutationResult> {
  const prompt = [
    `Layer ID: ${input.layerId}`,
    `Element: <${input.layerTag}>`,
    `Viewport: ${input.viewport ?? 'desktop'}`,
    `Current classes: "${input.currentClasses}"`,
    input.currentText !== undefined ? `Current text: "${input.currentText}"` : null,
    `Instruction: ${input.instruction}`,
  ]
    .filter(Boolean)
    .join('\n');

  const completion = await generateCompletion({
    prompt,
    system: TAILWIND_MUTATION_SYSTEM,
    model: input.model,
    provider: input.provider,
    credentials: input.credentials,
    temperature: 0.2,
    maxTokens: 1024,
  });

  const cleaned = completion.text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');

  const parsed = JSON.parse(cleaned) as {
    classes?: unknown;
    text?: unknown;
    summary?: unknown;
  };

  return {
    classes: typeof parsed.classes === 'string' ? parsed.classes.trim() : input.currentClasses,
    ...(typeof parsed.text === 'string' ? { text: parsed.text } : {}),
    summary:
      typeof parsed.summary === 'string' && parsed.summary.trim()
        ? parsed.summary.trim()
        : 'Updated layer styling',
    provider: completion.provider,
    model: completion.model,
  };
}
