'use client';

import { useState, type FormEvent, type ReactElement } from 'react';
import Link from 'next/link';
import { ArrowLeft, Cpu, KeyRound, ShieldCheck, Trash2 } from 'lucide-react';
import {
  VEXEL_AI_MODELS,
  VEXEL_AI_PROVIDERS,
  type VexelAiProviderId,
} from '@vexel/ai';
import {
  deleteWorkspaceAiKey,
  saveWorkspaceAiKey,
  updateWorkspace,
  type WorkspaceAiKeySummary,
  type WorkspaceDetails,
} from '@/lib/actions/workspace-actions';

interface WorkspaceAiVaultClientProps {
  workspace: WorkspaceDetails;
  initialKeys: WorkspaceAiKeySummary[];
}

export function WorkspaceAiVaultClient({
  workspace,
  initialKeys,
}: WorkspaceAiVaultClientProps): ReactElement {
  const [activeProvider, setActiveProvider] = useState<VexelAiProviderId>(workspace.aiProvider);
  const [keys, setKeys] = useState<WorkspaceAiKeySummary[]>(initialKeys);
  const [selectedProvider, setSelectedProvider] = useState<VexelAiProviderId>('gemini');
  const [apiKey, setApiKey] = useState('');
  const [endpointUrl, setEndpointUrl] = useState('');
  const [defaultModel, setDefaultModel] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const selectedMeta = VEXEL_AI_PROVIDERS.find((p) => p.id === selectedProvider)!;
  const providerModels = VEXEL_AI_MODELS.filter((m) => m.provider === selectedProvider);

  const handleSaveDefaultProvider = async (provider: VexelAiProviderId): Promise<void> => {
    setFeedback(null);
    setActiveProvider(provider);
    const res = await updateWorkspace(workspace.id, { aiProvider: provider });
    if (!res.success) {
      setFeedback({ type: 'error', text: res.error || 'Failed to update default AI provider' });
    } else {
      setFeedback({ type: 'success', text: `Active workspace AI engine set to ${provider}` });
    }
  };

  const handleSaveKey = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    const res = await saveWorkspaceAiKey({
      workspaceId: workspace.id,
      provider: selectedProvider,
      apiKey,
      endpointUrl: endpointUrl || selectedMeta.defaultBaseUrl,
      defaultModel: defaultModel || providerModels[0]?.id,
    });

    setSaving(false);
    if (!res.success) {
      setFeedback({ type: 'error', text: res.error || 'Failed to store API key' });
      return;
    }

    setApiKey('');
    setFeedback({ type: 'success', text: `${selectedMeta.label} encrypted and saved to vault` });

    setKeys((prev) => {
      const next = prev.filter((item) => item.provider !== selectedProvider);
      next.push({
        id: selectedProvider,
        provider: selectedProvider,
        keyHint: selectedProvider === 'ollama' ? 'local' : 'encrypted',
        endpointUrl: endpointUrl || selectedMeta.defaultBaseUrl || null,
        defaultModel: defaultModel || providerModels[0]?.id || null,
        isEnabled: true,
        updatedAt: new Date().toISOString(),
      });
      return next;
    });
  };

  const handleDeleteKey = async (provider: VexelAiProviderId): Promise<void> => {
    setFeedback(null);
    const res = await deleteWorkspaceAiKey(workspace.id, provider);
    if (!res.success) {
      setFeedback({ type: 'error', text: res.error || 'Failed to delete key' });
      return;
    }
    setKeys((prev) => prev.filter((k) => k.provider !== provider));
    setFeedback({ type: 'success', text: `Removed ${provider} key from vault` });
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-200 p-8">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex items-center space-x-4">
          <Link
            href={`/workspace/settings?workspaceId=${workspace.id}`}
            className="p-2 hover:bg-zinc-800 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="flex items-center space-x-3">
            <Cpu className="w-6 h-6 text-blue-400" />
            <div>
              <h1 className="text-2xl font-bold tracking-tight">AI Engine & BYOK Vault</h1>
              <p className="text-xs text-zinc-400">
                Gemini 2.5 Flash is active by default. Connect open-source endpoints or encrypted BYOK keys.
              </p>
            </div>
          </div>
        </div>

        {feedback && (
          <div
            className={`p-4 rounded-xl text-sm ${
              feedback.type === 'success'
                ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-400'
                : 'bg-red-500/10 border border-red-500/30 text-red-400'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <div className="p-6 bg-zinc-950/85 backdrop-blur-xl border border-white/[0.08] rounded-xl space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Default Workspace Provider</h2>
            <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400">
              <ShieldCheck className="w-4 h-4" />
              AES-256-GCM Encrypted Vault
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {VEXEL_AI_PROVIDERS.map((provider) => {
              const isSelected = activeProvider === provider.id;
              return (
                <button
                  key={provider.id}
                  type="button"
                  onClick={() => handleSaveDefaultProvider(provider.id)}
                  className={`p-3 rounded-lg border text-left transition-all ${
                    isSelected
                      ? 'border-blue-500 bg-blue-500/10 text-zinc-100'
                      : 'border-white/[0.08] bg-zinc-900/50 text-zinc-400 hover:border-white/[0.16]'
                  }`}
                >
                  <div className="text-xs font-semibold truncate">{provider.label}</div>
                  <div className="text-[11px] text-zinc-500 mt-1">
                    {provider.isFreeTierSupported ? 'Free / OSS Tier' : 'BYOK Key'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <form
          onSubmit={handleSaveKey}
          className="p-6 bg-zinc-950/85 backdrop-blur-xl border border-white/[0.08] rounded-xl space-y-4"
        >
          <div className="flex items-center space-x-2">
            <KeyRound className="w-5 h-5 text-blue-400" />
            <h2 className="text-base font-semibold">Add / Update Provider Credential</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ai-provider" className="block text-xs font-medium text-zinc-400 mb-1.5">
                Provider
              </label>
              <select
                id="ai-provider"
                value={selectedProvider}
                onChange={(e) => {
                  const next = e.target.value as VexelAiProviderId;
                  setSelectedProvider(next);
                  const meta = VEXEL_AI_PROVIDERS.find((p) => p.id === next);
                  setEndpointUrl(meta?.defaultBaseUrl || '');
                  setDefaultModel(VEXEL_AI_MODELS.find((m) => m.provider === next)?.id || '');
                }}
                className="w-full px-3 py-2 bg-zinc-900/70 border border-white/[0.08] rounded-lg text-sm text-zinc-200"
              >
                {VEXEL_AI_PROVIDERS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="ai-model" className="block text-xs font-medium text-zinc-400 mb-1.5">
                Preferred Model
              </label>
              <input
                id="ai-model"
                type="text"
                value={defaultModel || providerModels[0]?.id || ''}
                onChange={(e) => setDefaultModel(e.target.value)}
                placeholder={providerModels[0]?.id || 'gemini-2.5-flash'}
                className="w-full px-3 py-2 bg-zinc-900/70 border border-white/[0.08] rounded-lg text-sm font-mono text-zinc-200"
              />
            </div>

            <div>
              <label htmlFor="ai-key" className="block text-xs font-medium text-zinc-400 mb-1.5">
                API Key {selectedMeta.requiresApiKey ? '' : '(Optional for local Ollama)'}
              </label>
              <input
                id="ai-key"
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={selectedMeta.keyPlaceholder}
                required={selectedMeta.requiresApiKey}
                className="w-full px-3 py-2 bg-zinc-900/70 border border-white/[0.08] rounded-lg text-sm font-mono text-zinc-200"
              />
            </div>

            <div>
              <label htmlFor="ai-endpoint" className="block text-xs font-medium text-zinc-400 mb-1.5">
                Custom Endpoint URL (Optional)
              </label>
              <input
                id="ai-endpoint"
                type="url"
                value={endpointUrl}
                onChange={(e) => setEndpointUrl(e.target.value)}
                placeholder={selectedMeta.defaultBaseUrl || 'https://api.example.com/v1'}
                className="w-full px-3 py-2 bg-zinc-900/70 border border-white/[0.08] rounded-lg text-sm font-mono text-zinc-200"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <a
              href={selectedMeta.consoleUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-blue-400 hover:underline"
            >
              Get API key →
            </a>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-800 text-white text-sm font-medium rounded-lg transition-colors"
            >
              {saving ? 'Encrypting...' : 'Save to Vault'}
            </button>
          </div>
        </form>

        <div className="p-6 bg-zinc-950/85 backdrop-blur-xl border border-white/[0.08] rounded-xl space-y-4">
          <h2 className="text-base font-semibold">Connected Vault Credentials</h2>
          {keys.length === 0 ? (
            <p className="text-sm text-zinc-500">
              No workspace-specific keys stored yet. Platform default Gemini & environment keys remain active.
            </p>
          ) : (
            <div className="space-y-2">
              {keys.map((item) => (
                <div
                  key={item.provider}
                  className="flex items-center justify-between p-3 bg-zinc-900/60 border border-white/[0.08] rounded-lg"
                >
                  <div>
                    <div className="text-sm font-medium text-zinc-100 capitalize">
                      {item.provider}
                    </div>
                    <div className="text-xs font-mono text-zinc-400">
                      {item.keyHint || '••••'} · {item.defaultModel || 'default'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteKey(item.provider)}
                    className="p-1.5 text-zinc-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                    aria-label={`Remove ${item.provider} key`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
