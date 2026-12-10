/**
 * Invite Dialog Component
 * Form to invite new members to workspace
 */

'use client';

import { useState, type FormEvent, type ReactElement } from 'react';
import { X, Mail, UserPlus } from 'lucide-react';

interface InviteDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onInvite: (email: string, role: 'admin' | 'designer' | 'client') => Promise<void>;
}

export function InviteDialog({
  isOpen,
  onClose,
  onInvite,
}: InviteDialogProps): ReactElement | null {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'admin' | 'designer' | 'client'>('designer');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      await onInvite(email, role);
      setEmail('');
      setRole('designer');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send invitation');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-md bg-zinc-950/90 backdrop-blur-xl border border-white/[0.08] rounded-xl shadow-2xl">
        <div className="flex items-center justify-between p-6 border-b border-white/[0.08]">
          <div className="flex items-center space-x-2">
            <UserPlus className="w-5 h-5 text-blue-400" />
            <h2 className="text-lg font-semibold text-zinc-100">Invite Member</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-zinc-800 rounded-lg transition-colors"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4 text-zinc-400" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label htmlFor="invite-email" className="block text-sm font-medium text-zinc-300 mb-2">
              Email Address
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
              <input
                id="invite-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="colleague@example.com"
                className="w-full pl-10 pr-4 py-2 bg-zinc-900/70 border border-white/[0.08] rounded-lg text-zinc-200 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="invite-role" className="block text-sm font-medium text-zinc-300 mb-2">
              Role
            </label>
            <select
              id="invite-role"
              value={role}
              onChange={(e) => setRole(e.target.value as 'admin' | 'designer' | 'client')}
              className="w-full px-4 py-2 bg-zinc-900/70 border border-white/[0.08] rounded-lg text-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all"
            >
              <option value="admin">Admin — Manage workspace, billing & projects</option>
              <option value="designer">Designer — Edit sites, styles & CMS</option>
              <option value="client">Client — Client Mode prop editing only</option>
            </select>
          </div>

          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-sm text-red-400">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end space-x-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-zinc-400 hover:text-zinc-200 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-800 disabled:text-zinc-500 text-white text-sm font-medium rounded-lg transition-colors"
            >
              {loading ? 'Sending...' : 'Send Invite'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
