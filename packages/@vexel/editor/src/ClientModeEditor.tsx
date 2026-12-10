'use client';

import type { ReactElement } from 'react';
import { ImageIcon, Lock, ShieldCheck } from 'lucide-react';
import type { ClientEditableNode, SchemaFieldDefinition } from './schema';

export interface ClientModeEditorProps {
  node: ClientEditableNode | null;
  onFieldChange: (nodeId: string, fieldKey: string, value: string | number | boolean) => void;
  onPickAsset?: (nodeId: string, fieldKey: string) => void;
}

function validateFieldValue(
  field: SchemaFieldDefinition,
  value: string | number | boolean | undefined,
): string | null {
  if (field.required) {
    if (value === undefined || value === null || String(value).trim() === '') {
      return `${field.label} is required`;
    }
  }
  if (field.type === 'number' && value !== undefined && value !== '') {
    const num = Number(value);
    if (Number.isNaN(num)) return 'Must be a valid number';
    if (field.min !== undefined && num < field.min) return `Minimum value is ${field.min}`;
    if (field.max !== undefined && num > field.max) return `Maximum value is ${field.max}`;
  }
  return null;
}

/**
 * Schema-locked Client Mode inspector: restricts non-technical editors to
 * validated copy, links, media, and accessibility properties.
 */
export function ClientModeEditor({
  node,
  onFieldChange,
  onPickAsset,
}: ClientModeEditorProps): ReactElement {
  if (!node) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.08] bg-zinc-900/70 text-zinc-400">
          <Lock className="h-4 w-4" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium text-zinc-200">Client Mode Active</p>
          <p className="max-w-[220px] text-[11px] leading-relaxed text-zinc-400">
            Select any heading, text block, button, or media layer on the canvas to edit its approved fields.
          </p>
        </div>
      </div>
    );
  }

  const grouped = new Map<string, SchemaFieldDefinition[]>();
  for (const field of node.schema.fields) {
    const groupName = field.group || 'General';
    const list = grouped.get(groupName) ?? [];
    list.push(field);
    grouped.set(groupName, list);
  }

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-zinc-950/85">
      <div className="border-b border-white/[0.08] px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-zinc-100">{node.label}</p>
            <p className="font-mono text-[10px] text-zinc-500">&lt;{node.tag}&gt;</p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[10px] font-medium text-sky-300">
            <ShieldCheck className="h-3 w-3" />
            Locked Layout
          </span>
        </div>
      </div>

      <div className="space-y-5 p-4">
        {Array.from(grouped.entries()).map(([groupName, fields]) => (
          <section key={groupName} className="space-y-3">
            <h3 className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              {groupName}
            </h3>

            <div className="space-y-3">
              {fields.map((field) => {
                const rawVal = node.values[field.key] ?? field.defaultValue ?? '';
                const error = validateFieldValue(field, rawVal);
                const inputId = `vexel-client-field-${node.id}-${field.key}`;

                return (
                  <div key={field.key} className="space-y-1.5">
                    <label
                      htmlFor={inputId}
                      className="flex items-center justify-between text-[11px] font-medium text-zinc-300"
                    >
                      <span>{field.label}</span>
                      {field.required && <span className="text-[10px] text-amber-400">Required</span>}
                    </label>

                    {field.type === 'textarea' ? (
                      <textarea
                        id={inputId}
                        rows={4}
                        value={String(rawVal)}
                        placeholder={field.placeholder}
                        onChange={(e) => onFieldChange(node.id, field.key, e.target.value)}
                        className="w-full rounded-lg border border-white/[0.08] bg-zinc-900/80 px-2.5 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-sky-500/60 focus:outline-none"
                      />
                    ) : field.type === 'select' ? (
                      <select
                        id={inputId}
                        value={String(rawVal)}
                        onChange={(e) => onFieldChange(node.id, field.key, e.target.value)}
                        className="w-full rounded-lg border border-white/[0.08] bg-zinc-900/80 px-2.5 py-1.5 text-xs text-zinc-100 focus:border-sky-500/60 focus:outline-none"
                      >
                        {(field.options ?? []).map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    ) : field.type === 'checkbox' ? (
                      <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-white/[0.08] bg-zinc-900/60 px-2.5 py-2 text-xs text-zinc-200">
                        <input
                          id={inputId}
                          type="checkbox"
                          checked={Boolean(rawVal)}
                          onChange={(e) => onFieldChange(node.id, field.key, e.target.checked)}
                          className="h-3.5 w-3.5 rounded border-zinc-700 bg-zinc-950 text-sky-500"
                        />
                        <span>{field.description || 'Enabled'}</span>
                      </label>
                    ) : field.type === 'asset' ? (
                      <div className="flex items-center gap-2">
                        <input
                          id={inputId}
                          type="text"
                          value={String(rawVal)}
                          placeholder={field.placeholder || 'Asset ID or URL'}
                          onChange={(e) => onFieldChange(node.id, field.key, e.target.value)}
                          className="flex-1 rounded-lg border border-white/[0.08] bg-zinc-900/80 px-2.5 py-1.5 font-mono text-[11px] text-zinc-100 placeholder:text-zinc-500 focus:border-sky-500/60 focus:outline-none"
                        />
                        {onPickAsset && (
                          <button
                            type="button"
                            onClick={() => onPickAsset(node.id, field.key)}
                            className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-zinc-800 px-2.5 py-1.5 text-[11px] font-medium text-zinc-100 hover:bg-zinc-700"
                          >
                            <ImageIcon className="h-3 w-3" />
                            <span>Pick</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      <input
                        id={inputId}
                        type={field.type === 'number' ? 'number' : field.type === 'color' ? 'color' : 'text'}
                        value={String(rawVal)}
                        min={field.min}
                        max={field.max}
                        placeholder={field.placeholder}
                        onChange={(e) =>
                          onFieldChange(
                            node.id,
                            field.key,
                            field.type === 'number' ? Number(e.target.value) : e.target.value,
                          )
                        }
                        className="w-full rounded-lg border border-white/[0.08] bg-zinc-900/80 px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-sky-500/60 focus:outline-none"
                      />
                    )}

                    {field.description && field.type !== 'checkbox' && (
                      <p className="text-[10px] text-zinc-500">{field.description}</p>
                    )}

                    {error && (
                      <p role="alert" className="text-[10px] font-medium text-amber-400">
                        {error}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
