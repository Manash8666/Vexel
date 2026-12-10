'use client';

import { useState, type FormEvent, type ReactElement } from 'react';
import { Building2, Mail, CheckCircle2 } from 'lucide-react';
import { updateWorkspace, type WorkspaceDetails } from '@/lib/actions/workspace-actions';

interface WorkspaceGeneralFormProps {
  workspace: WorkspaceDetails;
}

export function WorkspaceGeneralForm({ workspace }: WorkspaceGeneralFormProps): ReactElement {
  const [name, setName] = useState(workspace.name);
  const [slug, setSlug] = useState(workspace.slug);
  const [billingEmail, setBillingEmail] = useState(workspace.billingEmail || '');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const canEdit = workspace.currentUserRole === 'owner' || workspace.currentUserRole === 'admin';

  const handleSubmit = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    setSaving(true);
    setStatus(null);

    const res = await updateWorkspace(workspace.id, {
      name,
      slug,
      billingEmail: billingEmail || null,
    });

    setSaving(false);
    if (res.success) {
      setStatus({ type: 'success', text: 'Workspace settings saved' });
    } else {
      setStatus({ type: 'error', text: res.error || 'Failed to save workspace settings' });
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="p-6 bg-zinc-950/85 backdrop-blur-xl border border-white/[0.08] rounded-xl"
    >
      <h2 className="text-lg font-semibold mb-4 flex items-center space-x-2">
        <Building2 className="w-5 h-5 text-blue-400" />
        <span>General Information</span>
      </h2>

      <div className="space-y-4">
        <div>
          <label htmlFor="ws-name" className="block text-sm font-medium text-zinc-300 mb-2">
            Workspace Name
          </label>
          <input
            id="ws-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={!canEdit}
            className="w-full px-4 py-2 bg-zinc-900/60 border border-white/[0.08] rounded-lg text-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-500/50 disabled:opacity-60 transition-all"
            required
          />
        </div>

        <div>
          <label htmlFor="ws-slug" className="block text-sm font-medium text-zinc-300 mb-2">
            Workspace Slug
          </label>
          <input
            id="ws-slug"
            type="text"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            disabled={!canEdit}
            className="w-full px-4 py-2 bg-zinc-900/60 border border-white/[0.08] rounded-lg text-zinc-200 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 disabled:opacity-60 transition-all"
            required
          />
        </div>

        <div>
          <label
            htmlFor="ws-billing-email"
            className="block text-sm font-medium text-zinc-300 mb-2 flex items-center space-x-2"
          >
            <Mail className="w-4 h-4" />
            <span>Billing Email</span>
          </label>
          <input
            id="ws-billing-email"
            type="email"
            value={billingEmail}
            onChange={(e) => setBillingEmail(e.target.value)}
            disabled={!canEdit}
            placeholder="billing@example.com"
            className="w-full px-4 py-2 bg-zinc-900/60 border border-white/[0.08] rounded-lg text-zinc-200 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-blue-500/50 disabled:opacity-60 transition-all"
          />
        </div>
      </div>

      {status && (
        <div
          className={`mt-4 p-3 rounded-lg text-sm flex items-center space-x-2 ${
            status.type === 'success'
              ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-400'
              : 'bg-red-500/10 border border-red-500/30 text-red-400'
          }`}
        >
          {status.type === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
          <span>{status.text}</span>
        </div>
      )}

      {canEdit && (
        <div className="flex justify-end mt-6">
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-800 disabled:text-zinc-500 text-white text-sm font-medium rounded-lg transition-colors"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      )}
    </form>
  );
}
