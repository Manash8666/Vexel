'use client';

import { useState, type FormEvent, type ReactElement } from 'react';
import Link from 'next/link';
import { Globe, ArrowLeft, CheckCircle2, AlertCircle, RefreshCw, Trash2 } from 'lucide-react';
import {
  addCustomDomain,
  removeCustomDomain,
  verifyCustomDomain,
  type WorkspaceDetails,
} from '@/lib/actions/workspace-actions';

interface WorkspaceDomainsClientProps {
  initialWorkspace: WorkspaceDetails;
  hasCustomDomainAccess: boolean;
}

export function WorkspaceDomainsClient({
  initialWorkspace,
  hasCustomDomainAccess,
}: WorkspaceDomainsClientProps): ReactElement {
  const [domainInput, setDomainInput] = useState('');
  const [customDomain, setCustomDomain] = useState(initialWorkspace.customDomain);
  const [verified, setVerified] = useState(initialWorkspace.customDomainVerified);
  const [token, setToken] = useState(initialWorkspace.customDomainVerificationToken);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleAdd = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    const res = await addCustomDomain(initialWorkspace.id, domainInput);
    setLoading(false);

    if (res.success) {
      setCustomDomain(domainInput.trim().toLowerCase());
      setVerified(false);
      setToken(res.verificationToken ?? null);
      setDomainInput('');
      setMessage({ type: 'success', text: 'Domain added. Add the DNS TXT record to verify.' });
    } else {
      setMessage({ type: 'error', text: res.error || 'Failed to add domain' });
    }
  };

  const handleVerify = async (): Promise<void> => {
    setLoading(true);
    setMessage(null);
    const res = await verifyCustomDomain(initialWorkspace.id);
    setLoading(false);

    if (res.verified) {
      setVerified(true);
      setMessage({ type: 'success', text: 'Domain verified and active' });
    } else {
      setMessage({ type: 'error', text: res.error || 'Verification failed' });
    }
  };

  const handleRemove = async (): Promise<void> => {
    setLoading(true);
    setMessage(null);
    const res = await removeCustomDomain(initialWorkspace.id);
    setLoading(false);

    if (res.success) {
      setCustomDomain(null);
      setVerified(false);
      setToken(null);
    } else {
      setMessage({ type: 'error', text: res.error || 'Failed to remove domain' });
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-200 p-8">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex items-center space-x-4">
          <Link
            href={`/workspace/settings?workspaceId=${initialWorkspace.id}`}
            className="p-2 hover:bg-zinc-800 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="flex items-center space-x-3">
            <Globe className="w-6 h-6 text-blue-400" />
            <h1 className="text-2xl font-bold tracking-tight">Custom Domains</h1>
          </div>
        </div>

        {!hasCustomDomainAccess && (
          <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl text-amber-300 text-sm">
            Custom domains require the Pro or Agency plan. Upgrade to connect custom domains.
          </div>
        )}

        {message && (
          <div
            className={`p-4 rounded-xl text-sm ${
              message.type === 'success'
                ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-400'
                : 'bg-red-500/10 border border-red-500/30 text-red-400'
            }`}
          >
            {message.text}
          </div>
        )}

        <div className="p-6 bg-zinc-950/85 backdrop-blur-xl border border-white/[0.08] rounded-xl">
          <h2 className="text-lg font-semibold mb-4">Domain Configuration</h2>

          {customDomain ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-zinc-900/60 border border-white/[0.08] rounded-lg">
                <div className="flex items-center space-x-3">
                  <Globe className="w-5 h-5 text-blue-400" />
                  <div>
                    <p className="font-medium text-zinc-100 font-mono text-sm">{customDomain}</p>
                    <p className="text-xs text-zinc-500">Workspace custom domain</p>
                  </div>
                </div>
                <div className="flex items-center space-x-3">
                  {verified ? (
                    <span className="inline-flex items-center space-x-1.5 text-sm text-emerald-400">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Verified</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center space-x-1.5 text-sm text-amber-400">
                      <AlertCircle className="w-4 h-4" />
                      <span>Pending DNS</span>
                    </span>
                  )}

                  {!verified && (
                    <button
                      type="button"
                      onClick={handleVerify}
                      disabled={loading}
                      className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-800 text-white text-xs font-medium rounded-lg transition-colors"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Verify DNS</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleRemove}
                    disabled={loading}
                    className="p-1.5 text-zinc-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                    aria-label="Remove domain"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {!verified && (
                <div className="p-4 bg-blue-500/10 border border-blue-500/30 rounded-lg space-y-3">
                  <h3 className="text-sm font-semibold text-blue-400">DNS Records</h3>
                  <div className="space-y-2 font-mono text-xs">
                    <div className="p-3 bg-zinc-900/70 border border-white/[0.08] rounded">
                      <p>
                        <span className="text-zinc-500">Type:</span> TXT
                      </p>
                      <p>
                        <span className="text-zinc-500">Host:</span> _vexel-verify.{customDomain}
                      </p>
                      <p>
                        <span className="text-zinc-500">Value:</span>{' '}
                        {token || 'vexel-verify=pending'}
                      </p>
                    </div>
                    <div className="p-3 bg-zinc-900/70 border border-white/[0.08] rounded">
                      <p>
                        <span className="text-zinc-500">Type:</span> CNAME
                      </p>
                      <p>
                        <span className="text-zinc-500">Host:</span> {customDomain}
                      </p>
                      <p>
                        <span className="text-zinc-500">Target:</span> cname.vexel.app
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleAdd} className="space-y-3">
              <label htmlFor="domain-name" className="block text-sm font-medium text-zinc-300">
                Domain Name
              </label>
              <div className="flex space-x-3">
                <input
                  id="domain-name"
                  type="text"
                  value={domainInput}
                  onChange={(e) => setDomainInput(e.target.value)}
                  placeholder="studio.example.com"
                  disabled={!hasCustomDomainAccess || loading}
                  className="flex-1 px-4 py-2 bg-zinc-900/60 border border-white/[0.08] rounded-lg text-zinc-200 font-mono text-sm placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-blue-500/50 disabled:opacity-50"
                  required
                />
                <button
                  type="submit"
                  disabled={!hasCustomDomainAccess || loading}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-800 disabled:text-zinc-500 text-white text-sm font-medium rounded-lg transition-colors"
                >
                  {loading ? 'Adding...' : 'Add Domain'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
